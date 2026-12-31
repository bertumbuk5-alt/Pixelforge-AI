import type { HardwareInfo } from '../types/app';
import { getRecommendedTileSize } from '../utils/tileMath';

interface GPUAdapterLike {
  info?: {
    vendor?: string;
    architecture?: string;
    device?: string;
    description?: string;
  };
  limits?: {
    maxTextureDimension2D?: number;
    maxBufferSize?: number;
    maxStorageBufferBindingSize?: number;
    maxComputeWorkgroupStorageSize?: number;
  };
  requestAdapterInfo?: () => Promise<{
    vendor?: string;
    architecture?: string;
    device?: string;
    description?: string;
  }>;
}

interface NavigatorGPU {
  gpu?: {
    requestAdapter: (opts?: { powerPreference?: 'high-performance' | 'low-power' }) => Promise<GPUAdapterLike | null>;
  };
  deviceMemory?: number;
}

function detectBrowserName(ua: string): string {
  if (/Edg\//i.test(ua)) {
    const m = ua.match(/Edg\/([\d.]+)/);
    return `Microsoft Edge ${m?.[1] ?? ''}`.trim();
  }
  if (/OPR\//i.test(ua)) {
    const m = ua.match(/OPR\/([\d.]+)/);
    return `Opera ${m?.[1] ?? ''}`.trim();
  }
  if (/Firefox\//i.test(ua)) {
    const m = ua.match(/Firefox\/([\d.]+)/);
    return `Mozilla Firefox ${m?.[1] ?? ''}`.trim();
  }
  if (/Chrome\//i.test(ua) && !/Chromium\//i.test(ua)) {
    const m = ua.match(/Chrome\/([\d.]+)/);
    return `Google Chrome ${m?.[1] ?? ''}`.trim();
  }
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) {
    const m = ua.match(/Version\/([\d.]+)/);
    return `Safari ${m?.[1] ?? ''}`.trim();
  }
  return 'Chromium / Unknown Browser';
}

function detectWasmSimd(): boolean {
  try {
    // Standard minimal Wasm SIMD feature test module
    const simdModule = new Uint8Array([
      0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
    ]);
    return WebAssembly.validate(simdModule);
  } catch {
    return false;
  }
}

export class HardwareDetector {
  async detect(): Promise<HardwareInfo> {
    const nav = navigator as unknown as NavigatorGPU;
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    const platform = typeof navigator !== 'undefined' ? navigator.platform || 'Unknown' : 'Unknown';
    const browserName = detectBrowserName(ua);

    const wasmAvailable = typeof WebAssembly === 'object' && typeof WebAssembly.instantiate === 'function';
    const wasmSimdSupported = wasmAvailable ? detectWasmSimd() : false;
    const crossOriginIsolated = typeof globalThis.crossOriginIsolated === 'boolean' ? globalThis.crossOriginIsolated : false;
    const wasmThreadsSupported =
      wasmAvailable && typeof SharedArrayBuffer !== 'undefined' && crossOriginIsolated;

    const hardwareConcurrency =
      typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
        ? navigator.hardwareConcurrency
        : null;
    const deviceMemoryGB =
      typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null;

    let webGpuAvailable = false;
    let webGpuAdapterName: string | null = null;
    let webGpuVendor: string | null = null;
    let webGpuArchitecture: string | null = null;
    let webGpuDescription: string | null = null;
    let webGpuLimits: HardwareInfo['webGpuLimits'] = null;

    if (nav.gpu && typeof nav.gpu.requestAdapter === 'function') {
      try {
        const adapter = await nav.gpu.requestAdapter({ powerPreference: 'high-performance' });
        if (adapter) {
          webGpuAvailable = true;
          let info = adapter.info;
          if (!info && typeof adapter.requestAdapterInfo === 'function') {
            try {
              info = await adapter.requestAdapterInfo();
            } catch {
              info = undefined;
            }
          }
          if (info) {
            webGpuVendor = info.vendor || null;
            webGpuArchitecture = info.architecture || null;
            webGpuDescription = info.description || null;
            webGpuAdapterName =
              info.device || info.description || [info.vendor, info.architecture].filter(Boolean).join(' ') || 'WebGPU Adapter';
          } else {
            webGpuAdapterName = 'WebGPU Adapter (info restricted by browser)';
          }
          if (adapter.limits) {
            webGpuLimits = {
              maxTextureDimension2D: adapter.limits.maxTextureDimension2D,
              maxBufferSize: adapter.limits.maxBufferSize,
              maxStorageBufferBindingSize: adapter.limits.maxStorageBufferBindingSize,
              maxComputeWorkgroupStorageSize: adapter.limits.maxComputeWorkgroupStorageSize,
            };
          }
        }
      } catch {
        webGpuAvailable = false;
      }
    }

    const recommendedTileSize = getRecommendedTileSize({
      isMobile,
      hasWebGpu: webGpuAvailable,
      deviceMemoryGB,
      provider: webGpuAvailable ? 'webgpu' : 'wasm',
    });

    const maxSafeInputMegapixels = isMobile ? 8 : 16;
    const maxSafeOutputDimension = isMobile ? 6144 : 12288;

    return {
      webGpuAvailable,
      webGpuAdapterName,
      webGpuVendor,
      webGpuArchitecture,
      webGpuDescription,
      webGpuLimits,
      wasmAvailable,
      wasmSimdSupported,
      wasmThreadsSupported,
      crossOriginIsolated,
      hardwareConcurrency,
      deviceMemoryGB,
      userAgent: ua,
      browserName,
      platform,
      isMobile,
      recommendedTileSize,
      maxSafeInputMegapixels,
      maxSafeOutputDimension,
      detectedAt: Date.now(),
    };
  }
}

export const hardwareDetector = new HardwareDetector();
