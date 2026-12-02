"use client";

import { useState } from "react";
import { PageTitle, Card, Empty, ErrorBox, Loading } from "@/components/ui";
import { useGame, getJson } from "@/lib/useGame";
import { useSend } from "@/lib/useSend";
import { dayLabel } from "@/lib/time";
import { pctMove, usd } from "@/lib/format";
import { VOID_REASONS } from "@/lib/game";
import type { Hints } from "@/lib/hints";

const STATUS = ["Pending", "Up", "Down", "Flat", "Void"];

export default function ResultsPage() {
  const { data, isLoading, error, refetch } = useGame();
  const { state, send, reset } = useSend();
  const [msg, setMsg] = useState<string | null>(null);
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox onRetry={() => refetch()} />;

  async function settleNow() {
    setMsg(null);
    const hints = await getJson<Hints>("/api/hints").catch(() => null);
    if (!hints || hints.calls.length === 0) {
      setMsg("Nothing is ready to settle right now. Results open 30 minutes after the bell.");
      return;
    }
    const res = await send(hints.calls);
    if (res.ok) refetch();
  }

  return (
    <>
      <PageTitle sub="The price 30 minutes after the bell, read from Coinbase's Chainlink feed onchain, compared with your price when you called.">Results</PageTitle>
      {data.totals.readyToSettle > 0 && (
        <Card className="mb-4">
          <p className="text-[14px]">{data.totals.readyToSettle} result{data.totals.readyToSettle > 1 ? "s are" : " is"} ready to settle. Anyone can settle them, and you pay only a cent or so of Base gas.</p>
          <button type="button" onClick={settleNow} disabled={state.phase === "confirm" || state.phase === "pending"} className="mt-3 h-11 rounded-lg bg-fg px-4 text-[15px] font-medium text-ink-1 disabled:opacity-50">
            {state.phase === "pending" ? "Settling…" : "Settle results"}
          </button>
          {state.phase === "error" && <p role="alert" className="mt-2 text-[14px] text-down">{state.message} <button className="underline" onClick={reset}>OK</button></p>}
          {state.phase === "done" && <p className="mt-2 text-[14px] text-up">Settled onchain.</p>}
          {msg && <p className="mt-2 text-[14px] text-fg-2">{msg}</p>}
        </Card>
      )}
      {data.results.length === 0 ? (
        <Empty title="No results yet" body={data.deployed ? "The first results land 30 minutes after the next bell." : "The game opens on Base mainnet soon. Prices on the board are already live."} />
      ) : (
        <div className="space-y-4">
          {data.results.map((d) => (
            <Card key={d.day}>
              <h2 className="text-[15px] font-medium">{dayLabel(d.day)}</h2>
              <table className="mt-3 w-full text-[14px]">
                <thead className="text-left text-[12px] text-fg-3">
                  <tr><th className="pb-2 font-normal">Stock</th><th className="pb-2 font-normal">Result</th><th className="pb-2 text-right font-normal">Move</th><th className="pb-2 text-right font-normal">Calls</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {d.rows.map((r) => (
                    <tr key={r.stockId}>
                      <td className="py-2 font-mono">{r.symbol}</td>
                      <td className={`py-2 ${r.status === 1 ? "text-up" : r.status === 2 ? "text-down" : "text-fg-2"}`}>
                        {STATUS[r.status]}{r.status === 4 ? ` · ${VOID_REASONS[r.voidReason]}` : ""}
                      </td>
                      <td className="py-2 text-right font-mono tnum text-fg-2">{r.status > 0 && r.status < 4 ? `${pctMove(r.firstRef, r.settlePrice)} · ${usd(r.settlePrice)}` : "—"}</td>
                      <td className="py-2 text-right font-mono tnum text-fg-3">{r.calls}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-[12px] text-fg-3">Move is shown from the first call&apos;s price. Each call is scored against its own price.</p>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
