"use client";

import { useConnection } from "wagmi";
import { useEffect, useState, type ReactNode } from "react";
import { Empty } from "./ui";
import { WalletChip } from "./WalletChip";

/** Owner tools are hidden, not secret: every action is checked onchain by onlyOwner anyway. */
export function OwnerGate({ owner, children }: { owner?: string | null; children: ReactNode }) {
  const { address } = useConnection();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  if (!address) return <div className="space-y-4"><Empty title="Owner tools" body="Sign in with the owner wallet." /><div className="flex justify-center"><WalletChip /></div></div>;
  if (owner && address.toLowerCase() !== owner.toLowerCase()) return <Empty title="Not the owner wallet" body="These tools only work for the wallet that owns the contracts." />;
  return <>{children}</>;
}
