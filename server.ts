import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertProductionAdminConfig,
  buildCspHeader,
  cleanEnvValue,
} from './server/security.ts';
import { createStorageService, resolveStoragePaths } from './server/storage.ts';
import { createRequireAdminAuth } from './server/middleware.ts';
import { createAuthRouter } from './server/routes/authRoutes.ts';
import { createSiteStateRouter } from './server/routes/siteStateRoutes.ts';
import { createUploadsRouter } from './server/routes/uploadsRoutes.ts';
import { createMessagesRouter } from './server/routes/messagesRoutes.ts';
import { createIdeaboxRouter } from './server/routes/ideaboxRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

assertProductionAdminConfig(
  isProduction,
  cleanEnvValue(process.env.ADMIN_PASSCODE)
);

const storagePaths = resolveStoragePaths(__dirname, process.env.DATA_DIR);
const storage = createStorageService(storagePaths);
const requireAdminAuth = createRequireAdminAuth(storage.tokenSecret);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Keep frameguard/COOP disabled so AI Studio preview iframe embeds and fetches modules cleanly.
app.use(
  helmet({
    frameguard: false,
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);

const cspHeaderValue = buildCspHeader(isProduction);
app.use((_req, res, next) => {
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()'
  );
  res.setHeader('Content-Security-Policy', cspHeaderValue);
  next();
});

const jsonStandard = express.json({ limit: '64kb' });
const jsonSiteState = express.json({ limit: '2mb' });
app.use((req, res, next) => {
  if (req.path === '/api/admin/uploads') {
    next();
    return;
  }
  if (req.path === '/api/admin/site-state') {
    jsonSiteState(req, res, next);
    return;
  }
  jsonStandard(req, res, next);
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use(createUploadsRouter({ storage, requireAdminAuth }));
app.use(createSiteStateRouter({ storage, requireAdminAuth }));
app.use(createAuthRouter({ storage, requireAdminAuth, isProduction }));
app.use(createMessagesRouter({ storage, requireAdminAuth }));
app.use(createIdeaboxRouter({ storage, requireAdminAuth }));

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use('/api', (_req, res) => {
      res.status(404).json({ error: 'Point d’accès API introuvable.' });
    });
    app.use('/uploads', (_req, res) => {
      res.status(404).end();
    });
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    process.stdout.write(`Server listening on http://0.0.0.0:${PORT}\n`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
