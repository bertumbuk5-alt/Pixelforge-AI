import type { ModelDefinition } from './modelTypes';

/**
 * Centralized Model Registry.
 * Only models with published source URLs, open licensing, SHA-256 checksums,
 * and documented ONNX input/output tensor specifications are marked 'verified'.
 * Entries lacking verified checksums or browser sources stay 'unconfigured'
 * and display "Model source not configured" rather than inventing URLs.
 */
export const MODEL_REGISTRY: ModelDefinition[] = [
  {
    id: 'realesrgan-x4plus-tbs4y',
    displayName: 'Real-ESRGAN x4plus (Web ONNX)',
    version: '1.0.0',
    description:
      'Full RRDBNet 4× super-resolution graph converted to ONNX for onnxruntime-web compatibility with WebGPU and WASM execution providers.',
    category: 'general-photo',
    configStatus: 'verified',
    downloadUrl:
      'https://huggingface.co/Tbs4y/Real-ESRGAN/resolve/main/RealESRGAN_x4plus.onnx',
    sourcePageUrl: 'https://huggingface.co/Tbs4y/Real-ESRGAN',
    fileName: 'RealESRGAN_x4plus.onnx',
    fileSizeBytes: 66_900_000,
    fileSizeApprox: true,
    sha256: '5047d689f4f4105b0251251d925cd5908df80fa8d45cb2968901bec632857594',
    supportedProviders: ['webgpu', 'wasm'],
    nativeUpscaleFactor: 4,
    supportsTwoStage8x: true,
    inputSpec: {
      layout: 'NCHW',
      dtype: 'float32',
      shape: '[1, 3, H, W]',
      valueRange: '0.0 to 1.0 (RGB)',
    },
    outputSpec: {
      layout: 'NCHW',
      dtype: 'float32',
      shape: '[1, 3, 4×H, 4×W]',
      valueRange: '0.0 to 1.0 (clamped RGB)',
    },
    license: 'BSD-3-Clause',
    licenseUrl: 'https://opensource.org/licenses/BSD-3-Clause',
    notes:
      'Derived from xinntao/Real-ESRGAN. Heavy RRDBNet architecture; smaller tile sizes (128–192px) are recommended on CPU/WASM and mobile devices.',
    strengths: [
      'Strong texture reconstruction on low-resolution photographs',
      'Native 4× output with optional two-stage 8× pipeline',
      'Fixed verified SHA-256 checksum and open BSD-3-Clause license',
    ],
    weaknesses: [
      'Large ~67 MB download and heavy RRDBNet compute cost',
      'No adjustable runtime denoise or sharpen tensor inputs',
      'Can look slightly over-processed on already sharp native photos',
    ],
    idealUseCases: [
      'Older compressed web images',
      'Low-resolution snapshots and textures',
      'Prints needing substantial pixel enlargement',
    ],
    speedCharacteristics: 'Slow on CPU/WASM; moderate on WebGPU depending on tile size and GPU.',
    qualityCharacteristics: 'High-detail 4× RRDBNet reconstruction with fixed upstream weights.',
    hardwareRequirements: 'Works on WASM CPU (slower) or WebGPU GPU. 4 GB+ device memory recommended for large outputs.',
    compatibilityNotes: 'Verified Hugging Face ONNX export. Run Benchmark or Hardware Diagnostics on your device to verify local WebGPU operator support.',
    updateCheckNote: 'Manual source verification via Hugging Face repository page (no auto-update feed).',
    browserVerified: true,
  },
  {
    id: 'realesrgan-x2-sceneworks',
    displayName: 'Real-ESRGAN x2plus (Dynamic ONNX)',
    version: 'Opset 17',
    description:
      'Dynamic height/width 2× ONNX export derived from canonical RealESRGAN_x2plus weights for subtle enlargement without extreme pixel counts.',
    category: 'subtle-upscale',
    configStatus: 'verified',
    downloadUrl:
      'https://huggingface.co/SceneWorks/real-esrgan-onnx/resolve/main/real_esrgan_x2.onnx',
    sourcePageUrl: 'https://huggingface.co/SceneWorks/real-esrgan-onnx',
    fileName: 'real_esrgan_x2.onnx',
    fileSizeBytes: 67_100_000,
    fileSizeApprox: true,
    sha256: '7115ba92e8a1bfa63d68558ef006ef3d91273a068d321b1439f8bb1c9179002c',
    supportedProviders: ['webgpu', 'wasm'],
    nativeUpscaleFactor: 2,
    supportsTwoStage8x: false,
    inputSpec: {
      layout: 'NCHW',
      dtype: 'float32',
      shape: '[1, 3, H, W]',
      valueRange: '0.0 to 1.0 (RGB)',
    },
    outputSpec: {
      layout: 'NCHW',
      dtype: 'float32',
      shape: '[1, 3, 2×H, 2×W]',
      valueRange: '0.0 to 1.0 (clamped RGB)',
    },
    license: 'BSD-3-Clause',
    licenseUrl: 'https://opensource.org/licenses/BSD-3-Clause',
    notes:
      'Ideal when you want native 2× output directly. Operator compatibility is validated when loading on WebGPU; falls back to WASM if an operator is unsupported.',
    strengths: [
      'Lower final pixel count makes reassembly and export lighter',
      'Often preserves natural photographic grain better than 4× enlargement',
      'Dynamic H/W input dimensions support adaptive tiling',
    ],
    weaknesses: [
      'Same ~67 MB download size as the 4× model',
      'No 8× two-stage pipeline support',
      'No adjustable runtime denoise or sharpen tensor inputs',
    ],
    idealUseCases: [
      'Already-decent photos needing a clean 2× bump',
      'High-megapixel images where 4× would exceed memory limits',
      'Subtle web and portfolio image enlargement',
    ],
    speedCharacteristics: 'Similar per-tile compute to x4plus, with much smaller output assembly memory.',
    qualityCharacteristics: 'Restrained, faithful 2× enlargement using canonical RealESRGAN_x2plus weights.',
    hardwareRequirements: 'Works on WASM CPU or WebGPU GPU. Lower output RAM overhead than 4× models.',
    compatibilityNotes: 'Opset 17 dynamic export. WebGPU operators are checked on actual model load.',
    updateCheckNote: 'Manual source verification via Hugging Face repository page (no auto-update feed).',
    browserVerified: true,
  },
  {
    id: 'realesrgan-x4-sceneworks',
    displayName: 'Real-ESRGAN x4plus (Dynamic ONNX)',
    version: 'Opset 17',
    description:
      'Dynamic height/width 4× ONNX export derived from canonical RealESRGAN_x4plus weights with Opset 17 graph operators.',
    category: 'general-photo',
    configStatus: 'verified',
    downloadUrl:
      'https://huggingface.co/SceneWorks/real-esrgan-onnx/resolve/main/real_esrgan_x4.onnx',
    sourcePageUrl: 'https://huggingface.co/SceneWorks/real-esrgan-onnx',
    fileName: 'real_esrgan_x4.onnx',
    fileSizeBytes: 67_100_000,
    fileSizeApprox: true,
    sha256: '5c586662929cbc686c1a5c38d9c060dbdb4ea5863a1f7672b8c0761e6b89c033',
    supportedProviders: ['webgpu', 'wasm'],
    nativeUpscaleFactor: 4,
    supportsTwoStage8x: true,
    inputSpec: {
      layout: 'NCHW',
      dtype: 'float32',
      shape: '[1, 3, H, W]',
      valueRange: '0.0 to 1.0 (RGB)',
    },
    outputSpec: {
      layout: 'NCHW',
      dtype: 'float32',
      shape: '[1, 3, 4×H, 4×W]',
      valueRange: '0.0 to 1.0 (clamped RGB)',
    },
    license: 'BSD-3-Clause',
    licenseUrl: 'https://opensource.org/licenses/BSD-3-Clause',
    notes:
      'Alternative Opset 17 export. If WebGPU rejects any operator in your browser, the engine will offer a WASM fallback.',
    strengths: [
      'Opset 17 dynamic input dimensions',
      'Good alternative if Tbs4y export hits a browser-specific operator issue',
      'Supports optional two-stage 8× processing',
    ],
    weaknesses: [
      'Heavy RRDBNet model (~67 MB)',
      'Output memory grows 16× in pixel count at 4× scale',
      'No runtime adjustable strength parameters',
    ],
    idealUseCases: [
      'Comparing Opset 17 exports in Model Lab',
      '4× enlargement on compatible desktop WebGPU setups',
      'Fallback choice if Tbs4y export fails initialization',
    ],
    speedCharacteristics: 'Slow on CPU/WASM; depends heavily on local WebGPU driver compatibility.',
    qualityCharacteristics: 'Equivalent canonical RealESRGAN_x4plus weights in Opset 17 graph format.',
    hardwareRequirements: 'Works on WASM CPU or WebGPU GPU. Smaller tiles advised on constrained memory.',
    compatibilityNotes: 'Verified SHA-256 checksum. Actual WebGPU compatibility is tested at load time.',
    updateCheckNote: 'Manual source verification via Hugging Face repository page (no auto-update feed).',
    browserVerified: true,
  },
  {
    id: 'realesr-general-x4v3',
    displayName: 'Real-ESRGAN General x4v3 (Compact)',
    version: 'Unconfigured',
    description:
      'Lightweight SRVGGNetCompact architecture suited for faster mobile CPU/GPU upscaling. Awaiting verified browser-compatible ONNX export and SHA-256 checksum.',
    category: 'compact-fast',
    configStatus: 'unconfigured',
    downloadUrl: null,
    sourcePageUrl: null,
    fileName: null,
    fileSizeBytes: null,
    fileSizeApprox: false,
    sha256: null,
    supportedProviders: ['webgpu', 'wasm'],
    nativeUpscaleFactor: 4,
    supportsTwoStage8x: true,
    inputSpec: {
      layout: 'NCHW',
      dtype: 'float32',
      shape: '[1, 3, H, W]',
      valueRange: '0.0 to 1.0 (RGB)',
    },
    outputSpec: {
      layout: 'NCHW',
      dtype: 'float32',
      shape: '[1, 3, 4×H, 4×W]',
      valueRange: '0.0 to 1.0 (RGB)',
    },
    license: 'BSD-3-Clause (upstream weights)',
    licenseUrl: 'https://opensource.org/licenses/BSD-3-Clause',
    notes:
      'Model source not configured. You can import your own verified .onnx file for this architecture using the Local Model Importer below.',
    strengths: [
      'Compact architecture is designed for faster inference once a verified ONNX build is supplied',
    ],
    weaknesses: [
      'No verified browser-hosted ONNX file or SHA-256 checksum configured',
      'Cannot be downloaded until a trustworthy export URL is verified',
    ],
    idealUseCases: [
      'Importing a self-converted local ONNX file',
    ],
    speedCharacteristics: 'Unknown — no verified model file is configured yet.',
    qualityCharacteristics: 'Unknown — no verified model file is configured yet.',
    hardwareRequirements: 'Unknown until a verified ONNX export is loaded locally.',
    compatibilityNotes: 'Model source not configured. Disabled for automatic download to prevent untrusted model URLs.',
    updateCheckNote: 'No download source configured.',
    browserVerified: false,
  },
];
