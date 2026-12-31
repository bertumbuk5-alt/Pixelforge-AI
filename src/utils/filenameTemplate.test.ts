import test from 'node:test';
import assert from 'node:assert/strict';
import { formatFilenameFromTemplate } from './filenameTemplate';

test('formatFilenameFromTemplate substitutes all tokens and sanitizes unsafe characters', () => {
  const result = formatFilenameFromTemplate('{name}_{model}_{scale}x_{width}x{height}_{date}.{ext}', {
    originalName: 'my photo (final).png',
    modelName: 'Real-ESRGAN x4plus',
    scaleFactor: 4,
    mimeType: 'image/webp',
    width: 2048,
    height: 1536,
    date: new Date('2026-12-30T10:00:00Z'),
  });
  assert.equal(result, 'my-photo-final_real-esrgan-x4plus_4x_2048x1536_20261230.webp');
});

test('formatFilenameFromTemplate ensures valid extension and fallback for blank template', () => {
  const result = formatFilenameFromTemplate('   ', {
    originalName: 'sample.jpg',
    modelName: 'x2plus',
    scaleFactor: 2,
    mimeType: 'image/jpeg',
  });
  assert.equal(result, 'sample_x2plus_2x.jpg');

  const noExt = formatFilenameFromTemplate('{name}-{scale}x', {
    originalName: 'avatar.png',
    modelName: 'model',
    scaleFactor: 4,
    mimeType: 'image/png',
  });
  assert.equal(noExt, 'avatar-4x.png');
});
