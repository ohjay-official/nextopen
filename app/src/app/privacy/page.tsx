import { PageTitle } from "@/components/ui";

export const metadata = { title: "Privacy" };

const ROWS: [string, string][] = [
  ["Onchain, public forever", "Your wallet address, each call (stock, up or down, time, price) and its result. That is the game. Anyone can read it on Base."],
  ["What we read, never store", "Your public stock-token balance, once, at the moment you call, to decide the holder tier."],
  ["What we don't collect", "No accounts, emails, names, phone numbers, analytics trackers or advertising cookies. No database. Your wallet's connection state stays in your own browser."],
  ["Vercel (hosting)", "Sees your IP address and request logs, like any website host."],
  ["Coinbase Developer Platform", "Sees the transactions it pays gas for (free gas), and the RPC requests the app makes to read the chain."],
  ["Your wallet (Base Account)", "Runs on Coinbase's keys.coinbase.com with your passkey. NextOpen never sees your passkey or any key."],
];

export default function Privacy() {
  return (
    <>
      <PageTitle sub="Short version: the game is public onchain by design, and nothing else about you is kept.">Privacy</PageTitle>
      <dl className="divide-y divide-line rounded-xl border border-line bg-ink-2">
        {ROWS.map(([k, v]) => (
          <div key={k} className="p-4">
            <dt className="text-[15px] font-medium">{k}</dt>
            <dd className="mt-1 text-[14px] leading-5 text-fg-2">{v}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
