# Security and design review

Review of `contracts/src/NextOpen.sol` and `contracts/src/NextOpenBadge.sol` and the app's server routes, Mon 30 Nov 2026. Reviewer: the build bot, which also wrote the code, so this review is not independent. An outside reviewer should still read the contracts before real players arrive.

## What the contracts hold

Nothing of value. NextOpen holds no ETH and no tokens and has no payable function. The badge is soulbound and has no price. The worst case for a bug is a wrong score or a wrong badge, not lost money.

## Automated checks

| Check | Result | How to rerun |
|---|---|---|
| Unit, fuzz (512 runs) and invariant (128 runs × depth 64) tests | 57 passing | `cd contracts && forge test --no-match-contract ForkReplay` |
| Base mainnet fork replay of Thanksgiving week 2026 with the real Coinbase Chainlink feeds | 3 passing | `cd contracts && forge test --match-contract ForkReplay` |
| Slither 0.11.6, informational excluded | 24 results, 0 high, 0 medium that apply (triage below) | `slither contracts --filter-paths "lib/|test/|script/|mocks/" --exclude-informational` |
| Local end to end on an anvil fork of Base Sepolia (real app build, real ABI calls) | 35 of 35 checks | `cd app && pnpm e2e:local` |

### Slither triage

| Detector | Where | Verdict |
|---|---|---|
| weak-prng | `isTradingDay` uses `% 7` | False positive: it is the weekday, not randomness |
| uninitialized-local | `voidNoTrading` counters `j`, `enabledCount` | False positive: Solidity zero-initialises them on purpose |
| unused-return | `latestRoundData` / `getRoundData` unused fields | Accepted: only `answer` and `updatedAt` matter; `roundId` is checked where it matters |
| calls-loop | feed reads in `callMany`, `settleMany`, `voidNoTrading` | Accepted: loops are bounded (≤ 32 stocks), feeds are Chainlink proxies set by the owner, and `settleMany` wraps each settle in `try` so one bad proof can't block a player's call |
| reentrancy-events | `settleMany` emits `SettleSkipped` after `this.settle` | Benign: the external call is to itself |
| timestamp | every time comparison | By design: sessions are defined by `block.timestamp`. A sequencer can shift a timestamp by seconds; calls lock at the bell and results read 30 minutes later, so seconds don't change outcomes |

## Design risks considered

| Risk | Defence | Test |
|---|---|---|
| Calling after the bell with knowledge of the open | Calls are always for the next session whose bell hasn't rung (`targetDay`); price is the feed price at the call | `test_targetDay_atOrAfterBellIsNextTradingDay`, `testFuzz_callNeverStoredAtOrAfterBell`, invariant `callsUniqueAndBeforeBell` |
| Settling with a cherry-picked round | `_verifyRoundAt` requires the round to be the last one at or before `settleTime`, including the phase-change edge | `test_settle_rejectsOlderLaterAndMissingRounds`, `test_phaseChange_*` |
| Settling with a pre-bell round on a day the market never opened | A pre-bell settle round needs `openProven[day]`; otherwise only `voidNoTrading` can finish the day | `test_quietFeed_needsOpenProofThenSettles`, `test_fork_replayThanksgivingWeek` |
| Stale feed or stock split between call and result | STALE void (> 25 h old) and MULTIPLIER void (token multiplier changed) | `test_staleFeed_voids`, `test_multiplierChange_voids` |
| Owner changes results | No function writes a settled session. `adminVoid` only touches PENDING sessions, only until 48 h after the result time, reason always ADMIN | `test_adminVoid_windowAndSettledSessions`, invariant `terminalStatusesNeverChange` |
| Owner "discovers" a holiday to kill a live session | `setHoliday` needs 2 days' notice and refuses days with calls | `test_setHoliday_rules` |
| Owner swaps a feed under pending calls | `setStock` refuses feed or token changes while that stock has pending sessions | `test_setStock_feedLockedWhilePending` |
| Bundled reveal makes a player's call revert | `voidNoTrading` is idempotent and `settleMany` skips failures | `test_settleMany_skipsAndNeverReverts`, `test_bundledRevealThenCall`, e2e |
| Badge transfer or sale | `_update` reverts for any transfer; `setApprovalForAll` reverts | `test_revert_transfersAndApprovals`, e2e |
| Badge claim by someone else | Leaf is `(msg.sender, id)`; the claimer is always the winner | `test_revert_badProofOrWrongAccount`, `testFuzz_onlyTreeMembersClaim` |
| Wrong Merkle root published | Roots are computed only from onchain data by `/api/badge`, which also recomputes and flags a mismatch ("Claims paused") | e2e `rootMatches` |
| Paymaster abuse through `/api/paymaster` | Proxy forwards only `pm_getPaymasterStubData` and `pm_getPaymasterData`; the CDP policy allowlists only the game's functions with per-user and global caps (set in the CDP portal, see HANDOFF.md) | manual |
| Leaked secrets | `CDP_PAYMASTER_URL` and `BASE_RPC_URL` are server-only; nothing secret ships to the browser; repo scanned for the testnet key before each commit | manual |

## Accepted limits

- **Trusted owner powers that remain:** emergency void of pending sessions (48 h window), holidays with 2 days' notice, the daylight-saving open time with notice, enabling stocks. All are public onchain and shown on /how-it-works.
- **Leaderboards are computed off chain** by `/api/state` from onchain data. Anyone can recompute them; the badge root is the only thing written back, by the owner.
- **Read cost grows with calls.** `/api/state` reads every call in pages of 200. Fine for thousands of calls; past about 5,000, add a cache (spec §7).
- **Holder tier is a snapshot** at call time. Moving tokens after calling doesn't change past calls, by design (spec idea 1.3).
