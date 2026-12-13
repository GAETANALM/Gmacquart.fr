import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_MESSAGE_RETENTION_DAYS,
  applyMessageRetention,
  cleanEnvValue,
  decryptJsonPayload,
  deriveAesKeyFromSecret,
  encryptJsonPayload,
} from './security.ts';
import type { StoredAdminCredential, StoredSiteMessage } from './security.ts';

export interface StoredMessageTag {
  id: string;
  label: string;
  approved: boolean;
  isDefault?: boolean;
  createdAt: string;
}

export interface StoredIdeaboxVoteCounts {
  like: number;
  dislike: number;
}

export interface StoredIdeaboxNote {
  id: string;
  category: string;
  categoryLabel: string;
  title: string;
  prompt: string;
  targetPage: string;
  tone: 'sage' | 'wood' | 'sky';
  isCustom: true;
  createdAt: string;
  ownerTokenHash?: string;
}

export interface StoredIdeaboxState {
  votes: Record<string, StoredIdeaboxVoteCounts>;
  checkedNoteIds: string[];
  customNotes: StoredIdeaboxNote[];
  updatedAt: string;
}

export interface StoragePaths {
  dataDir: string;
  uploadsDir: string;
  backupsDir: string;
  messagesFile: string;
  tagsFile: string;
  adminAuthFile: string;
  siteStateFile: string;
  ideaboxFile: string;
  sessionSecretFile: string;
  messageKeyFile: string;
}

export const resolveStoragePaths = (
  rootDir: string,
  envDataDir?: string
): StoragePaths => {
  const cleanedDataDir = cleanEnvValue(envDataDir);
  const dataDir = cleanedDataDir
    ? path.resolve(cleanedDataDir)
    : path.resolve(rootDir, 'data');

  const uploadsDir = path.resolve(dataDir, 'uploads');
  const backupsDir = path.resolve(dataDir, 'backups');
  const messagesFile = path.resolve(dataDir, 'messages.json');
  const tagsFile = path.resolve(dataDir, 'message-tags.json');
  const adminAuthFile = path.resolve(dataDir, 'admin-auth.json');
  const siteStateFile = path.resolve(dataDir, 'site-state.json');
  const ideaboxFile = path.resolve(dataDir, 'ideabox-state.json');
  const sessionSecretFile = path.resolve(dataDir, 'session-secret.key');
  const messageKeyFile = path.resolve(dataDir, 'message-secret.key');

  const allSubpaths = [
    uploadsDir,
    backupsDir,
    messagesFile,
    tagsFile,
    adminAuthFile,
    siteStateFile,
    ideaboxFile,
    sessionSecretFile,
    messageKeyFile,
  ];

  for (const sub of allSubpaths) {
    if (!sub.startsWith(dataDir + path.sep)) {
      throw new Error('Invalid data storage path configuration');
    }
  }

  return {
    dataDir,
    uploadsDir,
    backupsDir,
    messagesFile,
    tagsFile,
    adminAuthFile,
    siteStateFile,
    ideaboxFile,
    sessionSecretFile,
    messageKeyFile,
  };
};

const BASE_TAG_LABELS = [
  'PC & Linux',
  'Atelier & Bois',
  'Modélisme HO',
  'Impression 3D',
  'Couture',
  'Cuisine & Jardin',
  'Philosophie',
  'Drone & Bretagne',
  'Musique & Média',
  'Bonjour / Divers',
];

export const buildDefaultTags = (): StoredMessageTag[] => {
  const now = new Date().toISOString();
  return BASE_TAG_LABELS.map((label, idx) => ({
    id: `tag-base-${idx + 1}`,
    label,
    approved: true,
    isDefault: true,
    createdAt: now,
  }));
};

export interface VersionedSiteStateResult {
  state: (Record<string, unknown> & { version?: number; updatedAt?: string }) | null;
  version: number;
}

export interface SiteStateWriteOutcome {
  conflict: boolean;
  version: number;
  updatedAt?: string;
  state?: Record<string, unknown> | null;
}

