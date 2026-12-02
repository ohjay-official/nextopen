"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { encodeFunctionData } from "viem";
import { PageTitle, Card, ErrorBox, Loading } from "@/components/ui";
import { OwnerGate } from "@/components/OwnerGate";
import { getJson, useGame } from "@/lib/useGame";
import { useSend, type TxCall } from "@/lib/useSend";
import { nextOpenAbi, nextOpenBadgeAbi } from "@/lib/abi";
import { BADGE_ADDRESS, MAINNET_STOCKS, NEXTOPEN_ADDRESS } from "@/lib/config";
import { dayLabel, DAY } from "@/lib/time";
import type { Hints } from "@/lib/hints";

type BadgeTiers = { week: number; final: boolean; label: string; tiers: { id: number; root: string | null; published: unknown }[] };

const dayFromDate = (v: string) => (v ? Math.floor(Date.parse(`${v}T00:00:00Z`) / 1000 / DAY) : NaN);

export default function AdminPage() {
  const { data, isLoading, error, refetch } = useGame();
  const { state, send, reset } = useSend();
  const [note, setNote] = useState<string | null>(null);
  const [holiday, setHoliday] = useState("");
  const [voidStock, setVoidStock] = useState(0);
  const [voidDate, setVoidDate] = useState("");
  const [offDate, setOffDate] = useState("");
  const [offEdt, setOffEdt] = useState(true);
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox onRetry={() => refetch()} />;
  if (!NEXTOPEN_ADDRESS) {
    return (
      <>
        <PageTitle>Owner tools</PageTitle>
        <Card><p className="text-[14px] text-fg-2">Contracts aren&apos;t deployed yet. <Link className="underline" href="/admin/deploy">Deploy them</Link>.</p></Card>
      </>
    );
  }
  const no = NEXTOPEN_ADDRESS;
  const call = (functionName: string, args: unknown[]): TxCall => ({ to: no, data: encodeFunctionData({ abi: nextOpenAbi, functionName: functionName as never, args: args as never }) });

  async function run(calls: TxCall[], ok: string) {
    setNote(null);
    if (!calls.length) return setNote("Nothing to do.");
    const r = await send(calls);
    if (r.ok) { setNote(ok); refetch(); }
  }

  async function settleAll() {
    const h = await getJson<Hints>("/api/hints");
    await run(h.calls, `Sent ${h.items.length} proof${h.items.length === 1 ? "" : "s"}.`);
  }

  async function publish() {
    if (!BADGE_ADDRESS) return setNote("No badge contract.");
    const b = await getJson<BadgeTiers>(`/api/badge?week=${Math.max(1, data!.week - 1)}`);
    if (!b.final) return setNote(`${b.label} isn't final yet (Friday's results must settle first).`);
    const calls = b.tiers.filter((t) => t.root && !t.published).map((t) => ({
      to: BADGE_ADDRESS!,
      data: encodeFunctionData({ abi: nextOpenBadgeAbi, functionName: "publishWeek", args: [BigInt(t.id), t.root as `0x${string}`, `${b.label} ${t.id % 10 === 1 ? "Top Caller" : "Top Holder Caller"}`] }),
    }));
    await run(calls, `Published ${b.label}.`);
  }

  const busy = state.phase === "confirm" || state.phase === "pending" || state.phase === "connecting";
  const input = "h-11 w-full rounded-lg border border-line bg-ink-1 px-3 text-[15px]";
  const coin = data.stocks[12];

  return (
    <>
      <PageTitle sub="Every action here is enforced onchain by onlyOwner. You pay the Base gas.">Owner tools</PageTitle>
      <OwnerGate owner={data.owner}>
        <div className="space-y-4">
          {state.phase === "error" && <p role="alert" className="text-[14px] text-down">{state.message} <button className="underline" onClick={reset}>OK</button></p>}
          {note && <p className="text-[14px] text-up">{note}</p>}

          <Tool title="Settle everything ready" body={`${data.totals.readyToSettle} session(s) past their result time. Also proves opens and voids closed days.`}>
            <Btn busy={busy} onClick={settleAll}>Settle all</Btn>
          </Tool>

          <Tool title="Publish last week's badges" body="Computes the top 10 per board from onchain results and stores each Merkle root. Once per week, can't be changed.">
            <Btn busy={busy} onClick={publish}>Publish roots</Btn>
          </Tool>

          <Tool title="Holiday" body="Mark a NYSE closure at least 2 days ahead. Blocked on days that already have calls.">
            <input type="date" className={input} value={holiday} onChange={(e) => setHoliday(e.target.value)} />
            <div className="mt-2 flex gap-2">
              <Btn busy={busy || !holiday} onClick={() => run([call("setHoliday", [dayFromDate(holiday), true])], "Holiday set.")}>Close day</Btn>
              <Btn busy={busy || !holiday} quiet onClick={() => run([call("setHoliday", [dayFromDate(holiday), false])], "Holiday removed.")}>Reopen</Btn>
            </div>
          </Tool>

          <Tool title="Emergency void" body="Voids one stock's pending session (for example a split announced right before the bell). Only until 48 hours after its result time. Never changes settled results.">
            <select className={input} value={voidStock} onChange={(e) => setVoidStock(Number(e.target.value))}>
              {data.stocks.map((s) => <option key={s.id} value={s.id}>{s.symbol}</option>)}
            </select>
            <input type="date" className={`${input} mt-2`} value={voidDate} onChange={(e) => setVoidDate(e.target.value)} />
            <div className="mt-2"><Btn busy={busy || !voidDate} danger onClick={() => run([call("adminVoid", [voidStock, dayFromDate(voidDate)])], `Voided ${data.stocks[voidStock]?.symbol} ${voidDate}.`)}>Void session</Btn></div>
          </Tool>

          <Tool title="Daylight saving switch" body="New York's 9:30 AM is 14:30 UTC in winter and 13:30 UTC in summer. Schedule the change from a date at least 2 days ahead (next: Mon 15 Mar 2027 to summer, Mon 8 Nov 2027 to winter).">
            <input type="date" className={input} value={offDate} onChange={(e) => setOffDate(e.target.value)} />
            <label className="mt-2 flex items-center gap-2 text-[14px]"><input type="checkbox" checked={offEdt} onChange={(e) => setOffEdt(e.target.checked)} /> Summer time (13:30 UTC)</label>
            <div className="mt-2"><Btn busy={busy || !offDate} onClick={() => run([call("scheduleOpenOffset", [dayFromDate(offDate), offEdt ? 48600 : 52200])], "Open time scheduled.")}>Schedule</Btn></div>
          </Tool>

          {coin && (
            <Tool title={`COIN is ${coin.enabled ? "on" : "off"}`} body="COIN's feed is live but its token had no trades at launch. Turn it on when you like.">
              <Btn busy={busy} onClick={() => run([call("setStock", [12, MAINNET_STOCKS[12].feed, MAINNET_STOCKS[12].token, !coin.enabled, "COIN"])], `COIN ${coin.enabled ? "off" : "on"}.`)}>{coin.enabled ? "Turn off" : "Turn on"}</Btn>
            </Tool>
          )}

          <p className="text-[12px] text-fg-3">Next session {dayLabel(data.nextDay)}. Owner {data.owner}.</p>
        </div>
      </OwnerGate>
    </>
  );
}

function Tool({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="text-[15px] font-medium">{title}</h2>
      <p className="mb-3 mt-1 text-[13px] leading-5 text-fg-2">{body}</p>
      {children}
    </Card>
  );
}

function Btn({ children, onClick, busy, quiet, danger }: { children: ReactNode; onClick: () => void; busy?: boolean; quiet?: boolean; danger?: boolean }) {
  return (
    <button type="button" disabled={busy} onClick={onClick} className={`h-11 rounded-lg px-4 text-[15px] font-medium disabled:opacity-40 ${danger ? "bg-down text-fg" : quiet ? "border border-line-strong bg-ink-3" : "bg-fg text-ink-1"}`}>
      {children}
    </button>
  );
}
