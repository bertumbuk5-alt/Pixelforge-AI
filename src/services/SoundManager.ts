import type { SoundTheme } from '../types/app';
import { clampVolume, selectNextSoundIndex } from './soundLogic';

const THEME_ASSETS: Record<SoundTheme, string[]> = {
  lavender: [
    '/sounds/lavender/click-1.wav',
    '/sounds/lavender/click-2.wav',
    '/sounds/lavender/click-3.wav',
    '/sounds/lavender/click-4.wav',
  ],
  default: [
    '/sounds/default/click-1.wav',
    '/sounds/default/click-2.wav',
    '/sounds/default/click-3.wav',
    '/sounds/default/click-4.wav',
  ],
  silent: [
    '/sounds/silent/click-1.wav',
    '/sounds/silent/click-2.wav',
    '/sounds/silent/click-3.wav',
    '/sounds/silent/click-4.wav',
  ],
  tulip: [
    '/sounds/tulip/click-1.wav',
    '/sounds/tulip/click-2.wav',
    '/sounds/tulip/click-3.wav',
    '/sounds/tulip/click-4.wav',
  ],
};

/**
 * Centralized SoundManager service for subtle interface feedback.
 * - Preloads original local WAV assets into Web Audio buffers (low-latency, offline-ready).
 * - Rotates randomly among the 4 variants without repeating the previous sound.
 * - Prevents overlapping playback by stopping the active source before starting the next.
 * - Respects browser autoplay rules by unlocking AudioContext only on user gesture.
 */
class SoundManager {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loadingPromise: Promise<void> | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeFallbackAudio: HTMLAudioElement | null = null;
  private lastIndexByTheme = new Map<string, number>();

  private enabled = true;
  private theme: SoundTheme = 'lavender';
  private volume = 0.45;
  private lastPlayTime = 0;

  configure(opts: { enabled?: boolean; theme?: SoundTheme; volume?: number }): void {
    if (opts.enabled !== undefined) this.enabled = opts.enabled;
    if (opts.theme !== undefined) this.theme = opts.theme;
    if (opts.volume !== undefined) this.volume = clampVolume(opts.volume);
    if (this.gainNode) {
      this.gainNode.gain.value = this.enabled ? this.volume : 0;
    }
  }

  getConfig(): { enabled: boolean; theme: SoundTheme; volume: number } {
    return { enabled: this.enabled, theme: this.theme, volume: this.volume };
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.gainNode = this.ctx.createGain();
        this.gainNode.gain.value = this.enabled ? this.volume : 0;
        this.gainNode.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  preload(theme: SoundTheme = this.theme): Promise<void> {
    const urls = THEME_ASSETS[theme];
    if (!urls) return Promise.resolve();
    const allLoaded = urls.every((u) => this.buffers.has(u));
    if (allLoaded) return Promise.resolve();
    if (this.loadingPromise) return this.loadingPromise;

    const ctx = this.ensureContext();
    if (!ctx) return Promise.resolve();

    this.loadingPromise = Promise.all(
      urls.map(async (url) => {
        if (this.buffers.has(url)) return;
        try {
          const resp = await fetch(url);
          if (!resp.ok) return;
          const arr = await resp.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arr);
          this.buffers.set(url, decoded);
        } catch {
          // Silently skip if offline/uncached or unsupported decoder
        }
      })
    )
      .then(() => undefined)
      .finally(() => {
        this.loadingPromise = null;
      });

    return this.loadingPromise;
  }

  private stopActive(): void {
    if (this.activeSource) {
      try {
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Already ended
      }
      this.activeSource = null;
    }
    if (this.activeFallbackAudio) {
      try {
        this.activeFallbackAudio.pause();
        this.activeFallbackAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.activeFallbackAudio = null;
    }
  }

  playClick(opts?: { forcePreview?: boolean }): void {
    if (!opts?.forcePreview) {
      if (!this.enabled || this.volume <= 0.001) return;
    } else if (this.volume <= 0.001) {
      return;
    }

    // Light debounce to prevent rapid double-firing from overlapping listeners
    const now = performance.now();
    if (!opts?.forcePreview && now - this.lastPlayTime < 38) return;
    this.lastPlayTime = now;

    const themeKey: SoundTheme = THEME_ASSETS[this.theme] ? this.theme : 'lavender';
    const urls = THEME_ASSETS[themeKey];
    if (!urls || urls.length === 0) return;

    const lastIdx = this.lastIndexByTheme.get(themeKey) ?? null;
    const nextIdx = selectNextSoundIndex(urls.length, lastIdx);
    this.lastIndexByTheme.set(themeKey, nextIdx);
    const chosenUrl = urls[nextIdx];

    const ctx = this.ensureContext();
    if (ctx && this.gainNode) {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
      }

      const buffer = this.buffers.get(chosenUrl);
      if (buffer) {
        this.stopActive();
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        this.gainNode.gain.value = this.volume;
        src.connect(this.gainNode);
        src.onended = () => {
          if (this.activeSource === src) {
            this.activeSource = null;
          }
          try {
            src.disconnect();
          } catch {
            // Ignore
          }
        };
        this.activeSource = src;
        try {
          src.start(0);
        } catch {
          this.activeSource = null;
        }
        return;
      }

      // Lazy preload for future instant zero-latency clicks, and play HTMLAudio fallback once
      void this.preload(themeKey);
    }

    try {
      this.stopActive();
      const audio = new Audio(chosenUrl);
      audio.volume = this.volume;
      this.activeFallbackAudio = audio;
      audio.onended = () => {
        if (this.activeFallbackAudio === audio) this.activeFallbackAudio = null;
      };
      void audio.play().catch(() => undefined);
    } catch {
      // Autoplay blocked or audio unavailable
    }
  }

  /**
   * Attaches a single lightweight document click listener to play subtle sounds
   * on eligible interactive button/switch elements without sprinkling calls everywhere.
   */
  attachGlobalClickListener(): () => void {
    if (typeof document === 'undefined') return () => undefined;

    const handler = (event: MouseEvent) => {
      if (!event.isTrusted) return;
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const el = target.closest(
        'button, [role="switch"], [role="tab"]'
      ) as HTMLElement | null;
      if (!el) return;
      if (
        (el as HTMLButtonElement).disabled ||
        el.getAttribute('aria-disabled') === 'true' ||
        el.dataset.sound === 'none'
      ) {
        return;
      }
      this.playClick();
    };

    document.addEventListener('pointerdown', handler, { passive: true, capture: false });
    return () => {
      document.removeEventListener('pointerdown', handler);
    };
  }

  dispose(): void {
    this.stopActive();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
      this.gainNode = null;
    }
    this.buffers.clear();
  }
}

export const soundManager = new SoundManager();
