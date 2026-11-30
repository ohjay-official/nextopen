// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {NextOpen} from "../src/NextOpen.sol";
import {IAggregatorV3} from "../src/interfaces/IAggregatorV3.sol";
import {NextOpenConfig} from "../script/NextOpenConfig.sol";
import {ReplayFixture as F} from "./fixtures/ReplayFixture.sol";

/// @notice Replays the real week of 23-27 Nov 2026 on a Base mainnet fork against the real Coinbase
///         Chainlink feed proxies: Mon-night calls, Tue/Wed/Fri settlements with round-id proofs, and
///         Thanksgiving (Thu 26 Nov, market closed) voided by the no-trading proof.
/// @dev    B20 stock tokens are precompiles that Foundry's EVM can't execute, so balanceOf and
///         multiplier() are mocked (known gap, covered by the mainnet smoke test). Uses a free public
///         RPC; override with BASE_RPC_URL_FOR_TESTS. Needs an archive-capable endpoint for 23 Nov.
contract ForkReplayTest is Test {
    NextOpen internal no;
    NextOpen.Stock[] internal cfg;
    address internal owner = makeAddr("owner");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    string internal rpc;

    function setUp() public {
        rpc = vm.envOr("BASE_RPC_URL_FOR_TESTS", string("https://mainnet.base.org"));
        vm.createSelectFork(rpc, F.BLOCK_T1_MON_NIGHT);
        NextOpen.Stock[] memory s = NextOpenConfig.mainnetStocks();
        for (uint256 i; i < s.length; ++i) {
            cfg.push(s[i]);
        }
        no = new NextOpen(owner, s, NextOpenConfig.holidays(), NextOpenConfig.OPEN_OFFSET_EST);
        vm.makePersistent(address(no));
        _mockTokens();
    }

    function _mockTokens() internal {
        for (uint256 i; i < cfg.length; ++i) {
            vm.mockCall(cfg[i].token, abi.encodeWithSelector(0x1b3ed722), abi.encode(uint256(1e18)));
            vm.mockCall(cfg[i].token, abi.encodeWithSelector(0x70a08231), abi.encode(uint256(0)));
        }
        // alice holds 1 NVDAc share
        vm.mockCall(cfg[0].token, abi.encodeWithSelector(0x70a08231, alice), abi.encode(uint256(1e8)));
    }

    function _roll(uint256 blockNumber) internal {
        vm.rollFork(blockNumber);
        _mockTokens();
    }

    function _callAll(address who, bool firstUp, uint8 holderId) internal {
        uint8[] memory ids = new uint8[](12);
        bool[] memory ups = new bool[](12);
        for (uint8 i; i < 12; ++i) {
            ids[i] = i;
            ups[i] = (i % 2 == 0) == firstUp;
        }
        vm.prank(who);
        no.callMany(ids, ups, holderId);
    }

    function _settleAll(uint32 day, uint80[12] memory rounds) internal returns (uint256) {
        uint8[] memory ids = new uint8[](12);
        uint32[] memory ds = new uint32[](12);
        uint80[] memory rs = new uint80[](12);
        for (uint8 i; i < 12; ++i) {
            ids[i] = i;
            ds[i] = day;
            rs[i] = rounds[i];
        }
        return no.settleMany(ids, ds, rs);
    }

    function _assertSettled(uint32 day, int256[12] memory prices) internal view {
        for (uint8 i; i < 12; ++i) {
            (uint8 st,,,,, int256 sp, int256 firstRef,) = no.sessions(i, day);
            assertEq(sp, prices[i], "settle price = real Chainlink round at settleTime");
            uint8 want = sp > firstRef ? 1 : (sp < firstRef ? 2 : 3);
            assertEq(st, want, "status matches the real move");
        }
    }

    function test_fork_replayThanksgivingWeek() public {
        // ---- Mon 23 Nov, 21:00 UTC: calls target Tue 24 Nov
        assertEq(no.nextSessionDay(), F.DAY_TUE);
        _callAll(alice, true, 0);
        uint8[] memory one = new uint8[](1);
        bool[] memory down = new bool[](1);
        vm.prank(bob);
        no.callMany(one, down, 0); // bob: NVDA down, holds nothing
        int256[12] memory refs = F.refPriceMonNight();
        for (uint256 i; i < 12; ++i) {
            (,,,, bool holder,,, int256 rp) = no.calls(i);
            assertEq(rp, refs[i], "ref = real feed price at call time");
            assertTrue(holder, "alice: $0.20+ of NVDAc at the live NVDA price");
        }
        (,,,, bool bobHolder,,,) = no.calls(12);
        assertFalse(bobHolder);

        // ---- Tue 24 Nov, 15:10 UTC: settle against the real rounds
        _roll(F.BLOCK_T2_TUE_AFTER_SETTLE);
        uint80[12] memory tue = F.settleRoundTue();
        vm.expectRevert(NextOpen.BadProof.selector);
        no.settle(0, F.DAY_TUE, tue[0] - 1); // an older round
        vm.expectRevert(NextOpen.BadProof.selector);
        no.settle(0, F.DAY_TUE, tue[0] + 1); // a later round (printed after 15:00 UTC) or none
        assertEq(_settleAll(F.DAY_TUE, tue), 12);
        _assertSettled(F.DAY_TUE, F.settlePriceTue());
        assertTrue(no.openProven(F.DAY_TUE));
        // alice's and bob's NVDA calls are opposite, so exactly one wins unless flat
        uint8 ra = no.resultOf(0);
        uint8 rb = no.resultOf(12);
        if (ra == 3) assertEq(rb, 3);
        else assertTrue((ra == 1 && rb == 2) || (ra == 2 && rb == 1));
        // after the bell, calls target Wednesday
        assertEq(no.nextSessionDay(), F.DAY_WED);
        _callAll(alice, false, 0);

        // ---- Wed 25 Nov, 21:00 UTC: settle Wednesday, call Thanksgiving (not in the holiday list,
        //      so the contract treats it as a normal day and must discover the closure itself)
        _roll(F.BLOCK_T3_WED_NIGHT);
        assertEq(_settleAll(F.DAY_WED, F.settleRoundWed()), 12);
        _assertSettled(F.DAY_WED, F.settlePriceWed());
        assertEq(no.nextSessionDay(), F.DAY_THU);
        _callAll(alice, true, 0);
        _callAll(bob, false, 255);

        // ---- Thu 26 Nov (Thanksgiving), 15:10 UTC: no feed printed after the bell
        _roll(F.BLOCK_T4_THU_AFTER_SETTLE);
        uint80[12] memory thu = F.voidHintsThu();
        vm.expectRevert(NextOpen.MarketOpenNotProven.selector);
        no.settle(0, F.DAY_THU, thu[0]);
        vm.expectRevert(NextOpen.BadProof.selector);
        no.proveOpen(F.DAY_THU, 0, thu[0]);
        uint80[] memory hints = new uint80[](12);
        for (uint256 i; i < 12; ++i) {
            hints[i] = thu[i];
        }
        no.voidNoTrading(F.DAY_THU, hints);
        for (uint8 i; i < 12; ++i) {
            (uint8 st, uint8 reason,,,,,,) = no.sessions(i, F.DAY_THU);
            assertEq(st, 4);
            assertEq(reason, 1);
        }
        assertEq(no.nextSessionDay(), F.DAY_FRI);
        _callAll(alice, true, 0);

        // ---- Fri 27 Nov, 15:10 UTC: a normal (early-close) day can't be voided, and settles
        _roll(F.BLOCK_T5_FRI_AFTER_SETTLE);
        uint80[12] memory fri = F.settleRoundFri();
        uint80[] memory friHints = new uint80[](12);
        for (uint256 i; i < 12; ++i) {
            friHints[i] = fri[i];
        }
        vm.expectRevert(NextOpen.MarketWasOpen.selector);
        no.voidNoTrading(F.DAY_FRI, friHints);
        vm.expectRevert(NextOpen.BadProof.selector);
        no.voidNoTrading(F.DAY_FRI, hints); // Thursday's stale rounds are not the latest before settle
        assertEq(_settleAll(F.DAY_FRI, fri), 12);
        _assertSettled(F.DAY_FRI, F.settlePriceFri());
        assertEq(address(no).balance, 0);
        assertEq(no.callsLength(), 12 + 1 + 12 + 12 + 12 + 12);
    }

    function test_fork_liveFeedsMatchConfig() public {
        vm.createSelectFork(rpc);
        NextOpen.Stock[] memory s = NextOpenConfig.mainnetStocks();
        string[13] memory syms = NextOpenConfig.symbols();
        for (uint256 i; i < s.length; ++i) {
            IAggregatorV3 f = IAggregatorV3(s[i].feed);
            assertEq(f.decimals(), 8);
            assertEq(f.description(), string.concat("Coinbase ", syms[i]));
            (, int256 answer,, uint256 updatedAt,) = f.latestRoundData();
            assertGt(answer, 0);
            assertGt(updatedAt, block.timestamp - 4 days, "fresh enough to call");
        }
    }

    function test_fork_create2DeployerExists() public {
        vm.createSelectFork(rpc);
        assertGt(NextOpenConfig.CREATE2_DEPLOYER.code.length, 0);
        assertGt(address(0xcA11bde05977b3631167028862bE2a173976CA11).code.length, 0); // Multicall3
    }
}
