"use client";

import { useState } from "react";
import type { Address, Hex } from "viem";
import { useConfig, useConnect, useConnection, useConnectors, useSwitchChain } from "wagmi";
import { sendCalls, waitForCallsStatus } from "wagmi/actions";
import { CHAIN } from "./config";
import { DATA_SUFFIX } from "./attribution";

export type TxCall = { to: Address; data: Hex };
export type SendState =
  | { phase: "idle" }
  | { phase: "connecting" }
  | { phase: "confirm" }
  | { phase: "pending"; id: string }
  | { phase: "done"; txHash?: Hex }
  | { phase: "error"; message: string };

function friendly(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  const lower = m.toLowerCase();
  if (lower.includes("user rejected") || lower.includes("denied") || lower.includes("cancel")) return "You cancelled. Nothing was sent.";
  if (lower.includes("alreadycalled")) return "You already called that stock for this session.";
  if (lower.includes("insufficient funds") || lower.includes("exceeds the balance") || lower.includes("insufficient balance")) return "This wallet needs a little ETH on Base for network gas (about $0.01 per tap). Add a small amount and try again.";
  return "That didn't go through. Nothing changed onchain. Try again in a moment.";
}

/**
 * One-tap batched send: connect (passkey) if needed, then wallet_sendCalls with the Builder Code
 * suffix. The player pays their own Base gas (a fraction of a cent per call).
 */
export function useSend() {
  const config = useConfig();
  const { address, chainId, isConnected } = useConnection();
  const connectors = useConnectors();
  const { connectAsync } = useConnect();
  const { switchChainAsync } = useSwitchChain();
  const [state, setState] = useState<SendState>({ phase: "idle" });

  async function ensureConnected(): Promise<Address> {
    if (isConnected && address) {
      if (chainId !== CHAIN.id) await switchChainAsync({ chainId: CHAIN.id });
      return address;
    }
    setState({ phase: "connecting" });
    const connector = connectors.find((c) => c.id === "baseAccount") ?? connectors[0];
    const res = await connectAsync({ connector, chainId: CHAIN.id });
    return res.accounts[0];
  }

  async function send(calls: TxCall[]) {
    try {
      const account = await ensureConnected();
      setState({ phase: "confirm" });
      const capabilities: Record<string, unknown> = {};
      if (DATA_SUFFIX) capabilities.dataSuffix = { value: DATA_SUFFIX, optional: true };
      const { id } = await sendCalls(config, {
        account,
        chainId: CHAIN.id,
        calls,
        capabilities,
        experimental_fallback: true,
      });
      setState({ phase: "pending", id });
      const status = await waitForCallsStatus(config, { id, timeout: 90_000 });
      if (status.status !== "success") throw new Error("reverted");
      const txHash = status.receipts?.[status.receipts.length - 1]?.transactionHash;
      setState({ phase: "done", txHash });
      return { ok: true as const, txHash, account };
    } catch (e) {
      setState({ phase: "error", message: friendly(e) });
      return { ok: false as const };
    }
  }

  return { state, send, reset: () => setState({ phase: "idle" }), address, isConnected };
}
