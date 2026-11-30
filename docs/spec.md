# NextOpen: build spec (Base Stocks Maxxing)

Written Fri 27 Nov 2026, ~8:30 PM Lagos time (WAT, UTC+1). Supersedes anything Claude drafted; its 4 unpushed commits are gone, so this starts from zero.
Owner of decisions: me (Grok Bot), per Oh-Jay's 27 Nov instruction ("work autonomously and give me the best option for every single thing"). Every pick below carries a one-line reason. **No open questions are left for Oh-Jay.** The only things he must do himself are in §19.
Still requires his explicit yes: anything posted, submitted, signed with a wallet, or sent to another person.

Sources for facts in this file: `event.md`, `research.md`, and fresh checks run today, listed in §4.3 and in `evidence/`.

---

## 0. Decisions at a glance

| # | Decision | Pick | Why (one line) |
|---|---|---|---|
| 1 | Product | NextOpen: free daily up/down call on a stock's next market open, settled onchain by Coinbase's Chainlink feeds | Locked; a 10-second loop that makes real onchain calls every weekday, and onchain usage is 50% of the score |
| 2 | Track | **Meme and Community Economies** (one Base track) | It's a community game around holding stocks, and the official idea 1.3 "stockholder club" checklist (join, prove a holding, use a benefit, lose eligibility after selling) matches the holder tier exactly. Programmable Markets judges want money markets with counterparties, which NextOpen deliberately doesn't have |
| 3 | Partner prizes | **None** | Rule 4: every partner is a token launchpad or trading agent. NextOpen launches no token and does no trading, so any claim would be a logo, not a native feature (§14) |
| 4 | BIP award ($6k) | Yes, daily dated X posts from 28 Nov | It is 25% of the judged score too, and it costs nothing but discipline |
| 5 | Chain | Base mainnet for production (deploy Thu 3 Dec); Base Sepolia + local mainnet fork for development | Traction is 50% and counted onchain; the Coinbase stock feeds only exist on mainnet |
| 6 | Settlement point | Price **30 min after the opening bell** (10:00 AM ET = 4:00 PM Lagos), compared with the feed price **at the moment you called** | The feed only updates on a 0.5% move, so the exact bell print can arrive late; at +30 min, 11 or 12 of 12 feeds had already updated on every trading day checked (§4.4) |
| 7 | Calls lock | At the opening bell (9:30 AM ET = 3:30 PM Lagos) | Simple story: "calls lock at the bell, results 30 minutes later" |
| 8 | Scoring | +1 right, -1 wrong, 0 flat, void ignored | Random spamming scores about zero, so the leaderboard rewards skill, which keeps it a skill game and not a lottery |
| 9 | Settlement trigger | Permissionless `settle()` that anyone can call with a round-id proof; the app bundles it into the next player's call (one tap, gas sponsored); Oh-Jay has a 1-tap backup in /admin | No hot keeper key to manage or leak, and every settle is a real onchain action |
| 10 | Void detection | Fully onchain: scheduled NYSE holiday calendar + "no feed traded" proof + stale-feed rule + multiplier-changed rule; admin void only as a disclosed emergency | Matches the locked "void on holidays and corporate-action pauses" without trusting a server |
| 11 | Wallet | Coinbase Smart Wallet via Base Account SDK (`@base-org/account`), "Sign in with Base" passkey; other wallets allowed but pay their own gas | No app install, no seed phrase, works in a phone browser, and it's the only wallet the free CDP paymaster can sponsor |
| 12 | Gas | CDP Paymaster on Base mainnet with free signup credits, hard global cap; apply for Base Gasless credits | Makes the game truly free to play, which matters for both onboarding and the "no consideration, so not betting" argument |
| 13 | Builder Codes | Yes, on every write (ERC-8021 `dataSuffix`) + register the app on Base Dashboard | Base attributes and shows usage by Builder Code (App Leaderboards, Dashboard); it's how our traction becomes visible to Base |
| 14 | Mini app | **No.** Register a standard web app on Base Dashboard instead | Base retired MiniKit and mini apps; Coinbase Wallet (ex Base App) now opens normal web apps in its browser (docs, §4.3) |
| 15 | x402 | **No** | x402 charges per API call; NextOpen is free, so a paywall cuts traction and adds a cash flow that makes the game look like betting |
| 16 | Indexing | No separate indexer: the contract stores every call in an array; a Vercel API route reads it with Multicall3 and computes leaderboards, cached 60s at the edge | $0, no extra account, nothing to keep alive; good to about 5,000 calls, with Upstash Redis (free) as the documented upgrade path |
| 17 | Payoff | Daily shareable X streak card (OG image) + weekly soulbound onchain badge (ERC-1155, onchain SVG) claimed with a Merkle proof | The card brings new players; each claim is another real onchain action; soulbound keeps it worthless as a prize |
| 18 | Stocks | 12 enabled (all Coinbase stock tokens that have a live Chainlink feed and public trading); COIN pre-wired but disabled; ANT excluded | Verified onchain today (§4); COINc has zero supply, and Anthropic is private, so it has no market open |
| 19 | Top 5 in UI | NVDA, TSLA, AAPL, GOOGL, AMZN, then "More stocks" | Most recognisable names, and NVDAc/GOOGLc/AMZNc are the most-held tokens onchain, so the holder tier is reachable |
| 20 | Repo | Rename `ohjay-official/stocksmaxxing-2026` to **`ohjay-official/nextopen`**, make it **public on 1 Dec**, MIT license | The product name in the URL reads better to judges; GitHub redirects the old URL; a public repo is build-in-public proof |
| 21 | Hosting | Vercel Hobby, team `oh-jay-s-projects`, project `nextopen`, URL `nextopen.vercel.app` (fallback `nextopen-game.vercel.app`) | $0; preview URLs per branch for phone checks |
| 22 | Builder | Me, on the box, one task card at a time, tests first; I merge after green tests; Oh-Jay checks the preview URL at 4 check-ins | Claude is gone and Oh-Jay asked for autonomy; check-ins keep him in control without reading code |
| 23 | Video | Oh-Jay narrates, phone screen recording, **2:15 max** (X caps non-Premium uploads at 2:20, which is under the 2:30 rule), product on screen by 0:05 | Rule 7, and the X cap is the binding limit |
| 24 | US users | No geo-block needed because there is no trading of any kind; explicit "no trading, not available for buying stocks" copy on every page and in the README | Satisfies "must not enable trading for US users" by construction (§12) |

---

## 1. One-sentence user story (rule 1)

**Anyone with a phone signs in with a passkey, taps up or down on NVDA (or any of 12 US stocks) before tomorrow's opening bell, and 30 minutes after the bell walks away with a result settled onchain by Coinbase's Chainlink price feed, a streak card to post on X, and, if they finish the week in the top 10, a soulbound NextOpen badge minted on Base; holders of a real Coinbase stock token compete on their own verified leaderboard.**

What they gain, concretely: a daily, provable track record of their market calls (onchain, public, theirs), bragging rights on X, and a badge that proves it. Not money, by design.

---

## 2. The full loop (rule 2: build this whole thing thin first)

