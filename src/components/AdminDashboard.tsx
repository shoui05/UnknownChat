import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  MessageSquare,
  Menu,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Save,
  Search,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminDashboardSnapshot,
  AdSlot,
  DailyAnalyticsBucket,
  FeatureToggles,
  ModerationReportSummary,
} from '../../shared/types';
import { AmbientBackground } from './AmbientBackground';
import {
  AreaChart,
  EMPTY_AD_DRAFT,
  FEATURE_META,
  KpiCard,
  Pagination,
  SectionCard,
  STATE_BADGE,
  adminFetch,
  formatClock,
  formatDurationSec,
  formatNum,
  formatRemaining,
  formatUptime,
  inputCls,
  pickLabels,
} from './adminUi';

const SECRET_STORAGE_KEY = 'uc_admin_secret_v1';
type AdminTab = 'overview' | 'moderation' | 'users' | 'analytics' | 'system' | 'settings';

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
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [socketReady, setSocketReady] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [savedFlash, setSavedFlash] = useState<string | null>(null);

  const [reportSearch, setReportSearch] = useState('');
  const [reportStatus, setReportStatus] = useState<'all' | 'unresolved' | 'resolved'>('unresolved');
  const [reportPage, setReportPage] = useState(0);
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);
  const [flaggedSearch, setFlaggedSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [userPage, setUserPage] = useState(0);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditPage, setAuditPage] = useState(0);
  const [analyticsRange, setAnalyticsRange] = useState<7 | 14 | 30>(14);
  const [configDraft, setConfigDraft] = useState({ maintenanceMode: false, announcement: '' });
  const [adDraft, setAdDraft] = useState({ ...EMPTY_AD_DRAFT });

  const socketRef = useRef<Socket | null>(null);
  const unlocked = Boolean(snapshot);

  const flashSaved = useCallback((message: string) => {
    setSavedFlash(message);
    window.setTimeout(() => setSavedFlash((cur) => (cur === message ? null : cur)), 2600);
  }, []);

  const refresh = useCallback(
    async (showSpinner = true) => {
      if (!secret) return;
      if (showSpinner) setRefreshing(true);
      try {
        const next = await adminFetch<AdminDashboardSnapshot>('/api/admin/snapshot', secret);
        setSnapshot(next);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to refresh dashboard.');
      } finally {
        if (showSpinner) setRefreshing(false);
      }
    },
    [secret],
  );

  useEffect(() => {
    if (!secret) return;
    let cancelled = false;
    setLoading(true);
    adminFetch<AdminDashboardSnapshot>('/api/admin/snapshot', secret)
      .then((next) => {
        if (cancelled) return;
        setSnapshot(next);
        setConfigDraft({
          maintenanceMode: next.config.maintenanceMode,
          announcement: next.config.announcement,
        });
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        sessionStorage.removeItem(SECRET_STORAGE_KEY);
        setSecret(null);
        setSnapshot(null);
        setError(err instanceof Error ? err.message : 'Sign-in failed.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [secret]);

  useEffect(() => {
    if (!unlocked || !secret) return;
    const socket = io('/', { transports: ['websocket', 'polling'] });
    socketRef.current = socket;
    socket.on('connect', () => socket.emit('admin:subscribe', { secret }));
    socket.on('admin:subscribed', () => setSocketReady(true));
    socket.on('disconnect', () => setSocketReady(false));
    socket.on('admin:report_alert', (report: ModerationReportSummary) => {
      setLiveAlert(report);
      setExpandedReportId(report.id);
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
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              stats,
              analytics: {
                ...prev.analytics,
                live: {
                  ...prev.analytics.live,
                  ...stats,
                  peakOnlineToday: Math.max(prev.analytics.live.peakOnlineToday, stats.onlineUsers),
                },
              },
            }
          : prev,
      );
    });
    socket.on('site:config', () => void refresh(false));
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [unlocked, secret, refresh]);

  useEffect(() => {
    if (!unlocked) return;
    const clock = window.setInterval(() => setNow(Date.now()), 10000);
    const poll = window.setInterval(() => void refresh(false), 15000);
    return () => {
      window.clearInterval(clock);
      window.clearInterval(poll);
    };
  }, [unlocked, refresh]);

  useEffect(() => {
    if (!liveAlert) return;
    const timer = window.setTimeout(() => setLiveAlert(null), 9000);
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
      setConfigDraft({
        maintenanceMode: next.config.maintenanceMode,
        announcement: next.config.announcement,
      });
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
    setSidebarOpen(false);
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
      setSnapshot(next);
      setConfigDraft({
        maintenanceMode: next.config.maintenanceMode,
        announcement: next.config.announcement,
      });
      flashSaved('Settings saved & broadcast');
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update site config.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleFeature = async (key: keyof FeatureToggles) => {
    if (!secret || !snapshot) return;
    setBusyKey(`feature_${key}`);
    try {
      const next = await adminFetch<AdminDashboardSnapshot>('/api/admin/features', secret, {
        method: 'POST',
        body: JSON.stringify({ [key]: !snapshot.config.features[key] }),
      });
      setSnapshot(next);
      flashSaved('Feature updated & broadcast');
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update feature.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveAd = async (ad: Partial<AdSlot> & { id?: string }) => {
    if (!secret) return;
    if (!String(ad.title || '').trim()) {
      setError('Ad title is required.');
      return;
    }
    setBusyKey(ad.id ? `ad_${ad.id}` : 'ad_new');
    try {
      const next = await adminFetch<AdminDashboardSnapshot>('/api/admin/ads', secret, {
        method: 'POST',
        body: JSON.stringify(ad),
      });
      setSnapshot(next);
      setAdDraft({ ...EMPTY_AD_DRAFT });
      flashSaved('Ad saved & broadcast');
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save ad.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteAd = async (id: string) => {
    if (!secret) return;
    setBusyKey(`ad_${id}`);
    try {
      const next = await adminFetch<AdminDashboardSnapshot>(
        `/api/admin/ads/${encodeURIComponent(id)}`,
        secret,
        { method: 'DELETE' },
      );
      setSnapshot(next);
      setAdDraft((cur) => (cur.id === id ? { ...EMPTY_AD_DRAFT } : cur));
      flashSaved('Ad deleted');
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete ad.');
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
      setSnapshot(next);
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
      setSnapshot(next);
      flashSaved(`Action applied: ${action.replace(/_/g, ' ')}`);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply user action.');
    } finally {
      setBusyKey(null);
    }
  };

  /* ---------- Derived (hooks before early return) ---------- */

  const daily = snapshot?.analytics.daily ?? [];
  const rangeDaily = useMemo(() => daily.slice(-analyticsRange), [daily, analyticsRange]);

  const filteredReports = useMemo(() => {
    const list = snapshot?.reports ?? [];
    const q = reportSearch.trim().toLowerCase();
    return [...list]
      .filter((r) => {
        if (reportStatus === 'unresolved' && r.resolved) return false;
        if (reportStatus === 'resolved' && !r.resolved) return false;
        if (!q) return true;
        return (
          r.reason.toLowerCase().includes(q) ||
          r.reportedAnonId.toLowerCase().includes(q) ||
          r.reporterAnonId.toLowerCase().includes(q) ||
          (r.details || '').toLowerCase().includes(q) ||
          r.id.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.createdAt - a.createdAt);
  }, [snapshot, reportSearch, reportStatus]);

  const REPORT_PAGE_SIZE = 6;
  const reportPageCount = Math.max(1, Math.ceil(filteredReports.length / REPORT_PAGE_SIZE));
  const safeReportPage = Math.min(reportPage, reportPageCount - 1);
  const pagedReports = filteredReports.slice(
    safeReportPage * REPORT_PAGE_SIZE,
    safeReportPage * REPORT_PAGE_SIZE + REPORT_PAGE_SIZE,
  );

  const filteredActiveUsers = useMemo(() => {
    const list = snapshot?.activeUsers ?? [];
    const q = userSearch.trim().toLowerCase();
    return q ? list.filter((u) => u.anonId.toLowerCase().includes(q)) : list;
  }, [snapshot, userSearch]);

  const USER_PAGE_SIZE = 8;
  const userPageCount = Math.max(1, Math.ceil(filteredActiveUsers.length / USER_PAGE_SIZE));
  const safeUserPage = Math.min(userPage, userPageCount - 1);
  const pagedUsers = filteredActiveUsers.slice(
    safeUserPage * USER_PAGE_SIZE,
    safeUserPage * USER_PAGE_SIZE + USER_PAGE_SIZE,
  );

  const filteredFlagged = useMemo(() => {
    const list = snapshot?.flaggedUsers ?? [];
    const q = flaggedSearch.trim().toLowerCase();
    return q ? list.filter((u) => u.anonId.toLowerCase().includes(q)) : list;
  }, [snapshot, flaggedSearch]);

  const filteredAuditLogs = useMemo(() => {
    const list = snapshot?.system.auditLogs ?? [];
    const q = auditSearch.trim().toLowerCase();
    return q
      ? list.filter(
          (l) =>
            l.action.toLowerCase().includes(q) ||
            l.actor.toLowerCase().includes(q) ||
            l.target.toLowerCase().includes(q) ||
            l.detail.toLowerCase().includes(q),
        )
      : list;
  }, [snapshot, auditSearch]);

  const AUDIT_PAGE_SIZE = 10;
  const auditPageCount = Math.max(1, Math.ceil(filteredAuditLogs.length / AUDIT_PAGE_SIZE));
  const safeAuditPage = Math.min(auditPage, auditPageCount - 1);
  const pagedAuditLogs = filteredAuditLogs.slice(
    safeAuditPage * AUDIT_PAGE_SIZE,
    safeAuditPage * AUDIT_PAGE_SIZE + AUDIT_PAGE_SIZE,
  );

  const weeklyBuckets = useMemo(() => {
    const buckets: Array<{ label: string; items: DailyAnalyticsBucket[] }> = [];
    const recent = daily.slice(-28);
    for (let i = recent.length; i > 0; i -= 7) {
      const chunk = recent.slice(Math.max(0, i - 7), i);
      if (chunk.length === 0) continue;
      buckets.push({
        label: `${chunk[0].date.slice(5)} → ${chunk[chunk.length - 1].date.slice(5)}`,
        items: chunk,
      });
    }
    return buckets.reverse();
  }, [daily]);

  const monthlyBuckets = useMemo(() => {
    const map = new Map<string, DailyAnalyticsBucket[]>();
    for (const d of daily) {
      const key = d.date.slice(0, 7);
      const arr = map.get(key) || [];
      arr.push(d);
      map.set(key, arr);
    }
    return Array.from(map.entries()).map(([month, items]) => ({ month, items }));
  }, [daily]);

  /* ---------- Sign-in ---------- */

  if (!unlocked) {
    return (
      <div className="relative flex h-[100dvh] overflow-y-auto overflow-x-hidden bg-[#06070e] px-4 py-6 text-slate-100">
        <AmbientBackground />
        <div className="uc-panel animate-fade-up relative z-10 m-auto w-full max-w-md p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="animate-float-soft flex h-11 w-11 items-center justify-center rounded-xl border border-mint-400/30 bg-mint-400/10 text-mint-300">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="uc-display text-lg font-bold text-white">UnknownChat Admin</h1>
              <p className="text-xs text-slate-400">
                Operations console · protected by ADMIN_SECRET
              </p>
            </div>
          </div>

          {error && (
            <div className="animate-fade-in mt-4 flex items-start gap-2 rounded-xl border border-coral-400/35 bg-coral-400/10 p-3 text-sm text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-coral-400" />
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
              className={inputCls}
            />
            <button
              type="submit"
              disabled={loading || !secretInput.trim()}
              className="uc-btn uc-btn-primary min-h-[50px] w-full px-4 py-3 text-base"
            >
              <Lock className="h-4 w-4" />
              <span>{loading ? 'Verifying...' : 'Sign In'}</span>
            </button>
          </form>

          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Set <code className="rounded bg-white/10 px-1 py-0.5 text-slate-300">ADMIN_SECRET</code>{' '}
            (owner) and optionally{' '}
            <code className="rounded bg-white/10 px-1 py-0.5 text-slate-300">
              ADMIN_MODERATOR_SECRET
            </code>{' '}
            in Render → Environment Variables.
          </p>
        </div>
      </div>
    );
  }

  const data = snapshot!;
  const { analytics, system, permissions } = data;
  const today = analytics.today;
  const last7 = daily.slice(-7);
  const last14 = daily.slice(-14);
  const canManage = permissions.canManageSettings;

  const sumBucket = (items: DailyAnalyticsBucket[]) =>
    items.reduce(
      (acc, d) => ({
        newUsers: acc.newUsers + d.newUsers,
        activeUsers: acc.activeUsers + d.activeUsers,
        chatsStarted: acc.chatsStarted + d.chatsStarted,
        chatsCompleted: acc.chatsCompleted + d.chatsCompleted,
        messagesSent: acc.messagesSent + d.messagesSent,
        reports: acc.reports + d.reports,
      }),
      { newUsers: 0, activeUsers: 0, chatsStarted: 0, chatsCompleted: 0, messagesSent: 0, reports: 0 },
    );
  const rangeTotals = sumBucket(rangeDaily);

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'moderation', label: 'Moderation', icon: ShieldAlert },
    { id: 'users', label: 'Active Users', icon: Users },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'system', label: 'System', icon: Server },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];
  const activeTabMeta = tabs.find((t) => t.id === activeTab) || tabs[0];

  const quickUserActions = [
    {
      action: 'quiet_15m',
      label: 'Quiet 15m',
      tone: 'border-amber-400/30 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20',
    },
    {
      action: 'ban_24h',
      label: 'Ban 24h',
      tone: 'border-coral-400/35 bg-coral-400/10 text-rose-200 hover:bg-coral-400/20',
    },
    {
      action: 'kick',
      label: 'Kick',
      tone: 'border-iris-400/35 bg-iris-400/10 text-iris-300 hover:bg-iris-400/20',
    },
  ];

  return (
    <div className="relative h-[100dvh] overflow-y-auto overflow-x-hidden bg-[#06070e] text-slate-100">
      <AmbientBackground />
      <div className="relative z-10 lg:flex">
        {sidebarOpen && (
          <div
            className="animate-fade-in fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-white/[0.07] bg-[#080b14]/95 backdrop-blur-xl transition-transform duration-200 lg:sticky lg:top-0 lg:h-[100dvh] lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-mint-400/25 bg-mint-400/10 text-mint-300">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="uc-display text-sm font-bold text-white">UnknownChat</p>
                <p className="text-[11px] text-slate-400">Admin console</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="px-4 pt-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${
                data.role === 'owner'
                  ? 'border-mint-400/30 bg-mint-400/10 text-mint-300'
                  : 'border-iris-400/30 bg-iris-400/10 text-iris-300'
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {data.role} role
            </span>
          </div>

          <nav className="mt-3 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              const locked = tab.id === 'settings' && !canManage;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                    active
                      ? 'border border-mint-400/25 bg-mint-400/10 text-mint-200'
                      : 'border border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <tab.icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.id === 'moderation' && data.moderation.unresolvedReports > 0 && (
                    <span className="ml-auto rounded-full bg-coral-400/20 px-1.5 py-0.5 font-mono-code text-[10px] font-bold text-rose-200">
                      {data.moderation.unresolvedReports}
                    </span>
                  )}
                  {locked && <Lock className="ml-auto h-3.5 w-3.5 text-slate-500" />}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-white/[0.07] p-4">
            <p className="flex items-center gap-2 text-xs text-slate-400">
              <span
                className={`h-2 w-2 rounded-full ${
                  socketReady ? 'bg-mint-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              {socketReady ? 'Realtime alerts connected' : 'Reconnecting alerts...'}
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-slate-300 transition hover:border-coral-400/30 hover:bg-coral-400/10 hover:text-rose-200"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </aside>

        {/* Main column */}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 border-b border-white/[0.07] bg-[#06070e]/80 backdrop-blur-xl">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 lg:hidden"
                  aria-label="Open menu"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <h1 className="uc-display truncate text-base font-bold text-white sm:text-lg">
                    {activeTabMeta.label}
                  </h1>
                  <p className="flex items-center gap-1.5 text-[11px] text-slate-400 sm:text-xs">
                    <span className="h-1.5 w-1.5 rounded-full bg-mint-400 animate-pulse" />
                    <span className="font-mono-code">{data.stats.onlineUsers}</span> online ·{' '}
                    <span className="font-mono-code">{data.stats.activeChats}</span> active chats
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                {savedFlash && (
                  <span className="animate-pop-in hidden items-center gap-1 rounded-full border border-mint-400/35 bg-mint-400/10 px-2.5 py-1 text-xs font-semibold text-mint-300 sm:inline-flex">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {savedFlash}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void refresh(true)}
                  disabled={refreshing}
                  className="flex h-10 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm font-semibold text-slate-200 transition hover:bg-white/[0.08] active:scale-95 disabled:opacity-50"
                >
                  <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              </div>
            </div>
          </header>

          <main className="mx-auto max-w-6xl space-y-4 px-4 py-5 sm:px-6">
            {error && (
              <div className="animate-fade-in flex items-start justify-between gap-2 rounded-2xl border border-coral-400/35 bg-coral-400/10 p-3 text-sm text-rose-200">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-coral-400" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setError(null)}
                  className="shrink-0 rounded-lg p-1 text-rose-200/70 hover:bg-white/10 hover:text-white"
                  aria-label="Dismiss error"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* ============ OVERVIEW ============ */}
            {activeTab === 'overview' && (
              <div className="space-y-4">
                <section className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
                  <KpiCard
                    label="Online now"
                    value={data.stats.onlineUsers}
                    icon={Users}
                    hint={`Peak today ${analytics.live.peakOnlineToday}`}
                    spark={last7.map((d) => d.activeUsers)}
                  />
                  <KpiCard
                    label="Active chats"
                    value={data.stats.activeChats}
                    icon={MessageSquare}
                    tone="text-iris-300"
                    spark={last7.map((d) => d.chatsStarted)}
                  />
                  <KpiCard
                    label="In queue"
                    value={data.stats.waitingInQueue}
                    icon={Clock}
                    tone="text-sky-300"
                    hint="Waiting to be matched"
                  />
                  <KpiCard
                    label="Unique users"
                    value={formatNum(analytics.totals.uniqueUsers)}
                    icon={Users}
                    tone="text-mint-300"
                    spark={last7.map((d) => d.newUsers)}
                  />
                  <KpiCard
                    label="Chats started"
                    value={formatNum(analytics.totals.chatsStarted)}
                    icon={TrendingUp}
                    tone="text-iris-300"
                    hint={`${analytics.engagement.completionRate}% completed`}
                  />
                  <KpiCard
                    label="Open reports"
                    value={data.moderation.unresolvedReports}
                    icon={ShieldAlert}
                    tone="text-coral-400"
                    hint={`${analytics.totals.reportsTotal} total`}
                  />
                </section>

                <div className="grid gap-4 lg:grid-cols-2">
                  <SectionCard
                    title="Chats started — last 14 days"
                    subtitle="Live server analytics, bucketed by UTC day"
                    icon={<TrendingUp className="h-4 w-4" />}
                  >
                    <AreaChart
                      values={last14.map((d) => d.chatsStarted)}
                      labels={pickLabels(last14)}
                      color="#5decc0"
                    />
                  </SectionCard>
                  <SectionCard
                    title="Messages sent — last 14 days"
                    subtitle="Every message handled by the chat server"
                    icon={<MessageSquare className="h-4 w-4" />}
                  >
                    <AreaChart
                      values={last14.map((d) => d.messagesSent)}
                      labels={pickLabels(last14)}
                      color="#9b8cff"
                    />
                  </SectionCard>
                </div>

                <div className="grid gap-4 lg:grid-cols-3">
                  <SectionCard title="Today" subtitle="Snapshot for today" icon={<Activity className="h-4 w-4" />}>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: 'New users', value: today.newUsers },
                        { label: 'Active users', value: today.activeUsers },
                        { label: 'Chats started', value: today.chatsStarted },
                        { label: 'Chats completed', value: today.chatsCompleted },
                        { label: 'Messages', value: today.messagesSent },
                        { label: 'Reports', value: today.reports },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3"
                        >
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            {row.label}
                          </p>
                          <p className="mt-1 font-mono-code text-lg font-bold text-white">
                            {formatNum(row.value)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </SectionCard>

                  <SectionCard
                    title="Engagement"
                    subtitle="Conversation quality signals"
                    icon={<BarChart3 className="h-4 w-4" />}
                  >
                    <div className="space-y-2.5">
                      {[
                        {
                          label: 'Completion rate',
                          value: `${analytics.engagement.completionRate}%`,
                          hint: 'Chats completed vs started',
                        },
                        {
                          label: 'Avg messages / chat',
                          value: analytics.engagement.avgMessagesPerChat.toFixed(1),
                          hint: 'Across all started chats',
                        },
                        {
                          label: 'Avg chat duration',
                          value: formatDurationSec(analytics.engagement.avgChatDurationSec),
                          hint: 'From match to end',
                        },
                        {
                          label: 'Avg daily active users',
                          value: analytics.engagement.avgDailyActiveUsers.toFixed(1),
                          hint: 'Last 7 days',
                        },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-200">{row.label}</p>
                            <p className="text-[11px] text-slate-500">{row.hint}</p>
                          </div>
                          <span className="font-mono-code text-base font-bold text-mint-300">
                            {row.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </SectionCard>

                  <SectionCard
                    title="Latest Reports"
                    subtitle="Unresolved items needing review"
                    icon={<ShieldAlert className="h-4 w-4 text-coral-400" />}
                    right={
                      <button
                        type="button"
                        onClick={() => setActiveTab('moderation')}
                        className="text-xs font-semibold text-mint-300 hover:text-mint-200"
                      >
                        Open queue →
                      </button>
                    }
                  >
                    {data.reports.filter((r) => !r.resolved).length === 0 ? (
                      <p className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-5 text-center text-sm text-slate-400">
                        No unresolved reports. The community is calm.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {data.reports
                          .filter((r) => !r.resolved)
                          .slice(0, 4)
                          .map((r) => (
                            <div
                              key={r.id}
                              className="flex flex-wrap items-center gap-2 rounded-xl border border-coral-400/20 bg-coral-400/[0.05] px-3 py-2.5"
                            >
                              <span className="rounded-md border border-coral-400/35 bg-coral-400/10 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-200">
                                {r.reason.replace(/_/g, ' ')}
                              </span>
                              <span className="min-w-0 flex-1 truncate font-mono-code text-xs text-slate-300">
                                {r.reportedAnonId}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {formatClock(r.createdAt)}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleResolveReport(r.id)}
                                disabled={busyKey === `report_${r.id}`}
                                className="rounded-lg border border-mint-400/30 bg-mint-400/10 px-2 py-1 text-[11px] font-semibold text-mint-300 hover:bg-mint-400/20 disabled:opacity-50"
                              >
                                Resolve
                              </button>
                            </div>
                          ))}
                      </div>
                    )}
                  </SectionCard>
                </div>
              </div>
            )}

            {/* ============ MODERATION ============ */}
            {activeTab === 'moderation' && (
              <div className="space-y-4">
                <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                  <KpiCard
                    label="Unresolved reports"
                    value={data.moderation.unresolvedReports}
                    icon={ShieldAlert}
                    tone="text-coral-400"
                  />
                  <KpiCard
                    label="Active reports"
                    value={data.moderation.activeReports}
                    icon={Activity}
                    tone="text-amber-300"
                  />
                  <KpiCard
                    label="Quiet zone active"
                    value={data.moderation.quietZoneActiveCount}
                    icon={Clock}
                    tone="text-amber-300"
                  />
                  <KpiCard
                    label="Banned users"
                    value={data.moderation.bannedCount}
                    icon={Ban}
                    tone="text-coral-400"
                  />
                </section>

                <SectionCard
                  title="Moderation queue"
                  subtitle="Reports with captured chat context — resolve or action the reported user"
                  icon={<ShieldAlert className="h-4 w-4 text-coral-400" />}
                  right={
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono-code text-xs text-slate-300">
                      {filteredReports.length} shown
                    </span>
                  }
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        value={reportSearch}
                        onChange={(e) => {
                          setReportSearch(e.target.value);
                          setReportPage(0);
                        }}
                        placeholder="Search by reason, anon id, details..."
                        className={`${inputCls} pl-9`}
                      />
                    </div>
                    <div className="flex gap-1.5">
                      {(['unresolved', 'resolved', 'all'] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setReportStatus(s);
                            setReportPage(0);
                          }}
                          className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition ${
                            reportStatus === s
                              ? 'border-mint-400/35 bg-mint-400/15 text-mint-200'
                              : 'border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  {pagedReports.length === 0 ? (
                    <p className="mt-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-6 text-center text-sm text-slate-400">
                      No reports match this filter.
                    </p>
                  ) : (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full min-w-[720px] border-separate border-spacing-y-1.5 text-left text-sm">
                        <thead>
                          <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            <th className="px-3 py-1.5">Reason</th>
                            <th className="px-3 py-1.5">Reported user</th>
                            <th className="px-3 py-1.5">Reporter</th>
                            <th className="px-3 py-1.5">Time</th>
                            <th className="px-3 py-1.5">Status</th>
                            <th className="px-3 py-1.5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedReports.map((report) => {
                            const expanded = expandedReportId === report.id;
                            const isBusy = busyKey === `report_${report.id}`;
                            return (
                              <React.Fragment key={report.id}>
                                <tr
                                  className={
                                    report.resolved
                                      ? 'bg-white/[0.02] text-slate-400'
                                      : 'bg-coral-400/[0.05] text-slate-200'
                                  }
                                >
                                  <td className="rounded-l-xl px-3 py-2.5">
                                    <span className="rounded-md border border-coral-400/30 bg-coral-400/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-200">
                                      {report.reason.replace(/_/g, ' ')}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5 font-mono-code text-xs text-rose-200">
                                    {report.reportedAnonId}
                                  </td>
                                  <td className="px-3 py-2.5 font-mono-code text-xs text-slate-400">
                                    {report.reporterAnonId}
                                  </td>
                                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-400">
                                    {formatClock(report.createdAt)}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    {report.resolved ? (
                                      <span className="rounded-md border border-mint-400/30 bg-mint-400/10 px-2 py-0.5 text-[11px] font-semibold text-mint-300">
                                        Resolved
                                      </span>
                                    ) : (
                                      <span className="rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                                        Open
                                      </span>
                                    )}
                                  </td>
                                  <td className="rounded-r-xl px-3 py-2.5 text-right">
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedReportId(expanded ? null : report.id)
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] font-semibold text-slate-300 hover:bg-white/[0.08]"
                                      >
                                        {expanded ? (
                                          <ChevronUp className="h-3.5 w-3.5" />
                                        ) : (
                                          <ChevronDown className="h-3.5 w-3.5" />
                                        )}
                                        {report.last50Messages.length}
                                      </button>
                                      {!report.resolved && (
                                        <button
                                          type="button"
                                          onClick={() => void handleResolveReport(report.id)}
                                          disabled={isBusy}
                                          className="inline-flex items-center gap-1 rounded-lg border border-mint-400/30 bg-mint-400/10 px-2.5 py-1 text-[11px] font-semibold text-mint-200 hover:bg-mint-400/20 disabled:opacity-50"
                                        >
                                          <CheckCircle2 className="h-3.5 w-3.5" />
                                          {isBusy ? '...' : 'Resolve'}
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                                {expanded && (
                                  <tr>
                                    <td colSpan={6} className="rounded-xl bg-[#0a0e1a]/80 px-4 py-3">
                                      <div className="animate-fade-in space-y-3">
                                        {report.details && (
                                          <p className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-200">
                                            “{report.details}”
                                          </p>
                                        )}
                                        <div>
                                          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                            Captured messages ({report.last50Messages.length})
                                          </p>
                                          <div className="max-h-52 space-y-1 overflow-y-auto rounded-lg border border-white/10 bg-[#06070e]/80 p-2.5">
                                            {report.last50Messages.length === 0 ? (
                                              <p className="text-xs text-slate-500">
                                                No messages were captured.
                                              </p>
                                            ) : (
                                              report.last50Messages.map((m, idx) => (
                                                <p
                                                  key={`${m.timestamp}_${idx}`}
                                                  className="text-xs leading-relaxed"
                                                >
                                                  <span
                                                    className={`font-mono-code text-[11px] ${
                                                      m.fromAnonId === report.reportedAnonId
                                                        ? 'text-coral-400'
                                                        : 'text-mint-300'
                                                    }`}
                                                  >
                                                    {m.fromAnonId === report.reportedAnonId
                                                      ? 'reported'
                                                      : 'reporter'}
                                                    :
                                                  </span>{' '}
                                                  <span className="text-slate-200">{m.text}</span>
                                                </p>
                                              ))
                                            )}
                                          </div>
                                        </div>
                                        {permissions.canModerate && (
                                          <div className="flex flex-wrap gap-1.5">
                                            {[
                                              ...quickUserActions,
                                              {
                                                action: 'ban_permanent',
                                                label: 'Ban permanently',
                                                tone: 'border-coral-400/45 bg-coral-400/15 text-rose-100 hover:bg-coral-400/25',
                                              },
                                              {
                                                action: 'release',
                                                label: 'Release',
                                                tone: 'border-mint-400/35 bg-mint-400/10 text-mint-300 hover:bg-mint-400/20',
                                              },
                                            ].map((qa) => (
                                              <button
                                                key={qa.action}
                                                type="button"
                                                onClick={() =>
                                                  void handleUserAction(
                                                    report.reportedAnonId,
                                                    qa.action,
                                                  )
                                                }
                                                disabled={
                                                  busyKey ===
                                                  `user_${report.reportedAnonId}_${qa.action}`
                                                }
                                                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition active:scale-95 disabled:opacity-50 ${qa.tone}`}
                                              >
                                                {qa.label}
                                              </button>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <Pagination
                    page={safeReportPage}
                    pageCount={reportPageCount}
                    onChange={setReportPage}
                    total={filteredReports.length}
                    pageSize={REPORT_PAGE_SIZE}
                  />
                </SectionCard>

                <SectionCard
                  title="Flagged users"
                  subtitle="Users with violations, quiet zones or bans"
                  icon={<Activity className="h-4 w-4 text-amber-300" />}
                  right={
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        value={flaggedSearch}
                        onChange={(e) => setFlaggedSearch(e.target.value)}
                        placeholder="Filter anon id..."
                        className="w-44 rounded-xl border border-white/10 bg-[#0b0f1c]/90 py-2 pl-8 pr-3 text-xs text-white placeholder-slate-500 focus:border-mint-400/40 focus:outline-none"
                      />
                    </div>
                  }
                >
                  {filteredFlagged.length === 0 ? (
                    <p className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-5 text-center text-sm text-slate-400">
                      No flagged users right now.
                    </p>
                  ) : (
                    <div className="grid gap-2.5 md:grid-cols-2">
                      {filteredFlagged.map((user) => {
                        const quietRemaining = formatRemaining(user.quietZoneUntil, now);
                        const banRemaining = formatRemaining(user.bannedUntil, now);
                        return (
                          <div
                            key={user.anonId}
                            className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3.5"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate font-mono-code text-xs text-slate-200">
                                {user.anonId}
                              </span>
                              <div className="ml-auto flex flex-wrap items-center gap-1.5">
                                {banRemaining && (
                                  <span className="rounded-md border border-coral-400/40 bg-coral-400/10 px-2 py-0.5 text-[11px] font-bold text-rose-200">
                                    Banned {banRemaining}
                                  </span>
                                )}
                                {quietRemaining && (
                                  <span className="rounded-md border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[11px] font-bold text-amber-200">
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
                              {[
                                ...quickUserActions,
                                {
                                  action: 'ban_permanent',
                                  label: 'Ban perm',
                                  tone: 'border-coral-400/45 bg-coral-400/15 text-rose-100 hover:bg-coral-400/25',
                                },
                                {
                                  action: 'unban',
                                  label: 'Unban',
                                  tone: 'border-mint-400/35 bg-mint-400/10 text-mint-300 hover:bg-mint-400/20',
                                },
                                {
                                  action: 'release',
                                  label: 'Release',
                                  tone: 'border-white/12 bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]',
                                },
                              ].map((qa) => (
                                <button
                                  key={qa.action}
                                  type="button"
                                  onClick={() => void handleUserAction(user.anonId, qa.action)}
                                  disabled={busyKey === `user_${user.anonId}_${qa.action}`}
                                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition active:scale-95 disabled:opacity-50 ${qa.tone}`}
                                >
                                  {qa.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </SectionCard>
              </div>
            )}

            {/* ============ ACTIVE USERS ============ */}
            {activeTab === 'users' && (
              <div className="space-y-4">
                <SectionCard
                  title="Live session activity"
                  subtitle={`${data.activeUsers.length} active connections tracked right now`}
                  icon={<Users className="h-4 w-4" />}
                  right={
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => {
                          setUserSearch(e.target.value);
                          setUserPage(0);
                        }}
                        placeholder="Search anon id..."
                        className="w-48 rounded-xl border border-white/10 bg-[#0b0f1c]/90 py-2 pl-8 pr-3 text-xs text-white placeholder-slate-500 focus:border-mint-400/40 focus:outline-none"
                      />
                    </div>
                  }
                >
                  {pagedUsers.length === 0 ? (
                    <p className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-6 text-center text-sm text-slate-400">
                      No active users match this filter.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[680px] border-separate border-spacing-y-1.5 text-left text-sm">
                        <thead>
                          <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            <th className="px-3 py-1.5">Anon ID</th>
                            <th className="px-3 py-1.5">State</th>
                            <th className="px-3 py-1.5">Sockets</th>
                            <th className="px-3 py-1.5">Connected since</th>
                            <th className="px-3 py-1.5 text-right">Moderation</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedUsers.map((user) => (
                            <tr key={user.anonId} className="bg-white/[0.02]">
                              <td className="rounded-l-xl px-3 py-2.5 font-mono-code text-xs text-slate-200">
                                {user.anonId}
                              </td>
                              <td className="px-3 py-2.5">
                                <span
                                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                                    STATE_BADGE[user.state] || STATE_BADGE.idle
                                  }`}
                                >
                                  {user.state}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 font-mono-code text-xs text-slate-300">
                                {user.socketCount}
                              </td>
                              <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-400">
                                {formatClock(user.connectedAt)}
                              </td>
                              <td className="rounded-r-xl px-3 py-2.5 text-right">
                                <div className="inline-flex flex-wrap justify-end gap-1.5">
                                  {quickUserActions.map((qa) => (
                                    <button
                                      key={qa.action}
                                      type="button"
                                      onClick={() => void handleUserAction(user.anonId, qa.action)}
                                      disabled={busyKey === `user_${user.anonId}_${qa.action}`}
                                      className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition active:scale-95 disabled:opacity-50 ${qa.tone}`}
                                    >
                                      {qa.label}
                                    </button>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <Pagination
                    page={safeUserPage}
                    pageCount={userPageCount}
                    onChange={setUserPage}
                    total={filteredActiveUsers.length}
                    pageSize={USER_PAGE_SIZE}
                  />
                </SectionCard>
              </div>
            )}

            {/* ============ ANALYTICS ============ */}
            {activeTab === 'analytics' && (
              <div className="space-y-4">
                <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                  <KpiCard
                    label="Unique users"
                    value={formatNum(analytics.totals.uniqueUsers)}
                    icon={Users}
                  />
                  <KpiCard
                    label="Chats started"
                    value={formatNum(analytics.totals.chatsStarted)}
                    icon={MessageSquare}
                    tone="text-iris-300"
                  />
                  <KpiCard
                    label="Chats completed"
                    value={formatNum(analytics.totals.chatsCompleted)}
                    icon={CheckCircle2}
                    tone="text-mint-300"
                    hint={`${analytics.engagement.completionRate}% completion`}
                  />
                  <KpiCard
                    label="Messages sent"
                    value={formatNum(analytics.totals.messagesSent)}
                    icon={Activity}
                    tone="text-sky-300"
                    hint={`${analytics.engagement.avgMessagesPerChat.toFixed(1)} / chat`}
                  />
                  <KpiCard
                    label="Avg daily active"
                    value={analytics.engagement.avgDailyActiveUsers.toFixed(1)}
                    icon={TrendingUp}
                    tone="text-mint-300"
                    hint="Last 7 days"
                  />
                  <KpiCard
                    label="Avg chat duration"
                    value={formatDurationSec(analytics.engagement.avgChatDurationSec)}
                    icon={Clock}
                    tone="text-iris-300"
                  />
                  <KpiCard
                    label="Reports total"
                    value={formatNum(analytics.totals.reportsTotal)}
                    icon={ShieldAlert}
                    tone="text-coral-400"
                    hint={`${analytics.totals.reportsUnresolved} unresolved`}
                  />
                  <KpiCard
                    label="Peak online today"
                    value={analytics.live.peakOnlineToday}
                    icon={Users}
                    tone="text-amber-300"
                  />
                </section>

                <SectionCard
                  title={`Daily analytics — last ${analyticsRange} days`}
                  subtitle="All charts are built from real server-side counters"
                  icon={<BarChart3 className="h-4 w-4" />}
                  right={
                    <div className="flex gap-1.5">
                      {([7, 14, 30] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setAnalyticsRange(r)}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                            analyticsRange === r
                              ? 'border-mint-400/35 bg-mint-400/15 text-mint-200'
                              : 'border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                          }`}
                        >
                          {r}d
                        </button>
                      ))}
                    </div>
                  }
                >
                  <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                    {[
                      { label: 'New users', value: rangeTotals.newUsers },
                      { label: 'Active (sum)', value: rangeTotals.activeUsers },
                      { label: 'Chats started', value: rangeTotals.chatsStarted },
                      { label: 'Chats completed', value: rangeTotals.chatsCompleted },
                      { label: 'Messages', value: rangeTotals.messagesSent },
                      { label: 'Reports', value: rangeTotals.reports },
                    ].map((s) => (
                      <div
                        key={s.label}
                        className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          {s.label}
                        </p>
                        <p className="mt-0.5 font-mono-code text-base font-bold text-white">
                          {formatNum(s.value)}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="grid gap-5 lg:grid-cols-3">
                    <div>
                      <p className="mb-1 text-xs font-semibold text-slate-300">Chats started</p>
                      <AreaChart
                        values={rangeDaily.map((d) => d.chatsStarted)}
                        labels={pickLabels(rangeDaily)}
                        color="#5decc0"
                        height={120}
                      />
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-semibold text-slate-300">Messages sent</p>
                      <AreaChart
                        values={rangeDaily.map((d) => d.messagesSent)}
                        labels={pickLabels(rangeDaily)}
                        color="#9b8cff"
                        height={120}
                      />
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-semibold text-slate-300">Active users</p>
                      <AreaChart
                        values={rangeDaily.map((d) => d.activeUsers)}
                        labels={pickLabels(rangeDaily)}
                        color="#ff8fa3"
                        height={120}
                      />
                    </div>
                  </div>
                </SectionCard>

                <div className="grid gap-4 lg:grid-cols-2">
                  {[
                    { title: 'Weekly breakdown', subtitle: 'Last 4 weeks (7-day buckets)', rows: weeklyBuckets.map((w) => ({ key: w.label, ...sumBucket(w.items) })) },
                    { title: 'Monthly breakdown', subtitle: 'Grouped by calendar month', rows: monthlyBuckets.map((m) => ({ key: m.month, ...sumBucket(m.items) })) },
                  ].map((block) => (
                    <SectionCard
                      key={block.title}
                      title={block.title}
                      subtitle={block.subtitle}
                      icon={<TrendingUp className="h-4 w-4" />}
                    >
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[420px] text-left text-xs">
                          <thead>
                            <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              <th className="py-2 pr-2">Range</th>
                              <th className="py-2 px-2 text-right">New</th>
                              <th className="py-2 px-2 text-right">Active</th>
                              <th className="py-2 px-2 text-right">Started</th>
                              <th className="py-2 px-2 text-right">Done</th>
                              <th className="py-2 pl-2 text-right">Msgs</th>
                            </tr>
                          </thead>
                          <tbody>
                            {block.rows.map((row) => (
                              <tr key={row.key} className="border-t border-white/[0.06]">
                                <td className="py-2 pr-2 font-mono-code text-slate-300">{row.key}</td>
                                <td className="py-2 px-2 text-right font-mono-code text-slate-200">{row.newUsers}</td>
                                <td className="py-2 px-2 text-right font-mono-code text-slate-200">{row.activeUsers}</td>
                                <td className="py-2 px-2 text-right font-mono-code text-mint-300">{row.chatsStarted}</td>
                                <td className="py-2 px-2 text-right font-mono-code text-slate-200">{row.chatsCompleted}</td>
                                <td className="py-2 pl-2 text-right font-mono-code text-iris-300">{row.messagesSent}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </SectionCard>
                  ))}
                </div>

                <SectionCard
                  title="Daily breakdown"
                  subtitle={`Per-day counters for the last ${analyticsRange} days (newest first)`}
                  icon={<Clock className="h-4 w-4" />}
                >
                  <div className="max-h-80 overflow-auto">
                    <table className="w-full min-w-[560px] text-left text-xs">
                      <thead className="sticky top-0 bg-[#080b14]">
                        <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          <th className="py-2 pr-2">Date</th>
                          <th className="py-2 px-2 text-right">New users</th>
                          <th className="py-2 px-2 text-right">Active</th>
                          <th className="py-2 px-2 text-right">Started</th>
                          <th className="py-2 px-2 text-right">Completed</th>
                          <th className="py-2 px-2 text-right">Messages</th>
                          <th className="py-2 pl-2 text-right">Reports</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...rangeDaily].reverse().map((d) => (
                          <tr key={d.date} className="border-t border-white/[0.06]">
                            <td className="py-2 pr-2 font-mono-code text-slate-300">{d.date}</td>
                            <td className="py-2 px-2 text-right font-mono-code text-slate-200">{d.newUsers}</td>
                            <td className="py-2 px-2 text-right font-mono-code text-slate-200">{d.activeUsers}</td>
                            <td className="py-2 px-2 text-right font-mono-code text-mint-300">{d.chatsStarted}</td>
                            <td className="py-2 px-2 text-right font-mono-code text-slate-200">{d.chatsCompleted}</td>
                            <td className="py-2 px-2 text-right font-mono-code text-iris-300">{d.messagesSent}</td>
                            <td className="py-2 pl-2 text-right font-mono-code text-coral-400">{d.reports}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </SectionCard>
              </div>
            )}

            {/* ============ SYSTEM ============ */}
            {activeTab === 'system' && (
              <div className="space-y-4">
                <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                  <KpiCard
                    label="Server status"
                    value={system.health.status === 'operational' ? 'Healthy' : 'Degraded'}
                    icon={Server}
                    tone={system.health.status === 'operational' ? 'text-mint-300' : 'text-amber-300'}
                    hint={`Node ${system.health.nodeVersion}`}
                  />
                  <KpiCard
                    label="Uptime"
                    value={formatUptime(system.health.uptimeSeconds)}
                    icon={Clock}
                    tone="text-sky-300"
                    hint={`${system.health.cpuCount} CPU cores`}
                  />
                  <KpiCard
                    label="API requests"
                    value={formatNum(system.requests.total)}
                    icon={Activity}
                    hint={`${system.requests.avgLatencyMs}ms avg · ${system.requests.p95LatencyMs}ms p95`}
                  />
                  <KpiCard
                    label="API errors"
                    value={formatNum(system.requests.errors)}
                    icon={AlertTriangle}
                    tone={system.requests.errors > 0 ? 'text-coral-400' : 'text-mint-300'}
                    hint={`${system.requests.errorRate}% error rate`}
                  />
                </section>

                <div className="grid gap-4 lg:grid-cols-2">
                  <SectionCard
                    title="Server health"
                    subtitle="Runtime diagnostics from the live process"
                    icon={<Server className="h-4 w-4" />}
                  >
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: 'Status', value: system.health.status },
                        { label: 'Platform', value: system.health.platform },
                        { label: 'Node version', value: system.health.nodeVersion },
                        { label: 'Load avg (1m)', value: system.health.loadAverage1m.toFixed(2) },
                        { label: 'Memory RSS', value: `${system.health.memoryRssMb} MB` },
                        { label: 'Heap used', value: `${system.health.memoryHeapUsedMb} MB` },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5"
                        >
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            {row.label}
                          </p>
                          <p className="mt-0.5 truncate font-mono-code text-sm font-bold text-white">
                            {row.value}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2.5 rounded-xl border border-mint-400/20 bg-mint-400/[0.05] px-3 py-2.5">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-mint-200">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Database · {system.health.database.mode} ({system.health.database.status})
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">
                        {system.health.database.note}
                      </p>
                    </div>
                  </SectionCard>

                  <SectionCard
                    title="API performance"
                    subtitle="Measured live across every /api request"
                    icon={<Activity className="h-4 w-4" />}
                  >
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: 'Total requests', value: formatNum(system.requests.total) },
                        { label: 'Errors (4xx/5xx)', value: formatNum(system.requests.errors) },
                        { label: 'Error rate', value: `${system.requests.errorRate}%` },
                        { label: 'Avg latency', value: `${system.requests.avgLatencyMs} ms` },
                        { label: 'p95 latency', value: `${system.requests.p95LatencyMs} ms` },
                        {
                          label: 'Online now',
                          value: `${data.stats.onlineUsers} / ${data.stats.activeChats}`,
                        },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5"
                        >
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            {row.label}
                          </p>
                          <p className="mt-0.5 font-mono-code text-sm font-bold text-white">
                            {row.value}
                          </p>
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5 text-xs leading-relaxed text-slate-400">
                      API errors and latencies are sampled per request. The latest 200 errors are
                      retained in memory for review below.
                    </p>
                  </SectionCard>
                </div>

                <SectionCard
                  title="Recent API errors"
                  subtitle="Latest server-side failures captured by the API monitor"
                  icon={<AlertTriangle className="h-4 w-4 text-coral-400" />}
                  right={
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono-code text-xs text-slate-300">
                      {system.errors.length} captured
                    </span>
                  }
                >
                  {system.errors.length === 0 ? (
                    <p className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-5 text-center text-sm text-slate-400">
                      No API errors captured since the server started.
                    </p>
                  ) : (
                    <div className="max-h-72 overflow-auto">
                      <table className="w-full min-w-[640px] text-left text-xs">
                        <thead className="sticky top-0 bg-[#080b14]">
                          <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            <th className="py-2 pr-2">Time</th>
                            <th className="py-2 pr-2">Method</th>
                            <th className="py-2 pr-2">Path</th>
                            <th className="py-2 pr-2">Status</th>
                            <th className="py-2 pl-2">Message</th>
                          </tr>
                        </thead>
                        <tbody>
                          {system.errors.map((entry) => (
                            <tr key={entry.id} className="border-t border-white/[0.06]">
                              <td className="whitespace-nowrap py-2 pr-2 font-mono-code text-slate-400">
                                {formatClock(entry.timestamp)}
                              </td>
                              <td className="py-2 pr-2 font-mono-code font-bold text-slate-300">
                                {entry.method}
                              </td>
                              <td className="max-w-[220px] truncate py-2 pr-2 font-mono-code text-slate-300">
                                {entry.path}
                              </td>
                              <td className="py-2 pr-2">
                                <span className="rounded-md border border-coral-400/35 bg-coral-400/10 px-1.5 py-0.5 font-mono-code text-[11px] font-bold text-rose-200">
                                  {entry.status}
                                </span>
                              </td>
                              <td className="max-w-[320px] truncate py-2 pl-2 text-slate-400">
                                {entry.message}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </SectionCard>

                <SectionCard
                  title="Audit log"
                  subtitle="Admin actions and system events, newest first"
                  icon={<Clock className="h-4 w-4" />}
                  right={
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        value={auditSearch}
                        onChange={(e) => {
                          setAuditSearch(e.target.value);
                          setAuditPage(0);
                        }}
                        placeholder="Search action, actor..."
                        className="w-48 rounded-xl border border-white/10 bg-[#0b0f1c]/90 py-2 pl-8 pr-3 text-xs text-white placeholder-slate-500 focus:border-mint-400/40 focus:outline-none"
                      />
                    </div>
                  }
                >
                  {pagedAuditLogs.length === 0 ? (
                    <p className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-5 text-center text-sm text-slate-400">
                      No audit entries match this filter.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[680px] border-separate border-spacing-y-1.5 text-left text-sm">
                        <thead>
                          <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            <th className="px-3 py-1.5">Time</th>
                            <th className="px-3 py-1.5">Actor</th>
                            <th className="px-3 py-1.5">Action</th>
                            <th className="px-3 py-1.5">Target</th>
                            <th className="px-3 py-1.5">Detail</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedAuditLogs.map((entry) => (
                            <tr key={entry.id} className="bg-white/[0.02]">
                              <td className="whitespace-nowrap rounded-l-xl px-3 py-2.5 font-mono-code text-xs text-slate-400">
                                {formatClock(entry.timestamp)}
                              </td>
                              <td className="px-3 py-2.5">
                                <span className="font-mono-code text-xs text-slate-200">
                                  {entry.actor}
                                </span>
                                <span
                                  className={`ml-1.5 rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                    entry.role === 'owner'
                                      ? 'border-mint-400/30 bg-mint-400/10 text-mint-300'
                                      : entry.role === 'moderator'
                                        ? 'border-iris-400/30 bg-iris-400/10 text-iris-300'
                                        : 'border-white/15 bg-white/[0.05] text-slate-400'
                                  }`}
                                >
                                  {entry.role}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 font-mono-code text-xs font-semibold text-mint-300">
                                {entry.action}
                              </td>
                              <td className="max-w-[180px] truncate px-3 py-2.5 font-mono-code text-xs text-slate-300">
                                {entry.target || '—'}
                              </td>
                              <td className="max-w-[260px] truncate rounded-r-xl px-3 py-2.5 text-xs text-slate-400">
                                {entry.detail || '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <Pagination
                    page={safeAuditPage}
                    pageCount={auditPageCount}
                    onChange={setAuditPage}
                    total={filteredAuditLogs.length}
                    pageSize={AUDIT_PAGE_SIZE}
                  />
                </SectionCard>
              </div>
            )}

            {/* ============ SETTINGS ============ */}
            {activeTab === 'settings' && (
              <div className="space-y-4">
                {!canManage ? (
                  <div className="uc-panel p-6 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-iris-400/30 bg-iris-400/10 text-iris-300">
                      <Lock className="h-5 w-5" />
                    </div>
                    <h2 className="uc-display mt-3 text-lg font-bold text-white">
                      Owner access required
                    </h2>
                    <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-slate-400">
                      You are signed in with the moderator role. Site controls, feature toggles
                      and ad management are restricted to the owner account.
                    </p>
                  </div>
                ) : (
                  <>
                    <SectionCard
                      title="Site controls"
                      subtitle="Applies instantly and broadcasts to every connected client"
                      icon={<Megaphone className="h-4 w-4" />}
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
                              <Power className="h-4 w-4 text-amber-300" />
                              Maintenance mode
                            </p>
                            <p className="mt-0.5 text-xs text-slate-400">
                              Shows the maintenance screen to visitors instead of the chat app.
                            </p>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={configDraft.maintenanceMode}
                            onClick={() =>
                              setConfigDraft((cur) => ({
                                ...cur,
                                maintenanceMode: !cur.maintenanceMode,
                              }))
                            }
                            className={`relative h-7 w-12 shrink-0 rounded-full border transition ${
                              configDraft.maintenanceMode
                                ? 'border-amber-400/50 bg-amber-400/30'
                                : 'border-white/15 bg-white/[0.06]'
                            }`}
                            aria-label="Toggle maintenance mode"
                          >
                            <span
                              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                                configDraft.maintenanceMode ? 'left-6' : 'left-0.5'
                              }`}
                            />
                          </button>
                        </div>

                        <div>
                          <label
                            htmlFor="admin-announcement"
                            className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400"
                          >
                            Announcement banner
                          </label>
                          <textarea
                            id="admin-announcement"
                            value={configDraft.announcement}
                            onChange={(e) =>
                              setConfigDraft((cur) => ({
                                ...cur,
                                announcement: e.target.value.slice(0, 240),
                              }))
                            }
                            rows={3}
                            placeholder="Optional message shown at the top of the app (max 240 chars)"
                            className={`${inputCls} resize-none`}
                          />
                          <p className="mt-1 text-right font-mono-code text-[11px] text-slate-500">
                            {configDraft.announcement.length}/240
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleSaveConfig()}
                          disabled={
                            busyKey === 'config' ||
                            (configDraft.maintenanceMode === data.config.maintenanceMode &&
                              configDraft.announcement === data.config.announcement)
                          }
                          className="uc-btn uc-btn-primary px-4 py-2.5 text-sm disabled:opacity-50"
                        >
                          {busyKey === 'config' ? (
                            <RefreshCw className="h-4 w-4 animate-spin" />
                          ) : (
                            <Save className="h-4 w-4" />
                          )}
                          <span>Save & broadcast</span>
                        </button>
                      </div>
                    </SectionCard>

                    <SectionCard
                      title="Feature toggles"
                      subtitle="Turn product features on or off for everyone in real time"
                      icon={<Settings className="h-4 w-4" />}
                    >
                      <div className="space-y-2">
                        {FEATURE_META.map((feature) => {
                          const enabled = data.config.features[feature.key];
                          const busy = busyKey === `feature_${feature.key}`;
                          return (
                            <div
                              key={feature.key}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold text-slate-100">
                                  {feature.label}
                                </p>
                                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                                  {feature.desc}
                                </p>
                              </div>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={enabled}
                                aria-label={`Toggle ${feature.label}`}
                                disabled={busy}
                                onClick={() => void handleToggleFeature(feature.key)}
                                className={`relative h-7 w-12 shrink-0 rounded-full border transition disabled:opacity-50 ${
                                  enabled
                                    ? 'border-mint-400/50 bg-mint-400/30'
                                    : 'border-white/15 bg-white/[0.06]'
                                }`}
                              >
                                <span
                                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                                    enabled ? 'left-6' : 'left-0.5'
                                  }`}
                                />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </SectionCard>

                    <SectionCard
                      title="Sponsored slots"
                      subtitle="House and sponsor ads shown on the landing page when the feature is enabled"
                      icon={<Megaphone className="h-4 w-4" />}
                      right={
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono-code text-xs text-slate-300">
                          {data.config.ads.length} / 10 slots
                        </span>
                      }
                    >
                      <div className="grid gap-4 lg:grid-cols-5">
                        <form
                          className="space-y-2.5 lg:col-span-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSaveAd(adDraft);
                          }}
                        >
                          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                            {adDraft.id ? (
                              <>
                                <Pencil className="h-3.5 w-3.5 text-mint-300" />
                                Editing slot
                              </>
                            ) : (
                              <>
                                <Plus className="h-3.5 w-3.5 text-mint-300" />
                                New slot
                              </>
                            )}
                          </p>
                          <input
                            type="text"
                            value={adDraft.title}
                            onChange={(e) =>
                              setAdDraft((cur) => ({ ...cur, title: e.target.value.slice(0, 60) }))
                            }
                            placeholder="Title *"
                            required
                            className={inputCls}
                          />
                          <input
                            type="text"
                            value={adDraft.description}
                            onChange={(e) =>
                              setAdDraft((cur) => ({
                                ...cur,
                                description: e.target.value.slice(0, 140),
                              }))
                            }
                            placeholder="Short description"
                            className={inputCls}
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={adDraft.url}
                              onChange={(e) =>
                                setAdDraft((cur) => ({ ...cur, url: e.target.value }))
                              }
                              placeholder="https://..."
                              className={inputCls}
                            />
                            <input
                              type="text"
                              value={adDraft.cta}
                              onChange={(e) =>
                                setAdDraft((cur) => ({
                                  ...cur,
                                  cta: e.target.value.slice(0, 24),
                                }))
                              }
                              placeholder="CTA label"
                              className={inputCls}
                            />
                          </div>
                          <label className="flex items-center gap-2 text-xs text-slate-300">
                            <input
                              type="checkbox"
                              checked={adDraft.enabled}
                              onChange={(e) =>
                                setAdDraft((cur) => ({ ...cur, enabled: e.target.checked }))
                              }
                              className="h-4 w-4 accent-[#34e3b0]"
                            />
                            Visible on landing page
                          </label>
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="submit"
                              disabled={
                                busyKey === 'ad_new' ||
                                (Boolean(adDraft.id) && busyKey === `ad_${adDraft.id}`)
                              }
                              className="uc-btn uc-btn-primary px-4 py-2 text-sm disabled:opacity-50"
                            >
                              <Save className="h-4 w-4" />
                              <span>{adDraft.id ? 'Update slot' : 'Add slot'}</span>
                            </button>
                            {adDraft.id && (
                              <button
                                type="button"
                                onClick={() => setAdDraft({ ...EMPTY_AD_DRAFT })}
                                className="uc-btn uc-btn-ghost px-4 py-2 text-sm"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </form>

                        <div className="space-y-2 lg:col-span-3">
                          {data.config.ads.length === 0 ? (
                            <p className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-6 text-center text-sm text-slate-400">
                              No ad slots yet. Add one with the form.
                            </p>
                          ) : (
                            data.config.ads.map((ad) => (
                              <div
                                key={ad.id}
                                className={`rounded-2xl border p-3.5 transition ${
                                  adDraft.id === ad.id
                                    ? 'border-mint-400/35 bg-mint-400/[0.06]'
                                    : 'border-white/[0.08] bg-white/[0.02]'
                                }`}
                              >
                                <div className="flex flex-wrap items-start gap-2">
                                  <div className="min-w-0 flex-1">
                                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                                      {ad.title}
                                      <span
                                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                          ad.enabled
                                            ? 'border-mint-400/30 bg-mint-400/10 text-mint-300'
                                            : 'border-white/15 bg-white/[0.05] text-slate-400'
                                        }`}
                                      >
                                        {ad.enabled ? 'Live' : 'Hidden'}
                                      </span>
                                    </p>
                                    {ad.description && (
                                      <p className="mt-1 text-xs leading-relaxed text-slate-400">
                                        {ad.description}
                                      </p>
                                    )}
                                    <p className="mt-1.5 truncate font-mono-code text-[11px] text-slate-500">
                                      {ad.url} · CTA: {ad.cta}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setAdDraft({
                                          id: ad.id,
                                          title: ad.title,
                                          description: ad.description,
                                          url: ad.url,
                                          cta: ad.cta,
                                          enabled: ad.enabled,
                                        })
                                      }
                                      className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
                                      aria-label={`Edit ${ad.title}`}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteAd(ad.id)}
                                      disabled={busyKey === `ad_${ad.id}`}
                                      className="rounded-lg border border-coral-400/30 bg-coral-400/10 p-2 text-rose-200 transition hover:bg-coral-400/20 disabled:opacity-50"
                                      aria-label={`Delete ${ad.title}`}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))
                          )}
                          <p className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5 text-xs leading-relaxed text-slate-400">
                            Ads only appear on the landing page when the{' '}
                            <strong className="text-slate-200">Sponsored slots</strong> feature
                            toggle is on. Changes broadcast instantly.
                          </p>
                        </div>
                      </div>
                    </SectionCard>
                  </>
                )}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Live report alert */}
      {liveAlert && (
        <div
          className="animate-pop-in fixed bottom-4 right-4 z-50 w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-coral-400/40 bg-[#120a10]/95 p-4 shadow-2xl backdrop-blur-xl"
          role="alert"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-coral-400/35 bg-coral-400/10 text-coral-400">
              <ShieldAlert className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-white">New moderation report</p>
              <p className="mt-0.5 text-xs text-slate-300">
                <span className="font-mono-code text-rose-200">{liveAlert.reason.replace(/_/g, ' ')}</span>{' '}
                · <span className="font-mono-code">{liveAlert.reportedAnonId}</span>
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('moderation');
                    setExpandedReportId(liveAlert.id);
                    setLiveAlert(null);
                  }}
                  className="rounded-lg border border-coral-400/40 bg-coral-400/15 px-2.5 py-1.5 text-xs font-semibold text-rose-100 transition hover:bg-coral-400/25"
                >
                  Review report
                </button>
                <button
                  type="button"
                  onClick={() => setLiveAlert(null)}
                  className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.1]"
                >
                  Dismiss
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveAlert(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Close alert"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
