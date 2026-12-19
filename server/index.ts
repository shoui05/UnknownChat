import express, { type Request, type Response, type NextFunction } from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import helmet from 'helmet';
import compression from 'compression';
import { Server } from 'socket.io';
import type { AdminDashboardSnapshot } from '../shared/types';
import { MatchmakerEngine } from './matchmaker';
import {
  getAdminReports,
  getAuditLog,
  getFlaggedUsers,
  getModerationStats,
  getSiteConfig,
  pruneModerationState,
  recordAudit,
  releaseUser,
  resolveReport,
  setBan,
  setQuietZone,
  updateSiteConfig,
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

function isValidAdminSecret(candidate: string | undefined): boolean {
  if (!ADMIN_SECRET || !candidate) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(ADMIN_SECRET);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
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
    if (isValidAdminSecret(payload?.secret)) {
      socket.join('admin_room');
      socket.emit('admin:subscribed', { ok: true });
    }
  });
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'UnknownChat BD',
    stats: matchmaker.getStats(),
    moderation: getModerationStats(),
    config: getSiteConfig(),
    timestamp: Date.now(),
  });
});

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!ADMIN_SECRET) {
    res.status(503).json({
      error: 'ADMIN_SECRET is not configured yet. Add ADMIN_SECRET in Render Environment Variables.',
    });
    return;
  }
  const secret = req.header('x-admin-secret');
  if (!isValidAdminSecret(secret)) {
    res.status(401).json({ error: 'Invalid admin password.' });
    return;
  }
  next();
}

function buildAdminSnapshot(): AdminDashboardSnapshot {
  return {
    stats: matchmaker.getStats(),
    moderation: getModerationStats(),
    config: getSiteConfig(),
    reports: getAdminReports(),
    flaggedUsers: getFlaggedUsers(),
    rooms: matchmaker.getAdminRooms(),
    metrics: matchmaker.getAdminMetrics(),
    auditLog: getAuditLog(),
    system: matchmaker.getAdminSystemInfo(),
  };
}

app.get('/api/admin/snapshot', requireAdmin, (_req, res) => {
  res.json(buildAdminSnapshot());
});

app.post('/api/admin/config', requireAdmin, (req, res) => {
  const nextConfig = updateSiteConfig({
    maintenanceMode: req.body?.maintenanceMode,
    announcement: req.body?.announcement,
  });
  recordAudit(
    'config_update',
    `maintenance=${nextConfig.maintenanceMode ? 'ON' : 'OFF'}; announcement=${
      nextConfig.announcement ? `"${nextConfig.announcement.slice(0, 60)}"` : 'cleared'
    }`,
  );
  io.emit('site:config', nextConfig);
  res.json(buildAdminSnapshot());
});

app.post('/api/admin/reports/:id/resolve', requireAdmin, (req, res) => {
  const reportId = String(req.params.id);
  if (resolveReport(reportId)) {
    recordAudit('report_resolved', `Report ${reportId} marked as resolved`);
  }
  res.json(buildAdminSnapshot());
});

app.post('/api/admin/rooms/:id/end', requireAdmin, (req, res) => {
  const roomId = String(req.params.id);
  const ended = matchmaker.endRoomByAdmin(roomId);
  if (ended) {
    recordAudit('room_ended', `Admin ended chat room ${roomId}`);
  }
  res.status(ended ? 200 : 404).json(
    ended ? buildAdminSnapshot() : { error: 'Room not found (it may have already ended).' },
  );
});

app.post('/api/admin/users/:anonId/action', requireAdmin, (req, res) => {
  const anonId = String(req.params.anonId);
  const action = String(req.body?.action || '');
  if (action === 'quiet_15m') {
    setQuietZone(anonId, 15 * 60 * 1000);
  } else if (action === 'quiet_1h') {
    setQuietZone(anonId, 60 * 60 * 1000);
  } else if (action === 'ban_24h') {
    setBan(anonId, 24 * 60 * 60 * 1000);
    matchmaker.kickAnonUser(anonId);
  } else if (action === 'release') {
    releaseUser(anonId);
  }
  if (action) {
    recordAudit('user_action', `${action} → ${anonId}`);
  }
  res.json(buildAdminSnapshot());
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

const moderationPruneInterval = setInterval(() => {
  pruneModerationState();
}, 10 * 60 * 1000);
moderationPruneInterval.unref();

server.on('error', (err) => {
  console.error('[server] failed to start:', err);
});

server.listen(PORT, '0.0.0.0', () => {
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
