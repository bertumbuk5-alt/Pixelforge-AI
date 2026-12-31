import test from 'node:test';
import assert from 'node:assert/strict';
import { clampVolume, resolveEffectiveMotion, selectNextSoundIndex } from './soundLogic';

test('selectNextSoundIndex never repeats immediately when count > 1', () => {
  for (let last = 0; last < 4; last++) {
    for (let step = 0; step < 20; step++) {
      const next = selectNextSoundIndex(4, last, step / 20);
      assert.ok(next >= 0 && next < 4);
      assert.notEqual(next, last, `Repeated index ${last}`);
    }
  }
  assert.equal(selectNextSoundIndex(1, 0, 0.5), 0);
  assert.equal(selectNextSoundIndex(0, null, 0.5), -1);
});

test('clampVolume clamps invalid and out-of-range values safely', () => {
  assert.equal(clampVolume(-0.2), 0);
  assert.equal(clampVolume(1.5), 1);
  assert.equal(clampVolume(0.45), 0.45);
  assert.equal(clampVolume(Number.NaN), 0);
});

test('resolveEffectiveMotion respects user toggle and OS prefers-reduced-motion', () => {
  assert.deepEqual(
    resolveEffectiveMotion({
      animationsEnabled: false,
      animationQuality: 'full',
      prefersReducedMotion: false,
    }),
    { enabled: false, tier: 'off', reason: 'user-disabled' }
  );
  assert.deepEqual(
    resolveEffectiveMotion({
      animationsEnabled: true,
      animationQuality: 'full',
      prefersReducedMotion: true,
    }),
    { enabled: false, tier: 'off', reason: 'prefers-reduced-motion' }
  );
  assert.deepEqual(
    resolveEffectiveMotion({
      animationsEnabled: true,
      animationQuality: 'balanced',
      prefersReducedMotion: false,
    }),
    { enabled: true, tier: 'balanced', reason: 'active' }
  );
});

test('SOUND_THEMES exposes exact Lavender, Default, Silent, Tulip labels and normalizes legacy values', async () => {
  const { SOUND_THEMES, normalizeSoundTheme } = await import('./soundLogic');
  assert.deepEqual(
    SOUND_THEMES.map((t) => t.label),
    ['Lavender', 'Default', 'Silent', 'Tulip']
  );
  assert.equal(normalizeSoundTheme('none'), 'silent');
  assert.equal(normalizeSoundTheme('tulip'), 'tulip');
  assert.equal(normalizeSoundTheme('unknown'), 'lavender');
});
