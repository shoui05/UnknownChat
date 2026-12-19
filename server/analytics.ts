import os from 'node:os';
import type {
  AnalyticsSnapshot,
  ApiErrorEntry,
  AuditLogEntry,
  DailyAnalyticsBucket,
  LiveStats,
  SystemSnapshot,
} from '../shared/types';

const MAX_DAILY_BUCKETS = 30;
const MAX_ERROR_ENTRIES = 200;
const MAX_AUDIT_ENTRIES = 300;
const MAX_LATENCY_SAMPLES = 1000;

const startedAt = Date.now();
const uniqueUsers = new Set<string>();
const dailyBuckets = new Map<string, DailyAnalyticsBucket>();
const dailyActiveSets = new Map<string, Set<string>>();

interface RunningTotals {
  chatsStarted: number;
  chatsCompleted: number;
  messagesSent: number;
  reportsTotal: number;
  totalChatDurationMs: number;
}

const totals: RunningTotals = {
  chatsStarted: 0,
  chatsCompleted: 0,
  messagesSent: 0,
  reportsTotal: 0,
  totalChatDurationMs: 0,
};

const apiErrors: ApiErrorEntry[] = [];
const auditLogs: AuditLogEntry[] = [];
const latencySamples: number[] = [];

let requestTotal = 0;
let requestErrors = 0;
let peakOnlineToday = 0;
let peakOnlineDate = todayKey();

function todayKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

function ensureBucket(date = todayKey()): DailyAnalyticsBucket {
  let bucket = dailyBuckets.get(date);
  if (!bucket) {
    bucket = {
      date,
      newUsers: 0,
      activeUsers: 0,
      chatsStarted: 0,
      chatsCompleted: 0,
      messagesSent: 0,
      reports: 0,
    };
    dailyBuckets.set(date, bucket);
  }
  return bucket;
}

function ensureActiveSet(date = todayKey()): Set<string> {
  let set = dailyActiveSets.get(date);
  if (!set) {
    set = new Set<string>();
    dailyActiveSets.set(date, set);
  }
  return set;
}

function pruneOldBuckets(now = Date.now()): void {
  const cutoff = now - MAX_DAILY_BUCKETS * 24 * 60 * 60 * 1000;
  for (const date of dailyBuckets.keys()) {
    if (new Date(`${date}T00:00:00.000Z`).getTime() < cutoff) {
      dailyBuckets.delete(date);
      dailyActiveSets.delete(date);
    }
  }
}

function nextId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function recordVisit(anonId: string): void {
  if (!anonId) return;
  const bucket = ensureBucket();
  const active = ensureActiveSet();

  if (!uniqueUsers.has(anonId)) {
    uniqueUsers.add(anonId);
    bucket.newUsers += 1;
  }

  if (!active.has(anonId)) {
    active.add(anonId);
    bucket.activeUsers = active.size;
  }

  pruneOldBuckets();
}

export function recordChatStarted(): void {
  totals.chatsStarted += 1;
  ensureBucket().chatsStarted += 1;
}

export function recordChatCompleted(durationMs: number): void {
  totals.chatsCompleted += 1;
  if (Number.isFinite(durationMs) && durationMs > 0) {
    totals.totalChatDurationMs += durationMs;
  }
  ensureBucket().chatsCompleted += 1;
}

export function recordMessage(): void {
  totals.messagesSent += 1;
  ensureBucket().messagesSent += 1;
}

export function recordReport(): void {
  totals.reportsTotal += 1;
  ensureBucket().reports += 1;
}

export function updateOnlinePeak(onlineUsers: number): void {
  const today = todayKey();
  if (peakOnlineDate !== today) {
    peakOnlineDate = today;
    peakOnlineToday = 0;
  }
  if (onlineUsers > peakOnlineToday) {
    peakOnlineToday = onlineUsers;
  }
}

export function recordApiRequest(
  method: string,
  path: string,
  status: number,
  durationMs: number,
  message?: string,
): void {
  requestTotal += 1;
  if (Number.isFinite(durationMs) && durationMs >= 0) {
    latencySamples.push(durationMs);
    if (latencySamples.length > MAX_LATENCY_SAMPLES) {
      latencySamples.shift();
    }
  }
  if (status >= 500) {
    requestErrors += 1;
    apiErrors.unshift({
      id: nextId('err'),
      timestamp: Date.now(),
      method,
      path,
      status,
      message: message || `HTTP ${status}`,
    });
    if (apiErrors.length > MAX_ERROR_ENTRIES) {
      apiErrors.length = MAX_ERROR_ENTRIES;
    }
  }
}

