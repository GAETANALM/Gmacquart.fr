import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  ADMIN_PASSCODE_MIN_LENGTH,
  applyMessageRetention,
  assertProductionAdminConfig,
  buildCspHeader,
  createRateLimiter,
  decryptJsonPayload,
  deriveAesKeyFromSecret,
  encryptJsonPayload,
  hashPasscode,
  issueAdminToken,
  sanitizeSiteStateDeep,
  validateAdminPasscodeStrength,
  verifyAdminToken,
  verifyEnvPasscode,
  verifyScryptPasscode,
  verifyUploadMagicBytes,
} from '../server/security.ts';
import type { StoredSiteMessage } from '../server/security.ts';

test('validateAdminPasscodeStrength enforces minimum 12 characters', () => {
  assert.equal(ADMIN_PASSCODE_MIN_LENGTH, 12);
  assert.equal(validateAdminPasscodeStrength('short123').ok, false);
  assert.equal(validateAdminPasscodeStrength('12345678901').ok, false);
  assert.equal(validateAdminPasscodeStrength('atelier-breton-2026').ok, true);
});

test('assertProductionAdminConfig refuses startup without valid 12+ char passcode in production', () => {
  assert.doesNotThrow(() => assertProductionAdminConfig(false, ''));
  assert.throws(() => assertProductionAdminConfig(true, ''), /ADMIN_PASSCODE/);
  assert.throws(() => assertProductionAdminConfig(true, 'trop-court'), /12 caractères/);
  assert.doesNotThrow(() =>
    assertProductionAdminConfig(true, 'atelier-sec-2026-ok')
  );
});

test('scrypt passcode hashing and constant-time env check work cleanly', () => {
  const cred = hashPasscode('atelier-pass-1234');
  assert.equal(verifyScryptPasscode('atelier-pass-1234', cred), true);
  assert.equal(verifyScryptPasscode('wrong-pass-1234', cred), false);

  assert.equal(verifyEnvPasscode('secret-atelier-99', 'secret-atelier-99'), true);
  assert.equal(verifyEnvPasscode('secret-atelier-98', 'secret-atelier-99'), false);
});

test('admin tokens reject tampering and expiration', () => {
  const secret = crypto.randomBytes(32).toString('hex');
  const validToken = issueAdminToken(secret, 60_000, 'env');
  assert.equal(verifyAdminToken(validToken, secret), true);

  const [payload, sig] = validToken.split('.');
  const tamperedPayload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: Date.now() + 999999 })
  ).toString('base64url');
  assert.equal(verifyAdminToken(`${tamperedPayload}.${sig}`, secret), false);
  assert.equal(verifyAdminToken(`${payload}.invalid`, secret), false);

  const expiredToken = issueAdminToken(secret, -5000, 'env');
  assert.equal(verifyAdminToken(expiredToken, secret), false);
});

test('rate limiter blocks above threshold and resets after window', () => {
  const limiter = createRateLimiter(3, 10_000);
  const t0 = 1_000_000;
  assert.equal(limiter.consumeKey('1.2.3.4', t0).allowed, true);
  assert.equal(limiter.consumeKey('1.2.3.4', t0 + 100).allowed, true);
  assert.equal(limiter.consumeKey('1.2.3.4', t0 + 200).allowed, true);
  const blocked = limiter.consumeKey('1.2.3.4', t0 + 300);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);

  assert.equal(limiter.consumeKey('1.2.3.4', t0 + 10_001).allowed, true);
});

test('verifyUploadMagicBytes validates real headers and blocks disguised HTML/XSS payloads', () => {
  const validPng = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);
  assert.equal(verifyUploadMagicBytes(validPng, '.png'), true);

  const fakePng = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
  assert.equal(verifyUploadMagicBytes(fakePng, '.png'), false);
  assert.equal(verifyUploadMagicBytes(fakePng, '.stl'), false);
  assert.equal(verifyUploadMagicBytes(fakePng, '.obj'), false);

  const valid3mf = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
  assert.equal(verifyUploadMagicBytes(valid3mf, '.3mf'), true);

  const validGlb = Buffer.from('glTF\x02\x00\x00\x00', 'binary');
  assert.equal(verifyUploadMagicBytes(validGlb, '.glb'), true);
});

