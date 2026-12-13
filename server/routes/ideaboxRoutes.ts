import express from 'express';
import type { RequestHandler } from 'express';
import crypto from 'node:crypto';
import {
  createRateLimiter,
  sanitizeMultiLine,
  sanitizeSingleLine,
  verifyAdminToken,
} from '../security.ts';
import type {
  StoredIdeaboxNote,
  StoredIdeaboxState,
  createStorageService,
} from '../storage.ts';

const ALLOWED_NOTEBOOK_CATEGORIES: Record<
  string,
  { label: string; tone: 'sage' | 'wood' | 'sky' }
> = {
  intellectuel: { label: 'Intellectuel & Philosophie', tone: 'sage' },
  'bricolage-couture-modelisme-jardin': {
    label: 'Bricolage, Couture, Modélisme & Jardinage',
    tone: 'wood',
  },
  'informatique-tech-ia': { label: 'Informatique, Tech & IA', tone: 'sage' },
  'cuisine-gastronomie': { label: 'Cuisine & Gastronomie', tone: 'wood' },
  'visites-monuments-nature': { label: 'Visites, Monuments & Nature', tone: 'sky' },
  'audio-visuel': { label: 'Création média & Audio', tone: 'sky' },
};

const toPublicNote = (note: StoredIdeaboxNote) => {
  const { ownerTokenHash: _omitted, ...publicFields } = note;
  return publicFields;
};

const toPublicIdeaboxState = (state: StoredIdeaboxState) => ({
  votes: state.votes,
  checkedNoteIds: state.checkedNoteIds,
  customNotes: state.customNotes.map(toPublicNote),
  updatedAt: state.updatedAt,
});

const hashOwnerToken = (rawToken: string): string =>
  crypto.createHash('sha256').update(rawToken).digest('hex');

export const applyVoteDelta = (
  state: StoredIdeaboxState,
  noteId: string,
  prevVote: 'like' | 'dislike' | null,
  nextVote: 'like' | 'dislike' | null
): StoredIdeaboxState => {
  const current = state.votes[noteId] || { like: 0, dislike: 0 };
  let like = Math.max(0, current.like);
  let dislike = Math.max(0, current.dislike);

  if (prevVote === 'like' && like > 0) like -= 1;
  if (prevVote === 'dislike' && dislike > 0) dislike -= 1;

  if (nextVote === 'like') like += 1;
  if (nextVote === 'dislike') dislike += 1;

  const nextVotes = { ...state.votes };
  if (like === 0 && dislike === 0) {
    delete nextVotes[noteId];
  } else {
    nextVotes[noteId] = { like, dislike };
  }

  return {
    ...state,
    votes: nextVotes,
  };
};

