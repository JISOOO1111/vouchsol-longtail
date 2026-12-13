const CG_BASE = 'https://pro-api.coingecko.com/api/v3';

const cache = new Map();

function getCached(key) {
  const item = cache.get(key);
  if (!item) return null;
  if (Date.now() > item.expires) {
    cache.delete(key);
    return null;
  }
  return item.value;
}

function setCached(key, value, ttlMs) {
  cache.set(key, { value, expires: Date.now() + ttlMs });
  if (cache.size > 400) {
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
}

export async function cgFetch(path, ttlMs = 45000) {
  const apiKey = process.env.COINGECKO_PRO_API_KEY;
  if (!apiKey) {
    throw new Error('COINGECKO_PRO_API_KEY is not configured in server .env');
  }
  const cached = getCached(path);
  if (cached) return cached;

  const res = await fetch(`${CG_BASE}${path}`, {
    headers: {
      'x-cg-pro-api-key': apiKey,
      Accept: 'application/json',
      'User-Agent': 'VouchSol/1.0',
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(`CoinGecko API ${res.status}: ${text.slice(0, 180)}`);
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  setCached(path, data, ttlMs);
  return data;
}

export async function getSolAndUsdcPrices() {
  return cgFetch(
    '/simple/price?ids=solana,usd-coin&vs_currencies=usd&include_24hr_change=true',
    30000
  );
}

export async function getTokenFullData(mint) {
  const [tokenRes, infoRes, holdersRes] = await Promise.allSettled([
    cgFetch(`/onchain/networks/solana/tokens/${mint}?include=top_pools`, 45000),
    cgFetch(`/onchain/networks/solana/tokens/${mint}/info`, 60000),
    cgFetch(`/onchain/networks/solana/tokens/${mint}/top_holders`, 60000),
  ]);

  if (tokenRes.status === 'rejected') {
    throw tokenRes.reason;
  }

  const tokenJson = tokenRes.value;
  const infoJson = infoRes.status === 'fulfilled' ? infoRes.value : null;
  const holdersJson = holdersRes.status === 'fulfilled' ? holdersRes.value : null;

  const topPools = (tokenJson.included || []).filter((x) => x.type === 'pool');
  let ohlcv = [];
  if (topPools.length > 0) {
    const primaryPoolAddr = topPools[0]?.attributes?.address;
    if (primaryPoolAddr) {
      try {
        const ohlcvJson = await cgFetch(
          `/onchain/networks/solana/pools/${primaryPoolAddr}/ohlcv/hour?aggregate=1&limit=24`,
          60000
        );
        const list = ohlcvJson?.data?.attributes?.ohlcv_list || [];
        ohlcv = list
          .map(([ts, o, h, l, c, v]) => ({ ts, open: o, high: h, low: l, close: c, volume: v }))
          .reverse();
      } catch {
        ohlcv = [];
      }
    }
  }

  return {
    token: tokenJson.data?.attributes || {},
    pools: topPools.map((p) => p.attributes),
    info: infoJson?.data?.attributes || null,
    topHolders: holdersJson?.data?.attributes?.holders || [],
    ohlcv,
  };
}

export async function getBatchTokenPrices(mints) {
  if (!mints.length) return {};
  const unique = [...new Set(mints)].slice(0, 30);
  const joined = unique.join(',');
  try {
    const data = await cgFetch(
      `/onchain/simple/networks/solana/token_price/${joined}?include_market_cap=true&include_24hr_vol=true&include_24hr_price_change=true&include_total_reserve_in_usd=true`,
      30000
    );
    return data?.data?.attributes || {};
  } catch {
    return {};
  }
}

export async function searchSolanaPools(query) {
  const q = encodeURIComponent(query.trim());
  const data = await cgFetch(`/onchain/search/pools?query=${q}&network=solana&page=1`, 45000);
  const pools = data?.data || [];
  const seen = new Set();
  const results = [];
  for (const p of pools) {
    const attr = p.attributes || {};
    const baseId = p.relationships?.base_token?.data?.id || '';
    const mint = baseId.replace(/^solana_/, '');
    if (!mint || seen.has(mint)) continue;
    seen.add(mint);
    const rawName = (attr.name || '').split('/')[0]?.trim() || 'Unknown';
    results.push({
      mint,
      symbol: rawName,
      poolName: attr.name,
      priceUsd: Number(attr.base_token_price_usd || 0),
      change24h: Number(attr.price_change_percentage?.h24 || 0),
      liquidityUsd: Number(attr.reserve_in_usd || 0),
      volume24hUsd: Number(attr.volume_usd?.h24 || 0),
    });
    if (results.length >= 8) break;
  }
  return results;
}

export async function getLongTailPulse() {
  const [trendingRes, megaRes, solRes] = await Promise.allSettled([
    cgFetch('/onchain/networks/solana/trending_pools?page=1', 45000),
    cgFetch('/onchain/pools/megafilter?networks=solana&sort=h24_volume_usd_desc&page=1', 45000),
    getSolAndUsdcPrices(),
  ]);

  const formatPools = (raw) => {
    const seen = new Set();
    const out = [];
    for (const p of raw?.data || []) {
      const attr = p.attributes || {};
      const baseId = p.relationships?.base_token?.data?.id || '';
      const mint = baseId.replace(/^solana_/, '');
      if (!mint || seen.has(mint)) continue;
      // Skip WSOL/USDC base if we want interesting tokens
      if (mint === 'So11111111111111111111111111111111111111112' || mint === 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v') continue;
      seen.add(mint);
      const liq = Number(attr.reserve_in_usd || 0);
      const vol = Number(attr.volume_usd?.h24 || 0);
      const chg = Number(attr.price_change_percentage?.h24 || 0);
      const buys = Number(attr.transactions?.h24?.buys || 0);
      const sells = Number(attr.transactions?.h24?.sells || 0);
      out.push({
        mint,
        symbol: (attr.name || '').split('/')[0]?.trim() || mint.slice(0, 6),
        poolName: attr.name,
        priceUsd: Number(attr.base_token_price_usd || 0),
        change24h: chg,
        liquidityUsd: liq,
        volume24hUsd: vol,
        txCount24h: buys + sells,
        quickHint: liq >= 250000 ? 'liquid' : liq >= 50000 ? 'moderate' : 'thin',
      });
      if (out.length >= 8) break;
    }
    return out;
  };

  return {
    solPrice: solRes.status === 'fulfilled' ? solRes.value?.solana || null : null,
    trending: trendingRes.status === 'fulfilled' ? formatPools(trendingRes.value) : [],
    megafilter: megaRes.status === 'fulfilled' ? formatPools(megaRes.value) : [],
    updatedAt: new Date().toISOString(),
  };
}

const SOLANA_RWA_CATALOG = [
  {
    symbol: 'NVDAx',
    name: 'NVIDIA (xStock)',
    underlying: 'NVDA · NASDAQ',
    category: 'stocks',
    issuer: 'Backed / xStocks',
    mint: 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh',
    cgId: 'nvidia-xstock',
  },
  {
    symbol: 'TSLAx',
    name: 'Tesla (xStock)',
    underlying: 'TSLA · NASDAQ',
    category: 'stocks',
    issuer: 'Backed / xStocks',
    mint: 'XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB',
    cgId: 'tesla-xstock',
  },
  {
    symbol: 'SPYx',
    name: 'S&P 500 ETF (xStock)',
    underlying: 'SPY · NYSE Arca',
    category: 'stocks',
    issuer: 'Backed / xStocks',
    mint: 'XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W',
    cgId: 'sp500-xstock',
  },
  {
    symbol: 'AAPLx',
    name: 'Apple (xStock)',
    underlying: 'AAPL · NASDAQ',
    category: 'stocks',
    issuer: 'Backed / xStocks',
    mint: 'XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp',
    cgId: 'apple-xstock',
  },
  {
    symbol: 'CRCLx',
    name: 'Circle (xStock)',
    underlying: 'CRCL · Equity',
    category: 'stocks',
    issuer: 'Backed / xStocks',
    mint: 'XsueG8BtpquVJX9LVLLEGuViXUungE6WmK5YZ3p3bd1',
    cgId: 'circle-xstock',
  },
  {
    symbol: 'MSTRx',
    name: 'Strategy / MicroStrategy (xStock)',
    underlying: 'MSTR · NASDAQ',
    category: 'stocks',
    issuer: 'Backed / xStocks',
    mint: 'XsP7xzNPvEHS1m6qfanPUGjNmdnmsLKEoNAnHjdxxyZ',
    cgId: 'microstrategy-xstock',
  },
  {
    symbol: 'COINx',
    name: 'Coinbase (xStock)',
    underlying: 'COIN · NASDAQ',
    category: 'stocks',
    issuer: 'Backed / xStocks',
    mint: 'Xs7ZdzSHLU9ftNJsii5fCeJhoRWSC32SQGzGQtePxNu',
    cgId: 'coinbase-xstock',
  },
  {
    symbol: 'USDY',
    name: 'Ondo US Dollar Yield',
    underlying: 'Short-Term US Treasuries',
    category: 'treasuries',
    issuer: 'Ondo Finance',
    mint: 'A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6',
    cgId: 'ondo-us-dollar-yield',
  },
  {
    symbol: 'XAUT',
    name: 'Tether Gold (Solana)',
    underlying: '1 Fine Troy Oz Gold',
    category: 'commodities',
    issuer: 'Tether Gold',
    mint: 'BqqwjLdgXzNErmpayZ3AahXNfAq9jGdcPLtjFLeNzVAK',
    cgId: 'tether-gold',
  },
  {
    symbol: 'PAXG',
    name: 'PAX Gold (Solana)',
    underlying: '1 Fine Troy Oz Gold',
    category: 'commodities',
    issuer: 'Paxos',
    mint: '8C9eVFUMvLQNFx3m9S9Fn5fHSMFjsyX17mawN7AWXegs',
    cgId: 'pax-gold',
  },
];

export async function getSolanaRwaBoard() {
  const mints = SOLANA_RWA_CATALOG.map((x) => x.mint);
  const cgIds = SOLANA_RWA_CATALOG.map((x) => x.cgId).join(',');

  const [dexMap, refMap] = await Promise.all([
    getBatchTokenPrices(mints),
    cgFetch(
      `/simple/price?ids=${encodeURIComponent(cgIds)}&vs_currencies=usd&include_24hr_change=true`,
      45000
    ),
  ]);

  const pricesObj = dexMap?.token_prices || {};
  const liqObj = dexMap?.total_reserve_in_usd || {};
  const volObj = dexMap?.h24_volume_usd || {};
  const chgObj = dexMap?.h24_price_change_percentage || {};

  const assets = SOLANA_RWA_CATALOG.map((item) => {
    const dexPriceUsd = Number(pricesObj[item.mint] || 0);
    const refEntry = refMap?.[item.cgId] || {};
    const refPriceUsd = Number(refEntry.usd || 0);
    const liquidityUsd = Number(liqObj[item.mint] || 0);
    const volume24hUsd = Number(volObj[item.mint] || 0);
    const change24h = Number(chgObj[item.mint] ?? refEntry.usd_24h_change ?? 0);

    const spreadPct =
      dexPriceUsd > 0 && refPriceUsd > 0
        ? Number((((dexPriceUsd - refPriceUsd) / refPriceUsd) * 100).toFixed(2))
        : null;
    const absSpread = spreadPct === null ? null : Math.abs(spreadPct);
    const estSlippage1kPct =
      liquidityUsd > 0 ? Number(Math.min(50, (1000 / (liquidityUsd * 2)) * 100).toFixed(3)) : null;

    let pegStatus = 'MODERATE_SPREAD';
    let plainVerdict = 'Moderate DEX spread — check quote before swapping.';

    if (absSpread !== null && absSpread > 3.0) {
      pegStatus = 'WIDE_SPREAD';
      const dir = spreadPct > 0 ? 'premium' : 'discount';
      plainVerdict = `Wide Solana DEX ${dir} (${spreadPct > 0 ? '+' : ''}${spreadPct}% vs reference) — avoid blind market buy!`;
    } else if (liquidityUsd < 75000) {
      pegStatus = 'THIN_POOL';
      plainVerdict = 'Thin Solana DEX liquidity — use small size or limit orders.';
    } else if (absSpread !== null && absSpread <= 1.0 && liquidityUsd >= 150000) {
      pegStatus = 'TIGHT_PEG';
      plainVerdict = `Tight peg (${spreadPct >= 0 ? '+' : ''}${spreadPct}% vs reference) with deep Solana liquidity.`;
    } else if (absSpread !== null) {
      pegStatus = 'MODERATE_SPREAD';
      plainVerdict = `Slight ${spreadPct >= 0 ? 'premium' : 'discount'} (${spreadPct >= 0 ? '+' : ''}${spreadPct}% vs reference) — compare route before swapping.`;
    }

    return {
      ...item,
      dexPriceUsd,
      refPriceUsd,
      spreadPct,
      liquidityUsd,
      volume24hUsd,
      change24h,
      estSlippage1kPct,
      pegStatus,
      plainVerdict,
    };
  });

  const tightCount = assets.filter((a) => a.pegStatus === 'TIGHT_PEG').length;
  const alertCount = assets.filter((a) => a.pegStatus === 'WIDE_SPREAD' || a.pegStatus === 'THIN_POOL').length;

  return {
    assets,
    summary: {
      total: assets.length,
      tightCount,
      alertCount,
    },
    updatedAt: new Date().toISOString(),
  };
}
