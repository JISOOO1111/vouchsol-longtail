import React, { useEffect, useState } from 'react';
import {
  Search,
  ShieldCheck,
  Wallet,
  Zap,
  Landmark,
  Flame,
  Sparkles,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import TokenSafeCheck from './components/TokenSafeCheck.jsx';
import WalletCompanion from './components/WalletCompanion.jsx';
import SafePayBlink from './components/SafePayBlink.jsx';
import RwaSafeCheck from './components/RwaSafeCheck.jsx';

const FEATURED_TOKENS = [
  { symbol: 'BONK', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { symbol: 'JUP', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN' },
  { symbol: 'WIF', mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm' },
  { symbol: 'NVDAx', mint: 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh' },
  { symbol: 'USDY', mint: 'A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6' },
];

function fmtCompact(v) {
  const n = Number(v || 0);
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}

export default function App() {
  const [tab, setTab] = useState('token'); // token | wallet | blink
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [pulse, setPulse] = useState(null);
  const [tokenReport, setTokenReport] = useState(null);
  const [tokenLoading, setTokenLoading] = useState(false);
  const [tokenError, setTokenError] = useState('');

  const [walletReport, setWalletReport] = useState(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState('');
  const [connectedAddress, setConnectedAddress] = useState('');
  const [blinkToken, setBlinkToken] = useState(null);
  const [rwaData, setRwaData] = useState(null);
  const [rwaLoading, setRwaLoading] = useState(false);
  const [rwaError, setRwaError] = useState('');

  const loadRwa = async () => {
    setRwaLoading(true);
    setRwaError('');
    try {
      const res = await fetch('/api/rwa');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load Solana RWA board');
      setRwaData(data);
    } catch (e) {
      setRwaError(e.message);
    } finally {
      setRwaLoading(false);
    }
  };

  const loadToken = async (mint) => {
    setTab('token');
    setSearchResults([]);
    setTokenLoading(true);
    setTokenError('');
    try {
      const res = await fetch(`/api/token/${encodeURIComponent(mint)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not inspect token');
      setTokenReport(data);
    } catch (e) {
      setTokenError(e.message);
    } finally {
      setTokenLoading(false);
    }
  };

  const scanWallet = async (address) => {
    setTab('wallet');
    setSearchResults([]);
    setWalletLoading(true);
    setWalletError('');
    try {
      const res = await fetch(`/api/wallet/${encodeURIComponent(address)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Wallet scan failed');
      setWalletReport(data);
    } catch (e) {
      setWalletError(e.message);
    } finally {
      setWalletLoading(false);
    }
  };

  useEffect(() => {
    fetch('/api/pulse')
      .then((r) => r.json())
      .then((d) => setPulse(d))
      .catch(() => {});
    loadToken(FEATURED_TOKENS[0].mint);
    loadRwa();
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setTokenError('');
    setSearchResults([]);
    setTokenLoading(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Search failed');
      if (data.kind === 'token') {
        await loadToken(data.address);
      } else if (data.kind === 'wallet') {
        setTokenLoading(false);
        await scanWallet(data.address);
      } else if (data.results?.length === 1) {
        await loadToken(data.results[0].mint);
      } else if (data.results?.length > 1) {
        setSearchResults(data.results);
        setTokenLoading(false);
      } else {
        setTokenError(`No Solana token pools found for "${q}". Try pasting a mint address.`);
        setTokenLoading(false);
      }
    } catch (err) {
      setTokenError(err.message);
      setTokenLoading(false);
    }
  };

  const connectWallet = async () => {
    try {
      const provider = window.solana || window.phantom?.solana || window.solflare;
      if (!provider) {
        alert(
          'No Solana browser wallet detected (Phantom/Solflare). You can still paste any Solana wallet address or click a demo wallet in the Wallet Health tab!'
        );
        setTab('wallet');
        return;
      }
      const resp = await provider.connect();
      const addr = resp.publicKey.toString();
      setConnectedAddress(addr);
      scanWallet(addr);
    } catch (e) {
      setWalletError(e.message || 'Wallet connection cancelled');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB]">
      {/* Top Nav */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img src="/vouchsol-icon.svg" alt="VouchSol" className="w-9 h-9 rounded-xl shadow-xs" />
            <div>
              <div className="text-base font-extrabold tracking-tight text-slate-900 leading-none">
                VouchSol
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Solana Consumer Safety & SafePay
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {pulse?.solPrice?.usd && (
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-xs font-mono">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="font-bold text-slate-800">SOL ${pulse.solPrice.usd.toFixed(2)}</span>
                <span
                  className={
                    pulse.solPrice.usd_24h_change >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }
                >
                  {pulse.solPrice.usd_24h_change >= 0 ? '+' : ''}
                  {pulse.solPrice.usd_24h_change?.toFixed(1)}%
                </span>
              </div>
            )}
            <button
              onClick={connectWallet}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-400" />
              {connectedAddress
                ? `${connectedAddress.slice(0, 4)}...${connectedAddress.slice(-4)}`
                : 'Connect Wallet'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-7 space-y-6">
        {/* Hero Search */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-xs">
          <div className="max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Check any Solana token before you buy or pay.
            </h1>
            <p className="text-sm text-slate-600 mt-1.5">
              Plain-English safety verdicts, slippage impact, wallet health scans, and live-rate SafePay Blinks — backed by real-time CoinGecko Analyst on-chain data.
            </p>
          </div>

          <form onSubmit={handleSearch} className="mt-5 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search token (BONK, JUP, WIF) or paste any Solana mint / wallet address..."
                className="w-full pl-11 pr-4 py-3 rounded-2xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={tokenLoading}
              className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {tokenLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              Check Now
            </button>
          </form>

          {/* Quick Chips */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400 font-medium">Quick check:</span>
            {FEATURED_TOKENS.map((t) => (
              <button
                key={t.mint}
                onClick={() => loadToken(t.mint)}
                className={`px-3 py-1 rounded-full border font-semibold transition cursor-pointer ${
                  tokenReport?.mint === t.mint && tab === 'token'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {t.symbol}
              </button>
            ))}
          </div>

          {/* Search Disambiguation Dropdown */}
          {searchResults.length > 0 && (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
              <div className="text-xs font-bold text-slate-500 px-2">Select a Solana token:</div>
              {searchResults.map((r) => (
                <button
                  key={r.mint}
                  onClick={() => loadToken(r.mint)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200/70 text-left text-xs transition cursor-pointer"
                >
                  <div>
                    <span className="font-bold text-slate-900">{r.symbol}</span>{' '}
                    <span className="text-slate-500">({r.poolName})</span>
                  </div>
                  <div className="font-mono text-slate-700">
                    Liq {fmtCompact(r.liquidityUsd)} · Vol {fmtCompact(r.volume24hUsd)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* 4 Clean Consumer Tabs */}
        <nav className="flex flex-wrap items-center gap-2 bg-white p-1.5 rounded-2xl border border-slate-200/80 w-fit shadow-xs">
          {[
            { id: 'token', label: 'Token SafeCheck', icon: ShieldCheck },
            { id: 'rwa', label: 'Stocks & RWA', icon: Landmark },
            { id: 'wallet', label: 'Wallet Health', icon: Wallet },
            { id: 'blink', label: 'SafePay Blink', icon: Zap },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-emerald-400' : ''}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Tab Content */}
        {tab === 'token' && (
          <>
            {tokenError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">
                {tokenError}
              </div>
            )}
            {tokenLoading && !tokenReport && (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 text-sm flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                Running live CoinGecko on-chain safety checks...
              </div>
            )}
            <TokenSafeCheck
              report={tokenReport}
              onCreateBlink={(rep) => {
                setBlinkToken(rep);
                setTab('blink');
              }}
            />
          </>
        )}

        {tab === 'rwa' && (
          <RwaSafeCheck
            data={rwaData}
            loading={rwaLoading}
            error={rwaError}
            onRefresh={loadRwa}
            onInspectToken={(mint) => loadToken(mint)}
            onCreateBlink={(rep) => {
              setBlinkToken(rep);
              setTab('blink');
            }}
          />
        )}

        {tab === 'wallet' && (
          <WalletCompanion
            walletReport={walletReport}
            loading={walletLoading}
            error={walletError}
            connectedAddress={connectedAddress}
            onConnectWallet={connectWallet}
            onScanWallet={scanWallet}
            onInspectToken={(mint) => loadToken(mint)}
          />
        )}

        {tab === 'blink' && (
          <SafePayBlink
            initialToken={blinkToken}
            connectedAddress={connectedAddress}
            onConnectWallet={connectWallet}
          />
        )}

        {/* Live Long-Tail Discovery Strip (Trending + Analyst Megafilter) */}
        {pulse && (pulse.trending?.length > 0 || pulse.megafilter?.length > 0) && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-3">
                <Flame className="w-4 h-4 text-orange-500" /> Trending Long-Tail on Solana
              </div>
              <div className="space-y-2">
                {pulse.trending.slice(0, 5).map((p) => (
                  <button
                    key={p.mint}
                    onClick={() => loadToken(p.mint)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-100 text-xs transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{p.symbol}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          p.quickHint === 'liquid'
                            ? 'bg-emerald-100 text-emerald-700'
                            : p.quickHint === 'moderate'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {p.quickHint}
                      </span>
                    </div>
                    <div className="font-mono text-slate-600">
                      Liq {fmtCompact(p.liquidityUsd)} ·{' '}
                      <span className={p.change24h >= 0 ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                        {p.change24h >= 0 ? '+' : ''}
                        {p.change24h.toFixed(1)}%
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-3">
                <Sparkles className="w-4 h-4 text-emerald-600" /> Analyst Megafilter · Top 24h Volume
              </div>
              <div className="space-y-2">
                {pulse.megafilter.slice(0, 5).map((p) => (
                  <button
                    key={p.mint}
                    onClick={() => loadToken(p.mint)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-100 text-xs transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{p.symbol}</span>
                      <span className="text-[11px] text-slate-400">{p.poolName}</span>
                    </div>
                    <div className="font-mono text-slate-700 font-semibold">
                      Vol {fmtCompact(p.volume24hUsd)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Official CoinGecko + GeckoTerminal Attribution Footer */}
      <footer className="border-t border-slate-200 bg-white mt-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            <span className="font-bold text-slate-800">VouchSol</span> · Built for the Long Tail Solana Hackathon (Consumer Apps)
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="https://www.coingecko.com/en/api?utm_source=vouchsol&utm_medium=referral"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
            >
              Price &amp; market data powered by CoinGecko <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://www.geckoterminal.com?utm_source=vouchsol&utm_medium=referral"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:underline"
            >
              On-chain data provided by GeckoTerminal <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
