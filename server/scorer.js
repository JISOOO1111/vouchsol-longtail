function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function formatUsd(v) {
  const n = num(v);
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  if (n >= 1) return `$${n.toFixed(2)}`;
  if (n >= 0.01) return `$${n.toFixed(4)}`;
  if (n > 0) return `$${n.toPrecision(4)}`;
  return '$0.00';
}

export function scoreTokenReport(raw, mint) {
  const { token, pools, info, topHolders, ohlcv } = raw;
  const primaryPool = pools?.[0] || {};
  const priceUsd = num(token.price_usd || primaryPool.base_token_price_usd);
  const fdvUsd = num(token.fdv_usd || primaryPool.fdv_usd);
  const marketCapUsd = num(token.market_cap_usd || primaryPool.market_cap_usd);
  const totalLiquidityUsd = num(token.total_reserve_in_usd || primaryPool.reserve_in_usd);
  const primaryPoolLiqUsd = num(primaryPool.reserve_in_usd || totalLiquidityUsd);
  const volume24hUsd = num(token.volume_usd?.h24 || primaryPool.volume_usd?.h24);
  const change24h = num(primaryPool.price_change_percentage?.h24);
  const change1h = num(primaryPool.price_change_percentage?.h1);

  const mintAuth = (info?.mint_authority || 'unknown').toLowerCase();
  const freezeAuth = (info?.freeze_authority || 'unknown').toLowerCase();
  const honeypot = (info?.is_honeypot || 'unknown').toLowerCase();
  const gtVerified = Boolean(info?.gt_verified);
  const gtScore = num(info?.gt_score, 0);
  const holdersCount = num(info?.holders?.count, 0);
  const top10Pct = num(info?.holders?.distribution_percentage?.top_10, 0);
  const devHoldPct = num(info?.developer_holding_percentage, 0);

  const buys24h = num(primaryPool.transactions?.h24?.buys, 0);
  const sells24h = num(primaryPool.transactions?.h24?.sells, 0);
  const uniqueTraders24h = num(primaryPool.transactions?.h24?.unique_traders, 0);
  const poolCreatedAt = primaryPool.pool_created_at || null;
  const poolAgeDays = poolCreatedAt
    ? Math.max(0, (Date.now() - new Date(poolCreatedAt).getTime()) / (1000 * 60 * 60 * 24))
    : null;

  let score = 50;
  const criticalFlags = [];
  const checks = [];

  // 1. Contract Safety (Mint / Freeze / Honeypot)
  let contractStatus = 'pass';
  let contractHeadline = 'Mint & freeze authorities are revoked';
  let contractDetail = 'Nobody can print extra supply or lock your tokens in your wallet.';
  if (honeypot === 'yes') {
    score -= 45;
    contractStatus = 'fail';
    contractHeadline = 'Honeypot signal detected';
    contractDetail = 'On-chain checks flag that buyers may be unable to sell this token.';
    criticalFlags.push('Honeypot behavior flagged');
  } else if (mintAuth === 'yes' || freezeAuth === 'yes') {
    // Well-known stablecoins/wrapped assets have mint/freeze by design
    if (gtVerified && totalLiquidityUsd >= 1_000_000) {
      score -= 5;
      contractStatus = 'warn';
      contractHeadline = 'Managed issuer authority (verified asset)';
      contractDetail = `Mint: ${mintAuth}, Freeze: ${freezeAuth}. Common for regulated stablecoins or bridged assets, but requires issuer trust.`;
    } else {
      score -= 26;
      contractStatus = 'fail';
      contractHeadline = 'Creator still holds mint or freeze power';
      contractDetail = `Mint authority: ${mintAuth}, Freeze authority: ${freezeAuth}. The deployer could dilute supply or freeze wallets.`;
      criticalFlags.push('Active mint/freeze authority on unverified token');
    }
  } else if (mintAuth === 'no' && freezeAuth === 'no') {
    score += 18;
  } else {
    contractStatus = 'warn';
    contractHeadline = 'Authority metadata partially unavailable';
    contractDetail = 'Verify mint & freeze status on Solscan before committing size.';
  }
  checks.push({
    id: 'contract',
    title: 'Can the creator print or freeze tokens?',
    status: contractStatus,
    headline: contractHeadline,
    detail: contractDetail,
    metricLabel: 'Mint / Freeze',
    metricValue: `${mintAuth === 'no' ? 'Revoked' : mintAuth} / ${freezeAuth === 'no' ? 'Revoked' : freezeAuth}`,
    sourceUrl: `https://solscan.io/token/${mint}`,
  });

  // 2. Exit Liquidity
  let liqStatus = 'pass';
  let liqHeadline = 'Deep exit liquidity across Solana DEXs';
  let liqDetail = `${formatUsd(totalLiquidityUsd)} total pool liquidity with ${formatUsd(volume24hUsd)} traded in the last 24h.`;
  if (totalLiquidityUsd >= 500_000) {
    score += 18;
  } else if (totalLiquidityUsd >= 100_000) {
    score += 10;
    liqHeadline = 'Healthy liquidity for everyday trade sizes';
  } else if (totalLiquidityUsd >= 25_000) {
    score -= 4;
    liqStatus = 'warn';
    liqHeadline = 'Moderate liquidity — watch slippage above $500';
    liqDetail = `Only ${formatUsd(totalLiquidityUsd)} in pools. Larger swaps can move the price noticeably.`;
  } else {
    score -= 24;
    liqStatus = 'fail';
    liqHeadline = 'Very thin liquidity — hard to cash out';
    liqDetail = `Only ${formatUsd(totalLiquidityUsd)} available in pools. Even a small sell could crash your exit price.`;
    criticalFlags.push('Critically thin DEX liquidity');
  }
  checks.push({
    id: 'liquidity',
    title: 'Can you actually cash out?',
    status: liqStatus,
    headline: liqHeadline,
    detail: liqDetail,
    metricLabel: 'Total Liquidity',
    metricValue: formatUsd(totalLiquidityUsd),
    sourceUrl: `https://www.geckoterminal.com/solana/tokens/${mint}`,
  });

  // 3. Holder Concentration & Whale Control
  let holderStatus = 'pass';
  let holderHeadline = 'Broadly distributed community ownership';
  let holderDetail = `${holdersCount ? holdersCount.toLocaleString() : 'N/A'} holders; top 10 wallets hold ${top10Pct.toFixed(1)}% of supply (dev wallet: ${devHoldPct.toFixed(1)}%).`;
  if (top10Pct > 0) {
    if (top10Pct <= 35 && devHoldPct <= 5) {
      score += 12;
    } else if (top10Pct <= 55 && devHoldPct <= 10) {
      score += 4;
      holderStatus = 'warn';
      holderHeadline = 'Moderate whale concentration';
      holderDetail = `Top 10 wallets hold ${top10Pct.toFixed(1)}% (often includes exchange/DEX pools). Check top holder labels below.`;
    } else {
      score -= 18;
      holderStatus = 'fail';
      holderHeadline = 'Heavy whale concentration';
      holderDetail = `Top 10 wallets control ${top10Pct.toFixed(1)}% of supply. A single large wallet selling could dump the price.`;
      if (top10Pct >= 80 && !gtVerified) criticalFlags.push('Extreme top-10 holder concentration');
    }
  } else {
    holderStatus = 'warn';
    holderHeadline = 'Holder distribution data limited';
  }
  checks.push({
    id: 'holders',
    title: 'Do a few whales control the supply?',
    status: holderStatus,
    headline: holderHeadline,
    detail: holderDetail,
    metricLabel: 'Top 10 Hold',
    metricValue: top10Pct > 0 ? `${top10Pct.toFixed(1)}%` : 'N/A',
    sourceUrl: `https://solscan.io/token/${mint}#holders`,
  });

  // 4. Organic Trading Activity & Pool Maturity
  const totalTx = buys24h + sells24h;
  const buyRatio = totalTx > 0 ? (buys24h / totalTx) * 100 : 50;
  let activityStatus = 'pass';
  let activityHeadline = 'Active, two-sided organic market';
  let activityDetail = `${totalTx.toLocaleString()} swaps in 24h (${buys24h} buys / ${sells24h} sells across ${uniqueTraders24h.toLocaleString()} traders).`;
  if (totalTx >= 100 && buyRatio >= 20 && buyRatio <= 85) {
    score += 8;
  } else if (totalTx >= 15) {
    activityStatus = 'warn';
    activityHeadline = 'Light or one-sided trading activity';
    activityDetail = `${totalTx} swaps in 24h (${buyRatio.toFixed(0)}% buys). Thin order flow can mean choppy pricing.`;
  } else {
    score -= 10;
    activityStatus = 'fail';
    activityHeadline = 'Very low trading activity';
    activityDetail = `Only ${totalTx} swaps recorded in the top pool over 24h.`;
  }
  if (poolAgeDays !== null && poolAgeDays < 3) {
    score -= 8;
    activityStatus = activityStatus === 'pass' ? 'warn' : activityStatus;
    activityDetail += ` Pool is brand new (${poolAgeDays.toFixed(1)} days old).`;
  }
  checks.push({
    id: 'activity',
    title: 'Is trading activity organic & healthy?',
    status: activityStatus,
    headline: activityHeadline,
    detail: activityDetail,
    metricLabel: '24h Swaps',
    metricValue: totalTx > 0 ? `${totalTx.toLocaleString()} (${buyRatio.toFixed(0)}% buy)` : 'Low',
    sourceUrl: `https://www.geckoterminal.com/solana/tokens/${mint}`,
  });

  // 5. Market Standing & Verification
  let trustStatus = 'pass';
  let trustHeadline = 'Verified on CoinGecko / GeckoTerminal';
  let trustDetail = `GeckoTerminal Trust Score: ${gtScore.toFixed(0)}/100.${token.coingecko_coin_id ? ` Listed on CoinGecko (${token.coingecko_coin_id}).` : ''}`;
  if (gtVerified && token.coingecko_coin_id) {
    score += 10;
  } else if (gtVerified || gtScore >= 45) {
    score += 4;
    trustStatus = 'warn';
    trustHeadline = 'Partially verified long-tail asset';
    trustDetail = `GT Score ${gtScore.toFixed(0)}/100. Present on DEX pools; double-check official links before buying.`;
  } else {
    score -= 10;
    trustStatus = 'fail';
    trustHeadline = 'Unverified long-tail token';
    trustDetail = `Not verified on GeckoTerminal (GT Score ${gtScore.toFixed(0)}/100). Treat as high-speculation.`;
  }
  checks.push({
    id: 'standing',
    title: 'Is this a verified, established token?',
    status: trustStatus,
    headline: trustHeadline,
    detail: trustDetail,
    metricLabel: 'GT Score',
    metricValue: `${gtScore.toFixed(0)}/100`,
    sourceUrl: token.coingecko_coin_id
      ? `https://www.coingecko.com/en/coins/${token.coingecko_coin_id}?utm_source=vouchsol&utm_medium=referral`
      : `https://www.geckoterminal.com/solana/tokens/${mint}?utm_source=vouchsol&utm_medium=referral`,
  });

  score = Math.max(5, Math.min(99, Math.round(score)));
  let verdict = 'SAFE';
  let verdictLabel = 'SAFE TO INTERACT';
  let verdictSummary = 'Solid liquidity, clean contract controls, and healthy on-chain market activity.';

  if (criticalFlags.length > 0 || score < 45) {
    verdict = 'HIGH_RISK';
    verdictLabel = 'HIGH RISK — DO NOT BUY BLINDLY';
    verdictSummary = criticalFlags[0] || 'Multiple on-chain risk signals detected. Avoid large exposure.';
  } else if (score < 72) {
    verdict = 'CAUTION';
    verdictLabel = 'PROCEED WITH CAUTION';
    verdictSummary = 'Tradeable on Solana DEXs, but review the amber flags below before committing funds.';
  }

  // Consumer Slippage & Price Impact Simulator (constant-product approx on primary pool)
  const halfPoolUsd = Math.max(primaryPoolLiqUsd / 2, 1);
  const simAmounts = [10, 100, 500, 1000];
  const impactSimulator = simAmounts.map((usd) => {
    const impactPct = (usd / (halfPoolUsd + usd)) * 100;
    const estTokens = priceUsd > 0 ? (usd * (1 - impactPct / 100)) / priceUsd : 0;
    return {
      usd,
      impactPct: Number(impactPct.toFixed(3)),
      estTokens,
      severity: impactPct < 0.5 ? 'low' : impactPct < 2.5 ? 'moderate' : 'high',
    };
  });

  return {
    mint,
    name: token.name || info?.name || 'Unknown Token',
    symbol: (token.symbol || info?.symbol || mint.slice(0, 5)).toUpperCase(),
    imageUrl: token.image_url || info?.image_url || null,
    coingeckoCoinId: token.coingecko_coin_id || null,
    description: info?.description ? info.description.slice(0, 260) : null,
    websites: info?.websites || [],
    twitter: info?.twitter_handle || null,
    priceUsd,
    change1h,
    change24h,
    fdvUsd,
    marketCapUsd,
    totalLiquidityUsd,
    volume24hUsd,
    holdersCount,
    top10Pct,
    gtScore,
    gtVerified,
    poolAgeDays: poolAgeDays !== null ? Number(poolAgeDays.toFixed(1)) : null,
    score,
    verdict,
    verdictLabel,
    verdictSummary,
    criticalFlags,
    checks,
    impactSimulator,
    topHolders: (topHolders || []).slice(0, 5).map((h) => ({
      rank: h.rank,
      address: h.address,
      label: h.label || null,
      percentage: num(h.percentage),
      valueUsd: num(h.value),
    })),
    pools: (pools || []).slice(0, 4).map((p) => ({
      name: p.name,
      address: p.address,
      liquidityUsd: num(p.reserve_in_usd),
      volume24hUsd: num(p.volume_usd?.h24),
      change24h: num(p.price_change_percentage?.h24),
    })),
    ohlcv,
    checkedAt: new Date().toISOString(),
  };
}
