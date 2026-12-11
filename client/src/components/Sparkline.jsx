import React from 'react';

export default function Sparkline({ ohlcv = [], positive = true }) {
  if (!ohlcv || ohlcv.length < 2) {
    return (
      <div className="h-24 flex items-center justify-center rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-400">
        24h DEX price curve unavailable
      </div>
    );
  }

  const closes = ohlcv.map((d) => Number(d.close || 0));
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const range = max - min || 1;
  const w = 360;
  const h = 86;
  const pad = 6;

  const points = closes.map((val, i) => {
    const x = pad + (i / (closes.length - 1)) * (w - pad * 2);
    const y = h - pad - ((val - min) / range) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = `M ${points.join(' L ')}`;
  const areaPath = `${linePath} L ${(w - pad).toFixed(1)},${h} L ${pad},${h} Z`;
  const stroke = positive ? '#059669' : '#DC2626';
  const fillId = positive ? 'sparkGreen' : 'sparkRed';

  return (
    <div className="rounded-xl bg-slate-50/80 border border-slate-200/70 p-3">
      <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5">
        <span>24h On-Chain Pool Price (Hourly OHLCV)</span>
        <span className="font-mono">
          L: ${min < 0.01 ? min.toPrecision(3) : min.toFixed(4)} · H: ${max < 0.01 ? max.toPrecision(3) : max.toFixed(4)}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-20 overflow-visible">
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${fillId})`} />
        <path d={linePath} fill="none" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
