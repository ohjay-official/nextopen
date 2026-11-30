"use client";

import { fmtLocal, fmtNewYork } from "@/lib/time";

/**
 * The signature detail: a thin line from now to the result, with a tick where calls lock (the bell)
 * and a tick where the result is read (30 min later).
 */
export function SessionStrip({ now, openTime, settleTime }: { now: number; openTime: number; settleTime: number }) {
  const start = Math.min(now, openTime - 6 * 3600);
  const end = settleTime + 30 * 60;
  const pos = (t: number) => `${Math.max(0, Math.min(100, ((t - start) / (end - start)) * 100))}%`;
  return (
    <div className="mt-4" aria-hidden>
      <div className="relative h-6">
        <div className="absolute inset-x-0 top-3 h-px bg-line-strong" />
        <div className="absolute top-3 h-px bg-fg-3" style={{ left: 0, width: pos(now) }} />
        <div className="absolute top-[9px] size-[7px] -translate-x-1/2 rounded-full bg-fg" style={{ left: pos(now) }} />
        <div className="absolute top-1 h-4 w-px bg-brass" style={{ left: pos(openTime) }} />
        <div className="absolute top-1 h-4 w-px bg-fg-2" style={{ left: pos(settleTime) }} />
      </div>
      <div className="relative h-5 whitespace-nowrap font-mono text-[12px] text-fg-3">
        <span className="absolute left-0">now</span>
        <span className="absolute -translate-x-full pr-2 text-brass" style={{ left: pos(openTime) }}>lock {fmtLocal(openTime)}</span>
      </div>
      <div className="relative h-5 whitespace-nowrap font-mono text-[12px] text-fg-2">
        <span className="absolute right-0">result {fmtLocal(settleTime)}</span>
      </div>
      <p className="sr-only">Calls lock at {fmtLocal(openTime)} ({fmtNewYork(openTime)} New York), results at {fmtLocal(settleTime)}.</p>
    </div>
  );
}
