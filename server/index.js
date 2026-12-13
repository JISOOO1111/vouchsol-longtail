import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  getLongTailPulse,
  getSolAndUsdcPrices,
  getSolanaRwaBoard,
  getTokenFullData,
  searchSolanaPools,
} from './coingecko.js';
import { scoreTokenReport, formatUsd } from './scorer.js';
import {
  buildSafePayTransaction,
  detectAddressKind,
  isValidSolanaAddress,
  scanSolanaWallet,
} from './solana.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 3840);

app.use(express.json());
app.use(
  cors({
    origin: '*',
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Content-Encoding', 'Accept-Encoding'],
    exposedHeaders: ['X-Action-Version', 'X-Blockchain-Ids'],
  })
);

// Solana Actions v2.1 headers for Blink compatibility
const ACTIONS_HEADERS = {
  'X-Action-Version': '2.1.3',
  'X-Blockchain-Ids': 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp,solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1',
};

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'VouchSol',
    coingeckoConfigured: Boolean(process.env.COINGECKO_PRO_API_KEY),
    timestamp: new Date().toISOString(),
  });
});

// Live Long-Tail Pulse (Trending Pools + Analyst Megafilter + SOL price)
app.get('/api/pulse', async (req, res) => {
  try {
    const data = await getLongTailPulse();
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Live Solana Tokenized Stocks, US Treasuries & Commodities Reference-Peg SafeCheck
app.get('/api/rwa', async (req, res) => {
  try {
    const data = await getSolanaRwaBoard();
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Smart Search: auto-detects token mint, Solana wallet, or searches CoinGecko Solana pools
app.get('/api/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ kind: 'empty', results: [] });

  try {
    if (isValidSolanaAddress(q)) {
      const kind = await detectAddressKind(q);
      return res.json({ kind, address: q, results: [] });
    }
    const results = await searchSolanaPools(q);
    res.json({ kind: 'search', query: q, results });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Full VouchSol Token SafeCheck
app.get('/api/token/:mint', async (req, res) => {
  const mint = req.params.mint.trim();
  if (!isValidSolanaAddress(mint)) {
    return res.status(400).json({ error: 'Invalid Solana token mint address' });
  }
  try {
    const raw = await getTokenFullData(mint);
    const report = scoreTokenReport(raw, mint);
    res.json(report);
  } catch (err) {
    const status = err.status === 404 ? 404 : 500;
    res.status(status).json({
      error: status === 404
        ? 'Token not found on Solana DEX pools yet. Check the mint address or try a wallet scan.'
        : err.message,
    });
  }
});

// Full Solana Wallet Health Companion Scan
app.get('/api/wallet/:address', async (req, res) => {
  const address = req.params.address.trim();
  if (!isValidSolanaAddress(address)) {
    return res.status(400).json({ error: 'Invalid Solana wallet address' });
  }
  try {
    const report = await scanSolanaWallet(address);
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Solana Actions Manifest (actions.json)
app.get('/actions.json', (req, res) => {
  res.set(ACTIONS_HEADERS).json({
    rules: [
      { pathPattern: '/safepay', apiPath: '/api/actions/safepay' },
      { pathPattern: '/api/actions/**', apiPath: '/api/actions/**' },
    ],
  });
});

// Solana Action / Blink GET: SafePay Card with Live CoinGecko Price Lock & Safety Gate
app.get('/api/actions/safepay', async (req, res) => {
  try {
    const recipient = String(req.query.recipient || 'H8PsLwNPETi7ZYaeNSMifp38vSHJxd9mavkt7sSCa32y').trim();
    const usdAmount = Math.max(1, Math.min(10000, Number(req.query.usd || 10)));
    const network = req.query.network === 'mainnet' ? 'mainnet' : 'devnet';
    const label = String(req.query.label || 'VouchSol Verified Payment').slice(0, 48);
    const checkMint = req.query.mint ? String(req.query.mint).trim() : null;

    if (!isValidSolanaAddress(recipient)) {
      return res.status(400).json({ error: 'Invalid recipient Solana address' });
    }

    const prices = await getSolAndUsdcPrices();
    const solUsd = Number(prices?.solana?.usd || 0);
    if (!solUsd) throw new Error('Unable to fetch live SOL price from CoinGecko');

    let safetyNote = 'SOL Native Settlement · CoinGecko Live Rate Locked';
    let disabled = false;
    if (checkMint && isValidSolanaAddress(checkMint)) {
      try {
        const raw = await getTokenFullData(checkMint);
        const scored = scoreTokenReport(raw, checkMint);
        if (scored.verdict === 'HIGH_RISK') {
          disabled = true;
          safetyNote = `BLOCKED BY VOUCHSOL (${scored.score}/100): ${scored.verdictSummary}`;
        } else {
          safetyNote = `VouchSol Checked ${scored.symbol} (${scored.score}/100 ${scored.verdict})`;
        }
      } catch {
        safetyNote = 'Token safety lookup unavailable — settling in native SOL';
      }
    }

    const solNeeded = Number((usdAmount / solUsd).toFixed(5));
    const baseUrl = `${req.protocol}://${req.get('host')}`;

    res.set(ACTIONS_HEADERS).json({
      type: 'action',
      icon: `${baseUrl}/vouchsol-icon.svg`,
      title: `${label} — ${formatUsd(usdAmount)} (${solNeeded} SOL)`,
      description: `${safetyNote}. Live SOL = ${formatUsd(solUsd)} (CoinGecko API). Recipient: ${recipient.slice(0, 6)}...${recipient.slice(-4)} (${network}).`,
      label: disabled ? 'Blocked (High Risk)' : `Pay ${solNeeded} SOL`,
      disabled,
      links: {
        actions: [
          {
            label: `Pay $${usdAmount} (${solNeeded} SOL)`,
            href: `/api/actions/safepay?recipient=${recipient}&usd=${usdAmount}&network=${network}&label=${encodeURIComponent(label)}`,
          },
          {
            label: `Pay $${usdAmount * 2} (${(solNeeded * 2).toFixed(5)} SOL)`,
            href: `/api/actions/safepay?recipient=${recipient}&usd=${usdAmount * 2}&network=${network}&label=${encodeURIComponent(label)}`,
          },
          {
            label: 'Custom USD Amount',
            href: `/api/actions/safepay?recipient=${recipient}&usd={amount}&network=${network}&label=${encodeURIComponent(label)}`,
            parameters: [{ name: 'amount', label: 'Enter USD amount (e.g. 25)', required: true }],
          },
        ],
      },
      meta: {
        solUsd,
        solNeeded,
        usdAmount,
        recipient,
        network,
        safetyNote,
        disabled,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Solana Action / Blink POST: Build Real Unsigned Solana Transaction with On-Chain Memo Receipt
app.post('/api/actions/safepay', async (req, res) => {
  try {
    const account = String(req.body?.account || '').trim();
    const recipient = String(req.query.recipient || req.body?.recipient || '').trim();
    const usdAmount = Math.max(0.5, Math.min(10000, Number(req.query.usd || req.body?.usd || 10)));
    const network = (req.query.network || req.body?.network) === 'mainnet' ? 'mainnet' : 'devnet';
    const label = String(req.query.label || req.body?.label || 'VouchSol SafePay').slice(0, 40);

    if (!isValidSolanaAddress(account)) {
      return res.status(400).json({ error: 'Valid payer wallet `account` is required' });
    }
    if (!isValidSolanaAddress(recipient)) {
      return res.status(400).json({ error: 'Valid `recipient` Solana address is required' });
    }

    const prices = await getSolAndUsdcPrices();
    const solUsd = Number(prices?.solana?.usd || 0);
    if (!solUsd) throw new Error('Unable to fetch live SOL price from CoinGecko');

    const solNeeded = Number((usdAmount / solUsd).toFixed(6));
    const memoText = `VouchSol SafePay | ${label} | $${usdAmount} USD @ $${solUsd.toFixed(2)}/SOL (CoinGecko)`;

    const built = await buildSafePayTransaction({
      payer: account,
      recipient,
      solAmount: solNeeded,
      memoText,
      network,
    });

    res.set(ACTIONS_HEADERS).json({
      type: 'transaction',
      transaction: built.transaction,
      message: `VouchSol locked $${usdAmount} USD = ${solNeeded} SOL at CoinGecko live rate ($${solUsd.toFixed(2)}/SOL) on Solana ${network}.`,
      meta: {
        solNeeded,
        solUsd,
        lamports: built.lamports,
        network: built.network,
        memoText,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve static built frontend
const clientDist = path.resolve(__dirname, '../client/dist');
app.use(express.static(clientDist));
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Not found' });
  }
  res.sendFile(path.join(clientDist, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`VouchSol server running on http://0.0.0.0:${PORT}`);
});
