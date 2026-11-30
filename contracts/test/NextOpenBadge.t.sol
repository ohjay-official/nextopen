// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {NextOpenBadge} from "../src/NextOpenBadge.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Hashes} from "@openzeppelin/contracts/utils/cryptography/Hashes.sol";

contract NextOpenBadgeTest is Test {
    NextOpenBadge internal badge;
    address internal owner = makeAddr("owner");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal carol = makeAddr("carol");
    address internal mallory = makeAddr("mallory");
    uint256 internal constant ID = 11; // week 1, Top Caller

    bytes32 internal root;
    bytes32[] internal proofAlice;
    bytes32[] internal proofBob;
    bytes32[] internal proofCarol;

    function leaf(address a, uint256 id) internal pure returns (bytes32) {
        return keccak256(bytes.concat(keccak256(abi.encode(a, id))));
    }

    function setUp() public {
        badge = new NextOpenBadge(owner);
        // 3-leaf tree, same shape as OpenZeppelin's StandardMerkleTree (sorted pair hashing)
        bytes32 la = leaf(alice, ID);
        bytes32 lb = leaf(bob, ID);
        bytes32 lc = leaf(carol, ID);
        bytes32 ab = Hashes.commutativeKeccak256(la, lb);
        root = Hashes.commutativeKeccak256(ab, lc);
        proofAlice.push(lb);
        proofAlice.push(lc);
        proofBob.push(la);
        proofBob.push(lc);
        proofCarol.push(ab);
        vm.prank(owner);
        badge.publishWeek(ID, root, "Launch Week, 3-4 Dec 2026");
    }

    function test_claim_mintsSoulboundBadge() public {
        assertTrue(badge.canClaim(alice, ID, proofAlice));
        vm.prank(alice);
        badge.claim(ID, proofAlice);
        assertEq(badge.balanceOf(alice, ID), 1);
        assertTrue(badge.claimed(ID, alice));
        assertFalse(badge.canClaim(alice, ID, proofAlice));
        vm.prank(carol);
        badge.claim(ID, proofCarol);
        assertEq(badge.weekInfo(ID).claims, 2);
    }

    function test_revert_doubleClaim() public {
        vm.startPrank(alice);
        badge.claim(ID, proofAlice);
        vm.expectRevert(NextOpenBadge.AlreadyClaimed.selector);
        badge.claim(ID, proofAlice);
        vm.stopPrank();
    }

    function test_revert_badProofOrWrongAccount() public {
        vm.prank(mallory);
        vm.expectRevert(NextOpenBadge.BadProof.selector);
        badge.claim(ID, proofAlice);
        vm.prank(bob);
        vm.expectRevert(NextOpenBadge.BadProof.selector);
        badge.claim(ID, proofAlice);
        // alice's leaf is for id 11 only
        vm.prank(owner);
        badge.publishWeek(12, root, "Launch Week, 3-4 Dec 2026");
        vm.prank(alice);
        vm.expectRevert(NextOpenBadge.BadProof.selector);
        badge.claim(12, proofAlice);
    }

    function test_revert_unpublished() public {
        vm.prank(alice);
        vm.expectRevert(NextOpenBadge.NotPublished.selector);
        badge.claim(21, proofAlice);
        vm.expectRevert(NextOpenBadge.NotPublished.selector);
        badge.uri(21);
    }

    function test_revert_transfersAndApprovals() public {
        vm.prank(alice);
        badge.claim(ID, proofAlice);
        vm.startPrank(alice);
        vm.expectRevert(NextOpenBadge.Soulbound.selector);
        badge.safeTransferFrom(alice, bob, ID, 1, "");
        uint256[] memory ids = new uint256[](1);
        uint256[] memory vals = new uint256[](1);
        ids[0] = ID;
        vals[0] = 1;
        vm.expectRevert(NextOpenBadge.Soulbound.selector);
        badge.safeBatchTransferFrom(alice, bob, ids, vals, "");
        vm.expectRevert(NextOpenBadge.Soulbound.selector);
        badge.setApprovalForAll(bob, true);
        vm.stopPrank();
        assertEq(badge.balanceOf(alice, ID), 1);
    }

    function test_publish_rules() public {
        vm.startPrank(owner);
        vm.expectRevert(NextOpenBadge.AlreadyPublished.selector);
        badge.publishWeek(ID, bytes32(uint256(1)), "x");
        vm.expectRevert(NextOpenBadge.BadId.selector);
        badge.publishWeek(13, root, "Week 1");
        vm.expectRevert(NextOpenBadge.BadId.selector);
        badge.publishWeek(1, root, "Week 0");
        vm.expectRevert(NextOpenBadge.BadProof.selector);
        badge.publishWeek(21, bytes32(0), "Week 2");
        vm.expectRevert(NextOpenBadge.BadLabel.selector);
        badge.publishWeek(21, root, "<script>");
        vm.expectRevert(NextOpenBadge.BadLabel.selector);
        badge.publishWeek(21, root, "");
        vm.expectRevert(NextOpenBadge.BadLabel.selector);
        badge.publishWeek(21, root, "a very long label that is far more than forty bytes");
        vm.expectRevert(NextOpenBadge.BadLabel.selector);
        badge.publishWeek(21, root, 'quote"');
        vm.stopPrank();
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        badge.publishWeek(21, root, "Week 2");
    }

    function test_uri_isOnchainJsonWithSvg() public view {
        string memory u = badge.uri(ID);
        assertEq(bytes(u).length > 200, true);
        assertEq(_prefix(u, 29), "data:application/json;base64,");
        assertEq(badge.tierName(11), "Top Caller");
        assertEq(badge.tierName(12), "Top Holder Caller");
    }

    function _prefix(string memory s, uint256 n) internal pure returns (string memory) {
        bytes memory b = bytes(s);
        bytes memory o = new bytes(n);
        for (uint256 i; i < n; ++i) {
            o[i] = b[i];
        }
        return string(o);
    }

    function testFuzz_onlyTreeMembersClaim(address who) public {
        vm.assume(who != alice && who != bob && who != carol);
        vm.prank(who);
        vm.expectRevert(NextOpenBadge.BadProof.selector);
        badge.claim(ID, proofAlice);
    }
}
