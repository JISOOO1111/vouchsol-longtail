import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  LAMPORTS_PER_SOL,
} from '@solana/web3.js';
import { getBatchTokenPrices, getSolAndUsdcPrices } from './coingecko.js';

const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const TOKEN_2022_PROGRAM_ID = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');
const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');

export function getMainnetConnection() {
  const rpc = process.env.SOLANA_MAINNET_RPC || 'https://api.mainnet-beta.solana.com';
  return new Connection(rpc, 'confirmed');
}

export function getDevnetConnection() {
  const rpc = process.env.SOLANA_DEVNET_RPC || 'https://api.devnet.solana.com';
  return new Connection(rpc, 'confirmed');
}

export function isValidSolanaAddress(str) {
  if (!str || typeof str !== 'string') return false;
  const s = str.trim();
  if (s.length < 32 || s.length > 44) return false;
  try {
    new PublicKey(s);
    return true;
  } catch {
    return false;
  }
}

export async function detectAddressKind(address) {
  const pubkey = new PublicKey(address);
  const conn = getMainnetConnection();
  try {
    const info = await conn.getAccountInfo(pubkey);
    if (!info) return 'wallet';
    const owner = info.owner.toBase58();
    if (owner === TOKEN_PROGRAM_ID.toBase58() || owner === TOKEN_2022_PROGRAM_ID.toBase58()) {
      // Mint accounts are 82 bytes (SPL) or >=82 bytes (Token-2022 with extensions)
      if (info.data.length === 82 || info.data.length > 165) return 'token';
      return 'token';
    }
    return 'wallet';
  } catch {
    return 'unknown';
  }
}

const KNOWN_META = {
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { symbol: 'USDC', name: 'USD Coin' },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: { symbol: 'USDT', name: 'Tether USD' },
  So11111111111111111111111111111111111111112: { symbol: 'WSOL', name: 'Wrapped SOL' },
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: { symbol: 'BONK', name: 'Bonk' },
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: { symbol: 'JUP', name: 'Jupiter' },
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: { symbol: 'WIF', name: 'dogwifhat' },
  J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn: { symbol: 'JitoSOL', name: 'Jito Staked SOL' },
  mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So: { symbol: 'mSOL', name: 'Marinade Staked SOL' },
  HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3: { symbol: 'PYTH', name: 'Pyth Network' },
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R': { symbol: 'RAY', name: 'Raydium' },
};

