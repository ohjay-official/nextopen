// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {BaseTest} from "./Base.t.sol";
import {NextOpen} from "../src/NextOpen.sol";
import {MockFeed} from "../src/mocks/MockFeed.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract NextOpenTimeTest is BaseTest {
    function test_targetDay_beforeBellIsToday() public view {
        assertEq(no.targetDay(open_(MON) - 1), MON);
        assertEq(no.nextSessionDay(), MON);
    }

    function test_targetDay_atOrAfterBellIsNextTradingDay() public view {
        assertEq(no.targetDay(open_(MON)), TUE);
        assertEq(no.targetDay(open_(MON) + 5 hours), TUE);
    }

    function test_targetDay_fridayAfterBellIsMonday() public view {
        assertEq(no.targetDay(open_(FRI) + 1), FRI + 3);
        assertEq(no.targetDay(uint256(FRI + 1) * 1 days + 12 hours), FRI + 3); // Saturday noon
    }

    function test_targetDay_skipsScheduledHoliday() public view {
        // Thu 24 Dec after the bell -> Fri 25 Dec is a holiday -> Mon 28 Dec
        assertEq(no.targetDay(open_(XMAS - 1) + 1), XMAS + 3);
    }

    function test_times() public view {
        assertEq(no.openTime(MON), open_(MON));
        assertEq(no.settleTime(MON), open_(MON) + 1800);
        assertTrue(no.isTradingDay(MON));
        assertFalse(no.isTradingDay(MON - 1)); // Sunday
        assertFalse(no.isTradingDay(MON - 2)); // Saturday
        assertFalse(no.isTradingDay(XMAS));
    }

    function test_scheduleOpenOffset_appliesOnlyFromDay() public {
        vm.prank(owner);
        no.scheduleOpenOffset(MON + 7, 48600); // 13:30 UTC
        assertEq(no.openTime(MON + 6), uint256(MON + 6) * 1 days + OFFSET);
        assertEq(no.openTime(MON + 7), uint256(MON + 7) * 1 days + 48600);
        assertEq(no.openTime(MON + 30), uint256(MON + 30) * 1 days + 48600);
    }

    function test_scheduleOpenOffset_rules() public {
        vm.startPrank(owner);
        vm.expectRevert(NextOpen.NoticeTooShort.selector);
        no.scheduleOpenOffset(MON + 1, 48600);
        vm.expectRevert(NextOpen.BadInput.selector);
        no.scheduleOpenOffset(MON + 7, 1 hours);
        no.scheduleOpenOffset(MON + 7, 48600);
        no.scheduleOpenOffset(MON + 8, 48600); // replaces the pending change while >= 2 days ahead
        assertEq(no.openTime(MON + 7), uint256(MON + 7) * 1 days + OFFSET);
        vm.stopPrank();
        // once the change is only 1 day away it is locked
        vm.warp(uint256(MON + 7) * 1 days + 1);
        vm.prank(owner);
        vm.expectRevert(NextOpen.ScheduleLocked.selector);
        no.scheduleOpenOffset(MON + 20, 50000);
        // after it took effect, a new one can be scheduled and history stays intact
        vm.warp(uint256(MON + 9) * 1 days);
        vm.prank(owner);
        no.scheduleOpenOffset(MON + 20, 52200);
        assertEq(no.openTime(MON + 6), uint256(MON + 6) * 1 days + OFFSET);
        assertEq(no.openTime(MON + 10), uint256(MON + 10) * 1 days + 48600);
        assertEq(no.openTime(MON + 21), uint256(MON + 21) * 1 days + 52200);
        assertEq(no.offsetChanges().length, 3);
    }

    function test_scheduleOpenOffset_onlyOwner() public {
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        vm.prank(alice);
        no.scheduleOpenOffset(MON + 7, 48600);
    }

    function test_setHoliday_rules() public {
        vm.startPrank(owner);
        vm.expectRevert(NextOpen.NoticeTooShort.selector);
        no.setHoliday(MON + 1, true);
        no.setHoliday(MON + 2, true);
        assertFalse(no.isTradingDay(MON + 2));
        no.setHoliday(MON + 2, false);
        vm.stopPrank();
        // a day that already has calls can't become a holiday
        vm.warp(open_(FRI) + 1); // calls now target Mon 7 Dec
        feeds[0].pushNow(151e8);
        callAs(alice, 0, true);
        vm.prank(owner);
        vm.expectRevert(NextOpen.DayHasCalls.selector);
        no.setHoliday(FRI + 3, true);
    }

    function test_setHoliday_onlyOwner() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        no.setHoliday(MON + 5, true);
    }

    function test_constructor_validates() public {
        NextOpen.Stock[] memory s = new NextOpen.Stock[](1);
        s[0] = NextOpen.Stock(address(0), address(0), true, "X");
        vm.expectRevert(NextOpen.BadInput.selector);
        new NextOpen(owner, s, new uint32[](0), OFFSET);
        s[0] = NextOpen.Stock(address(feeds[0]), address(0), true, "X");
        vm.expectRevert(NextOpen.BadInput.selector);
        new NextOpen(owner, s, new uint32[](0), 100);
    }
}

