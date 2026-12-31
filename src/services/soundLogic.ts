import type { AnimationQuality, SoundTheme } from '../types/app';

/**
 * Picks a random sound index from [0, count - 1] avoiding immediate repetition
 * whenever count > 1. Pure and deterministic when supplied a random number in [0, 1).
 */
export function selectNextSoundIndex(
  count: number,
  lastIndex: number | null,
  randomValue: number = Math.random()
): number {
  if (count <= 0) return -1;
  if (count === 1) return 0;

  const r = Math.max(0, Math.min(0.999999, randomValue));
  if (lastIndex === null || lastIndex < 0 || lastIndex >= count) {
    return Math.floor(r * count);
  }
  const offset = 1 + Math.floor(r * (count - 1));
  return (lastIndex + offset) % count;
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export interface EffectiveMotionState {
  enabled: boolean;
  tier: 'off' | AnimationQuality;
  reason: 'user-disabled' | 'prefers-reduced-motion' | 'active';
}

export function resolveEffectiveMotion(opts: {
  animationsEnabled: boolean;
  animationQuality: AnimationQuality;
  prefersReducedMotion: boolean;
}): EffectiveMotionState {
  if (!opts.animationsEnabled) {
    return { enabled: false, tier: 'off', reason: 'user-disabled' };
  }
  if (opts.prefersReducedMotion) {
    return { enabled: false, tier: 'off', reason: 'prefers-reduced-motion' };
  }
  return { enabled: true, tier: opts.animationQuality, reason: 'active' };
}

export function normalizeSoundTheme(value: unknown): SoundTheme {
  if (value === 'lavender' || value === 'default' || value === 'silent' || value === 'tulip') {
    return value;
  }
  if (value === 'none') return 'silent';
  return 'lavender';
}

export const SOUND_THEMES: Array<{ id: SoundTheme; label: string; description: string }> = [
  {
    id: 'lavender',
    label: 'Lavender',
    description: 'Four original warm, soft clicky transients rotated randomly.',
  },
  {
    id: 'default',
    label: 'Default',
    description: 'Soft, warm, and non-clicky muted tap with zero sharp snap.',
  },
  {
    id: 'silent',
    label: 'Silent',
    description: 'Soft linear red-switch feel — smooth, hushed low-mid thock.',
  },
  {
    id: 'tulip',
    label: 'Tulip',
    description: 'Delicate, fragrant, airy soft click with gentle petal-like resonance.',
  },
];
