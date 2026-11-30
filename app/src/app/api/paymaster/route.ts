import { NextResponse } from "next/server";

/**
 * ERC-7677 paymaster proxy. Keeps the CDP Paymaster URL (a secret) on the server and forwards only
 * the two paymaster methods. Which contracts and functions get sponsored, and the per-user and
 * global spend caps, are enforced by the CDP Paymaster policy itself.
 */
const ALLOWED = new Set(["pm_getPaymasterStubData", "pm_getPaymasterData"]);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(req: Request) {
  const upstream = process.env.CDP_PAYMASTER_URL;
  let body: { id?: unknown; method?: string; jsonrpc?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } }, { status: 400, headers: CORS });
  }
  const id = body?.id ?? null;
  if (!body || Array.isArray(body) || !ALLOWED.has(String(body.method))) {
    return NextResponse.json({ jsonrpc: "2.0", id, error: { code: -32601, message: "method not allowed" } }, { status: 400, headers: CORS });
  }
  if (!upstream) {
    return NextResponse.json({ jsonrpc: "2.0", id, error: { code: -32000, message: "sponsorship not configured" } }, { status: 503, headers: CORS });
  }
  try {
    const res = await fetch(upstream, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8_000),
    });
    const text = await res.text();
    return new NextResponse(text, { status: res.status, headers: { ...CORS, "content-type": "application/json" } });
  } catch {
    return NextResponse.json({ jsonrpc: "2.0", id, error: { code: -32001, message: "paymaster unavailable" } }, { status: 502, headers: CORS });
  }
}
