import express from 'express';
import type { RequestHandler } from 'express';
import {
  ADMIN_PASSCODE_MIN_LENGTH,
  cleanEnvValue,
  createRateLimiter,
  hashPasscode,
  issueAdminToken,
  validateAdminPasscodeStrength,
  verifyEnvPasscode,
  verifyScryptPasscode,
} from '../security.ts';
import type { createStorageService } from '../storage.ts';

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

export const createAuthRouter = (options: {
  storage: ReturnType<typeof createStorageService>;
  requireAdminAuth: RequestHandler;
  isProduction: boolean;
}) => {
  const { storage, requireAdminAuth, isProduction } = options;
  const router = express.Router();

  const loginLimiter = createRateLimiter(5, 15 * 60 * 1000);
  const claimLimiter = createRateLimiter(3, 15 * 60 * 1000);

  router.get('/api/admin/auth/status', async (_req, res) => {
    if (isProduction) {
      res.json({
        configured: true,
        minLength: ADMIN_PASSCODE_MIN_LENGTH,
      });
      return;
    }
    const envPass = cleanEnvValue(process.env.ADMIN_PASSCODE);
    if (envPass) {
      res.json({
        configured: true,
        minLength: ADMIN_PASSCODE_MIN_LENGTH,
      });
      return;
    }
    const claimed = await storage.readClaimedAuth();
    res.json({
      configured: Boolean(claimed),
      minLength: ADMIN_PASSCODE_MIN_LENGTH,
    });
  });

  router.post('/api/admin/auth/claim', async (req, res) => {
    try {
      const limit = claimLimiter.checkRequest(req);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        res.status(429).json({
          error: 'Trop de tentatives. Merci de patienter quelques minutes.',
        });
        return;
      }

      if (isProduction) {
        res.status(403).json({
          error:
            'L’initialisation libre est désactivée en production. Définissez ADMIN_PASSCODE.',
        });
        return;
      }

      const envPass = cleanEnvValue(process.env.ADMIN_PASSCODE);
      if (envPass) {
        res.status(409).json({
          error:
            'Un code d’accès administrateur est déjà défini dans les Secrets du serveur.',
        });
        return;
      }

      const passcode =
        typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      const strength = validateAdminPasscodeStrength(passcode);
      if (!strength.ok) {
        res.status(400).json({ error: strength.error });
        return;
      }

      const result = await storage.enqueueWrite(async () => {
        const existing = await storage.readClaimedAuth();
        if (existing) {
          return { conflict: true as const };
        }
        const cred = hashPasscode(passcode);
        await storage.atomicWriteJson(storage.paths.adminAuthFile, cred);
        return {
          conflict: false as const,
          token: issueAdminToken(storage.tokenSecret, TOKEN_TTL_MS, 'claimed'),
        };
      });

      if (result.conflict) {
        res.status(409).json({
          error:
            'Un code d’accès a déjà été initialisé. Utilisez la connexion classique.',
        });
        return;
      }

      res.status(201).json({ token: result.token, source: 'claimed' });
    } catch {
      res.status(500).json({ error: 'Impossible d’initialiser le code d’accès.' });
    }
  });

  router.post('/api/admin/auth/login', async (req, res) => {
    const limit = loginLimiter.checkRequest(req);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error:
          'Trop de tentatives. Merci de patienter quelques minutes avant de réessayer.',
      });
      return;
    }

    const passcode =
      typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Saisissez votre code d’accès.' });
      return;
    }

    const envPass = cleanEnvValue(process.env.ADMIN_PASSCODE);
    if (envPass) {
      if (!verifyEnvPasscode(passcode, envPass)) {
        res.status(401).json({ error: 'Code d’accès incorrect.' });
        return;
      }
      res.json({
        token: issueAdminToken(storage.tokenSecret, TOKEN_TTL_MS, 'env'),
        source: 'env',
      });
      return;
    }

    if (isProduction) {
      res.status(503).json({ error: 'Authentification administrateur indisponible.' });
      return;
    }

    const claimed = await storage.readClaimedAuth();
    if (!claimed) {
      res.status(409).json({
        error:
          'Aucun code d’accès défini pour le moment. Initialisez-le ci-dessous.',
      });
      return;
    }

    if (!verifyScryptPasscode(passcode, claimed)) {
      res.status(401).json({ error: 'Code d’accès incorrect.' });
      return;
    }

    res.json({
      token: issueAdminToken(storage.tokenSecret, TOKEN_TTL_MS, 'claimed'),
      source: 'claimed',
    });
  });

  router.post('/api/admin/auth/change-passcode', requireAdminAuth, async (req, res) => {
    const envPass = cleanEnvValue(process.env.ADMIN_PASSCODE);
    if (envPass) {
      res.status(409).json({
        error:
          'Le code d’accès est géré par la variable ADMIN_PASSCODE dans les Secrets. Modifiez-la directement dans vos paramètres.',
      });
      return;
    }

    const nextPasscode =
      typeof req.body?.nextPasscode === 'string' ? req.body.nextPasscode.trim() : '';
    const strength = validateAdminPasscodeStrength(nextPasscode);
    if (!strength.ok) {
      res.status(400).json({ error: strength.error });
      return;
    }

    try {
      await storage.enqueueWrite(async () => {
        const cred = hashPasscode(nextPasscode);
        await storage.atomicWriteJson(storage.paths.adminAuthFile, cred);
      });
      res.json({
        ok: true,
        token: issueAdminToken(storage.tokenSecret, TOKEN_TTL_MS, 'claimed'),
      });
    } catch {
      res.status(500).json({ error: 'Impossible de mettre à jour le code d’accès.' });
    }
  });

  return router;
};
