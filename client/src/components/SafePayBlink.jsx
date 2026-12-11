import React, { useEffect, useState } from 'react';
import { Zap, Copy, Check, ShieldCheck, ShieldAlert, ExternalLink, Terminal } from 'lucide-react';

export default function SafePayBlink({ initialToken, connectedAddress, onConnectWallet }) {
  const [recipient, setRecipient] = useState(
    connectedAddress || 'H8PsLwNPETi7ZYaeNSMifp38vSHJxd9mavkt7sSCa32y'
  );
  const [usd, setUsd] = useState('10');
  const [label, setLabel] = useState(
    initialToken ? `SafePay · ${initialToken.symbol} Checked` : 'VouchSol Verified Coffee Tip'
  );
  const [network, setNetwork] = useState('devnet');
  const [checkMint, setCheckMint] = useState(initialToken?.mint || '');
  const [actionCard, setActionCard] = useState(null);
  const [loadingCard, setLoadingCard] = useState(false);
  const [txResult, setTxResult] = useState(null);
  const [buildingTx, setBuildingTx] = useState(false);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (initialToken) {
      setCheckMint(initialToken.mint);
      setLabel(`SafePay · ${initialToken.symbol} Checked`);
    }
  }, [initialToken]);

  const fetchPreview = async () => {
    setLoadingCard(true);
    setErr('');
    setTxResult(null);
    try {
      const qs = new URLSearchParams({
        recipient: recipient.trim(),
        usd: String(Number(usd) || 10),
        network,
        label: label.trim() || 'VouchSol SafePay',
      });
      if (checkMint.trim()) qs.set('mint', checkMint.trim());
      const res = await fetch(`/api/actions/safepay?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load Solana Action');
      setActionCard(data);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoadingCard(false);
    }
  };

  useEffect(() => {
    fetchPreview();
  }, [network, checkMint]);

  const actionUrl = `${window.location.origin}/api/actions/safepay?recipient=${encodeURIComponent(
    recipient.trim()
  )}&usd=${encodeURIComponent(usd)}&network=${network}&label=${encodeURIComponent(label)}${
    checkMint.trim() ? `&mint=${encodeURIComponent(checkMint.trim())}` : ''
  }`;

  const dialBlinkUrl = `https://dial.to/?action=solana-action:${encodeURIComponent(actionUrl)}`;

  const copyBlink = () => {
    navigator.clipboard?.writeText(actionUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const buildRealTx = async (overrideUsd) => {
    setBuildingTx(true);
    setErr('');
    try {
      const payer = connectedAddress || '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
      const amt = overrideUsd || Number(usd) || 10;
      const res = await fetch('/api/actions/safepay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account: payer,
          recipient: recipient.trim(),
          usd: amt,
          network,
          label: label.trim() || 'VouchSol SafePay',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Transaction build failed');
      setTxResult({ ...data, payer });
    } catch (e) {
      setErr(e.message);
    } finally {
      setBuildingTx(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Builder Form */}
      <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
            <Zap className="w-3.5 h-3.5" /> Solana Actions v2.1 / Blinks
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 mt-2">Create a SafePay Blink</h2>
          <p className="text-sm text-slate-600 mt-1">
            Generate a shareable Solana payment link that locks live USD-to-SOL rates via CoinGecko API and embeds an on-chain Memo receipt.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Recipient Solana Wallet</label>
            <input
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">USD Amount ($)</label>
              <input
                type="number"
                min="1"
                max="10000"
                value={usd}
                onChange={(e) => setUsd(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Solana Network</label>
              <select
                value={network}
                onChange={(e) => setNetwork(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-sm font-medium focus:bg-white"
              >
                <option value="devnet">Devnet (Safe Demo)</option>
                <option value="mainnet">Mainnet-Beta</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Label (On-Chain Memo)</label>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Optional Token Safety Gate (Mint Address — blocks Blink if High Risk)
            </label>
            <input
              value={checkMint}
              onChange={(e) => setCheckMint(e.target.value)}
              placeholder="Optional Solana token mint to safety-gate..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={fetchPreview}
              disabled={loadingCard}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
            >
              {loadingCard ? 'Refreshing Rate...' : 'Refresh Live Blink Quote'}
            </button>
            <button
              onClick={copyBlink}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied Action URL' : 'Copy Solana Action URL'}
            </button>
          </div>
        </div>
      </div>

      {/* Live Blink Preview + Real Tx Builder */}
      <div className="lg:col-span-6 space-y-4">
        {err && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-700">
            {err}
          </div>
        )}

        {actionCard && (
          <div className="bg-slate-950 text-white rounded-2xl p-6 shadow-md border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img src="/vouchsol-icon.svg" alt="VouchSol" className="w-9 h-9 rounded-xl" />
                <div>
                  <div className="text-[11px] font-mono text-emerald-400">SOLANA BLINK PREVIEW</div>
                  <div className="text-sm font-bold">{actionCard.title}</div>
                </div>
              </div>
              {actionCard.disabled ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                  <ShieldAlert className="w-3.5 h-3.5" /> BLOCKED
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  <ShieldCheck className="w-3.5 h-3.5" /> VERIFIED
                </span>
              )}
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{actionCard.description}</p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                disabled={actionCard.disabled || buildingTx}
                onClick={() => buildRealTx(Number(usd) || 10)}
                className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-bold text-xs transition cursor-pointer"
              >
                {buildingTx ? 'Building Solana Tx...' : actionCard.label}
              </button>
              <a
                href={dialBlinkUrl}
                target="_blank"
                rel="noreferrer"
                className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
              >
                Open in dial.to <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="text-[11px] text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800">
              <span>Manifest: /actions.json (v2.1.3)</span>
              {!connectedAddress && (
                <button
                  onClick={onConnectWallet}
                  className="text-emerald-400 hover:underline cursor-pointer"
                >
                  Connect wallet to use your payer address
                </button>
              )}
            </div>
          </div>
        )}

        {txResult && (
          <div className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-xs space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
              <Terminal className="w-4 h-4" /> Real Unsigned Solana Transaction Built!
            </div>
            <p className="text-xs text-slate-600">{txResult.message}</p>
            <div className="rounded-xl bg-slate-900 text-emerald-300 p-3 font-mono text-[11px] space-y-1 overflow-x-auto">
              <div>Network: {txResult.meta?.network}</div>
              <div>Lamports: {txResult.meta?.lamports?.toLocaleString()}</div>
              <div>On-Chain Memo: {txResult.meta?.memoText}</div>
              <div className="truncate">Base64 Tx: {txResult.transaction?.slice(0, 72)}...</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
