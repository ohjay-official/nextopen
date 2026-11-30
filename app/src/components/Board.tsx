"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { encodeFunctionData } from "viem";
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, Lock } from "lucide-react";
import { useGame, useNow, getJson } from "@/lib/useGame";
import { useSend, type TxCall } from "@/lib/useSend";
import { nextOpenAbi } from "@/lib/abi";
import { EXPLORER, NEXTOPEN_ADDRESS } from "@/lib/config";
import { ago, countdown, dayLabel, fmtLocal, fmtNewYork } from "@/lib/time";
import { usd } from "@/lib/format";
import { SessionStrip } from "./SessionStrip";
import type { Hints } from "@/lib/hints";

type Pick = Record<number, boolean>; // stockId -> up?

export function Board() {
  const { data, isLoading, error, refetch } = useGame();
  const now = useNow();
  const [picks, setPicks] = useState<Pick>({});
  const [more, setMore] = useState(false);
  const { state: tx, send, reset } = useSend();
  const [lastHints, setLastHints] = useState(0);
  const [lastCalls, setLastCalls] = useState<TxCall[]>([]);

  const called = useMemo(() => new Map((data?.player?.calledNext ?? []).map((c) => [c.stockId, c])), [data?.player?.calledNext]);
  const count = Object.keys(picks).length;

  if (isLoading || now === null) return <BoardSkeleton />;
  if (error || !data) {
    return (
      <div className="rounded-xl border border-line bg-ink-2 p-5">
        <p className="font-medium">Can&apos;t reach Base right now</p>
        <p className="mt-1 text-[14px] text-fg-2">Your calls are safe onchain. Prices and boards come back as soon as the network answers.</p>
        <button type="button" onClick={() => refetch()} className="mt-4 h-10 rounded-lg border border-line-strong bg-ink-3 px-4 text-[14px]">Try again</button>
      </div>
    );
  }

  const toBell = data.openTime - now;
  const marketWeekend = data.nextDay - Math.floor(now / 86400) > 1 || (toBell > 18 * 3600);
  const top = data.stocks.filter((s) => s.enabled && s.top);
  const rest = data.stocks.filter((s) => s.enabled && !s.top);
  const holder = data.player?.holder;
  const live = data.deployed && !!NEXTOPEN_ADDRESS;

  async function lock() {
    if (!data || !NEXTOPEN_ADDRESS) return;
    const ids = Object.keys(picks).map(Number);
    const ups = ids.map((id) => picks[id]);
    let hints: Hints = { items: [], calls: [] };
    try {
      hints = await getJson<Hints>("/api/hints");
      setLastHints(hints.items.filter((i) => i.kind === "settle").length);
    } catch {
      /* the reveal is optional; the call still goes */
    }
    const holderId = holder?.verified ? holder.stockId : 255;
    const calls: TxCall[] = [
      ...hints.calls,
      { to: NEXTOPEN_ADDRESS, data: encodeFunctionData({ abi: nextOpenAbi, functionName: "callMany", args: [ids, ups, holderId] }) },
    ];
    setLastCalls(calls);
    const res = await send(calls);
    if (res.ok) {
      setPicks({});
      refetch();
    }
  }

  return (
    <>
    <div className="rise space-y-6">
      <section aria-labelledby="bell">
        <p id="bell" className="text-[13px] text-fg-3">
          {marketWeekend ? `Market closed. Calls now count for ${dayLabel(data.nextDay)}` : `Next bell · ${dayLabel(data.nextDay)}`}
        </p>
        <div className="mt-1 flex items-end justify-between gap-4">
          <p className="font-mono text-[44px] leading-none tnum">{countdown(toBell)}</p>
          <p className="pb-1 text-right text-[13px] leading-5 text-fg-2">
            Calls lock {fmtLocal(data.openTime)}
            <br />
            <span className="text-fg-3">New York {fmtNewYork(data.openTime)}</span>
          </p>
        </div>
        <SessionStrip now={now} openTime={data.openTime} settleTime={data.settleTime} />
      </section>

      <section aria-label="Stocks">
        <ul className="divide-y divide-line rounded-xl border border-line bg-ink-2">
          {top.map((s) => (
            <StockRow key={s.id} s={s} now={now} pick={picks[s.id]} locked={called.get(s.id)} onPick={(up) => setPicks((p) => toggle(p, s.id, up))} disabled={!live} />
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setMore((m) => !m)}
          aria-expanded={more}
          className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-lg text-[14px] text-fg-2 transition-colors hover:text-fg"
        >
          {more ? "Fewer stocks" : `More stocks (${rest.length})`}
          <ChevronDown size={16} strokeWidth={1.5} className={`transition-transform ${more ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {more && (
          <ul className="mt-1 divide-y divide-line rounded-xl border border-line bg-ink-2">
            {rest.map((s) => (
              <StockRow key={s.id} s={s} now={now} pick={picks[s.id]} locked={called.get(s.id)} onPick={(up) => setPicks((p) => toggle(p, s.id, up))} disabled={!live} />
            ))}
          </ul>
        )}
      </section>

      <HolderNote holder={holder} connected={!!data.player} />

      {data.results[0] && (
        <section className="rounded-xl border border-line bg-ink-2 p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[15px] font-medium">Last result · {dayLabel(data.results[0].day)}</h2>
            <Link href="/results" className="text-[13px] text-fg-2">All results</Link>
          </div>
          <p className="mt-1 text-[14px] text-fg-2">
            {data.results[0].rows.filter((r) => r.status === 1).length} up, {data.results[0].rows.filter((r) => r.status === 2).length} down
            {data.results[0].rows.some((r) => r.status === 4) ? `, ${data.results[0].rows.filter((r) => r.status === 4).length} void` : ""}
          </p>
        </section>
      )}

    </div>

      {/* sticky primary action (outside .rise: a transformed ancestor would trap position:fixed) */}
      <div className="fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-20 bg-gradient-to-t from-ink-1 from-70% to-transparent px-4 pb-3 pt-6">
        <div className="mx-auto max-w-[528px]">
          <TxStatus tx={tx} reset={reset} reveals={lastHints} onPayGas={async () => {
            const res = await send(lastCalls, { sponsored: false });
            if (res.ok) { setPicks({}); refetch(); }
          }} />
          {tx.phase !== "done" && (
            <button
              type="button"
              disabled={!live || count === 0 || tx.phase === "connecting" || tx.phase === "confirm" || tx.phase === "pending"}
              onClick={lock}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-fg text-[16px] font-medium text-ink-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] transition-[transform,opacity] active:scale-[0.98] disabled:bg-ink-3 disabled:text-fg-3 disabled:shadow-none"
            >
              <Lock size={18} strokeWidth={1.5} aria-hidden />
              {!live ? "Game opens on Base mainnet soon" : tx.phase === "connecting" ? "Opening passkey…" : tx.phase === "confirm" ? "Confirm in your wallet…" : tx.phase === "pending" ? "Locking onchain…" : count === 0 ? "Pick up or down on a stock" : `Lock ${count} call${count > 1 ? "s" : ""} · $0 gas`}
            </button>
          )}
        </div>
      </div>
    </>
  );
}

function toggle(p: Pick, id: number, up: boolean): Pick {
  const next = { ...p };
  if (next[id] === up) delete next[id];
  else next[id] = up;
  return next;
}

type StockView = { id: number; symbol: string; name: string; price: string | null; updatedAt: number | null };

function StockRow({ s, now, pick, locked, onPick, disabled }: { s: StockView; now: number; pick: boolean | undefined; locked?: { up: boolean; refPrice: string }; onPick: (up: boolean) => void; disabled: boolean }) {
  const age = s.updatedAt ? now - s.updatedAt : null;
  const held = age !== null && age > 3 * 3600;
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[17px] font-medium">{s.symbol}</span>
          <span className="truncate text-[13px] text-fg-3">{s.name}</span>
        </div>
        <div className="mt-0.5 flex items-baseline gap-2 text-[13px]">
          <span className="font-mono tnum text-fg">{usd(s.price)}</span>
          <span className="text-fg-3">
            {s.updatedAt === null ? "feed unavailable" : held ? `held since ${new Date(s.updatedAt * 1000).toLocaleString("en-GB", { weekday: "short", hour: "numeric", minute: "2-digit" })}` : `updated ${ago(age!)}`}
          </span>
        </div>
      </div>
      {locked ? (
        <span className={`inline-flex h-10 items-center gap-1 rounded-lg border border-line-strong px-3 font-mono text-[13px] ${locked.up ? "text-up" : "text-down"}`}>
          {locked.up ? <ArrowUp size={16} strokeWidth={1.5} aria-hidden /> : <ArrowDown size={16} strokeWidth={1.5} aria-hidden />}
          locked {usd(locked.refPrice)}
        </span>
      ) : (
        <div className="flex gap-2" role="group" aria-label={`Call ${s.symbol}`}>
          <DirButton up active={pick === true} onClick={() => onPick(true)} disabled={disabled} label={`${s.symbol} up`} />
          <DirButton up={false} active={pick === false} onClick={() => onPick(false)} disabled={disabled} label={`${s.symbol} down`} />
        </div>
      )}
    </li>
  );
}

function DirButton({ up, active, onClick, disabled, label }: { up: boolean; active: boolean; onClick: () => void; disabled: boolean; label: string }) {
  const on = up ? "border-up bg-up/15 text-up" : "border-down bg-down/15 text-down";
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex size-14 items-center justify-center rounded-xl border transition-[background-color,border-color,color,transform] active:scale-[0.97] disabled:opacity-40 ${active ? on : "border-line-strong bg-ink-3 text-fg-2 hover:text-fg"}`}
    >
      {up ? <ArrowUp size={22} strokeWidth={1.75} aria-hidden /> : <ArrowDown size={22} strokeWidth={1.75} aria-hidden />}
    </button>
  );
}

function HolderNote({ holder, connected }: { holder?: { symbol: string; valueUsd: number; verified: boolean } | null; connected: boolean }) {
  if (holder?.verified) {
    return (
      <p className="rounded-xl border border-brass/40 bg-ink-2 px-4 py-3 text-[14px] leading-5">
        <span className="text-brass">Verified holder</span> · ${holder.valueUsd.toFixed(2)} of {holder.symbol}c in this wallet. Your calls also count on the Holders board.
        <span className="mt-1 block text-[12px] text-fg-3">We only read your public balance at the moment you call. Coinbase tokenized stocks are not available to US persons. NextOpen does not sell or trade them.</span>
      </p>
    );
  }
  return (
    <p className="px-1 text-[13px] leading-5 text-fg-3">
      {connected ? "No stock token found in this wallet, so you play on the Open board." : "Anyone can play on the Open board."} Wallets holding at least $0.20 of a Coinbase stock token also rank on the Holders board, checked at the moment you call.
    </p>
  );
}

function TxStatus({ tx, reset, reveals, onPayGas }: { tx: ReturnType<typeof useSend>["state"]; reset: () => void; reveals: number; onPayGas: () => void }) {
  if (tx.phase === "done") {
    return (
      <div className="rise rounded-xl border border-line-strong bg-ink-2 p-4 text-[14px]">
        <p className="font-medium">Locked onchain</p>
        <p className="mt-1 text-fg-2">Results land 30 minutes after the bell.{reveals > 0 ? ` Your tap also settled ${reveals} earlier result${reveals > 1 ? "s" : ""}.` : ""}</p>
        <div className="mt-3 flex gap-2">
          {tx.txHash && (
            <a href={`${EXPLORER}/tx/${tx.txHash}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong bg-ink-3 px-3">
              Basescan <ExternalLink size={14} strokeWidth={1.5} aria-hidden />
            </a>
          )}
          <Link href="/me" className="inline-flex h-10 items-center rounded-lg border border-line-strong bg-ink-3 px-3">My streak</Link>
          <button type="button" onClick={reset} className="h-10 rounded-lg px-3 text-fg-2">Done</button>
        </div>
      </div>
    );
  }
  if (tx.phase === "error") {
    return (
      <div role="alert" className="mb-2 rounded-xl border border-down/40 bg-ink-2 p-4 text-[14px]">
        <p>{tx.message}</p>
        {tx.canPayGas && <p className="mt-1 text-fg-2">You can pay about $0.01 of ETH yourself, or come back tomorrow.</p>}
        <div className="mt-2 flex gap-4">
          {tx.canPayGas && <button type="button" onClick={onPayGas} className="text-fg underline underline-offset-4">Pay the gas myself</button>}
          <button type="button" onClick={reset} className="text-fg-2 underline underline-offset-4">{tx.canPayGas ? "Not now" : "OK"}</button>
        </div>
      </div>
    );
  }
  return null;
}

function BoardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading prices">
      <div className="h-24 rounded-xl bg-ink-2" />
      <div className="space-y-px overflow-hidden rounded-xl border border-line">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-[81px] bg-ink-2" />
        ))}
      </div>
    </div>
  );
}