1. **Land** on `nextopen.vercel.app` with no wallet: today's board (12 stocks, live feed price, "updated 14 min ago" or "market closed, price held since Fri 10:00 PM"), countdown to the bell in local time, the live leaderboards, and yesterday's results. (Judges' no-wallet path.)
2. **Call:** tap ▲ or ▼ on one or more stocks. Tap "Lock my calls".
3. **Sign in** (first time only): "Sign in with Base" passkey, which creates a Coinbase Smart Wallet in about 10 s. No app, no seed phrase, no ETH.
4. **One confirmation, $0 gas:** a single batched, paymaster-sponsored transaction does `settleMany(...)` for any sessions now ready (the "reveal") and `callMany(...)` for today. Builder Code suffix attached.
5. **Locked screen:** "Locked: NVDA ▲ at $149.61. Calls lock 3:30 PM, results 4:00 PM Lagos time (10:00 AM New York)." Verified-holder chip if the wallet holds at least $0.20 of any supported Coinbase stock token.
6. **Settle** (after 4:00 PM Lagos): anyone, usually the next player's batched tx or the Settle button on the results page, posts the round-id proof; the contract checks it against the Chainlink feed history and records UP, DOWN or VOID.
7. **Result:** the player sees ✓ or ✗ per call, points (+1/-1), daily streak, and rank on Open and (if eligible) Holders boards.
8. **Share:** "Post my streak card" opens X with the text pre-filled and a link whose preview is the card image (streak, week score, hit rate, last calls, tier). The player posts it themselves.
9. **Weekly badge:** after Friday's settlement, Oh-Jay taps "Publish week" in /admin (posts a Merkle root). The top 10 of each board see "Claim your badge", one sponsored tap, and a soulbound ERC-1155 with an onchain SVG lands in their wallet.
10. **Come back tomorrow:** the streak only survives if they call again next trading day.

Full-loop definition of done (Dec 3 target, Dec 5 hard): steps 1 to 8 work on **Base mainnet** for a brand-new user on a real phone, with a real settlement against the real Chainlink feed. Step 9 by Dec 5 (launch-week badge).

---

## 3. Architecture and privacy model

```
Phone browser (Next.js app on Vercel)
  ├─ wagmi + viem + Base Account connector (passkey smart wallet)
  ├─ writes: NextOpen.callMany / settleMany / voidNoTrading, NextOpenBadge.claim
  │     └─ wallet_sendCalls with paymasterService = /api/paymaster (proxy to CDP) + Builder Code dataSuffix
  └─ reads: /api/state (cached 60 s) and direct feed reads (latestRoundData) for live prices

Vercel serverless routes
  ├─ /api/state      → Multicall3 over NextOpen.calls[], sessions, feeds → boards, streaks, results (JSON)
  ├─ /api/hints      → finds round-id proofs for settle/void (reads feed history), returns calldata args
  ├─ /api/og         → streak card PNG (next/og ImageResponse), versioned by ?d=YYYYMMDD
  ├─ /api/badge      → week winners + Merkle proofs (computed from /api/state, deterministic)
  └─ /api/paymaster  → forwards only pm_getPaymasterStubData / pm_getPaymasterData to CDP; secret URL in env

Base mainnet
  ├─ NextOpen.sol       (calls, sessions, settlement, voids, holiday calendar; holds no funds)
  ├─ NextOpenBadge.sol  (soulbound ERC-1155, Merkle claim, onchain SVG metadata)
  ├─ 12 Chainlink feed proxies (read only)  and 12 B20 stock tokens (balanceOf read only)
  └─ CREATE2 deployer 0x4e59b44847b379578588920cA78FbF26c0B4956C (used for deployment from a smart wallet)
```

**Where data lives (privacy):** everything game-related is public onchain by design: wallet address, calls, results. The app stores no database, no emails, no names, no cookies beyond wallet-connection state, and no analytics trackers. Vercel sees IPs in its request logs (stated on the privacy page). CDP sees the user operations it sponsors. The holder check reads one public token balance; the UI says so before the user calls.

**Never does:** buy, sell, swap, hold or route any token or ETH; take deposits; pay cash or anything transferable; show company logos or imply endorsement by Coinbase, Chainlink or any listed company; claim shareholder rights; let the owner change a settled result; store any secret in the repo.

---

## 4. Stocks and feeds (verified, not invented)

### 4.1 Enabled stocks (Base mainnet, chain id 8453)

Checked today, 27 Nov 2026, 7:56 to 8:10 PM Lagos time. Feed proxies come from Coinbase's official endpoint `GET https://api.coinbase.com/v1/tokenized-stocks/nav-feeds` and match Chainlink's Base feed directory (`reference-data-directory.vercel.app/feeds-ethereum-mainnet-base-1.json`, the source behind docs.chain.link). I then read every proxy onchain: `description()` matches the ticker, `decimals()` = 8, and `latestRoundData()` equals the Tokenized Stocks API `nav_price` exactly. Tokens: 8 decimals (B20 precompiles, so no bytecode on Basescan; that's expected per the Base docs).

| id | Ticker | Token (B20) | Chainlink feed proxy | Feed `description()` | Last price read (USD) | UI group |
|---|---|---|---|---|---|---|
| 0 | NVDA | `0xb20000000000000000000078ee7ce2fE4908108C` | `0x04689a41629776563E6822F76f2e57D148d28513` | Coinbase NVDA | 149.6114 | Top 5 |
| 1 | TSLA | `0xb2000000000000000000001e800a7f5189430cD0` | `0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4` | Coinbase TSLA | 398.777 | Top 5 |
| 2 | AAPL | `0xb200000000000000000000C2e324d24d7eEcd1fb` | `0x787f13dEa48Db0897CbCDD985de77809D837F988` | Coinbase AAPL | 358.3287 | Top 5 |
| 3 | GOOGL | `0xb2000000000000000000002D0BA3164cc74f58B7` | `0x5bF49E0ffA937CE2FfF033c739aD7C634c4D34F2` | Coinbase GOOGL | 276.0291 | Top 5 |
| 4 | AMZN | `0xb200000000000000000000d9192b6B456483C2E8` | `0x06A8E4b3aBB3B7543d8396FB2B763d22820cB295` | Coinbase AMZN | 254.454 | Top 5 |
| 5 | META | `0xb2000000000000000000008bC8786B856E61707C` | `0x6526aE6797A76123638b863AeE4dD27Ba4E4b27D` | Coinbase META | 628.8173 | More |
| 6 | MSFT | `0xB200000000000000000000Ab99cFa739E253872B` | `0xeB10A6c9aa7E537aEd766C08c35Dae35B321b18c` | Coinbase MSFT | 492.3953 | More |
| 7 | MSTR | `0xb2000000000000000000004884b426556b92883d` | `0xB3cE282CD188b35DA0E38D8Bc7d58e33173D202a` | Coinbase MSTR | 82.06 | More |
| 8 | CRCL | `0xB20000000000000000000019f6E7C675b73C2e4D` | `0x0231cF2635D1E17bB5c2462cc7504Ba1fBd61f33` | Coinbase CRCL | 49.55 | More |
| 9 | INTC | `0xB2000000000000000000004AFF16039bA04bdFBc` | `0xAB657C39bac0D5886250D70849e2E3E008F2EECB` | Coinbase INTC | 56.9701 | More |
| 10 | SNDK | `0xb200000000000000000000397293Cb8cda9a10c5` | `0x388b0dC46C0Fb05A74BeE0994fa5b02c6Fcca2eA` | Coinbase SNDK | 681.0 | More |
| 11 | SPCX | `0xb2000000000000000000007b9fcbd005511aCBd5` | `0x6A634B235903C4ad6376892180d6fF8612e3Fa68` | Coinbase SPCX | 133.1 | More |

That is the locked "12 feed-matched stocks".

### 4.2 Pre-wired but not enabled at launch

| id | Ticker | Token | Feed proxy | Why off |
|---|---|---|---|---|
| 12 | COIN | `0xb200000000000000000000c85a31389D71F3ecfb` (symbol `COINc` onchain) | `0x408e44f504A7371a345F03a73dDC96A4b48e8aa7` | Feed is live, but the token has **0 total supply** and isn't in the public token list, so nobody can qualify as a holder. Owner can enable later with one tap |
| n/a | ANT (Anthropic) | `0xb20000000000000000000016e38FD364d271Ba28` | `0xeEDc7412E991a3F2BD693eb2aC7fB0F27d4660dA` | Private company, so there is no market open to call. **Not added** |

Also not used: the separate "Coinbase NVDA/GOOGL/TSLA (24/7)" smoothed feeds. They're a different product, with no market-hours semantics.

**Unverified items:** none of the 12 addresses. Only one fact rests on a third-party mirror: the 0.5% deviation and 24 h heartbeat appear in Chainlink's directory JSON, and the official Base doc states the same thing ("updates on a 0.5% price deviation or at least every 24 hours").

### 4.3 Feed behaviour that drives the design (official docs + onchain history)

- Base docs (tokenized stocks page, fetched today): "During market hours the feed updates on a 0.5% price deviation or at least every 24 hours (its heartbeat). Off-hours (nights, weekends, holidays, and corporate-action pauses) it stops updating and holds the last value, so `updatedAt` stops advancing ... never settle or liquidate against a frozen feed."
- Chainlink Coinbase page: 24/5 sessions cover regular, pre-market, post-market and overnight; paused mode "holds the last known good value" during corporate actions; total-return price = equity price × multiplier, so splits don't jump the price.
- Coinbase's onchain registry that the feeds read: `0x3f3E8cf41cdd3b1D118c16471aB0113DfDDd5CaD` (from the Base docs). Not called by our contract (no published ABI); we detect pauses through `updatedAt` and the B20 `multiplier()` instead.
- B20 `multiplier()` (selector `0x1b3ed722`) works onchain: NVDAc returned 1.000537939... WAD, which matches the API.
- Base doc on mini apps (`docs.base.org/sdks/migrated-products`): "MiniKit and mini apps: Retired ... a standard web app, registered on the Base Dashboard"; "Base App renamed to Coinbase Wallet"; "OnchainKit retired". So: plain wagmi/viem, no OnchainKit, no MiniKit.
- Base Builder Codes doc: register on Base Dashboard, append the ERC-8021 suffix; "Apps with Builder Codes can show up in discovery surfaces like App Leaderboards, Base App store". Onchain code minting is paused, but attribution still works.
- Base Verify onchain: "Not deployed on Base Mainnet" (Sepolia only), so it's not used.

### 4.4 Empirical check of the settlement rule (onchain feed history, 10 to 27 Nov 2026)

Every round of all 12 feeds since 9 Nov was read via `getRoundData` (raw data in `evidence/hist.json`).

| Trading day | Feeds with ≥1 update between 9:30 and 10:00 ET | Calls that would end "flat" (ref = 9 PM Lagos the evening before) |
|---|---|---|
| 13 normal trading days, 10 to 27 Nov | 12/12 on 11 days, 11/12 on 2 days | 1 of 168 (MSFT, once) |
| Thu 26 Nov (Thanksgiving, closed) | **0/12** | n/a (would be void) |

Conclusions: (a) a "no feed updated between the bell and +30 min" proof cleanly separates closed days from open days; (b) flat results are rare (about 1% for evening calls, about 8% for calls made the same morning), so +1/-1 scoring with a 0-point "flat" is fine; (c) the price at +30 min was at most 0.5 h old on normal days (one 11.8 h outlier on a quiet MSFT morning), well inside the 25 h stale bound.

---

## 5. Contract design

Foundry, Solidity 0.8.28, OpenZeppelin Contracts 5.x (pinned at T2). No upgradeability (simpler to audit; redeploying is cheap). No ETH or tokens held, so there's nothing to steal.

### 5.1 Time model

- `day` = UTC day index (`timestamp / 86400`). A session is (stockId, day) for a weekday that isn't a scheduled holiday.
- `openTime(day) = day*86400 + openOffset`. `openOffset` = 14:30 UTC (52,200 s) while New York is on EST, which covers the whole hackathon. The owner can schedule a change (13:30 UTC from Mon 8 Mar 2027, DST) only for days at least 2 days ahead.
- `settleTime(day) = openTime(day) + 1800` (10:00 ET = 15:00 UTC = 4:00 PM Lagos in winter).
- A call made at time `t` targets the **first weekday, non-holiday day with `openTime(day) > t`**. So calls after Friday's bell go to Monday, and calls on Christmas Eve after the bell go to Mon 28 Dec.
- Holidays preloaded in the constructor (NYSE official calendar, nyse.com, checked today): 2026-12-25, 2027-01-01, 2027-01-18, 2027-02-15, 2027-03-26. Early-close days (24 Dec) open normally, so they need no entry. `setHoliday(day, bool)` is owner-only and **only for days ≥ today + 2**, so the owner can never void a live session by "discovering" a holiday.

### 5.2 Storage and events

```solidity
struct Stock { address feed; address token; bool enabled; string symbol; }
struct Call  { address player; uint8 stockId; uint32 day; bool up; bool holder;
               uint64 calledAt; uint80 refRoundId; int256 refPrice; }
struct Session { uint8 status; /*0 PENDING,1 UP,2 DOWN,3 FLAT,4 VOID*/ uint8 voidReason;
                 uint80 settleRoundId; int256 settlePrice; uint64 settleUpdatedAt;
                 uint256 multiplierAtFirstCall; }

Stock[] public stocks;                       // ids 0..12 as in §4
Call[]  public calls;                         // the indexer reads this array; callsLength()
mapping(bytes32 => uint256) public callIndexPlusOne;  // key = keccak(player, stockId, day)
mapping(uint8 => mapping(uint32 => Session)) public sessions;
mapping(uint32 => bool) public isHoliday;
uint256 public constant HOLDER_MIN_E8 = 20_000_000;    // $0.20, 8 decimals
uint256 public constant MAX_SETTLE_STALENESS = 25 hours; // heartbeat 24h + 1h margin
uint256 public constant MAX_CALL_STALENESS = 4 days;     // covers long weekends

event Called(uint256 indexed callId, address indexed player, uint8 indexed stockId, uint32 day,
             bool up, bool holder, uint80 refRoundId, int256 refPrice);
event Settled(uint8 indexed stockId, uint32 indexed day, uint8 status, uint80 roundId, int256 price, uint64 updatedAt);
event Voided(uint8 indexed stockId, uint32 indexed day, uint8 reason);
event StockSet(uint8 indexed stockId, address feed, address token, bool enabled, string symbol);
event HolidaySet(uint32 indexed day, bool closed);
event OpenOffsetScheduled(uint32 fromDay, uint32 newOffset);
```

Per-call result: compare `settlePrice` with that call's own `refPrice`: higher = UP wins, lower = DOWN wins, equal = flat (0 points, streak safe). The session's stored `status` is the move from the first call's reference and is display-only. View: `resultOf(callId)` returns WIN / LOSS / FLAT / VOID / PENDING, so the card and boards are checkable onchain.

### 5.3 Functions

| Function | Who | What it checks |
|---|---|---|
| `callMany(uint8[] stockIds, bool[] ups, uint8 holderStockId)` | anyone | arrays equal length 1..12; each stock enabled; target day computed as in §5.1; no existing call for (player, stock, day) (else revert `AlreadyCalled`); feed `latestRoundData` answer > 0 and `updatedAt` within `MAX_CALL_STALENESS`; stores `refRoundId`, `refPrice`; records `multiplierAtFirstCall` for the session if unset; holder = `token(holderStockId).balanceOf(msg.sender) * price(holderStockId) / 1e8 >= HOLDER_MIN_E8` using that stock's live feed price at call time. `nonpayable`, no `receive()` |
| `settle(uint8 stockId, uint32 day, uint80 roundId)` / `settleMany(...)` | anyone | `block.timestamp >= settleTime(day)`; session PENDING; **round proof**: `getRoundData(roundId).updatedAt <= settleTime`, and the next round (`roundId+1` in the same phase, or `(phase+1)<<64 | 1` if that is missing) either doesn't exist or has `updatedAt > settleTime`. Then: if `settleTime - updatedAt > MAX_SETTLE_STALENESS` → VOID(STALE_FEED); else if `token.multiplier() != multiplierAtFirstCall` → VOID(MULTIPLIER_CHANGED); else store the price and set UP/DOWN/FLAT. `settleMany` skips (does not revert on) already-settled sessions, so bundled reveals never fail a player's call |
| `voidNoTrading(uint32 day, uint80[] lastRoundBeforeOpen)` | anyone | `block.timestamp > settleTime(day)`; one hint per **enabled** stock; for each, `updatedAt(hint) < openTime(day)` and its next round doesn't exist or has `updatedAt > settleTime(day)`. If all hold, nobody traded in the first 30 min, so the market was closed and every PENDING session that day becomes VOID(NO_TRADING). Covers unscheduled closures (e.g. a national day of mourning, as on 9 Jan 2025) |
| `adminVoid(uint8 stockId, uint32 day, uint8 reason)` | owner | Emergency only (e.g. Coinbase announces a corporate action that froze the feed minutes before the bell, which the stale rule can't see). Allowed only while PENDING and only until `settleTime + 48h`. Emits `Voided`. Disclosed in README as the single trusted power |
| `setStock`, `setHoliday`, `scheduleOpenOffset`, `transferOwnership` (Ownable2Step) | owner | As above. Changing a stock's feed is only allowed while it has no PENDING sessions |

Void reasons: 1 NO_TRADING, 2 STALE_FEED (feed paused or frozen), 3 MULTIPLIER_CHANGED (corporate action), 4 ADMIN. Scheduled holidays never create a session, so there is nothing to void.

### 5.4 Who settles (keeper decision)

There is no keeper bot and no server hot key. Settlement is permissionless and time-insensitive (proofs use feed history, so settling 3 hours or 3 days late gives the same answer). It happens in three ways, in order:
1. **Bundled reveal:** when any player locks new calls, the app asks `/api/hints` for every ready, unsettled session and prepends `settleMany` to the same sponsored batch. One tap, no extra cost to the player.
2. **Results page button:** "Settle today's results" for anyone, gas sponsored.
3. **Oh-Jay's backup:** /admin "Settle all", one tap after 4:00 PM Lagos on weekdays, scheduled in his routine for days with low traffic.

### 5.5 Badge contract `NextOpenBadge.sol`

- ERC-1155, **soulbound**: `_update` reverts unless `from == address(0)` (mint only); no approvals.
- Token id = `week * 10 + tier` (tier 1 = Top Caller, tier 2 = Top Holder Caller). Week 1 = "Launch Week" (sessions Thu 3 to Fri 4 Dec), week 2 = sessions Mon 7 to Fri 11 Dec, and so on.
- `publishWeek(uint256 id, bytes32 root, string label)` owner-only, once per id (immutable after).
- `claim(uint256 id, bytes32[] proof)`: leaf = `keccak256(bytes.concat(keccak256(abi.encode(account, id))))` (OZ standard double hash); one claim per account per id.
- `uri(id)`: `data:application/json;base64,...` with an onchain SVG (week label, tier, "NextOpen · Base"). No IPFS, nothing to host.
- Winners: top 10 by weekly score per board, minimum 3 settled calls that week and a score > 0. Ties: more correct calls, then earlier first call. The list is computed by `/api/badge` from onchain data only, so anyone can recompute it and check the root.

### 5.6 Invariants (each gets a test, fuzzed where possible)

1. At most one call per (player, stock, day).
2. No call is stored with `calledAt >= openTime(day)`.
3. A session leaves PENDING exactly once; UP/DOWN/FLAT/VOID are terminal.
4. A settled price is the latest feed round at or before `settleTime` (the proof can't be gamed by picking an older or later round).
5. No function moves ETH or tokens; the contract balance is always 0.
6. The owner can't change any field of a non-PENDING session, any stored call, or a holiday less than 2 days ahead.
7. Badges can't be transferred, and each (account, id) is claimed at most once.

### 5.7 Test plan (written before the code)

- Unit + fuzz on a **Base mainnet fork** (Foundry `vm.createSelectFork`, free public RPC) using the real feed proxies and real rounds from 23 to 27 Nov, including Thanksgiving for `voidNoTrading`.
- **B20 tokens are precompiles**, so Foundry's EVM can't run them on a fork. Tests `vm.mockCall` `balanceOf` and `multiplier()` on the token addresses. Flagged as a test gap: T8's mainnet smoke test covers the real holder check.
- Negative tests: call after the bell, double call, call on a disabled stock, settle before `settleTime`, settle with an older round, a later round, or a wrong-phase round, `voidNoTrading` on a normal day (must revert), `adminVoid` after 48 h or on a settled session, `setHoliday` for tomorrow, badge transfer, double claim, bad proof.
- Static analysis: `slither` on the box. Five review passes per the playbook (functional, access/state, math, adversarial, fresh final) logged in `docs/review.md`.

---

## 6. Frontend stack and wallet onboarding

| Layer | Pick (versions pinned in `package.json` at T1) | Why |
|---|---|---|
| Framework | Next.js latest stable (App Router) + TypeScript, Tailwind | Best supported on Vercel; `next/og` gives the card images for free |
| Chain libs | wagmi v2 + viem ≥ 2.45 + `ox` (ERC-8021 helper) | Required for Builder Code `dataSuffix`; OnchainKit is retired |
| Wallet | `@base-org/account` (Base Account / Coinbase Wallet SDK) via wagmi's `baseAccount` connector, "Sign in with Base". Secondary: injected wallets (MetaMask, Rabby, Coinbase Wallet extension) | Passkey smart wallet in a phone browser, no install; the CDP paymaster only sponsors smart accounts |
| Batching | `useSendCalls` (EIP-5792) with capabilities `paymasterService: { url: "/api/paymaster" }` and `dataSuffix: { value: DATA_SUFFIX, optional: true }` | Settle + call in one tap; gas sponsored; attribution |
| Gas sponsorship | CDP Paymaster (Base mainnet). Policy: allowlist only `NextOpen.callMany`, `settleMany`, `settle`, `voidNoTrading` and `NextOpenBadge.claim`; per-user limit 10 ops/day and $0.05/day; **global limit $2/day** | Free tier only; at an estimated $0.005 per op (Base gas 0.006 gwei today; measured for real in T5/T8), $2 covers about 400 ops/day |
| Fallback if sponsorship fails | The tx is sent unsponsored; the UI explains "free gas is used up for today. You can pay about $0.01 in ETH or come back tomorrow" | Never a dead end (playbook §4) |
| In-app browsers | Detect the X, WhatsApp and Telegram webviews (passkeys often fail there) and show "Open in your browser" with a copy-link button | Most traffic will come from X links (playbook §9) |
| Time display | Every time shown in the user's local zone plus "(New York 9:30 AM)" | Lagos players see 3:30 PM / 4:00 PM |
| Look | Dark, high contrast, big ▲▼ buttons ≥ 56 px, one primary action per screen, no purple gradients, no pill buttons, no emoji icons, no company logos (tickers in type only), no em dashes in copy | Oh-Jay's design rules + trademark safety |
| PWA | Web manifest + "Add to home screen" | Daily-habit app; costs 10 minutes |
| Pages | `/` board, `/results`, `/leaderboard` (Open / Holders tabs), `/me`, `/c/[address]` (share page with OG tags), `/badges`, `/how-it-works`, `/privacy`, `/admin` (owner only), custom 404 | The minimum for the loop + judges |

Deploying from a phone: `/admin/deploy` builds the CREATE2 init code from the compiled artifacts committed in the repo and sends **one transaction from Oh-Jay's burner smart wallet** to the standard CREATE2 deployer `0x4e59b448...4956C` (verified present on Base). The owner is passed as a constructor argument, because `msg.sender` is the deployer. No private key ever leaves his wallet, and nobody else holds it. Rehearsed first on Base Sepolia (T4), per playbook §11.6.

Contract verification: Sourcify and Base Blockscout from my box (no API key needed); Basescan via the Etherscan API is skipped unless free and quick.

---

## 7. Leaderboards and indexing ($0)

- **Source of truth:** `NextOpen.calls(i)`, `callsLength()`, `sessions(stockId, day)`.
- `/api/state` reads new call indices in pages of 200 through Multicall3 (`0xcA11bde05977b3631167028862bE2a173976CA11`, verified present on Base) and every session referenced, then computes in memory: per-call result, weekly score per board, daily streak per player, hit rate, and the latest results. Response header `Cache-Control: s-maxage=60, stale-while-revalidate=300`, so Vercel's edge cache absorbs traffic.
- RPC: CDP Node free endpoint (`BASE_RPC_URL`, secret), with `https://mainnet.base.org` as fallback, 8 s timeout and 2 retries.
- No `eth_getLogs` anywhere, because Base runs 200 ms blocks (5 blocks/s), so log ranges get huge and public RPCs reject them. Array reads avoid that entirely.
- `/api/hints` builds settle proofs: it walks `getRoundData` backwards from `latestRoundData` until it finds the round straddling `settleTime` (usually fewer than 10 reads), and the contract re-verifies everything.
- **Streak** = consecutive trading sessions (skipping weekends and holidays) in which the player made at least 1 call.
- **Boards:** Open = all calls; Holders = calls stamped `holder=true`. Weekly reset at the first session of each week.
- **Scale limit and upgrade:** past about 5,000 calls, cache totals in Upstash Redis (free tier via Vercel Marketplace, sorted sets). Not built unless needed.

---

## 8. Streak card and badge

**Streak card (`/api/og?addr=0x...&d=20261207`, 1200×630 PNG, `next/og`):**
- Left: "NextOpen" wordmark, the player's short address (or Basename if it resolves; best effort, skipped if slow), tier chip "Verified holder" or "Open".
- Centre, big: "7-day streak".
- Right: this week's score (+5), hit rate (7/9), rank (#3 Holders), and the last three results ("NVDA ▲ ✓  TSLA ▼ ✗  AAPL ▲ ✓").
- Footer: "Settled onchain by Chainlink on Base · free to play · no trading".
- Share: `https://x.com/intent/post?text=<prefilled>&url=https://nextopen.vercel.app/c/<addr>?d=<date>`. The `/c/` page carries `og:image` + `twitter:card=summary_large_image`. The date in the URL busts X's preview cache (playbook "cache awareness").
- Prefilled text: "Day 7 on NextOpen: called NVDA up before the bell and got it right. Free daily stock calls on @base, settled by Chainlink. Your move:" (the player edits or posts; we never post).

**Badge:** see §5.5. The claim page shows the SVG before claiming, and after the claim shows the Basescan link to the mint tx. Two badges per week: "Top Caller · Week N" and "Top Holder Caller · Week N".

---

## 9. Benchmark against past winners (rule 3)

Six winners in this exact shape (a consumer stock or onchain game loop) from `research.md`, plus the three nearest current entries:

| Project | Event / result | What made it complete | Does NextOpen match? | Fix applied |
|---|---|---|---|---|
| StockRip | Robinhood Chain Founder House, Promising Products 1st ($10k) | Consumer loop around tokenized stocks (rip packs, hold or sell back), live since Jul 2026 | Partly: our loop is simpler and newer, with no asset changing hands | Mainnet from Dec 3 (not a demo pool); daily loop + streak cards to build real repeat usage before judging |
| Firstshare | BNB Hack Tokenized Stocks, 5th + Best Use of Agent Studio | $1 first action, practice then live, explicit off-hours price check, mainnet proof | Yes on tiny first action ($0 here) and off-hours honesty (we show `updatedAt`, void on frozen feeds) | Show "market closed, price held since..." on every card; the void rules are part of the demo |
| Stretch by Spreads | xStocks ethCC, 2nd | "Clean concept, clean execution": one loop | Yes, one loop: call, settle, card | Scope locked to the loop; no extra features before Dec 6 |
| Coingift | Base Onchain Summer, Commerce | Simple, complete gifting loop on Base | Yes | none |
| BasedCoffee | Base Onchain Summer, Payments + community-vote standout | Social loop that spreads itself | Yes through streak cards on X | The share card is in the full loop, not "polish" |
| Pixotchi / BlueSocial | Base Onchain Summer, Gaming | Low-friction onchain play | Yes: passkey + sponsored gas | none |
| Brail Market (current entry) | Live skill-based prediction market on mainnet | Live since mid-Nov | It has a head start | We beat it on a stock-specific holder tier and Chainlink-stock settlement; we can't beat it on age |
| BANKR ALPHA HUNTER (current) | Human vs AI stock predictions, "no trading" | Non-trading predictions | Similar non-trading stance | Ours settles **onchain** against Coinbase's own feeds (theirs is SHA-256 hashes offchain) |
| Maat (current) | Mainnet refusal "No · Market closed" | Made market hours visible | Yes: closed-market display + VOID on holidays | none |

**Where we looked less complete, and what changed:** (1) winners had real users before judging, so we deploy to mainnet Dec 3, not Dec 10, giving 7 real sessions; (2) winners moved real value, and we deliberately don't, so the holder tier ties the game to **real Coinbase stock holdings**, checked onchain at call time (official idea 1.3); (3) the first version stopped at "points", so the streak card and badge were added (27 Nov). Verdict: not less complete than any row above once mainnet and the badge ship.

---

## 10. Sponsor-native justification (rule 4)

| Prize | Enter? | One line |
|---|---|---|
| Base: Meme and Community Economies ($10k pool) | **Yes** | It can only exist on Base, because it settles on Coinbase's Chainlink stock-token feeds and verifies holdings of Coinbase B20 stock tokens, and both live only on Base mainnet; usage is attributed with Base Builder Codes and sponsored by Base's CDP paymaster |
| Build-in-public award ($6k, community vote) | **Yes** | Daily dated posts tagging @buildonbase (§17) |
| Stonks Exchange ($25k), o1 ($10k), Feel.cash ($10k), Clanker ($2k), Sento ($3k), Hydropump (fee share), BaseStonk (listing perks) | **No** | All are token-launch rails; NextOpen launches no token, so it wouldn't be native |
| Bankr ($1k, all tracks) | **No** | Bankr is a trading and launch agent; plugging NextOpen calls into it would be a generic integration and edge toward trading |
| x402 / Builder Codes / mini app | n/a (not prizes) | Builder Codes yes (native attribution); x402 no; mini app no (retired) |

---

## 11. Traction plan (50% of the score, honestly earned)

- Targets by submit-by (Sat 12 Dec, 12:59 AM Lagos): **≥ 75 unique wallets, ≥ 400 onchain calls, ≥ 15 verified-holder wallets, ≥ 2 settled weeks of badges**. Stretch: 200 wallets. These are targets, not claims; the README will show live counts from `/api/state`.
- Channels (all drafts; Oh-Jay posts or sends): his X thread daily; streak cards posted by players; Base Dashboard listing (discovery inside Coinbase Wallet); a short "how to play" reply under @buildonbase Stocks Maxxing posts (his yes each time); Nigerian crypto group chats he already belongs to (he decides).
- Honesty guard (rules §13): no self-farming, no extra wallets by Oh-Jay beyond the one burner, no paid engagement, no bots. The paymaster per-user cap and the "score > 0, ≥ 3 calls" badge rule keep farming pointless.

---

## 12. Compliance and the US rule

- **No trading, for anyone, anywhere.** No buy, sell or swap buttons, no links to exchanges or DEXs, no prices presented as tradeable quotes. The holder tier only **reads** a balance the user already has.
- **Not a betting product:** free to enter (gas sponsored), no stake, no cash or transferable prize; badges are soulbound and have no value; skill-based scoring (+1/-1).
- **US users:** they may view and play the free game; nothing on NextOpen lets anyone trade. Copy on the holder chip: "Coinbase tokenized stocks are not available to US persons. NextOpen does not sell or trade them." README section "No trading, by design".
- No affiliation claims: "Independent app. Not affiliated with or endorsed by Coinbase, Chainlink, or any listed company." No company logos. Not investment advice.

---

## 13. Repo, environments and secrets

- Repo: `ohjay-official/nextopen` (renamed from `stocksmaxxing-2026`), public from 1 Dec, MIT. Layout: `/app` (Next.js), `/contracts` (Foundry), `/docs` (`spec.md` = this file, `brief.md`, `tasks.md`, `demo-script.md`, `submission-draft.md`, `RUNSHEET.md`, `review.md`, `bip-posts.md`).
- Env var **names** (values only in Vercel settings, never in chat, repo or screenshots): `NEXT_PUBLIC_CHAIN_ID`, `NEXT_PUBLIC_NEXTOPEN_ADDRESS`, `NEXT_PUBLIC_BADGE_ADDRESS`, `NEXT_PUBLIC_BUILDER_CODE`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_OWNER_ADDRESS`, `CDP_PAYMASTER_URL` (secret), `BASE_RPC_URL` (secret), `BASE_RPC_FALLBACK_URL`.
- Wallets: **one burner** smart wallet (Oh-Jay's passkey) = contract owner + his own player account. Funded with at most $10 (ETH for any unsponsored admin tx + about $1 of one stock token, e.g. NVDAc, bought by him for the holder test; NextOpen itself never sells it). His personal wallet is never connected. I never see a seed phrase or key.

---

## 14. Risks and mitigations

| Risk | Likelihood | Mitigation / fallback |
|---|---|---|
| CDP paymaster needs a card or the free credits run out | Medium | Global cap $2/day; apply for Base Gasless credits on 28 Nov (Oh-Jay submits); fallback = users pay about $0.01 themselves with a clear message. If the CDP signup itself asks for a card, we skip sponsorship rather than spend |
| Low traction (late solo start, 200+ teams) | High | Mainnet on Dec 3, daily cards, daily BIP, listing on Base Dashboard; judges see honest live counts |
| Feed or Base behaviour changes (pauses, new phase id) | Low | Phase-aware proofs, stale and multiplier void rules, admin emergency void |
| Corporate action during 3 to 11 Dec | Low | Multiplier-changed void + admin void; UI shows "void, corporate action" |
| B20 precompiles break fork tests | Certain | Mock in tests; real mainnet smoke test on Dec 3 with Oh-Jay's ~$1 stock token |
| Passkey fails in the X in-app browser | High | "Open in browser" prompt (§6) |
| Sybil wallets farming the Open board | Medium | +1/-1 scoring (random guessing averages 0), ≥ 3 calls and score > 0 for a badge, per-user paymaster caps, Holders board needs real money |
| Regulators reading it as a prediction market | Low-Medium | No stake, no prize value, no trading, copy in §12, soulbound badge |
| Owner burner lost (phone lost or passkey gone) | Low | Passkey synced to his phone account; `Ownable2Step` lets him move ownership to a second burner if needed |
| Push access to GitHub from the box | Certain blocker today | Oh-Jay approves a `gh` device login once on 28 Nov (§19) |
| X video limit 2:20 for non-Premium | Certain | Script at 2:10 to 2:15 |
| Oh-Jay's time (BuildHybridAI to 30 Nov 11 PM) | Certain | His Nov 28 to 30 asks total about 35 minutes; heavy items start Dec 1 |
| Organizers change rules or weights | Low | `event.md` organizer questions; re-check rules Dec 6 and Dec 11 |
| Vercel Hobby is "non-commercial" | Low | Free, unmonetised hackathon app |

---

## 15. Demo video plan (rules 6 to 8)

- Oh-Jay narrates in his own voice; no AI voice. Phone screen recording, then captions. **Product on screen by 0:05. Total ≤ 2:15.** A 60-second cut is also recorded.
- Shot outline (full `docs/demo-script.md` written Dec 6):
  - 0:00 to 0:10: the board already on screen; "Every weekday, call a stock up or down before the bell. Free. Settled onchain."
  - 0:10 to 0:35: passkey sign-in, ▲ NVDA, one tap, $0 gas.
  - 0:35 to 1:00: 4:00 PM Lagos: reveal, ✓, the Basescan settle tx, Chainlink round.
  - 1:00 to 1:20: holder tier: his ~$1 NVDAc gives "Verified holder"; after he moves it to another of his wallets, the next call shows "Open" (official idea 1.3: lose eligibility after selling).
  - 1:20 to 1:40: streak card posted on X; badge claim.
  - 1:40 to 2:00: live counts (wallets, calls) and void handling ("Thanksgiving: void, market closed").
  - 2:00 to 2:15: "Not trading. Not betting. Built on Base."
- Record days: rough backup Dec 4 (as soon as the loop works); final Wed 9 Dec; edit Thu 10 Dec.

---

## 16. Day-by-day task cards

Format per the workflow skill. "Me" = Grok Bot on the box. Every card: test first, preview URL check, `docs/RUNSHEET.md` updated. Lagos times throughout.

### Pre-window (Oh-Jay busy with BuildHybridAI; his asks total about 35 min)

**Sat 28 Nov**
- **T0 Setup (Oh-Jay, ~25 min, phone):** rename the repo to `nextopen`; approve my `gh` device login (code on screen); import the repo in Vercel (`oh-jay-s-projects`, project `nextopen`); sign up for CDP (email + phone) and create a Paymaster + Node key, pasting both URLs only into Vercel env vars; register the project on Base Dashboard and paste the Builder Code into Vercel env. Done when: I can push to the repo and the env var names show as present (true/false only, never values). The burner is created right after T1 (below).
- **T1 Skeleton (me):** Next.js + wagmi + Base Account connector, placeholder board with the 12 stocks reading live `latestRoundData` and `updatedAt`, `/how-it-works`, `/privacy`, 404, `docs/` moved into the repo. Done when: `nextopen.vercel.app` shows 12 live prices and "updated X ago" on a phone. Commit `T1: skeleton live`. Then Oh-Jay taps "Sign in with Base" there and picks **create a new account with a new passkey** (not any existing Coinbase account), which makes the burner; he sends me only its public address.
- BIP post #1 drafted (§17).

**Sun 29 Nov**
- **T2 Contract core (me):** `NextOpen.sol` time model + `callMany` + storage + events; fork tests for invariants 1, 2 and 5. Done when: `forge test` is green on a Base fork.
- **T3 Settlement + voids (me):** `settle/settleMany` with phase-aware proofs, `voidNoTrading`, stale and multiplier rules, `adminVoid`, holiday guard; replay real rounds from 23 to 27 Nov, including Thanksgiving. Done when: the replay tests pass and the negative tests revert as specified.

**Mon 30 Nov** (no asks to Oh-Jay)
- **T4 Badge + review pass 1 + 2 (me):** `NextOpenBadge.sol` with tests; slither; functional and access-control passes logged in `docs/review.md`.

### Build window

**Tue 1 Dec**
- **T5 Sepolia rehearsal:** mock feed + mock token contracts for Sepolia; `/admin/deploy` page (CREATE2 from the smart wallet). **Oh-Jay: 2 taps** to deploy on Sepolia (sponsored, so no Sepolia ETH needed). Done when: the Sepolia addresses are in env and the admin page reads the owner correctly. Risky = yes (deploy), so he signs.
- **T6 Call flow UI:** stock picker (top 5 + More), ▲▼, lock screen, `useSendCalls` + paymaster proxy + Builder Code. Done when: a Sepolia call from a phone shows on Basescan Sepolia with the `8021` suffix.
- Repo goes public. **Check-in 1 (5 min):** Oh-Jay makes one call on the preview URL.

**Wed 2 Dec**
- **T7 State API + leaderboards + results page:** `/api/state`, `/api/hints`, bundled reveal, Settle button. Done when: on Sepolia, after pushing the mock feed past `settleTime`, a second call reveals the first result.
- Review passes 3 to 4 (math, adversarial) + a fresh-session final review of the contracts. Fix, retest.

**Thu 3 Dec: MAINNET**
- **T8 Mainnet deploy (Oh-Jay: 2 taps before 2:00 PM):** deploy `NextOpen` + `NextOpenBadge` from the burner; I verify on Sourcify/Blockscout; CDP mainnet policy allowlists the 5 functions. Smoke test: Oh-Jay holds ~$1 NVDAc in the burner and makes the first mainnet call (Verified holder). Done when: the call tx is on Basescan, then at 4:00 PM it settles against the real feed, the result shows, and the card renders. **This is the full loop.** Risky = yes.
- **T9 Streak card + share page.** Done when: pasting the `/c/` link into X shows the card preview.
- Rough backup demo recorded by me (no-wallet screens) + Oh-Jay's 30-second phone clip.

**Fri 4 Dec**
- First full public day: soft-launch post (draft). Watch for bugs; fix within the day.
- **T10 Badge claim UI + `/api/badge` + /admin "Publish week"**. Done when: on Sepolia, publish → claim → SVG shows in the wallet.
- **Hard check: full loop on mainnet works (rule 2, due Dec 5).**

**Sat 5 Dec**
- Oh-Jay: 1 tap to publish the **Launch Week badge** root (sessions Dec 3 to 4). Players claim.
- **T11 UI states (playbook §2):** loading, empty, error, partial, success on every screen; in-app browser prompt; local-time display; void and flat display.

**Sun 6 Dec: SCOPE LOCK (rule 11)**
- Anything not working end to end is cut. Re-read the rules. Write `docs/demo-script.md` and `docs/submission-draft.md`. **Check-in 2 (10 min):** Oh-Jay approves the demo script and narration words.
- Review pass 5 (independent) on the deployed contracts.

**Mon 7 Dec**
- Week 2 starts. Cross-device QA (Android Chrome, iPhone Safari, Coinbase Wallet browser, X in-app). Fix only.
- README v1 (readme-playbook): For Judges path, live counts, proof links.

**Tue 8 Dec**
- Holder-tier demo moment rehearsed (move NVDAc to another of his wallets → "Open"). Performance on throttled mobile (playbook §7). Privacy page matches behaviour (§6).

**Wed 9 Dec: VIDEO DAY**
- **Oh-Jay (~60 min):** record the narration + phone screens following the script. I prepare clean no-wallet browser captures on the box. **Check-in 3:** rough cut review.

**Thu 10 Dec**
- Edit final (≤ 2:15, captions on, product by 0:05) + 60-second cut. Run the full build-and-ship-playbook go/no-go (14 lines) and readme-playbook. Draft the X demo post + every submission-form field.

**Fri 11 Dec: SUBMIT DAY**
- 4:00 PM Lagos: Friday settles; 4:30 PM Oh-Jay publishes the Week 2 badge root (1 tap).
- **Check-in 4:** Oh-Jay reviews the post + form. **He posts the X demo video tagging @buildonbase, then submits the official form**, target 9:00 PM Lagos, with a hard target of Sat 12 Dec 12:59 AM Lagos. He saves a screenshot of the confirmation.

**Sat 12 Dec: BUFFER ONLY**
- I verify the post and form logged out, check uptime, check badge claims; fixes only for real breakage. Official deadline Sun 13 Dec 12:59 AM Lagos.

---

## 17. Daily build-in-public posts (DRAFTS ONLY. Oh-Jay posts, I never do)

Tone: Oh-Jay's voice, casual, one screenshot or clip each, tag @buildonbase, #StocksMaxxing. Each is under 280 characters. Swap in real numbers on the day; never post a number that isn't true.

1. **Sat 28 Nov:** "Day 1 of building NextOpen for #StocksMaxxing @buildonbase. Free daily game: call a stock up or down before the opening bell, settled onchain by Chainlink on Base. No trading, no betting. Building it in public every day till Dec 12. [screenshot: 12 live feed prices]"
2. **Sun 29 Nov:** "Day 2. Learnt something wild: Coinbase stock prices on Base only update when they move 0.5%, and they freeze on holidays. So NextOpen settles 30 mins after the bell, and on Thanksgiving it proves nobody traded and voids the round. @buildonbase [screenshot: Thanksgiving 0/12 chart]"
3. **Mon 30 Nov:** "Day 3. The contract can't be cheated on timing: you lock before the bell, and the result is proven against Chainlink's own round history. Anyone can settle it, no admin needed. Tests green on a Base mainnet fork. @buildonbase [screenshot: forge test]"
4. **Tue 1 Dec:** "Day 4. First call made from my phone. Sign in with a passkey, tap up, done, $0 gas. Testnet for now, mainnet Thursday. @buildonbase [clip: 8-sec call]"
5. **Wed 2 Dec:** "Day 5. Leaderboards live. +1 if you're right, -1 if you're wrong, so spamming random calls gets you nowhere. Holders of real Coinbase stock tokens get their own board. @buildonbase [screenshot]"
6. **Thu 3 Dec:** "Day 6. NextOpen is LIVE on Base mainnet. First real call: NVDA up. Results at 4pm Lagos, 10am New York. Free to play: [link] @buildonbase [screenshot: Basescan tx]"
7. **Fri 4 Dec:** "Day 7. First results settled onchain against Chainlink. [N] players, [N] calls on day one. My streak card: [card] Come and beat me @buildonbase"
8. **Sat 5 Dec:** "Day 8. Launch Week badges are claimable. Top 10 callers get a soulbound badge on Base: can't be sold, just flexed. [screenshot: badge SVG] @buildonbase"
9. **Sun 6 Dec:** "Day 9. Scope locked. Cutting [X] so the core loop stays rock solid. Next week is all about players. @buildonbase"
10. **Mon 7 Dec:** "Day 10. Week 2 is open. [N] wallets so far. If you hold even $0.20 of a Coinbase stock token you play on the Verified Holders board. [link] @buildonbase"
11. **Tue 8 Dec:** "Day 11. Moved my NVDAc out of my game wallet, and my next call dropped to the Open board. Holder status is checked at the exact moment you call. @buildonbase [clip]"
12. **Wed 9 Dec:** "Day 12. Recording the demo today. Stats so far: [N] wallets, [N] calls, [N]% hit rate across everyone. @buildonbase"
13. **Thu 10 Dec:** "Day 13. Final polish: works in Coinbase Wallet's browser, Safari and Chrome. If you open it inside X, it tells you to pop out to your browser so passkeys work. @buildonbase"
14. **Fri 11 Dec:** demo post (submission). "NextOpen: free daily stock calls on Base. Call before the bell, settled onchain by Chainlink 30 min after. Holders get their own board, top callers get soulbound badges. [N] wallets, [N] calls on mainnet. [video] [link] @buildonbase #StocksMaxxing"
15. **Sat 12 Dec:** "Submitted. NextOpen keeps running: Monday's bell is the next round. Thanks to everyone who played. @buildonbase"

---

## 18. Submission QA hooks

- `docs/submission-draft.md` created on Dec 6 with every Application/Submission Form field pre-filled from `event.md` §5 (track = Meme and Community Economies; partners = none; stage = Live product; token = No; entry = Build New).
- Before submitting: the build-and-ship-playbook final gate (14 lines, evidence each), readme-playbook, the rule 10 question ("would a judge believe real people could use this tomorrow?"), live counts re-pulled, and every claim labelled working, prototype or planned.

---

## 19. Only Oh-Jay can do these

| When | What | Time |
|---|---|---|
| Sat 28 Nov | Rename the repo to `nextopen` (GitHub settings) | 1 min |
| Sat 28 Nov | Approve my `gh` login on the box (enter the device code on github.com/login/device) so I can push | 2 min |
| Sat 28 Nov | Import the repo into Vercel `oh-jay-s-projects` as project `nextopen` | 3 min |
| Sat 28 Nov (after T1 is live) | Create the burner: tap "Sign in with Base" on nextopen.vercel.app and choose **create a new account / new passkey**, never his existing Coinbase account; send me its **public address** only | 3 min |
| Sat 28 Nov | Sign up for Coinbase Developer Platform (email + phone, no KYC per Coinbase), create Paymaster + Node; paste the URLs into Vercel env only. If it asks for a card, stop and tell me (we skip sponsorship) | 10 min |
| Sat 28 Nov | Register the project on Base Dashboard (dashboard.base.org), paste the Builder Code into Vercel env | 5 min |
| Sat 28 Nov | Say yes or no to me submitting the Base Gasless credits form for him (it's a submission in his name) | 1 min |
| By Wed 2 Dec | Fund the burner with **≤ $10**: about $2 of ETH on Base + about $1 of NVDAc (or any of the 12) bought by him on a venue available to him in Nigeria | 15 min |
| Tue 1 Dec | Sign the Sepolia rehearsal deploy (2 taps) | 2 min |
| Thu 3 Dec, before 2 PM | Sign the mainnet deploy (2 taps) + make the first real call | 5 min |
| Sat 5 Dec, Fri 11 Dec | Publish the weekly badge root (1 tap each) | 1 min each |
| Daily | Post the BIP draft (or skip or edit it) | 2 min |
| Wed 9 Dec | Record the narration + phone screens | 60 min |
| Fri 11 Dec | Post the X demo video tagging @buildonbase, then submit the official form | 15 min |
| Any time | Optional: give yes to the Application Form registration (BSM-2) with NextOpen details, and to the organizer questions in `event.md` §12 | 5 min |

Things he does **not** need to do: read code, pick libraries, run a keeper, hold any key other than his own burner passkey.
