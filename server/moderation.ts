import type {
  AdSlot,
  FeatureToggles,
  ModerationReportSummary,
  ReportReason,
  SiteControlConfig,
  WireMessage,
} from '../shared/types';
import { recordReport } from './analytics';

export interface TrustRecord {
  violations: number;
  reportsReceived: number;
  quietZoneUntil: number;
  bannedUntil: number;
  lastUpdated: number;
}

export interface ModerationReportRecord extends ModerationReportSummary {
  expiresAt: number;
}

const trustStore = new Map<string, TrustRecord>();
const reportStore: ModerationReportRecord[] = [];
const rateWindows = new Map<string, number[]>();

const DEFAULT_FEATURES: FeatureToggles = {
  interestMatching: true,
  friendRequests: true,
  promptCards: true,
  talkAgain: true,
  adsEnabled: true,
};

const DEFAULT_ADS: AdSlot[] = [
  {
    id: 'ad_house',
    title: 'UnknownChat',
    description: 'No signup, no history. Share a fresh chat with a friend.',
    url: '#',
    cta: 'Learn more',
    enabled: true,
  },
];

const MAX_ADS = 10;

let siteConfig: SiteControlConfig = {
  maintenanceMode: false,
  announcement: '',
  features: { ...DEFAULT_FEATURES },
  ads: DEFAULT_ADS.map((ad) => ({ ...ad })),
};

function cloneConfig(config: SiteControlConfig): SiteControlConfig {
  return {
    maintenanceMode: config.maintenanceMode,
    announcement: config.announcement,
    features: { ...config.features },
    ads: config.ads.map((ad) => ({ ...ad })),
  };
}

