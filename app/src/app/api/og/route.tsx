import { ImageResponse } from "next/og";
import { getAddress, isAddress } from "viem";
import { loadChainState, holderInfo } from "@/lib/chain";
import { shortAddr, signed } from "@/lib/format";
import { buildPlayer } from "@/lib/view";

export const dynamic = "force-dynamic";

const C = { bg: "#141415", card: "#19191b", line: "#2a2a2d", text: "#ededed", sub: "#a1a1a6", muted: "#85858b", up: "#4cc38a", down: "#e5484d", brass: "#d9a441" };

/** 1200x630 streak card. ?addr=0x...&d=YYYYMMDD (the date only busts share-preview caches). */
export async function GET(req: Request) {
  const addrParam = new URL(req.url).searchParams.get("addr") ?? "";
  if (!isAddress(addrParam)) return new Response("bad address", { status: 400 });
  const addr = getAddress(addrParam);
  let streak = 0, weekScore = 0, hits = 0, settled = 0, rank: string | null = null, holder = false;
  let last: { symbol: string; up: boolean; result: string }[] = [];
  try {
    const state = await loadChainState();
    const p = buildPlayer(state, addr);
    const h = await holderInfo(addr, state.stocks).catch(() => null);
    streak = p.streak;
    weekScore = p.weekScore;
    hits = p.hits;
    settled = p.settled;
    holder = p.isHolderRecently || !!h?.verified;
    rank = holder && p.weekRankHolders ? `#${p.weekRankHolders} Holders` : p.weekRankOpen ? `#${p.weekRankOpen} Open` : null;
    last = p.recent.filter((r) => r.result !== "pending").slice(0, 3).map((r) => ({ symbol: state.stocks[r.stockId]?.symbol ?? "?", up: r.up, result: r.result }));
  } catch {
    /* render an honest empty card rather than failing the share preview */
  }
  const mark = (r: string) => (r === "win" ? "+1" : r === "loss" ? "-1" : r === "flat" ? "0" : "void");
  const markColor = (r: string) => (r === "win" ? C.up : r === "loss" ? C.down : C.muted);

  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, background: C.bg, display: "flex", flexDirection: "column", padding: 64, color: C.text, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 34, letterSpacing: 0 }}>NextOpen</div>
          <div style={{ display: "flex", gap: 16, alignItems: "center", fontSize: 26, color: C.sub }}>
            <div style={{ display: "flex" }}>{shortAddr(addr)}</div>
            <div style={{ display: "flex", border: `2px solid ${holder ? C.brass : C.line}`, color: holder ? C.brass : C.sub, borderRadius: 8, padding: "4px 14px", fontSize: 22 }}>
              {holder ? "Verified holder" : "Open"}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 168, lineHeight: 1, letterSpacing: -4 }}>{streak}</div>
            <div style={{ display: "flex", fontSize: 40, color: C.sub, marginTop: 8 }}>day streak</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, minWidth: 420 }}>
            {[
              ["This week", signed(weekScore)],
              ["Hit rate", settled ? `${hits}/${settled}` : "—"],
              ["Rank", rank ?? "—"],
            ].map(([k, v]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", borderBottom: `2px solid ${C.line}`, paddingBottom: 12, fontSize: 32 }}>
                <div style={{ display: "flex", color: C.muted }}>{k}</div>
                <div style={{ display: "flex" }}>{v}</div>
              </div>
            ))}
            <div style={{ display: "flex", gap: 24, fontSize: 30 }}>
              {last.length === 0 ? <div style={{ display: "flex", color: C.muted }}>First result lands after the bell</div> : null}
              {last.map((l, i) => (
                <div key={i} style={{ display: "flex", gap: 8 }}>
                  <div style={{ display: "flex" }}>{l.symbol}</div>
                  <div style={{ display: "flex", color: l.up ? C.up : C.down }}>{l.up ? "▲" : "▼"}</div>
                  <div style={{ display: "flex", color: markColor(l.result) }}>{mark(l.result)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 24, color: C.muted, borderTop: `2px solid ${C.line}`, paddingTop: 20 }}>
          Settled onchain by Chainlink on Base · free to play · no trading
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
  );
}
