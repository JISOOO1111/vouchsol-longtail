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
