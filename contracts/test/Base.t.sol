// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {NextOpen} from "../src/NextOpen.sol";
import {MockFeed} from "../src/mocks/MockFeed.sol";
import {MockStockToken} from "../src/mocks/MockStockToken.sol";

/// @dev Shared setup: 3 stocks on mock feeds (NVDA, TSLA enabled; COIN disabled), clock at
///      Mon 30 Nov 2026 09:00 UTC (day 20787), bell 14:30 UTC, settle 15:00 UTC.
abstract contract BaseTest is Test {
    NextOpen internal no;
    MockFeed[3] internal feeds;
    MockStockToken[3] internal tokens;
    address internal owner = makeAddr("owner");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");

    uint32 internal constant MON = 20787; // Mon 30 Nov 2026
    uint32 internal constant TUE = 20788;
    uint32 internal constant FRI = 20791; // Fri 4 Dec 2026
    uint32 internal constant XMAS = 20812; // Fri 25 Dec 2026
    uint32 internal constant OFFSET = 52200;

    function setUp() public virtual {
        vm.warp(uint256(MON) * 1 days + 9 hours);
        string[3] memory syms = ["NVDA", "TSLA", "COIN"];
        NextOpen.Stock[] memory s = new NextOpen.Stock[](3);
        for (uint256 i; i < 3; ++i) {
            feeds[i] = new MockFeed(address(this), string.concat("Coinbase ", syms[i]));
            tokens[i] = new MockStockToken(address(this), syms[i], string.concat(syms[i], "c"));
            s[i] = NextOpen.Stock(address(feeds[i]), address(tokens[i]), i < 2, syms[i]);
        }
        feeds[0].push(150e8, block.timestamp - 1 hours);
        feeds[1].push(400e8, block.timestamp - 1 hours);
        feeds[2].push(300e8, block.timestamp - 1 hours);
        uint32[] memory h = new uint32[](1);
        h[0] = XMAS;
        no = new NextOpen(owner, s, h, OFFSET);
    }

    // ------------------------------------------------------------ helpers

    function open_(uint32 day) internal pure returns (uint256) {
        return uint256(day) * 1 days + OFFSET;
    }

    function settle_(uint32 day) internal pure returns (uint256) {
        return open_(day) + 30 minutes;
    }

    function one(uint8 id, bool up) internal pure returns (uint8[] memory ids, bool[] memory ups) {
        ids = new uint8[](1);
        ups = new bool[](1);
        ids[0] = id;
        ups[0] = up;
    }

    function two(uint8 a, bool ua, uint8 b, bool ub) internal pure returns (uint8[] memory ids, bool[] memory ups) {
        ids = new uint8[](2);
        ups = new bool[](2);
        ids[0] = a;
        ups[0] = ua;
        ids[1] = b;
        ups[1] = ub;
    }

    function callAs(address who, uint8 id, bool up) internal returns (uint256 callId) {
        (uint8[] memory ids, bool[] memory ups) = one(id, up);
        vm.prank(who);
        no.callMany(ids, ups, 255);
        callId = no.callsLength() - 1;
    }

    function callAsHolder(address who, uint8 id, bool up, uint8 holderId) internal returns (uint256 callId) {
        (uint8[] memory ids, bool[] memory ups) = one(id, up);
        vm.prank(who);
        no.callMany(ids, ups, holderId);
        callId = no.callsLength() - 1;
    }

    function latestRound(uint8 id) internal view returns (uint80 r) {
        (r,,,,) = feeds[id].latestRoundData();
    }

    function status(uint8 id, uint32 day) internal view returns (uint8 st, uint8 reason) {
        (st, reason,,,,,,) = no.sessions(id, day);
    }
}
