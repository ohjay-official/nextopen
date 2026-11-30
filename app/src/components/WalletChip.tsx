"use client";

import { useConnect, useConnection, useConnectors, useDisconnect } from "wagmi";
import { useEffect, useState } from "react";
import { CHAIN } from "@/lib/config";
import { shortAddr } from "@/lib/format";

export function WalletChip() {
  const { address, isConnected } = useConnection();
  const connectors = useConnectors();
  const { connect, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <span className="h-9 w-24" />;

  if (isConnected && address) {
    return (
      <div className="relative">
        <button type="button" onClick={() => setOpen((o) => !o)} className="h-9 rounded-lg border border-line-strong bg-ink-2 px-3 font-mono text-[13px] text-fg-2 transition-colors hover:text-fg">
          {shortAddr(address)}
        </button>
        {open && (
          <div className="absolute right-0 top-11 w-48 rounded-xl border border-line-strong bg-ink-2 p-1 text-[14px]">
            <button type="button" onClick={() => { navigator.clipboard?.writeText(address); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-ink-3">
              {copied ? "Copied" : "Copy address"}
            </button>
            <a href={`/c/${address}`} className="block rounded-lg px-3 py-2 hover:bg-ink-3">My share page</a>
            <button type="button" onClick={() => { disconnect(); setOpen(false); }} className="block w-full rounded-lg px-3 py-2 text-left text-fg-2 hover:bg-ink-3">
              Sign out
            </button>
          </div>
        )}
      </div>
    );
  }
  const base = connectors.find((c) => c.id === "baseAccount") ?? connectors[0];
  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => connect({ connector: base, chainId: CHAIN.id })}
      className="h-9 rounded-lg border border-line-strong bg-ink-2 px-3 text-[14px] transition-colors hover:bg-ink-3 disabled:opacity-60"
    >
      {isPending ? "Opening…" : "Sign in with Base"}
    </button>
  );
}
