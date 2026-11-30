// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IAggregatorV3} from "./interfaces/IAggregatorV3.sol";

/// @title NextOpen
/// @notice Free daily up/down calls on a stock's next market open, settled onchain against
///         Coinbase's Chainlink stock price feeds on Base. Holds no funds and moves no tokens.
/// @dev    Time model: a "day" is a UTC day index (timestamp / 1 days). A session is (stockId, day).
///         openTime(day) = day * 1 days + openOffset (14:30 UTC while New York is on EST).
///         settleTime(day) = openTime(day) + 30 minutes. Calls lock at openTime.
///         Result of one call: the feed price at settleTime compared with the feed price at the
///         moment of the call (refPrice). Up and higher = win, down and lower = win, equal = flat.
contract NextOpen is Ownable2Step {
    // ------------------------------------------------------------------ types

    struct Stock {
        address feed; // Chainlink proxy (8 decimals)
        address token; // Coinbase B20 stock token (8 decimals), used for the holder tier and multiplier
        bool enabled; // can receive new calls
        string symbol; // ticker shown in the UI, e.g. "NVDA"
    }

    struct Call {
        address player;
        uint8 stockId;
        uint32 day;
        bool up;
        bool holder; // true if the player held >= $0.20 of a listed stock token at call time
        uint64 calledAt;
        uint80 refRoundId;
        int256 refPrice;
    }

    struct Session {
        uint8 status; // 0 PENDING, 1 UP, 2 DOWN, 3 FLAT, 4 VOID (UP/DOWN/FLAT vs the first call's ref)
        uint8 voidReason; // 1 NO_TRADING, 2 STALE_FEED, 3 MULTIPLIER_CHANGED, 4 ADMIN
        uint32 callCount;
        uint80 settleRoundId;
        uint64 settleUpdatedAt;
        int256 settlePrice;
        int256 firstRefPrice;
        uint256 multiplierAtFirstCall;
    }

    struct OffsetChange {
        uint32 fromDay;
        uint32 offset;
    }

    // -------------------------------------------------------------- constants

    uint8 public constant PENDING = 0;
    uint8 public constant UP = 1;
    uint8 public constant DOWN = 2;
    uint8 public constant FLAT = 3;
    uint8 public constant VOID = 4;

    uint8 public constant VOID_NO_TRADING = 1;
    uint8 public constant VOID_STALE_FEED = 2;
    uint8 public constant VOID_MULTIPLIER_CHANGED = 3;
    uint8 public constant VOID_ADMIN = 4;

    uint8 public constant RESULT_PENDING = 0;
    uint8 public constant RESULT_WIN = 1;
    uint8 public constant RESULT_LOSS = 2;
    uint8 public constant RESULT_FLAT = 3;
    uint8 public constant RESULT_VOID = 4;

    uint256 public constant HOLDER_MIN_E8 = 20_000_000; // $0.20 with 8 decimals
    uint256 public constant MAX_SETTLE_STALENESS = 25 hours; // heartbeat 24h + 1h margin
    uint256 public constant MAX_CALL_STALENESS = 4 days; // covers long weekends
    uint256 public constant SETTLE_DELAY = 30 minutes;
    uint256 public constant ADMIN_VOID_WINDOW = 48 hours;
    uint32 public constant NOTICE_DAYS = 2; // holidays and offset changes need 2 days notice
    uint32 public constant MIN_OFFSET = 12 hours;
    uint32 public constant MAX_OFFSET = 17 hours;
    uint256 public constant MAX_STOCKS = 32;
    uint256 public constant MAX_LOOKAHEAD_DAYS = 14;
    uint8 public constant NO_HOLDER = type(uint8).max;

    // ---------------------------------------------------------------- storage

    Stock[] internal _stocks;
    Call[] public calls;
    /// @notice keccak256(abi.encode(player, stockId, day)) => call index + 1
    mapping(bytes32 => uint256) public callIndexPlusOne;
    mapping(uint8 => mapping(uint32 => Session)) public sessions;
    mapping(uint32 => bool) public isHoliday;
    /// @notice number of calls targeting a day (holidays can't be set on a day that has calls)
    mapping(uint32 => uint32) public dayCallCount;
    /// @notice number of sessions still PENDING per stock (feed/token changes need 0)
    mapping(uint8 => uint32) public pendingSessions;
    /// @notice proven: at least one listed feed updated between the bell and settleTime
    mapping(uint32 => bool) public openProven;
    /// @notice proven: no enabled feed updated between the bell and settleTime (market closed)
    mapping(uint32 => bool) public closedProven;
    OffsetChange[] internal _offsets;

    // ----------------------------------------------------------------- events

    event Called(
        uint256 indexed callId,
        address indexed player,
        uint8 indexed stockId,
        uint32 day,
        bool up,
        bool holder,
        uint80 refRoundId,
        int256 refPrice
    );
    event Settled(
        uint8 indexed stockId, uint32 indexed day, uint8 status, uint80 roundId, int256 price, uint64 updatedAt
    );
    event Voided(uint8 indexed stockId, uint32 indexed day, uint8 reason);
    event SettleSkipped(uint8 indexed stockId, uint32 indexed day);
    event OpenProven(uint32 indexed day, uint8 stockId, uint80 roundId);
    event DayClosed(uint32 indexed day);
    event StockSet(uint8 indexed stockId, address feed, address token, bool enabled, string symbol);
    event HolidaySet(uint32 indexed day, bool closed);
    event OpenOffsetScheduled(uint32 fromDay, uint32 newOffset);

    // ----------------------------------------------------------------- errors

    error BadInput();
    error UnknownStock(uint8 stockId);
    error StockDisabled(uint8 stockId);
    error AlreadyCalled(uint8 stockId, uint32 day);
    error SessionClosed(uint8 stockId, uint32 day);
    error BadFeedPrice(uint8 stockId);
    error StaleFeed(uint8 stockId);
    error NoSessionAhead();
    error NoSession();
    error NotPending();
    error TooEarly();
    error TooLate();
    error BadProof();
    error MarketOpenNotProven();
    error MarketWasOpen();
    error MarketWasClosed();
    error NoticeTooShort();
    error DayHasCalls();
    error StockHasPendingSessions();
    error TooManyStocks();
    error ScheduleLocked();

    // ------------------------------------------------------------ constructor

    constructor(address owner_, Stock[] memory stocks_, uint32[] memory holidays_, uint32 openOffset_)
        Ownable(owner_)
    {
        if (openOffset_ < MIN_OFFSET || openOffset_ > MAX_OFFSET) revert BadInput();
        _offsets.push(OffsetChange({fromDay: 0, offset: openOffset_}));
        emit OpenOffsetScheduled(0, openOffset_);
        if (stocks_.length > MAX_STOCKS) revert TooManyStocks();
        for (uint256 i; i < stocks_.length; ++i) {
            Stock memory s = stocks_[i];
            if (s.feed == address(0) || bytes(s.symbol).length == 0) revert BadInput();
            _stocks.push(s);
            emit StockSet(uint8(i), s.feed, s.token, s.enabled, s.symbol);
        }
        for (uint256 i; i < holidays_.length; ++i) {
            isHoliday[holidays_[i]] = true;
            emit HolidaySet(holidays_[i], true);
        }
    }

    // ------------------------------------------------------------- time model

    function today() public view returns (uint32) {
        return uint32(block.timestamp / 1 days);
    }

    function openOffsetFor(uint32 day) public view returns (uint32) {
        for (uint256 i = _offsets.length; i > 0; --i) {
            OffsetChange memory c = _offsets[i - 1];
            if (c.fromDay <= day) return c.offset;
        }
        return _offsets[0].offset; // unreachable: _offsets[0].fromDay == 0
    }

    function openTime(uint32 day) public view returns (uint256) {
        return uint256(day) * 1 days + openOffsetFor(day);
    }

    function settleTime(uint32 day) public view returns (uint256) {
        return openTime(day) + SETTLE_DELAY;
    }

    /// @notice Weekday (Mon-Fri) that is not a scheduled holiday. Day 0 (1970-01-01) was a Thursday.
    function isTradingDay(uint32 day) public view returns (bool) {
        uint256 wd = (uint256(day) + 4) % 7; // 0 = Sunday
        return wd != 0 && wd != 6 && !isHoliday[day];
    }

    /// @notice The session day a call made at time `t` targets: the first trading day whose bell is after `t`.
    function targetDay(uint256 t) public view returns (uint32) {
        uint32 d = uint32(t / 1 days);
        for (uint256 i; i <= MAX_LOOKAHEAD_DAYS; ++i) {
            if (isTradingDay(d) && openTime(d) > t) return d;
            ++d;
        }
        revert NoSessionAhead();
    }

    function nextSessionDay() external view returns (uint32) {
        return targetDay(block.timestamp);
    }

    // ------------------------------------------------------------------ calls

    /// @notice Make up/down calls on one or more stocks for the next session.
    /// @param stockIds stocks to call (each at most once per day per player)
    /// @param ups true = up, false = down
    /// @param holderStockId stock whose token balance is checked for the holder tier, or 255 to skip
    function callMany(uint8[] calldata stockIds, bool[] calldata ups, uint8 holderStockId) external {
        uint256 n = stockIds.length;
        if (n == 0 || n > MAX_STOCKS || n != ups.length) revert BadInput();
        uint32 day = targetDay(block.timestamp);
        bool holder = _isHolder(msg.sender, holderStockId);
        for (uint256 i; i < n; ++i) {
            _call(stockIds[i], ups[i], day, holder);
        }
    }

    function _call(uint8 stockId, bool up, uint32 day, bool holder) internal {
        if (stockId >= _stocks.length) revert UnknownStock(stockId);
        Stock storage st = _stocks[stockId];
        if (!st.enabled) revert StockDisabled(stockId);
        bytes32 key = callKey(msg.sender, stockId, day);
        if (callIndexPlusOne[key] != 0) revert AlreadyCalled(stockId, day);
        Session storage s = sessions[stockId][day];
        if (s.status != PENDING) revert SessionClosed(stockId, day);

        (uint80 roundId, int256 price,, uint256 updatedAt,) = IAggregatorV3(st.feed).latestRoundData();
        if (price <= 0 || updatedAt == 0 || updatedAt > block.timestamp) revert BadFeedPrice(stockId);
        if (block.timestamp - updatedAt > MAX_CALL_STALENESS) revert StaleFeed(stockId);

        if (s.callCount == 0) {
            s.multiplierAtFirstCall = _multiplier(st.token);
            s.firstRefPrice = price;
            ++pendingSessions[stockId];
        }
        ++s.callCount;
        ++dayCallCount[day];

        calls.push(
            Call({
                player: msg.sender,
                stockId: stockId,
                day: day,
                up: up,
                holder: holder,
                calledAt: uint64(block.timestamp),
                refRoundId: roundId,
                refPrice: price
            })
        );
        uint256 callId = calls.length - 1;
        callIndexPlusOne[key] = callId + 1;
        emit Called(callId, msg.sender, stockId, day, up, holder, roundId, price);
    }

    /// @notice True if `player` holds at least $0.20 of stock `holderStockId`'s token, valued with that
    ///         stock's live feed price right now. Never reverts.
    function isHolderNow(address player, uint8 holderStockId) external view returns (bool) {
        return _isHolder(player, holderStockId);
    }

    function _isHolder(address player, uint8 holderStockId) internal view returns (bool) {
        if (holderStockId == NO_HOLDER || holderStockId >= _stocks.length) return false;
        Stock storage st = _stocks[holderStockId];
        if (st.token == address(0)) return false;
        uint256 bal = _balanceOf(st.token, player);
        if (bal == 0) return false;
        (bool ok, int256 price, uint256 updatedAt) = _latestSafe(st.feed);
        if (!ok || price <= 0 || updatedAt == 0 || updatedAt > block.timestamp) return false;
        if (block.timestamp - updatedAt > MAX_CALL_STALENESS) return false;
        // bal * price / 1e8 >= HOLDER_MIN_E8, rearranged so it can't overflow
        uint256 p = uint256(price);
        uint256 minBal = (HOLDER_MIN_E8 * 1e8 + p - 1) / p;
        return bal >= minBal;
    }

    // ------------------------------------------------------------- settlement

    /// @notice Settle one session with a round-id proof: `roundId` must be the latest feed round at or
    ///         before settleTime(day). Anyone can call. Verified against the feed's own history.
    function settle(uint8 stockId, uint32 day, uint80 roundId) public {
        Session storage s = sessions[stockId][day];
        if (s.callCount == 0) revert NoSession();
        if (s.status != PENDING) revert NotPending();
        uint256 st = settleTime(day);
        if (block.timestamp < st) revert TooEarly();
        if (closedProven[day]) revert MarketWasClosed();

        Stock storage stock = _stocks[stockId];
        (int256 price, uint256 updatedAt) = _verifyRoundAt(stock.feed, roundId, st);

        if (updatedAt >= openTime(day)) {
            // this feed printed after the bell, which proves the market opened
            if (!openProven[day]) {
                openProven[day] = true;
                emit OpenProven(day, stockId, roundId);
            }
        } else if (!openProven[day]) {
            // a quiet feed only settles once some listed feed has proven the market opened that day
            revert MarketOpenNotProven();
        }

        if (st - updatedAt > MAX_SETTLE_STALENESS) {
            _void(stockId, day, VOID_STALE_FEED);
            return;
        }
        if (_multiplier(stock.token) != s.multiplierAtFirstCall) {
            _void(stockId, day, VOID_MULTIPLIER_CHANGED);
            return;
        }

        uint8 status = price > s.firstRefPrice ? UP : (price < s.firstRefPrice ? DOWN : FLAT);
        s.status = status;
        s.settleRoundId = roundId;
        s.settlePrice = price;
        s.settleUpdatedAt = uint64(updatedAt);
        --pendingSessions[stockId];
        emit Settled(stockId, day, status, roundId, price, uint64(updatedAt));
    }

    /// @notice Settle many sessions. Skips (never reverts on) sessions that are empty, final, not ready
    ///         or have a bad proof, so it can be bundled in front of a player's calls safely.
    function settleMany(uint8[] calldata stockIds, uint32[] calldata dayList, uint80[] calldata roundIds)
        external
        returns (uint256 settled)
    {
        uint256 n = stockIds.length;
        if (n != dayList.length || n != roundIds.length) revert BadInput();
        for (uint256 i; i < n; ++i) {
            Session storage s = sessions[stockIds[i]][dayList[i]];
            if (s.callCount == 0 || s.status != PENDING) continue;
            try this.settle(stockIds[i], dayList[i], roundIds[i]) {
                ++settled;
            } catch {
                emit SettleSkipped(stockIds[i], dayList[i]);
            }
        }
    }

    /// @notice Prove the market opened on `day`: listed feed `stockId` has a round with
    ///         openTime(day) <= updatedAt <= settleTime(day). Lets quiet feeds settle.
    function proveOpen(uint32 day, uint8 stockId, uint80 roundId) external {
        if (stockId >= _stocks.length) revert UnknownStock(stockId);
        if (closedProven[day]) revert MarketWasClosed();
        (bool ok,, uint256 updatedAt) = _roundData(_stocks[stockId].feed, roundId);
        if (!ok || updatedAt < openTime(day) || updatedAt > settleTime(day)) revert BadProof();
        if (!openProven[day]) {
            openProven[day] = true;
            emit OpenProven(day, stockId, roundId);
        }
    }

    /// @notice Void every pending session of `day` by proving that no enabled feed updated between the
    ///         bell and settleTime (the market was closed, e.g. an unscheduled closure or a holiday).
    /// @param lastRoundBeforeOpen one round id per enabled stock, in stock id order: the latest round at
    ///        or before settleTime, which must also be before the bell.
    function voidNoTrading(uint32 day, uint80[] calldata lastRoundBeforeOpen) external {
        uint256 st = settleTime(day);
        if (block.timestamp < st) revert TooEarly();
        if (closedProven[day]) return; // idempotent, so it is safe to bundle in front of a player's calls
        if (openProven[day]) revert MarketWasOpen();
        uint256 ot = openTime(day);
        uint256 len = _stocks.length;
        uint256 enabledCount;
        for (uint256 i; i < len; ++i) {
            if (_stocks[i].enabled) ++enabledCount;
        }
        if (enabledCount == 0 || lastRoundBeforeOpen.length != enabledCount) revert BadInput();
        uint256 j;
        for (uint256 i; i < len; ++i) {
            Stock storage stock = _stocks[i];
            if (!stock.enabled) continue;
            (, uint256 updatedAt) = _verifyRoundAt(stock.feed, lastRoundBeforeOpen[j], st);
            if (updatedAt >= ot) revert MarketWasOpen();
            ++j;
        }
        closedProven[day] = true;
        emit DayClosed(day);
        for (uint256 i; i < len; ++i) {
            Session storage s = sessions[uint8(i)][day];
            if (s.callCount != 0 && s.status == PENDING) _void(uint8(i), day, VOID_NO_TRADING);
        }
    }

    // ------------------------------------------------------------------ owner

    /// @notice Emergency void (e.g. a corporate action announced minutes before the bell). The only
    ///         trusted power over results; only while PENDING and until settleTime + 48h.
    function adminVoid(uint8 stockId, uint32 day) external onlyOwner {
        Session storage s = sessions[stockId][day];
        if (s.callCount == 0) revert NoSession();
        if (s.status != PENDING) revert NotPending();
        if (block.timestamp > settleTime(day) + ADMIN_VOID_WINDOW) revert TooLate();
        _void(stockId, day, VOID_ADMIN);
    }

    /// @notice Add (stockId == stocksLength()) or update a stock. Feed/token can only change when the
    ///         stock has no pending sessions.
    function setStock(uint8 stockId, address feed, address token, bool enabled, string calldata symbol)
        external
        onlyOwner
    {
        if (feed == address(0) || bytes(symbol).length == 0) revert BadInput();
        if (stockId == _stocks.length) {
            if (_stocks.length >= MAX_STOCKS) revert TooManyStocks();
            _stocks.push(Stock({feed: feed, token: token, enabled: enabled, symbol: symbol}));
        } else {
            if (stockId > _stocks.length) revert UnknownStock(stockId);
            Stock storage s = _stocks[stockId];
            if ((s.feed != feed || s.token != token) && pendingSessions[stockId] != 0) {
                revert StockHasPendingSessions();
            }
            s.feed = feed;
            s.token = token;
            s.enabled = enabled;
            s.symbol = symbol;
        }
        emit StockSet(stockId, feed, token, enabled, symbol);
    }

    /// @notice Mark a market holiday. Only for days at least 2 days ahead that have no calls yet.
    function setHoliday(uint32 day, bool closed) external onlyOwner {
        if (day < today() + NOTICE_DAYS) revert NoticeTooShort();
        if (dayCallCount[day] != 0) revert DayHasCalls();
        isHoliday[day] = closed;
        emit HolidaySet(day, closed);
    }

    /// @notice Schedule a new bell offset (e.g. 13:30 UTC when New York moves to EDT) from `fromDay`
    ///         onward. Needs 2 days notice. A not-yet-locked pending change is replaced.
    function scheduleOpenOffset(uint32 fromDay, uint32 newOffset) external onlyOwner {
        if (newOffset < MIN_OFFSET || newOffset > MAX_OFFSET) revert BadInput();
        uint32 minDay = today() + NOTICE_DAYS;
        if (fromDay < minDay) revert NoticeTooShort();
        OffsetChange memory last = _offsets[_offsets.length - 1];
        if (last.fromDay > today()) {
            // a future change exists; it can only be replaced while it is still >= 2 days ahead
            if (last.fromDay < minDay) revert ScheduleLocked();
            _offsets.pop();
            last = _offsets[_offsets.length - 1];
        }
        if (fromDay <= last.fromDay) revert BadInput();
        _offsets.push(OffsetChange({fromDay: fromDay, offset: newOffset}));
        emit OpenOffsetScheduled(fromDay, newOffset);
    }

    // ------------------------------------------------------------------ views

    function callKey(address player, uint8 stockId, uint32 day) public pure returns (bytes32) {
        return keccak256(abi.encode(player, stockId, day));
    }

    /// @notice Per-call result: WIN / LOSS / FLAT against the call's own refPrice, VOID or PENDING.
    function resultOf(uint256 callId) public view returns (uint8) {
        Call storage c = calls[callId];
        Session storage s = sessions[c.stockId][c.day];
        if (s.status == PENDING) return RESULT_PENDING;
        if (s.status == VOID) return RESULT_VOID;
        if (s.settlePrice == c.refPrice) return RESULT_FLAT;
        bool wentUp = s.settlePrice > c.refPrice;
        return wentUp == c.up ? RESULT_WIN : RESULT_LOSS;
    }

    /// @notice +1 win, -1 loss, 0 otherwise.
    function pointsOf(uint256 callId) external view returns (int8) {
        uint8 r = resultOf(callId);
        return r == RESULT_WIN ? int8(1) : (r == RESULT_LOSS ? int8(-1) : int8(0));
    }

    function stocks(uint256 stockId) external view returns (Stock memory) {
        return _stocks[stockId];
    }

    function stocksLength() external view returns (uint256) {
        return _stocks.length;
    }

    function getStocks() external view returns (Stock[] memory) {
        return _stocks;
    }

    function callsLength() external view returns (uint256) {
        return calls.length;
    }

    /// @notice Page through calls (the leaderboard indexer reads this; no event logs needed).
    function getCalls(uint256 start, uint256 count) external view returns (Call[] memory out) {
        uint256 len = calls.length;
        if (start >= len) return new Call[](0);
        uint256 end = start + count > len ? len : start + count;
        out = new Call[](end - start);
        for (uint256 i = start; i < end; ++i) {
            out[i - start] = calls[i];
        }
    }

    function getSessions(uint8[] calldata stockIds, uint32[] calldata dayList)
        external
        view
        returns (Session[] memory out)
    {
        if (stockIds.length != dayList.length) revert BadInput();
        out = new Session[](stockIds.length);
        for (uint256 i; i < stockIds.length; ++i) {
            out[i] = sessions[stockIds[i]][dayList[i]];
        }
    }

    function offsetChanges() external view returns (OffsetChange[] memory) {
        return _offsets;
    }

    // --------------------------------------------------------------- internal

    function _void(uint8 stockId, uint32 day, uint8 reason) internal {
        Session storage s = sessions[stockId][day];
        s.status = VOID;
        s.voidReason = reason;
        --pendingSessions[stockId];
        emit Voided(stockId, day, reason);
    }

    /// @dev Checks that `roundId` is the latest round of `feed` at or before `t`: it exists, it was
    ///      updated at or before `t`, and the next round (same phase, else first round of the next
    ///      phase) either doesn't exist or was updated after `t`.
    function _verifyRoundAt(address feed, uint80 roundId, uint256 t)
        internal
        view
        returns (int256 price, uint256 updatedAt)
    {
        if (uint64(roundId) == 0) revert BadProof();
        bool ok;
        (ok, price, updatedAt) = _roundData(feed, roundId);
        if (!ok || updatedAt == 0 || updatedAt > t || price <= 0) revert BadProof();

        (bool okNext,, uint256 nextUpdatedAt) = _roundData(feed, roundId + 1);
        if (okNext && nextUpdatedAt != 0) {
            if (nextUpdatedAt <= t) revert BadProof();
        } else {
            uint80 nextPhaseFirst = uint80((((uint256(roundId) >> 64) + 1) << 64) | 1);
            (bool okPhase,, uint256 phaseUpdatedAt) = _roundData(feed, nextPhaseFirst);
            if (okPhase && phaseUpdatedAt != 0 && phaseUpdatedAt <= t) revert BadProof();
        }
    }

    function _roundData(address feed, uint80 roundId)
        internal
        view
        returns (bool ok, int256 answer, uint256 updatedAt)
    {
        try IAggregatorV3(feed).getRoundData(roundId) returns (
            uint80, int256 a, uint256, uint256 u, uint80
        ) {
            return (true, a, u);
        } catch {
            return (false, 0, 0);
        }
    }

    function _latestSafe(address feed) internal view returns (bool ok, int256 answer, uint256 updatedAt) {
        try IAggregatorV3(feed).latestRoundData() returns (uint80, int256 a, uint256, uint256 u, uint80) {
            return (true, a, u);
        } catch {
            return (false, 0, 0);
        }
    }

    /// @dev B20 stock tokens are precompiles, so use a raw staticcall and treat short return data as 0.
    function _balanceOf(address token, address player) internal view returns (uint256) {
        (bool ok, bytes memory ret) = token.staticcall(abi.encodeWithSelector(0x70a08231, player));
        if (!ok || ret.length < 32) return 0;
        return abi.decode(ret, (uint256));
    }

    /// @dev B20 `multiplier()` (selector 0x1b3ed722). 0 when the token is unset or the read fails.
    function _multiplier(address token) internal view returns (uint256) {
        if (token == address(0)) return 0;
        (bool ok, bytes memory ret) = token.staticcall(abi.encodeWithSelector(0x1b3ed722));
        if (!ok || ret.length < 32) return 0;
        return abi.decode(ret, (uint256));
    }
}