export const createStorageService = (
  paths: StoragePaths,
  options: { retentionDays?: number } = {}
) => {
  const retentionDays = Math.max(
    7,
    Number(options.retentionDays || process.env.MESSAGE_RETENTION_DAYS || DEFAULT_MESSAGE_RETENTION_DAYS)
  );

  let writeChain: Promise<void> = Promise.resolve();
  const enqueueWrite = <T>(fn: () => Promise<T>): Promise<T> => {
    const run = writeChain.then(fn);
    writeChain = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  };

  const ensureDir = async (dirPath: string) => {
    await fsp.mkdir(dirPath, { recursive: true });
  };

  const atomicWriteJson = async (targetFile: string, data: unknown) => {
    await ensureDir(path.dirname(targetFile));
    const tmpFile = `${targetFile}.${process.pid}.${Date.now()}.${crypto.randomUUID().slice(0, 6)}.tmp`;
    await fsp.writeFile(tmpFile, JSON.stringify(data, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    await fsp.rename(tmpFile, targetFile);
  };

  const resolveOrCreateKeyHex = (envVar: string | undefined, keyFile: string): string => {
    const fromEnv = cleanEnvValue(envVar);
    if (fromEnv) return fromEnv;
    try {
      if (fs.existsSync(keyFile)) {
        const existing = fs.readFileSync(keyFile, 'utf8').trim();
        if (/^[a-f0-9]{64,}$/i.test(existing)) {
          return existing;
        }
      }
      fs.mkdirSync(paths.dataDir, { recursive: true });
      const generated = crypto.randomBytes(32).toString('hex');
      fs.writeFileSync(keyFile, `${generated}\n`, { encoding: 'utf8', mode: 0o600 });
      return generated;
    } catch {
      return crypto.randomBytes(32).toString('hex');
    }
  };

  const tokenSecret = resolveOrCreateKeyHex(
    process.env.SESSION_SECRET,
    paths.sessionSecretFile
  );
  const messageAesKey = deriveAesKeyFromSecret(
    resolveOrCreateKeyHex(process.env.MESSAGE_ENCRYPTION_KEY, paths.messageKeyFile)
  );

  const createRotatedBackup = async (
    sourceFile: string,
    prefix: string,
    maxBackups = 12
  ) => {
    if (!fs.existsSync(sourceFile)) return;
    await ensureDir(paths.backupsDir);
    const stamp = new Date()
      .toISOString()
      .replace(/[:.]/g, '-');
    const backupName = `${prefix}-${stamp}-${crypto.randomUUID().slice(0, 4)}.json`;
    const targetPath = path.resolve(paths.backupsDir, backupName);
    if (!targetPath.startsWith(paths.backupsDir + path.sep)) return;
    const raw = await fsp.readFile(sourceFile, 'utf8');
    await fsp.writeFile(targetPath, raw, { encoding: 'utf8', mode: 0o600 });

    const entries = await fsp.readdir(paths.backupsDir);
    const matching = entries
      .filter((name) => name.startsWith(`${prefix}-`) && name.endsWith('.json'))
      .sort();
    const excess = matching.length - maxBackups;
    if (excess > 0) {
      await Promise.all(
        matching.slice(0, excess).map((oldName) => {
          const oldPath = path.resolve(paths.backupsDir, oldName);
          if (!oldPath.startsWith(paths.backupsDir + path.sep)) return Promise.resolve();
          return fsp.unlink(oldPath).catch(() => undefined);
        })
      );
    }
  };

  const normalizeMessageRecord = (m: Partial<StoredSiteMessage>): StoredSiteMessage => ({
    id: String(m.id || ''),
    authorName: String(m.authorName || ''),
    contactEmail:
      typeof m.contactEmail === 'string' && m.contactEmail ? m.contactEmail : undefined,
    subject: String(m.subject || ''),
    body: String(m.body || ''),
    tags: Array.isArray(m.tags)
      ? m.tags.filter((t): t is string => typeof t === 'string')
      : [],
    pendingTags: Array.isArray(m.pendingTags)
      ? m.pendingTags.filter((t): t is string => typeof t === 'string')
      : [],
    wantsPublic: Boolean(m.wantsPublic),
    isPublic: Boolean(m.isPublic),
    isFeatured: Boolean(m.isFeatured),
    isCensored: Boolean(m.isCensored),
    censorReason: typeof m.censorReason === 'string' ? m.censorReason : undefined,
    isRead: Boolean(m.isRead),
    adminReply: typeof m.adminReply === 'string' ? m.adminReply : undefined,
    adminReplyAt: typeof m.adminReplyAt === 'string' ? m.adminReplyAt : undefined,
    createdAt: String(m.createdAt || new Date().toISOString()),
  });

  const writeMessages = async (messages: StoredSiteMessage[]): Promise<void> => {
    const { messages: retained } = applyMessageRetention(messages, retentionDays);
    const envelope = encryptJsonPayload(retained, messageAesKey);
    await atomicWriteJson(paths.messagesFile, envelope);
  };

  const readMessages = async (): Promise<StoredSiteMessage[]> => {
    try {
      if (!fs.existsSync(paths.messagesFile)) return [];
      const raw = await fsp.readFile(paths.messagesFile, 'utf8');
      const wasPlaintextArray = raw.trimStart().startsWith('[');
      const parsed = decryptJsonPayload(raw, messageAesKey);
      if (!Array.isArray(parsed)) return [];
      const normalized = (parsed as Partial<StoredSiteMessage>[]).map(
        normalizeMessageRecord
      );
      const { messages: retained, changed } = applyMessageRetention(
        normalized,
        retentionDays
      );
      // Upgrade plaintext legacy storage or persist retention cleanup in background inside queue
      if (wasPlaintextArray || changed) {
        enqueueWrite(async () => {
          const envelope = encryptJsonPayload(retained, messageAesKey);
          await atomicWriteJson(paths.messagesFile, envelope);
        }).catch(() => undefined);
      }
      return retained;
    } catch {
      return [];
    }
  };

  const readTags = async (): Promise<StoredMessageTag[]> => {
    try {
      if (!fs.existsSync(paths.tagsFile)) {
        return buildDefaultTags();
      }
      const raw = await fsp.readFile(paths.tagsFile, 'utf8');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return buildDefaultTags();
      }
      return parsed as StoredMessageTag[];
    } catch {
      return buildDefaultTags();
    }
  };

  const readClaimedAuth = async (): Promise<StoredAdminCredential | null> => {
    try {
      if (!fs.existsSync(paths.adminAuthFile)) return null;
      const raw = await fsp.readFile(paths.adminAuthFile, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoredAdminCredential>;
      if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
        return {
          salt: parsed.salt,
          hash: parsed.hash,
          updatedAt:
            typeof parsed.updatedAt === 'string'
              ? parsed.updatedAt
              : new Date().toISOString(),
        };
      }
      return null;
    } catch {
      return null;
    }
  };

  const readSiteStateWithVersion = async (): Promise<VersionedSiteStateResult> => {
    try {
      if (!fs.existsSync(paths.siteStateFile)) {
        return { state: null, version: 0 };
      }
      const raw = await fsp.readFile(paths.siteStateFile, 'utf8');
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { state: null, version: 0 };
      }
      const obj = parsed as Record<string, unknown> & {
        version?: number;
        updatedAt?: string;
      };
      const version =
        typeof obj.version === 'number' && Number.isFinite(obj.version) && obj.version >= 1
          ? Math.floor(obj.version)
          : 1;
      return {
        state: { ...obj, version },
        version,
      };
    } catch {
      return { state: null, version: 0 };
    }
  };

  const writeSiteStateWithVersion = async (
    sanitizedPayload: Record<string, unknown>,
    expectedVersion?: number
  ): Promise<SiteStateWriteOutcome> => {
    return enqueueWrite(async () => {
      const current = await readSiteStateWithVersion();
      if (
        typeof expectedVersion === 'number' &&
        Number.isFinite(expectedVersion) &&
        expectedVersion !== current.version
      ) {
        return {
          conflict: true,
          version: current.version,
          state: current.state,
        };
      }

      await createRotatedBackup(paths.siteStateFile, 'site-state', 12);

      const nextVersion = current.version + 1;
      const updatedAt = new Date().toISOString();
      const nextState: Record<string, unknown> = {
        ...sanitizedPayload,
        version: nextVersion,
        updatedAt,
      };
      await atomicWriteJson(paths.siteStateFile, nextState);
      return {
        conflict: false,
        version: nextVersion,
        updatedAt,
        state: nextState,
      };
    });
  };

  const deleteSiteState = async (): Promise<void> => {
    await enqueueWrite(async () => {
      if (fs.existsSync(paths.siteStateFile)) {
        await createRotatedBackup(paths.siteStateFile, 'site-state-reset', 6);
        await fsp.unlink(paths.siteStateFile);
      }
    });
  };

  const defaultIdeaboxState = (): StoredIdeaboxState => ({
    votes: {},
    checkedNoteIds: [],
    customNotes: [],
    updatedAt: new Date().toISOString(),
  });

  const readIdeaboxState = async (): Promise<StoredIdeaboxState> => {
    try {
      if (!fs.existsSync(paths.ideaboxFile)) {
        return defaultIdeaboxState();
      }
      const raw = await fsp.readFile(paths.ideaboxFile, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoredIdeaboxState>;
      const votes: Record<string, StoredIdeaboxVoteCounts> = {};
      if (parsed.votes && typeof parsed.votes === 'object' && !Array.isArray(parsed.votes)) {
        for (const [noteId, counts] of Object.entries(parsed.votes)) {
          if (!counts || typeof counts !== 'object') continue;
          const like = Math.max(0, Math.floor(Number((counts as Partial<StoredIdeaboxVoteCounts>).like || 0)));
          const dislike = Math.max(0, Math.floor(Number((counts as Partial<StoredIdeaboxVoteCounts>).dislike || 0)));
          if (like > 0 || dislike > 0) {
            votes[noteId] = { like, dislike };
          }
        }
      }
      const checkedNoteIds = Array.isArray(parsed.checkedNoteIds)
        ? Array.from(new Set(parsed.checkedNoteIds.filter((id): id is string => typeof id === 'string' && id.length > 0)))
        : [];
      const customNotes = Array.isArray(parsed.customNotes)
        ? parsed.customNotes.filter(
            (n): n is StoredIdeaboxNote =>
              Boolean(n && typeof n === 'object' && typeof n.id === 'string' && typeof n.title === 'string')
          )
        : [];
      return {
        votes,
        checkedNoteIds,
        customNotes,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    } catch {
      return defaultIdeaboxState();
    }
  };

  const updateIdeaboxState = async (
    mutator: (current: StoredIdeaboxState) => StoredIdeaboxState
  ): Promise<StoredIdeaboxState> => {
    return enqueueWrite(async () => {
      const current = await readIdeaboxState();
      const nextRaw = mutator(current);
      const nextState: StoredIdeaboxState = {
        votes: nextRaw.votes,
        checkedNoteIds: Array.from(new Set(nextRaw.checkedNoteIds)),
        customNotes: nextRaw.customNotes.slice(0, 120),
        updatedAt: new Date().toISOString(),
      };
      await atomicWriteJson(paths.ideaboxFile, nextState);
      return nextState;
    });
  };

  const deleteIdeaboxState = async (): Promise<void> => {
    await enqueueWrite(async () => {
      if (fs.existsSync(paths.ideaboxFile)) {
        await fsp.unlink(paths.ideaboxFile);
      }
    });
  };

  return {
    paths,
    tokenSecret,
    retentionDays,
    enqueueWrite,
    ensureDir,
    atomicWriteJson,
    createRotatedBackup,
    readMessages,
    writeMessages,
    readTags,
    readClaimedAuth,
    readSiteStateWithVersion,
    writeSiteStateWithVersion,
    deleteSiteState,
    readIdeaboxState,
    updateIdeaboxState,
    deleteIdeaboxState,
  };
};
