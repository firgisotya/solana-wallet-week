# Wallet Week

A read-only Solana wallet digest. Paste a public address to see its current indexed value, largest holdings, and largest indexed swaps during the last seven days. No wallet connection is required.

[Open the live Netlify app](https://solana-wallet-week.netlify.app/)

## Run locally

Use Node.js 22 or newer. Copy .env.example to .env and set COINGECKO_API_KEY to a CoinGecko Analyst key. Run the commands from this directory.

    node --test
    node --env-file=.env server.mjs

Open http://127.0.0.1:4182. Netlify can deploy the frontend and function using netlify.toml. Set COINGECKO_API_KEY in the Functions environment. SOLANA_RPC_URL is optional.

## How CoinGecko API is used

CoinGecko provides balances, present USD values, and indexed Solana wallet trades. Wallet Week groups routed swap legs by signature and displays the largest observed leg per transaction. The first page has up to 100 indexed records. A visible coverage message flags when the page may omit swaps within the seven-day period. Current holdings and swap leg sizes are descriptive figures.

## How Solana is used

Solana getSignatureStatuses with historical lookup checks the displayed transaction signatures on mainnet. Finalized, failed, pending, and unverified labels reflect RPC results. Every displayed swap links to Solana Explorer.

## Live evidence

- [Desktop screenshot](evidence/live-1440.png)
- [Mobile screenshot](evidence/live-390.png)

Both screenshots show a public Solana address with live CoinGecko and Solana RPC data.
