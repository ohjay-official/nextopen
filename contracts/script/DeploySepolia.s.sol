// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {NextOpen} from "../src/NextOpen.sol";
import {NextOpenBadge} from "../src/NextOpenBadge.sol";
import {MockFeed} from "../src/mocks/MockFeed.sol";
import {MockStockToken} from "../src/mocks/MockStockToken.sol";
import {NextOpenConfig} from "./NextOpenConfig.sol";

/// @notice Base Sepolia rehearsal: 13 mock feeds (seeded with the 27 Nov mainnet prices, then kept in
///         sync by app/scripts/mirror-sepolia-feeds.mjs), 13 worthless mock stock tokens with a
///         one-share faucet, then NextOpen + NextOpenBadge with the same config as mainnet.
/// Usage (throwaway testnet key, never a real wallet):
///   forge script script/DeploySepolia.s.sol --rpc-url base_sepolia --broadcast --private-key $SEPOLIA_DEPLOYER_PK
/// Env: OWNER_ADDRESS (optional, default = deployer; hand over later with transferOwnership + acceptOwnership)
contract DeploySepolia is Script {
    function run() external {
        require(block.chainid == 84532 || block.chainid == 31337, "Base Sepolia or local anvil only");
        vm.startBroadcast();
        (, address deployer,) = vm.readCallers();
        address owner = vm.envOr("OWNER_ADDRESS", deployer);

        NextOpen.Stock[] memory s = NextOpenConfig.mainnetStocks();
        string[13] memory syms = NextOpenConfig.symbols();
        int256[13] memory seed = NextOpenConfig.seedPricesE8();
        for (uint256 i; i < s.length; ++i) {
            MockFeed f = new MockFeed(deployer, string.concat("Coinbase ", syms[i], " (Sepolia mock)"));
            f.push(seed[i], block.timestamp);
            MockStockToken t =
                new MockStockToken(deployer, string.concat(syms[i], " test share"), string.concat(syms[i], "c"));
            s[i].feed = address(f);
            s[i].token = address(t);
        }
        NextOpen no = new NextOpen(owner, s, NextOpenConfig.holidays(), NextOpenConfig.OPEN_OFFSET_EST);
        NextOpenBadge badge = new NextOpenBadge(owner);
        vm.stopBroadcast();

        console2.log("NextOpen", address(no));
        console2.log("NextOpenBadge", address(badge));
        console2.log("owner", owner);
        _write(no, badge, owner, s);
    }

    function _write(NextOpen no, NextOpenBadge badge, address owner, NextOpen.Stock[] memory s) internal {
        string memory k = "dep";
        vm.serializeUint(k, "chainId", block.chainid);
        vm.serializeUint(k, "deployedAt", block.timestamp);
        vm.serializeAddress(k, "owner", owner);
        vm.serializeAddress(k, "badge", address(badge));
        address[] memory feeds = new address[](s.length);
        address[] memory tokens = new address[](s.length);
        for (uint256 i; i < s.length; ++i) {
            feeds[i] = s[i].feed;
            tokens[i] = s[i].token;
        }
        vm.serializeAddress(k, "mockFeeds", feeds);
        vm.serializeAddress(k, "mockTokens", tokens);
        string memory json = vm.serializeAddress(k, "nextOpen", address(no));
        string memory name = block.chainid == 84532 ? "base-sepolia" : "local";
        vm.writeJson(json, string.concat("deployments/", name, ".json"));
    }
}
