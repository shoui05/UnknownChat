import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  Activity,
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  History,
  Lock,
  LogOut,
  Megaphone,
  MessageSquare,
  Power,
  Radio,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Square,
  Users,
  Zap,
} from 'lucide-react';
import type {
  AdminDashboardSnapshot,
  AdminMetricSample,
  AdminRoomSummary,
  ModerationReportSummary,
} from '../../shared/types';

const SECRET_STORAGE_KEY = 'uc_admin_secret_v1';

async function adminFetch<T>(
  path: string,
  secret: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'x-admin-secret': secret,
      ...(init?.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function formatClock(timestamp: number): string {
  return new Date(timestamp).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRemaining(until: number, now: number): string | null {
  const ms = until - now;
  if (ms <= 0) return null;
  const totalMinutes = Math.ceil(ms / 60000);
  if (totalMinutes >= 60) {
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${h}h ${m}m`;
  }
  return `${totalMinutes}m`;
}

function formatUptime(totalSec: number): string {
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${totalSec % 60}s`;
}

function formatAge(createdAt: number, now: number): string {
  const sec = Math.max(0, Math.floor((now - createdAt) / 1000));
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m ${sec % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

function formatTimeAgo(timestamp: number, now: number): string {
  const sec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (sec < 10) return 'just now';
  if (sec < 60) return `${sec}s ago`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return formatClock(timestamp);
}

const CHART_W = 320;
const CHART_H = 76;

function buildLinePath(values: number[], max: number): string {
  if (values.length === 0) return '';
  const step = values.length > 1 ? CHART_W / (values.length - 1) : 0;
  return values
    .map((v, i) => {
      const x = i * step;
      const y = CHART_H - 4 - (v / max) * (CHART_H - 10);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

function TrafficChart({ samples }: { samples: AdminMetricSample[] }) {
  const safe = samples.slice(-90);
  const online = safe.map((s) => s.online);
  const chats = safe.map((s) => s.activeChats);
  const queue = safe.map((s) => s.waiting);
  const max = Math.max(1, ...online, ...chats, ...queue);
  const onlinePath = buildLinePath(online, max);
  const chatsPath = buildLinePath(chats, max);
  const queuePath = buildLinePath(queue, max);
  const areaPath =
    online.length > 1 ? `${onlinePath} L ${CHART_W} ${CHART_H} L 0 ${CHART_H} Z` : '';

  const latest = safe[safe.length - 1];
  const peakOnline = Math.max(0, ...online);

  return (
    <div className="animate-fade-up rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Activity className="h-4 w-4 text-emerald-300" />
        <h2 className="text-base font-bold text-white">Traffic — last 15 minutes</h2>
        <div className="ml-auto flex items-center gap-3 text-[11px] font-semibold text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> Online
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-cyan-400" /> Chats
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-400" /> Queue
          </span>
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-white/[0.07] bg-slate-950/50 p-2">
        {safe.length < 2 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            Collecting traffic samples — chart appears after a few seconds.
          </p>
        ) : (
          <svg
            viewBox={`0 0 ${CHART_W} ${CHART_H}`}
            preserveAspectRatio="none"
            className="h-24 w-full overflow-visible"
            role="img"
            aria-label="Online users and active chats over time"
          >
            <defs>
              <linearGradient id="ucOnlineFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34d399" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
              </linearGradient>
            </defs>
            <line x1="0" y1={CHART_H / 2} x2={CHART_W} y2={CHART_H / 2} stroke="rgba(148,163,184,0.12)" strokeWidth="1" strokeDasharray="3 4" />
            {areaPath && <path d={areaPath} fill="url(#ucOnlineFill)" />}
            <path d={queuePath} fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
            <path d={chatsPath} fill="none" stroke="#22d3ee" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
            <path d={onlinePath} fill="none" stroke="#34d399" strokeWidth="2.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
        )}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-2 py-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Now online</p>
          <p className="font-mono-code text-lg font-extrabold text-emerald-300">
            {latest?.online ?? 0}
          </p>
        </div>
        <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-2 py-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Peak online</p>
          <p className="font-mono-code text-lg font-extrabold text-white">{peakOnline}</p>
        </div>
        <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-2 py-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Samples</p>
          <p className="font-mono-code text-lg font-extrabold text-slate-300">
            {safe.length}
          </p>
        </div>
      </div>
    </div>
  );
}

export const AdminDashboard: React.FC = () => {
  const [secretInput, setSecretInput] = useState('');
  const [secret, setSecret] = useState<string | null>(() =>
    sessionStorage.getItem(SECRET_STORAGE_KEY),
  );
  const [snapshot, setSnapshot] = useState<AdminDashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveAlert, setLiveAlert] = useState<ModerationReportSummary | null>(null);
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [configDraft, setConfigDraft] = useState({ maintenanceMode: false, announcement: '' });
  const [configSaved, setConfigSaved] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [socketReady, setSocketReady] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const unlocked = Boolean(snapshot);

  const applySnapshot = useCallback((next: AdminDashboardSnapshot) => {
    setSnapshot(next);
  }, []);

  const refresh = useCallback(
    async (showSpinner = true) => {
      if (!secret) return;
      if (showSpinner) setRefreshing(true);
      try {
        const next = await adminFetch<AdminDashboardSnapshot>('/api/admin/snapshot', secret);
        applySnapshot(next);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to refresh dashboard.');
      } finally {
        if (showSpinner) setRefreshing(false);
      }
    },
    [secret, applySnapshot],
  );

  // Initial sign-in with stored secret
  useEffect(() => {
    if (!secret) return;
    let cancelled = false;
    setLoading(true);
    adminFetch<AdminDashboardSnapshot>('/api/admin/snapshot', secret)
      .then((next) => {
        if (cancelled) return;
        setSnapshot(next);
        setConfigDraft(next.config);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        sessionStorage.removeItem(SECRET_STORAGE_KEY);
        setSecret(null);
        setError(err instanceof Error ? err.message : 'Sign-in failed.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [secret]);

  // Live admin socket subscription while signed in
  useEffect(() => {
    if (!unlocked || !secret) return;
    const socket = io('/', { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('admin:subscribe', { secret });
    });

    socket.on('admin:subscribed', () => {
      setSocketReady(true);
    });

    socket.on('disconnect', () => {
      setSocketReady(false);
    });

    socket.on('admin:report_alert', (report: ModerationReportSummary) => {
      setLiveAlert(report);
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              reports: [report, ...prev.reports.filter((r) => r.id !== report.id)],
              moderation: {
                ...prev.moderation,
                activeReports: prev.moderation.activeReports + 1,
                unresolvedReports: prev.moderation.unresolvedReports + 1,
              },
            }
          : prev,
      );
    });

    socket.on('stats:update', (stats: AdminDashboardSnapshot['stats']) => {
      setSnapshot((prev) => (prev ? { ...prev, stats } : prev));
    });

    socket.on('site:config', (config: AdminDashboardSnapshot['config']) => {
      setSnapshot((prev) => (prev ? { ...prev, config } : prev));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [unlocked, secret]);

  // Periodic refresh + clock tick
  useEffect(() => {
    if (!unlocked) return;
    const clock = window.setInterval(() => setNow(Date.now()), 10000);
    const poll = window.setInterval(() => {
      void refresh(false);
    }, 15000);
    return () => {
      window.clearInterval(clock);
      window.clearInterval(poll);
    };
  }, [unlocked, refresh]);

  // Auto-hide live alert toast
  useEffect(() => {
    if (!liveAlert) return;
    const timer = window.setTimeout(() => setLiveAlert(null), 8000);
    return () => window.clearTimeout(timer);
  }, [liveAlert]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const candidate = secretInput.trim();
    if (!candidate) return;
    setLoading(true);
    setError(null);
    try {
      const next = await adminFetch<AdminDashboardSnapshot>('/api/admin/snapshot', candidate);
      sessionStorage.setItem(SECRET_STORAGE_KEY, candidate);
      setSecret(candidate);
      setSnapshot(next);
      setConfigDraft(next.config);
      setSecretInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(SECRET_STORAGE_KEY);
    socketRef.current?.disconnect();
    setSecret(null);
    setSnapshot(null);
    setSocketReady(false);
    setLiveAlert(null);
    setExpandedReportId(null);
    setError(null);
  };

  const handleSaveConfig = async () => {
    if (!secret) return;
    setBusyKey('config');
    try {
      const next = await adminFetch<AdminDashboardSnapshot>('/api/admin/config', secret, {
        method: 'POST',
        body: JSON.stringify(configDraft),
      });
      applySnapshot(next);
      setConfigDraft(next.config);
      setConfigSaved(true);
      window.setTimeout(() => setConfigSaved(false), 2500);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update site config.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleResolveReport = async (id: string) => {
    if (!secret) return;
    setBusyKey(`report_${id}`);
    try {
      const next = await adminFetch<AdminDashboardSnapshot>(
        `/api/admin/reports/${encodeURIComponent(id)}/resolve`,
        secret,
        { method: 'POST' },
      );
      applySnapshot(next);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resolve report.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleUserAction = async (anonId: string, action: string) => {
    if (!secret) return;
    setBusyKey(`user_${anonId}_${action}`);
    try {
      const next = await adminFetch<AdminDashboardSnapshot>(
        `/api/admin/users/${encodeURIComponent(anonId)}/action`,
        secret,
        { method: 'POST', body: JSON.stringify({ action }) },
      );
      applySnapshot(next);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply user action.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleEndRoom = async (roomId: string) => {
    if (!secret) return;
    setBusyKey(`room_${roomId}`);
    try {
      const next = await adminFetch<AdminDashboardSnapshot>(
        `/api/admin/rooms/${encodeURIComponent(roomId)}/end`,
        secret,
        { method: 'POST' },
      );
      applySnapshot(next);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to end chat.');
    } finally {
      setBusyKey(null);
    }
  };

  // ---------- Sign-in screen ----------
  if (!unlocked) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#07090f] px-4 text-slate-100">
        <div className="animate-fade-up w-full max-w-md rounded-3xl border border-white/12 bg-slate-900/80 p-6 shadow-2xl backdrop-blur-2xl sm:p-8">
          <div className="flex items-center gap-3">
            <div className="animate-float-soft flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-300">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-white">UnknownChat Admin</h1>
              <p className="text-xs text-slate-400">
                Moderation dashboard · protected by ADMIN_SECRET
              </p>
            </div>
          </div>

          {error && (
            <div className="animate-fade-in mt-4 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-sm text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
              Admin Password
            </label>
            <input
              type="password"
              value={secretInput}
              onChange={(e) => setSecretInput(e.target.value)}
              placeholder="Enter ADMIN_SECRET"
              autoFocus
              className="w-full rounded-xl border border-white/12 bg-slate-950/80 px-4 py-3 text-base text-white placeholder-slate-500 focus:border-emerald-400/40 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
            <button
              type="submit"
              disabled={loading || !secretInput.trim()}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-3 text-base font-extrabold text-slate-950 transition hover:from-emerald-400 hover:to-teal-400 active:scale-[0.98] disabled:opacity-50"
            >
              <Lock className="h-4 w-4" />
              <span>{loading ? 'Verifying...' : 'Sign In'}</span>
            </button>
          </form>

          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Set <code className="rounded bg-white/10 px-1 py-0.5 text-slate-300">ADMIN_SECRET</code>{' '}
            in Render → Environment Variables. Without it, admin endpoints stay disabled.
          </p>
        </div>
      </div>
    );
  }

  const data = snapshot!;
  const statCards = [
    { label: 'Online Users', value: data.stats.onlineUsers, icon: Users, tone: 'text-emerald-300' },
    {
      label: 'Active Chats',
      value: data.stats.activeChats,
      icon: MessageSquare,
      tone: 'text-cyan-300',
    },
    { label: 'In Queue', value: data.stats.waitingInQueue, icon: Clock, tone: 'text-sky-300' },
    {
      label: 'Unresolved Reports',
      value: data.moderation.unresolvedReports,
      icon: ShieldAlert,
      tone: 'text-rose-300',
    },
    {
      label: 'Quiet Zone Active',
      value: data.moderation.quietZoneActiveCount,
      icon: Clock,
      tone: 'text-amber-300',
    },
    { label: 'Banned Users', value: data.moderation.bannedCount, icon: Ban, tone: 'text-rose-300' },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#07090f] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-white sm:text-lg">
                UnknownChat Admin
              </h1>
              <p className="flex items-center gap-1.5 text-xs text-slate-400">
                <span
                  className={`h-2 w-2 rounded-full ${
                    socketReady ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                  }`}
                />
                {socketReady ? 'Live alerts connected' : 'Reconnecting live alerts...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refresh(true)}
              disabled={refreshing}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-3.5 text-sm font-semibold text-slate-200 transition hover:bg-white/[0.1] active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-3.5 text-sm font-semibold text-slate-300 transition hover:bg-rose-500/15 hover:text-rose-200 active:scale-95"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-4">
        {error && (
          <div className="animate-fade-in flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-sm text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Stats */}
        <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {statCards.map((card, idx) => (
            <div
              key={card.label}
              style={{ animationDelay: `${idx * 45}ms` }}
              className="animate-fade-up rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-white/25 hover:bg-white/[0.06]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {card.label}
                </span>
                <card.icon className={`h-4 w-4 shrink-0 ${card.tone}`} />
              </div>
              <p className="mt-2 font-mono-code text-2xl font-extrabold text-white">
                {card.value}
              </p>
            </div>
          ))}
        </section>

        <TrafficChart samples={data.metrics} />

        <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: 'Server uptime', value: formatUptime(data.system.uptimeSec), icon: Radio, tone: 'text-emerald-300' },
            { label: 'Memory', value: `${data.system.memoryMb} MB`, icon: Cpu, tone: 'text-violet-300' },
            { label: 'Messages / min', value: data.system.messagesLastMinute, icon: Zap, tone: 'text-cyan-300' },
            { label: 'Messages total', value: data.system.totalMessages.toLocaleString(), icon: MessageSquare, tone: 'text-sky-300' },
            { label: 'Runtime', value: data.system.nodeVersion, icon: Activity, tone: 'text-amber-300' },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                <item.icon className={`h-4 w-4 ${item.tone}`} /> {item.label}
              </div>
              <p className="mt-2 truncate font-mono-code text-lg font-bold text-white">{item.value}</p>
            </div>
          ))}
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-cyan-300" />
              <h2 className="text-base font-bold text-white">Active chats</h2>
              <span className="ml-auto rounded-full border border-cyan-500/25 bg-cyan-500/10 px-2.5 py-1 font-mono-code text-xs text-cyan-200">
                {data.rooms.length} live
              </span>
            </div>
            {data.rooms.length === 0 ? (
              <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-5 text-center text-sm text-slate-400">
                No active chats right now.
              </p>
            ) : (
              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
                {data.rooms.map((room: AdminRoomSummary) => (
                  <div key={room.id} className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-cyan-500/25 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-bold uppercase text-cyan-200">
                        {room.isFriendMatch ? 'Friends' : 'Random'}
                      </span>
                      <span className="text-xs text-slate-400">{room.language === 'any' ? 'Any language' : room.language.toUpperCase()}</span>
                      <span className="ml-auto font-mono-code text-xs text-slate-500">{formatAge(room.createdAt, now)}</span>
                    </div>
                    <div className="mt-2 flex min-w-0 items-center gap-2">
                      <span className="min-w-0 flex-1 truncate font-mono-code text-xs text-slate-300" title={room.id}>
                        {room.peerAnonIds[0]} <span className="text-slate-600">↔</span> {room.peerAnonIds[1]}
                      </span>
                      <span className="shrink-0 rounded-full bg-white/[0.06] px-2 py-1 text-[11px] text-slate-400">
                        {room.messageCount} msgs
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleEndRoom(room.id)}
                        disabled={busyKey === `room_${room.id}`}
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 active:scale-95 disabled:opacity-50"
                        title="End this chat"
                      >
                        <Square className="h-3 w-3" />
                        End
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-violet-300" />
              <h2 className="text-base font-bold text-white">Admin activity</h2>
              <span className="ml-auto rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 font-mono-code text-xs text-slate-400">
                Recent actions
              </span>
            </div>
            {data.auditLog.length === 0 ? (
              <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-5 text-center text-sm text-slate-400">
                Admin actions will appear here.
              </p>
            ) : (
              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
                {data.auditLog.map((entry) => (
                  <div key={entry.id} className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-300">
                      <History className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-xs font-bold text-slate-200">{entry.action.replaceAll('_', ' ')}</span>
                        <span className="text-[11px] text-slate-500">{formatTimeAgo(entry.at, now)}</span>
                      </div>
                      <p className="mt-1 break-words text-xs leading-relaxed text-slate-400">{entry.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Site Controls */}
        <section className="animate-fade-up rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Power className="h-4 w-4 text-emerald-300" />
            <h2 className="text-base font-bold text-white">Site Controls</h2>
            {configSaved && (
              <span className="animate-pop-in ml-auto inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Saved & broadcast
              </span>
            )}
          </div>

          <div className="mt-3 grid gap-3 md:grid-cols-[auto_1fr_auto] md:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Maintenance Mode
              </p>
              <button
                type="button"
                onClick={() =>
                  setConfigDraft((prev) => ({
                    ...prev,
                    maintenanceMode: !prev.maintenanceMode,
                  }))
                }
                className={`mt-1.5 inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-bold transition active:scale-95 ${
                  configDraft.maintenanceMode
                    ? 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                    : 'border-white/12 bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    configDraft.maintenanceMode ? 'bg-rose-400 animate-pulse' : 'bg-slate-500'
                  }`}
                />
                {configDraft.maintenanceMode ? 'ON — chat paused' : 'OFF — normal'}
              </button>
            </div>

            <div className="min-w-0">
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                <Megaphone className="h-3.5 w-3.5" />
                Announcement Banner
              </label>
              <input
                type="text"
                value={configDraft.announcement}
                onChange={(e) =>
                  setConfigDraft((prev) => ({ ...prev, announcement: e.target.value }))
                }
                maxLength={240}
                placeholder="Shown to every visitor at the top of the app..."
                className="mt-1.5 w-full rounded-xl border border-white/12 bg-slate-950/80 px-3.5 py-2.5 text-base text-white placeholder-slate-500 focus:border-emerald-400/40 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleSaveConfig()}
              disabled={busyKey === 'config'}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 text-sm font-extrabold text-slate-950 transition hover:from-emerald-400 hover:to-teal-400 active:scale-95 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{busyKey === 'config' ? 'Saving...' : 'Save & Broadcast'}</span>
            </button>
          </div>
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Reports */}
          <section className="animate-fade-up anim-delay-1 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-300" />
              <h2 className="text-base font-bold text-white">Moderation Reports</h2>
              <span className="ml-auto rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 font-mono-code text-xs text-slate-300">
                {data.moderation.unresolvedReports} unresolved / {data.reports.length} total
              </span>
            </div>

            {data.reports.length === 0 ? (
              <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-5 text-center text-sm text-slate-400">
                No reports in the last 24 hours. The community is calm.
              </p>
            ) : (
              <div className="mt-3 max-h-[28rem] space-y-2 overflow-y-auto pr-1">
                {[...data.reports]
                  .sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.createdAt - a.createdAt)
                  .map((report) => {
                    const expanded = expandedReportId === report.id;
                    const isBusy = busyKey === `report_${report.id}`;
                    return (
                      <div
                        key={report.id}
                        className={`rounded-xl border p-3 ${
                          report.resolved
                            ? 'border-white/[0.07] bg-white/[0.015] opacity-70'
                            : 'border-rose-500/25 bg-rose-500/[0.06]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-rose-200">
                            {report.reason}
                          </span>
                          {report.resolved && (
                            <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-300">
                              Resolved
                            </span>
                          )}
                          <span className="text-xs text-slate-400">
                            {formatClock(report.createdAt)}
                          </span>
                          {!report.resolved && (
                            <button
                              type="button"
                              onClick={() => void handleResolveReport(report.id)}
                              disabled={isBusy}
                              className="ml-auto inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 active:scale-95 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {isBusy ? 'Resolving...' : 'Resolve'}
                            </button>
                          )}
                        </div>

                        <div className="mt-2 space-y-1 font-mono-code text-xs text-slate-400">
                          <p>
                            <span className="text-slate-500">reported:</span>{' '}
                            <span className="text-rose-200">{report.reportedAnonId}</span>
                          </p>
                          <p>
                            <span className="text-slate-500">reporter:</span>{' '}
                            <span className="text-slate-300">{report.reporterAnonId}</span>
                          </p>
                        </div>

                        {report.details && (
                          <p className="mt-2 rounded-lg border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-slate-300">
                            “{report.details}”
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={() => setExpandedReportId(expanded ? null : report.id)}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white"
                        >
                          {expanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                          {expanded ? 'Hide' : 'Show'} last {report.last50Messages.length} messages
                        </button>

                        {expanded && (
                          <div className="animate-fade-in mt-2 max-h-52 space-y-1 overflow-y-auto rounded-lg border border-white/10 bg-slate-950/70 p-2.5">
                            {report.last50Messages.length === 0 ? (
                              <p className="text-xs text-slate-500">
                                No messages were captured.
                              </p>
                            ) : (
                              report.last50Messages.map((m, idx) => (
                                <p key={`${m.timestamp}_${idx}`} className="text-xs leading-relaxed">
                                  <span
                                    className={`font-mono-code text-[11px] ${
                                      m.fromAnonId === report.reportedAnonId
                                        ? 'text-rose-300'
                                        : 'text-slate-400'
                                    }`}
                                  >
                                    {m.fromAnonId === report.reportedAnonId ? 'reported' : 'reporter'}:
                                  </span>{' '}
                                  <span className="text-slate-200">{m.text}</span>
                                </p>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </section>

          {/* Flagged Users */}
          <section className="animate-fade-up anim-delay-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Activity className="h-4 w-4 text-amber-300" />
              <h2 className="text-base font-bold text-white">Flagged Users</h2>
              <span className="ml-auto rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 font-mono-code text-xs text-slate-300">
                {data.flaggedUsers.length} tracked
              </span>
            </div>

            {data.flaggedUsers.length === 0 ? (
              <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-5 text-center text-sm text-slate-400">
                No flagged users right now.
              </p>
            ) : (
              <div className="mt-3 max-h-[28rem] space-y-2 overflow-y-auto pr-1">
                {data.flaggedUsers.map((user) => {
                  const quietRemaining = formatRemaining(user.quietZoneUntil, now);
                  const banRemaining = formatRemaining(user.bannedUntil, now);
                  return (
                    <div
                      key={user.anonId}
                      className="rounded-xl border border-white/10 bg-white/[0.025] p-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-mono-code text-xs text-slate-200">
                          {user.anonId}
                        </span>
                        <div className="ml-auto flex flex-wrap items-center gap-1.5">
                          {banRemaining && (
                            <span className="rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-xs font-bold text-rose-200">
                              Banned {banRemaining}
                            </span>
                          )}
                          {quietRemaining && (
                            <span className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-200">
                              Quiet {quietRemaining}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-slate-400">
                        <span>
                          violations:{' '}
                          <strong className="font-mono-code text-slate-200">
                            {user.violations}
                          </strong>
                        </span>
                        <span>
                          reports:{' '}
                          <strong className="font-mono-code text-slate-200">
                            {user.reportsReceived}
                          </strong>
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleUserAction(user.anonId, 'quiet_15m')}
                          disabled={busyKey === `user_${user.anonId}_quiet_15m`}
                          className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 active:scale-95 disabled:opacity-50"
                        >
                          Quiet 15m
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleUserAction(user.anonId, 'quiet_1h')}
                          disabled={busyKey === `user_${user.anonId}_quiet_1h`}
                          className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 active:scale-95 disabled:opacity-50"
                        >
                          Quiet 1h
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleUserAction(user.anonId, 'ban_24h')}
                          disabled={busyKey === `user_${user.anonId}_ban_24h`}
                          className="rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 active:scale-95 disabled:opacity-50"
                        >
                          Ban 24h
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleUserAction(user.anonId, 'release')}
                          disabled={busyKey === `user_${user.anonId}_release`}
                          className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 active:scale-95 disabled:opacity-50"
                        >
                          Release
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Live report alert toast */}
      {liveAlert && (
        <div className="animate-toast-in fixed bottom-4 left-4 right-4 z-50 rounded-2xl border border-rose-500/40 bg-slate-950/95 p-4 shadow-2xl backdrop-blur-xl sm:left-auto sm:right-4 sm:w-96">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-white">New report submitted</p>
              <p className="mt-0.5 text-sm text-slate-300">
                Reason:{' '}
                <span className="font-semibold uppercase text-rose-300">{liveAlert.reason}</span>
              </p>
              <p className="mt-0.5 truncate font-mono-code text-xs text-slate-400">
                reported: {liveAlert.reportedAnonId}
              </p>
              <button
                type="button"
                onClick={() => {
                  setExpandedReportId(liveAlert.id);
                  setLiveAlert(null);
                }}
                className="mt-2 text-xs font-semibold text-rose-300 underline underline-offset-2 hover:text-rose-200"
              >
                View report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
