// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @notice Testnet stand-in for a Chainlink proxy with phase-aware round ids ((phase << 64) | n).
///         Only used on Base Sepolia and in tests. The owner (a mirror script) pushes prices.
contract MockFeed is Ownable {
    struct Round {
        int256 answer;
        uint64 updatedAt;
    }

    uint8 public constant decimals = 8;
    string public description;
    uint16 public phaseId = 1;
    mapping(uint16 => uint64) public latestInPhase;
    mapping(uint80 => Round) internal _rounds;

    constructor(address owner_, string memory description_) Ownable(owner_) {
        description = description_;
    }

    function push(int256 answer, uint256 updatedAt) public onlyOwner returns (uint80 roundId) {
        require(updatedAt <= block.timestamp, "future");
        uint64 n = ++latestInPhase[phaseId];
        roundId = uint80((uint256(phaseId) << 64) | n);
        Round storage prev = _rounds[roundId - 1];
        require(n == 1 || updatedAt >= prev.updatedAt, "order");
        _rounds[roundId] = Round(answer, uint64(updatedAt));
    }

    function pushNow(int256 answer) external returns (uint80) {
        return push(answer, block.timestamp);
    }

    /// @notice Simulate Chainlink swapping the underlying aggregator (new phase, round ids restart at 1).
    function newPhase() external onlyOwner {
        ++phaseId;
    }

    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) {
        uint64 n = latestInPhase[phaseId];
        require(n != 0, "No data present");
        uint80 id = uint80((uint256(phaseId) << 64) | n);
        Round memory r = _rounds[id];
        return (id, r.answer, r.updatedAt, r.updatedAt, id);
    }

    function getRoundData(uint80 roundId) external view returns (uint80, int256, uint256, uint256, uint80) {
        Round memory r = _rounds[roundId];
        require(r.updatedAt != 0, "No data present");
        return (roundId, r.answer, r.updatedAt, r.updatedAt, roundId);
    }
}
