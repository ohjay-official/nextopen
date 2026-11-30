"use client";

import { useConnection } from "wagmi";
import { useMemo, useState } from "react";
import { PageTitle, Card } from "@/components/ui";
import { OwnerGate } from "@/components/OwnerGate";
import { useSend } from "@/lib/useSend";
import { mainnetDeployPlan } from "@/lib/deployPlan";
import { EXPLORER, IS_MAINNET, NEXTOPEN_ADDRESS } from "@/lib/config";

export default function DeployPage() {
  const { address } = useConnection();
  const { state, send, reset } = useSend();
  const [copied, setCopied] = useState(false);
  const plan = useMemo(() => (address ? mainnetDeployPlan(address) : null), [address]);
  const envText = plan ? `NEXT_PUBLIC_NEXTOPEN_ADDRESS=${plan.nextOpen}\nNEXT_PUBLIC_BADGE_ADDRESS=${plan.badge}\nNEXT_PUBLIC_OWNER_ADDRESS=${address}` : "";

  return (
    <>
      <PageTitle sub="One tap deploys both contracts to Base mainnet from your Base Account, with you as owner. Needs about $0.50 of ETH on Base in that account (deploys can't use free gas).">Deploy</PageTitle>
      {!IS_MAINNET ? (
        <Card><p className="text-[14px] text-fg-2">This page deploys to Base mainnet only. For Base Sepolia, use the Foundry script in contracts/ (it also deploys the mock feeds).</p></Card>
      ) : NEXTOPEN_ADDRESS ? (
        <Card><p className="text-[14px] text-fg-2">Already deployed at <a className="font-mono underline" href={`${EXPLORER}/address/${NEXTOPEN_ADDRESS}`}>{NEXTOPEN_ADDRESS}</a>.</p></Card>
      ) : (
        <OwnerGate>
          {plan && (
            <div className="space-y-4">
              <Card>
                <dl className="space-y-2 font-mono text-[12px] break-all">
                  <div><dt className="text-fg-3">Owner (you)</dt><dd>{address}</dd></div>
                  <div><dt className="text-fg-3">NextOpen will be at</dt><dd>{plan.nextOpen}</dd></div>
                  <div><dt className="text-fg-3">NextOpenBadge will be at</dt><dd>{plan.badge}</dd></div>
                </dl>
              </Card>
              <button type="button" disabled={state.phase === "confirm" || state.phase === "pending"} onClick={() => send(plan.calls, { sponsored: false })} className="h-12 w-full rounded-xl bg-fg text-[15px] font-medium text-ink-1 disabled:opacity-50">
                {state.phase === "pending" ? "Deploying…" : "Deploy to Base mainnet"}
              </button>
              {state.phase === "error" && <p role="alert" className="text-[14px] text-down">{state.message} <button className="underline" onClick={reset}>OK</button></p>}
              {state.phase === "done" && (
                <Card>
                  <p className="text-[14px] text-up">Deployed. Paste these into Vercel → Settings → Environment Variables, then redeploy:</p>
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-ink-1 p-3 font-mono text-[12px]">{envText}</pre>
                  <button type="button" className="mt-2 text-[14px] underline" onClick={() => { navigator.clipboard.writeText(envText); setCopied(true); }}>{copied ? "Copied" : "Copy"}</button>
                </Card>
              )}
            </div>
          )}
        </OwnerGate>
      )}
    </>
  );
}
