import { useEffect, useState } from 'react';
import type { AppSettings } from '../types/app';
import { resolveEffectiveMotion } from '../services/soundLogic';
import { soundManager } from '../services/SoundManager';

/**
 * Keeps root HTML animation attributes and the centralized SoundManager
 * synchronized with user preferences and OS prefers-reduced-motion.
 */
export function useInteractionPrefs(settings: AppSettings) {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const effectiveMotion = resolveEffectiveMotion({
    animationsEnabled: settings.animationsEnabled,
    animationQuality: settings.animationQuality,
    prefersReducedMotion,
  });

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.animations = effectiveMotion.enabled ? 'on' : 'off';
    root.dataset.animQuality = effectiveMotion.enabled ? effectiveMotion.tier : 'off';
  }, [effectiveMotion.enabled, effectiveMotion.tier]);

  useEffect(() => {
    soundManager.configure({
      enabled: settings.soundEnabled,
      theme: settings.soundTheme,
      volume: settings.soundVolume,
    });
    if (settings.soundEnabled) {
      void soundManager.preload(settings.soundTheme);
    }
  }, [settings.soundEnabled, settings.soundTheme, settings.soundVolume]);

  useEffect(() => {
    return soundManager.attachGlobalClickListener();
  }, []);

  return { prefersReducedMotion, effectiveMotion };
}
