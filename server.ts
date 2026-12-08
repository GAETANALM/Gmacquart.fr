import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const MESSAGES_FILE = path.resolve(DATA_DIR, 'messages.json');
const TAGS_FILE = path.resolve(DATA_DIR, 'message-tags.json');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
const SITE_STATE_FILE = path.resolve(DATA_DIR, 'site-state.json');
const SESSION_SECRET_FILE = path.resolve(DATA_DIR, 'session-secret.key');

if (
  !UPLOADS_DIR.startsWith(DATA_DIR + path.sep) ||
  !MESSAGES_FILE.startsWith(DATA_DIR + path.sep) ||
  !TAGS_FILE.startsWith(DATA_DIR + path.sep) ||
  !ADMIN_AUTH_FILE.startsWith(DATA_DIR + path.sep) ||
  !SITE_STATE_FILE.startsWith(DATA_DIR + path.sep) ||
  !SESSION_SECRET_FILE.startsWith(DATA_DIR + path.sep)
) {
  throw new Error('Invalid data storage path configuration');
}

const cleanEnvValue = (val?: string): string => {
  const trimmed = (val || '').trim();
  if (!trimmed || /^MY_[A-Z0-9_]+$/.test(trimmed)) return '';
  return trimmed;
};

const resolveOrCreateTokenSecret = (): string => {
  const fromEnv = cleanEnvValue(process.env.SESSION_SECRET);
  if (fromEnv) return fromEnv;
  try {
    if (fs.existsSync(SESSION_SECRET_FILE)) {
      const existing = fs.readFileSync(SESSION_SECRET_FILE, 'utf8').trim();
      if (/^[a-f0-9]{64,}$/i.test(existing)) {
        return existing;
      }
    }
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SESSION_SECRET_FILE, `${generated}\n`, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
};

const TOKEN_SECRET = resolveOrCreateTokenSecret();
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_STORED_MESSAGES = 400;

interface StoredMessageTag {
  id: string;
  label: string;
  approved: boolean;
  isDefault?: boolean;
  createdAt: string;
}

interface StoredSiteMessage {
  id: string;
  authorName: string;
  contactEmail?: string;
  subject: string;
  body: string;
  tags: string[];
  pendingTags: string[];
  wantsPublic: boolean;
  isPublic: boolean;
  isFeatured: boolean;
  isCensored: boolean;
  censorReason?: string;
  isRead: boolean;
  adminReply?: string;
  adminReplyAt?: string;
  createdAt: string;
}

interface StoredAdminCredential {
  salt: string;
  hash: string;
  updatedAt: string;
}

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

const buildDefaultTags = (): StoredMessageTag[] => {
  const now = new Date().toISOString();
  return BASE_TAG_LABELS.map((label, idx) => ({
    id: `tag-base-${idx + 1}`,
    label,
    approved: true,
    isDefault: true,
    createdAt: now,
  }));
};

let writeChain: Promise<void> = Promise.resolve();
const enqueueWrite = <T>(fn: () => Promise<T>): Promise<T> => {
  const run = writeChain.then(fn);
  writeChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
};

const ensureDataDir = async () => {
  await fsp.mkdir(DATA_DIR, { recursive: true });
};

const atomicWriteJson = async (targetFile: string, data: unknown) => {
  await ensureDataDir();
  const tmpFile = `${targetFile}.${process.pid}.${Date.now()}.tmp`;
  await fsp.writeFile(tmpFile, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  await fsp.rename(tmpFile, targetFile);
};

const readMessages = async (): Promise<StoredSiteMessage[]> => {
  try {
    if (!fs.existsSync(MESSAGES_FILE)) return [];
    const raw = await fsp.readFile(MESSAGES_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as Partial<StoredSiteMessage>[]).map((m) => ({
      id: String(m.id || ''),
      authorName: String(m.authorName || ''),
      contactEmail: typeof m.contactEmail === 'string' && m.contactEmail ? m.contactEmail : undefined,
      subject: String(m.subject || ''),
      body: String(m.body || ''),
      tags: Array.isArray(m.tags) ? m.tags.filter((t): t is string => typeof t === 'string') : [],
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
    }));
  } catch {
    return [];
  }
};

const readTags = async (): Promise<StoredMessageTag[]> => {
  try {
    if (!fs.existsSync(TAGS_FILE)) {
      return buildDefaultTags();
    }
    const raw = await fsp.readFile(TAGS_FILE, 'utf8');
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
    if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
    const raw = await fsp.readFile(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminCredential>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
};

const hashPasscode = (passcode: string): StoredAdminCredential => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash, updatedAt: new Date().toISOString() };
};

const verifyScryptPasscode = (passcode: string, cred: StoredAdminCredential): boolean => {
  try {
    const derived = crypto.scryptSync(passcode, cred.salt, 64);
    const expected = Buffer.from(cred.hash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
};

const verifyEnvPasscode = (passcode: string, envPasscode: string): boolean => {
  const a = crypto.createHash('sha256').update(passcode).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
};

const issueAdminToken = (): string => {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: Date.now() + TOKEN_TTL_MS }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
};

const verifyAdminToken = (token: string): boolean => {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const a = Buffer.from(sigB64, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
};

const requireAdminAuth = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const token = match?.[1] || '';
  if (!token || !verifyAdminToken(token)) {
    res.status(401).json({ error: 'Authentification administrateur requise.' });
    return;
  }
  next();
};

const createRateLimiter = (maxPerWindow: number, windowMs: number) => {
  const store = new Map<string, { count: number; resetAt: number }>();
  return (req: Request): boolean => {
    const now = Date.now();
    const ip = (typeof req.ip === 'string' && req.ip) || req.socket.remoteAddress || 'unknown';
    const entry = store.get(ip);
    if (entry && entry.resetAt > now) {
      if (entry.count >= maxPerWindow) return false;
      entry.count += 1;
    } else {
      store.set(ip, { count: 1, resetAt: now + windowMs });
    }
    if (store.size > 1000) {
      for (const [k, v] of store.entries()) {
        if (v.resetAt <= now) store.delete(k);
      }
    }
    return true;
  };
};

const checkMessageRateLimit = createRateLimiter(8, 10 * 60 * 1000);
const checkLoginRateLimit = createRateLimiter(10, 10 * 60 * 1000);
const checkClaimRateLimit = createRateLimiter(5, 15 * 60 * 1000);
const checkUploadRateLimit = createRateLimiter(60, 10 * 60 * 1000);

type UploadKind = 'image' | 'audio' | 'video' | 'model3d';

const UPLOAD_EXTENSION_ALLOWLIST: Record<
  UploadKind,
  Record<string, { mime: string; maxBytes: number }>
> = {
  image: {
    '.webp': { mime: 'image/webp', maxBytes: 10 * 1024 * 1024 },
    '.png': { mime: 'image/png', maxBytes: 10 * 1024 * 1024 },
    '.jpg': { mime: 'image/jpeg', maxBytes: 10 * 1024 * 1024 },
    '.jpeg': { mime: 'image/jpeg', maxBytes: 10 * 1024 * 1024 },
    '.gif': { mime: 'image/gif', maxBytes: 10 * 1024 * 1024 },
  },
  audio: {
    '.mp3': { mime: 'audio/mpeg', maxBytes: 25 * 1024 * 1024 },
    '.wav': { mime: 'audio/wav', maxBytes: 25 * 1024 * 1024 },
    '.ogg': { mime: 'audio/ogg', maxBytes: 25 * 1024 * 1024 },
    '.m4a': { mime: 'audio/mp4', maxBytes: 25 * 1024 * 1024 },
    '.flac': { mime: 'audio/flac', maxBytes: 25 * 1024 * 1024 },
  },
  video: {
    '.mp4': { mime: 'video/mp4', maxBytes: 25 * 1024 * 1024 },
    '.webm': { mime: 'video/webm', maxBytes: 25 * 1024 * 1024 },
    '.mov': { mime: 'video/quicktime', maxBytes: 25 * 1024 * 1024 },
  },
  model3d: {
    '.3mf': { mime: 'model/3mf', maxBytes: 20 * 1024 * 1024 },
    '.stl': { mime: 'model/stl', maxBytes: 20 * 1024 * 1024 },
    '.obj': { mime: 'text/plain; charset=utf-8', maxBytes: 20 * 1024 * 1024 },
    '.glb': { mime: 'model/gltf-binary', maxBytes: 20 * 1024 * 1024 },
    '.gltf': { mime: 'model/gltf+json', maxBytes: 20 * 1024 * 1024 },
    '.ply': { mime: 'application/octet-stream', maxBytes: 20 * 1024 * 1024 },
  },
};

const ALL_ALLOWED_UPLOAD_MIMES: Record<string, string> = Object.values(
  UPLOAD_EXTENSION_ALLOWLIST
).reduce<Record<string, string>>((acc, group) => {
  for (const [ext, meta] of Object.entries(group)) {
    acc[ext] = meta.mime;
  }
  return acc;
}, {});

const verifyUploadMagicBytes = (buf: Buffer, ext: string): boolean => {
  if (buf.length < 4) return false;
  switch (ext) {
    case '.png':
      return (
        buf.length >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
      );
    case '.jpg':
    case '.jpeg':
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case '.gif': {
      const hdr = buf.subarray(0, 6).toString('ascii');
      return hdr === 'GIF87a' || hdr === 'GIF89a';
    }
    case '.webp':
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case '.mp3':
      return (
        buf.subarray(0, 3).toString('ascii') === 'ID3' ||
        (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
      );
    case '.wav':
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WAVE'
      );
    case '.ogg':
      return buf.subarray(0, 4).toString('ascii') === 'OggS';
    case '.flac':
      return buf.subarray(0, 4).toString('ascii') === 'fLaC';
    case '.m4a':
    case '.mp4':
    case '.mov':
      return buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
    case '.webm':
      return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
    case '.3mf':
      return buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05);
    case '.glb':
      return buf.subarray(0, 4).toString('ascii') === 'glTF';
    case '.ply':
      return buf.subarray(0, 3).toString('ascii') === 'ply';
    case '.stl': {
      const textHead = buf.subarray(0, 512).toString('utf8').toLowerCase();
      if (textHead.includes('<html') || textHead.includes('<script') || textHead.includes('<svg')) {
        return false;
      }
      if (textHead.trimStart().startsWith('solid')) {
        return !buf.subarray(0, Math.min(buf.length, 4096)).includes(0x00);
      }
      if (buf.length >= 84) {
        const triCount = buf.readUInt32LE(80);
        return triCount > 0 && 84 + triCount * 50 === buf.length;
      }
      return false;
    }
    case '.obj': {
      const sample = buf.subarray(0, Math.min(buf.length, 4096));
      if (sample.includes(0x00)) return false;
      const headLower = sample.toString('utf8').toLowerCase();
      return !headLower.includes('<script') && !headLower.includes('<html') && !headLower.includes('<svg');
    }
    case '.gltf': {
      const sample = buf.toString('utf8');
      if (sample.toLowerCase().includes('<script')) return false;
      try {
        const parsed = JSON.parse(sample) as { asset?: unknown };
        return Boolean(parsed && typeof parsed === 'object' && !Array.isArray(parsed));
      } catch {
        return false;
      }
    }
    default:
      return false;
  }
};

const readSiteState = async (): Promise<Record<string, unknown> | null> => {
  try {
    if (!fs.existsSync(SITE_STATE_FILE)) return null;
    const raw = await fsp.readFile(SITE_STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
};

const isSafeUrlString = (val: string, allowDataImage = false): boolean => {
  const trimmed = val.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return true;
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

const URL_KEYS_ALLOWING_DATA_IMG = new Set(['imageSrc', 'src', 'coverUrl', 'posterSrc']);
const URL_KEYS_LINK_ONLY = new Set(['externalUrl', 'linkHref', 'srcUrl', 'embedUrl', 'url']);

const sanitizeSiteStateDeep = (value: unknown, depth = 0): unknown => {
  if (depth > 12) return undefined;
  if (value === null || typeof value === 'boolean' || typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    if (value.startsWith('blob:') || value.startsWith('idb://')) {
      return undefined;
    }
    return value.slice(0, 60000);
  }
  if (Array.isArray(value)) {
    return value
      .slice(0, 1500)
      .map((item) => sanitizeSiteStateDeep(item, depth + 1))
      .filter((item) => item !== undefined);
  }
  if (typeof value === 'object') {
    const src = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [key, rawVal] of Object.entries(src)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
      if (typeof rawVal === 'string') {
        if (rawVal.startsWith('blob:') || rawVal.startsWith('idb://')) {
          continue;
        }
        if (URL_KEYS_ALLOWING_DATA_IMG.has(key) && !isSafeUrlString(rawVal, true)) {
          continue;
        }
        if (URL_KEYS_LINK_ONLY.has(key) && !isSafeUrlString(rawVal, false)) {
          continue;
        }
      }
      const cleaned = sanitizeSiteStateDeep(rawVal, depth + 1);
      if (cleaned !== undefined) {
        out[key] = cleaned;
      }
    }
    return out;
  }
  return undefined;
};

const sanitizeSingleLine = (raw: unknown, maxLen: number): string =>
  typeof raw === 'string' ? raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen) : '';

const sanitizeMultiLine = (raw: unknown, maxLen: number): string =>
  typeof raw === 'string' ? raw.replace(/\r\n/g, '\n').trim().slice(0, maxLen) : '';

const isValidEmailLike = (val: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val.trim());

const normalizeTagKey = (label: string): string =>
  label
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');

const sanitizeTagLabel = (raw: unknown): string =>
  typeof raw === 'string'
    ? raw
        .replace(/[\r\n\t#]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 32)
    : '';

const dedupeLabels = (labels: string[]): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const l of labels) {
    const k = normalizeTagKey(l);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(l);
  }
  return out;
};

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "object-src 'none'; base-uri 'self'; form-action 'self'; frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://suno.com https://embed.suno.com https://app.suno.ai;"
  );
  next();
});