export function recordAudit(params: {
  actor: string;
  role: AuditLogEntry['role'];
  action: string;
  target?: string;
  detail?: string;
}): void {
  auditLogs.unshift({
    id: nextId('aud'),
    timestamp: Date.now(),
    actor: params.actor,
    role: params.role,
    action: params.action,
    target: params.target || '',
    detail: params.detail || '',
  });
  if (auditLogs.length > MAX_AUDIT_ENTRIES) {
    auditLogs.length = MAX_AUDIT_ENTRIES;
  }
}

function buildDailySeries(now = Date.now()): DailyAnalyticsBucket[] {
  const series: DailyAnalyticsBucket[] = [];
  for (let i = MAX_DAILY_BUCKETS - 1; i >= 0; i--) {
    const date = todayKey(now - i * 24 * 60 * 60 * 1000);
    const bucket = dailyBuckets.get(date);
    series.push(
      bucket
        ? { ...bucket }
        : {
            date,
            newUsers: 0,
            activeUsers: 0,
            chatsStarted: 0,
            chatsCompleted: 0,
            messagesSent: 0,
            reports: 0,
          },
    );
  }
  return series;
}

export function getAnalyticsSnapshot(live: LiveStats, unresolvedReports: number): AnalyticsSnapshot {
  const today = ensureBucket();
  const series = buildDailySeries();
  const last7 = series.slice(-7);
  const activeSum = last7.reduce((sum, day) => sum + day.activeUsers, 0);
  const avgDailyActiveUsers = last7.length > 0 ? activeSum / last7.length : 0;
  const completionRate =
    totals.chatsStarted > 0 ? totals.chatsCompleted / totals.chatsStarted : 0;
  const avgMessagesPerChat =
    totals.chatsStarted > 0 ? totals.messagesSent / totals.chatsStarted : 0;
  const avgChatDurationSec =
    totals.chatsCompleted > 0
      ? totals.totalChatDurationMs / 1000 / totals.chatsCompleted
      : 0;

  return {
    totals: {
      uniqueUsers: uniqueUsers.size,
      chatsStarted: totals.chatsStarted,
      chatsCompleted: totals.chatsCompleted,
      messagesSent: totals.messagesSent,
      reportsTotal: totals.reportsTotal,
      reportsUnresolved: unresolvedReports,
    },
    today: { ...today },
    daily: series,
    engagement: {
      completionRate: Number(completionRate.toFixed(3)),
      avgMessagesPerChat: Number(avgMessagesPerChat.toFixed(2)),
      avgChatDurationSec: Number(avgChatDurationSec.toFixed(1)),
      avgDailyActiveUsers: Number(avgDailyActiveUsers.toFixed(1)),
    },
    live: { ...live, peakOnlineToday },
  };
}

export function getSystemSnapshot(): SystemSnapshot {
  const memory = process.memoryUsage();
  const load = os.loadavg();
  const sorted = [...latencySamples].sort((a, b) => a - b);
  const avgLatency =
    sorted.length > 0 ? sorted.reduce((s, n) => s + n, 0) / sorted.length : 0;
  const p95 =
    sorted.length > 0 ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 0;
  const errorRate = requestTotal > 0 ? requestErrors / requestTotal : 0;

  return {
    health: {
      status: requestErrors === 0 || errorRate < 0.05 ? 'operational' : 'degraded',
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      memoryRssMb: Number((memory.rss / 1024 / 1024).toFixed(1)),
      memoryHeapUsedMb: Number((memory.heapUsed / 1024 / 1024).toFixed(1)),
      cpuCount: os.cpus().length,
      loadAverage1m: Number((load[0] || 0).toFixed(2)),
      nodeVersion: process.version,
      platform: `${os.type()} ${os.release()}`,
      database: {
        mode: 'in-memory',
        status: 'operational',
        note: 'Chat, moderation and analytics state live in server memory and reset on restart.',
      },
    },
    requests: {
      total: requestTotal,
      errors: requestErrors,
      errorRate: Number(errorRate.toFixed(4)),
      avgLatencyMs: Number(avgLatency.toFixed(1)),
      p95LatencyMs: Number(p95.toFixed(1)),
    },
    errors: [...apiErrors],
    auditLogs: [...auditLogs],
  };
}
