// End-to-end rehearsal on a local anvil fork of Base Sepolia. Costs nothing, needs no keys or faucet.
//
//   1. anvil forks Base Sepolia (real Multicall3 + CREATE2 deployer), chain id 31337
//   2. contracts/script/DeploySepolia.s.sol deploys NextOpen, the badge, 13 mock feeds and tokens
//   3. a production build of the app is started against that chain (output in .next-e2e)
//   4. three players call Monday through the real ABI; one is a verified holder
//   5. the keeper pushes post-bell prices; time is warped; the app's /api/hints proofs settle it
//   6. Tuesday nobody prints: /api/hints proves the closure and voids Tuesday's calls
//   7. Friday passes; /api/badge computes winners; the owner publishes; the winner claims
//
// Usage: pnpm e2e:local   (needs Foundry: anvil + forge on PATH)
// Anvil's default dev keys below are public test keys, worthless anywhere but a local node.
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, defineChain, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const here = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(here, "..");
const contractsDir = path.resolve(appDir, "../contracts");
const FORK = process.env.E2E_FORK_URL || "https://sepolia.base.org";
const RPC_PORT = 8546;
const APP_PORT = 3322;
const RPC = `http://127.0.0.1:${RPC_PORT}`;
const APP = `http://127.0.0.1:${APP_PORT}`;
const KEYS = [
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80", // owner + keeper
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d", // Ada
  "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a", // Bola (holder)
  "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6", // Chidi
];
const [owner, ada, bola, chidi] = KEYS.map((k) => privateKeyToAccount(k));
const local = defineChain({ id: 31337, name: "anvil-fork", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const pub = createPublicClient({ chain: local, transport: http(RPC) });
const wallet = (account) => createWalletClient({ account, chain: local, transport: http(RPC) });

const noAbi = parseAbi([
  "function callMany(uint8[] stockIds, bool[] ups, uint8 holderStockId)",
  "function resultOf(uint256 callId) view returns (uint8)",
  "function pointsOf(uint256 callId) view returns (int8)",
  "function openTime(uint32 day) view returns (uint256)",
  "function settleTime(uint32 day) view returns (uint256)",
  "function nextSessionDay() view returns (uint32)",
  "function isHolderNow(address player, uint8 stockId) view returns (bool)",
]);
const feedAbi = parseAbi(["function push(int256 answer, uint256 updatedAt)", "function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)"]);
const tokenAbi = parseAbi(["function faucet()"]);
const badgeAbi = parseAbi([
  "function publishWeek(uint256 id, bytes32 root, string label)",
  "function claim(uint256 id, bytes32[] proof)",
  "function balanceOf(address account, uint256 id) view returns (uint256)",
  "function safeTransferFrom(address from, address to, uint256 id, uint256 value, bytes data)",
]);

let failures = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${msg}`);
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const procs = [];
function cleanup() {
  for (const p of procs) try { p.kill("SIGTERM"); } catch {}
}
process.on("exit", cleanup);
process.on("SIGINT", () => process.exit(130));

async function waitFor(url, body) {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(url, body ? { method: "POST", headers: { "content-type": "application/json" }, body } : undefined);
      if (r.status < 500) return;
    } catch {}
    await sleep(500);
  }
  throw new Error(`timeout waiting for ${url}`);
}
const rpc = (method, params = []) => pub.request({ method, params });
async function warpTo(t) {
  await rpc("evm_setNextBlockTimestamp", [`0x${BigInt(t).toString(16)}`]);
  await rpc("evm_mine");
}
async function send(account, to, abi, functionName, args) {
  const hash = await wallet(account).writeContract({ address: to, abi, functionName, args });
  const rc = await pub.waitForTransactionReceipt({ hash });
  if (rc.status !== "success") throw new Error(`${functionName} reverted`);
  return rc;
}
async function sendRaw(account, call) {
  const hash = await wallet(account).sendTransaction({ to: call.to, data: call.data });
  const rc = await pub.waitForTransactionReceipt({ hash });
  if (rc.status !== "success") throw new Error(`hint call to ${call.to} reverted`);
  return rc;
}
const getJson = async (p) => {
  const r = await fetch(`${APP}${p}`);
  const j = await r.json();
  if (!r.ok) throw new Error(`${p}: ${r.status} ${JSON.stringify(j)}`);
  return j;
};

async function main() {
  console.log(`\n1. anvil fork of ${FORK}`);
  const anvil = spawn("anvil", ["--fork-url", FORK, "--chain-id", "31337", "--port", String(RPC_PORT), "--silent"], { stdio: "inherit" });
  procs.push(anvil);
  await waitFor(RPC, JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }));
  const mc3 = await pub.getCode({ address: "0xcA11bde05977b3631167028862bE2a173976CA11" });
  ok(!!mc3 && mc3.length > 2, "Multicall3 present on the fork");

  console.log("\n2. deploy (DeploySepolia.s.sol)");
  execFileSync("forge", ["script", "script/DeploySepolia.s.sol", "--rpc-url", RPC, "--broadcast", "--private-key", KEYS[0], "--slow"], {
    cwd: contractsDir,
    stdio: ["ignore", "ignore", "inherit"],
  });
  const dep = JSON.parse(fs.readFileSync(path.join(contractsDir, "deployments/local.json"), "utf8"));
  console.log(`  NextOpen ${dep.nextOpen}\n  Badge    ${dep.badge}`);
  const NO = dep.nextOpen;
  const day = Number(await pub.readContract({ address: NO, abi: noAbi, functionName: "nextSessionDay" }));
  console.log(`  next session day ${day}`);

  console.log("\n3. production build of the app against the fork");
  const env = {
    ...process.env,
    NEXT_DIST_DIR: ".next-e2e",
    NEXT_PUBLIC_CHAIN_ID: "84532",
    NEXT_PUBLIC_NEXTOPEN_ADDRESS: dep.nextOpen,
    NEXT_PUBLIC_BADGE_ADDRESS: dep.badge,
    NEXT_PUBLIC_OWNER_ADDRESS: owner.address,
    NEXT_PUBLIC_WEEK1_MONDAY_DAY: String(day - ((day + 3) % 7)),
    NEXT_PUBLIC_SITE_URL: APP,
    BASE_RPC_URL: RPC,
    BASE_RPC_FALLBACK_URL: RPC,
    NEXTOPEN_CACHE_MS: "0",
  };
  if (!process.env.E2E_SKIP_BUILD) execFileSync("pnpm", ["exec", "next", "build"], { cwd: appDir, env, stdio: ["ignore", "ignore", "inherit"] });
  const server = spawn("pnpm", ["exec", "next", "start", "-p", String(APP_PORT)], { cwd: appDir, env, stdio: ["ignore", "ignore", "inherit"] });
  procs.push(server);
  await waitFor(`${APP}/api/hints`);

  console.log("\n4. Monday calls");
  const feeds = dep.mockFeeds;
  const tokens = dep.mockTokens;
  await send(bola, tokens[0], tokenAbi, "faucet", []);
  ok(await pub.readContract({ address: NO, abi: noAbi, functionName: "isHolderNow", args: [bola.address, 0] }), "Bola is a verified holder (1 NVDA test share)");
  await send(ada, NO, noAbi, "callMany", [[0, 1, 2], [true, false, true], 255]); // NVDA up, TSLA down, AAPL up
  await send(bola, NO, noAbi, "callMany", [[0, 1], [false, false], 0]); // NVDA down, TSLA down, holder
  await send(chidi, NO, noAbi, "callMany", [[0], [true], 255]); // NVDA up
  let s = await getJson(`/api/state?player=${ada.address}`);
  ok(s.deployed && s.totals.calls === 6, `app reads 6 calls (got ${s.totals.calls})`);
  ok(s.totals.holderWallets === 1, "one verified-holder wallet");
  ok(s.player?.calledNext?.length === 3, "Ada sees her 3 calls for the next bell");

  console.log("\n5. bell, prices, settle");
  const ot = Number(await pub.readContract({ address: NO, abi: noAbi, functionName: "openTime", args: [day] }));
  const st = Number(await pub.readContract({ address: NO, abi: noAbi, functionName: "settleTime", args: [day] }));
  await warpTo(ot + 120);
  const latest = async (i) => (await pub.readContract({ address: feeds[i], abi: feedAbi, functionName: "latestRoundData" }))[1];
  const moves = { 0: 101n, 1: 98n, 2: 100n }; // NVDA +1%, TSLA -2%, AAPL flat
  for (let i = 0; i < 12; i++) {
    const p = await latest(i);
    await send(owner, feeds[i], feedAbi, "push", [(p * (moves[i] ?? 100n)) / 100n, BigInt(ot + 90)]);
  }
  await warpTo(st + 60);
  let h = await getJson("/api/hints");
  ok(h.items.filter((i) => i.kind === "settle").length === 3, `hints: 3 settles ready (got ${h.items.map((i) => i.kind).join(",")})`);
  for (const c of h.calls) await sendRaw(chidi, c); // anyone can settle
  s = await getJson(`/api/state?player=${ada.address}`);
  const r0 = s.results[0]?.rows ?? [];
  ok(r0.find((r) => r.symbol === "NVDA")?.status === 1, "NVDA settled UP");
  ok(r0.find((r) => r.symbol === "TSLA")?.status === 2, "TSLA settled DOWN");
  ok(r0.find((r) => r.symbol === "AAPL")?.status === 3, "AAPL settled FLAT");
  const score = (who) => s.boards.open.find((r) => r.player.toLowerCase() === who.address.toLowerCase())?.score;
  ok(score(ada) === 2, `Ada +2 (got ${score(ada)})`);
  ok(score(bola) === 0, `Bola 0 (got ${score(bola)})`);
  ok(score(chidi) === 1, `Chidi +1 (got ${score(chidi)})`);
  ok(s.boards.holders.length === 1 && s.boards.holders[0].player.toLowerCase() === bola.address.toLowerCase(), "holders board shows only Bola");
  const pts = await Promise.all([0, 1, 2].map((i) => pub.readContract({ address: NO, abi: noAbi, functionName: "pointsOf", args: [BigInt(i)] })));
  ok(pts.join(",") === "1,1,0", `onchain points for Ada's calls 1,1,0 (got ${pts.join(",")})`);
  h = await getJson("/api/hints");
  ok(h.calls.length === 0, "nothing left to settle");

  console.log("\n6. Tuesday: market never opens, closure is proven");
  const tue = Number(await pub.readContract({ address: NO, abi: noAbi, functionName: "nextSessionDay" }));
  ok(tue === day + 1, `next session is the next day (${tue})`);
  await send(ada, NO, noAbi, "callMany", [[0, 3], [true, true], 255]);
  const tst = Number(await pub.readContract({ address: NO, abi: noAbi, functionName: "settleTime", args: [tue] }));
  await warpTo(tst + 60);
  h = await getJson("/api/hints");
  ok(h.items.length === 1 && h.items[0].kind === "voidNoTrading", `hints: voidNoTrading (got ${h.items.map((i) => i.kind).join(",")})`);
  for (const c of h.calls) await sendRaw(ada, c);
  ok(Number(await pub.readContract({ address: NO, abi: noAbi, functionName: "resultOf", args: [6n] })) === 4, "Tuesday call is VOID");

  console.log("\n7. Friday passes: badge");
  const fri = day + 4;
  const fst = Number(await pub.readContract({ address: NO, abi: noAbi, functionName: "settleTime", args: [fri] }));
  await warpTo(fst + 60);
  const b = await getJson(`/api/badge?week=1&player=${ada.address}`);
  ok(b.final === true, "week 1 is final");
  const t1 = b.tiers.find((t) => t.tier === 1);
  ok(t1.winners.length === 1 && t1.winners[0].player.toLowerCase() === ada.address.toLowerCase(), "Ada is the only Top Caller (3 settled, +2)");
  ok(b.tiers.find((t) => t.tier === 2).winners.length === 0, "no holder winner (Bola has 2 settled)");
  await send(owner, dep.badge, badgeAbi, "publishWeek", [BigInt(t1.id), t1.root, "Launch Week Top Caller"]);
  const b2 = await getJson(`/api/badge?week=1&player=${ada.address}`);
  const t1b = b2.tiers.find((t) => t.tier === 1);
  ok(t1b.rootMatches === true, "published root matches the onchain recount");
  await send(ada, dep.badge, badgeAbi, "claim", [BigInt(t1.id), t1b.proof]);
  ok((await pub.readContract({ address: dep.badge, abi: badgeAbi, functionName: "balanceOf", args: [ada.address, BigInt(t1.id)] })) === 1n, "Ada holds the badge");
  let moved = false;
  try {
    await send(ada, dep.badge, badgeAbi, "safeTransferFrom", [ada.address, bola.address, BigInt(t1.id), 1n, "0x"]);
    moved = true;
  } catch {}
  ok(!moved, "badge is soulbound (transfer reverts)");
  const b3 = await getJson(`/api/badge?week=1&player=${ada.address}`);
  ok(b3.tiers.find((t) => t.tier === 1).claimed === true, "app shows it as claimed");

  console.log("\n8. pages render");
  for (const p of ["/", "/results", "/leaderboard", "/me", "/badges", "/how-it-works", "/privacy", "/admin", `/c/${ada.address}`]) {
    const r = await fetch(`${APP}${p}`);
    ok(r.status === 200, `GET ${p} ${r.status}`);
  }
  const og = await fetch(`${APP}/api/og?addr=${ada.address}&d=20261130`);
  ok(og.status === 200 && og.headers.get("content-type") === "image/png", "OG streak card renders");

  console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll end-to-end checks passed");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
