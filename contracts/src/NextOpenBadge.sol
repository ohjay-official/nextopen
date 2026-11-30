// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// @title NextOpenBadge
/// @notice Soulbound weekly badges for NextOpen's top callers. Token id = week * 10 + tier
///         (tier 1 = Top Caller, tier 2 = Top Holder Caller). The owner publishes one Merkle root per
///         id, once; winners claim with a proof. Badges can't be transferred or approved. Metadata
///         and art are fully onchain.
contract NextOpenBadge is ERC1155, Ownable2Step {
    using Strings for uint256;

    struct Week {
        bytes32 root;
        uint64 publishedAt;
        uint32 claims;
        string label;
    }

    string public constant name = "NextOpen Badges";
    string public constant symbol = "NXOPEN";

    mapping(uint256 => Week) internal _weeks;
    mapping(uint256 => mapping(address => bool)) public claimed;

    event WeekPublished(uint256 indexed id, bytes32 root, string label);
    event BadgeClaimed(uint256 indexed id, address indexed account);

    error Soulbound();
    error BadId();
    error BadLabel();
    error AlreadyPublished();
    error NotPublished();
    error AlreadyClaimed();
    error BadProof();

    constructor(address owner_) ERC1155("") Ownable(owner_) {}

    /// @notice Publish the winners root for `id`. Once per id, immutable afterwards.
    function publishWeek(uint256 id, bytes32 root, string calldata label) external onlyOwner {
        _checkId(id);
        if (root == bytes32(0)) revert BadProof();
        _checkLabel(label);
        Week storage w = _weeks[id];
        if (w.root != bytes32(0)) revert AlreadyPublished();
        w.root = root;
        w.publishedAt = uint64(block.timestamp);
        w.label = label;
        emit WeekPublished(id, root, label);
    }

    /// @notice Claim badge `id` for msg.sender. Leaf = keccak256(bytes.concat(keccak256(abi.encode(account, id)))).
    function claim(uint256 id, bytes32[] calldata proof) external {
        Week storage w = _weeks[id];
        if (w.root == bytes32(0)) revert NotPublished();
        if (claimed[id][msg.sender]) revert AlreadyClaimed();
        bytes32 leaf = keccak256(bytes.concat(keccak256(abi.encode(msg.sender, id))));
        if (!MerkleProof.verifyCalldata(proof, w.root, leaf)) revert BadProof();
        claimed[id][msg.sender] = true;
        ++w.claims;
        uint256[] memory ids = new uint256[](1);
        uint256[] memory values = new uint256[](1);
        ids[0] = id;
        values[0] = 1;
        // Direct _update (no receiver hook): the claimer is msg.sender, so a token can't get stuck at
        // an unaware contract, and smart wallets without the ERC1155 hook can still claim.
        _update(address(0), msg.sender, ids, values);
        emit BadgeClaimed(id, msg.sender);
    }

    function canClaim(address account, uint256 id, bytes32[] calldata proof) external view returns (bool) {
        Week storage w = _weeks[id];
        if (w.root == bytes32(0) || claimed[id][account]) return false;
        bytes32 leaf = keccak256(bytes.concat(keccak256(abi.encode(account, id))));
        return MerkleProof.verifyCalldata(proof, w.root, leaf);
    }

    function weekInfo(uint256 id) external view returns (Week memory) {
        return _weeks[id];
    }

    // ------------------------------------------------------------- soulbound

    function _update(address from, address to, uint256[] memory ids, uint256[] memory values)
        internal
        override
    {
        if (from != address(0)) revert Soulbound();
        super._update(from, to, ids, values);
    }

    function setApprovalForAll(address, bool) public pure override {
        revert Soulbound();
    }

    // -------------------------------------------------------------- metadata

    function tierName(uint256 id) public pure returns (string memory) {
        return id % 10 == 1 ? "Top Caller" : "Top Holder Caller";
    }

    function uri(uint256 id) public view override returns (string memory) {
        Week storage w = _weeks[id];
        if (w.root == bytes32(0)) revert NotPublished();
        string memory weekNo = (id / 10).toString();
        string memory tier = tierName(id);
        string memory svg = _svg(weekNo, tier, w.label, id % 10 == 2);
        bytes memory head = abi.encodePacked(
            '{"name":"NextOpen ',
            tier,
            " - Week ",
            weekNo,
            '","description":"Soulbound NextOpen badge: finished ',
            w.label,
            " in the top 10 of the ",
            id % 10 == 1 ? "Open" : "Verified Holders",
            ' board. Free game, no value, cannot be transferred.",'
        );
        bytes memory json = abi.encodePacked(
            head,
            '"attributes":[{"trait_type":"Week","value":',
            weekNo,
            '},{"trait_type":"Tier","value":"',
            tier,
            '"}],"image":"data:image/svg+xml;base64,',
            Base64.encode(bytes(svg)),
            '"}'
        );
        return string(abi.encodePacked("data:application/json;base64,", Base64.encode(json)));
    }

    function _svg(string memory weekNo, string memory tier, string memory label, bool holder)
        internal
        pure
        returns (string memory)
    {
        string memory accent = holder ? "#E8C468" : "#5CD3A0";
        bytes memory frame = abi.encodePacked(
            "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 600' font-family='ui-monospace,Menlo,monospace'>",
            "<rect width='600' height='600' fill='#0F1114'/>",
            "<rect x='24' y='24' width='552' height='552' rx='16' fill='none' stroke='#2A2E35' stroke-width='2'/>",
            "<text x='56' y='96' fill='#8A919C' font-size='22'>NextOpen</text>"
        );
        return string(
            abi.encodePacked(
                frame,
                "<text x='56' y='300' fill='",
                accent,
                "' font-size='160' font-weight='500'>W",
                weekNo,
                "</text>",
                "<text x='56' y='380' fill='#E9ECF1' font-size='40'>",
                tier,
                "</text>",
                "<text x='56' y='428' fill='#8A919C' font-size='24'>",
                label,
                "</text>",
                "<line x1='56' y1='496' x2='544' y2='496' stroke='#2A2E35' stroke-width='2'/>",
                "<text x='56' y='540' fill='#5D6470' font-size='18'>Settled by Chainlink on Base. Soulbound.</text>",
                "</svg>"
            )
        );
    }

    function _checkId(uint256 id) internal pure {
        uint256 tier = id % 10;
        if (id / 10 == 0 || (tier != 1 && tier != 2)) revert BadId();
    }

    /// @dev Labels are embedded in JSON and SVG, so only allow [A-Za-z0-9 -:,.] and at most 40 bytes.
    function _checkLabel(string calldata label) internal pure {
        bytes calldata b = bytes(label);
        if (b.length == 0 || b.length > 40) revert BadLabel();
        for (uint256 i; i < b.length; ++i) {
            bytes1 c = b[i];
            bool ok = (c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || (c >= "0" && c <= "9") || c == " "
                || c == "-" || c == ":" || c == "," || c == ".";
            if (!ok) revert BadLabel();
        }
    }
}
