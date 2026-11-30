import type { Address } from "viem";
import type { ChainState } from "./chain";
import { WEEK1_MONDAY } from "./config";
import { badgeWinners, playerSummary, sessionKey, weeklyBoard, type BoardRow, type RawSession } from "./game";
import { settleTime, weekDays, weekNumber } from "./time";

export type DayResult = {
  day: number;
  rows: { stockId: number; symbol: string; status: number; voidReason: number; firstRef: string; settlePrice: string; calls: number }[];
};

export type PublicView = ReturnType<typeof buildView>;

export function sessionMap(state: ChainState) {
  return new Map<string, RawSession>(state.sessions.map((s) => [sessionKey(s.stockId, s.day), s]));
}

export function buildView(state: ChainState) {
  const sessions = sessionMap(state);
  const week = Math.max(1, weekNumber(state.nextDay, WEEK1_MONDAY));
  const board = (w: number, b: "open" | "holders") => weeklyBoard(state.calls, sessions, w, WEEK1_MONDAY, b);
  const trim = (rows: BoardRow[]) => rows.slice(0, 50);
  const wallets = new Set(state.calls.map((c) => c.player.toLowerCase()));
  const holderWallets = new Set(state.calls.filter((c) => c.holder).map((c) => c.player.toLowerCase()));

  const finalDays = [...new Set(state.sessions.filter((s) => s.status !== 0).map((s) => s.day))].sort((a, b) => b - a).slice(0, 3);
  const results: DayResult[] = finalDays.map((day) => ({
    day,
    rows: state.sessions
      .filter((s) => s.day === day)
      .map((s) => ({
        stockId: s.stockId, symbol: state.stocks[s.stockId]?.symbol ?? `#${s.stockId}`, status: s.status, voidReason: s.voidReason,
        firstRef: s.firstRefPrice, settlePrice: s.settlePrice, calls: s.callCount,
      }))
      .sort((a, b) => a.stockId - b.stockId),
  }));
  const pendingReady = state.sessions.filter((s) => s.status === 0 && settleTime(s.day, state.offsets) <= state.now).length;

  return {
    deployed: state.deployed,
    chainId: state.chainId,
    nextOpen: state.nextOpen,
    badge: state.badge,
    owner: state.owner,
    now: state.now,
    nextDay: state.nextDay,
    openTime: state.openTime,
    settleTime: state.settleTime,
    week,
    weekDays: weekDays(week, WEEK1_MONDAY),
    stocks: state.stocks.map(({ id, symbol, name, enabled, top, price, updatedAt, feed, token }) => ({ id, symbol, name, enabled, top, price, updatedAt, feed, token })),
    boards: {
      open: trim(board(week, "open")),
      holders: trim(board(week, "holders")),
      lastOpen: week > 1 ? trim(board(week - 1, "open")) : [],
      lastHolders: week > 1 ? trim(board(week - 1, "holders")) : [],
    },
    totals: {
      wallets: wallets.size,
      calls: state.calls.length,
      holderWallets: holderWallets.size,
      settledSessions: state.sessions.filter((s) => s.status > 0 && s.status < 4).length,
      voidSessions: state.sessions.filter((s) => s.status === 4).length,
      readyToSettle: pendingReady,
    },
    results,
    errors: state.errors,
  };
}

export function buildPlayer(state: ChainState, player: Address) {
  const sessions = sessionMap(state);
  const week = Math.max(1, weekNumber(state.nextDay, WEEK1_MONDAY));
  const s = playerSummary(player, state.calls, sessions, state.nextDay, week, WEEK1_MONDAY);
  const calledNext = state.calls.filter((c) => c.player.toLowerCase() === player.toLowerCase() && c.day === state.nextDay).map((c) => ({ stockId: c.stockId, up: c.up, refPrice: c.refPrice, holder: c.holder }));
  return { ...s, week, calledNext };
}

export function winnersFor(state: ChainState, week: number) {
  const sessions = sessionMap(state);
  const open = badgeWinners(weeklyBoard(state.calls, sessions, week, WEEK1_MONDAY, "open"));
  const holders = badgeWinners(weeklyBoard(state.calls, sessions, week, WEEK1_MONDAY, "holders"));
  return { open, holders };
}
