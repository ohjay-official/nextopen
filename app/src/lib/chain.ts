import "server-only";
import type { Address } from "viem";
import { aggregatorAbi, erc20BalanceAbi, nextOpenAbi } from "./abi";
import { CHAIN_ID, IS_MAINNET, MAINNET_STOCKS, NEXTOPEN_ADDRESS, BADGE_ADDRESS, TOP_FIVE, type StockMeta } from "./config";
import type { RawCall, RawSession } from "./game";
import { gameClient, mainnetClient } from "./rpc";
import { targetDay, openTime, settleTime, type Offsets } from "./time";

export type StockLive = StockMeta & { price: string | null; updatedAt: number | null; roundId: string | null };

export type ChainState = {
  deployed: boolean;
  chainId: number;
  nextOpen: Address | null;
  badge: Address | null;
  owner: Address | null;
  now: number;
  offsets: Offsets;
  nextDay: number;
  openTime: number;
  settleTime: number;
  stocks: StockLive[];
  calls: RawCall[];
  sessions: RawSession[];
  openProven: Record<number, boolean>;
  closedProven: Record<number, boolean>;
  errors: string[];
};

const NAMES: Record<string, string> = Object.fromEntries(MAINNET_STOCKS.map((s) => [s.symbol, s.name]));
const PAGE = 200;

let cache: { at: number; value: ChainState } | undefined;
let inflight: Promise<ChainState> | undefined;

/** Reads everything the app needs from the chain. Cached ~20 s per server instance. */
export async function loadChainState(maxAgeMs = 20_000): Promise<ChainState> {
  if (process.env.NEXTOPEN_CACHE_MS !== undefined) maxAgeMs = Number(process.env.NEXTOPEN_CACHE_MS); // 0 in the local e2e run
  if (cache && Date.now() - cache.at < maxAgeMs) return cache.value;
  inflight ??= read().finally(() => (inflight = undefined));
  const value = await inflight;
  cache = { at: Date.now(), value };
  return value;
}

async function latestPrices(client: ReturnType<typeof gameClient>, stocks: StockMeta[], errors: string[]): Promise<StockLive[]> {
  const res = await Promise.allSettled(
    stocks.map((s) => client.readContract({ address: s.feed, abi: aggregatorAbi, functionName: "latestRoundData" })),
  );
  return stocks.map((s, i) => {
    const r = res[i];
    if (r.status === "rejected") {
      errors.push(`price ${s.symbol}`);
      return { ...s, price: null, updatedAt: null, roundId: null };
    }
    const [roundId, answer, , updatedAt] = r.value;
    return { ...s, price: answer.toString(), updatedAt: Number(updatedAt), roundId: roundId.toString() };
  });
}

