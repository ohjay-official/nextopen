// Testnet keeper: copies the latest real Coinbase stock prices from Base mainnet Chainlink feeds into
// the Base Sepolia mock feeds, so the testnet game moves with the real market. Run it every few
// minutes around the bell (cron, GitHub Action, or by hand). Testnet only.
//
//   SEPOLIA_KEEPER_PK=0x... node scripts/mirror-sepolia-feeds.mjs [--once]
//
// The key must be the mock feeds' owner (the throwaway Sepolia deployer). Never a real wallet.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { base, baseSepolia } from "viem/chains";

const here = path.dirname(fileURLToPath(import.meta.url));
const depFile = path.resolve(here, "../../contracts/deployments/base-sepolia.json");
const pk = process.env.SEPOLIA_KEEPER_PK;
if (!pk) throw new Error("Set SEPOLIA_KEEPER_PK (the throwaway testnet deployer key) in your shell, not in a file in the repo.");
if (!fs.existsSync(depFile)) throw new Error("No Base Sepolia deployment yet (contracts/deployments/base-sepolia.json).");
const dep = JSON.parse(fs.readFileSync(depFile, "utf8"));

// Same order as contracts/script/NextOpenConfig.sol
const MAINNET_FEEDS = [
  "0x04689a41629776563E6822F76f2e57D148d28513", "0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4", "0x787f13dEa48Db0897CbCDD985de77809D837F988",
  "0x5bF49E0ffA937CE2FfF033c739aD7C634c4D34F2", "0x06A8E4b3aBB3B7543d8396FB2B763d22820cB295", "0x6526aE6797A76123638b863AeE4dD27Ba4E4b27D",
  "0xeB10A6c9aa7E537aEd766C08c35Dae35B321b18c", "0xB3cE282CD188b35DA0E38D8Bc7d58e33173D202a", "0x0231cF2635D1E17bB5c2462cc7504Ba1fBd61f33",
  "0xAB657C39bac0D5886250D70849e2E3E008F2EECB", "0x388b0dC46C0Fb05A74BeE0994fa5b02c6Fcca2eA", "0x6A634B235903C4ad6376892180d6fF8612e3Fa68",
  "0x408e44f504A7371a345F03a73dDC96A4b48e8aa7",
];
const feedAbi = parseAbi([
  "function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)",
  "function push(int256 answer, uint256 updatedAt)",
]);
const main = createPublicClient({ chain: base, transport: http(process.env.BASE_MAINNET_RPC_URL || "https://mainnet.base.org") });
const sep = createPublicClient({ chain: baseSepolia, transport: http(process.env.BASE_SEPOLIA_RPC_URL || "https://sepolia.base.org") });
const keeper = createWalletClient({ account: privateKeyToAccount(pk), chain: baseSepolia, transport: http(process.env.BASE_SEPOLIA_RPC_URL || "https://sepolia.base.org") });

async function tick() {
  const head = await sep.getBlock();
  for (let i = 0; i < MAINNET_FEEDS.length; i++) {
    const [, answer, , updatedAt] = await main.readContract({ address: MAINNET_FEEDS[i], abi: feedAbi, functionName: "latestRoundData" });
    const mock = dep.mockFeeds[i];
    const [, , , mockAt] = await sep.readContract({ address: mock, abi: feedAbi, functionName: "latestRoundData" });
    if (updatedAt <= mockAt) continue; // nothing new
    const at = updatedAt <= head.timestamp ? updatedAt : head.timestamp; // mock refuses future timestamps
    const hash = await keeper.writeContract({ address: mock, abi: feedAbi, functionName: "push", args: [answer, at] });
    await sep.waitForTransactionReceipt({ hash });
    console.log(`#${i} ${Number(answer) / 1e8} at ${new Date(Number(at) * 1000).toISOString()}`);
  }
}

await tick();
if (!process.argv.includes("--once")) setInterval(() => tick().catch((e) => console.error(e.message)), 60_000);
