import { StandardMerkleTree } from "@openzeppelin/merkle-tree";
import type { Address } from "viem";

/** Leaf = keccak256(bytes.concat(keccak256(abi.encode(account, id)))), exactly NextOpenBadge.claim's leaf. */
export function badgeTree(winners: Address[], id: number) {
  const values = winners.map((a) => [a, BigInt(id)] as [string, bigint]);
  return StandardMerkleTree.of(values, ["address", "uint256"]);
}

export function proofFor(tree: StandardMerkleTree<[string, bigint]>, account: Address): `0x${string}`[] | null {
  for (const [i, v] of tree.entries()) {
    if (v[0].toLowerCase() === account.toLowerCase()) return tree.getProof(i) as `0x${string}`[];
  }
  return null;
}

export const badgeId = (week: number, tier: 1 | 2) => week * 10 + tier;
