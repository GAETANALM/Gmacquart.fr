import express from 'express';
import type { RequestHandler } from 'express';
import { sanitizeSiteStateDeep } from '../security.ts';
import type { createStorageService } from '../storage.ts';

const ALLOWED_SITE_STATE_KEYS = [
  'siteConfig',
  'adminSettings',
  'galleryItems',
  'workbookItems',
  'mediaTracks',
  'playlists',
  'tools',
  'ideas',
  'references',
] as const;

export const createSiteStateRouter = (options: {
  storage: ReturnType<typeof createStorageService>;
  requireAdminAuth: RequestHandler;
}) => {
  const { storage, requireAdminAuth } = options;
  const router = express.Router();

  router.get('/api/site-state', async (_req, res) => {
    try {
      const { state, version } = await storage.readSiteStateWithVersion();
      res.json({ state, version });
    } catch {
      res.status(500).json({ error: 'Impossible de charger la configuration publiée.' });
    }
  });

  router.put('/api/admin/site-state', requireAdminAuth, async (req, res) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        res.status(400).json({ error: 'Format de configuration invalide.' });
        return;
      }

      const expectedVersion =
        typeof body.expectedVersion === 'number' && Number.isFinite(body.expectedVersion)
          ? Math.floor(body.expectedVersion)
          : undefined;

      const sanitizedPayload: Record<string, unknown> = {};
      for (const key of ALLOWED_SITE_STATE_KEYS) {
        if (body[key] !== undefined) {
          const cleaned = sanitizeSiteStateDeep(body[key]);
          if (cleaned !== undefined) {
            sanitizedPayload[key] = cleaned;
          }
        }
      }

      const outcome = await storage.writeSiteStateWithVersion(
        sanitizedPayload,
        expectedVersion
      );

      if (outcome.conflict) {
        res.status(409).json({
          error:
            'Conflit de version : la configuration a été modifiée ailleurs entre-temps.',
          code: 'VERSION_CONFLICT',
          version: outcome.version,
          state: outcome.state,
        });
        return;
      }

      res.json({
        ok: true,
        version: outcome.version,
        updatedAt: outcome.updatedAt,
      });
    } catch {
      res
        .status(500)
        .json({ error: 'Impossible d’enregistrer la configuration sur le serveur.' });
    }
  });

  router.delete('/api/admin/site-state', requireAdminAuth, async (_req, res) => {
    try {
      await storage.deleteSiteState();
      res.json({ ok: true, version: 0 });
    } catch {
      res
        .status(500)
        .json({ error: 'Impossible de réinitialiser la configuration serveur.' });
    }
  });

  return router;
};
