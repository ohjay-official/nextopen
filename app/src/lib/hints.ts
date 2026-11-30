import "server-only";
import { encodeFunctionData, type Address, type Hex } from "viem";
import { aggregatorAbi, nextOpenAbi } from "./abi";
import type { ChainState } from "./chain";
import { gameClient } from "./rpc";
import { openTime, settleTime } from "./time";

type Round = { id: bigint; updatedAt: number };
const MASK = (1n << 64n) - 1n;

async function getRound(feed: Address, id: bigint): Promise<Round | null> {
  try {
    const r = await gameClient().readContract({ address: feed, abi: aggregatorAbi, functionName: "getRoundData", args: [id] });
    const u = Number(r[3]);
    return u === 0 ? null : { id, updatedAt: u };
  } catch {
    return null;
  }
}

/**
 * Latest round of `feed` with updatedAt <= t, using the same rule the contract checks.
 * Starts from a round known to be <= t (a call's refRoundId) and gallops forward, crossing into the
 * next phase if it already printed before t. Without a start, walks back from the latest round.
 */
export async function roundAt(feed: Address, t: number, start?: bigint): Promise<Round | null> {
  if (start === undefined) {
    const l = await gameClient().readContract({ address: feed, abi: aggregatorAbi, functionName: "latestRoundData" });
    const latest = { id: l[0], updatedAt: Number(l[3]) };
    if (latest.updatedAt <= t) return latest;
    // gallop backwards within the phase
    const phase = latest.id >> 64n;
    let hi = latest.id & MASK; // bad (after t)
    let step = 1n;
    let lo = 0n;
    while (true) {
      const idx = hi - step;
      if (idx < 1n) { lo = 0n; break; }
      const r = await getRound(feed, (phase << 64n) | idx);
      if (r && r.updatedAt <= t) { lo = idx; break; }
      hi = idx;
      step *= 2n;
    }
    if (lo === 0n) {
      const first = await getRound(feed, (phase << 64n) | 1n);
      if (!first || first.updatedAt > t) return null; // older phase: out of scope, settle manually
      lo = 1n;
    }
    return bisect(feed, phase, lo, hi, t);
  }
  let phase = start >> 64n;
  let idx = start & MASK;
  for (let guard = 0; guard < 4; guard++) {
    let step = 1n;
    let hi: bigint;
    while (true) {
      const r = await getRound(feed, (phase << 64n) | (idx + step));
      if (!r || r.updatedAt > t) { hi = idx + step; break; }
      idx = idx + step;
      step *= 2n;
    }
    const found = await bisect(feed, phase, idx, hi, t);
    const next = await getRound(feed, ((phase + 1n) << 64n) | 1n);
    if (next && next.updatedAt <= t) { phase += 1n; idx = 1n; continue; }
    return found;
  }
  return null;
}

/** lo is good (<= t), hi is bad (missing or > t); returns the last good round. */
async function bisect(feed: Address, phase: bigint, lo: bigint, hi: bigint, t: number): Promise<Round> {
  let good = (await getRound(feed, (phase << 64n) | lo))!;
  while (hi - lo > 1n) {
    const mid = (lo + hi) / 2n;
    const r = await getRound(feed, (phase << 64n) | mid);
    if (r && r.updatedAt <= t) { lo = mid; good = r; } else hi = mid;
  }
  return good;
}

export type HintItem =
  | { kind: "settle"; stockId: number; day: number; roundId: string; fresh: boolean }
  | { kind: "proveOpen"; stockId: number; day: number; roundId: string }
  | { kind: "voidNoTrading"; day: number; roundIds: string[] };

export type Hints = { items: HintItem[]; calls: { to: Address; data: Hex }[] };

const MAX_SETTLES = 24;

/** Everything that can be finalised right now, as ready-to-send calls (bundled before a player's call). */
export async function buildHints(state: ChainState): Promise<Hints> {
  if (!state.deployed || !state.nextOpen) return { items: [], calls: [] };
  const now = state.now;
  const ready = state.sessions.filter((s) => s.status === 0 && s.callCount > 0 && settleTime(s.day, state.offsets) <= now && !state.closedProven[s.day]);
  const items: HintItem[] = [];
  const byDay = new Map<number, typeof ready>();
  for (const s of ready) byDay.set(s.day, [...(byDay.get(s.day) ?? []), s]);
  const days = [...byDay.keys()].sort((a, b) => b - a).slice(0, 5);

  for (const day of days) {
    const st = settleTime(day, state.offsets);
    const ot = openTime(day, state.offsets);
    const sess = byDay.get(day)!;
    const settles: Extract<HintItem, { kind: "settle" }>[] = [];
    await Promise.all(
      sess.map(async (s) => {
        const stock = state.stocks[s.stockId];
        const ref = state.calls.find((c) => c.stockId === s.stockId && c.day === s.day);
        const r = await roundAt(stock.feed, st, ref ? BigInt(ref.refRoundId) : undefined).catch(() => null);
        if (r) settles.push({ kind: "settle", stockId: s.stockId, day, roundId: r.id.toString(), fresh: r.updatedAt >= ot });
      }),
    );
    const anyFresh = settles.some((x) => x.fresh);
    if (state.openProven[day] || anyFresh) {
      settles.sort((a, b) => Number(b.fresh) - Number(a.fresh));
      items.push(...settles);
      continue;
    }
    // No pending stock printed after the bell: look at every enabled feed.
    const enabled = state.stocks.filter((s) => s.enabled);
    const rounds = await Promise.all(enabled.map((s) => roundAt(s.feed, st).catch(() => null)));
    const witness = rounds.findIndex((r) => r && r.updatedAt >= ot);
    if (witness >= 0) {
      items.push({ kind: "proveOpen", stockId: enabled[witness].id, day, roundId: rounds[witness]!.id.toString() });
      items.push(...settles);
    } else if (rounds.every((r) => r)) {
      items.push({ kind: "voidNoTrading", day, roundIds: rounds.map((r) => r!.id.toString()) });
    }
  }

  const address = state.nextOpen;
  const calls: Hints["calls"] = [];
  for (const it of items.filter((i) => i.kind === "proveOpen")) {
    if (it.kind !== "proveOpen") continue;
    calls.push({ to: address, data: encodeFunctionData({ abi: nextOpenAbi, functionName: "proveOpen", args: [it.day, it.stockId, BigInt(it.roundId)] }) });
  }
  for (const it of items) {
    if (it.kind !== "voidNoTrading") continue;
    calls.push({ to: address, data: encodeFunctionData({ abi: nextOpenAbi, functionName: "voidNoTrading", args: [it.day, it.roundIds.map(BigInt)] }) });
  }
  const settles = items.filter((i): i is Extract<HintItem, { kind: "settle" }> => i.kind === "settle").slice(0, MAX_SETTLES);
  if (settles.length) {
    calls.push({
      to: address,
      data: encodeFunctionData({
        abi: nextOpenAbi,
        functionName: "settleMany",
        args: [settles.map((s) => s.stockId), settles.map((s) => s.day), settles.map((s) => BigInt(s.roundId))],
      }),
    });
  }
  return { items, calls };
}
