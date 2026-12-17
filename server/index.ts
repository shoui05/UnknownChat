import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import helmet from 'helmet';
import compression from 'compression';
import { Server } from 'socket.io';
import { MatchmakerEngine } from './matchmaker';
import { getModerationStats } from './moderation';

const PORT = Number(process.env.PORT) || 3001;
const CORS_ORIGIN = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim())
  : undefined;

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

const matchmaker = new MatchmakerEngine(io);

io.on('connection', (socket) => {
  matchmaker.registerSocket(socket);
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'UnknownChat BD',
    stats: matchmaker.getStats(),
    moderation: getModerationStats(),
    timestamp: Date.now(),
  });
});

// Serve built Vite client in production (or when dist/ exists)
const distPath = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath, { maxAge: '1d' }));
  app.use((_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

server.listen(PORT, () => {
  console.log(`UnknownChat server listening on http://localhost:${PORT}`);
});

process.on('SIGTERM', () => {
  matchmaker.dispose();
  server.close(() => process.exit(0));
});