contract NextOpenCallTest is BaseTest {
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

    function test_callMany_storesEverything() public {
        (uint8[] memory ids, bool[] memory ups) = two(0, true, 1, false);
        uint80 r0 = latestRound(0);
        vm.expectEmit(address(no));
        emit Called(0, alice, 0, MON, true, false, r0, 150e8);
        vm.prank(alice);
        no.callMany(ids, ups, 255);

        assertEq(no.callsLength(), 2);
        (address p, uint8 sid, uint32 day, bool up, bool holder, uint64 at, uint80 rr, int256 rp) = no.calls(1);
        assertEq(p, alice);
        assertEq(sid, 1);
        assertEq(day, MON);
        assertFalse(up);
        assertFalse(holder);
        assertEq(at, block.timestamp);
        assertEq(rr, latestRound(1));
        assertEq(rp, 400e8);
        assertEq(no.callIndexPlusOne(no.callKey(alice, 1, MON)), 2);
        assertEq(no.dayCallCount(MON), 2);
        assertEq(no.pendingSessions(0), 1);
        (,, uint32 cc,,,, int256 firstRef, uint256 mult) = no.sessions(0, MON);
        assertEq(cc, 1);
        assertEq(firstRef, 150e8);
        assertEq(mult, 1e18);
        NextOpen.Call[] memory page = no.getCalls(0, 10);
        assertEq(page.length, 2);
        assertEq(page[1].refPrice, 400e8);
        assertEq(no.getCalls(5, 10).length, 0);
    }

    function test_revert_doubleCall() public {
        callAs(alice, 0, true);
        (uint8[] memory ids, bool[] memory ups) = one(0, false);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(NextOpen.AlreadyCalled.selector, uint8(0), MON));
        no.callMany(ids, ups, 255);
        // same stock twice in one batch
        (ids, ups) = two(1, true, 1, false);
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(NextOpen.AlreadyCalled.selector, uint8(1), MON));
        no.callMany(ids, ups, 255);
    }

    function test_sameStockNextDayIsAllowed() public {
        callAs(alice, 0, true);
        vm.warp(open_(MON) + 1);
        callAs(alice, 0, false);
        (,, uint32 d,,,,,) = no.calls(1);
        assertEq(d, TUE);
    }

    function test_revert_badInputs() public {
        vm.startPrank(alice);
        vm.expectRevert(NextOpen.BadInput.selector);
        no.callMany(new uint8[](0), new bool[](0), 255);
        vm.expectRevert(NextOpen.BadInput.selector);
        no.callMany(new uint8[](2), new bool[](1), 255);
        vm.expectRevert(NextOpen.BadInput.selector);
        no.callMany(new uint8[](33), new bool[](33), 255);
        vm.stopPrank();
    }

    function test_revert_disabledAndUnknownStock() public {
        (uint8[] memory ids, bool[] memory ups) = one(2, true);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(NextOpen.StockDisabled.selector, uint8(2)));
        no.callMany(ids, ups, 255);
        (ids, ups) = one(7, true);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(NextOpen.UnknownStock.selector, uint8(7)));
        no.callMany(ids, ups, 255);
    }

    function test_revert_staleOrBadFeed() public {
        vm.warp(block.timestamp + 4 days + 2 hours); // last update now > 4 days old (Fri, before bell)
        (uint8[] memory ids, bool[] memory ups) = one(0, true);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(NextOpen.StaleFeed.selector, uint8(0)));
        no.callMany(ids, ups, 255);
        feeds[0].pushNow(0);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(NextOpen.BadFeedPrice.selector, uint8(0)));
        no.callMany(ids, ups, 255);
    }

    function test_holderTier_thresholdIsValuedAtCallTime() public {
        // $0.20 at $150 = 0.00133334 shares = 133_334 units (8 decimals)
        tokens[0].mint(alice, 133_333);
        uint256 c = callAsHolder(alice, 0, true, 0);
        (,,,, bool holder,,,) = no.calls(c);
        assertFalse(holder, "just under $0.20");
        tokens[0].mint(alice, 1);
        assertTrue(no.isHolderNow(alice, 0));
        c = callAsHolder(alice, 1, true, 0);
        (,,,, holder,,,) = no.calls(c);
        assertTrue(holder, "exactly $0.20");
        // price halves -> no longer worth $0.20
        feeds[0].pushNow(75e8);
        assertFalse(no.isHolderNow(alice, 0));
    }

    function test_holderTier_lostAfterSelling() public {
        tokens[0].mint(alice, 1e8);
        uint256 c = callAsHolder(alice, 0, true, 0);
        (,,,, bool holder,,,) = no.calls(c);
        assertTrue(holder);
        vm.prank(alice);
        tokens[0].transfer(bob, 1e8);
        c = callAsHolder(alice, 1, true, 0);
        (,,,, holder,,,) = no.calls(c);
        assertFalse(holder);
    }

    function test_holderTier_anyListedTokenEvenDisabledStock() public {
        tokens[2].mint(alice, 1e8); // COIN is disabled for calls but its token still counts
        uint256 c = callAsHolder(alice, 0, true, 2);
        (,,,, bool holder,,,) = no.calls(c);
        assertTrue(holder);
    }

    function test_holderTier_neverReverts() public {
        tokens[0].mint(alice, 1e8);
        vm.mockCallRevert(address(tokens[0]), abi.encodeWithSelector(0x70a08231, alice), "boom");
        uint256 c = callAsHolder(alice, 1, true, 0);
        (,,,, bool holder,,,) = no.calls(c);
        assertFalse(holder);
        assertFalse(no.isHolderNow(alice, 200));
        assertFalse(no.isHolderNow(alice, 255));
    }

    function test_holderTier_staleHolderFeedGivesOpenTier() public {
        tokens[0].mint(alice, 1e8);
        vm.warp(block.timestamp + 4 days + 2 hours);
        feeds[1].pushNow(401e8); // TSLA fresh, NVDA stale
        uint256 c = callAsHolder(alice, 1, true, 0);
        (,,,, bool holder,,,) = no.calls(c);
        assertFalse(holder);
    }

    function testFuzz_callNeverStoredAtOrAfterBell(uint256 t) public {
        t = bound(t, uint256(MON) * 1 days + 9 hours, uint256(MON + 60) * 1 days);
        vm.warp(t);
        feeds[0].pushNow(150e8);
        uint256 c = callAs(alice, 0, true);
        (,, uint32 day,,, uint64 at,,) = no.calls(c);
        assertLt(at, no.openTime(day));
        assertTrue(no.isTradingDay(day));
        assertEq(day, no.targetDay(t));
    }

    function test_noEthAccepted() public {
        vm.deal(alice, 1 ether);
        vm.prank(alice);
        (bool ok,) = address(no).call{value: 1}("");
        assertFalse(ok);
        (uint8[] memory ids, bool[] memory ups) = one(0, true);
        vm.prank(alice);
        (ok,) = address(no).call{value: 1}(abi.encodeCall(NextOpen.callMany, (ids, ups, 255)));
        assertFalse(ok);
        assertEq(address(no).balance, 0);
    }
}

