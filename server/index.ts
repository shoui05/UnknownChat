import express, { type Request, type Response, type NextFunction } from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import helmet from 'helmet';
import compression from 'compression';
import { Server } from 'socket.io';
import type { AdminDashboardSnapshot, AdminRole } from '../shared/types';
import { getAnalyticsSnapshot, getSystemSnapshot, recordApiRequest, recordAudit } from './analytics';
import { MatchmakerEngine } from './matchmaker';
import {
  deleteAd,
  getAdminReports,
  getFlaggedUsers,
  getModerationStats,
  getPublicSiteConfig,
  getSiteConfig,
  pruneModerationState,
  releaseUser,
  resolveReport,
  setBan,
  setQuietZone,
  updateFeatures,
  updateSiteConfig,
  upsertAd,
} from './moderation';

// Render injects PORT (default 10000); fall back to 10000 in production so
// the health check can always reach the instance even if PORT is missing.
const PORT = Number(process.env.PORT) || (process.env.NODE_ENV === 'production' ? 10000 : 3001);
const CORS_ORIGIN = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim())
  : undefined;

const ADMIN_SECRET =
  process.env.ADMIN_SECRET ||
  (process.env.NODE_ENV !== 'production' ? 'unknownchat-dev-admin' : '');
const ADMIN_MODERATOR_SECRET = process.env.ADMIN_MODERATOR_SECRET || '';

function timingSafeMatches(candidate: string | undefined, expected: string): boolean {
  if (!expected || !candidate) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function resolveAdminRole(candidate: string | undefined): AdminRole | null {
  if (timingSafeMatches(candidate, ADMIN_SECRET)) return 'owner';
  if (timingSafeMatches(candidate, ADMIN_MODERATOR_SECRET)) return 'moderator';
  return null;
}

interface AdminRequest extends Request {
  adminRole?: AdminRole;
}

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  }),
);
app.use(compression());
app.use(express.json());

// Lightweight API request monitoring (latency + 5xx error tracking)
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    if (!req.path.startsWith('/api')) return;
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    const errorMessage =
      typeof res.locals.errorMessage === 'string' ? res.locals.errorMessage : undefined;
    recordApiRequest(req.method, req.path, res.statusCode, durationMs, errorMessage);
  });
  next();
});

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: CORS_ORIGIN || true,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingTimeout: 20000,
  pingInterval: 10000,
});

const matchmaker = new MatchmakerEngine(io, (report) => {
  io.to('admin_room').emit('admin:report_alert', report);
});

io.on('connection', (socket) => {
  matchmaker.registerSocket(socket);

  socket.on('admin:subscribe', (payload: { secret?: string }) => {
    const role = resolveAdminRole(payload?.secret);
    if (role) {
      socket.join('admin_room');
      socket.emit('admin:subscribed', { ok: true, role });
    }
  });
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'UnknownChat BD',
    stats: matchmaker.getStats(),
    moderation: getModerationStats(),
    config: getPublicSiteConfig(),
    timestamp: Date.now(),
  });
});

app.get('/api/config', (_req, res) => {
  res.json(getPublicSiteConfig());
});

function requireAdmin(req: AdminRequest, res: Response, next: NextFunction): void {
  if (!ADMIN_SECRET && !ADMIN_MODERATOR_SECRET) {
    res.status(503).json({
      error: 'ADMIN_SECRET is not configured yet. Add ADMIN_SECRET in Render Environment Variables.',
    });
    return;
  }
  const secret = req.header('x-admin-secret');
  const role = resolveAdminRole(secret);
  if (!role) {
    recordAudit({
      actor: 'unknown',
      role: 'system',
      action: 'auth.failed',
      target: `${req.method} ${req.path}`,
      detail: 'Invalid admin secret.',
    });
    res.status(401).json({ error: 'Invalid admin password.' });
    return;
  }
  req.adminRole = role;
  next();
}

function requireOwner(req: AdminRequest, res: Response, next: NextFunction): void {
  if (req.adminRole !== 'owner') {
    res.status(403).json({ error: 'Forbidden: owner role required for this action.' });
    return;
  }
  next();
}

function audit(req: AdminRequest, action: string, target: string, detail = ''): void {
  const role = req.adminRole || 'owner';
  recordAudit({ actor: role, role, action, target, detail });
}

function buildAdminSnapshot(role: AdminRole = 'owner'): AdminDashboardSnapshot {
  const stats = matchmaker.getStats();
  const moderation = getModerationStats();
  return {
    stats,
    moderation,
    config: getSiteConfig(),
    reports: getAdminReports(),
    flaggedUsers: getFlaggedUsers(),
    analytics: getAnalyticsSnapshot(stats, moderation.unresolvedReports),
    system: getSystemSnapshot(),
    activeUsers: matchmaker.getActiveUsers(),
    role,
    permissions: { canModerate: true, canManageSettings: role === 'owner' },
  };
}