function sanitizeAd(raw: Partial<AdSlot>, fallbackId?: string): AdSlot | null {
  if (!raw || typeof raw !== 'object') return null;
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 60) : '';
  const description =
    typeof raw.description === 'string' ? raw.description.trim().slice(0, 140) : '';
  const cta = typeof raw.cta === 'string' && raw.cta.trim() ? raw.cta.trim().slice(0, 24) : 'Open';
  const rawUrl = typeof raw.url === 'string' ? raw.url.trim() : '';
  const url = /^https?:\/\/\S+$/i.test(rawUrl) || rawUrl === '#' ? rawUrl : '#';
  if (!title) return null;
  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim().slice(0, 40)
        : fallbackId || `ad_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title,
    description,
    url,
    cta,
    enabled: raw.enabled !== false,
  };
}

export function getSiteConfig(): SiteControlConfig {
  return cloneConfig(siteConfig);
}

/** Public config: only enabled ads, and none when ads are switched off. */
export function getPublicSiteConfig(): SiteControlConfig {
  const config = cloneConfig(siteConfig);
  config.ads = config.features.adsEnabled ? config.ads.filter((ad) => ad.enabled) : [];
  return config;
}

export function updateSiteConfig(partial: Partial<SiteControlConfig>): SiteControlConfig {
  if (typeof partial.maintenanceMode === 'boolean') {
    siteConfig.maintenanceMode = partial.maintenanceMode;
  }
  if (typeof partial.announcement === 'string') {
    siteConfig.announcement = partial.announcement.trim().slice(0, 240);
  }
  if (partial.features && typeof partial.features === 'object') {
    updateFeatures(partial.features);
  }
  if (Array.isArray(partial.ads)) {
    const sanitized = partial.ads
      .slice(0, MAX_ADS)
      .map((ad) => sanitizeAd(ad))
      .filter((ad): ad is AdSlot => Boolean(ad));
    siteConfig.ads = sanitized;
  }
  return getSiteConfig();
}

export function updateFeatures(partial: Partial<FeatureToggles>): FeatureToggles {
  if (partial && typeof partial === 'object') {
    for (const key of Object.keys(DEFAULT_FEATURES) as Array<keyof FeatureToggles>) {
      if (typeof partial[key] === 'boolean') {
        siteConfig.features[key] = partial[key] as boolean;
      }
    }
  }
  return { ...siteConfig.features };
}

export function upsertAd(raw: Partial<AdSlot>): AdSlot | null {
  const existing = raw?.id ? siteConfig.ads.find((ad) => ad.id === raw.id) : undefined;
  const sanitized = sanitizeAd({ ...raw, id: existing?.id || raw?.id });
  if (!sanitized) return null;

  if (existing) {
    Object.assign(existing, sanitized);
    return { ...existing };
  }

  if (siteConfig.ads.length >= MAX_ADS) return null;
  siteConfig.ads.push(sanitized);
  return { ...sanitized };
}

export function deleteAd(id: string): boolean {
  const idx = siteConfig.ads.findIndex((ad) => ad.id === id);
  if (idx < 0) return false;
  siteConfig.ads.splice(idx, 1);
  return true;
}

const QUIET_ZONE_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const REPORT_RETENTION_MS = 24 * 60 * 60 * 1000; // 24 hours max for reported evidence
const TRUST_RETENTION_MS = 24 * 60 * 60 * 1000; // idle trust records are pruned after 24h
const RATE_WINDOW_RETENTION_MS = 60 * 1000; // stale per-socket rate windows are pruned after 1m

const BLOCKED_URL_REGEX =
  /(https?:\/\/[^\s]+|www\.[^\s]+|\b[a-z0-9-]+\.(xyz|tk|ml|ga|cf|gq|top|click|link|ru|bit\.ly|tinyurl)\b)/i;

const EXPLICIT_OR_ABUSE_PATTERNS: RegExp[] = [
  /\b(cp|child\s*porn|underage\s*nude|loli)\b/i,
  /\b(send\s*nudes?|nude\s*pic|dick\s*pic|sex\s*chat|cam\s*sex|horny\s*girl|call\s*girl|escort)\b/i,
  /\b(telegram\s*@\w+|t\.me\/\w+|whatsapp\s*me\s*for\s*fun)\b/i,
  /\b(kill\s*yourself|kys|rape\s*you)\b/i,
];

const SPAM_REPEAT_REGEX = /(.)\1{14,}/;

export function getTrustRecord(anonId: string): TrustRecord {
  const existing = trustStore.get(anonId);
  if (existing) return existing;
  const fresh: TrustRecord = {
    violations: 0,
    reportsReceived: 0,
    quietZoneUntil: 0,
    bannedUntil: 0,
    lastUpdated: Date.now(),
  };
  trustStore.set(anonId, fresh);
  return fresh;
}

export function isInQuietZone(anonId: string): boolean {
  const rec = trustStore.get(anonId);
  if (!rec) return false;
  return rec.quietZoneUntil > Date.now();
}

export function isBanned(anonId: string): boolean {
  const rec = trustStore.get(anonId);
  if (!rec) return false;
  return rec.bannedUntil > Date.now();
}

export function setQuietZone(anonId: string, durationMs: number): void {
  const rec = getTrustRecord(anonId);
  rec.quietZoneUntil = durationMs > 0 ? Date.now() + durationMs : 0;
  rec.lastUpdated = Date.now();
}

export function setBan(anonId: string, durationMs: number): void {
  const rec = getTrustRecord(anonId);
  rec.bannedUntil = durationMs > 0 ? Date.now() + durationMs : 0;
  rec.lastUpdated = Date.now();
}

export function releaseUser(anonId: string): void {
  const rec = getTrustRecord(anonId);
  rec.violations = 0;
  rec.quietZoneUntil = 0;
  rec.bannedUntil = 0;
  rec.lastUpdated = Date.now();
}

export function flagViolation(anonId: string, weight = 1): boolean {
  const rec = getTrustRecord(anonId);
  rec.violations += weight;
  rec.lastUpdated = Date.now();
  if (rec.violations >= 3) {
    rec.quietZoneUntil = Date.now() + QUIET_ZONE_DURATION_MS;
    return true;
  }
  return false;
}

export function checkMessageRateLimit(socketId: string): { allowed: boolean; retryAfterMs?: number } {
  const now = Date.now();
  const windowMs = 6000;
  const maxMsgs = 7;

  const timestamps = (rateWindows.get(socketId) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxMsgs) {
    const oldest = timestamps[0];
    return { allowed: false, retryAfterMs: Math.max(500, windowMs - (now - oldest)) };
  }
  timestamps.push(now);
  rateWindows.set(socketId, timestamps);
  return { allowed: true };
}

export function clearRateLimit(socketId: string): void {
  rateWindows.delete(socketId);
}

export function sanitizeAndFilterMessage(
  rawText: string,
  anonId: string,
): { ok: true; text: string } | { ok: false; reason: string; quietZoned: boolean } {
  if (typeof rawText !== 'string') {
    return { ok: false, reason: 'Invalid message payload.', quietZoned: false };
  }

  const trimmed = rawText.replace(/\u0000/g, '').trim();
  if (!trimmed) {
    return { ok: false, reason: 'Message cannot be empty.', quietZoned: false };
  }

  if (trimmed.length > 1000) {
    return { ok: false, reason: 'Message exceeds 1000 character limit.', quietZoned: false };
  }

  if (SPAM_REPEAT_REGEX.test(trimmed)) {
    const quietZoned = flagViolation(anonId, 1);
    return {
      ok: false,
      reason: 'Message blocked by anti-spam filter (excessive repeated characters).',
      quietZoned,
    };
  }

  if (BLOCKED_URL_REGEX.test(trimmed)) {
    const quietZoned = flagViolation(anonId, 1);
    return {
      ok: false,
      reason: 'External links are disabled to protect users from spam and phishing.',
      quietZoned,
    };
  }

  for (const pattern of EXPLICIT_OR_ABUSE_PATTERNS) {
    if (pattern.test(trimmed)) {
      const quietZoned = flagViolation(anonId, 2);
      return {
        ok: false,
        reason: 'Message blocked by community safety filter.',
        quietZoned,
      };
    }
  }

  return { ok: true, text: trimmed };
}

async function dispatchWebhookAlert(report: ModerationReportRecord): Promise<void> {
  const discordUrl = process.env.DISCORD_WEBHOOK_URL;
  const tgToken = process.env.TELEGRAM_BOT_TOKEN;
  const tgChatId = process.env.TELEGRAM_CHAT_ID;

  const summary =
    `🚨 UnknownChat BD Report [${report.reason.toUpperCase()}]\n` +
    `• Reported: ${report.reportedAnonId}\n` +
    `• Reporter: ${report.reporterAnonId}\n` +
    (report.details ? `• Details: ${report.details}\n` : '') +
    `• Last messages captured: ${report.last50Messages.length}`;

  if (discordUrl) {
    try {
      await fetch(discordUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: summary }),
      });
    } catch {
      // ignore webhook delivery failures
    }
  }

  if (tgToken && tgChatId) {
    try {
      await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: tgChatId, text: summary }),
      });
    } catch {
      // ignore webhook delivery failures
    }
  }
}

export function recordModerationReport(params: {
  roomId: string;
  reporterAnonId: string;
  reportedAnonId: string;
  reason: ReportReason;
  details?: string;
  roomMessages: WireMessage[];
}): { quietZoned: boolean; report: ModerationReportRecord } {
  const now = Date.now();
  const last50 = params.roomMessages.slice(-50).map((m) => ({
    fromAnonId: m.fromAnonId,
    text: m.text,
    timestamp: m.timestamp,
  }));

  const report: ModerationReportRecord = {
    id: `rep_${now}_${Math.random().toString(36).slice(2, 8)}`,
    roomId: params.roomId,
    reporterAnonId: params.reporterAnonId,
    reportedAnonId: params.reportedAnonId,
    reason: params.reason,
    details: params.details?.slice(0, 300),
    createdAt: now,
    expiresAt: now + REPORT_RETENTION_MS,
    resolved: false,
    last50Messages: last50,
  };

  reportStore.unshift(report);

  // Purge expired reports
  for (let i = reportStore.length - 1; i >= 0; i--) {
    if (reportStore[i].expiresAt <= now) {
      reportStore.splice(i, 1);
    }
  }

  const targetRec = getTrustRecord(params.reportedAnonId);
  targetRec.reportsReceived += 1;
  targetRec.lastUpdated = now;

  const severe = params.reason === 'underage' || params.reason === 'explicit';
  let quietZoned = false;
  if (severe || targetRec.reportsReceived >= 2) {
    targetRec.quietZoneUntil = now + QUIET_ZONE_DURATION_MS;
    quietZoned = true;
  }

  void dispatchWebhookAlert(report);
  recordReport();

  return { quietZoned, report };
}

export function resolveReport(reportId: string): boolean {
  const found = reportStore.find((r) => r.id === reportId);
  if (!found) return false;
  found.resolved = true;
  return true;
}

export function pruneModerationState(now = Date.now()): void {
  // Drop expired reports
  for (let i = reportStore.length - 1; i >= 0; i--) {
    if (reportStore[i].expiresAt <= now) {
      reportStore.splice(i, 1);
    }
  }

  // Drop idle trust records that have no active restrictions
  for (const [anonId, rec] of trustStore.entries()) {
    const hasActiveRestriction = rec.quietZoneUntil > now || rec.bannedUntil > now;
    if (!hasActiveRestriction && now - rec.lastUpdated > TRUST_RETENTION_MS) {
      trustStore.delete(anonId);
    }
  }

  // Drop stale rate-limit windows
  for (const [socketId, stamps] of rateWindows.entries()) {
    const newest = stamps[stamps.length - 1];
    if (!newest || now - newest > RATE_WINDOW_RETENTION_MS) {
      rateWindows.delete(socketId);
    }
  }
}

export function getModerationStats(): {
  activeReports: number;
  unresolvedReports: number;
  quietZoneActiveCount: number;
  bannedCount: number;
} {
  const now = Date.now();
  let quietZoneActiveCount = 0;
  let bannedCount = 0;
  for (const rec of trustStore.values()) {
    if (rec.quietZoneUntil > now) quietZoneActiveCount++;
    if (rec.bannedUntil > now) bannedCount++;
  }
  const active = reportStore.filter((r) => r.expiresAt > now);
  return {
    activeReports: active.length,
    unresolvedReports: active.filter((r) => !r.resolved).length,
    quietZoneActiveCount,
    bannedCount,
  };
}

export function getAdminReports(): ModerationReportSummary[] {
  const now = Date.now();
  return reportStore
    .filter((r) => r.expiresAt > now)
    .slice(0, 100)
    .map(({ expiresAt: _exp, ...summary }) => summary);
}

export function getFlaggedUsers(): Array<{
  anonId: string;
  violations: number;
  reportsReceived: number;
  quietZoneUntil: number;
  bannedUntil: number;
}> {
  const list: Array<{
    anonId: string;
    violations: number;
    reportsReceived: number;
    quietZoneUntil: number;
    bannedUntil: number;
  }> = [];
  for (const [anonId, rec] of trustStore.entries()) {
    if (rec.violations > 0 || rec.reportsReceived > 0 || rec.quietZoneUntil > 0 || rec.bannedUntil > 0) {
      list.push({
        anonId,
        violations: rec.violations,
        reportsReceived: rec.reportsReceived,
        quietZoneUntil: rec.quietZoneUntil,
        bannedUntil: rec.bannedUntil,
      });
    }
  }
  return list.sort((a, b) => b.reportsReceived - a.reportsReceived || b.violations - a.violations);
}
