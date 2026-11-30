import { NextResponse } from "next/server";
import { loadChainState } from "@/lib/chain";
import { buildHints } from "@/lib/hints";

export const dynamic = "force-dynamic";

/** Settle / prove-open / void proofs for every session that can be finalised now (re-verified onchain). */
export async function GET() {
  try {
    const state = await loadChainState(10_000);
    const hints = await buildHints(state);
    return NextResponse.json(hints, { headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=40" } });
  } catch (e) {
    console.error("hints", e instanceof Error ? e.message : e);
    return NextResponse.json({ items: [], calls: [], error: "hints unavailable" }, { status: 200 });
  }
}
