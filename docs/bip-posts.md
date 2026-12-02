# Build-in-public posts (drafts only)

Oh-Jay posts these himself from his own X account, or edits or skips them. Nothing here is ever posted by the bot.
Each draft is copied from spec §17. Fill every `[N]` from the live `/api/state` numbers on the day, and attach the named screenshot or clip.

Status notes from the build on Mon 30 Nov 2026:

- Posts 1 and 2 were dated Sat 28 and Sun 29 Nov. If they didn't go out, post 3 can open with "Day 3" as written, or merge 1 to 3 into one post today.
- Post 3's screenshot: `forge test` output from `contracts/` (60 tests passing, including the Base mainnet fork replay of Thanksgiving week).
- Post 4 needs the Base Sepolia deploy, which is waiting on testnet ETH (see HANDOFF.md step 6). The local rehearsal already passes, so the clip can be recorded as soon as the testnet deploy lands.

## 1. Sat 28 Nov

Characters: 268

```text
"Day 1 of building NextOpen for #StocksMaxxing @buildonbase. Free daily game: call a stock up or down before the opening bell, settled onchain by Chainlink on Base. No trading, no betting. Building it in public every day till Dec 12. [screenshot: 12 live feed prices]"
```

## 2. Sun 29 Nov

Characters: 283

```text
"Day 2. Learnt something wild: Coinbase stock prices on Base only update when they move 0.5%, and they freeze on holidays. So NextOpen settles 30 mins after the bell, and on Thanksgiving it proves nobody traded and voids the round. @buildonbase [screenshot: Thanksgiving 0/12 chart]"
```

## 3. Mon 30 Nov

Characters: 252

```text
"Day 3. The contract can't be cheated on timing: you lock before the bell, and the result is proven against Chainlink's own round history. Anyone can settle it, no admin needed. Tests green on a Base mainnet fork. @buildonbase [screenshot: forge test]"
```

## 4. Tue 1 Dec

Characters: 152

```text
"Day 4. First call made from my phone. Sign in with a passkey, tap up, done, a fraction of a cent of gas. Testnet for now, mainnet Thursday. @buildonbase [clip: 8-sec call]"
```

## 5. Wed 2 Dec

Characters: 195

```text
"Day 5. Leaderboards live. +1 if you're right, -1 if you're wrong, so spamming random calls gets you nowhere. Holders of real Coinbase stock tokens get their own board. @buildonbase [screenshot]"
```

## 6. Thu 3 Dec

Characters: 165

```text
"Day 6. NextOpen is LIVE on Base mainnet. First real call: NVDA up. Results at 4pm Lagos, 10am New York. Free to play: [link] @buildonbase [screenshot: Basescan tx]"
```

## 7. Fri 4 Dec

Characters: 145

```text
"Day 7. First results settled onchain against Chainlink. [N] players, [N] calls on day one. My streak card: [card] Come and beat me @buildonbase"
```

## 8. Sat 5 Dec

Characters: 153

```text
"Day 8. Launch Week badges are claimable. Top 10 callers get a soulbound badge on Base: can't be sold, just flexed. [screenshot: badge SVG] @buildonbase"
```

## 9. Sun 6 Dec

Characters: 114

```text
"Day 9. Scope locked. Cutting [X] so the core loop stays rock solid. Next week is all about players. @buildonbase"
```

## 10. Mon 7 Dec

Characters: 154

```text
"Day 10. Week 2 is open. [N] wallets so far. If you hold even $0.20 of a Coinbase stock token you play on the Verified Holders board. [link] @buildonbase"
```

## 11. Tue 8 Dec

Characters: 166

```text
"Day 11. Moved my NVDAc out of my game wallet, and my next call dropped to the Open board. Holder status is checked at the exact moment you call. @buildonbase [clip]"
```

## 12. Wed 9 Dec

Characters: 117

```text
"Day 12. Recording the demo today. Stats so far: [N] wallets, [N] calls, [N]% hit rate across everyone. @buildonbase"
```

## 13. Thu 10 Dec

Characters: 174

```text
"Day 13. Final polish: works in Coinbase Wallet's browser, Safari and Chrome. If you open it inside X, it tells you to pop out to your browser so passkeys work. @buildonbase"
```

## 14. Fri 11 Dec

Characters: 273

```text
demo post (submission). "NextOpen: free daily stock calls on Base. Call before the bell, settled onchain by Chainlink 30 min after. Holders get their own board, top callers get soulbound badges. [N] wallets, [N] calls on mainnet. [video] [link] @buildonbase #StocksMaxxing"
```

## 15. Sat 12 Dec

Characters: 113

```text
"Submitted. NextOpen keeps running: Monday's bell is the next round. Thanks to everyone who played. @buildonbase"
```
