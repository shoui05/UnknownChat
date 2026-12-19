import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DailyAnalyticsBucket, FeatureToggles } from '../../shared/types';

export async function adminFetch<T>(path: string, secret: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'x-admin-secret': secret,
      ...(init?.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export function formatClock(ts: number): string {
  return new Date(ts).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRemaining(until: number, now: number): string | null {
  const ms = until - now;
  if (ms <= 0) return null;
  const mins = Math.ceil(ms / 60000);
  if (mins >= 60) return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  return `${mins}m`;
}

export function formatUptime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

export function formatNum(n: number): string {
  return n.toLocaleString();
}

export function formatDurationSec(sec: number): string {
  const s = Math.round(sec);
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  if (s >= 60) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${s}s`;
}

export function pickLabels(days: DailyAnalyticsBucket[]): string[] {
  if (days.length === 0) return ['—'];
  const picks = [0, 0.25, 0.5, 0.75, 1].map((f) =>
    days[Math.round(f * (days.length - 1))]?.date.slice(5),
  );
  return Array.from(new Set(picks.filter(Boolean))) as string[];
}

export const AreaChart: React.FC<{
  values: number[];
  labels: string[];
  color?: string;
  height?: number;
}> = ({ values, labels, color = '#5decc0', height = 150 }) => {
  const safe = values.length > 0 ? values : [0];
  const max = Math.max(1, ...safe);
  const total = safe.reduce((a, b) => a + b, 0);
  const avg = total / safe.length;
  const w = 600;
  const top = 14;
  const bottom = 142;
  const stepX = safe.length > 1 ? w / (safe.length - 1) : w;
  const pts = safe.map((v, i) => {
    const x = safe.length === 1 ? w / 2 : i * stepX;
    const y = bottom - (v / max) * (bottom - top);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const linePath = `M ${pts.join(' L ')}`;
  const areaPath = `${linePath} L ${w},${bottom} L 0,${bottom} Z`;
  const gradId = useMemo(() => `uc-grad-${Math.random().toString(36).slice(2, 8)}`, []);

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
        <span>
          Peak <strong className="font-mono-code text-slate-200">{formatNum(max)}</strong>
        </span>
        <span>
          Avg <strong className="font-mono-code text-slate-200">{avg.toFixed(1)}</strong>
        </span>
        <span>
          Total <strong className="font-mono-code text-slate-200">{formatNum(total)}</strong>
        </span>
      </div>
      <svg viewBox={`0 0 ${w} 160`} style={{ height }} className="w-full overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line
            key={f}
            x1="0"
            x2={w}
            y1={bottom - f * (bottom - top)}
            y2={bottom - f * (bottom - top)}
            stroke="rgba(255,255,255,0.06)"
            strokeDasharray="4 6"
          />
        ))}
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="2.4"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx={safe.length === 1 ? w / 2 : (safe.length - 1) * stepX}
          cy={bottom - (safe[safe.length - 1] / max) * (bottom - top)}
          r="4"
          fill={color}
          stroke="#06070e"
          strokeWidth="2"
        />
      </svg>
      <div className="mt-1 flex justify-between gap-1 font-mono-code text-[10px] text-slate-500">
        {labels.map((label, i) => (
          <span key={`${label}_${i}`}>{label}</span>
        ))}
      </div>
    </div>
  );
};

export const Sparkline: React.FC<{ values: number[]; color?: string }> = ({
  values,
  color = '#5decc0',
}) => {
  const safe = values.length > 0 ? values : [0];
  const max = Math.max(1, ...safe);
  const w = 100;
  const h = 28;
  const stepX = safe.length > 1 ? w / (safe.length - 1) : w;
  const pts = safe.map((v, i) => `${(i * stepX).toFixed(1)},${(h - (v / max) * (h - 4)).toFixed(1)}`);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-7 w-20" preserveAspectRatio="none">
      <polyline
        points={pts.join(' ')}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
};

export const Pagination: React.FC<{
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
  total: number;
  pageSize: number;
}> = ({ page, pageCount, onChange, total, pageSize }) => {
  if (total <= pageSize) return null;
  const from = page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
      <span className="font-mono-code">
        {from}–{to} of {total}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, page - 1))}
          disabled={page === 0}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.08] disabled:opacity-35"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="min-w-[64px] text-center font-mono-code">
          {page + 1} / {pageCount}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(pageCount - 1, page + 1))}
          disabled={page >= pageCount - 1}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.08] disabled:opacity-35"
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export const SectionCard: React.FC<{
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, icon, right, children, className = '' }) => (
  <section className={`uc-panel p-4 sm:p-5 ${className}`}>
    <div className="flex flex-wrap items-center gap-2">
      {icon && <span className="text-mint-300">{icon}</span>}
      <div className="min-w-0">
        <h2 className="uc-display text-base font-bold text-white">{title}</h2>
        {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
      </div>
      {right && <div className="ml-auto flex flex-wrap items-center gap-2">{right}</div>}
    </div>
    <div className="mt-3.5">{children}</div>
  </section>
);

export const KpiCard: React.FC<{
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: string;
  spark?: number[];
}> = ({ label, value, hint, icon: Icon, tone = 'text-mint-300', spark }) => (
  <div className="uc-panel-soft animate-fade-up p-4">
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
      <Icon className={`h-4 w-4 shrink-0 ${tone}`} />
    </div>
    <div className="mt-2 flex items-end justify-between gap-2">
      <p className="font-mono-code text-2xl font-extrabold leading-none text-white">{value}</p>
      {spark && spark.length > 1 && <Sparkline values={spark} />}
    </div>
    {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
  </div>
);

export const FEATURE_META: Array<{ key: keyof FeatureToggles; label: string; desc: string }> = [
  {
    key: 'interestMatching',
    label: 'Interest matching',
    desc: 'Use shared interests to prioritise matches and unlock interest tags.',
  },
  {
    key: 'friendRequests',
    label: 'Friend requests & invites',
    desc: 'Allow users to add each other after 10 messages and send chat invites.',
  },
  {
    key: 'promptCards',
    label: 'Prompt cards',
    desc: 'Icebreaker, Would You Rather and Truth or Dare cards inside chats.',
  },
  {
    key: 'talkAgain',
    label: 'Talk Again',
    desc: 'Let both users mutually return to an ended chat within 60 seconds.',
  },
  {
    key: 'adsEnabled',
    label: 'Sponsored slots',
    desc: 'Show enabled house/sponsored ads on the landing page.',
  },
];

export const EMPTY_AD_DRAFT = { id: '', title: '', description: '', url: '', cta: 'Open', enabled: true };

export const STATE_BADGE: Record<string, string> = {
  chatting: 'border-mint-400/30 bg-mint-400/10 text-mint-300',
  waiting: 'border-amber-400/30 bg-amber-400/10 text-amber-200',
  idle: 'border-white/15 bg-white/[0.05] text-slate-300',
};

export const inputCls =
  'w-full rounded-xl border border-white/10 bg-[#0b0f1c]/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-mint-400/40 focus:outline-none focus:ring-2 focus:ring-mint-400/20';
