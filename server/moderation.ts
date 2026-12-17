import type { ReportReason, WireMessage } from '../shared/types';

export interface TrustRecord {
  violations: number;
  reportsReceived: number;
  quietZoneUntil: number;
  lastUpdated: number;
}

export interface ModerationReportRecord {
  id: string;
  roomId: string;
  reporterAnonId: string;
  reportedAnonId: string;
  reason: ReportReason;
  details?: string;
  createdAt: number;
  expiresAt: number;
  last50Messages: Array<{
    fromAnonId: string;
    text: string;
    timestamp: number;
  }>;
}

const trustStore = new Map<string, TrustRecord>();
const reportStore: ModerationReportRecord[] = [];
const rateWindows = new Map<string, number[]>();

const QUIET_ZONE_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const REPORT_RETENTION_MS = 24 * 60 * 60 * 1000; // 24 hours max for reported evidence

// Patterns to guard against spam, phishing links, severe harassment, and underage solicitation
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

export function recordModerationReport(params: {
  roomId: string;
  reporterAnonId: string;
  reportedAnonId: string;
  reason: ReportReason;
  details?: string;
  roomMessages: WireMessage[];
}): { quietZoned: boolean } {
  const now = Date.now();
  const last50 = params.roomMessages.slice(-50).map((m) => ({
    fromAnonId: m.fromAnonId,
    text: m.text,
    timestamp: m.timestamp,
  }));

  reportStore.push({
    id: `rep_${now}_${Math.random().toString(36).slice(2, 8)}`,
    roomId: params.roomId,
    reporterAnonId: params.reporterAnonId,
    reportedAnonId: params.reportedAnonId,
    reason: params.reason,
    details: params.details?.slice(0, 300),
    createdAt: now,
    expiresAt: now + REPORT_RETENTION_MS,
    last50Messages: last50,
  });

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
  if (severe || targetRec.reportsReceived >= 2) {
    targetRec.quietZoneUntil = now + QUIET_ZONE_DURATION_MS;
    return { quietZoned: true };
  }

  return { quietZoned: false };
}

export function getModerationStats(): { activeReports: number; quietZoneActiveCount: number } {
  const now = Date.now();
  let quietZoneActiveCount = 0;
  for (const rec of trustStore.values()) {
    if (rec.quietZoneUntil > now) quietZoneActiveCount++;
  }
  return {
    activeReports: reportStore.filter((r) => r.expiresAt > now).length,
    quietZoneActiveCount,
  };
}
