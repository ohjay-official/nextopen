"use client";

import { useState } from "react";
import Link from "next/link";
import { PageTitle, Empty, ErrorBox, Loading } from "@/components/ui";
import { useGame } from "@/lib/useGame";
import { dayLabel } from "@/lib/time";
import { shortAddr, signed } from "@/lib/format";
import type { BoardRow } from "@/lib/game";

export default function LeaderboardPage() {
  const { data, isLoading, error, refetch } = useGame();
  const [tab, setTab] = useState<"open" | "holders">("open");
  const [last, setLast] = useState(false);
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox onRetry={() => refetch()} />;
  const rows: BoardRow[] = last ? (tab === "open" ? data.boards.lastOpen : data.boards.lastHolders) : tab === "open" ? data.boards.open : data.boards.holders;
  const me = data.player?.player?.toLowerCase();
  const week = last ? data.week - 1 : data.week;
  return (
    <>
      <PageTitle sub={`${week === 1 ? "Launch Week" : `Week ${week}`} · ${dayLabel(data.weekDays[0] - (last ? 7 : 0))} to ${dayLabel(data.weekDays[4] - (last ? 7 : 0))}. +1 right, -1 wrong, 0 flat or void.`}>Leaderboard</PageTitle>
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-line bg-ink-2 p-1" role="tablist">
        {(["open", "holders"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`h-10 rounded-lg text-[14px] transition-colors ${tab === t ? "bg-ink-3 text-fg shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]" : "text-fg-3"}`}>
            {t === "open" ? "Open" : "Verified holders"}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <Empty title="No calls this week yet" body={tab === "holders" ? "Hold at least $0.20 of a Coinbase stock token when you call to appear here." : "Be the first: call a stock before the bell."} />
      ) : (
        <ol className="divide-y divide-line rounded-xl border border-line bg-ink-2">
          {rows.map((r, i) => (
            <li key={r.player} className={`flex items-center gap-3 px-4 py-3 ${r.player.toLowerCase() === me ? "bg-ink-3" : ""}`}>
              <span className="w-6 font-mono text-[13px] text-fg-3 tnum">{i + 1}</span>
              <Link href={`/c/${r.player}`} className="flex-1 font-mono text-[14px]">{shortAddr(r.player)}</Link>
              <span className="font-mono text-[13px] text-fg-3 tnum">{r.wins}/{r.wins + r.losses + r.flats}</span>
              <span className={`w-10 text-right font-mono text-[15px] tnum ${r.score > 0 ? "text-up" : r.score < 0 ? "text-down" : "text-fg-2"}`}>{signed(r.score)}</span>
            </li>
          ))}
        </ol>
      )}
      {data.week > 1 && (
        <button type="button" onClick={() => setLast((l) => !l)} className="mt-4 text-[14px] text-fg-2 underline underline-offset-4">
          {last ? "Show this week" : "Show last week"}
        </button>
      )}
      <p className="mt-6 text-[13px] leading-5 text-fg-3">Top 10 on each board with at least 3 settled calls and a score above 0 can claim a soulbound badge after Friday&apos;s results. <Link className="underline" href="/badges">Badges</Link></p>
      <p className="mt-2 text-[12px] text-fg-3">{data.totals.wallets} players · {data.totals.calls} calls · {data.totals.holderWallets} verified holders, read live from the contract.</p>
    </>
  );
}
