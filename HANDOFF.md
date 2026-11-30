# NextOpen: what only you can do

Everything else is built and tested. These steps need your accounts or your passkey, so only you can do them. Do them in this order. Each one says where to tap and what you should see.

**Golden rules:** never use your personal wallet or your main Coinbase account for NextOpen. Never paste a secret (paymaster URL, RPC URL, any key) in chat or a screenshot. It goes only into Vercel's environment variables.

| # | Step | When | Time |
|---|---|---|---|
| 1 | Rename the repo | Now | 1 min |
| 2 | Let the bot push (GitHub device login) | Now | 2 min |
| 3 | Put the site on Vercel | After 2 | 3 min |
| 4 | Create your burner wallet | After 3 | 3 min |
| 5 | Coinbase Developer Platform (free gas + RPC) | After 4 | 10 min |
| 6 | Testnet ETH for the rehearsal | After 5 | 2 min |
| 7 | Builder Code | Any time | 5 min |
| 8 | Fund the burner (at most $10) | By Wed 2 Dec | 15 min |
| 9 | Mainnet deploy (2 passkey taps) | Thu 3 Dec, before 2 PM Lagos | 5 min |
| 10 | After deploy: gas policy + first call | Thu 3 Dec | 5 min |
| 11 | Weekly: publish badges | Sat 5 Dec, Sat 12 Dec | 1 min |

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

## 5. Coinbase Developer Platform (free gas + RPC)

1. Open https://portal.cdp.coinbase.com and sign up with email (no KYC). **If it asks for a card, stop and tell the bot.** We skip free gas rather than spend.
2. Create a project called `NextOpen`.
3. Open https://portal.cdp.coinbase.com/products/paymaster, pick **Base Mainnet**, copy the **Paymaster & Bundler endpoint**.
4. In Vercel: **nextopen → Settings → Environment Variables**, add `CDP_PAYMASTER_URL` = that URL, tick **Sensitive**, save.
5. In the CDP portal, open **Node** (left menu), pick **Base Mainnet**, copy the RPC URL. In Vercel add `BASE_RPC_URL` = that URL, **Sensitive**.
6. In Vercel open **Deployments**, tap the three dots on the latest one, **Redeploy**.
7. Leave the paymaster **policy** for step 10. It needs the contract address.

## 6. Testnet ETH for the rehearsal

The bot made a throwaway Base Sepolia test wallet on its own computer (the key never leaves it and is never used on mainnet). It needs free test ETH. The free faucets that don't need a login were down or needed a captcha, so:

1. Open https://portal.cdp.coinbase.com/products/faucet (you're signed in from step 5).
2. Network **Base Sepolia**, token **ETH**, address: `0x3068097690247A555d7DB8ad7e2529F767c9E016`
3. Tap **Claim**. Tell the bot "testnet funded".
4. The bot deploys to Base Sepolia, starts the price mirror and sends you the testnet link to try with your passkey. Test ETH has no value.

## 7. Builder Code

1. Open https://dashboard.base.org and sign in.
2. Register an app: name `NextOpen`, URL `https://nextopen.vercel.app`, category Games or Social.
3. Copy the **Builder Code** (starts with `bc_`).
4. In Vercel add `NEXT_PUBLIC_BUILDER_CODE` = the code (not secret), then **Redeploy**.
5. From then on every NextOpen transaction carries the code, so Base counts our usage.

## 8. Fund the burner (at most $10)

Send to the burner address from step 4, on the **Base** network:

- About **$2 of ETH**. The mainnet deploy measured about 0.0001 ETH on a Base mainnet fork, so this leaves plenty for owner actions if free gas runs out.
- About **$1 of one Coinbase stock token** (NVDAc is the easiest), bought by you on a venue available to you in Nigeria. This is only for the Verified holders demo. NextOpen never buys, sells or touches it.

Never send from or connect your personal wallet to NextOpen. Send to the burner's address only.

## 9. Mainnet deploy (2 passkey taps)

1. Tell the bot you're starting, so it watches.
2. On your phone open https://nextopen.vercel.app/admin/deploy and sign in with the **burner**.
3. Check **Owner (you)** is the burner's address.
4. Tap **1 of 2 · Deploy the game contract**, confirm with your passkey. Wait for it to finish.
5. Tap **2 of 2 · Deploy the badge contract**, confirm.
6. A box shows three lines (`NEXT_PUBLIC_NEXTOPEN_ADDRESS=…`, `NEXT_PUBLIC_BADGE_ADDRESS=…`, `NEXT_PUBLIC_OWNER_ADDRESS=…`). Tap **Copy**.
7. Add each line in Vercel → Environment Variables (they're public addresses, not secrets), then **Redeploy**.
8. Send the bot the two contract addresses. It verifies the source on Sourcify and Blockscout and checks every setting onchain.

## 10. After deploy: gas policy + first call

1. In https://portal.cdp.coinbase.com/products/paymaster open **Policy** (Base Mainnet) and turn on **Allowlist**:
   - NextOpen address: `callMany(uint8[],bool[],uint8)`, `settleMany(uint8[],uint32[],uint80[])`, `settle(uint8,uint32,uint80)`, `proveOpen(uint32,uint8,uint80)`, `voidNoTrading(uint32,uint80[])`
   - NextOpenBadge address: `claim(uint256,bytes32[])`
2. Limits: per user **10 operations a day** and **$0.05 a day**; global **$2 a day**.
3. Open https://nextopen.vercel.app, tap ▲ on NVDA, tap **Lock 1 call · $0 gas**, confirm with your passkey. That's the first real call on mainnet.

## 11. Weekly: publish badges

After Friday's results settle (from 4:00 PM Lagos), open https://nextopen.vercel.app/admin, sign in with the burner, tap **Publish roots**. Winners can then claim on /badges. The page refuses if the week isn't final yet.

---

## What the bot will not do without your yes

Post on X, submit any form, contact anyone, sign anything with your wallet, or spend money. The 15 build-in-public posts are drafts in `docs/bip-posts.md` for you to post, edit or skip.
