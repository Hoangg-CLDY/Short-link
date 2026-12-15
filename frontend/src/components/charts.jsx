import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { EASE_OUT } from '../lib/motion';
import { formatDay, formatNumber } from '../lib/format';
import { useI18n } from '../lib/i18n';

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

// Mốc trên cùng luôn là số chẵn để mốc giữa (max/2) là số nguyên
function niceMax(v) {
  if (v <= 4) return 4;
  const exp = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 4, 6, 8, 10]) if (m * exp >= v && (m * exp) % 2 === 0) return m * exp;
  return 10 * exp;
}

/** Biểu đồ vùng 1 chuỗi: lượt click theo ngày. data = [{ day: 'YYYY-MM-DD', value }] */
export function AreaChart({ data, height = 240 }) {
  const { t, lang } = useI18n();
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const gid = useId().replace(/:/g, '');

  const pad = { top: 14, right: 14, bottom: 28, left: 40 };
  const iw = Math.max(width - pad.left - pad.right, 10);
  const ih = height - pad.top - pad.bottom;
  const maxV = niceMax(Math.max(...data.map((d) => d.value), 0));
  const x = (i) => pad.left + (data.length > 1 ? (i / (data.length - 1)) * iw : iw / 2);
  const y = (v) => pad.top + ih - (v / maxV) * ih;

  const { line, area } = useMemo(() => {
    if (!data.length || !width) return { line: '', area: '' };
    const pts = data.map((d, i) => `${x(i).toFixed(1)},${y(d.value).toFixed(1)}`);
    const l = `M${pts.join('L')}`;
    return { line: l, area: `${l}L${x(data.length - 1).toFixed(1)},${pad.top + ih}L${x(0).toFixed(1)},${pad.top + ih}Z` };
    // x, y phụ thuộc vào width/data/maxV
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, width, maxV, height]);

  const ticks = [0, maxV / 2, maxV];
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(iw / 72))));
  // Đếm ngược từ ngày mới nhất để nhãn cuối không đè lên nhãn trước nó
  const showLabel = (i) => (data.length - 1 - i) % labelEvery === 0;
  const signature = data.map((d) => d.value).join(',');

  const pick = (clientX) => {
    const rect = ref.current.getBoundingClientRect();
    const rel = clientX - rect.left - pad.left;
    const i = Math.round((rel / iw) * (data.length - 1));
    setHover(Math.min(Math.max(i, 0), data.length - 1));
  };
  const onKey = (e) => {
    if (e.key === 'ArrowRight') setHover((h) => Math.min((h ?? -1) + 1, data.length - 1));
    else if (e.key === 'ArrowLeft') setHover((h) => Math.max((h ?? data.length) - 1, 0));
    else if (e.key === 'Escape') setHover(null);
    else return;
    e.preventDefault();
  };

  const total = data.reduce((s, d) => s + d.value, 0);
  const h = hover != null ? data[hover] : null;

  return (
    <div ref={ref} className="relative w-full select-none" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          tabIndex={0}
          aria-label={t('chart.aria', { total: formatNumber(total, lang), days: data.length })}
          onPointerMove={(e) => pick(e.clientX)}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
          className="overflow-visible outline-none"
        >
          <defs>
            <linearGradient id={`fill-${gid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart)" stopOpacity="0.18" />
              <stop offset="100%" stopColor="var(--chart)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={pad.left} x2={pad.left + iw} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth="1" />
              <text x={pad.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-dim text-[11px]">
                {formatNumber(v, lang)}
              </text>
            </g>
          ))}
          {data.map((d, i) =>
            showLabel(i) ? (
              <text key={d.day} x={x(i)} y={height - 8} textAnchor="middle" className="fill-dim text-[11px]">
                {formatDay(d.day, lang)}
              </text>
            ) : null,
          )}
          <motion.path
            key={`a-${signature}-${width}`}
            d={area}
            fill={`url(#fill-${gid})`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.25 }}
          />
          <motion.path
            key={`l-${signature}-${width}`}
            d={line}
            fill="none"
            stroke="var(--chart)"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.9, ease: EASE_OUT }}
          />
          {h && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + ih} stroke="var(--line-strong)" strokeWidth="1" />
              <circle cx={x(hover)} cy={y(h.value)} r="5" fill="var(--chart)" stroke="var(--surface)" strokeWidth="2" />
            </g>
          )}
        </svg>
      )}
      {h && (
        <div
          className="pointer-events-none absolute z-10 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-pop"
          style={{
            left: Math.min(Math.max(x(hover) - 70, 0), width - 140),
            top: Math.max(y(h.value) - 64, 0),
            width: 140,
          }}
        >
          <p className="text-dim">{formatDay(h.day, lang, true)}</p>
          <p className="mt-0.5 font-semibold text-fg">{t('chart.clicks', { n: formatNumber(h.value, lang) })}</p>
        </div>
      )}
    </div>
  );
}

/** Danh sách thanh ngang xếp hạng (1 màu), gộp phần dư vào "Khác". */
export function BarList({ items, limit = 6 }) {
  const { t, lang } = useI18n();
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const top = sorted.slice(0, limit);
  const rest = sorted.slice(limit).reduce((s, d) => s + d.value, 0);
  if (rest > 0) top.push({ label: t('chart.other'), value: rest });
  const total = sorted.reduce((s, d) => s + d.value, 0) || 1;
  const max = Math.max(...top.map((d) => d.value), 1);

  if (!sorted.length) return <p className="py-6 text-center text-sm text-dim">{t('chart.noData')}</p>;

  return (
    <ul className="flex flex-col gap-3">
      {top.map((d, i) => {
        const pct = Math.round((d.value / total) * 100);
        return (
          <li key={d.label} title={`${d.label}: ${formatNumber(d.value, lang)} (${pct}%)`}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate text-fg">{d.label}</span>
              <span className="shrink-0 tabular-nums">
                <span className="font-semibold text-fg">{formatNumber(d.value, lang)}</span>
                <span className="ml-1.5 text-xs text-dim">{pct}%</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-surface-2">
              <motion.div
                className="h-full origin-left rounded-full bg-chart"
                style={{ width: `${(d.value / max) * 100}%` }}
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true, amount: 0.6 }}
                transition={{ duration: 0.7, ease: EASE_OUT, delay: i * 0.05 }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