const jsonStandard = express.json({ limit: '64kb' });
const jsonSiteState = express.json({ limit: '2mb' });
const rawMediaUpload = express.raw({ type: '*/*', limit: '26mb' });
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

// Safe static serving for admin-uploaded media assets (/uploads/*)
app.get('/uploads/:filename', async (req, res) => {
  const filename = typeof req.params.filename === 'string' ? req.params.filename.trim() : '';
  if (!filename || !/^[a-zA-Z0-9._-]+$/.test(filename) || filename.includes('..')) {
    res.status(404).end();
    return;
  }
  const ext = path.extname(filename).toLowerCase();
  const mime = ALL_ALLOWED_UPLOAD_MIMES[ext];
  if (!mime) {
    res.status(404).end();
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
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

// Authenticated admin media upload (images, audio, video, 3D models)
app.post('/api/admin/uploads', requireAdminAuth, rawMediaUpload, async (req, res) => {
  if (!checkUploadRateLimit(req)) {
    res.status(429).json({ error: 'Trop d’imports en peu de temps. Patientez quelques minutes.' });
    return;
  }

  const rawKind = String(req.headers['x-upload-kind'] || '').trim().toLowerCase();
  if (rawKind !== 'image' && rawKind !== 'audio' && rawKind !== 'video' && rawKind !== 'model3d') {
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
    res.status(400).json({ error: `Extension « ${safeBaseExt || 'inconnue'} » non autorisée pour ce type.` });
    return;
  }

  if (req.body.length > extRule.maxBytes) {
    res.status(413).json({
      error: `Fichier trop volumineux (${Math.round(extRule.maxBytes / (1024 * 1024))} Mo max).`,
    });
    return;
  }

  if (!verifyUploadMagicBytes(req.body, safeBaseExt)) {
    res.status(400).json({ error: 'Le contenu du fichier ne correspond pas à son format annoncé.' });
    return;
  }

  try {
    await fsp.mkdir(UPLOADS_DIR, { recursive: true });
    const storedName = `${kind}-${Date.now()}-${crypto.randomUUID().slice(0, 12)}${safeBaseExt}`;
    const targetPath = path.resolve(UPLOADS_DIR, storedName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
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
    res.status(500).json({ error: 'Impossible d’enregistrer ce fichier sur le serveur.' });
  }
});

// Published site configuration & content sync endpoints
app.get('/api/site-state', async (_req, res) => {
  try {
    const state = await readSiteState();
    res.json({ state });
  } catch {
    res.status(500).json({ error: 'Impossible de charger la configuration publiée.' });
  }
});

app.put('/api/admin/site-state', requireAdminAuth, async (req, res) => {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Format de configuration invalide.' });
      return;
    }

    const allowedKeys = [
      'siteConfig',
      'adminSettings',
      'galleryItems',
      'workbookItems',
      'mediaTracks',
      'playlists',
      'tools',
      'ideas',
      'references',
      'auditMarkdown',
    ];

    const sanitizedPayload: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };
    for (const key of allowedKeys) {
      if (body[key] !== undefined) {
        const cleaned = sanitizeSiteStateDeep(body[key]);
        if (cleaned !== undefined) {
          sanitizedPayload[key] = cleaned;
        }
      }
    }

    await enqueueWrite(async () => {
      await atomicWriteJson(SITE_STATE_FILE, sanitizedPayload);
    });

    res.json({ ok: true, updatedAt: sanitizedPayload.updatedAt });
  } catch {
    res.status(500).json({ error: 'Impossible d’enregistrer la configuration sur le serveur.' });
  }
});

app.delete('/api/admin/site-state', requireAdminAuth, async (_req, res) => {
  try {
    await enqueueWrite(async () => {
      if (fs.existsSync(SITE_STATE_FILE)) {
        await fsp.unlink(SITE_STATE_FILE);
      }
    });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Impossible de réinitialiser la configuration serveur.' });
  }
});

// Admin authentication status & verification
app.get('/api/admin/auth/status', async (_req, res) => {
  const envPass = cleanEnvValue(process.env.ADMIN_PASSCODE);
  if (envPass) {
    res.json({ configured: true, source: 'env' });
    return;
  }
  const claimed = await readClaimedAuth();
  res.json({
    configured: Boolean(claimed),
    source: claimed ? 'claimed' : 'unclaimed',
  });
});

app.post('/api/admin/auth/claim', async (req, res) => {
  try {
    if (!checkClaimRateLimit(req)) {
      res.status(429).json({
        error: 'Trop de tentatives. Merci de patienter quelques minutes.',
      });
      return;
    }
    const envPass = cleanEnvValue(process.env.ADMIN_PASSCODE);
    if (envPass) {
      res.status(409).json({
        error: 'Un code d’accès administrateur est déjà défini dans les Secrets du serveur.',
      });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 64) {
      res.status(400).json({
        error: 'Le code d’accès doit contenir entre 4 et 64 caractères.',
      });
      return;
    }

    const result = await enqueueWrite(async () => {
      const existing = await readClaimedAuth();
      if (existing) {
        return { conflict: true as const };
      }
      const cred = hashPasscode(passcode);
      await atomicWriteJson(ADMIN_AUTH_FILE, cred);
      return { conflict: false as const, token: issueAdminToken() };
    });

    if (result.conflict) {
      res.status(409).json({
        error: 'Un code d’accès a déjà été initialisé. Utilisez la connexion classique.',
      });
      return;
    }

    res.status(201).json({ token: result.token, source: 'claimed' });
  } catch {
    res.status(500).json({ error: 'Impossible d’initialiser le code d’accès.' });
  }
});

app.post('/api/admin/auth/login', async (req, res) => {
  if (!checkLoginRateLimit(req)) {
    res.status(429).json({
      error: 'Trop de tentatives. Merci de patienter quelques minutes avant de réessayer.',
    });
    return;
  }

  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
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
    res.json({ token: issueAdminToken(), source: 'env' });
    return;
  }

  const claimed = await readClaimedAuth();
  if (!claimed) {
    res.status(409).json({
      error: 'Aucun code d’accès défini pour le moment. Initialisez-le ci-dessous.',
    });
    return;
  }

  if (!verifyScryptPasscode(passcode, claimed)) {
    res.status(401).json({ error: 'Code d’accès incorrect.' });
    return;
  }

  res.json({ token: issueAdminToken(), source: 'claimed' });
});

