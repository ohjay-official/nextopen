"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { encodeFunctionData } from "viem";
import { useConnection, useReadContract } from "wagmi";
import { ExternalLink } from "lucide-react";
import { PageTitle, Card, Empty, ErrorBox, Loading } from "@/components/ui";
import { getJson, useGame } from "@/lib/useGame";
import { useSend } from "@/lib/useSend";
import { nextOpenBadgeAbi } from "@/lib/abi";
import { BADGE_ADDRESS, EXPLORER } from "@/lib/config";
import { shortAddr, signed } from "@/lib/format";

type Tier = {
  id: number; tier: 1 | 2; name: string; root: string | null; claimed: boolean;
  published: { root: string; claims: number; label: string } | null; rootMatches: boolean | null;
  proof: `0x${string}`[] | null; winners: { player: string; score: number; wins: number; settled: number }[];
};
type BadgeData = { week: number; final: boolean; label: string; tiers: Tier[] };

export default function BadgesPage() {
  const { address } = useConnection();
  const { data: game } = useGame();
  const [week, setWeek] = useState<number | null>(null);
  const w = week ?? Math.max(1, (game?.week ?? 2) - 1);
  const q = useQuery({ queryKey: ["badge", w, address ?? null], queryFn: () => getJson<BadgeData>(`/api/badge?week=${w}${address ? `&player=${address}` : ""}`), enabled: !!game });
  if (!game || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorBox onRetry={() => q.refetch()} />;
  const d = q.data;
  return (
    <>
      <PageTitle sub="Top 10 on each weekly board (at least 3 settled calls, score above 0) can claim a soulbound badge on Base. It can't be sold or moved. Just flexed.">Badges</PageTitle>
      <div className="mb-4 flex items-center gap-2 text-[14px]">
        {Array.from({ length: Math.max(1, game.week) }, (_, i) => i + 1).map((n) => (
          <button key={n} onClick={() => setWeek(n)} className={`h-9 rounded-lg border px-3 ${n === w ? "border-line-strong bg-ink-3" : "border-line text-fg-3"}`}>{n === 1 ? "Launch Week" : `Week ${n}`}</button>
        ))}
      </div>
      {!d.final && <p className="mb-4 text-[14px] text-fg-2">This week is still running. Winners lock after Friday&apos;s results settle.</p>}
      <div className="space-y-4">
        {d.tiers.map((t) => <TierCard key={t.id} t={t} final={d.final} me={address} />)}
      </div>
    </>
  );
}

function TierCard({ t, final, me }: { t: Tier; final: boolean; me?: string }) {
  const { state, send, reset } = useSend();
  const uri = useReadContract({ address: BADGE_ADDRESS, abi: nextOpenBadgeAbi, functionName: "uri", args: [BigInt(t.id)], query: { enabled: !!BADGE_ADDRESS && !!t.published } });
  let image: string | null = null;
  if (uri.data) {
    try {
      image = JSON.parse(atob(uri.data.split(",")[1])).image;
    } catch {
      image = null;
    }
  }
  const canClaim = !!me && !!t.published && !!t.proof && !t.claimed && t.rootMatches !== false;
  return (
    <Card>
      <div className="flex items-start gap-4">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={`${t.name} badge`} className="size-24 rounded-lg border border-line" />
        ) : (
          <div className="flex size-24 items-center justify-center rounded-lg border border-dashed border-line-strong font-mono text-[12px] text-fg-3">not published</div>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-medium">{t.name}</h2>
          <p className="text-[13px] text-fg-3">{t.tier === 1 ? "Open board" : "Verified holders board"} · {t.published ? `${t.published.claims} claimed` : final ? "waiting to be published" : "in progress"}</p>
          {t.rootMatches === false && <p className="mt-1 text-[13px] text-down">Published list doesn&apos;t match the onchain recount. Claims paused.</p>}
          {t.claimed && <p className="mt-2 text-[14px] text-up">In your wallet</p>}
          {canClaim && (
            <button
              type="button"
              onClick={() => send([{ to: BADGE_ADDRESS!, data: encodeFunctionData({ abi: nextOpenBadgeAbi, functionName: "claim", args: [BigInt(t.id), t.proof!] }) }])}
              className="mt-3 h-11 rounded-lg bg-fg px-4 text-[15px] font-medium text-ink-1"
            >
              {state.phase === "pending" || state.phase === "confirm" ? "Claiming…" : "Claim your badge · $0 gas"}
            </button>
          )}
          {state.phase === "done" && state.txHash && <a className="mt-2 inline-flex items-center gap-1 text-[14px] text-fg-2" href={`${EXPLORER}/tx/${state.txHash}`} target="_blank" rel="noreferrer">Minted · Basescan <ExternalLink size={14} strokeWidth={1.5} aria-hidden /></a>}
          {state.phase === "error" && <p role="alert" className="mt-2 text-[14px] text-down">{state.message} <button className="underline" onClick={reset}>OK</button></p>}
        </div>
      </div>
      {t.winners.length === 0 ? (
        <div className="mt-4"><Empty title="No eligible players yet" /></div>
      ) : (
        <ol className="mt-4 divide-y divide-line text-[14px]">
          {t.winners.map((r, i) => (
            <li key={r.player} className={`flex items-center gap-3 py-2 ${r.player.toLowerCase() === me?.toLowerCase() ? "text-brass" : ""}`}>
              <span className="w-5 font-mono text-fg-3 tnum">{i + 1}</span>
              <span className="flex-1 font-mono">{shortAddr(r.player)}</span>
              <span className="font-mono text-fg-3 tnum">{r.wins}/{r.settled}</span>
              <span className="w-10 text-right font-mono tnum">{signed(r.score)}</span>
            </li>
          ))}
        </ol>
      )}
      {t.root && <p className="mt-3 break-all font-mono text-[11px] text-fg-3">root {t.root}</p>}
    </Card>
  );
}