test('AES-256-GCM encryption and message retention protect PII at rest', () => {
  const aesKey = deriveAesKeyFromSecret('test-atelier-encryption-secret');
  const now = Date.UTC(2026, 11, 1);
  const oldReadDate = new Date(now - 95 * 24 * 60 * 60 * 1000).toISOString();
  const ancientPrivateDate = new Date(now - 200 * 24 * 60 * 60 * 1000).toISOString();

  const records: StoredSiteMessage[] = [
    {
      id: 'm1',
      authorName: 'Alice',
      contactEmail: 'alice@example.org',
      subject: 'Question vélo',
      body: 'Bonjour',
      tags: [],
      pendingTags: [],
      wantsPublic: false,
      isPublic: false,
      isFeatured: false,
      isCensored: false,
      isRead: true,
      createdAt: oldReadDate,
    },
    {
      id: 'm2',
      authorName: 'Bob',
      contactEmail: 'bob@example.org',
      subject: 'Ancien message privé',
      body: 'Archive',
      tags: [],
      pendingTags: [],
      wantsPublic: false,
      isPublic: false,
      isFeatured: false,
      isCensored: false,
      isRead: false,
      createdAt: ancientPrivateDate,
    },
    {
      id: 'm3',
      authorName: 'Claire',
      contactEmail: 'claire@example.org',
      subject: 'Épinglé',
      body: 'Message public conservé',
      tags: ['Atelier & Bois'],
      pendingTags: [],
      wantsPublic: true,
      isPublic: true,
      isFeatured: true,
      isCensored: false,
      isRead: true,
      createdAt: ancientPrivateDate,
    },
  ];

  const envelope = encryptJsonPayload(records, aesKey);
  assert.equal(envelope.encrypted, true);
  assert.equal(JSON.stringify(envelope).includes('alice@example.org'), false);

  const decrypted = decryptJsonPayload(JSON.stringify(envelope), aesKey) as StoredSiteMessage[];
  assert.equal(decrypted.length, 3);

  const retention = applyMessageRetention(decrypted, 180, now);
  assert.equal(retention.changed, true);
  assert.equal(retention.messages.length, 2);
  const aliceAfter = retention.messages.find((m) => m.id === 'm1');
  assert.ok(aliceAfter);
  assert.equal(aliceAfter.contactEmail, undefined);
  assert.ok(retention.messages.find((m) => m.id === 'm3')?.contactEmail === 'claire@example.org');
});

test('buildCspHeader enforces strict directives in production without breaking preview iframe', () => {
  const prodCsp = buildCspHeader(true);
  assert.match(prodCsp, /default-src 'self'/);
  assert.match(prodCsp, /script-src 'self';/);
  assert.match(prodCsp, /https:\/\/www\.youtube-nocookie\.com/);
  assert.equal(prodCsp.includes("frame-ancestors 'none'"), false);
});

test('sanitizeSiteStateDeep strips prototype pollution, blob URLs, and normalizes youtube embeds', () => {
  const raw = JSON.parse(
    '{"__proto__":{"polluted":true},"imageSrc":"blob:http://localhost/1","embedUrl":"https://www.youtube.com/embed/dQw4w9WgXcQ","externalUrl":"data:text/html,boom","badLink":"javascript:alert(1)"}'
  );
  const cleaned = sanitizeSiteStateDeep(raw) as Record<string, unknown>;
  assert.equal(cleaned.imageSrc, undefined);
  assert.equal(cleaned.externalUrl, undefined);
  assert.equal(cleaned.badLink, undefined);
  assert.equal(
    cleaned.embedUrl,
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'
  );
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});
