import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkMessageRateLimit,
  flagViolation,
  getAdminReports,
  getFlaggedUsers,
  getModerationStats,
  getSiteConfig,
  isBanned,
  isInQuietZone,
  pruneModerationState,
  recordModerationReport,
  releaseUser,
  resolveReport,
  sanitizeAndFilterMessage,
  setBan,
  setQuietZone,
  updateSiteConfig,
} from './moderation';
import type { WireMessage } from '../shared/types';

test('sanitizeAndFilterMessage accepts clean text and strips NUL bytes', () => {
  const res = sanitizeAndFilterMessage('  hello\u0000 world  ', 'clean_user_1');
  assert.deepEqual(res, { ok: true, text: 'hello world' });
});

test('sanitizeAndFilterMessage rejects empty and overlong messages', () => {
  const empty = sanitizeAndFilterMessage('   ', 'empty_user_1');
  assert.equal(empty.ok, false);
  const long = sanitizeAndFilterMessage('a'.repeat(1001), 'long_user_1');
  assert.equal(long.ok, false);
});

test('links and spam are blocked and repeat offenders enter the quiet zone', () => {
  const anon = 'link_user_1';
  const first = sanitizeAndFilterMessage('visit https://spam.example', anon);
  const second = sanitizeAndFilterMessage('visit www.spam.example', anon);
  const third = sanitizeAndFilterMessage('aaaaaaaaaaaaaaaaaaaa', anon);
  assert.equal(first.ok, false);
  assert.equal(second.ok, false);
  assert.equal(third.ok, false);
  if (!first.ok) assert.equal(first.quietZoned, false);
  if (!second.ok) assert.equal(second.quietZoned, false);
  if (!third.ok) assert.equal(third.quietZoned, true);
  assert.equal(isInQuietZone(anon), true);
});

test('explicit content is blocked with higher violation weight', () => {
  const anon = 'explicit_user_1';
  const first = sanitizeAndFilterMessage('send nudes please', anon);
  const second = sanitizeAndFilterMessage('send nudes please', anon);
  assert.equal(first.ok, false);
  assert.equal(second.ok, false);
  if (!first.ok) assert.equal(first.quietZoned, false);
  if (!second.ok) assert.equal(second.quietZoned, true);
});

test('message rate limiter allows a burst of 7 and blocks the 8th', () => {
  const socket = 'rate_socket_1';
  for (let i = 0; i < 7; i++) {
    assert.equal(checkMessageRateLimit(socket).allowed, true);
  }
  const blocked = checkMessageRateLimit(socket);
  assert.equal(blocked.allowed, false);
  assert.ok((blocked.retryAfterMs || 0) > 0);
});

test('recordModerationReport keeps only the last 50 messages and flags severe reasons', () => {
  const messages: WireMessage[] = Array.from({ length: 60 }, (_, i) => ({
    id: `m${i}`,
    fromPeerId: i % 2 === 0 ? 'peer_a' : 'peer_b',
    fromAnonId: i % 2 === 0 ? 'rep_reporter_1' : 'rep_reported_1',
    text: `msg ${i}`,
    timestamp: 1000 + i,
    reactions: {},
  }));

  const { quietZoned, report } = recordModerationReport({
    roomId: 'room_1',
    reporterAnonId: 'rep_reporter_1',
    reportedAnonId: 'rep_reported_1',
    reason: 'underage',
    details: 'suspicious',
    roomMessages: messages,
  });

  assert.equal(quietZoned, true);
  assert.equal(report.last50Messages.length, 50);
  assert.equal(report.last50Messages[0].text, 'msg 10');
  assert.equal(isInQuietZone('rep_reported_1'), true);

  const unresolvedBefore = getModerationStats().unresolvedReports;
  assert.ok(unresolvedBefore >= 1);
  assert.equal(resolveReport(report.id), true);
  assert.equal(getModerationStats().unresolvedReports, unresolvedBefore - 1);

  const summary = getAdminReports().find((r) => r.id === report.id);
  assert.ok(summary);
  assert.equal(summary?.resolved, true);
});

test('moderation actions restrict and release users', () => {
  const anon = 'action_user_1';
  flagViolation(anon, 1);
  setBan(anon, 60_000);
  setQuietZone(anon, 60_000);

  const flagged = getFlaggedUsers().find((u) => u.anonId === anon);
  assert.ok(flagged);
  assert.ok((flagged?.violations || 0) >= 1);
  assert.equal(isInQuietZone(anon), true);
  assert.equal(isBanned(anon), true);
  assert.ok(getModerationStats().bannedCount >= 1);

  releaseUser(anon);
  assert.equal(isInQuietZone(anon), false);
  assert.equal(isBanned(anon), false);
});

test('site control config is trimmed and clamped', () => {
  const updated = updateSiteConfig({
    maintenanceMode: true,
    announcement: `  ${'x'.repeat(300)}  `,
  });
  assert.equal(updated.maintenanceMode, true);
  assert.equal(updated.announcement.length, 240);
  assert.equal(getSiteConfig().maintenanceMode, true);

  updateSiteConfig({ maintenanceMode: false, announcement: '' });
  assert.equal(getSiteConfig().maintenanceMode, false);
  assert.equal(getSiteConfig().announcement, '');
});

test('pruneModerationState clears expired reports, idle trust records and stale rate windows', () => {
  const future = Date.now() + 25 * 60 * 60 * 1000;
  pruneModerationState(future);
  assert.equal(getAdminReports().length, 0);
  assert.equal(getModerationStats().activeReports, 0);
  assert.equal(getFlaggedUsers().length, 0);
});
