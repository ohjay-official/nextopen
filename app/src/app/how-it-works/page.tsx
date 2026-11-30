import Link from "next/link";
import { PageTitle, Card } from "@/components/ui";
import { EXPLORER, NEXTOPEN_ADDRESS, BADGE_ADDRESS } from "@/lib/config";

export const metadata = { title: "How it works" };

const STEPS: [string, string][] = [
  ["Call before the bell", "Tap up or down on any of 12 US stocks before 9:30 AM New York (3:30 PM Lagos). Your price is the Chainlink feed price at that moment, stored onchain with your call."],
  ["Locked at the bell", "Calls for a session close at the opening bell. After that, new calls count for the next trading day."],
  ["Result 30 minutes later", "At 10:00 AM New York the contract reads Coinbase's Chainlink price feed. Higher than your price and you called up: +1. Lower and you called down: +1. Wrong: -1. Exactly equal: 0."],
  ["Anyone can settle", "Settling needs no admin. Whoever plays next bundles the proof into their tap, or anyone presses Settle on the results page. The contract checks the proof against the feed's own round history, so a late or early price can't be slipped in."],
  ["Closed market? Void", "Weekends and NYSE holidays have no session. If the market doesn't open (no feed prints in the first 30 minutes), the contract proves it and voids that day. A feed paused for a corporate action, or a stock split between your call and the result, also voids that stock. Void calls score 0."],
  ["Holders board", "If your wallet holds at least $0.20 of any Coinbase stock token when you call, that call also counts on the Verified holders board. Valued at the live feed price, at that moment only."],
  ["Streaks and badges", "Call at least once every trading day to keep your streak. Each Friday's top 10 on both boards (3+ settled calls, score above 0) claim a soulbound badge minted on Base."],
];

export default function HowItWorks() {
  return (
    <>
      <PageTitle sub="Free to play. No stake, no prizes with money value, no trading. Points only.">How it works</PageTitle>
      <ol className="space-y-3">
        {STEPS.map(([t, b], i) => (
          <li key={t} className="flex gap-4 rounded-xl border border-line bg-ink-2 p-4">
            <span className="font-mono text-[13px] text-brass tnum">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h2 className="text-[15px] font-medium">{t}</h2>
              <p className="mt-1 text-[14px] leading-5 text-fg-2">{b}</p>
            </div>
          </li>
        ))}
      </ol>
      <Card className="mt-6 text-[14px] leading-6 text-fg-2">
        <h2 className="text-[15px] font-medium text-fg">The one trusted power</h2>
        <p className="mt-1">The owner can void a pending session in an emergency (for example, a corporate action announced minutes before the bell that the feed rules can&apos;t see yet), only until 48 hours after its result time. The owner can never change a settled result, a stored call, or a holiday less than two days ahead.</p>
        <h2 className="mt-4 text-[15px] font-medium text-fg">Contracts</h2>
        {NEXTOPEN_ADDRESS ? (
          <p className="mt-1 font-mono text-[12px]">
            <a className="underline" href={`${EXPLORER}/address/${NEXTOPEN_ADDRESS}`}>NextOpen {NEXTOPEN_ADDRESS}</a>
            {BADGE_ADDRESS && <><br /><a className="underline" href={`${EXPLORER}/address/${BADGE_ADDRESS}`}>NextOpenBadge {BADGE_ADDRESS}</a></>}
          </p>
        ) : (
          <p className="mt-1">Deploying to Base mainnet. The source and tests are public on <a className="underline" href="https://github.com/ohjay-official/nextopen">GitHub</a>.</p>
        )}
      </Card>
      <p className="mt-6 text-[14px]"><Link className="underline" href="/">Back to the board</Link></p>
    </>
  );
}
