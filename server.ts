import 'dotenv/config';
import fs from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import express, { type Request } from 'express';
import path from 'node:path';
import { closeDatabasePool, isDatabaseConfigured } from './src/db/index.ts';
import {
  getLeaderboard,
  submitVerifiedRun,
  updateNickname,
  upsertPlayerProfile,
  validateRunSubmission,
  VALID_LEADERBOARD_CATEGORIES,
  type LeaderboardCategory,
} from './src/db/leaderboards.ts';
import { requireAuth, type AuthenticatedRequest } from './src/middleware/auth.ts';
import {
  attachMultiplayerServer,
  getActiveRoomCount,
  getPublicRooms,
} from './src/server/multiplayer.ts';

function isLoopbackIp(addr: string | undefined): boolean {
  if (!addr) return false;
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function isSameOriginShutdownRequest(req: Request): boolean {
  if (req.get('x-requested-with') !== 'StrikeVector') {
    return false;
  }
  const origin = req.get('origin');
  if (!origin) return true;
  const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '').toLowerCase();
  if (!expectedHost) return false;
  try {
    return new URL(origin).host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}

function isLocalShutdownAuthorized(req: Request): boolean {
  if (process.env['NODE_ENV'] !== 'production') {
    return true;
  }
  const remoteAddr = req.socket?.remoteAddress;
  if (!isLoopbackIp(remoteAddr)) {
    return false;
  }
  const forwardedFor = req.get('x-forwarded-for');
  if (forwardedFor) {
    const firstHop = forwardedFor.split(',')[0]?.trim();
    if (!isLoopbackIp(firstHop)) {
      return false;
    }
  }
  const host = (req.hostname || '').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
}

async function startServer() {
  const app = express();
  const httpServer = createHttpServer(app);
  const port = Number(process.env['PORT'] || 3000);

  const multiplayer = attachMultiplayerServer(httpServer);
  let viteServer: { close: () => Promise<void> } | null = null;
  let shuttingDown = false;

  const gracefulShutdown = async (reason: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[STRIKEVECTOR] Shutting down cleanly (${reason})...`);

    const forceExitTimer = setTimeout(() => {
      process.exit(0);
    }, 2500);
    forceExitTimer.unref();

    try {
      await multiplayer.close();
    } catch {
      // Ignore multiplayer teardown error
    }

    if (viteServer) {
      try {
        await viteServer.close();
      } catch {
        // Ignore Vite teardown error
      }
    }

    try {
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
        httpServer.closeAllConnections?.();
      });
    } catch {
      // Ignore HTTP server close error
    }

    try {
      await closeDatabasePool();
    } catch {
      // Ignore DB pool close error
    }

    clearTimeout(forceExitTimer);
    process.exit(0);
  };

  process.once('SIGINT', () => void gracefulShutdown('SIGINT'));
  process.once('SIGTERM', () => void gracefulShutdown('SIGTERM'));

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      databaseConfigured: isDatabaseConfigured(),
      activeRooms: getActiveRoomCount(),
    });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getPublicRooms() });
  });

  app.get('/api/export/itch', (_req, res) => {
    const zipPath = path.resolve(process.cwd(), 'release', 'strikevector-itch-html5.zip');
    if (!fs.existsSync(zipPath)) {
      res.status(404).json({ error: 'itch.io package has not been built yet. Run npm run package:itch.' });
      return;
    }
    res.download(zipPath, 'strikevector-itch-html5.zip');
  });

  app.get('/api/export/screenshots', (_req, res) => {
    const zipPath = path.resolve(process.cwd(), 'release', 'strikevector-itch-screenshots.zip');
    if (!fs.existsSync(zipPath)) {
      res.status(404).json({ error: 'itch.io screenshots pack has not been generated yet.' });
      return;
    }
    res.download(zipPath, 'strikevector-itch-screenshots.zip');
  });

  app.post('/api/shutdown', (req, res) => {
    if (!isSameOriginShutdownRequest(req)) {
      res.status(403).json({
        ok: false,
        serverStopped: false,
        error: 'Invalid shutdown request origin.',
      });
      return;
    }

    if (!isLocalShutdownAuthorized(req)) {
      res.status(403).json({
        ok: false,
        serverStopped: false,
        error: 'Server shutdown is restricted to the local host machine.',
      });
      return;
    }

    res.status(200).json({
      ok: true,
      serverStopped: true,
      message: 'STRIKEVECTOR server shutting down cleanly.',
    });

    setTimeout(() => {
      void gracefulShutdown('Main menu shutdown');
    }, 120);
  });

  app.get('/api/leaderboards', async (req, res) => {
    const rawCategory =
      typeof req.query.category === 'string' ? req.query.category : 'survival_time';
    if (!VALID_LEADERBOARD_CATEGORIES.includes(rawCategory as LeaderboardCategory)) {
      res.status(400).json({ error: 'Invalid leaderboard category.' });
      return;
    }

    if (!isDatabaseConfigured()) {
      res.json({
        category: rawCategory,
        entries: [],
        databaseConfigured: false,
      });
      return;
    }

    const rawLimit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 25;
    const limit = Number.isFinite(rawLimit) ? rawLimit : 25;

    try {
      const entries = await getLeaderboard(rawCategory as LeaderboardCategory, limit);
      res.json({ category: rawCategory, entries, databaseConfigured: true });
    } catch {
      res.status(500).json({ error: 'Failed to load leaderboard.' });
    }
  });

  app.get('/api/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (!isDatabaseConfigured()) {
      res.status(503).json({ error: 'Leaderboard database is not configured on this server.' });
      return;
    }
    const user = req.user!;
    try {
      const profile = await upsertPlayerProfile(user.uid, user.email, user.name);
      res.json({ profile });
    } catch {
      res.status(500).json({ error: 'Failed to load profile.' });
    }
  });

  app.patch('/api/profile/nickname', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (!isDatabaseConfigured()) {
      res.status(503).json({ error: 'Leaderboard database is not configured on this server.' });
      return;
    }
    const user = req.user!;
    try {
      const result = await updateNickname(
        user.uid,
        user.email,
        req.body?.nickname,
        user.name,
      );
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.json({ profile: result.profile });
    } catch {
      res.status(500).json({ error: 'Failed to update callsign.' });
    }
  });

  app.post('/api/runs', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (!isDatabaseConfigured()) {
      res.status(503).json({ error: 'Leaderboard database is not configured on this server.' });
      return;
    }
    const user = req.user!;
    const validated = validateRunSubmission(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    try {
      const result = await submitVerifiedRun(
        user.uid,
        user.email,
        user.name,
        validated.data,
      );
      res.status(201).json(result);
    } catch {
      res.status(500).json({ error: 'Failed to record run.' });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`STRIKEVECTOR server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});

