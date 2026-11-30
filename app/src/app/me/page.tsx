"use client";

import { useConnection } from "wagmi";
import { useEffect, useState } from "react";
import { PageTitle, Empty } from "@/components/ui";
import { PlayerStats } from "@/components/PlayerStats";
import { WalletChip } from "@/components/WalletChip";

export default function MePage() {
  const { address } = useConnection();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <>
      <PageTitle sub="Your public track record. Every call and result lives onchain.">Me</PageTitle>
      {!mounted ? null : address ? (
        <PlayerStats address={address} own />
      ) : (
        <div className="space-y-4">
          <Empty title="Sign in to see your streak" body="Sign in with Base uses a passkey: no app, no seed phrase, no ETH." />
          <div className="flex justify-center"><WalletChip /></div>
        </div>
      )}
    </>
  );
}
