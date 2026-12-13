import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createStorageService, resolveStoragePaths } from '../server/storage.ts';
import type { StoredSiteMessage } from '../server/security.ts';

test('writeSiteStateWithVersion enforces optimistic locking (409 on stale version) and rotates backups', async () => {
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'gm-storage-test-'));
  try {
    const paths = resolveStoragePaths(tmpDir, path.join(tmpDir, 'data'));
    const storage = createStorageService(paths);

    const initial = await storage.readSiteStateWithVersion();
    assert.equal(initial.version, 0);
    assert.equal(initial.state, null);

    const firstWrite = await storage.writeSiteStateWithVersion({ hello: 'v1' }, 0);
    assert.equal(firstWrite.conflict, false);
    assert.equal(firstWrite.version, 1);

    const staleWrite = await storage.writeSiteStateWithVersion({ hello: 'stale' }, 0);
    assert.equal(staleWrite.conflict, true);
    assert.equal(staleWrite.version, 1);

    for (let i = 1; i <= 14; i++) {
      const outcome = await storage.writeSiteStateWithVersion({ step: i }, i);
      assert.equal(outcome.conflict, false);
      assert.equal(outcome.version, i + 1);
    }

    const backups = (await fsp.readdir(paths.backupsDir)).filter((name) =>
      name.startsWith('site-state-')
    );
    assert.ok(backups.length <= 12);
    assert.ok(backups.length >= 10);
  } finally {
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
});

test('storage encrypts visitor messages on disk and upgrades legacy plaintext arrays', async () => {
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'gm-msg-test-'));
  try {
    const paths = resolveStoragePaths(tmpDir, path.join(tmpDir, 'data'));
    const storage = createStorageService(paths);

    const sampleMessage: StoredSiteMessage = {
      id: 'msg-1',
      authorName: 'Luc',
      contactEmail: 'luc@bretagne.example',
      subject: 'Bravo pour l’atelier',
      body: 'Super projet de réemploi Linux !',
      tags: ['PC & Linux'],
      pendingTags: [],
      wantsPublic: true,
      isPublic: false,
      isFeatured: false,
      isCensored: false,
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    await storage.writeMessages([sampleMessage]);
    const rawOnDisk = fs.readFileSync(paths.messagesFile, 'utf8');
    assert.equal(rawOnDisk.includes('luc@bretagne.example'), false);
    assert.equal(rawOnDisk.includes('"aes-256-gcm"'), true);

    const decrypted = await storage.readMessages();
    assert.equal(decrypted.length, 1);
    assert.equal(decrypted[0].contactEmail, 'luc@bretagne.example');

    // Simulate legacy plaintext array upgrade
    await fsp.writeFile(paths.messagesFile, JSON.stringify([sampleMessage]), 'utf8');
    const upgradedRead = await storage.readMessages();
    assert.equal(upgradedRead.length, 1);
    assert.equal(upgradedRead[0].authorName, 'Luc');
  } finally {
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
});

test('storage persists shared Ideabox votes, checkmarks, and custom notes atomically', async () => {
  const { applyVoteDelta } = await import('../server/routes/ideaboxRoutes.ts');
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'gm-ideabox-test-'));
  try {
    const paths = resolveStoragePaths(tmpDir, path.join(tmpDir, 'data'));
    const storage = createStorageService(paths);

    const empty = await storage.readIdeaboxState();
    assert.deepEqual(empty.checkedNoteIds, []);
    assert.deepEqual(empty.votes, {});

    const afterVote = await storage.updateIdeaboxState((cur) =>
      applyVoteDelta(cur, 'idea-1', null, 'like')
    );
    assert.deepEqual(afterVote.votes['idea-1'], { like: 1, dislike: 0 });

    const switched = await storage.updateIdeaboxState((cur) =>
      applyVoteDelta(cur, 'idea-1', 'like', 'dislike')
    );
    assert.deepEqual(switched.votes['idea-1'], { like: 0, dislike: 1 });

    const checked = await storage.updateIdeaboxState((cur) => ({
      ...cur,
      checkedNoteIds: ['idea-1'],
    }));
    assert.deepEqual(checked.checkedNoteIds, ['idea-1']);
  } finally {
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
});
