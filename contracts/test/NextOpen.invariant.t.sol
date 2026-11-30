// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {NextOpen} from "../src/NextOpen.sol";
import {MockFeed} from "../src/mocks/MockFeed.sol";
import {MockStockToken} from "../src/mocks/MockStockToken.sol";

/// @dev Random players call, time moves, prices move, anyone settles or voids. Ghost state checks that
///      terminal results never change.
contract Handler is Test {
    NextOpen public no;
    MockFeed[2] public feeds;
    MockStockToken public token;
    address[3] public actors;

    struct Key {
        uint8 stockId;
        uint32 day;
    }

    Key[] public keys;
    mapping(bytes32 => bool) public seenKey;
    mapping(bytes32 => uint8) public terminal; // first terminal status seen (0 = none yet)
    bool public terminalChanged;
    uint256 public settles;
    uint256 public voids;

    constructor(NextOpen no_, MockFeed[2] memory feeds_, MockStockToken token_) {
        no = no_;
        feeds = feeds_;
        token = token_;
        actors = [makeAddr("p1"), makeAddr("p2"), makeAddr("p3")];
    }

    function keysLength() external view returns (uint256) {
        return keys.length;
    }

    function call(uint256 actorSeed, uint256 stockSeed, bool up, bool both) external {
        address a = actors[actorSeed % 3];
        uint8 s = uint8(stockSeed % 2);
        uint8[] memory ids = new uint8[](both ? 2 : 1);
        bool[] memory ups = new bool[](ids.length);
        ids[0] = s;
        ups[0] = up;
        if (both) {
            ids[1] = 1 - s;
            ups[1] = !up;
        }
        uint32 day = no.targetDay(block.timestamp);
        vm.prank(a);
        try no.callMany(ids, ups, 0) {
            for (uint256 i; i < ids.length; ++i) {
                bytes32 k = keccak256(abi.encode(ids[i], day));
                if (!seenKey[k]) {
                    seenKey[k] = true;
                    keys.push(Key(ids[i], day));
                }
            }
        } catch {}
        _check();
    }

    function move(uint256 secs, uint256 priceSeed, uint256 feedSeed) external {
        secs = bound(secs, 1 minutes, 2 days);
        vm.warp(block.timestamp + secs);
        feeds[feedSeed % 2].pushNow(int256(100e8 + (priceSeed % 100e8)));
        _check();
    }

    function settleOne(uint256 seed) external {
        if (keys.length == 0) return;
        Key memory k = keys[seed % keys.length];
        uint256 st = no.settleTime(k.day);
        if (block.timestamp < st) return;
        uint80 r = _roundAt(feeds[k.stockId], st);
        if (r == 0) return;
        // try to prove open with any feed that printed in the window, then settle
        for (uint8 i; i < 2; ++i) {
            uint80 w = _roundAt(feeds[i], st);
            if (w != 0) try no.proveOpen(k.day, i, w) {} catch {}
        }
        try no.settle(k.stockId, k.day, r) {
            ++settles;
        } catch {}
        _check();
    }

    function voidDay(uint256 seed) external {
        if (keys.length == 0) return;
        Key memory k = keys[seed % keys.length];
        uint256 st = no.settleTime(k.day);
        if (block.timestamp < st) return;
        uint80[] memory h = new uint80[](2);
        h[0] = _roundAt(feeds[0], st);
        h[1] = _roundAt(feeds[1], st);
        if (h[0] == 0 || h[1] == 0) return;
        try no.voidNoTrading(k.day, h) {
            ++voids;
        } catch {}
        _check();
    }

    /// @dev latest round with updatedAt <= t (0 if none)
    function _roundAt(MockFeed f, uint256 t) internal view returns (uint80) {
        (uint80 r,,,,) = f.latestRoundData();
        while (uint64(r) != 0) {
            (,,, uint256 u,) = f.getRoundData(r);
            if (u <= t) return r;
            r -= 1;
        }
        return 0;
    }

    function _check() internal {
        for (uint256 i; i < keys.length; ++i) {
            bytes32 k = keccak256(abi.encode(keys[i].stockId, keys[i].day));
            (uint8 st,,,,,,,) = no.sessions(keys[i].stockId, keys[i].day);
            if (terminal[k] != 0 && terminal[k] != st) terminalChanged = true;
            if (st != 0 && terminal[k] == 0) terminal[k] = st;
        }
    }
}

contract NextOpenInvariantTest is Test {
    NextOpen internal no;
    Handler internal handler;

    function setUp() public {
        vm.warp(uint256(20787) * 1 days + 9 hours);
        MockFeed[2] memory feeds;
        NextOpen.Stock[] memory s = new NextOpen.Stock[](2);
        MockStockToken token = new MockStockToken(address(this), "NVDA", "NVDAc");
        for (uint256 i; i < 2; ++i) {
            feeds[i] = new MockFeed(address(this), "f");
            feeds[i].pushNow(150e8);
            s[i] = NextOpen.Stock(address(feeds[i]), i == 0 ? address(token) : address(0), true, i == 0 ? "NVDA" : "TSLA");
        }
        no = new NextOpen(address(this), s, new uint32[](0), 52200);
        token.mint(makeAddr("p1"), 1e8); // p1 is a verified holder
        handler = new Handler(no, feeds, token);
        feeds[0].transferOwnership(address(handler));
        feeds[1].transferOwnership(address(handler));
        token.transferOwnership(address(handler));
        targetContract(address(handler));
    }

    /// invariant 1: at most one call per (player, stock, day); 2: no call at or after the bell
    function invariant_callsUniqueAndBeforeBell() public view {
        uint256 n = no.callsLength();
        NextOpen.Call[] memory cs = no.getCalls(0, n);
        for (uint256 i; i < n; ++i) {
            assertEq(no.callIndexPlusOne(no.callKey(cs[i].player, cs[i].stockId, cs[i].day)), i + 1);
            assertLt(cs[i].calledAt, no.openTime(cs[i].day));
            assertTrue(no.isTradingDay(cs[i].day));
        }
    }

    /// invariant 3: a session leaves PENDING exactly once
    function invariant_terminalStatusesNeverChange() public view {
        assertFalse(handler.terminalChanged());
    }

    /// invariant 5: no function moves ETH or tokens
    function invariant_holdsNothing() public view {
        assertEq(address(no).balance, 0);
    }

    /// accounting: pendingSessions matches the sessions actually pending
    function invariant_pendingCountMatches() public view {
        uint256[2] memory pending;
        uint256 k = handler.keysLength();
        for (uint256 i; i < k; ++i) {
            (uint8 sid, uint32 day) = handler.keys(i);
            (uint8 st,, uint32 cc,,,,,) = no.sessions(sid, day);
            if (cc != 0 && st == 0) ++pending[sid];
        }
        assertEq(no.pendingSessions(0), pending[0]);
        assertEq(no.pendingSessions(1), pending[1]);
    }

    /// results are consistent with stored prices
    function invariant_resultsMatchPrices() public view {
        uint256 n = no.callsLength();
        NextOpen.Call[] memory cs = no.getCalls(0, n);
        for (uint256 i; i < n; ++i) {
            (uint8 st,,,,, int256 sp,,) = no.sessions(cs[i].stockId, cs[i].day);
            uint8 r = no.resultOf(i);
            if (st == 0) assertEq(r, 0);
            else if (st == 4) assertEq(r, 4);
            else if (sp == cs[i].refPrice) assertEq(r, 3);
            else assertEq(r, (sp > cs[i].refPrice) == cs[i].up ? 1 : 2);
        }
    }
}
