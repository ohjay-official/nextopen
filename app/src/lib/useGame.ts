"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useConnection } from "wagmi";
import type { Address } from "viem";
import type { PublicView } from "./view";
import type { Result } from "./game";

export type PlayerView = {
  player: Address;
  streak: number;
  weekScore: number;
  weekRankOpen: number | null;
  weekRankHolders: number | null;
  hits: number;
  settled: number;
  isHolderRecently: boolean;
  week: number;
  recent: { id: number; stockId: number; day: number; up: boolean; result: Result; holder: boolean; refPrice: string; settlePrice?: string }[];
  calledNext: { stockId: number; up: boolean; refPrice: string; holder: boolean }[];
  holder: { stockId: number; symbol: string; valueUsd: number; verified: boolean } | null;
};

export type GameView = PublicView & { player?: PlayerView };

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store" });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error ?? `HTTP ${r.status}`);
  return j as T;
}

/** Board, boards, results and (when a wallet is connected or `address` is given) that player's stats. */
export function useGame(address?: Address) {
  const { address: connected } = useConnection();
  const who = address ?? connected;
  return useQuery({
    queryKey: ["state", who ?? null],
    queryFn: () => getJson<GameView>(who ? `/api/state?player=${who}` : "/api/state"),
    refetchInterval: 30_000,
  });
}

/** Current unix time, ticking. null until mounted, so server and client HTML match. */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Math.floor(Date.now() / 1000));
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export { getJson };
