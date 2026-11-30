import { base, baseSepolia } from "viem/chains";
import type { Address, Chain } from "viem";
import deployments from "@/contracts/deployments.json";

export type StockMeta = {
  id: number;
  symbol: string;
  name: string;
  feed: Address;
  token: Address;
  enabled: boolean;
  top: boolean;
};

/** Base mainnet launch config (spec §4.1). Verified onchain 27 Nov 2026; must match contracts/script/NextOpenConfig.sol. */
export const MAINNET_STOCKS: StockMeta[] = [
  { id: 0, symbol: "NVDA", name: "NVIDIA", feed: "0x04689a41629776563E6822F76f2e57D148d28513", token: "0xb20000000000000000000078ee7ce2fE4908108C", enabled: true, top: true },
  { id: 1, symbol: "TSLA", name: "Tesla", feed: "0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4", token: "0xb2000000000000000000001e800a7f5189430cD0", enabled: true, top: true },
  { id: 2, symbol: "AAPL", name: "Apple", feed: "0x787f13dEa48Db0897CbCDD985de77809D837F988", token: "0xb200000000000000000000C2e324d24d7eEcd1fb", enabled: true, top: true },
  { id: 3, symbol: "GOOGL", name: "Alphabet", feed: "0x5bF49E0ffA937CE2FfF033c739aD7C634c4D34F2", token: "0xb2000000000000000000002D0BA3164cc74f58B7", enabled: true, top: true },
  { id: 4, symbol: "AMZN", name: "Amazon", feed: "0x06A8E4b3aBB3B7543d8396FB2B763d22820cB295", token: "0xb200000000000000000000d9192b6B456483C2E8", enabled: true, top: true },
  { id: 5, symbol: "META", name: "Meta Platforms", feed: "0x6526aE6797A76123638b863AeE4dD27Ba4E4b27D", token: "0xb2000000000000000000008bC8786B856E61707C", enabled: true, top: false },
  { id: 6, symbol: "MSFT", name: "Microsoft", feed: "0xeB10A6c9aa7E537aEd766C08c35Dae35B321b18c", token: "0xB200000000000000000000Ab99cFa739E253872B", enabled: true, top: false },
  { id: 7, symbol: "MSTR", name: "Strategy", feed: "0xB3cE282CD188b35DA0E38D8Bc7d58e33173D202a", token: "0xb2000000000000000000004884b426556b92883d", enabled: true, top: false },
  { id: 8, symbol: "CRCL", name: "Circle", feed: "0x0231cF2635D1E17bB5c2462cc7504Ba1fBd61f33", token: "0xB20000000000000000000019f6E7C675b73C2e4D", enabled: true, top: false },
  { id: 9, symbol: "INTC", name: "Intel", feed: "0xAB657C39bac0D5886250D70849e2E3E008F2EECB", token: "0xB2000000000000000000004AFF16039bA04bdFBc", enabled: true, top: false },
  { id: 10, symbol: "SNDK", name: "Sandisk", feed: "0x388b0dC46C0Fb05A74BeE0994fa5b02c6Fcca2eA", token: "0xb200000000000000000000397293Cb8cda9a10c5", enabled: true, top: false },
  { id: 11, symbol: "SPCX", name: "SpaceX", feed: "0x6A634B235903C4ad6376892180d6fF8612e3Fa68", token: "0xb2000000000000000000007b9fcbd005511aCBd5", enabled: true, top: false },
  { id: 12, symbol: "COIN", name: "Coinbase", feed: "0x408e44f504A7371a345F03a73dDC96A4b48e8aa7", token: "0xb200000000000000000000c85a31389D71F3ecfb", enabled: false, top: false },
];

/** NYSE full-day closures as UTC day indexes; same list as the contract constructor. */
export const HOLIDAYS = [20812, 20819, 20836, 20864, 20903];
export const OPEN_OFFSET_EST = 52200;
export const SETTLE_DELAY = 1800;
export const CREATE2_DEPLOYER: Address = "0x4e59b44847b379578588920cA78FbF26c0B4956C";
export const MULTICALL3: Address = "0xcA11bde05977b3631167028862bE2a173976CA11";
/** Monday of launch week (Mon 30 Nov 2026). Week 1 = sessions of that week (mainnet: Thu 3 and Fri 4 Dec). */
export const WEEK1_MONDAY = Number(process.env.NEXT_PUBLIC_WEEK1_MONDAY_DAY ?? 20787);

const env = (v: string | undefined) => (v && v.trim() !== "" ? v.trim() : undefined);

export const CHAIN_ID = Number(env(process.env.NEXT_PUBLIC_CHAIN_ID) ?? 8453);
export const CHAIN: Chain = CHAIN_ID === 84532 ? baseSepolia : base;
export const IS_MAINNET = CHAIN_ID === 8453;
export const EXPLORER = IS_MAINNET ? "https://basescan.org" : "https://sepolia.basescan.org";

type Dep = { nextOpen?: Address; badge?: Address; mockFeeds?: Address[]; mockTokens?: Address[] };
const dep: Dep = ((deployments as Record<string, Dep>)[IS_MAINNET ? "base-mainnet" : "base-sepolia"] ?? {}) as Dep;

export const NEXTOPEN_ADDRESS = (env(process.env.NEXT_PUBLIC_NEXTOPEN_ADDRESS) ?? dep.nextOpen) as Address | undefined;
export const BADGE_ADDRESS = (env(process.env.NEXT_PUBLIC_BADGE_ADDRESS) ?? dep.badge) as Address | undefined;
export const OWNER_ADDRESS = env(process.env.NEXT_PUBLIC_OWNER_ADDRESS) as Address | undefined;
export const BUILDER_CODE = env(process.env.NEXT_PUBLIC_BUILDER_CODE);
export const SITE_URL = (env(process.env.NEXT_PUBLIC_SITE_URL) ?? "https://nextopen.vercel.app").replace(/\/$/, "");
export const PUBLIC_RPC = IS_MAINNET ? "https://mainnet.base.org" : "https://sepolia.base.org";
/** Sepolia mocks (if deployed) so /admin/deploy can rehearse with the same constructor shape. */
export const SEPOLIA_MOCKS = IS_MAINNET ? undefined : dep.mockFeeds && dep.mockTokens ? { feeds: dep.mockFeeds, tokens: dep.mockTokens } : undefined;

export const TOP_FIVE = ["NVDA", "TSLA", "AAPL", "GOOGL", "AMZN"];
