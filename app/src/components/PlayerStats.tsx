"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, Share } from "lucide-react";
import type { Address } from "viem";
import { Card, Empty, ErrorBox, Loading, Stat } from "./ui";
import { useGame } from "@/lib/useGame";
import { SITE_URL } from "@/lib/config";
import { dayLabel } from "@/lib/time";
import { shortAddr, signed, usd } from "@/lib/format";

const RESULT_TEXT = { win: "Right", loss: "Wrong", flat: "Flat", void: "Void", pending: "Pending" } as const;

export function shareUrl(addr: string, text: string) {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const url = `${SITE_URL}/c/${addr}?d=${d}`;
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
}

export function PlayerStats({ address, own }: { address: Address; own: boolean }) {
  const { data, isLoading, error, refetch } = useGame(address);
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox onRetry={() => refetch()} />;
  const p = data.player;
  if (!p || p.recent.length === 0) {
    return <Empty title={own ? "No calls yet" : "No calls from this wallet yet"} body={own ? <>Make your first call on the <Link className="underline" href="/">board</Link>.</> : undefined} />;
  }
  const sym = (id: number) => data.stocks[id]?.symbol ?? `#${id}`;
  const lastWin = p.recent.find((r) => r.result === "win");
  const text = lastWin
    ? `Day ${p.streak} on NextOpen: called ${sym(lastWin.stockId)} ${lastWin.up ? "up" : "down"} before the bell and got it right. Free daily stock calls on @base, settled by Chainlink. Your move:`
    : `Day ${p.streak} on NextOpen: calling the opening bell every day. Free daily stock calls on @base, settled by Chainlink. Your move:`;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Day streak" value={p.streak} />
        <Stat label="This week" value={signed(p.weekScore)} />
        <Stat label="Hit rate" value={p.settled ? `${p.hits}/${p.settled}` : "—"} />
        <Stat label="Rank" value={p.weekRankHolders ? `#${p.weekRankHolders}H` : p.weekRankOpen ? `#${p.weekRankOpen}` : "—"} />
      </div>
      {(p.holder?.verified || p.isHolderRecently) && <p className="text-[14px] text-brass">Verified holder{p.holder?.verified ? ` · ${p.holder.symbol}c` : ""}</p>}
      {own && (
        <a href={shareUrl(address, text)} target="_blank" rel="noreferrer" className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-fg text-[15px] font-medium text-ink-1">
          <Share size={18} strokeWidth={1.5} aria-hidden /> Post my streak card
        </a>
      )}
      <Card>
        <h2 className="text-[15px] font-medium">Calls</h2>
        <ul className="mt-2 divide-y divide-line text-[14px]">
          {p.recent.slice(0, 30).map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2">
              <span className="w-16 font-mono">{sym(r.stockId)}</span>
              <span className={r.up ? "text-up" : "text-down"}>{r.up ? <ArrowUp size={16} strokeWidth={1.5} aria-label="up" /> : <ArrowDown size={16} strokeWidth={1.5} aria-label="down" />}</span>
              <span className="flex-1 text-fg-3">{dayLabel(r.day)} · from {usd(r.refPrice)}</span>
              <span className={r.result === "win" ? "text-up" : r.result === "loss" ? "text-down" : "text-fg-2"}>{RESULT_TEXT[r.result]}</span>
            </li>
          ))}
        </ul>
      </Card>
      {!own && <p className="text-[13px] text-fg-3">Public record of {shortAddr(address)}, read from the NextOpen contract on Base.</p>}
    </div>
  );
}
