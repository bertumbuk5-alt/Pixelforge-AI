import type { BenchmarkRecord, DeviceProfile, HardwareInfo } from '../types/app';

/**
 * Computes an evidence-based Smart Device Profile strictly from actual
 * browser-reported hardware signals and real local BenchmarkRecord entries.
 * Never fabricates GPU VRAM or speed estimates. Returns 'unknown' when
 * signals are insufficient.
 */
export function computeDeviceProfile(
  hardware: HardwareInfo | null,
  benchmarks: BenchmarkRecord[]
): DeviceProfile {
  if (!hardware) {
    return {
      tier: 'unknown',
      label: 'Unknown / Not Enough Data',
      confidence: 'limited',
      summary: 'Hardware detection has not completed yet.',
      reasons: ['No hardware capabilities reported yet.'],
      recommendedExecutionMode: 'auto',
      recommendedTileSize: 128,
      recommendedMaxMegapixels: 8,
      benchmarkCount: benchmarks.length,
      fastestProviderObserved: null,
      avgMsPerMegapixelOut: null,
    };
  }

  const reasons: string[] = [];
  let knownSignals = 0;
  let score = 0;

  if (hardware.webGpuAvailable) {
    knownSignals += 2;
    score += 3;
    reasons.push(
      `WebGPU adapter detected${hardware.webGpuAdapterName ? ` (${hardware.webGpuAdapterName})` : ''}.`
    );
  } else {
    knownSignals += 1;
    reasons.push('WebGPU is unavailable in this browser context; inference falls back to WASM CPU.');
  }

  if (hardware.deviceMemoryGB !== null) {
    knownSignals += 1;
    if (hardware.deviceMemoryGB >= 8) {
      score += 2;
      reasons.push(`Browser reports ≥ ${hardware.deviceMemoryGB} GB device memory (coarse bucket).`);
    } else if (hardware.deviceMemoryGB >= 4) {
      score += 1;
      reasons.push(`Browser reports ~${hardware.deviceMemoryGB} GB device memory (coarse bucket).`);
    } else {
      reasons.push(`Browser reports low memory (~${hardware.deviceMemoryGB} GB); conservative tiles advised.`);
    }
  } else {
    reasons.push('Browser does not expose navigator.deviceMemory (common in Safari/Firefox).');
  }

  if (hardware.hardwareConcurrency !== null) {
    knownSignals += 1;
    if (hardware.hardwareConcurrency >= 8) {
      score += 2;
      reasons.push(`${hardware.hardwareConcurrency} logical CPU threads reported.`);
    } else if (hardware.hardwareConcurrency >= 4) {
      score += 1;
      reasons.push(`${hardware.hardwareConcurrency} logical CPU threads reported.`);
    } else {
      reasons.push(`${hardware.hardwareConcurrency} logical CPU threads reported (limited CPU parallelism).`);
    }
  }

  if (hardware.wasmSimdSupported) {
    reasons.push('WASM SIMD acceleration supported for CPU fallback.');
  }

  if (hardware.isMobile) {
    score -= 1;
    reasons.push('Mobile platform detected; smaller tiles protect tab memory limits.');
  }

  // Fold in actual benchmark evidence if available
  let fastestProviderObserved: DeviceProfile['fastestProviderObserved'] = null;
  let avgMsPerMegapixelOut: number | null = null;

  if (benchmarks.length > 0) {
    knownSignals += 2;
    const valid = benchmarks.filter((b) => b.inferenceMs > 0 && b.outputWidth * b.outputHeight > 0);
    if (valid.length > 0) {
      const rates = valid.map((b) => {
        const outMp = (b.outputWidth * b.outputHeight) / 1_000_000;
        return {
          provider: b.executionProviderUsed,
          msPerMp: b.inferenceMs / Math.max(0.01, outMp),
        };
      });
      rates.sort((a, b) => a.msPerMp - b.msPerMp);
      fastestProviderObserved = rates[0].provider;
      const avg = rates.reduce((s, r) => s + r.msPerMp, 0) / rates.length;
      avgMsPerMegapixelOut = Math.round(avg);

      reasons.push(
        `Based on ${valid.length} local benchmark run${valid.length === 1 ? '' : 's'} (fastest observed provider: ${fastestProviderObserved.toUpperCase()}).`
      );

      if (rates[0].msPerMp < 2000) score += 2;
      else if (rates[0].msPerMp < 8000) score += 1;
      else score -= 1;
    }
  } else {
    reasons.push('No local benchmark runs recorded yet — tier is based on capability signals only.');
  }

  // If neither deviceMemory nor benchmarks exist, avoid overclaiming a tier
  if (knownSignals < 2 || (hardware.deviceMemoryGB === null && benchmarks.length === 0 && !hardware.webGpuAvailable)) {
    return {
      tier: 'unknown',
      label: 'Unknown / Not Enough Data',
      confidence: 'limited',
      summary:
        'Not enough device signals or benchmark runs to classify performance reliably. Run a local Benchmark with an installed model for measured evidence.',
      reasons,
      recommendedExecutionMode: hardware.webGpuAvailable ? 'auto' : 'cpu',
      recommendedTileSize: hardware.isMobile ? 128 : 160,
      recommendedMaxMegapixels: hardware.isMobile ? 6 : 12,
      benchmarkCount: benchmarks.length,
      fastestProviderObserved,
      avgMsPerMegapixelOut,
    };
  }

  const confidence: DeviceProfile['confidence'] =
    benchmarks.length >= 2 ? 'high' : benchmarks.length === 1 || hardware.deviceMemoryGB !== null ? 'moderate' : 'limited';

  if (score >= 6 && hardware.webGpuAvailable && !hardware.isMobile) {
    return {
      tier: 'high-performance',
      label: 'High-Performance',
      confidence,
      summary: 'Capable desktop WebGPU configuration suitable for larger tiles and 4× enhancement.',
      reasons,
      recommendedExecutionMode: 'auto',
      recommendedTileSize: 256,
      recommendedMaxMegapixels: 16,
      benchmarkCount: benchmarks.length,
      fastestProviderObserved,
      avgMsPerMegapixelOut,
    };
  }

  if (score >= 3) {
    return {
      tier: 'mid-range',
      label: 'Mid-Range',
      confidence,
      summary: 'Balanced capability; adaptive 192px tiles on WebGPU or 128px tiles on CPU/WASM are recommended.',
      reasons,
      recommendedExecutionMode: hardware.webGpuAvailable ? 'auto' : 'cpu',
      recommendedTileSize: hardware.webGpuAvailable && !hardware.isMobile ? 192 : 128,
      recommendedMaxMegapixels: hardware.isMobile ? 8 : 12,
      benchmarkCount: benchmarks.length,
      fastestProviderObserved,
      avgMsPerMegapixelOut,
    };
  }

  return {
    tier: 'low-end',
    label: 'Low-End',
    confidence,
    summary: 'Conservative memory and compute profile; use small tiles (96–128px) and prefer 2× enhancement for stability.',
    reasons,
    recommendedExecutionMode: hardware.webGpuAvailable ? 'auto' : 'cpu',
    recommendedTileSize: 128,
    recommendedMaxMegapixels: 6,
    benchmarkCount: benchmarks.length,
    fastestProviderObserved,
    avgMsPerMegapixelOut,
  };
}
