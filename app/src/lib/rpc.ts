import "server-only";
import { createPublicClient, fallback, http, type PublicClient } from "viem";
import { base } from "viem/chains";
import { CHAIN, PUBLIC_RPC } from "./config";

const T = { timeout: 8_000, retryCount: 2 } as const;

function transportFor(primary: string | undefined, publicUrl: string) {
  const urls = [primary, process.env.BASE_RPC_FALLBACK_URL, publicUrl].filter((u): u is string => !!u && u.trim() !== "");
  const uniq = [...new Set(urls)];
  return fallback(uniq.map((u) => http(u, T)));
}

let game: PublicClient | undefined;
let mainnet: PublicClient | undefined;

/** Client for the configured game chain (BASE_RPC_URL secret first, then fallbacks). */
export function gameClient(): PublicClient {
  game ??= createPublicClient({
    chain: CHAIN,
    transport: transportFor(process.env.BASE_RPC_URL, PUBLIC_RPC),
    batch: { multicall: { wait: 16, batchSize: 2048 } },
  }) as PublicClient;
  return game;
}

/** Base mainnet client, used to show real Coinbase feed prices before the game contract exists. */
export function mainnetClient(): PublicClient {
  mainnet ??= createPublicClient({
    chain: base,
    transport: transportFor(process.env.BASE_MAINNET_RPC_URL ?? (CHAIN.id === 8453 ? process.env.BASE_RPC_URL : undefined), "https://mainnet.base.org"),
    batch: { multicall: { wait: 16 } },
  }) as PublicClient;
  return mainnet;
}