app.post('/api/admin/auth/change-passcode', requireAdminAuth, async (req, res) => {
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
  if (nextPasscode.length < 4 || nextPasscode.length > 64) {
    res.status(400).json({
      error: 'Le nouveau code doit contenir entre 4 et 64 caractères.',
    });
    return;
  }

  try {
    await enqueueWrite(async () => {
      const cred = hashPasscode(nextPasscode);
      await atomicWriteJson(ADMIN_AUTH_FILE, cred);
    });
    res.json({ ok: true, token: issueAdminToken() });
  } catch {
    res.status(500).json({ error: 'Impossible de mettre à jour le code d’accès.' });
  }
});

// Public tags & messages endpoints
app.get('/api/messages/tags', async (_req, res) => {
  try {
    const tags = await readTags();
    res.json({ tags: tags.filter((t) => t.approved) });
  } catch {
    res.status(500).json({ error: 'Impossible de charger les tags.' });
  }
});

app.get('/api/messages/public', async (_req, res) => {
  try {
    const [all, catalog] = await Promise.all([readMessages(), readTags()]);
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

app.post('/api/messages', async (req, res) => {
  try {
    if (!checkMessageRateLimit(req)) {
      res.status(429).json({
        error:
          'Trop de messages envoyés en peu de temps. Merci de patienter quelques minutes avant de réessayer.',
      });
      return;
    }

    // Silent honeypot check against automated spam bots
    const honeypot = typeof req.body?.website === 'string' ? req.body.website.trim() : '';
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
    const subject = sanitizeSingleLine(req.body?.subject, 140) || 'Message sur le site';
    const body = sanitizeMultiLine(req.body?.body, 3000);
    const wantsPublic = Boolean(req.body?.wantsPublic);

    if (rawEmail && !isValidEmailLike(rawEmail)) {
      res.status(400).json({
        error: 'L’adresse e-mail facultative saisie ne semble pas valide (ou laissez le champ vide).',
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
        error: 'Votre message est un peu court. Écrivez quelques mots pour préciser votre pensée.',
      });
      return;
    }

    const linkMatches = `${subject} ${body}`.match(/https?:\/\/\S+/gi) || [];
    if (linkMatches.length > 2) {
      res.status(400).json({
        error: 'Merci de limiter le nombre de liens externes dans un message (2 maximum).',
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

    const createdMessage = await enqueueWrite(async () => {
      const [existingMessages, existingTags] = await Promise.all([readMessages(), readTags()]);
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
      let catalogDirty = !fs.existsSync(TAGS_FILE);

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
          // Create new unapproved tag proposal (cap pending tags at 80)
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
        await atomicWriteJson(TAGS_FILE, nextCatalog);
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

      await atomicWriteJson(MESSAGES_FILE, nextMessages);
      return { duplicate: false as const, message: newMessage };
    });

    if (createdMessage.duplicate) {
      res.status(429).json({
        error: 'Ce message identique vient déjà d’être envoyé il y a moins de 2 minutes.',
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
    res.status(500).json({ error: 'Impossible d’enregistrer le message pour le moment.' });
  }
});

// Admin moderation endpoints (messages & tags)
app.get('/api/admin/messages', requireAdminAuth, async (_req, res) => {
  try {
    const all = await readMessages();
    const sorted = [...all].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const unreadCount = sorted.filter((m) => !m.isRead).length;
    res.json({ messages: sorted, unreadCount });
  } catch {
    res.status(500).json({ error: 'Impossible de lire la messagerie interne.' });
  }
});

app.patch('/api/admin/messages/:id', requireAdminAuth, async (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  if (!id || id.length > 80) {
    res.status(400).json({ error: 'Identifiant de message invalide.' });
    return;
  }

  try {
    const updated = await enqueueWrite(async () => {
      const [list, catalog] = await Promise.all([readMessages(), readTags()]);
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
      await atomicWriteJson(MESSAGES_FILE, nextList);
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

app.delete('/api/admin/messages/:id', requireAdminAuth, async (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  if (!id || id.length > 80) {
    res.status(400).json({ error: 'Identifiant de message invalide.' });
    return;
  }

  try {
    const deleted = await enqueueWrite(async () => {
      const list = await readMessages();
      const filtered = list.filter((m) => m.id !== id);
      if (filtered.length === list.length) return false;
      await atomicWriteJson(MESSAGES_FILE, filtered);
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

// Admin Tag Catalog Management Routes
const attachUsageCounts = (tags: StoredMessageTag[], messages: StoredSiteMessage[]) => {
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

app.get('/api/admin/tags', requireAdminAuth, async (_req, res) => {
  try {
    const [tags, messages] = await Promise.all([readTags(), readMessages()]);
    res.json({ tags: attachUsageCounts(tags, messages) });
  } catch {
    res.status(500).json({ error: 'Impossible de charger les tags.' });
  }
});

app.post('/api/admin/tags', requireAdminAuth, async (req, res) => {
  const label = sanitizeTagLabel(req.body?.label);
  if (label.length < 2) {
    res.status(400).json({ error: 'Le nom du tag doit contenir au moins 2 caractères.' });
    return;
  }

  try {
    const result = await enqueueWrite(async () => {
      const [tags, messages] = await Promise.all([readTags(), readMessages()]);
      const key = normalizeTagKey(label);
      const existingIdx = tags.findIndex((t) => normalizeTagKey(t.label) === key);

      let nextTags = [...tags];
      let nextMessages = [...messages];

      if (existingIdx >= 0) {
        const existing = nextTags[existingIdx];
        nextTags[existingIdx] = { ...existing, approved: true };
        nextMessages = nextMessages.map((m) => {
          const hadPending = m.pendingTags.some((pt) => normalizeTagKey(pt) === key);
          if (!hadPending) return m;
          return {
            ...m,
            pendingTags: m.pendingTags.filter((pt) => normalizeTagKey(pt) !== key),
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

      await atomicWriteJson(TAGS_FILE, nextTags);
      await atomicWriteJson(MESSAGES_FILE, nextMessages);
      return { tags: attachUsageCounts(nextTags, nextMessages), messages: nextMessages };
    });

    res.status(201).json({ ok: true, ...result });
  } catch {
    res.status(500).json({ error: 'Impossible d’ajouter ce tag.' });
  }
});

app.patch('/api/admin/tags/:id', requireAdminAuth, async (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  if (!id || id.length > 80) {
    res.status(400).json({ error: 'Identifiant de tag invalide.' });
    return;
  }

  try {
    const result = await enqueueWrite(async () => {
      const [tags, messages] = await Promise.all([readTags(), readMessages()]);
      const idx = tags.findIndex((t) => t.id === id);
      if (idx === -1) return null;

      const current = tags[idx];
      const oldKey = normalizeTagKey(current.label);
      const nextApproved =
        typeof req.body?.approved === 'boolean' ? req.body.approved : current.approved;
      const requestedLabel =
        typeof req.body?.label === 'string' ? sanitizeTagLabel(req.body.label) : current.label;
      if (requestedLabel.length < 2) {
        return { invalidLabel: true as const };
      }
      const newKey = normalizeTagKey(requestedLabel);

      // Check if renaming collides with a different existing tag -> merge cleanly into target
      const collisionIdx = tags.findIndex((t, i) => i !== idx && normalizeTagKey(t.label) === newKey);
      let nextTags = [...tags];
      let nextMessages = [...messages];

      if (collisionIdx >= 0) {
        const targetTag = { ...nextTags[collisionIdx], approved: nextApproved || nextTags[collisionIdx].approved };
        nextTags[collisionIdx] = targetTag;
        nextTags = nextTags.filter((_, i) => i !== idx);
        nextMessages = nextMessages.map((m) => {
          const hadOldApproved = m.tags.some((t) => normalizeTagKey(t) === oldKey);
          const hadOldPending = m.pendingTags.some((t) => normalizeTagKey(t) === oldKey);
          if (!hadOldApproved && !hadOldPending) return m;
          return {
            ...m,
            tags: targetTag.approved
              ? dedupeLabels([...m.tags.filter((t) => normalizeTagKey(t) !== oldKey), targetTag.label])
              : m.tags.filter((t) => normalizeTagKey(t) !== oldKey),
            pendingTags: targetTag.approved
              ? m.pendingTags.filter((t) => normalizeTagKey(t) !== oldKey)
              : dedupeLabels([
                  ...m.pendingTags.filter((t) => normalizeTagKey(t) !== oldKey),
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
          const hasInPending = m.pendingTags.some((t) => normalizeTagKey(t) === oldKey);
          if (!hasInTags && !hasInPending) return m;

          const cleanedTags = m.tags.filter((t) => normalizeTagKey(t) !== oldKey);
          const cleanedPending = m.pendingTags.filter((t) => normalizeTagKey(t) !== oldKey);

          return {
            ...m,
            tags: nextApproved ? dedupeLabels([...cleanedTags, requestedLabel]) : cleanedTags,
            pendingTags: !nextApproved ? dedupeLabels([...cleanedPending, requestedLabel]) : cleanedPending,
          };
        });
      }

      await atomicWriteJson(TAGS_FILE, nextTags);
      await atomicWriteJson(MESSAGES_FILE, nextMessages);
      return { tags: attachUsageCounts(nextTags, nextMessages), messages: nextMessages };
    });

    if (!result) {
      res.status(404).json({ error: 'Tag introuvable.' });
      return;
    }
    if ('invalidLabel' in result) {
      res.status(400).json({ error: 'Le nom du tag doit contenir au moins 2 caractères.' });
      return;
    }
    res.json({ ok: true, ...result });
  } catch {
    res.status(500).json({ error: 'Impossible de modifier ce tag.' });
  }
});

app.post('/api/admin/tags/:id/merge', requireAdminAuth, async (req, res) => {
  const sourceId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  const targetTagId = typeof req.body?.targetTagId === 'string' ? req.body.targetTagId.trim() : '';
  if (!sourceId || !targetTagId || sourceId === targetTagId) {
    res.status(400).json({ error: 'Sélectionnez un tag cible différent pour la réattribution.' });
    return;
  }

  try {
    const result = await enqueueWrite(async () => {
      const [tags, messages] = await Promise.all([readTags(), readMessages()]);
      const sourceTag = tags.find((t) => t.id === sourceId);
      const targetTag = tags.find((t) => t.id === targetTagId);
      if (!sourceTag || !targetTag) return null;

      const sourceKey = normalizeTagKey(sourceTag.label);
      const nextTags = tags.filter((t) => t.id !== sourceId);
      const nextMessages = messages.map((m) => {
        const hadInTags = m.tags.some((t) => normalizeTagKey(t) === sourceKey);
        const hadInPending = m.pendingTags.some((t) => normalizeTagKey(t) === sourceKey);
        if (!hadInTags && !hadInPending) return m;

        const cleanedTags = m.tags.filter((t) => normalizeTagKey(t) !== sourceKey);
        const cleanedPending = m.pendingTags.filter((t) => normalizeTagKey(t) !== sourceKey);

        return {
          ...m,
          tags: targetTag.approved ? dedupeLabels([...cleanedTags, targetTag.label]) : cleanedTags,
          pendingTags: !targetTag.approved
            ? dedupeLabels([...cleanedPending, targetTag.label])
            : cleanedPending,
        };
      });

      await atomicWriteJson(TAGS_FILE, nextTags);
      await atomicWriteJson(MESSAGES_FILE, nextMessages);
      return { tags: attachUsageCounts(nextTags, nextMessages), messages: nextMessages };
    });

    if (!result) {
      res.status(404).json({ error: 'Tag source ou cible introuvable.' });
      return;
    }
    res.json({ ok: true, ...result });
  } catch {
    res.status(500).json({ error: 'Impossible de réattribuer ce tag.' });
  }
});

app.delete('/api/admin/tags/:id', requireAdminAuth, async (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  if (!id || id.length > 80) {
    res.status(400).json({ error: 'Identifiant de tag invalide.' });
    return;
  }

  try {
    const result = await enqueueWrite(async () => {
      const [tags, messages] = await Promise.all([readTags(), readMessages()]);
      const target = tags.find((t) => t.id === id);
      if (!target) return null;

      const key = normalizeTagKey(target.label);
      const nextTags = tags.filter((t) => t.id !== id);
      const nextMessages = messages.map((m) => ({
        ...m,
        tags: m.tags.filter((t) => normalizeTagKey(t) !== key),
        pendingTags: m.pendingTags.filter((t) => normalizeTagKey(t) !== key),
      }));

      await atomicWriteJson(TAGS_FILE, nextTags);
      await atomicWriteJson(MESSAGES_FILE, nextMessages);
      return { tags: attachUsageCounts(nextTags, nextMessages), messages: nextMessages };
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
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