contract NextOpenSettleTest is BaseTest {
    function _pushInWindow(uint8 id, int256 price, uint256 minutesAfterBell) internal returns (uint80) {
        return feeds[id].push(price, open_(MON) + minutesAfterBell * 1 minutes);
    }

    function test_settle_upAndResults() public {
        uint256 a = callAs(alice, 0, true);
        uint256 b = callAs(bob, 0, false);
        vm.warp(settle_(MON) + 10 minutes);
        uint80 r = _pushInWindow(0, 152e8, 12);
        feeds[0].push(160e8, settle_(MON) + 5 minutes); // after settleTime: must be ignored
        no.settle(0, MON, r);
        (uint8 st,) = status(0, MON);
        assertEq(st, no.UP());
        assertEq(no.resultOf(a), no.RESULT_WIN());
        assertEq(no.resultOf(b), no.RESULT_LOSS());
        assertEq(no.pointsOf(a), int8(1));
        assertEq(no.pointsOf(b), int8(-1));
        assertTrue(no.openProven(MON));
        assertEq(no.pendingSessions(0), 0);
        (,,, uint80 sr, uint64 su, int256 sp,,) = no.sessions(0, MON);
        assertEq(sr, r);
        assertEq(sp, 152e8);
        assertEq(su, open_(MON) + 12 minutes);
    }

    function test_settle_rejectsOlderLaterAndMissingRounds() public {
        callAs(alice, 0, true);
        uint80 older = latestRound(0);
        vm.warp(settle_(MON) + 10 minutes);
        uint80 r = _pushInWindow(0, 152e8, 12);
        uint80 later = feeds[0].push(153e8, settle_(MON) + 1);
        vm.expectRevert(NextOpen.BadProof.selector);
        no.settle(0, MON, older);
        vm.expectRevert(NextOpen.BadProof.selector);
        no.settle(0, MON, later);
        vm.expectRevert(NextOpen.BadProof.selector);
        no.settle(0, MON, later + 5);
        vm.expectRevert(NextOpen.BadProof.selector);
        no.settle(0, MON, uint80(1 << 64)); // aggregator round 0
        no.settle(0, MON, r);
    }

    function test_settle_roundExactlyAtSettleTimeCounts() public {
        callAs(alice, 0, true);
        vm.warp(settle_(MON));
        uint80 r = feeds[0].push(149e8, settle_(MON));
        no.settle(0, MON, r);
        (uint8 st,) = status(0, MON);
        assertEq(st, no.DOWN());
    }

    function test_settle_guards() public {
        vm.expectRevert(NextOpen.NoSession.selector);
        no.settle(0, MON, 1);
        callAs(alice, 0, true);
        vm.warp(settle_(MON) - 1);
        uint80 r = _pushInWindow(0, 152e8, 1);
        vm.expectRevert(NextOpen.TooEarly.selector);
        no.settle(0, MON, r);
        vm.warp(settle_(MON));
        no.settle(0, MON, r);
        vm.expectRevert(NextOpen.NotPending.selector);
        no.settle(0, MON, r);
    }

    function test_settle_isTimeInsensitive() public {
        callAs(alice, 0, true);
        vm.warp(settle_(MON) + 5 minutes);
        uint80 r = _pushInWindow(0, 152e8, 12);
        // many later rounds, settle 3 days late: same answer
        vm.warp(settle_(MON) + 3 days);
        for (uint256 i = 1; i <= 5; ++i) {
            feeds[0].push(int256(150e8 + i * 1e8), settle_(MON) + i * 1 hours);
        }
        no.settle(0, MON, r);
        (,,,,, int256 sp,,) = no.sessions(0, MON);
        assertEq(sp, 152e8);
    }

    function test_flat_isZeroForBothSides() public {
        uint256 a = callAs(alice, 0, true);
        uint256 b = callAs(bob, 0, false);
        vm.warp(settle_(MON) + 1);
        uint80 r = _pushInWindow(0, 150e8, 3);
        no.settle(0, MON, r);
        (uint8 st,) = status(0, MON);
        assertEq(st, no.FLAT());
        assertEq(no.resultOf(a), no.RESULT_FLAT());
        assertEq(no.resultOf(b), no.RESULT_FLAT());
        assertEq(no.pointsOf(a), int8(0));
    }

    function test_resultUsesEachCallsOwnRef() public {
        uint256 a = callAs(alice, 0, true); // ref 150
        vm.warp(block.timestamp + 1 hours);
        feeds[0].pushNow(155e8);
        uint256 b = callAs(bob, 0, true); // ref 155
        vm.warp(settle_(MON) + 1);
        uint80 r = _pushInWindow(0, 152e8, 3);
        no.settle(0, MON, r);
        assertEq(no.resultOf(a), no.RESULT_WIN());
        assertEq(no.resultOf(b), no.RESULT_LOSS());
        (uint8 st,) = status(0, MON);
        assertEq(st, no.UP()); // session status is vs the first call's ref (display only)
    }

    function test_phaseChange_lastRoundOfOldPhaseIsValid() public {
        callAs(alice, 0, true);
        vm.warp(settle_(MON) + 1 hours);
        uint80 r = _pushInWindow(0, 151e8, 5);
        feeds[0].newPhase();
        uint80 p2 = feeds[0].push(158e8, settle_(MON) + 10 minutes); // new phase starts after settleTime
        assertEq(p2 >> 64, 2);
        no.settle(0, MON, r);
        (,,,,, int256 sp,,) = no.sessions(0, MON);
        assertEq(sp, 151e8);
    }

    function test_phaseChange_supersededOldPhaseRoundIsRejected() public {
        callAs(alice, 0, true);
        vm.warp(settle_(MON) + 1 hours);
        uint80 r = _pushInWindow(0, 151e8, 5);
        feeds[0].newPhase();
        uint80 p2 = feeds[0].push(158e8, open_(MON) + 20 minutes); // new phase printed before settleTime
        vm.expectRevert(NextOpen.BadProof.selector);
        no.settle(0, MON, r);
        no.settle(0, MON, p2);
        (,,,,, int256 sp,,) = no.sessions(0, MON);
        assertEq(sp, 158e8);
    }

    function test_quietFeed_needsOpenProofThenSettles() public {
        uint256 a = callAs(alice, 0, true); // NVDA, ref = 150 from 08:00
        callAs(alice, 1, true); // TSLA
        vm.warp(settle_(MON) + 1);
        uint80 quiet = latestRound(0); // NVDA did not print after the bell
        vm.expectRevert(NextOpen.MarketOpenNotProven.selector);
        no.settle(0, MON, quiet);
        uint80 t = _pushInWindow(1, 402e8, 7);
        no.settle(1, MON, t); // TSLA proves the market opened
        no.settle(0, MON, quiet);
        assertEq(no.resultOf(a), no.RESULT_FLAT());
    }

    function test_proveOpen() public {
        callAs(alice, 0, true);
        vm.warp(settle_(MON) + 1);
        uint80 pre = latestRound(2);
        vm.expectRevert(NextOpen.BadProof.selector);
        no.proveOpen(MON, 2, pre); // COIN round before the bell proves nothing
        uint80 c = feeds[2].push(301e8, open_(MON) + 2 minutes);
        no.proveOpen(MON, 2, c); // even a disabled stock's feed proves the market opened
        assertTrue(no.openProven(MON));
        no.settle(0, MON, latestRound(0));
        vm.expectRevert(abi.encodeWithSelector(NextOpen.UnknownStock.selector, uint8(9)));
        no.proveOpen(MON, 9, c);
    }

    function test_staleFeed_voids() public {
        // Monday after the bell: calls target Tuesday. NVDA then stops printing (feed paused), so at
        // Tuesday's settleTime its last print (Mon 08:00) is 31h old. TSLA proves the market opened.
        vm.warp(open_(MON) + 1);
        uint256 a = callAs(alice, 0, true);
        callAs(alice, 1, true);
        vm.warp(settle_(TUE) + 1);
        no.settle(1, TUE, feeds[1].push(405e8, open_(TUE) + 3 minutes));
        no.settle(0, TUE, latestRound(0));
        (uint8 st, uint8 reason) = status(0, TUE);
        assertEq(st, no.VOID());
        assertEq(reason, no.VOID_STALE_FEED());
        assertEq(no.resultOf(a), no.RESULT_VOID());
        assertEq(no.pointsOf(a), int8(0));
    }

    function test_multiplierChange_voids() public {
        uint256 a = callAs(alice, 0, true);
        tokens[0].setMultiplier(2e18); // e.g. a split processed overnight
        vm.warp(settle_(MON) + 1);
        no.settle(0, MON, _pushInWindow(0, 75e8, 3));
        (uint8 st, uint8 reason) = status(0, MON);
        assertEq(st, no.VOID());
        assertEq(reason, no.VOID_MULTIPLIER_CHANGED());
        assertEq(no.resultOf(a), no.RESULT_VOID());
    }

    function test_settleMany_skipsAndNeverReverts() public {
        callAs(alice, 0, true);
        callAs(alice, 1, false);
        vm.warp(settle_(MON) + 1);
        uint80 r0 = _pushInWindow(0, 151e8, 3);
        uint80 r1 = _pushInWindow(1, 399e8, 4);
        uint8[] memory ids = new uint8[](4);
        uint32[] memory ds = new uint32[](4);
        uint80[] memory rs = new uint80[](4);
        ids[0] = 0; ds[0] = MON; rs[0] = r0;
        ids[1] = 1; ds[1] = MON; rs[1] = r1 - 1; // bad proof -> skipped
        ids[2] = 2; ds[2] = MON; rs[2] = 1; // empty session -> skipped
        ids[3] = 0; ds[3] = MON; rs[3] = r0; // already settled -> skipped
        uint256 n = no.settleMany(ids, ds, rs);
        assertEq(n, 1);
        (uint8 st,) = status(1, MON);
        assertEq(st, no.PENDING());
        rs[1] = r1;
        assertEq(no.settleMany(ids, ds, rs), 1);
        (st,) = status(1, MON);
        assertEq(st, no.DOWN());
        vm.expectRevert(NextOpen.BadInput.selector);
        no.settleMany(ids, new uint32[](1), rs);
    }

    function test_bundledRevealThenCall() public {
        // the app's one-tap batch: settle yesterday, then call today
        callAs(alice, 0, true);
        vm.warp(settle_(MON) + 2 hours);
        uint80 r = _pushInWindow(0, 151e8, 3);
        uint8[] memory ids = new uint8[](1);
        uint32[] memory ds = new uint32[](1);
        uint80[] memory rs = new uint80[](1);
        ids[0] = 0; ds[0] = MON; rs[0] = r;
        vm.startPrank(bob);
        no.settleMany(ids, ds, rs);
        (uint8[] memory cids, bool[] memory ups) = one(0, false);
        no.callMany(cids, ups, 255);
        vm.stopPrank();
        (,, uint32 d,,,,,) = no.calls(1);
        assertEq(d, TUE);
        assertEq(no.resultOf(0), no.RESULT_WIN());
    }
}

