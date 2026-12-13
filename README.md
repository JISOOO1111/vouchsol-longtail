# VouchSol — Consumer Solana Token SafeCheck, Wallet Health & SafePay Blinks

> **Built for the Long Tail Solana Hackathon (CoinGecko API × Superteam) — Consumer Apps Track**

**Live Demo:** https://sake-zshops-libraries-grants.trycloudflare.com  
**Solana Actions Manifest:** https://sake-zshops-libraries-grants.trycloudflare.com/actions.json  
**Demo Video (1m 07s HD, narrated):** [`docs/vouchsol-demo.mp4`](./docs/vouchsol-demo.mp4)

### Product Walkthrough Screenshots

| Token SafeCheck (Plain-English Verdict & Slippage) | Long-Tail Trending Token Risk Check |
|---|---|
| ![Token SafeCheck](./docs/01-token-safecheck.png) | ![Long-Tail Risk Check](./docs/02-longtail-risk-check.png) |

| Wallet Health Companion (Mainnet RPC + CoinGecko Pricing) | SafePay Solana Blink (Live Rate Lock + Real Unsigned Tx) |
|---|---|
| ![Wallet Health](./docs/03-wallet-health.png) | ![SafePay Blink](./docs/04-safepay-blink.png) |

---

## What Problem Does VouchSol Solve?

Everyday Solana users constantly face two high-friction consumer problems:

1. **"Is this Solana token safe to buy or accept?"** — Most tools dump 10-tab candlestick dashboards and cryptic jargon. Regular users just want an instant, plain-English **Safe / Caution / High Risk** verdict with clear reasons and real slippage impact before spending money.
2. **"How do I request or send a verified USD-denominated payment on Solana?"** — Sharing raw wallet addresses is error-prone and leaves users guessing exchange rates or risking illiquid tokens.

**VouchSol** hides all the heavy on-chain & market analytics behind a clean consumer interface so anyone can:
- **Check any Solana token in 2 seconds** (paste a mint address or search by symbol like `BONK`, `JUP`, `WIF`, `NVDAx`, `USDY`, or any long-tail pool) and get a **0–100 Safety Score**, plain-English verdict, liquidity & holder concentration checks, 24h DEX sparkline, and simulated `$100 / $1,000` slippage impact.
- **Compare Tokenized Stocks, US Treasuries & Gold RWAs vs. Reference Prices (`Stocks & RWA` tab)** — tracks 10 real Solana RWA assets (`NVDAx`, `TSLAx`, `SPYx`, `AAPLx`, `CRCLx`, `MSTRx`, `COINx`, Ondo `USDY`, `XAUT`, `PAXG`), comparing live Solana DEX pool prices against CoinGecko global reference prices to flag **Tight Peg** equities vs. **Wide Spread** stale pools before you trade.
- **Scan any Solana wallet** (Connect Phantom/Solflare or paste any public address) for a **Wallet Health Score**, real-time USD portfolio valuation, and automatic risk flags on illiquid or suspicious SPL / Token-2022 holdings.
- **Generate a 1-Click SafePay Solana Blink** (Solana Actions v2.1.3 compliant) that locks live USD-to-SOL rates via CoinGecko, embeds an on-chain Solana Memo receipt, and **automatically blocks payment links** if an attached token mint fails the safety gate.

---

## CoinGecko Analyst API Integration (Backend Proxy Only)

All CoinGecko API requests are routed strictly through our Express backend (`server/coingecko.js`) using `COINGECKO_PRO_API_KEY` from server-side environment variables — **zero API keys ever touch the client bundle or GitHub**.

