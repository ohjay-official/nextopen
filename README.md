# NextOpen

<p align="center"><img src="docs/images/board.png" alt="NextOpen board on a phone: countdown to the next opening bell, a timeline with lock and result ticks, and live NVDA, TSLA, AAPL, GOOGL and AMZN prices with up and down buttons" width="260"></p>

**Call the opening bell. Free daily stock calls on Base, settled onchain by Coinbase's Chainlink feeds.**

Tap up or down on NVDA (or 11 other US stocks) before 9:30 AM New York. Thirty minutes after the bell, the contract reads Coinbase's own Chainlink price feed on Base and scores you +1 or -1. No stake, no trading, no seed phrase: a passkey and one tap. You pay only Base network gas, a fraction of a cent per call.

**For judges:** open the live site, tap ▲ on NVDA, tap **Lock 1 call**, sign in with a passkey (you need a few cents of ETH on Base for network gas). After 4:00 PM Lagos (10:00 AM New York) your result is on /results and on the leaderboard. `TBD-post-build: live mainnet link and contract addresses after Thu 3 Dec.`

| Link | What it takes |
|---|---|
| [Play It](#play-it) | A phone browser and a few cents of ETH on Base for gas. No app, no seed phrase |
| [Check It Yourself](#check-it-yourself) | Foundry + Node 20. No keys, no wallet, no faucet |
| [How Base Is Used](#how-base-is-used) | Reading |
| [Built During Stocks Maxxing](#built-during-stocks-maxxing) | Reading |

## Play It

You use the real game on Base mainnet. You don't need an app, a seed phrase or a signup. The game is free to enter (no stake, no fee to NextOpen); the only cost is Base network gas, a fraction of a cent per call, paid from your own wallet.

1. Open `TBD-post-build: https://nextopen.vercel.app` on your phone (Safari or Chrome). You see **Next bell**, a countdown and five stocks with live prices.
2. Tap the up arrow next to **NVDA**. The bottom button changes to **Lock 1 call**.
3. Tap it, then **Sign in with Base** and create a passkey. One confirmation. Send a few cents of ETH on Base to your new address first if the wallet says it has no gas.
4. You see **Locked**: your call, its price and the result time in your local time.
5. After the result time, open **Results**. Right is +1, wrong -1, unchanged 0.

What you just did: one onchain transaction that also settled any earlier sessions that were due, paid for with your own Base gas (a fraction of a cent), carrying NextOpen's Base Builder Code.

## No Trading, by Design

NextOpen never buys, sells, swaps or holds a token, takes no deposits and pays no prizes with money value. The Verified holders board only **reads** a balance you already have. Coinbase tokenized stocks are not available to US persons; NextOpen doesn't sell or trade them. Independent app, not affiliated with or endorsed by Coinbase, Chainlink or any listed company. Not investment advice.

## Proof It's Real

- **The settlement rule was tested against real feed history.** A Foundry test replays Thanksgiving week 2026 on a Base mainnet fork with the real Coinbase Chainlink feeds: Tuesday and Wednesday settle, Thanksgiving is proven closed and voided, Friday settles. [`contracts/test/ForkReplay.t.sol`](contracts/test/ForkReplay.t.sol)
- **The whole loop runs end to end.** One script forks Base Sepolia locally, deploys everything, builds the real app, has three players call, settles through the app's own proofs, voids a closed day, then publishes and claims a badge: 35 of 35 checks. [`app/scripts/e2e-local.mjs`](app/scripts/e2e-local.mjs)
- **The phone deploy lands where the tested script does.** A unit test checks the browser's CREATE2 addresses equal the Foundry deploy script's. [`app/src/lib/deployPlan.test.ts`](app/src/lib/deployPlan.test.ts)
- `TBD-post-build: mainnet contract addresses, first call and first settle transactions, live wallet and call counts from /api/state.`

## What's New Here

**A stock-market game whose referee is onchain: the contract checks every result against Chainlink's round history itself, so nobody, including the owner, can pick the price.**

- **Anyone can settle.** Settling needs a round id, and the contract proves it is the last feed update at or before the result time (phase-aware). The app bundles due settles into the next player's tap, so there is no keeper key to leak.
- **Closed markets void themselves.** Coinbase's stock feeds only print on 0.5% moves and freeze on holidays. The contract proves "no feed printed after the bell" and voids the day; stale feeds and stock splits (the token's multiplier changes) void too.
- **Holders get their own board.** If your wallet holds at least $0.20 of any Coinbase stock token when you call, valued at the live feed price, that call also counts on Verified holders. Sell it and your next call drops to Open.
- **Skill, not luck.** +1 right, -1 wrong: random spamming averages zero. Weekly top 10 (3+ settled calls, score above 0) claim a soulbound badge with onchain SVG art.

## How It Compares

"Not stated" means the project's own page doesn't say. Sources are the projects' public pages as described in [`docs/spec.md`](docs/spec.md) §9, read 26 to 27 Nov 2026.

| Project | Settles against | Who settles | Money in | Holder tier |
|---|---|---|---|---|
| **NextOpen** | Coinbase Chainlink stock feeds on Base, round-proved in the contract ([code](contracts/src/NextOpen.sol)) | Anyone, permissionless | None | Yes, onchain balance at call time |
| Brail Market (skill-based prediction market) | Not stated | Not stated | Not stated | Not stated |
| BANKR ALPHA HUNTER (human vs AI stock predictions) | SHA-256 hashes, offchain | Not stated | Not stated | Not stated |
| StockRip (rip packs of tokenized stocks) | n/a | n/a | Yes, packs hold real stock tokens | n/a |

`TBD-post-build: link each project row to its own page and re-read it the day the README is published.`

- **No trusted price:** the result is whatever the feed's round history says, checked onchain.
- **Free and moneyless:** no stake and no transferable prize, so there is nothing to farm or lose.

Where others are stronger: Brail Market and StockRip have been live longer; StockRip gives players real assets.

## What Works Today

| Piece | State |
|---|---|
| `NextOpen.sol`: calls, permissionless settle, open proof, closed-day void, stale and split voids, holder tier, owner limits | Done, 57 unit/fuzz/invariant tests + 3 mainnet fork tests |
| `NextOpenBadge.sol`: soulbound ERC-1155, Merkle claim, onchain SVG | Done, tested |
| App: board, results, Open and Holders leaderboards, my streak, share page with streak card, badges, how it works, privacy, owner tools, phone deploy | Done, builds; runs against live mainnet prices before deploy |
| Passkey sign-in (Base Account), batched one-tap calls, Builder Code suffix | Done in code; needs the Builder Code (see [`HANDOFF.md`](HANDOFF.md)) |
| Base Sepolia testnet deploy | Done 2 Dec: `NextOpen` `0xdf2b7a267bBfC0E4749202502BF7F372aeD7BB8f`, `NextOpenBadge` `0x07721Eb16a53f3244D2c3F082B471E7b9f147b07` (mock feeds and tokens, addresses in [`contracts/deployments/base-sepolia.json`](contracts/deployments/base-sepolia.json)). Served by Vercel Preview builds only; production stays on Base mainnet |
| Base mainnet deploy | Planned Thu 3 Dec 2026 |

## Check It Yourself

None of these needs a wallet, a key, an account or a faucet.

<details><summary><strong>1. Everything, one command (Foundry, Node 20+, pnpm; uses public Base RPCs)</strong></summary>

```bash
./scripts/verify.sh          # contracts + mainnet fork replay + app types, unit tests, build
./scripts/verify.sh --e2e    # also the full end-to-end run on a local Base Sepolia fork
```

Prints `PASS` or `FAIL` at the end.
</details>

<details><summary><strong>2. Contract tests only (Foundry)</strong></summary>

```bash
cd contracts
forge test                                   # 60 tests
forge test --match-contract ForkReplay -vv   # Thanksgiving week on a Base mainnet fork
```

Set `BASE_RPC_URL_FOR_TESTS` to use another Base mainnet RPC with archive state for the last week.
</details>

<details><summary><strong>3. The end-to-end rehearsal (Foundry + Node; about 30 seconds on the build box after install)</strong></summary>

```bash
cd app && pnpm install && pnpm e2e:local
```

It starts anvil on a fork of Base Sepolia, deploys with `contracts/script/DeploySepolia.s.sol`, builds and starts the app against it, then: three players call (one a verified holder), the keeper pushes post-bell prices, the app's `/api/hints` proofs settle UP, DOWN and FLAT, Tuesday is proven closed and voided, Friday passes, `/api/badge` computes the winner, the owner publishes and the winner claims a badge that can't be transferred.
</details>

## Screenshots

Real screens of the app running before the contracts are deployed (live Base mainnet prices, empty boards).

<p>
<img src="docs/images/board.png" alt="Board with countdown and live prices" width="160">
<img src="docs/images/leaderboard.png" alt="Leaderboard with Open and Verified holders tabs, empty" width="160">
<img src="docs/images/how-it-works.png" alt="How it works page" width="160">
</p>
<img src="docs/images/streak-card-empty.png" alt="Share card for a wallet with no calls yet: 0 day streak" width="480">

## How It Works

1. **Call:** `callMany(stockIds, ups, holderStockId)` stores each call with the feed's current round and price, for the next session whose bell hasn't rung (weekends and NYSE holidays skipped).
2. **Lock:** at the bell (14:30 UTC in winter; the owner schedules the daylight-saving switch with 2 days' notice).
3. **Settle:** from 30 minutes after the bell, anyone calls `settle(stockId, day, roundId)` or `settleMany`. The contract checks the round is the last one at or before the result time.
4. **Void:** `voidNoTrading(day, rounds)` proves no enabled feed printed after the bell. Stale (over 25 h) and split (multiplier changed) sessions void on settle. The owner can void a pending session until 48 h after its result time, and nothing else.
5. **Score:** +1 right, -1 wrong, 0 flat or void. Boards, streaks and badge winners are computed from onchain data by `/api/state` and `/api/badge`; anyone can recompute them.

## How Base Is Used

- **Coinbase's Chainlink stock feeds on Base** (`latestRoundData`, `getRoundData`, phase-aware round ids): price at call and at result. 12 feeds listed in [`contracts/script/NextOpenConfig.sol`](contracts/script/NextOpenConfig.sol), checked by `test_fork_liveFeedsMatchConfig`.
- **Coinbase B20 stock tokens** (`balanceOf`, `multiplier`): the holder tier and the split void.
- **Base Account** (`@base-org/account`, "Sign in with Base" passkey smart wallet) through wagmi's `baseAccount` connector.
- **EIP-5792 `wallet_sendCalls`** with the `dataSuffix` capability: settle and call batch into one confirmation, carrying the Builder Code.
- **Base Builder Codes (ERC-8021)** via `ox/erc8021` `Attribution.toDataSuffix` on every write ([`attribution.ts`](app/src/lib/attribution.ts)).
- **CREATE2 deployer** `0x4e59b44847b379578588920cA78FbF26c0B4956C` so the owner deploys from a passkey wallet on a phone ([`/admin/deploy`](app/src/app/admin/deploy/page.tsx)).

## Privacy

Public onchain by design: your address, each call and its result. Nothing else is stored: no accounts, emails, analytics or database. Vercel sees request IPs. Full page: [`/privacy`](app/src/app/privacy/page.tsx).

## Security

The contracts hold nothing of value. Review, Slither triage and the test that backs each defence: [`docs/review.md`](docs/review.md). The review was done by the same bot that wrote the code, so it isn't independent.

**What it doesn't promise:** the owner keeps four public powers (emergency void of a pending session within 48 h, holidays and the open time with 2 days' notice, enabling stocks). Results are only as right as Coinbase's feeds. Leaderboards are computed off chain from onchain data.

## Run Your Own

```bash
cd contracts && forge build && cd ../app && pnpm install && pnpm sync-contracts
cp ../.env.example .env.local   # fill in what you need; everything is optional for a read-only board
pnpm dev
```

Without contract addresses the board shows live mainnet prices and the game is closed. Players always pay their own gas (there is no paymaster). Without `NEXT_PUBLIC_BUILDER_CODE` no attribution suffix is added.

| Path | What it holds |
|---|---|
| `contracts/` | Foundry: `src/` contracts, `test/` (unit, fuzz, invariant, fork replay), `script/` deploys |
| `app/` | Next.js app, API routes, `scripts/` (ABI sync, end-to-end run, testnet price mirror) |
| `docs/` | [`spec.md`](docs/spec.md), [`review.md`](docs/review.md), [`bip-posts.md`](docs/bip-posts.md), images |
| `HANDOFF.md` | The steps only the owner can do |

## Built During Stocks Maxxing

**A new project; every line was written during the Base Stocks Maxxing quest window.**

- First commit `a75ad01`, 2026-11-30 07:30 (UTC+1, Lagos), with no earlier code, template or boilerplate. Check: `git log --reverse --format='%h %ad %s' --date=iso | head -3`
- **AI code:** the contracts, tests, app and docs were written by an AI coding agent (Grok Bot), directed by Oh-Jay, who owns the product decisions, every wallet step and every mainnet action.
- **Track:** Meme and Community Economies. Partner prizes: none (NextOpen launches no token and does no trading).
- `TBD-post-build: what was built each day, from the commit history.`

| Group | Pinned versions |
|---|---|
| Contracts | Solidity 0.8.28, Foundry 1.10.1, OpenZeppelin Contracts 5.4.0 |
| App runtime | Next.js 16.4.6, React 19.3.1, wagmi 3.7.11, viem 2.58.8, @base-org/account 2.6.0, ox 1.9.1, @tanstack/react-query 5.108.4, @openzeppelin/merkle-tree 1.0.8 |
| Development | TypeScript 5.9.3, Tailwind CSS 4.3.5, Vitest 5.1.2 |
| Services | Base mainnet, Coinbase Chainlink feeds, Vercel Hobby |

## License

[MIT](LICENSE)
