import type { Address } from "viem";
import { isTradingDay, prevTradingDay, weekNumber } from "./time";

export type RawCall = {
  id: number;
  player: Address;
  stockId: number;
  day: number;
  up: boolean;
  holder: boolean;
  calledAt: number;
  refRoundId: string;
  refPrice: string; // 8-decimal integer as string (JSON-safe)
};

export type RawSession = {
  stockId: number;
  day: number;
  status: number; // 0 PENDING, 1 UP, 2 DOWN, 3 FLAT, 4 VOID
  voidReason: number; // 1 NO_TRADING, 2 STALE_FEED, 3 MULTIPLIER_CHANGED, 4 ADMIN
  callCount: number;
  settleRoundId: string;
  settleUpdatedAt: number;
  settlePrice: string;
  firstRefPrice: string;
};

export type Result = "pending" | "win" | "loss" | "flat" | "void";

export const sessionKey = (stockId: number, day: number) => `${stockId}:${day}`;
export const VOID_REASONS: Record<number, string> = {
  1: "market closed",
  2: "price feed paused",
  3: "corporate action",
  4: "voided by admin",
};

/** Same rule as NextOpen.resultOf: compare the settle price with the call's own reference price. */
export function resultOf(call: RawCall, s: RawSession | undefined): Result {
  if (!s || s.status === 0) return "pending";
  if (s.status === 4) return "void";
  const sp = BigInt(s.settlePrice);
  const rp = BigInt(call.refPrice);
  if (sp === rp) return "flat";
  return sp > rp === call.up ? "win" : "loss";
}

export const pointsOf = (r: Result) => (r === "win" ? 1 : r === "loss" ? -1 : 0);

export type BoardRow = {
  player: Address;
  score: number;
  wins: number;
  losses: number;
  flats: number;
  settled: number; // win + loss + flat
  pending: number;
  voids: number;
  firstCallAt: number;
  calls: number;
};

export type Board = "open" | "holders";

/** Weekly board. Open = every call; Holders = calls stamped holder=true. */
export function weeklyBoard(
  calls: RawCall[],
  sessions: Map<string, RawSession>,
  week: number,
  week1Monday: number,
  board: Board,
): BoardRow[] {
  const rows = new Map<string, BoardRow>();
  for (const c of calls) {
    if (weekNumber(c.day, week1Monday) !== week) continue;
    if (board === "holders" && !c.holder) continue;
    const key = c.player.toLowerCase();
    let r = rows.get(key);
    if (!r) {
      r = { player: c.player, score: 0, wins: 0, losses: 0, flats: 0, settled: 0, pending: 0, voids: 0, firstCallAt: c.calledAt, calls: 0 };
      rows.set(key, r);
    }
    const res = resultOf(c, sessions.get(sessionKey(c.stockId, c.day)));
    r.calls++;
    r.firstCallAt = Math.min(r.firstCallAt, c.calledAt);
    if (res === "win") r.wins++;
    if (res === "loss") r.losses++;
    if (res === "flat") r.flats++;
    if (res === "pending") r.pending++;
    if (res === "void") r.voids++;
    r.score += pointsOf(res);
  }
  return [...rows.values()].sort(rankCompare).map((r) => ({ ...r, settled: r.wins + r.losses + r.flats }));
}

/** Ties: higher score, then more correct calls, then earlier first call, then address (deterministic). */
export function rankCompare(a: BoardRow, b: BoardRow) {
  return (
    b.score - a.score ||
    b.wins - a.wins ||
    a.firstCallAt - b.firstCallAt ||
    a.player.toLowerCase().localeCompare(b.player.toLowerCase())
  );
}

/** Badge winners: top 10 with at least 3 settled calls that week and a score above 0. */
export function badgeWinners(rows: BoardRow[], limit = 10): BoardRow[] {
  return rows.filter((r) => r.wins + r.losses + r.flats >= 3 && r.score > 0).slice(0, limit);
}

/**
 * Daily streak: consecutive trading sessions (weekends and holidays skipped) with at least one call.
 * Counted back from the session open for calls right now if the player already called it, otherwise
 * from the session before it, so a streak isn't "broken" while the player can still call today.
 */
export function streakOf(player: Address, calls: RawCall[], currentTargetDay: number, holidays?: number[]) {
  const days = new Set(calls.filter((c) => c.player.toLowerCase() === player.toLowerCase()).map((c) => c.day));
  if (days.size === 0) return 0;
  let d = days.has(currentTargetDay) ? currentTargetDay : prevTradingDay(currentTargetDay, holidays);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = prevTradingDay(d, holidays);
  }
  return n;
}

export type PlayerSummary = {
  player: Address;
  streak: number;
  weekScore: number;
  weekRankOpen: number | null;
  weekRankHolders: number | null;
  hits: number;
  settled: number;
  isHolderRecently: boolean;
  recent: { id: number; stockId: number; day: number; up: boolean; result: Result; holder: boolean; refPrice: string; settlePrice?: string }[];
};

export function playerSummary(
  player: Address,
  calls: RawCall[],
  sessions: Map<string, RawSession>,
  currentTargetDay: number,
  week: number,
  week1Monday: number,
  holidays?: number[],
): PlayerSummary {
  const mine = calls.filter((c) => c.player.toLowerCase() === player.toLowerCase());
  const open = weeklyBoard(calls, sessions, week, week1Monday, "open");
  const holders = weeklyBoard(calls, sessions, week, week1Monday, "holders");
  const idxO = open.findIndex((r) => r.player.toLowerCase() === player.toLowerCase());
  const idxH = holders.findIndex((r) => r.player.toLowerCase() === player.toLowerCase());
  let hits = 0;
  let settled = 0;
  const recent = mine
    .slice()
    .sort((a, b) => b.id - a.id)
    .map((c) => {
      const s = sessions.get(sessionKey(c.stockId, c.day));
      const result = resultOf(c, s);
      if (result === "win") hits++;
      if (result === "win" || result === "loss" || result === "flat") settled++;
      return { id: c.id, stockId: c.stockId, day: c.day, up: c.up, result, holder: c.holder, refPrice: c.refPrice, settlePrice: s && s.status > 0 && s.status < 4 ? s.settlePrice : undefined };
    });
  return {
    player,
    streak: streakOf(player, calls, currentTargetDay, holidays),
    weekScore: idxO >= 0 ? open[idxO].score : 0,
    weekRankOpen: idxO >= 0 ? idxO + 1 : null,
    weekRankHolders: idxH >= 0 ? idxH + 1 : null,
    hits,
    settled,
    isHolderRecently: mine.length > 0 && mine.reduce((a, c) => (c.id > a.id ? c : a)).holder,
    recent,
  };
}

/** A week is final when every session in it left PENDING and its last trading day settled. */
export function weekIsFinal(calls: RawCall[], sessions: Map<string, RawSession>, week: number, week1Monday: number, now: number, lastSettleTime: number) {
  if (now < lastSettleTime) return false;
  for (const c of calls) {
    if (weekNumber(c.day, week1Monday) !== week) continue;
    const s = sessions.get(sessionKey(c.stockId, c.day));
    if (!s || s.status === 0) return false;
  }
  return true;
}

export { isTradingDay };