app.get('/api/admin/snapshot', requireAdmin, (req: AdminRequest, res) => {
  res.json(buildAdminSnapshot(req.adminRole || 'owner'));
});

app.post('/api/admin/config', requireAdmin, requireOwner, (req: AdminRequest, res) => {
  const nextConfig = updateSiteConfig({
    maintenanceMode: req.body?.maintenanceMode,
    announcement: req.body?.announcement,
  });
  audit(
    req,
    'settings.update',
    'site',
    `maintenance=${nextConfig.maintenanceMode}, announcement=${nextConfig.announcement ? 'set' : 'empty'}`,
  );
  io.emit('site:config', getPublicSiteConfig());
  res.json(buildAdminSnapshot(req.adminRole || 'owner'));
});

app.post('/api/admin/features', requireAdmin, requireOwner, (req: AdminRequest, res) => {
  const features = updateFeatures(req.body || {});
  audit(req, 'features.update', 'site', JSON.stringify(features));
  io.emit('site:config', getPublicSiteConfig());
  res.json(buildAdminSnapshot(req.adminRole || 'owner'));
});

app.post('/api/admin/ads', requireAdmin, requireOwner, (req: AdminRequest, res) => {
  const ad = upsertAd(req.body || {});
  if (!ad) {
    res.status(400).json({ error: 'Invalid ad. A title is required and at most 10 ads are allowed.' });
    return;
  }
  audit(req, 'ads.upsert', ad.id, ad.title);
  io.emit('site:config', getPublicSiteConfig());
  res.json(buildAdminSnapshot(req.adminRole || 'owner'));
});

app.delete('/api/admin/ads/:id', requireAdmin, requireOwner, (req: AdminRequest, res) => {
  const id = String(req.params.id);
  if (!deleteAd(id)) {
    res.status(404).json({ error: 'Ad not found.' });
    return;
  }
  audit(req, 'ads.delete', id);
  io.emit('site:config', getPublicSiteConfig());
  res.json(buildAdminSnapshot(req.adminRole || 'owner'));
});

app.post('/api/admin/reports/:id/resolve', requireAdmin, (req: AdminRequest, res) => {
  const id = String(req.params.id);
  resolveReport(id);
  audit(req, 'report.resolve', id);
  res.json(buildAdminSnapshot(req.adminRole || 'owner'));
});

app.post('/api/admin/users/:anonId/action', requireAdmin, (req: AdminRequest, res) => {
  const anonId = String(req.params.anonId);
  const action = String(req.body?.action || '');
  let applied = true;
  if (action === 'quiet_15m') {
    setQuietZone(anonId, 15 * 60 * 1000);
  } else if (action === 'quiet_1h') {
    setQuietZone(anonId, 60 * 60 * 1000);
  } else if (action === 'ban_24h') {
    setBan(anonId, 24 * 60 * 60 * 1000);
    matchmaker.kickAnonUser(anonId);
  } else if (action === 'ban_permanent') {
    setBan(anonId, 100 * 365 * 24 * 60 * 60 * 1000);
    matchmaker.kickAnonUser(anonId);
  } else if (action === 'unban') {
    setBan(anonId, 0);
  } else if (action === 'kick') {
    matchmaker.kickAnonUser(anonId);
  } else if (action === 'release') {
    releaseUser(anonId);
  } else {
    applied = false;
  }

  if (!applied) {
    res.status(400).json({ error: 'Unknown moderation action.' });
    return;
  }
  audit(req, `user.${action}`, anonId);
  res.json(buildAdminSnapshot(req.adminRole || 'owner'));
});

// Serve built Vite client in production (or when dist/ exists)
const distPath = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distPath)) {
  app.use(
    express.static(distPath, {
      maxAge: '1d',
      setHeaders: (res, filePath) => {
        // Never cache the HTML shell so new deploys show up immediately
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    }),
  );
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) {
      next();
      return;
    }
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

// Central error handler: records 5xx errors in the monitoring buffer.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const rawStatus =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : 500;
  const status = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  res.locals.errorMessage = message;
  if (res.headersSent) return;
  res.status(status).json({
    error: status >= 500 ? 'Internal server error.' : message,
  });
});

const moderationPruneInterval = setInterval(() => {
  pruneModerationState();
}, 10 * 60 * 1000);
moderationPruneInterval.unref();

server.on('error', (err) => {
  console.error('[server] failed to start:', err);
});

server.listen(PORT, '0.0.0.0', () => {
  recordAudit({
    actor: 'system',
    role: 'system',
    action: 'server.start',
    target: `port:${PORT}`,
    detail: `env=${process.env.NODE_ENV || 'development'}`,
  });
  console.log(
    `UnknownChat server listening on http://0.0.0.0:${PORT} (env=${process.env.NODE_ENV || 'development'})`,
  );
});

const shutdown = () => {
  clearInterval(moderationPruneInterval);
  matchmaker.dispose();
  server.close(() => process.exit(0));
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
