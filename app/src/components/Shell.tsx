"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CircleUser, ListChecks, TimerReset } from "lucide-react";
import type { ReactNode } from "react";
import { InAppBrowserBanner } from "./InAppBrowserBanner";
import { WalletChip } from "./WalletChip";
import { IS_MAINNET } from "@/lib/config";

const NAV = [
  { href: "/", label: "Board", Icon: TimerReset },
  { href: "/results", label: "Results", Icon: ListChecks },
  { href: "/leaderboard", label: "Leaders", Icon: BarChart3 },
  { href: "/me", label: "Me", Icon: CircleUser },
];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  return (
    <div className="mx-auto flex min-h-dvh max-w-[560px] flex-col">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-ink-1/95 px-4 backdrop-blur">
        <Link href="/" className="flex items-baseline gap-2 text-[17px] font-medium">
          NextOpen
          {!IS_MAINNET && <span className="font-mono text-[12px] text-brass">testnet</span>}
        </Link>
        <WalletChip />
      </header>
      <InAppBrowserBanner />
      <main className="flex-1 px-4 pb-40 pt-4">{children}</main>
      <footer className="space-y-2 border-t border-line px-4 pb-28 pt-6 text-[12px] leading-5 text-fg-3">
        <p>Free game, no trading. NextOpen never buys, sells or holds any stock token. Coinbase tokenized stocks are not available to US persons.</p>
        <p>Independent app. Not affiliated with or endorsed by Coinbase, Chainlink, or any listed company. Not investment advice.</p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-fg-2">
          <Link href="/how-it-works">How it works</Link>
          <Link href="/badges">Badges</Link>
          <Link href="/privacy">Privacy</Link>
          <a href="https://github.com/ohjay-official/nextopen" rel="noreferrer">Source</a>
        </p>
      </footer>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ink-0/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul className="mx-auto grid max-w-[560px] grid-cols-4">
          {NAV.map(({ href, label, Icon }) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-14 flex-col items-center justify-center gap-1 text-[12px] transition-colors ${active ? "text-fg" : "text-fg-3 hover:text-fg-2"}`}
                >
                  <Icon size={18} strokeWidth={1.5} aria-hidden />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
