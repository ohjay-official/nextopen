// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @notice Testnet stand-in for a Coinbase B20 stock token: 8 decimals plus `multiplier()`.
///         Worthless. Anyone can take 1 test share once from `faucet()` to try the holder tier.
contract MockStockToken is ERC20, Ownable {
    uint256 public multiplier = 1e18;
    mapping(address => bool) public tookFaucet;

    constructor(address owner_, string memory name_, string memory symbol_) ERC20(name_, symbol_) Ownable(owner_) {}

    function decimals() public pure override returns (uint8) {
        return 8;
    }

    function faucet() external {
        require(!tookFaucet[msg.sender], "once");
        tookFaucet[msg.sender] = true;
        _mint(msg.sender, 1e8);
    }

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    function setMultiplier(uint256 m) external onlyOwner {
        multiplier = m;
    }
}