export const createIdeaboxRouter = (options: {
  storage: ReturnType<typeof createStorageService>;
  requireAdminAuth: RequestHandler;
}) => {
  const { storage, requireAdminAuth } = options;
  const router = express.Router();

  const voteLimiter = createRateLimiter(80, 10 * 60 * 1000);
  const noteCreateLimiter = createRateLimiter(12, 15 * 60 * 1000);

  router.get('/api/ideabox', async (_req, res) => {
    const state = await storage.readIdeaboxState();
    res.setHeader('Cache-Control', 'no-store');
    res.json(toPublicIdeaboxState(state));
  });

  router.post('/api/ideabox/vote', async (req, res) => {
    const limit = voteLimiter.checkRequest(req);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: 'Trop de votes en peu de temps. Patientez un instant.',
      });
      return;
    }

    const body = req.body as {
      noteId?: unknown;
      prevVote?: unknown;
      nextVote?: unknown;
    };
    const noteId = sanitizeSingleLine(body?.noteId, 120);
    if (!noteId) {
      res.status(400).json({ error: 'Identifiant d’idée manquant.' });
      return;
    }

    const parseVote = (val: unknown): 'like' | 'dislike' | null | 'invalid' => {
      if (val === null || val === undefined || val === '') return null;
      if (val === 'like' || val === 'dislike') return val;
      return 'invalid';
    };

    const prevVote = parseVote(body?.prevVote);
    const nextVote = parseVote(body?.nextVote);
    if (prevVote === 'invalid' || nextVote === 'invalid') {
      res.status(400).json({ error: 'Valeur de vote invalide.' });
      return;
    }

    const updated = await storage.updateIdeaboxState((current) =>
      applyVoteDelta(current, noteId, prevVote, nextVote)
    );
    res.json(toPublicIdeaboxState(updated));
  });

  router.post('/api/ideabox/check', async (req, res) => {
    const limit = voteLimiter.checkRequest(req);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: 'Trop de modifications en peu de temps. Patientez un instant.',
      });
      return;
    }

    const body = req.body as { noteId?: unknown; checked?: unknown };
    const noteId = sanitizeSingleLine(body?.noteId, 120);
    if (!noteId || typeof body?.checked !== 'boolean') {
      res.status(400).json({ error: 'Paramètres de coche invalides.' });
      return;
    }

    const checked = body.checked;
    const updated = await storage.updateIdeaboxState((current) => {
      const nextChecked = checked
        ? Array.from(new Set([...current.checkedNoteIds, noteId]))
        : current.checkedNoteIds.filter((id) => id !== noteId);
      return {
        ...current,
        checkedNoteIds: nextChecked,
      };
    });
    res.json(toPublicIdeaboxState(updated));
  });

  router.post('/api/ideabox/notes', async (req, res) => {
    const limit = noteCreateLimiter.checkRequest(req);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: 'Trop de suggestions envoyées récemment. Patientez quelques minutes.',
      });
      return;
    }

    const body = req.body as {
      title?: unknown;
      category?: unknown;
      prompt?: unknown;
    };
    const title = sanitizeSingleLine(body?.title, 160);
    if (title.length < 3) {
      res.status(400).json({
        error: 'Le titre de l’idée doit contenir au moins 3 caractères.',
      });
      return;
    }

    const rawCategory = sanitizeSingleLine(body?.category, 64);
    const catKey = ALLOWED_NOTEBOOK_CATEGORIES[rawCategory]
      ? rawCategory
      : 'intellectuel';
    const catMeta = ALLOWED_NOTEBOOK_CATEGORIES[catKey];
    const prompt =
      sanitizeMultiLine(body?.prompt, 600) ||
      'Idée partagée dans la boîte à idées de l’atelier.';

    const ownerSecret = crypto.randomBytes(18).toString('hex');
    const created: StoredIdeaboxNote = {
      id: `custom-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 4)}`,
      category: catKey,
      categoryLabel: catMeta.label,
      title,
      prompt,
      targetPage: 'contact',
      tone: catMeta.tone,
      isCustom: true,
      createdAt: new Date().toISOString(),
      ownerTokenHash: hashOwnerToken(ownerSecret),
    };

    const updated = await storage.updateIdeaboxState((current) => ({
      ...current,
      customNotes: [created, ...current.customNotes].slice(0, 120),
    }));

    res.status(201).json({
      note: toPublicNote(created),
      ownerToken: ownerSecret,
      state: toPublicIdeaboxState(updated),
    });
  });

  router.delete('/api/ideabox/notes/:id', async (req, res) => {
    const noteId = sanitizeSingleLine(req.params.id, 120);
    if (!noteId) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }

    const authHeader = req.headers.authorization || '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    const isAdmin = Boolean(
      match?.[1] && verifyAdminToken(match[1], storage.tokenSecret)
    );
    const rawOwnerToken = sanitizeSingleLine(req.headers['x-note-token'], 128);
    const ownerHash = rawOwnerToken ? hashOwnerToken(rawOwnerToken) : '';

    const current = await storage.readIdeaboxState();
    const target = current.customNotes.find((n) => n.id === noteId);
    if (!target) {
      res.status(404).json({ error: 'Idée introuvable.' });
      return;
    }

    if (
      !isAdmin &&
      (!target.ownerTokenHash || target.ownerTokenHash !== ownerHash)
    ) {
      res.status(403).json({
        error: 'Seul l’auteur sur cet appareil ou l’administrateur peut retirer cette idée.',
      });
      return;
    }

    const updated = await storage.updateIdeaboxState((state) => {
      const nextVotes = { ...state.votes };
      delete nextVotes[noteId];
      return {
        ...state,
        votes: nextVotes,
        checkedNoteIds: state.checkedNoteIds.filter((id) => id !== noteId),
        customNotes: state.customNotes.filter((n) => n.id !== noteId),
      };
    });

    res.json(toPublicIdeaboxState(updated));
  });

  router.delete('/api/admin/ideabox', requireAdminAuth, async (_req, res) => {
    await storage.deleteIdeaboxState();
    res.json({ ok: true });
  });

  return router;
};
