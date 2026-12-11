import React, { useState } from 'react';
import { Wallet, ShieldCheck, AlertTriangle, ShieldAlert, Search, ExternalLink } from 'lucide-react';

const DEMO_WALLETS = [
  { label: 'Solana Ecosystem Wallet', address: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM' },
  { label: 'Active DeFi Trader', address: 'H8PsLwNPETi7ZYaeNSMifp38vSHJxd9mavkt7sSCa32y' },
];

function fmtUsd(v) {
  const n = Number(v || 0);
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(2)}K`;
  return `$${n.toFixed(2)}`;
}

export default function WalletCompanion({
  walletReport,
  loading,
  error,
  connectedAddress,
  onConnectWallet,
  onScanWallet,
  onInspectToken,
}) {
  const [inputAddr, setInputAddr] = useState(connectedAddress || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (inputAddr.trim()) onScanWallet(inputAddr.trim());
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">Solana Wallet Health Check</h2>
            <p className="text-sm text-slate-600 mt-1">
              Connect Phantom/Solflare or paste any Solana wallet to value holdings live via CoinGecko API and spot illiquid or dusty tokens.
            </p>
          </div>
          <button
            onClick={onConnectWallet}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition shrink-0 cursor-pointer"
          >
            <Wallet className="w-4 h-4" />
            {connectedAddress
              ? `Connected: ${connectedAddress.slice(0, 4)}...${connectedAddress.slice(-4)}`
              : 'Connect Solana Wallet'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={inputAddr}
            onChange={(e) => setInputAddr(e.target.value)}
            placeholder="Paste any Solana mainnet wallet address..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            {loading ? 'Scanning Solana RPC...' : 'Scan Wallet'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">Try live mainnet wallet:</span>
          {DEMO_WALLETS.map((w) => (
            <button
              key={w.address}
              onClick={() => {
                setInputAddr(w.address);
                onScanWallet(w.address);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition cursor-pointer"
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {walletReport && (
        <div className="space-y-5">
          {/* Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <div className="text-xs font-medium text-slate-500">Estimated Portfolio Value</div>
              <div className="text-3xl font-extrabold font-mono text-slate-900 mt-1">
                {fmtUsd(walletReport.totalValueUsd)}
              </div>
              <div className="text-xs text-slate-500 mt-1 font-mono">
                {walletReport.solBalance} SOL · {walletReport.tokenCount} assets
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <div className="text-xs font-medium text-slate-500">Wallet Health Score</div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-3xl font-extrabold text-emerald-700">
                  {walletReport.healthScore}/100
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                  {walletReport.healthVerdict}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {walletReport.flaggedCount} flagged / illiquid token(s)
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between">
              <div className="text-xs font-medium text-slate-500">Solana Mainnet Address</div>
              <div className="font-mono text-xs text-slate-800 break-all mt-1">
                {walletReport.address}
              </div>
              <a
                href={`https://solscan.io/account/${walletReport.address}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-emerald-700 font-semibold mt-2 hover:underline"
              >
                View on Solscan <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Holdings Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Holdings & Token Safety</h3>
              <span className="text-xs text-slate-500">Click any SPL token for full SafeCheck</span>
            </div>
            <div className="divide-y divide-slate-100">
              {walletReport.holdings.map((h) => (
                <div
                  key={h.mint}
                  onClick={() => h.symbol !== 'SOL' && onInspectToken(h.mint)}
                  className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                    h.symbol !== 'SOL' ? 'hover:bg-slate-50 cursor-pointer' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      {h.status === 'SAFE' ? (
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      ) : h.status === 'CAUTION' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-500" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-rose-600" />
                      )}
                      <span className="font-bold text-sm text-slate-900">{h.symbol}</span>
                      <span className="text-xs text-slate-500">{h.name}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{h.note}</div>
                  </div>
                  <div className="flex sm:flex-col items-end justify-between">
                    <span className="font-mono font-bold text-sm text-slate-900">
                      {fmtUsd(h.valueUsd)}
                    </span>
                    <span className="font-mono text-xs text-slate-500">
                      {h.balance} {h.symbol}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
