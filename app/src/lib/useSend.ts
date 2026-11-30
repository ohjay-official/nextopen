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
  | { phase: "confirm"; sponsored: boolean }
  | { phase: "pending"; id: string }
  | { phase: "done"; txHash?: Hex }
  | { phase: "error"; message: string; canPayGas?: boolean };

function friendly(e: unknown): { message: string; sponsor: boolean } {
  const m = e instanceof Error ? e.message : String(e);
  const lower = m.toLowerCase();
  if (lower.includes("user rejected") || lower.includes("denied") || lower.includes("cancel")) return { message: "You cancelled. Nothing was sent.", sponsor: false };
  if (lower.includes("paymaster") || lower.includes("sponsor") || lower.includes("pm_")) return { message: "Free gas is used up for today.", sponsor: true };
  if (lower.includes("alreadycalled")) return { message: "You already called that stock for this session.", sponsor: false };
  if (lower.includes("insufficient funds")) return { message: "This wallet has no ETH for gas, and free gas isn't available right now. Come back tomorrow.", sponsor: false };
  return { message: "That didn't go through. Nothing changed onchain. Try again in a moment.", sponsor: false };
}

/**
 * One-tap batched send: connect (passkey) if needed, then wallet_sendCalls with the CDP paymaster
 * (via /api/paymaster) and the Builder Code suffix. Falls back to an unsponsored send only when the
 * player chooses to pay the gas.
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

  async function send(calls: TxCall[], opts: { sponsored?: boolean } = {}) {
    const sponsored = opts.sponsored ?? true;
    try {
      const account = await ensureConnected();
      setState({ phase: "confirm", sponsored });
      const capabilities: Record<string, unknown> = {};
      if (sponsored) capabilities.paymasterService = { url: `${window.location.origin}/api/paymaster`, optional: true };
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
      const f = friendly(e);
      setState({ phase: "error", message: f.message, canPayGas: sponsored && f.sponsor });
      return { ok: false as const };
    }
  }

  return { state, send, reset: () => setState({ phase: "idle" }), address, isConnected };
}
