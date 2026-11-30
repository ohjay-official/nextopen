import type { ReactNode } from "react";

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-5">
      <h1 className="text-[28px] font-medium leading-tight">{children}</h1>
      {sub && <p className="mt-1 text-[14px] leading-5 text-fg-2">{sub}</p>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-line bg-ink-2 p-4 ${className}`}>{children}</section>;
}

export function Empty({ title, body }: { title: string; body?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong p-6 text-center">
      <p className="font-medium">{title}</p>
      {body && <p className="mt-1 text-[14px] text-fg-2">{body}</p>}
    </div>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div aria-busy="true" className="space-y-3">
      <span className="sr-only">{label}</span>
      <div className="h-8 w-2/3 rounded-lg bg-ink-2" />
      <div className="h-40 rounded-xl bg-ink-2" />
    </div>
  );
}

export function ErrorBox({ onRetry }: { onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-line bg-ink-2 p-5">
      <p className="font-medium">Can&apos;t reach Base right now</p>
      <p className="mt-1 text-[14px] text-fg-2">Everything is stored onchain, so nothing is lost. Try again in a moment.</p>
      {onRetry && <button type="button" onClick={onRetry} className="mt-4 h-10 rounded-lg border border-line-strong bg-ink-3 px-4 text-[14px]">Try again</button>}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-ink-2 p-4">
      <p className="text-[13px] text-fg-3">{label}</p>
      <p className="mt-1 font-mono text-[28px] leading-none tnum">{value}</p>
    </div>
  );
}
