import { NextResponse } from "next/server";
import { getAddress, isAddress, type Address } from "viem";
import { nextOpenBadgeAbi } from "@/lib/abi";
import { loadChainState } from "@/lib/chain";
import { BADGE_ADDRESS, WEEK1_MONDAY } from "@/lib/config";
import { weekIsFinal } from "@/lib/game";
import { badgeId, badgeTree, proofFor } from "@/lib/merkle";
import { gameClient } from "@/lib/rpc";
import { isTradingDay, settleTime, weekDays } from "@/lib/time";
import { sessionMap, winnersFor } from "@/lib/view";

export const dynamic = "force-dynamic";

/**
 * Weekly badge winners and Merkle proofs, computed only from onchain data, so anyone can recompute
 * the root. ?week=N (default: last finished week) &player=0x... (adds that player's proofs).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const playerParam = url.searchParams.get("player");
  const player = playerParam && isAddress(playerParam) ? getAddress(playerParam) : null;
  try {
    const state = await loadChainState();
    const currentWeek = Math.max(1, Math.floor(((state.nextDay - ((state.nextDay + 3) % 7)) - WEEK1_MONDAY) / 7) + 1);
    const week = Number(url.searchParams.get("week") ?? Math.max(1, currentWeek - 1));
    if (!Number.isInteger(week) || week < 1 || week > currentWeek) return NextResponse.json({ error: "bad week" }, { status: 400 });
    const days = weekDays(week, WEEK1_MONDAY).filter((d) => isTradingDay(d));
    const lastSettle = settleTime(days[days.length - 1], state.offsets);
    const final = weekIsFinal(state.calls, sessionMap(state), week, WEEK1_MONDAY, state.now, lastSettle);
    const { open, holders } = winnersFor(state, week);

    const tiers = await Promise.all(
      ([[1, open], [2, holders]] as const).map(async ([tier, rows]) => {
        const id = badgeId(week, tier);
        const winners = rows.map((r) => r.player as Address);
        const tree = winners.length ? badgeTree(winners, id) : null;
        let published: { root: string; claims: number; label: string } | null = null;
        let claimed = false;
        if (BADGE_ADDRESS) {
          try {
            const w = await gameClient().readContract({ address: BADGE_ADDRESS, abi: nextOpenBadgeAbi, functionName: "weekInfo", args: [BigInt(id)] });
            if (w.root !== "0x0000000000000000000000000000000000000000000000000000000000000000") published = { root: w.root, claims: Number(w.claims), label: w.label };
            if (player) claimed = await gameClient().readContract({ address: BADGE_ADDRESS, abi: nextOpenBadgeAbi, functionName: "claimed", args: [BigInt(id), player] });
          } catch {
            /* badge contract unreachable: still return the computed list */
          }
        }
        return {
          id,
          tier,
          name: tier === 1 ? "Top Caller" : "Top Holder Caller",
          winners: rows.map((r) => ({ player: r.player, score: r.score, wins: r.wins, settled: r.settled })),
          root: tree?.root ?? null,
          published,
          rootMatches: published && tree ? published.root.toLowerCase() === tree.root.toLowerCase() : null,
          proof: player && tree ? proofFor(tree, player) : null,
          claimed,
        };
      }),
    );
    return NextResponse.json({ week, final, label: week === 1 ? "Launch Week" : `Week ${week}`, tiers }, { headers: { "Cache-Control": player ? "private, max-age=10" : "public, s-maxage=60" } });
  } catch (e) {
    console.error("badge", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "badge data unavailable" }, { status: 503 });
  }
}