contract NextOpenVoidTest is BaseTest {
    function _hints() internal view returns (uint80[] memory h) {
        h = new uint80[](2); // enabled stocks only: NVDA, TSLA
        h[0] = latestRound(0);
        h[1] = latestRound(1);
    }

    function test_voidNoTrading_voidsEverySession() public {
        uint256 a = callAs(alice, 0, true);
        uint256 b = callAs(bob, 1, false);
        vm.warp(settle_(MON) + 1);
        no.voidNoTrading(MON, _hints());
        (uint8 st, uint8 reason) = status(0, MON);
        assertEq(st, no.VOID());
        assertEq(reason, no.VOID_NO_TRADING());
        (st,) = status(1, MON);
        assertEq(st, no.VOID());
        assertEq(no.resultOf(a), no.RESULT_VOID());
        assertEq(no.resultOf(b), no.RESULT_VOID());
        assertTrue(no.closedProven(MON));
        assertEq(no.pendingSessions(0), 0);
        uint80 r0 = latestRound(0);
        uint80[] memory h = _hints();
        vm.expectRevert(NextOpen.NotPending.selector);
        no.settle(0, MON, r0);
        no.voidNoTrading(MON, h); // idempotent: a second void is a no-op, never a revert
        assertTrue(no.closedProven(MON));
        vm.expectRevert(NextOpen.MarketWasClosed.selector);
        no.proveOpen(MON, 0, r0);
    }

    function test_voidNoTrading_revertsOnANormalDay() public {
        callAs(alice, 0, true);
        vm.warp(settle_(MON) + 1);
        feeds[1].push(401e8, open_(MON) + 3 minutes); // TSLA traded after the bell
        uint80[] memory h = _hints();
        vm.expectRevert(NextOpen.MarketWasOpen.selector);
        no.voidNoTrading(MON, h);
        // and hiding it with an older TSLA round fails the proof
        h[1] = h[1] - 1;
        vm.expectRevert(NextOpen.BadProof.selector);
        no.voidNoTrading(MON, h);
    }

    function test_voidNoTrading_guards() public {
        callAs(alice, 0, true);
        vm.warp(settle_(MON) - 1);
        uint80[] memory h = _hints();
        vm.expectRevert(NextOpen.TooEarly.selector);
        no.voidNoTrading(MON, h);
        vm.warp(settle_(MON) + 1);
        vm.expectRevert(NextOpen.BadInput.selector);
        no.voidNoTrading(MON, new uint80[](1));
        uint80[] memory three = new uint80[](3);
        three[0] = h[0];
        three[1] = h[1];
        three[2] = h[1];
        vm.expectRevert(NextOpen.BadInput.selector);
        no.voidNoTrading(MON, three);
        // once the market is proven open, voiding is impossible
        no.proveOpen(MON, 2, feeds[2].push(301e8, open_(MON) + 1));
        vm.expectRevert(NextOpen.MarketWasOpen.selector);
        no.voidNoTrading(MON, h);
    }

    function test_adminVoid() public {
        uint256 a = callAs(alice, 0, true);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        no.adminVoid(0, MON);
        vm.prank(owner);
        no.adminVoid(0, MON);
        (uint8 st, uint8 reason) = status(0, MON);
        assertEq(st, no.VOID());
        assertEq(reason, no.VOID_ADMIN());
        assertEq(no.resultOf(a), no.RESULT_VOID());
        // the voided session takes no new calls
        (uint8[] memory ids, bool[] memory ups) = one(0, true);
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(NextOpen.SessionClosed.selector, uint8(0), MON));
        no.callMany(ids, ups, 255);
        vm.prank(owner);
        vm.expectRevert(NextOpen.NotPending.selector);
        no.adminVoid(0, MON);
        vm.prank(owner);
        vm.expectRevert(NextOpen.NoSession.selector);
        no.adminVoid(1, MON);
    }

    function test_adminVoid_windowAndSettledSessions() public {
        callAs(alice, 0, true);
        callAs(alice, 1, true);
        vm.warp(settle_(MON) + 1);
        no.settle(0, MON, feeds[0].push(151e8, open_(MON) + 60));
        vm.prank(owner);
        vm.expectRevert(NextOpen.NotPending.selector);
        no.adminVoid(0, MON); // can't overturn a settled result
        vm.warp(settle_(MON) + 48 hours + 1);
        vm.prank(owner);
        vm.expectRevert(NextOpen.TooLate.selector);
        no.adminVoid(1, MON);
    }
}