export async function scanSolanaWallet(address) {
  const pubkey = new PublicKey(address);
  const conn = getMainnetConnection();

  const [solLamports, splRes, t22Res, solPriceRes] = await Promise.allSettled([
    conn.getBalance(pubkey),
    conn.getParsedTokenAccountsByOwner(pubkey, { programId: TOKEN_PROGRAM_ID }),
    conn.getParsedTokenAccountsByOwner(pubkey, { programId: TOKEN_2022_PROGRAM_ID }),
    getSolAndUsdcPrices(),
  ]);

  const solBalance = solLamports.status === 'fulfilled' ? solLamports.value / LAMPORTS_PER_SOL : 0;
  const solUsdPrice = solPriceRes.status === 'fulfilled' ? Number(solPriceRes.value?.solana?.usd || 0) : 0;
  const solChange24h = solPriceRes.status === 'fulfilled' ? Number(solPriceRes.value?.solana?.usd_24h_change || 0) : 0;

  const rawTokens = [];
  for (const res of [splRes, t22Res]) {
    if (res.status !== 'fulfilled') continue;
    for (const acc of res.value.value || []) {
      const parsed = acc.account?.data?.parsed?.info;
      if (!parsed) continue;
      const uiAmount = Number(parsed.tokenAmount?.uiAmount || 0);
      if (uiAmount <= 0) continue;
      rawTokens.push({
        mint: parsed.mint,
        balance: uiAmount,
        decimals: parsed.tokenAmount?.decimals || 0,
      });
    }
  }

  // Aggregate duplicate token accounts per mint
  const byMint = new Map();
  for (const t of rawTokens) {
    byMint.set(t.mint, (byMint.get(t.mint) || 0) + t.balance);
  }
  const mints = [...byMint.keys()].slice(0, 30);
  const cgBatch = await getBatchTokenPrices(mints);
  const pricesMap = cgBatch.token_prices || {};
  const reserveMap = cgBatch.total_reserve_in_usd || {};
  const changeMap = cgBatch.h24_price_change_percentage || {};
  const volMap = cgBatch.h24_volume_usd || {};

  const holdings = [];
  if (solBalance > 0 || mints.length === 0) {
    holdings.push({
      mint: 'So11111111111111111111111111111111111111112',
      symbol: 'SOL',
      name: 'Solana (Native)',
      balance: Number(solBalance.toFixed(6)),
      priceUsd: solUsdPrice,
      valueUsd: Number((solBalance * solUsdPrice).toFixed(2)),
      change24h: solChange24h,
      liquidityUsd: 1_000_000_000,
      status: 'SAFE',
      note: 'Native Solana gas & settlement asset',
    });
  }

  let flaggedCount = 0;
  let unpricedCount = 0;

  for (const mint of mints) {
    const bal = byMint.get(mint);
    const priceUsd = Number(pricesMap[mint] || 0);
    const liquidityUsd = Number(reserveMap[mint] || 0);
    const change24h = Number(changeMap[mint] || 0);
    const volume24hUsd = Number(volMap[mint] || 0);
    const valueUsd = bal * priceUsd;
    const meta = KNOWN_META[mint] || { symbol: `${mint.slice(0, 4)}..${mint.slice(-3)}`, name: 'SPL Token' };

    let status = 'SAFE';
    let note = 'Liquid Solana asset with active DEX market';
    if (priceUsd <= 0) {
      status = 'HIGH_RISK';
      note = 'No active CoinGecko DEX price — likely spam, dust, or rugged token';
      flaggedCount++;
      unpricedCount++;
    } else if (liquidityUsd > 0 && liquidityUsd < 25_000) {
      status = 'HIGH_RISK';
      note = 'Thin pool liquidity (<$25K) — difficult to exit cleanly';
      flaggedCount++;
    } else if (liquidityUsd > 0 && liquidityUsd < 100_000) {
      status = 'CAUTION';
      note = 'Moderate liquidity — verify before adding more';
    }

    holdings.push({
      mint,
      symbol: meta.symbol,
      name: meta.name,
      balance: Number(bal.toPrecision(6)),
      priceUsd,
      valueUsd: Number(valueUsd.toFixed(2)),
      change24h,
      liquidityUsd,
      volume24hUsd,
      status,
      note,
    });
  }

  holdings.sort((a, b) => b.valueUsd - a.valueUsd);
  const totalValueUsd = Number(holdings.reduce((sum, h) => sum + h.valueUsd, 0).toFixed(2));
  const safeValueUsd = holdings.filter((h) => h.status === 'SAFE').reduce((s, h) => s + h.valueUsd, 0);
  const safePct = totalValueUsd > 0 ? Math.round((safeValueUsd / totalValueUsd) * 100) : 100;
  const healthScore = Math.max(20, Math.min(99, Math.round(safePct - flaggedCount * 4)));

  return {
    address,
    network: 'mainnet-beta',
    solBalance: Number(solBalance.toFixed(4)),
    totalValueUsd,
    tokenCount: holdings.length,
    flaggedCount,
    unpricedCount,
    healthScore,
    healthVerdict: healthScore >= 75 ? 'HEALTHY' : healthScore >= 50 ? 'CAUTION' : 'AT_RISK',
    holdings,
    scannedAt: new Date().toISOString(),
  };
}

export async function buildSafePayTransaction({ payer, recipient, solAmount, memoText, network = 'devnet' }) {
  const conn = network === 'mainnet' ? getMainnetConnection() : getDevnetConnection();
  const fromPubkey = new PublicKey(payer);
  const toPubkey = new PublicKey(recipient);
  const lamports = Math.max(1000, Math.round(Number(solAmount) * LAMPORTS_PER_SOL));

  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash('confirmed');
  const tx = new Transaction({
    feePayer: fromPubkey,
    blockhash,
    lastValidBlockHeight,
  });

  tx.add(
    SystemProgram.transfer({
      fromPubkey,
      toPubkey,
      lamports,
    })
  );

  if (memoText) {
    tx.add(
      new TransactionInstruction({
        keys: [{ pubkey: fromPubkey, isSigner: true, isWritable: false }],
        programId: MEMO_PROGRAM_ID,
        data: Buffer.from(memoText.slice(0, 180), 'utf8'),
      })
    );
  }

  const serialized = tx.serialize({ requireAllSignatures: false, verifySignatures: false });
  return {
    transaction: serialized.toString('base64'),
    lamports,
    network,
    blockhash,
  };
}
