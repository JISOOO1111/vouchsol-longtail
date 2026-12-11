import React, { useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  ExternalLink,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Zap,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import Sparkline from './Sparkline.jsx';

function fmtUsd(v) {
  const n = Number(v || 0);
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  if (n >= 1) return `$${n.toFixed(2)}`;
  if (n >= 0.001) return `$${n.toFixed(4)}`;
  if (n > 0) return `$${n.toPrecision(4)}`;
  return '$0.00';
}

function fmtTokens(v) {
  const n = Number(v || 0);
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

export default function TokenSafeCheck({ report, onCreateBlink }) {
  const [copied, setCopied] = useState(false);
  const [selectedUsd, setSelectedUsd] = useState(100);
  const [showDetails, setShowDetails] = useState(false);

  if (!report) return null;

  const copyMint = () => {
    navigator.clipboard?.writeText(report.mint);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const verdictTheme =
    report.verdict === 'SAFE'
      ? {
          bg: 'bg-emerald-50 border-emerald-200',
          badge: 'bg-emerald-600 text-white',
          scoreRing: 'text-emerald-700 bg-emerald-100 border-emerald-300',
          icon: <ShieldCheck className="w-6 h-6 text-emerald-600" />,
        }
      : report.verdict === 'CAUTION'
      ? {
          bg: 'bg-amber-50 border-amber-200',
          badge: 'bg-amber-500 text-white',
          scoreRing: 'text-amber-800 bg-amber-100 border-amber-300',
          icon: <AlertTriangle className="w-6 h-6 text-amber-600" />,
        }
      : {
          bg: 'bg-rose-50 border-rose-200',
          badge: 'bg-rose-600 text-white',
          scoreRing: 'text-rose-800 bg-rose-100 border-rose-300',
          icon: <ShieldAlert className="w-6 h-6 text-rose-600" />,
        };

  const simRow =
    report.impactSimulator?.find((s) => s.usd === selectedUsd) || report.impactSimulator?.[1];

  return (
    <div className="space-y-5">
      {/* Hero Verdict Card */}
      <div className={`rounded-2xl border p-6 shadow-sm ${verdictTheme.bg}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            {report.imageUrl ? (
              <img
                src={report.imageUrl}
                alt={report.symbol}
                className="w-14 h-14 rounded-2xl object-cover border border-white shadow-sm bg-white"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-bold text-lg">
                {report.symbol.slice(0, 3)}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                  {report.name}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-white/90 text-slate-700 border border-slate-200">
                  {report.symbol}
                </span>
                <span className={`px-3 py-0.5 rounded-full text-xs font-bold tracking-wide ${verdictTheme.badge}`}>
                  {report.verdictLabel}
                </span>
              </div>
              <p className="text-sm text-slate-700 mt-1.5 max-w-2xl">{report.verdictSummary}</p>
              <div className="flex flex-wrap items-center gap-3 mt-2.5 text-xs text-slate-500">
                <button
                  onClick={copyMint}
                  className="inline-flex items-center gap-1.5 font-mono bg-white/80 hover:bg-white px-2.5 py-1 rounded-lg border border-slate-200/80 transition"
                >
                  {report.mint.slice(0, 8)}...{report.mint.slice(-6)}
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <a
                  href={`https://solscan.io/token/${report.mint}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-slate-900 underline decoration-slate-300"
                >
                  Solscan <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={`https://www.geckoterminal.com/solana/tokens/${report.mint}?utm_source=vouchsol&utm_medium=referral`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-slate-900 underline decoration-slate-300"
                >
                  GeckoTerminal <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>

          {/* Trust Score Badge */}
          <div className="flex items-center gap-4 self-start md:self-center">
            <div className={`px-5 py-3 rounded-2xl border text-center min-w-[118px] ${verdictTheme.scoreRing}`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider opacity-80">Trust Score</div>
              <div className="text-3xl font-extrabold leading-tight">
                {report.score}
                <span className="text-sm font-semibold opacity-70">/100</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Price + 24h Curve + Key Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-slate-500">Live Solana DEX Price</div>
              <div className="flex items-baseline gap-2.5 mt-0.5">
                <span className="text-3xl font-extrabold font-mono text-slate-900">
                  {fmtUsd(report.priceUsd)}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-sm font-bold px-2 py-0.5 rounded-lg ${
                    report.change24h >= 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {report.change24h >= 0 ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5" />
                  )}
                  {report.change24h >= 0 ? '+' : ''}
                  {Number(report.change24h || 0).toFixed(2)}% (24h)
                </span>
              </div>
            </div>
            <button
              onClick={() => onCreateBlink?.(report)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
              Create SafePay Blink
            </button>
          </div>

          <Sparkline ohlcv={report.ohlcv} positive={report.change24h >= 0} />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
              <div className="text-[11px] text-slate-500">Liquidity</div>
              <div className="text-sm font-bold font-mono text-slate-900 mt-0.5">
                {fmtUsd(report.totalLiquidityUsd)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
              <div className="text-[11px] text-slate-500">24h Volume</div>
              <div className="text-sm font-bold font-mono text-slate-900 mt-0.5">
                {fmtUsd(report.volume24hUsd)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
              <div className="text-[11px] text-slate-500">Market Cap / FDV</div>
              <div className="text-sm font-bold font-mono text-slate-900 mt-0.5">
                {fmtUsd(report.marketCapUsd || report.fdvUsd)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
              <div className="text-[11px] text-slate-500">Holders</div>
              <div className="text-sm font-bold font-mono text-slate-900 mt-0.5">
                {report.holdersCount ? report.holdersCount.toLocaleString() : 'N/A'}
              </div>
            </div>
          </div>
        </div>

        {/* Consumer Slippage Simulator */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Everyday Trade Impact Check
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-1">
              What happens if I buy right now?
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Estimated price impact against the deepest Solana DEX pool.
            </p>

            <div className="grid grid-cols-4 gap-2 mt-4">
              {[10, 100, 500, 1000].map((amt) => (
                <button
                  key={amt}
                  onClick={() => setSelectedUsd(amt)}
                  className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    selectedUsd === amt
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  ${amt}
                </button>
              ))}
            </div>

            {simRow && (
              <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">You receive (est.)</span>
                  <span className="font-mono font-bold text-slate-900">
                    {fmtTokens(simRow.estTokens)} {report.symbol}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Estimated Price Impact</span>
                  <span
                    className={`font-mono font-bold px-2 py-0.5 rounded-md text-xs ${
                      simRow.severity === 'low'
                        ? 'bg-emerald-100 text-emerald-800'
                        : simRow.severity === 'moderate'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    ~{simRow.impactPct}% ({simRow.severity})
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
            <span>Pool age: {report.poolAgeDays !== null ? `${report.poolAgeDays} days` : 'N/A'}</span>
            <span>Updated {new Date(report.checkedAt).toLocaleTimeString()}</span>
          </div>
        </div>
      </div>

      {/* 5 Plain-English Safety Checks */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">5 Plain-English Safety Checks</h3>
            <p className="text-xs text-slate-500">Every verdict is grounded in live CoinGecko Analyst & Solana on-chain data.</p>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {report.checks.map((c) => {
            const pill =
              c.status === 'pass'
                ? 'bg-emerald-100 text-emerald-800'
                : c.status === 'warn'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-rose-100 text-rose-800';
            const label = c.status === 'pass' ? 'PASS' : c.status === 'warn' ? 'WATCH' : 'RISK';
            return (
              <div key={c.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wider ${pill}`}>
                      {label}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">{c.title}</span>
                  </div>
                  <div className="text-sm font-bold text-slate-900">{c.headline}</div>
                  <div className="text-xs text-slate-600">{c.detail}</div>
                </div>
                <div className="flex sm:flex-col items-end justify-between gap-1 shrink-0">
                  <span className="text-[11px] text-slate-400">{c.metricLabel}</span>
                  <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg">
                    {c.metricValue}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Expandable Top Holders & Pools */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <button
          onClick={() => setShowDetails((s) => !s)}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition cursor-pointer"
        >
          <span className="text-sm font-bold text-slate-800">
            Inspect Top 5 Holders & Solana DEX Pools ({report.topHolders?.length || 0} holders · {report.pools?.length || 0} pools)
          </span>
          {showDetails ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
        </button>
        {showDetails && (
          <div className="px-5 pb-5 pt-2 grid grid-cols-1 md:grid-cols-2 gap-5 border-t border-slate-100">
            <div>
              <div className="text-xs font-bold uppercase text-slate-500 mb-2">Top 5 Token Holders</div>
              <div className="space-y-2">
                {(report.topHolders || []).map((h) => (
                  <div key={h.address} className="flex items-center justify-between text-xs bg-slate-50 rounded-xl px-3 py-2">
                    <a
                      href={`https://solscan.io/account/${h.address}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-slate-700 hover:text-emerald-700 underline decoration-slate-300"
                    >
                      #{h.rank} {h.address.slice(0, 6)}...{h.address.slice(-4)} {h.label ? `(${h.label})` : ''}
                    </a>
                    <span className="font-mono font-bold text-slate-900">
                      {h.percentage.toFixed(2)}% ({fmtUsd(h.valueUsd)})
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase text-slate-500 mb-2">Top Solana DEX Pools</div>
              <div className="space-y-2">
                {(report.pools || []).map((p) => (
                  <div key={p.address} className="flex items-center justify-between text-xs bg-slate-50 rounded-xl px-3 py-2">
                    <span className="font-semibold text-slate-800">{p.name}</span>
                    <span className="font-mono text-slate-700">
                      Liq {fmtUsd(p.liquidityUsd)} · Vol {fmtUsd(p.volume24hUsd)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