contract NextOpenOwnerTest is BaseTest {
    function test_setStock_addAndUpdate() public {
        MockFeed f = new MockFeed(address(this), "Coinbase META");
        vm.startPrank(owner);
        no.setStock(3, address(f), address(0), true, "META");
        assertEq(no.stocksLength(), 4);
        vm.expectRevert(abi.encodeWithSelector(NextOpen.UnknownStock.selector, uint8(9)));
        no.setStock(9, address(f), address(0), true, "X");
        vm.expectRevert(NextOpen.BadInput.selector);
        no.setStock(3, address(0), address(0), true, "META");
        no.setStock(2, address(feeds[2]), address(tokens[2]), true, "COIN"); // enable COIN
        vm.stopPrank();
        assertTrue(no.stocks(2).enabled);
        assertEq(no.getStocks().length, 4);
    }

    function test_setStock_feedLockedWhilePending() public {
        callAs(alice, 0, true);
        MockFeed f = new MockFeed(address(this), "x");
        vm.prank(owner);
        vm.expectRevert(NextOpen.StockHasPendingSessions.selector);
        no.setStock(0, address(f), address(tokens[0]), true, "NVDA");
        vm.prank(owner);
        no.setStock(0, address(feeds[0]), address(tokens[0]), false, "NVDA"); // disabling is fine
        vm.warp(settle_(MON) + 1);
        no.settle(0, MON, feeds[0].push(151e8, open_(MON) + 60));
        vm.prank(owner);
        no.setStock(0, address(f), address(tokens[0]), true, "NVDA");
    }

    function test_setStock_onlyOwnerAndMax() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        no.setStock(3, address(feeds[0]), address(0), true, "X");
        vm.startPrank(owner);
        for (uint8 i = 3; i < 32; ++i) {
            no.setStock(i, address(feeds[0]), address(0), false, "X");
        }
        vm.expectRevert(NextOpen.TooManyStocks.selector);
        no.setStock(32, address(feeds[0]), address(0), false, "X");
        vm.stopPrank();
    }

    function test_ownable2Step() public {
        vm.prank(owner);
        no.transferOwnership(bob);
        assertEq(no.owner(), owner);
        vm.prank(bob);
        no.acceptOwnership();
        assertEq(no.owner(), bob);
    }
}
