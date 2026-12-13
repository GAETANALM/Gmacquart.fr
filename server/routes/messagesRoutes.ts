import express from 'express';
import type { RequestHandler } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import {
  createRateLimiter,
  dedupeLabels,
  isValidEmailLike,
  normalizeTagKey,
  sanitizeMultiLine,
  sanitizeSingleLine,
  sanitizeTagLabel,
} from '../security.ts';
import type { StoredSiteMessage } from '../security.ts';
import type { StoredMessageTag, createStorageService } from '../storage.ts';

const MAX_STORED_MESSAGES = 400;

const attachUsageCounts = (
  tags: StoredMessageTag[],
  messages: StoredSiteMessage[]
) => {
  const counts = new Map<string, number>();
  for (const m of messages) {
    const uniqueKeys = new Set([
      ...m.tags.map(normalizeTagKey),
      ...m.pendingTags.map(normalizeTagKey),
    ]);
    for (const k of uniqueKeys) {
      counts.set(k, (counts.get(k) || 0) + 1);
    }
  }
  return tags.map((t) => ({
    ...t,
    usageCount: counts.get(normalizeTagKey(t.label)) || 0,
  }));
};

export const createMessagesRouter = (options: {
  storage: ReturnType<typeof createStorageService>;
  requireAdminAuth: RequestHandler;
}) => {
  const { storage, requireAdminAuth } = options;
  const router = express.Router();
  const messageLimiter = createRateLimiter(8, 10 * 60 * 1000);

  router.get('/api/messages/tags', async (_req, res) => {
    try {
      const tags = await storage.readTags();
      res.json({ tags: tags.filter((t) => t.approved) });
    } catch {
      res.status(500).json({ error: 'Impossible de charger les tags.' });
    }
  });

  router.get('/api/messages/public', async (_req, res) => {
    try {
      const [all, catalog] = await Promise.all([
        storage.readMessages(),
        storage.readTags(),
      ]);
      const approvedByKey = new Map<string, string>();
      for (const tag of catalog) {
        if (tag.approved) {
          approvedByKey.set(normalizeTagKey(tag.label), tag.label);
        }
      }

      const publicMessages = all
        .filter((m) => m.isPublic)
        .map((m) => {
          const cleanTags = dedupeLabels(
            m.tags
              .map((t) => approvedByKey.get(normalizeTagKey(t)))
              .filter((t): t is string => Boolean(t))
          );
          if (m.isCensored) {
            return {
              id: m.id,
              authorName: m.authorName,
              subject: 'Message modéré',
              body: m.censorReason?.trim()
                ? `Message censuré par la modération (${m.censorReason.trim()}).`
                : 'Ce message a été censuré par la modération.',
              tags: [],
              isFeatured: false,
              isCensored: true,
              censorReason: m.censorReason || undefined,
              adminReply: m.adminReply || undefined,
              adminReplyAt: m.adminReplyAt || undefined,
              createdAt: m.createdAt,
            };
          }
          return {
            id: m.id,
            authorName: m.authorName,
            subject: m.subject,
            body: m.body,
            tags: cleanTags,
            isFeatured: Boolean(m.isFeatured),
            isCensored: false,
            adminReply: m.adminReply || undefined,
            adminReplyAt: m.adminReplyAt || undefined,
            createdAt: m.createdAt,
          };
        })
        .sort((a, b) => {
          if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });

      res.json({ messages: publicMessages });
    } catch {
      res.status(500).json({ error: 'Impossible de charger les messages publics.' });
    }
  });

  router.post('/api/messages', async (req, res) => {
    try {
      const limit = messageLimiter.checkRequest(req);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        res.status(429).json({
          error:
            'Trop de messages envoyés en peu de temps. Merci de patienter quelques minutes avant de réessayer.',
        });
        return;
      }

      const honeypot =
        typeof req.body?.website === 'string' ? req.body.website.trim() : '';
      if (honeypot.length > 0) {
        res.status(201).json({
          ok: true,
          id: 'ignored',
          confirmation: 'Message transmis !',
        });
        return;
      }

      const authorName = sanitizeSingleLine(req.body?.authorName, 80);
      const rawEmail = sanitizeSingleLine(req.body?.contactEmail, 180);
      const subject =
        sanitizeSingleLine(req.body?.subject, 140) || 'Message sur le site';
      const body = sanitizeMultiLine(req.body?.body, 3000);
      const wantsPublic = Boolean(req.body?.wantsPublic);

      if (rawEmail && !isValidEmailLike(rawEmail)) {
        res.status(400).json({
          error:
            'L’adresse e-mail facultative saisie ne semble pas valide (ou laissez le champ vide).',
        });
        return;
      }

      if (!authorName || !body) {
        res.status(400).json({
          error: 'Merci d’indiquer votre prénom/pseudo et votre message.',
        });
        return;
      }

      if (body.length < 3) {
        res.status(400).json({
          error:
            'Votre message est un peu court. Écrivez quelques mots pour préciser votre pensée.',
        });
        return;
      }

      const linkMatches = `${subject} ${body}`.match(/https?:\/\/\S+/gi) || [];
      if (linkMatches.length > 2) {
        res.status(400).json({
          error:
            'Merci de limiter le nombre de liens externes dans un message (2 maximum).',
        });
        return;
      }

      if (/(.)\1{29,}/.test(body)) {
        res.status(400).json({
          error: 'Votre message contient une suite de caractères invalide.',
        });
        return;
      }

      const rawSelectedTags: string[] = Array.isArray(req.body?.tags)
        ? req.body.tags.slice(0, 8).map(sanitizeTagLabel).filter(Boolean)
        : [];
      const rawProposedTags: string[] = Array.isArray(req.body?.proposedTags)
        ? req.body.proposedTags.slice(0, 3).map(sanitizeTagLabel).filter(Boolean)
        : [];

      const createdMessage = await storage.enqueueWrite(async () => {
        const [existingMessages, existingTags] = await Promise.all([
          storage.readMessages(),
          storage.readTags(),
        ]);
        const twoMinutesAgo = Date.now() - 2 * 60 * 1000;
        const isRecentDuplicate = existingMessages.some(
          (m) =>
            m.authorName.toLowerCase() === authorName.toLowerCase() &&
            m.body === body &&
            new Date(m.createdAt).getTime() >= twoMinutesAgo
        );
        if (isRecentDuplicate) {
          return { duplicate: true as const };
        }
        const nextCatalog = [...existingTags];
        const byKey = new Map<string, StoredMessageTag>();
        for (const t of nextCatalog) {
          byKey.set(normalizeTagKey(t.label), t);
        }

        const approvedForMsg: string[] = [];
        const pendingForMsg: string[] = [];
        let catalogDirty = !fs.existsSync(storage.paths.tagsFile);

        for (const rawLabel of [...rawSelectedTags, ...rawProposedTags]) {
          const key = normalizeTagKey(rawLabel);
          if (!key) continue;
          const found = byKey.get(key);
          if (found) {
            if (found.approved) {
              approvedForMsg.push(found.label);
            } else {
              pendingForMsg.push(found.label);
            }
          } else {
            const pendingCount = nextCatalog.filter((t) => !t.approved).length;
            if (pendingCount < 80) {
              const newTag: StoredMessageTag = {
                id: `tag-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
                label: rawLabel,
                approved: false,
                isDefault: false,
                createdAt: new Date().toISOString(),
              };
              nextCatalog.push(newTag);
              byKey.set(key, newTag);
              pendingForMsg.push(newTag.label);
              catalogDirty = true;
            }
          }
        }

        const newMessage: StoredSiteMessage = {
          id: `msg-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
          authorName,
          ...(rawEmail ? { contactEmail: rawEmail } : {}),
          subject,
          body,
          tags: dedupeLabels(approvedForMsg).slice(0, 6),
          pendingTags: dedupeLabels(pendingForMsg).slice(0, 3),
          wantsPublic,
          isPublic: false,
          isFeatured: false,
          isCensored: false,
          isRead: false,
          createdAt: new Date().toISOString(),
        };

        if (catalogDirty) {
          await storage.atomicWriteJson(storage.paths.tagsFile, nextCatalog);
        }

        let nextMessages = [newMessage, ...existingMessages];
        if (nextMessages.length > MAX_STORED_MESSAGES) {
          const pinned = nextMessages.filter((m) => m.isFeatured);
          const others = nextMessages.filter((m) => !m.isFeatured);
          const keepOthersCount = Math.max(0, MAX_STORED_MESSAGES - pinned.length);
          const trimmedSet = new Set([
            ...pinned.map((m) => m.id),
            ...others.slice(0, keepOthersCount).map((m) => m.id),
          ]);
          nextMessages = nextMessages.filter((m) => trimmedSet.has(m.id));
        }

        await storage.writeMessages(nextMessages);
        return { duplicate: false as const, message: newMessage };
      });

      if (createdMessage.duplicate) {
        res.status(429).json({
          error:
            'Ce message identique vient déjà d’être envoyé il y a moins de 2 minutes.',
        });
        return;
      }

      res.status(201).json({
        ok: true,
        id: createdMessage.message.id,
        confirmation: wantsPublic
          ? 'Message transmis ! Il est soumis à la validation de l’administrateur avant tout affichage public.'
          : 'Message privé enregistré dans la messagerie de l’Atelier.',
      });
    } catch {
      res
        .status(500)
        .json({ error: 'Impossible d’enregistrer le message pour le moment.' });
    }
  });

  router.get('/api/admin/messages', requireAdminAuth, async (_req, res) => {
    try {
      const all = await storage.readMessages();
      const sorted = [...all].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      const unreadCount = sorted.filter((m) => !m.isRead).length;
      res.json({
        messages: sorted,
        unreadCount,
        retentionDays: storage.retentionDays,
      });
    } catch {
      res.status(500).json({ error: 'Impossible de lire la messagerie interne.' });
    }
  });

  router.patch('/api/admin/messages/:id', requireAdminAuth, async (req, res) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id || id.length > 80) {
      res.status(400).json({ error: 'Identifiant de message invalide.' });
      return;
    }

    try {
      const updated = await storage.enqueueWrite(async () => {
        const [list, catalog] = await Promise.all([
          storage.readMessages(),
          storage.readTags(),
        ]);
        const idx = list.findIndex((m) => m.id === id);
        if (idx === -1) return null;

        const approvedByKey = new Map<string, string>();
        for (const tag of catalog) {
          if (tag.approved) {
            approvedByKey.set(normalizeTagKey(tag.label), tag.label);
          }
        }

        const current = list[idx];
        const next: StoredSiteMessage = { ...current };

        if (typeof req.body?.isRead === 'boolean') {
          next.isRead = req.body.isRead;
        }

        if (typeof req.body?.isCensored === 'boolean') {
          next.isCensored = req.body.isCensored;
          if (next.isCensored) {
            next.isFeatured = false;
          } else {
            next.censorReason = undefined;
          }
        }

        if (typeof req.body?.censorReason === 'string') {
          const reason = sanitizeSingleLine(req.body.censorReason, 200);
          next.censorReason = reason || undefined;
        }

        if (typeof req.body?.isPublic === 'boolean') {
          next.isPublic = req.body.isPublic;
          if (!next.isPublic) {
            next.isFeatured = false;
          }
        }

        if (typeof req.body?.isFeatured === 'boolean') {
          next.isFeatured = req.body.isFeatured;
          if (next.isFeatured) {
            next.isPublic = true;
            next.isCensored = false;
            next.censorReason = undefined;
          }
        }

        if (Array.isArray(req.body?.tags)) {
          next.tags = dedupeLabels(
            req.body.tags
              .map(sanitizeTagLabel)
              .map((t: string) => approvedByKey.get(normalizeTagKey(t)))
              .filter((t: string | undefined): t is string => Boolean(t))
          ).slice(0, 8);
        }

        if (Array.isArray(req.body?.pendingTags)) {
          next.pendingTags = dedupeLabels(
            req.body.pendingTags.map(sanitizeTagLabel).filter(Boolean)
          ).slice(0, 5);
        }

        if (typeof req.body?.adminReply === 'string') {
          const reply = sanitizeMultiLine(req.body.adminReply, 3000);
          if (reply) {
            next.adminReply = reply;
            next.adminReplyAt = new Date().toISOString();
            next.isRead = true;
          } else {
            next.adminReply = undefined;
            next.adminReplyAt = undefined;
          }
        }

        const nextList = [...list];
        nextList[idx] = next;
        await storage.writeMessages(nextList);
        return next;
      });

      if (!updated) {
        res.status(404).json({ error: 'Message introuvable.' });
        return;
      }

      res.json({ ok: true, message: updated });
    } catch {
      res.status(500).json({ error: 'Impossible de mettre à jour ce message.' });
    }
  });

  router.delete('/api/admin/messages/:id', requireAdminAuth, async (req, res) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id || id.length > 80) {
      res.status(400).json({ error: 'Identifiant de message invalide.' });
      return;
    }

    try {
      const deleted = await storage.enqueueWrite(async () => {
        const list = await storage.readMessages();
        const filtered = list.filter((m) => m.id !== id);
        if (filtered.length === list.length) return false;
        await storage.writeMessages(filtered);
        return true;
      });

      if (!deleted) {
        res.status(404).json({ error: 'Message introuvable.' });
        return;
      }

      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Impossible de supprimer ce message.' });
    }
  });

  router.get('/api/admin/tags', requireAdminAuth, async (_req, res) => {
    try {
      const [tags, messages] = await Promise.all([
        storage.readTags(),
        storage.readMessages(),
      ]);
      res.json({ tags: attachUsageCounts(tags, messages) });
    } catch {
      res.status(500).json({ error: 'Impossible de charger les tags.' });
    }
  });

  router.post('/api/admin/tags', requireAdminAuth, async (req, res) => {
    const label = sanitizeTagLabel(req.body?.label);
    if (label.length < 2) {
      res
        .status(400)
        .json({ error: 'Le nom du tag doit contenir au moins 2 caractères.' });
      return;
    }

    try {
      const result = await storage.enqueueWrite(async () => {
        const [tags, messages] = await Promise.all([
          storage.readTags(),
          storage.readMessages(),
        ]);
        const key = normalizeTagKey(label);
        const existingIdx = tags.findIndex(
          (t) => normalizeTagKey(t.label) === key
        );

        let nextTags = [...tags];
        let nextMessages = [...messages];

        if (existingIdx >= 0) {
          const existing = nextTags[existingIdx];
          nextTags[existingIdx] = { ...existing, approved: true };
          nextMessages = nextMessages.map((m) => {
            const hadPending = m.pendingTags.some(
              (pt) => normalizeTagKey(pt) === key
            );
            if (!hadPending) return m;
            return {
              ...m,
              pendingTags: m.pendingTags.filter(
                (pt) => normalizeTagKey(pt) !== key
              ),
              tags: dedupeLabels([...m.tags, existing.label]),
            };
          });
        } else {
          const created: StoredMessageTag = {
            id: `tag-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
            label,
            approved: true,
            isDefault: false,
            createdAt: new Date().toISOString(),
          };
          nextTags = [created, ...nextTags];
        }

        await storage.atomicWriteJson(storage.paths.tagsFile, nextTags);
        await storage.writeMessages(nextMessages);
        return {
          tags: attachUsageCounts(nextTags, nextMessages),
          messages: nextMessages,
        };
      });

      res.status(201).json({ ok: true, ...result });
    } catch {
      res.status(500).json({ error: 'Impossible d’ajouter ce tag.' });
    }
  });

  router.patch('/api/admin/tags/:id', requireAdminAuth, async (req, res) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id || id.length > 80) {
      res.status(400).json({ error: 'Identifiant de tag invalide.' });
      return;
    }

    try {
      const result = await storage.enqueueWrite(async () => {
        const [tags, messages] = await Promise.all([
          storage.readTags(),
          storage.readMessages(),
        ]);
        const idx = tags.findIndex((t) => t.id === id);
        if (idx === -1) return null;

        const current = tags[idx];
        const oldKey = normalizeTagKey(current.label);
        const nextApproved =
          typeof req.body?.approved === 'boolean'
            ? req.body.approved
            : current.approved;
        const requestedLabel =
          typeof req.body?.label === 'string'
            ? sanitizeTagLabel(req.body.label)
            : current.label;
        if (requestedLabel.length < 2) {
          return { invalidLabel: true as const };
        }
        const newKey = normalizeTagKey(requestedLabel);

        const collisionIdx = tags.findIndex(
          (t, i) => i !== idx && normalizeTagKey(t.label) === newKey
        );
        let nextTags = [...tags];
        let nextMessages = [...messages];

        if (collisionIdx >= 0) {
          const targetTag = {
            ...nextTags[collisionIdx],
            approved: nextApproved || nextTags[collisionIdx].approved,
          };
          nextTags[collisionIdx] = targetTag;
          nextTags = nextTags.filter((_, i) => i !== idx);
          nextMessages = nextMessages.map((m) => {
            const hadOldApproved = m.tags.some(
              (t) => normalizeTagKey(t) === oldKey
            );
            const hadOldPending = m.pendingTags.some(
              (t) => normalizeTagKey(t) === oldKey
            );
            if (!hadOldApproved && !hadOldPending) return m;
            return {
              ...m,
              tags: targetTag.approved
                ? dedupeLabels([
                    ...m.tags.filter((t) => normalizeTagKey(t) !== oldKey),
                    targetTag.label,
                  ])
                : m.tags.filter((t) => normalizeTagKey(t) !== oldKey),
              pendingTags: targetTag.approved
                ? m.pendingTags.filter((t) => normalizeTagKey(t) !== oldKey)
                : dedupeLabels([
                    ...m.pendingTags.filter(
                      (t) => normalizeTagKey(t) !== oldKey
                    ),
                    targetTag.label,
                  ]),
            };
          });
        } else {
          nextTags[idx] = {
            ...current,
            label: requestedLabel,
            approved: nextApproved,
          };
          nextMessages = nextMessages.map((m) => {
            const hasInTags = m.tags.some((t) => normalizeTagKey(t) === oldKey);
            const hasInPending = m.pendingTags.some(
              (t) => normalizeTagKey(t) === oldKey
            );
            if (!hasInTags && !hasInPending) return m;

            const cleanedTags = m.tags.filter(
              (t) => normalizeTagKey(t) !== oldKey
            );
            const cleanedPending = m.pendingTags.filter(
              (t) => normalizeTagKey(t) !== oldKey
            );

            return {
              ...m,
              tags: nextApproved
                ? dedupeLabels([...cleanedTags, requestedLabel])
                : cleanedTags,
              pendingTags: !nextApproved
                ? dedupeLabels([...cleanedPending, requestedLabel])
                : cleanedPending,
            };
          });
        }

        await storage.atomicWriteJson(storage.paths.tagsFile, nextTags);
        await storage.writeMessages(nextMessages);
        return {
          tags: attachUsageCounts(nextTags, nextMessages),
          messages: nextMessages,
        };
      });

      if (!result) {
        res.status(404).json({ error: 'Tag introuvable.' });
        return;
      }
      if ('invalidLabel' in result) {
        res.status(400).json({
          error: 'Le nom du tag doit contenir au moins 2 caractères.',
        });
        return;
      }
      res.json({ ok: true, ...result });
    } catch {
      res.status(500).json({ error: 'Impossible de modifier ce tag.' });
    }
  });

  router.post(
    '/api/admin/tags/:id/merge',
    requireAdminAuth,
    async (req, res) => {
      const sourceId =
        typeof req.params.id === 'string' ? req.params.id.trim() : '';
      const targetTagId =
        typeof req.body?.targetTagId === 'string'
          ? req.body.targetTagId.trim()
          : '';
      if (!sourceId || !targetTagId || sourceId === targetTagId) {
        res.status(400).json({
          error: 'Sélectionnez un tag cible différent pour la réattribution.',
        });
        return;
      }

      try {
        const result = await storage.enqueueWrite(async () => {
          const [tags, messages] = await Promise.all([
            storage.readTags(),
            storage.readMessages(),
          ]);
          const sourceTag = tags.find((t) => t.id === sourceId);
          const targetTag = tags.find((t) => t.id === targetTagId);
          if (!sourceTag || !targetTag) return null;

          const sourceKey = normalizeTagKey(sourceTag.label);
          const nextTags = tags.filter((t) => t.id !== sourceId);
          const nextMessages = messages.map((m) => {
            const hadInTags = m.tags.some(
              (t) => normalizeTagKey(t) === sourceKey
            );
            const hadInPending = m.pendingTags.some(
              (t) => normalizeTagKey(t) === sourceKey
            );
            if (!hadInTags && !hadInPending) return m;

            const cleanedTags = m.tags.filter(
              (t) => normalizeTagKey(t) !== sourceKey
            );
            const cleanedPending = m.pendingTags.filter(
              (t) => normalizeTagKey(t) !== sourceKey
            );

            return {
              ...m,
              tags: targetTag.approved
                ? dedupeLabels([...cleanedTags, targetTag.label])
                : cleanedTags,
              pendingTags: !targetTag.approved
                ? dedupeLabels([...cleanedPending, targetTag.label])
                : cleanedPending,
            };
          });

          await storage.atomicWriteJson(storage.paths.tagsFile, nextTags);
          await storage.writeMessages(nextMessages);
          return {
            tags: attachUsageCounts(nextTags, nextMessages),
            messages: nextMessages,
          };
        });

        if (!result) {
          res.status(404).json({ error: 'Tag source ou cible introuvable.' });
          return;
        }
        res.json({ ok: true, ...result });
      } catch {
        res.status(500).json({ error: 'Impossible de réattribuer ce tag.' });
      }
    }
  );

  router.delete('/api/admin/tags/:id', requireAdminAuth, async (req, res) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id || id.length > 80) {
      res.status(400).json({ error: 'Identifiant de tag invalide.' });
      return;
    }

    try {
      const result = await storage.enqueueWrite(async () => {
        const [tags, messages] = await Promise.all([
          storage.readTags(),
          storage.readMessages(),
        ]);
        const target = tags.find((t) => t.id === id);
        if (!target) return null;

        const key = normalizeTagKey(target.label);
        const nextTags = tags.filter((t) => t.id !== id);
        const nextMessages = messages.map((m) => ({
          ...m,
          tags: m.tags.filter((t) => normalizeTagKey(t) !== key),
          pendingTags: m.pendingTags.filter((t) => normalizeTagKey(t) !== key),
        }));

        await storage.atomicWriteJson(storage.paths.tagsFile, nextTags);
        await storage.writeMessages(nextMessages);
        return {
          tags: attachUsageCounts(nextTags, nextMessages),
          messages: nextMessages,
        };
      });

      if (!result) {
        res.status(404).json({ error: 'Tag introuvable.' });
        return;
      }
      res.json({ ok: true, ...result });
    } catch {
      res.status(500).json({ error: 'Impossible de supprimer ce tag.' });
    }
  });

  return router;
};