| CoinGecko Endpoint | Used For |
|---|---|
| `GET /onchain/networks/solana/tokens/{mint}?include=top_pools` | Real-time DEX price, liquidity, FDV, 24h volume & top pools |
| `GET /onchain/networks/solana/tokens/{mint}/info` | Token metadata, social links, CoinGecko verification & GT score |
| `GET /onchain/networks/solana/tokens/{mint}/top_holders` | Top-10 holder concentration & whale rug-risk detection |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour` | 24-hour hourly OHLCV candles for the consumer price sparkline |
| `GET /onchain/networks/solana/trending_pools` | Live trending long-tail Solana token discovery strip |
| `GET /onchain/networks/solana/pools/megafilter` | Analyst-tier 24h high-volume Solana pool discovery |
| `GET /onchain/search/pools` | Instant consumer search by token name or symbol |
| `GET /onchain/simple/networks/solana/token_price/{mints}` | Batch real-time USD pricing for Wallet Health Scanner |
| `GET /simple/price?ids=solana` | Live SOL/USD reference price for header & SafePay Blink rate lock |

---

## Real Solana Integration

- **Live Solana RPC (`@solana/web3.js`)**: Scans real SPL Token & Token-2022 accounts (`getParsedTokenAccountsByOwner`) and native SOL balances on Mainnet-Beta.
- **Wallet Connect**: One-click connection with Phantom / Solflare browser extensions, plus paste-any-address & curated demo wallets.
- **Solana Actions & Blinks (`v2.1.3`)**:
  - `GET /actions.json` — Official Solana Actions manifest with CORS headers (`X-Action-Version`, `X-Blockchain-Ids`).
  - `GET /api/actions/safepay` — Dynamic Blink metadata card with live CoinGecko USD→SOL conversion and optional token safety-gate blocking.
  - `POST /api/actions/safepay` — Builds a real, serialized unsigned Solana transaction (`SystemProgram.transfer` + SPL Memo Program v2 receipt) ready for any Solana wallet or `dial.to` Blink client to sign on Devnet or Mainnet-Beta.

---

## Architecture

```
longtail-vouchsol/
├── server/
│   ├── index.js        # Express API + Solana Actions v2.1.3 + static SPA server
│   ├── coingecko.js    # Server-side CoinGecko Pro/Analyst API proxy + 45s TTL cache
│   ├── scorer.js       # Plain-English safety scoring engine (0–100) & slippage estimator
│   └── solana.js       # Solana RPC wallet scanner & SafePay transaction builder
├── client/
│   ├── src/App.jsx     # Main consumer shell, search bar, live long-tail pulse & attribution
│   └── src/components/
│       ├── TokenSafeCheck.jsx   # Verdict card, risk breakdown & 24h sparkline
│       ├── WalletCompanion.jsx  # Wallet connect, address scanner & holdings health
│       ├── SafePayBlink.jsx     # Interactive Blink builder, preview & real Tx generator
│       └── Sparkline.jsx        # Lightweight SVG 24h DEX price curve
├── .env.example        # Environment template (no secrets committed)
└── package.json
```

---

## Quick Start (Local Development)

1. **Clone & install dependencies**
   ```bash
   git clone https://github.com/JISOOO1111/vouchsol-longtail.git
   cd vouchsol-longtail
   npm install
   npm --prefix client install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   # Edit .env and set your COINGECKO_PRO_API_KEY
   ```

3. **Build frontend & start the server**
   ```bash
   npm run build:client
   npm start
   ```
   Open `http://localhost:3840` in your browser.

---

## Media & Demo Assets

- `docs/01-token-safecheck.png` — Instant Token SafeCheck Verdict (BONK) with 24h sparkline & plain-English checks
- `docs/02-longtail-risk-check.png` — Long-Tail Trending Token Risk Check & Analyst Megafilter strip
- `docs/03-wallet-health.png` — Real Solana Wallet Health Scan with SPL token valuation & safety badges
- `docs/04-safepay-blink.png` — Solana Actions / SafePay Blink preview + real unsigned Solana transaction builder
- `docs/vouchsol-demo.mp4` — 1m 07s narrated HD product walkthrough

---

## Attribution

- Price & market data powered by [CoinGecko](https://www.coingecko.com/en/api?utm_source=vouchsol&utm_medium=referral)
- On-chain DEX data provided by [GeckoTerminal](https://www.geckoterminal.com?utm_source=vouchsol&utm_medium=referral)
