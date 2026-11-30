// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {NextOpen} from "../src/NextOpen.sol";
import {NextOpenBadge} from "../src/NextOpenBadge.sol";
import {NextOpenConfig} from "./NextOpenConfig.sol";

/// @notice Base mainnet deploy through the standard CREATE2 deployer (0x4e59...956C), with the owner
///         passed explicitly. The production path is the app's /admin/deploy page, which sends the same
///         CREATE2 calls from Oh-Jay's burner smart wallet (no private key anywhere). This script is for
///         (a) a dry run on a mainnet fork and (b) printing the exact addresses /admin/deploy will create.
/// Dry run (no key, no broadcast):
///   OWNER_ADDRESS=0xBurner forge script script/DeployMainnet.s.sol --fork-url https://mainnet.base.org
/// Env: OWNER_ADDRESS (required, the burner smart wallet), SALT (optional bytes32, default "nextopen-v1")
contract DeployMainnet is Script {
    function run() external {
        require(block.chainid == 8453, "Base mainnet (or a fork of it) only");
        address owner = vm.envAddress("OWNER_ADDRESS");
        bytes32 salt = vm.envOr("SALT", bytes32("nextopen-v1"));
        require(NextOpenConfig.CREATE2_DEPLOYER.code.length > 0, "CREATE2 deployer missing");

        bytes memory noInit = abi.encodePacked(
            type(NextOpen).creationCode,
            abi.encode(owner, NextOpenConfig.mainnetStocks(), NextOpenConfig.holidays(), NextOpenConfig.OPEN_OFFSET_EST)
        );
        bytes memory badgeInit = abi.encodePacked(type(NextOpenBadge).creationCode, abi.encode(owner));
        address noAddr = _predict(salt, noInit);
        address badgeAddr = _predict(salt, badgeInit);
        console2.log("predicted NextOpen", noAddr);
        console2.log("predicted NextOpenBadge", badgeAddr);
        console2.logBytes32(keccak256(noInit));

        vm.startBroadcast();
        if (noAddr.code.length == 0) {
            (bool ok,) = NextOpenConfig.CREATE2_DEPLOYER.call(abi.encodePacked(salt, noInit));
            require(ok && noAddr.code.length > 0, "NextOpen deploy failed");
        }
        if (badgeAddr.code.length == 0) {
            (bool ok,) = NextOpenConfig.CREATE2_DEPLOYER.call(abi.encodePacked(salt, badgeInit));
            require(ok && badgeAddr.code.length > 0, "badge deploy failed");
        }
        vm.stopBroadcast();

        // post-deploy checks
        NextOpen no = NextOpen(noAddr);
        require(no.owner() == owner, "owner");
        require(no.stocksLength() == 13, "stocks");
        require(NextOpenBadge(badgeAddr).owner() == owner, "badge owner");
        console2.log("next session day", no.nextSessionDay());
    }

    function _predict(bytes32 salt, bytes memory init) internal pure returns (address) {
        return address(
            uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff), NextOpenConfig.CREATE2_DEPLOYER, salt, keccak256(init)))))
        );
    }
}
