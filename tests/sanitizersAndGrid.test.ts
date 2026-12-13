import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeEmbedUrl,
  sanitizeExternalUrl,
  sanitizeImageSrc,
  sanitizeMailtoHref,
} from '../src/data/urlSanitizers.ts';
import {
  GRID_ROWS,
  clampGrid,
  compactBlocksSideBySide,
  gridsOverlap,
  normalizeBlocksGrid,
  placeBlockOnGrid,
} from '../src/data/gridGeometry.ts';
import type { GridPositionedBlock } from '../src/data/gridGeometry.ts';

test('URL sanitizers accept safe URLs and reject dangerous schemes', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeExternalUrl('vbscript:msgbox(1)'), undefined);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>'), undefined);
  assert.equal(sanitizeExternalUrl('https://gmacquart.fr/atelier'), 'https://gmacquart.fr/atelier');
  assert.equal(sanitizeExternalUrl('/photos'), '/photos');
  assert.equal(sanitizeExternalUrl('mailto:contact@gmacquart.fr'), 'mailto:contact@gmacquart.fr');

  assert.equal(sanitizeImageSrc('javascript:alert(1)'), undefined);
  assert.equal(
    sanitizeImageSrc('data:image/webp;base64,UklGRh4AAABXRUJQ'),
    'data:image/webp;base64,UklGRh4AAABXRUJQ'
  );
  assert.equal(sanitizeImageSrc('/uploads/photo.webp'), '/uploads/photo.webp');

  assert.equal(
    sanitizeEmbedUrl('https://www.youtube.com/embed/abc123?rel=0'),
    'https://www.youtube-nocookie.com/embed/abc123?rel=0'
  );
  assert.equal(
    sanitizeEmbedUrl('https://suno.com/embed/track-1'),
    'https://suno.com/embed/track-1'
  );
  assert.equal(sanitizeEmbedUrl('https://evil.example/embed/x'), undefined);
  assert.equal(sanitizeEmbedUrl('http://www.youtube.com/embed/abc123'), undefined);

  assert.equal(sanitizeMailtoHref('contact@gmacquart.fr'), 'mailto:contact@gmacquart.fr');
  assert.equal(sanitizeMailtoHref('mailto:invalid'), undefined);
});

test('2x20 grid geometry clamps bounds, resolves collisions, and compacts blocks', () => {
  const clamped = clampGrid({ col: 2, row: 25, colSpan: 2, rowSpan: 2 });
  assert.deepEqual(clamped, {
    col: 1,
    row: GRID_ROWS - 1,
    colSpan: 2,
    rowSpan: 2,
  });

  const blocks: GridPositionedBlock[] = [
    { id: 'a', grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 } },
    { id: 'b', grid: { col: 1, row: 1, colSpan: 1, rowSpan: 1 } },
    { id: 'c', grid: { col: 2, row: 3, colSpan: 1, rowSpan: 1 } },
  ];

  const normalized = normalizeBlocksGrid(blocks);
  for (let i = 0; i < normalized.length; i++) {
    for (let j = i + 1; j < normalized.length; j++) {
      assert.equal(gridsOverlap(normalized[i].grid!, normalized[j].grid!), false);
    }
  }

  const moved = placeBlockOnGrid(normalized, 'c', {
    col: 1,
    row: 1,
    colSpan: 1,
    rowSpan: 2,
  });
  const movedC = moved.find((b) => b.id === 'c');
  assert.deepEqual(movedC?.grid, { col: 1, row: 1, colSpan: 1, rowSpan: 2 });
  for (let i = 0; i < moved.length; i++) {
    for (let j = i + 1; j < moved.length; j++) {
      assert.equal(gridsOverlap(moved[i].grid!, moved[j].grid!), false);
    }
  }

  const compacted = compactBlocksSideBySide([
    { id: 'left', grid: { col: 1, row: 4, colSpan: 1, rowSpan: 1 } },
    { id: 'right', grid: { col: 2, row: 8, colSpan: 1, rowSpan: 1 } },
  ]);
  assert.deepEqual(compacted.map((b) => ({ id: b.id, grid: b.grid })), [
    { id: 'left', grid: { col: 1, row: 1, colSpan: 1, rowSpan: 1 } },
    { id: 'right', grid: { col: 2, row: 1, colSpan: 1, rowSpan: 1 } },
  ]);
});
