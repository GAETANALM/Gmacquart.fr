import crypto from 'node:crypto';
import type { Request } from 'express';

export const ADMIN_PASSCODE_MIN_LENGTH = 12;
export const ADMIN_PASSCODE_MAX_LENGTH = 128;
export const DEFAULT_MESSAGE_RETENTION_DAYS = 180;
export const DEFAULT_EMAIL_RETENTION_DAYS = 90;

export interface StoredAdminCredential {
  salt: string;
  hash: string;
  updatedAt: string;
}

export interface StoredSiteMessage {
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

export interface EncryptedPayloadEnvelope {
  encrypted: true;
  alg: 'aes-256-gcm';
  iv: string;
  tag: string;
  data: string;
}

export const cleanEnvValue = (val?: string): string => {
  const trimmed = (val || '').trim();
  if (!trimmed || /^MY_[A-Z0-9_]+$/.test(trimmed)) return '';
  return trimmed;
};

export const validateAdminPasscodeStrength = (
  passcode: string
): { ok: boolean; error?: string } => {
  const trimmed = passcode.trim();
  if (trimmed.length < ADMIN_PASSCODE_MIN_LENGTH) {
    return {
      ok: false,
      error: `Le code d’accès doit contenir au moins ${ADMIN_PASSCODE_MIN_LENGTH} caractères.`,
    };
  }
  if (trimmed.length > ADMIN_PASSCODE_MAX_LENGTH) {
    return {
      ok: false,
      error: `Le code d’accès ne doit pas dépasser ${ADMIN_PASSCODE_MAX_LENGTH} caractères.`,
    };
  }
  return { ok: true };
};

export const assertProductionAdminConfig = (
  isProduction: boolean,
  envPasscode: string
): void => {
  if (!isProduction) return;
  if (!envPasscode) {
    throw new Error(
      'Configuration de sécurité requise : définissez ADMIN_PASSCODE (12 caractères minimum) avant de démarrer en production.'
    );
  }
  const check = validateAdminPasscodeStrength(envPasscode);
  if (!check.ok) {
    throw new Error(
      `ADMIN_PASSCODE invalide en production : ${check.error}`
    );
  }
};

export const hashPasscode = (passcode: string): StoredAdminCredential => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash, updatedAt: new Date().toISOString() };
};