async function read(): Promise<ChainState> {
  const errors: string[] = [];
  let now = Math.floor(Date.now() / 1000);
  if (!NEXTOPEN_ADDRESS) {
    // Not deployed yet: show the real Coinbase feeds from Base mainnet so the board is live from day one.
    const stocks = await latestPrices(mainnetClient(), MAINNET_STOCKS, errors);
    const nextDay = targetDay(now);
    return {
      deployed: false, chainId: CHAIN_ID, nextOpen: null, badge: null, owner: null, now,
      offsets: [{ fromDay: 0, offset: 52200 }], nextDay, openTime: openTime(nextDay), settleTime: settleTime(nextDay),
      stocks, calls: [], sessions: [], openProven: {}, closedProven: {}, errors,
    };
  }
  const client = gameClient();
  const address = NEXTOPEN_ADDRESS;
  const [rawStocks, len, offsetsRaw, owner, head] = await Promise.all([
    client.readContract({ address, abi: nextOpenAbi, functionName: "getStocks" }),
    client.readContract({ address, abi: nextOpenAbi, functionName: "callsLength" }),
    client.readContract({ address, abi: nextOpenAbi, functionName: "offsetChanges" }),
    client.readContract({ address, abi: nextOpenAbi, functionName: "owner" }),
    client.getBlock({ blockTag: "latest" }),
  ]);
  // Chain time, not server time: the contract judges sessions by block.timestamp (and local forks can warp).
  now = Number(head.timestamp);
  const offsets: Offsets = offsetsRaw.map((o) => ({ fromDay: Number(o.fromDay), offset: Number(o.offset) }));
  const metas: StockMeta[] = rawStocks.map((s, id) => ({
    id,
    symbol: s.symbol,
    name: NAMES[s.symbol] ?? s.symbol,
    feed: s.feed,
    token: s.token,
    enabled: s.enabled,
    top: TOP_FIVE.includes(s.symbol),
  }));

  const n = Number(len);
  const pages: Promise<readonly { player: Address; stockId: number; day: number; up: boolean; holder: boolean; calledAt: bigint; refRoundId: bigint; refPrice: bigint }[]>[] = [];
  for (let start = 0; start < n; start += PAGE) {
    pages.push(client.readContract({ address, abi: nextOpenAbi, functionName: "getCalls", args: [BigInt(start), BigInt(PAGE)] }));
  }
  const [stocks, pageResults] = await Promise.all([latestPrices(client, metas, errors), Promise.all(pages)]);
  const calls: RawCall[] = pageResults.flat().map((c, i) => ({
    id: i,
    player: c.player,
    stockId: Number(c.stockId),
    day: Number(c.day),
    up: c.up,
    holder: c.holder,
    calledAt: Number(c.calledAt),
    refRoundId: c.refRoundId.toString(),
    refPrice: c.refPrice.toString(),
  }));

  const keys = [...new Set(calls.map((c) => `${c.stockId}:${c.day}`))].map((k) => k.split(":").map(Number));
  const sessions: RawSession[] = [];
  for (let i = 0; i < keys.length; i += PAGE) {
    const chunk = keys.slice(i, i + PAGE);
    const res = await client.readContract({
      address, abi: nextOpenAbi, functionName: "getSessions",
      args: [chunk.map((k) => k[0]), chunk.map((k) => k[1])],
    });
    res.forEach((s, j) => sessions.push({
      stockId: chunk[j][0], day: chunk[j][1], status: Number(s.status), voidReason: Number(s.voidReason), callCount: Number(s.callCount),
      settleRoundId: s.settleRoundId.toString(), settleUpdatedAt: Number(s.settleUpdatedAt), settlePrice: s.settlePrice.toString(), firstRefPrice: s.firstRefPrice.toString(),
    }));
  }

  const pendingDays = [...new Set(sessions.filter((s) => s.status === 0).map((s) => s.day))];
  const proofs = await Promise.all(
    pendingDays.flatMap((d) => [
      client.readContract({ address, abi: nextOpenAbi, functionName: "openProven", args: [d] }),
      client.readContract({ address, abi: nextOpenAbi, functionName: "closedProven", args: [d] }),
    ]),
  );
  const openProven: Record<number, boolean> = {};
  const closedProven: Record<number, boolean> = {};
  pendingDays.forEach((d, i) => {
    openProven[d] = proofs[i * 2];
    closedProven[d] = proofs[i * 2 + 1];
  });

  const nextDay = targetDay(now, offsets);
  return {
    deployed: true, chainId: CHAIN_ID, nextOpen: address, badge: BADGE_ADDRESS ?? null, owner, now, offsets, nextDay,
    openTime: openTime(nextDay, offsets), settleTime: settleTime(nextDay, offsets), stocks, calls, sessions, openProven, closedProven, errors,
  };
}

/** Best holder stock for `player`: the listed token with the highest USD value (>= $0.20 counts). */
export async function holderInfo(player: Address, stocks: StockLive[]) {
  const client = NEXTOPEN_ADDRESS ? gameClient() : mainnetClient();
  const withToken = stocks.filter((s) => s.token && s.token !== "0x0000000000000000000000000000000000000000" && s.price);
  const bals = await Promise.allSettled(
    withToken.map((s) => client.readContract({ address: s.token, abi: erc20BalanceAbi, functionName: "balanceOf", args: [player] })),
  );
  let best: { stockId: number; symbol: string; valueE8: bigint } | null = null;
  withToken.forEach((s, i) => {
    const b = bals[i];
    if (b.status !== "fulfilled" || b.value === 0n) return;
    const valueE8 = (b.value * BigInt(s.price!)) / 100_000_000n;
    if (!best || valueE8 > best.valueE8) best = { stockId: s.id, symbol: s.symbol, valueE8 };
  });
  const b = best as { stockId: number; symbol: string; valueE8: bigint } | null;
  return b ? { stockId: b.stockId, symbol: b.symbol, valueUsd: Number(b.valueE8) / 1e8, verified: b.valueE8 >= 20_000_000n } : null;
}

export { IS_MAINNET };
