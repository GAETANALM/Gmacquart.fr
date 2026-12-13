import express from 'express';
import type { RequestHandler } from 'express';
import crypto from 'node:crypto';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {
  ALL_ALLOWED_UPLOAD_MIMES,
  UPLOAD_EXTENSION_ALLOWLIST,
  createRateLimiter,
  verifyUploadMagicBytes,
} from '../security.ts';
import type { UploadKind } from '../security.ts';
import type { createStorageService } from '../storage.ts';

export const createUploadsRouter = (options: {
  storage: ReturnType<typeof createStorageService>;
  requireAdminAuth: RequestHandler;
}) => {
  const { storage, requireAdminAuth } = options;
  const router = express.Router();
  const rawMediaUpload = express.raw({ type: '*/*', limit: '26mb' });
  const uploadLimiter = createRateLimiter(60, 10 * 60 * 1000);

  router.get('/uploads/:filename', async (req, res) => {
    const filename =
      typeof req.params.filename === 'string' ? req.params.filename.trim() : '';
    if (
      !filename ||
      !/^[a-zA-Z0-9._-]+$/.test(filename) ||
      filename.includes('..')
    ) {
      res.status(404).end();
      return;
    }
    const ext = path.extname(filename).toLowerCase();
    const mime = ALL_ALLOWED_UPLOAD_MIMES[ext];
    if (!mime) {
      res.status(404).end();
      return;
    }
    const resolved = path.resolve(storage.paths.uploadsDir, filename);
    if (!resolved.startsWith(storage.paths.uploadsDir + path.sep)) {
      res.status(403).end();
      return;
    }
    try {
      const stat = await fsp.stat(resolved);
      if (!stat.isFile()) {
        res.status(404).end();
        return;
      }
      res.setHeader('Content-Type', mime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', 'inline');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.sendFile(resolved);
    } catch {
      res.status(404).end();
    }
  });

  router.post(
    '/api/admin/uploads',
    requireAdminAuth,
    rawMediaUpload,
    async (req, res) => {
      const limit = uploadLimiter.checkRequest(req);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        res
          .status(429)
          .json({ error: 'Trop d’imports en peu de temps. Patientez quelques minutes.' });
        return;
      }

      const rawKind = String(req.headers['x-upload-kind'] || '')
        .trim()
        .toLowerCase();
      if (
        rawKind !== 'image' &&
        rawKind !== 'audio' &&
        rawKind !== 'video' &&
        rawKind !== 'model3d'
      ) {
        res.status(400).json({ error: 'Catégorie de média invalide.' });
        return;
      }
      const kind = rawKind as UploadKind;

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Fichier vide ou illisible.' });
        return;
      }

      let decodedName = '';
      try {
        decodedName = decodeURIComponent(String(req.headers['x-file-name'] || ''));
      } catch {
        decodedName = String(req.headers['x-file-name'] || '');
      }
      const safeBaseExt = path.extname(path.basename(decodedName)).toLowerCase();
      const groupRules = UPLOAD_EXTENSION_ALLOWLIST[kind];
      const extRule = groupRules[safeBaseExt];
      if (!extRule) {
        res.status(400).json({
          error: `Extension « ${safeBaseExt || 'inconnue'} » non autorisée pour ce type.`,
        });
        return;
      }

      if (req.body.length > extRule.maxBytes) {
        res.status(413).json({
          error: `Fichier trop volumineux (${Math.round(extRule.maxBytes / (1024 * 1024))} Mo max).`,
        });
        return;
      }

      if (!verifyUploadMagicBytes(req.body, safeBaseExt)) {
        res.status(400).json({
          error: 'Le contenu du fichier ne correspond pas à son format annoncé.',
        });
        return;
      }

      try {
        await storage.ensureDir(storage.paths.uploadsDir);
        const storedName = `${kind}-${Date.now()}-${crypto.randomUUID().slice(0, 12)}${safeBaseExt}`;
        const targetPath = path.resolve(storage.paths.uploadsDir, storedName);
        if (!targetPath.startsWith(storage.paths.uploadsDir + path.sep)) {
          res.status(400).json({ error: 'Chemin de stockage invalide.' });
          return;
        }
        await fsp.writeFile(targetPath, req.body, { mode: 0o644 });
        res.status(201).json({
          ok: true,
          url: `/uploads/${storedName}`,
          fileName: storedName,
          size: req.body.length,
        });
      } catch {
        res.status(500).json({
          error: 'Impossible d’enregistrer ce fichier sur le serveur.',
        });
      }
    }
  );

  return router;
};
