# NextOpen: what only you can do

Everything else is built and tested. These steps need your accounts or your passkey, so only you can do them. Do them in this order. Each one says where to tap and what you should see.

**Golden rules:** never use your personal wallet or your main Coinbase account for NextOpen. Never paste a secret (a private RPC URL, any key) in chat or a screenshot. It goes only into Vercel's environment variables.

| # | Step | When | Time |
|---|---|---|---|
| 1 | Rename the repo | Now | 1 min |
| 2 | Let the bot push (GitHub device login) | Now | 2 min |
| 3 | Put the site on Vercel | After 2 | 3 min |
| 4 | Create your burner wallet | After 3 | 3 min |
| 5 | Builder Code | Any time | 5 min |
| 6 | Fund the burner (at most $10) | By Wed 2 Dec | 15 min |
| 7 | Mainnet deploy (2 passkey taps) | Thu 3 Dec, before 2 PM Lagos | 5 min |
| 8 | After deploy: first call | Thu 3 Dec | 2 min |
| 9 | Weekly: publish badges | Sat 5 Dec, Sat 12 Dec | 1 min |

There is no Coinbase Developer Platform account, paymaster or gas credit in this build (decided 2 Dec). Players pay their own Base gas, a fraction of a cent per call. The testnet rehearsal is handled by the bot with a throwaway key and a no-login faucet, so it needs nothing from you.

---

## 1. Rename the repo

1. Open https://github.com/ohjay-official/stocksmaxxing-2026/settings
2. Under **Repository name**, type `nextopen` and tap **Rename**.
3. You should land on `github.com/ohjay-official/nextopen`. GitHub redirects the old link.
4. Keep it private until Tue 1 Dec. Then, on the same settings page, scroll to **Danger Zone**, tap **Change visibility**, choose **Public** (the code has no secrets; the bot checked).

## 2. Let the bot push (GitHub device login)

1. Tell the bot: "ready for GitHub login".
2. The bot replies with an 8-character code like `ABCD-1234`.
3. Open https://github.com/login/device, sign in, type the code, tap **Continue**, then **Authorize**.
4. The bot pushes the `main` branch to `ohjay-official/nextopen`. It will never force-push: if GitHub already has different commits there, it stops and asks you.

## 3. Put the site on Vercel

1. Open https://vercel.com/new (team **oh-jay-s-projects**).
2. Under **Import Git Repository**, pick **ohjay-official/nextopen**, tap **Import**.
3. **Project Name:** `nextopen`. **Root Directory:** tap **Edit**, choose `app`. Framework shows **Next.js**.
4. Open **Environment Variables** and add these two (not secret):
   - `NEXT_PUBLIC_CHAIN_ID` = `8453`
   - `NEXT_PUBLIC_SITE_URL` = `https://nextopen.vercel.app`
5. Tap **Deploy**. After about 2 minutes, https://nextopen.vercel.app shows the board with live NVDA, TSLA, AAPL, GOOGL and AMZN prices and a grey **Game opens on Base mainnet soon** button. That's right: the contracts aren't deployed yet.
6. If `nextopen` is taken, use `nextopen-game` and tell the bot the URL.

## 4. Create your burner wallet

1. On your phone, open https://nextopen.vercel.app/me in **Safari or Chrome** (not inside X, WhatsApp or Telegram: passkeys often fail there).
2. Tap **Sign in with Base**. A Coinbase window opens.
3. Choose **Create account** (a new passkey). **Do not** sign in with your existing Coinbase account.
4. Back on NextOpen, tap the short address at the top right, then **Copy address**.
5. Send that address to the bot. It's public, safe to share. This burner will own the contracts and is also your player account.

## 5. Builder Code

1. Open https://dashboard.base.org and sign in.
2. Register an app: name `NextOpen`, URL `https://nextopen.vercel.app`, category Games or Social.
3. Copy the **Builder Code** (starts with `bc_`).
4. In Vercel add `NEXT_PUBLIC_BUILDER_CODE` = the code (not secret), then **Redeploy**.
5. From then on every NextOpen transaction carries the code, so Base counts our usage.

## 6. Fund the burner (at most $10)

Send to the burner address from step 4, on the **Base** network:

- About **$2 of ETH**. The mainnet deploy measured about 0.0001 ETH on a Base mainnet fork, so this covers the deploy, owner actions and your own calls (about half a cent each) with room to spare.
- About **$1 of one Coinbase stock token** (NVDAc is the easiest), bought by you on a venue available to you in Nigeria. This is only for the Verified holders demo. NextOpen never buys, sells or touches it.

Never send from or connect your personal wallet to NextOpen. Send to the burner's address only.

## 7. Mainnet deploy (2 passkey taps)

1. Tell the bot you're starting, so it watches.
2. On your phone open https://nextopen.vercel.app/admin/deploy and sign in with the **burner**.
3. Check **Owner (you)** is the burner's address.
4. Tap **1 of 2 · Deploy the game contract**, confirm with your passkey. Wait for it to finish.
5. Tap **2 of 2 · Deploy the badge contract**, confirm.
6. A box shows three lines (`NEXT_PUBLIC_NEXTOPEN_ADDRESS=…`, `NEXT_PUBLIC_BADGE_ADDRESS=…`, `NEXT_PUBLIC_OWNER_ADDRESS=…`). Tap **Copy**.
7. Add each line in Vercel → Environment Variables (they're public addresses, not secrets), then **Redeploy**.
8. Send the bot the two contract addresses. It verifies the source on Sourcify and Blockscout and checks every setting onchain.

## 8. After deploy: first call

1. Open https://nextopen.vercel.app, tap ▲ on NVDA, tap **Lock 1 call**, confirm with your passkey. That's the first real call on mainnet.

## 9. Weekly: publish badges

After Friday's results settle (from 4:00 PM Lagos), open https://nextopen.vercel.app/admin, sign in with the burner, tap **Publish roots**. Winners can then claim on /badges. The page refuses if the week isn't final yet.

---

## What the bot will not do without your yes

Post on X, submit any form, contact anyone, sign anything with your wallet, or spend money. The 15 build-in-public posts are drafts in `docs/bip-posts.md` for you to post, edit or skip.
