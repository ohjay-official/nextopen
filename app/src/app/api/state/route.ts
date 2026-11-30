import { NextResponse } from "next/server";
import { isAddress, getAddress } from "viem";
import { holderInfo, loadChainState } from "@/lib/chain";
import { buildPlayer, buildView } from "@/lib/view";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const player = new URL(req.url).searchParams.get("player");
  try {
    const state = await loadChainState();
    const view = buildView(state);
    if (player && isAddress(player)) {
      const addr = getAddress(player);
      const [holder] = await Promise.all([holderInfo(addr, state.stocks).catch(() => null)]);
      return NextResponse.json(
        { ...view, player: { ...buildPlayer(state, addr), holder } },
        { headers: { "Cache-Control": "private, max-age=10" } },
      );
    }
    return NextResponse.json(view, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch (e) {
    console.error("state", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Can't reach Base right now. Prices and boards will be back in a moment." }, { status: 503 });
  }
}
