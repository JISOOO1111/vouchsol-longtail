import React, { useState } from 'react';
import {
  Landmark,
  ShieldCheck,
  AlertTriangle,
  Zap,
  ArrowRight,
  RefreshCw,
  Loader2,
} from 'lucide-react';

function fmtPrice(v) {
  const n = Number(v || 0);
  if (!n) return '—';
  if (n >= 100) return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (n >= 1) return `$${n.toFixed(3)}`;
  return `$${n.toFixed(4)}`;
}

function fmtCompact(v) {
  const n = Number(v || 0);
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

const CATEGORIES = [
  { id: 'all', label: 'All RWAs' },
  { id: 'stocks', label: 'Tokenized Stocks' },
  { id: 'treasuries', label: 'US Treasuries' },
  { id: 'commodities', label: 'Commodities' },
];

export default function RwaSafeCheck({ data, loading, error, onRefresh, onInspectToken, onCreateBlink }) {
  const [cat, setCat] = useState('all');

  const assets = data?.assets || [];
  const filtered = cat === 'all' ? assets : assets.filter((a) => a.category === cat);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
              <Landmark className="w-3.5 h-3.5" /> Solana Tokenized Stocks, Treasuries &amp; Gold
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 mt-2">
              RWA &amp; Tokenized Stocks Peg SafeCheck
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Compare live Solana DEX pool prices against CoinGecko global reference prices before you trade. Instantly spot tight-peg equities vs. wide-spread pools.
            </p>
          </div>

          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition cursor-pointer disabled:opacity-60 self-start sm:self-center"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Quotes
          </button>
        </div>

        {/* Summary Pills + Category Filter */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setCat(c.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  cat === c.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {data?.summary && (
            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                <ShieldCheck className="w-3.5 h-3.5" /> {data.summary.tightCount} Tight Peg
              </span>
              {data.summary.alertCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 font-bold">
                  <AlertTriangle className="w-3.5 h-3.5" /> {data.summary.alertCount} Spread Alert
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading && assets.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 text-sm flex items-center justify-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
          Comparing Solana DEX pools against CoinGecko RWA reference prices...
        </div>
      )}

      {/* RWA Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((a) => {
          const isTight = a.pegStatus === 'TIGHT_PEG';
          const isAlert = a.pegStatus === 'WIDE_SPREAD' || a.pegStatus === 'THIN_POOL';
          const badgeStyle = isTight
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : isAlert
            ? 'bg-rose-50 text-rose-700 border-rose-200'
            : 'bg-amber-50 text-amber-700 border-amber-200';
          const badgeLabel = isTight
            ? 'Tight Peg'
            : a.pegStatus === 'WIDE_SPREAD'
            ? 'Wide Spread'
            : a.pegStatus === 'THIN_POOL'
            ? 'Thin Pool'
            : 'Moderate Spread';

          return (
            <div
              key={a.mint}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between gap-4 hover:border-slate-300 transition"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-extrabold text-slate-900">{a.symbol}</span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                        {a.underlying}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {a.name} · {a.issuer}
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full border text-[11px] font-bold shrink-0 ${badgeStyle}`}>
                    {badgeLabel}
                  </span>
                </div>

                {/* DEX vs Reference Price Comparison */}
                <div className="mt-4 grid grid-cols-3 gap-2.5 bg-slate-50 rounded-xl p-3 border border-slate-100">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Solana DEX
                    </div>
                    <div className="text-sm font-mono font-bold text-slate-900 mt-0.5">
                      {fmtPrice(a.dexPriceUsd)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      CG Reference
                    </div>
                    <div className="text-sm font-mono font-bold text-slate-700 mt-0.5">
                      {fmtPrice(a.refPriceUsd)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Peg Spread
                    </div>
                    <div
                      className={`text-sm font-mono font-extrabold mt-0.5 ${
                        isTight
                          ? 'text-emerald-600'
                          : isAlert
                          ? 'text-rose-600'
                          : 'text-amber-600'
                      }`}
                    >
                      {a.spreadPct === null
                        ? '—'
                        : `${a.spreadPct > 0 ? '+' : ''}${a.spreadPct.toFixed(2)}%`}
                    </div>
                  </div>
                </div>

                {/* Liquidity + Slippage + Verdict */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 font-mono">
                  <span>Pool Liq: <strong className="text-slate-900">{fmtCompact(a.liquidityUsd)}</strong></span>
                  <span>24h Vol: <strong className="text-slate-900">{fmtCompact(a.volume24hUsd)}</strong></span>
                  <span>
                    $1k Slip:{' '}
                    <strong className="text-slate-900">
                      {a.estSlippage1kPct !== null ? `~${a.estSlippage1kPct}%` : '—'}
                    </strong>
                  </span>
                </div>

                <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">
                  {a.plainVerdict}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                <button
                  onClick={() => onInspectToken(a.mint)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
                >
                  Full SafeCheck <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onCreateBlink({ mint: a.mint, symbol: a.symbol })}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" /> SafePay Blink
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