export const verifyScryptPasscode = (
  passcode: string,
  cred: StoredAdminCredential
): boolean => {
  try {
    const derived = crypto.scryptSync(passcode, cred.salt, 64);
    const expected = Buffer.from(cred.hash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
};

export const verifyEnvPasscode = (passcode: string, envPasscode: string): boolean => {
  const a = crypto.createHash('sha256').update(passcode).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
};

export const issueAdminToken = (
  tokenSecret: string,
  ttlMs: number,
  source: 'env' | 'claimed' = 'env'
): string => {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', source, exp: Date.now() + ttlMs }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', tokenSecret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
};

export const verifyAdminToken = (token: string, tokenSecret: string): boolean => {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSig = crypto
    .createHmac('sha256', tokenSecret)
    .update(payloadB64)
    .digest('base64url');
  const a = Buffer.from(sigB64, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as {
      role?: string;
      exp?: number;
    };
    return (
      decoded.role === 'admin' &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
};

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
}

export const createRateLimiter = (maxPerWindow: number, windowMs: number) => {
  const store = new Map<string, { count: number; resetAt: number }>();

  const consumeKey = (key: string, now = Date.now()): RateLimitResult => {
    const entry = store.get(key);
    if (entry && entry.resetAt > now) {
      if (entry.count >= maxPerWindow) {
        return {
          allowed: false,
          retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
        };
      }
      entry.count += 1;
    } else {
      store.set(key, { count: 1, resetAt: now + windowMs });
    }

    if (store.size > 1500) {
      for (const [k, v] of store.entries()) {
        if (v.resetAt <= now) store.delete(k);
      }
    }
    return { allowed: true, retryAfterSec: 0 };
  };

  const checkRequest = (req: Request): RateLimitResult => {
    const ip =
      (typeof req.ip === 'string' && req.ip) ||
      req.socket.remoteAddress ||
      'unknown';
    return consumeKey(ip);
  };

  return { consumeKey, checkRequest };
};

export const deriveAesKeyFromSecret = (rawSecret: string): Buffer => {
  const trimmed = rawSecret.trim();
  if (/^[a-f0-9]{64}$/i.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  return crypto.createHash('sha256').update(trimmed, 'utf8').digest();
};

export const encryptJsonPayload = (
  payload: unknown,
  aesKey: Buffer
): EncryptedPayloadEnvelope => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
  const plain = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    encrypted: true,
    alg: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
  };
};

export const decryptJsonPayload = (rawText: string, aesKey: Buffer): unknown => {
  const parsed = JSON.parse(rawText) as Partial<EncryptedPayloadEnvelope> | unknown;
  if (
    parsed &&
    typeof parsed === 'object' &&
    !Array.isArray(parsed) &&
    (parsed as Partial<EncryptedPayloadEnvelope>).encrypted === true &&
    (parsed as Partial<EncryptedPayloadEnvelope>).alg === 'aes-256-gcm'
  ) {
    const env = parsed as EncryptedPayloadEnvelope;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      aesKey,
      Buffer.from(env.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(env.tag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(env.data, 'base64')),
      decipher.final(),
    ]);
    return JSON.parse(decrypted.toString('utf8'));
  }
  return parsed;
};

export type UploadKind = 'image' | 'audio' | 'video' | 'model3d';

export const UPLOAD_EXTENSION_ALLOWLIST: Record<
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

export const ALL_ALLOWED_UPLOAD_MIMES: Record<string, string> = Object.values(
  UPLOAD_EXTENSION_ALLOWLIST
).reduce<Record<string, string>>((acc, group) => {
  for (const [ext, meta] of Object.entries(group)) {
    acc[ext] = meta.mime;
  }
  return acc;
}, {});

export const verifyUploadMagicBytes = (buf: Buffer, ext: string): boolean => {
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
      return (
        buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3
      );
    case '.3mf':
      return buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05);
    case '.glb':
      return buf.subarray(0, 4).toString('ascii') === 'glTF';
    case '.ply':
      return buf.subarray(0, 3).toString('ascii') === 'ply';
    case '.stl': {
      const textHead = buf.subarray(0, 512).toString('utf8').toLowerCase();
      if (
        textHead.includes('<html') ||
        textHead.includes('<script') ||
        textHead.includes('<svg')
      ) {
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
      return (
        !headLower.includes('<script') &&
        !headLower.includes('<html') &&
        !headLower.includes('<svg')
      );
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

export const isSafeUrlString = (val: string, allowDataImage = false): boolean => {
  const trimmed = val.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (
    allowDataImage &&
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)
  ) {
    return true;
  }
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

export const normalizePrivacyEmbedString = (val: string): string => {
  const trimmed = val.trim();
  if (!trimmed) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.hostname === 'www.youtube.com' ||
      parsed.hostname === 'youtube.com'
    ) {
      parsed.hostname = 'www.youtube-nocookie.com';
      return parsed.toString();
    }
  } catch {
    // Keep original relative URL
  }
  return trimmed;
};

const URL_KEYS_ALLOWING_DATA_IMG = new Set([
  'imageSrc',
  'src',
  'coverUrl',
  'posterSrc',
]);
const URL_KEYS_LINK_ONLY = new Set([
  'externalUrl',
  'linkHref',
  'srcUrl',
  'embedUrl',
  'url',
]);

export const sanitizeSiteStateDeep = (value: unknown, depth = 0): unknown => {
  if (depth > 12) return undefined;
  if (
    value === null ||
    typeof value === 'boolean' ||
    typeof value === 'number'
  ) {
    return value;
  }
  if (typeof value === 'string') {
    const trimmedLower = value.trim().toLowerCase();
    if (
      trimmedLower.startsWith('blob:') ||
      trimmedLower.startsWith('idb://') ||
      trimmedLower.startsWith('javascript:') ||
      trimmedLower.startsWith('vbscript:')
    ) {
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
      if (
        key === '__proto__' ||
        key === 'constructor' ||
        key === 'prototype'
      ) {
        continue;
      }
      if (typeof rawVal === 'string') {
        const trimmedLower = rawVal.trim().toLowerCase();
        if (
          trimmedLower.startsWith('blob:') ||
          trimmedLower.startsWith('idb://') ||
          trimmedLower.startsWith('javascript:') ||
          trimmedLower.startsWith('vbscript:')
        ) {
          continue;
        }
        if (
          URL_KEYS_ALLOWING_DATA_IMG.has(key) &&
          !isSafeUrlString(rawVal, true)
        ) {
          continue;
        }
        if (URL_KEYS_LINK_ONLY.has(key)) {
          if (!isSafeUrlString(rawVal, false)) continue;
          if (key === 'embedUrl') {
            out[key] = normalizePrivacyEmbedString(rawVal).slice(0, 60000);
            continue;
          }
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

export const sanitizeSingleLine = (raw: unknown, maxLen: number): string =>
  typeof raw === 'string'
    ? raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen)
    : '';

export const sanitizeMultiLine = (raw: unknown, maxLen: number): string =>
  typeof raw === 'string'
    ? raw.replace(/\r\n/g, '\n').trim().slice(0, maxLen)
    : '';

export const isValidEmailLike = (val: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val.trim());

export const normalizeTagKey = (label: string): string =>
  label
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');

export const sanitizeTagLabel = (raw: unknown): string =>
  typeof raw === 'string'
    ? raw
        .replace(/[\r\n\t#]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 32)
    : '';

export const dedupeLabels = (labels: string[]): string[] => {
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

export const buildCspHeader = (isProduction: boolean): string => {
  const scriptSrc = isProduction
    ? "script-src 'self'"
    : "script-src 'self' 'unsafe-inline'";
  const connectSrc = isProduction
    ? "connect-src 'self'"
    : "connect-src 'self' ws: wss:";

  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    connectSrc,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src 'self' https://www.youtube-nocookie.com https://suno.com https://embed.suno.com",
  ].join('; ');
};

export const applyMessageRetention = (
  messages: StoredSiteMessage[],
  retentionDays = DEFAULT_MESSAGE_RETENTION_DAYS,
  nowMs = Date.now()
): { messages: StoredSiteMessage[]; changed: boolean } => {
  const safeDays = Math.max(7, Math.floor(retentionDays || DEFAULT_MESSAGE_RETENTION_DAYS));
  const msgCutoff = nowMs - safeDays * 24 * 60 * 60 * 1000;
  const emailDays = Math.min(DEFAULT_EMAIL_RETENTION_DAYS, safeDays);
  const emailCutoff = nowMs - emailDays * 24 * 60 * 60 * 1000;

  let changed = false;
  const kept: StoredSiteMessage[] = [];

  for (const m of messages) {
    const createdAtMs = new Date(m.createdAt).getTime();
    const validDate = Number.isFinite(createdAtMs);
    if (validDate && createdAtMs < msgCutoff && !m.isFeatured && !m.isPublic) {
      changed = true;
      continue;
    }
    if (
      m.contactEmail &&
      m.isRead &&
      !m.isFeatured &&
      validDate &&
      createdAtMs < emailCutoff
    ) {
      const { contactEmail: _omitted, ...rest } = m;
      kept.push(rest);
      changed = true;
      continue;
    }
    kept.push(m);
  }

  return { messages: kept, changed };
};
