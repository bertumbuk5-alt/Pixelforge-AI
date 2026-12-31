import type { AppLanguage, NavTab, SoundTheme } from '../types/app';

export interface Translations {
  nav: Record<NavTab, string>;
  sidebarPrivacy: string;
  expandSidebar: string;
  collapseSidebar: string;
  openMenu: string;
  closeMenu: string;
  header: {
    openImage: string;
    exportImage: string;
    installApp: string;
    installIOS: string;
    offlineMode: string;
  };
  workspace: {
    sourceImage: string;
    loadImage: string;
    replaceImage: string;
    removeImage: string;
    resetCrop: string;
    noImage: string;
    file: string;
    dimensions: string;
    area: string;
    size: string;
    localAnalysis: string;
    sharpnessNoise: string;
    applySuggestion: (scale: number) => string;
    heuristicNote: string;
    aiModel: string;
    manage: string;
    native: string;
    loadModel: string;
    loadingRuntime: string;
    modelLoaded: string;
    downloadOrImport: string;
    importLocalOnnx: string;
    upscaleTarget: string;
    dimensionCaveat: string;
    pipelineStrategy: string;
    tileSize: string;
    preserveAlpha: string;
    enhanceImage: string;
    cancelEnhancement: string;
    privacyNote: string;
    estimatedEta: string;
    noBenchmarkEta: string;
    basedOnBenchmarks: (count: number, provider: string) => string;
    outputResolution: string;
    targetSize: string;
    megapixels: string;
    aspectRatio: string;
    scaleFactor: string;
    processingMode: string;
    autoDesc: string;
    gpuDesc: string;
    cpuDesc: string;
    showTransparencyGrid: string;
    exportSettings: string;
    estFileSize: string;
    uncompressed: string;
    filenamePreview: string;
    downloadBtn: (fmt: string) => string;
    encoding: string;
    unlockExportHint: string;
    outputHint: string;
    preserved: string;
    estimated: string;
  };
  viewer: {
    sourcePreview: string;
    slider: string;
    sideBySide: string;
    original: string;
    enhanced: string;
    loupe: string;
    crop: string;
    histogram: string;
    focus: string;
    exitFocus: string;
    fit: string;
    remove: string;
    applyCrop: string;
    cancelCrop: string;
    cropHint: string;
    fullFrame: string;
    center50: string;
    square11: string;
    enhancingLocally: string;
    cancelProcessing: string;
    elapsed: string;
    calculatingEta: string;
    histTitle: string;
    histSource: string;
    histEnhanced: string;
    histMeanLuma: string;
    histShadowClip: string;
    histHighlightClip: string;
  };
  marketplace: {
    title: string;
    subtitle: string;
    localStorageTitle: string;
    availableModels: string;
    onlyVerifiedNote: string;
    allCategories: string;
    importTitle: string;
    importSubtitle: string;
    importCategory: string;
    importName: string;
    importScale: string;
    importSha: string;
    chooseOnnx: string;
    hashing: string;
    staysLocal: string;
    downloadModel: string;
    retryDownload: string;
    loadModel: string;
    reinstall: string;
    deleteBtn: string;
    emptyFilter: string;
    guideToggleShow: string;
    guideToggleHide: string;
  };
  queue: {
    title: string;
    subtitle: string;
    modelForNew: string;
    targetScale: string;
    addImages: string;
    startQueue: (count: number) => string;
    stopQueue: string;
    exportCompleted: (count: number) => string;
    clearFinished: string;
    emptyTitle: string;
    emptySubtitle: string;
    installFirst: string;
    openMarketplace: string;
    totalEtaLabel: string;
    noBenchmarkNote: string;
    notifyLabel: string;
    notifyDesc: string;
    notifyGranted: string;
    notifyDenied: string;
    notifyUnsupported: string;
    activeTabNote: string;
    status: {
      waiting: string;
      preparing: string;
      processing: string;
      completed: string;
      failed: string;
      cancelled: string;
    };
  };
  settings: {
    title: string;
    subtitle: string;
    resetDefaults: string;
    languageTitle: string;
    languageDesc: string;
    appearanceTitle: string;
    appearanceDesc: string;
    uiAnimations: string;
    uiAnimationsDesc: string;
    animationQuality: string;
    qualityPerformance: string;
    qualityPerformanceDesc: string;
    qualityBalanced: string;
    qualityBalancedDesc: string;
    qualityFull: string;
    qualityFullDesc: string;
    interfaceSounds: string;
    interfaceSoundsDesc: string;
    soundTheme: string;
    masterVolume: string;
    testClick: string;
    soundDescriptions: Record<SoundTheme, string>;
    memoryTitle: string;
    defaultTileSize: string;
    tileOverlap: string;
    maxInput: string;
    maxOutput: string;
    enableTwoStage8x: string;
    enableTwoStage8xDesc: string;
    autoUnload: string;
    autoUnloadDesc: string;
    retainResults: string;
    retainResultsDesc: string;
    queueNotify: string;
    queueNotifyDesc: string;
    exportTitle: string;
    format: string;
    lossyQuality: string;
    filenameTemplate: string;
    filenameTemplateDesc: string;
    preview: string;
    offlineTitle: string;
    offlineDesc: string;
    clearCache: string;
    deleteAllModels: (count: number) => string;
    privacyTitle: string;
    privacyBody: string;
  };
  statusBar: {
    idle: string;
    loadingModel: string;
    preparingImage: string;
    processing: string;
    blendingTiles: string;
    encodingOutput: string;
    completed: string;
    cancelled: string;
    error: string;
    model: string;
    noneLoaded: string;
    provider: string;
    notInitialized: string;
    localOnly: string;
    online: string;
    offline: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, Translations> = {
  en: {
    nav: {
      workspace: 'Workspace',
      marketplace: 'Model Marketplace',
      lab: 'Model Lab',
      queue: 'Processing Queue',
      history: 'History',
      benchmark: 'Benchmark',
      storage: 'Storage Manager',
      hardware: 'Hardware',
      settings: 'Settings',
    },
    sidebarPrivacy: 'Local-only processing. Images stay on this device.',
    expandSidebar: 'Expand sidebar',
    collapseSidebar: 'Collapse sidebar',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close navigation menu',
    header: {
      openImage: 'Open Image',
      exportImage: 'Export Image',
      installApp: 'Install App',
      installIOS: 'Install on iOS',
      offlineMode: 'Offline Mode',
    },
    workspace: {
      sourceImage: 'Source Image',
      loadImage: 'Load Image',
      replaceImage: 'Replace Image',
      removeImage: 'Remove image',
      resetCrop: 'Reset Crop',
      noImage: 'No image loaded yet. Supports JPG, JPEG, PNG, and WEBP.',
      file: 'File',
      dimensions: 'Dimensions',
      area: 'Area',
      size: 'Size',
      localAnalysis: 'Local analysis',
      sharpnessNoise: 'Sharpness / Noise',
      applySuggestion: (s) => `Apply ${s}× suggestion`,
      heuristicNote: 'Heuristic preview estimate only.',
      aiModel: 'AI Model',
      manage: 'Manage',
      native: 'Native',
      loadModel: 'Load Model',
      loadingRuntime: 'Loading into runtime…',
      modelLoaded: 'Model Loaded',
      downloadOrImport: 'Download or Import Model',
      importLocalOnnx: 'Import Local .onnx Model',
      upscaleTarget: 'Upscale Target',
      dimensionCaveat: 'Output pixel dimensions do not guarantee recovered original detail.',
      pipelineStrategy: 'Pipeline Strategy',
      tileSize: 'Tile Size',
      preserveAlpha: 'Preserve alpha transparency',
      enhanceImage: 'Enhance Image',
      cancelEnhancement: 'Cancel Enhancement',
      privacyNote: 'Your images never leave your device.',
      estimatedEta: 'Est. runtime',
      noBenchmarkEta: 'Run Benchmark for device ETA',
      basedOnBenchmarks: (c, p) => `From ${c} local ${p} benchmark${c === 1 ? '' : 's'}`,
      outputResolution: 'Output Resolution',
      targetSize: 'Target Size',
      megapixels: 'Megapixels',
      aspectRatio: 'Aspect Ratio',
      scaleFactor: 'Scale Factor',
      processingMode: 'Processing Mode',
      autoDesc: 'Selects WebGPU when verified, otherwise falls back explicitly to CPU (WASM).',
      gpuDesc: 'Requests WebGPU acceleration. Reports an error if unavailable.',
      cpuDesc: 'Forces CPU execution via WebAssembly (WASM).',
      showTransparencyGrid: 'Show transparency grid',
      exportSettings: 'Export Settings',
      estFileSize: 'Est. file size',
      uncompressed: 'Uncompressed',
      filenamePreview: 'Filename',
      downloadBtn: (fmt) => `Download ${fmt}`,
      encoding: 'Encoding…',
      unlockExportHint: 'Run local enhancement to unlock export.',
      outputHint: 'Estimated output dimensions appear once you load an image.',
      preserved: 'Preserved',
      estimated: 'estimated',
    },
    viewer: {
      sourcePreview: 'Source preview',
      slider: 'Slider',
      sideBySide: 'Side-by-Side',
      original: 'Original',
      enhanced: 'Enhanced',
      loupe: 'Loupe',
      crop: 'Crop',
      histogram: 'Histogram',
      focus: 'Focus',
      exitFocus: 'Exit Focus',
      fit: 'Fit',
      remove: 'Remove',
      applyCrop: 'Apply Crop',
      cancelCrop: 'Cancel',
      cropHint: 'Drag across the image to select a crop area before upscaling.',
      fullFrame: 'Full',
      center50: 'Center 50%',
      square11: '1:1',
      enhancingLocally: 'Enhancing locally',
      cancelProcessing: 'Cancel Processing',
      elapsed: 'Elapsed',
      calculatingEta: 'Calculating ETA',
      histTitle: 'Local RGB & Luminance Histogram',
      histSource: 'Source',
      histEnhanced: 'Enhanced',
      histMeanLuma: 'Avg Luma',
      histShadowClip: 'Shadow clip',
      histHighlightClip: 'Highlight clip',
    },
    marketplace: {
      title: 'Model Marketplace',
      subtitle:
        'Models download directly to your browser, pass SHA-256 verification, and persist in IndexedDB for offline inference. No images are ever uploaded.',
      localStorageTitle: 'Local Browser Storage (IndexedDB)',
      availableModels: 'Available Models',
      onlyVerifiedNote: 'Only verified or user-imported sources are executable.',
      allCategories: 'All',
      importTitle: 'Import Local ONNX Model',
      importSubtitle:
        'Already have a verified Real-ESRGAN, Anime, Denoise, DeJPEG, or Face Restoration .onnx file on your device? Import it directly into IndexedDB for offline use.',
      importCategory: 'Model category',
      importName: 'Display name (optional)',
      importScale: 'Native upscale factor',
      importSha: 'Expected SHA-256 (optional)',
      chooseOnnx: 'Choose .onnx File',
      hashing: 'Hashing & Importing…',
      staysLocal: 'Stays 100% local',
      downloadModel: 'Download Model',
      retryDownload: 'Retry Download',
      loadModel: 'Load Model',
      reinstall: 'Reinstall',
      deleteBtn: 'Delete',
      emptyFilter: 'No models in this category yet. Import a verified local .onnx model below using this category.',
      guideToggleShow: 'Model guide & details',
      guideToggleHide: 'Hide guide & details',
    },
    queue: {
      title: 'Processing Queue',
      subtitle:
        'Queue multiple images for sequential local enhancement inside your browser. Jobs run one at a time to protect device memory.',
      modelForNew: 'Model for new jobs',
      targetScale: 'Target scale',
      addImages: 'Add Images',
      startQueue: (c) => `Start Queue (${c})`,
      stopQueue: 'Stop Queue',
      exportCompleted: (c) => `Export Completed (${c})`,
      clearFinished: 'Clear Finished',
      emptyTitle: 'Queue is empty',
      emptySubtitle:
        'Add one or more PNG, JPG, or WEBP images above. Each file stays strictly on your device and runs sequentially.',
      installFirst: 'Install a verified or local model before starting queue processing.',
      openMarketplace: 'Open Marketplace',
      totalEtaLabel: 'Estimated queue time',
      noBenchmarkNote: 'Run a local Benchmark first to unlock device-specific ETA estimates.',
      notifyLabel: 'Notify when queue finishes',
      notifyDesc: 'Optional browser notification so you can switch tabs during long queues.',
      notifyGranted: 'Enabled',
      notifyDenied: 'Blocked by browser',
      notifyUnsupported: 'Not supported',
      activeTabNote:
        'Note: Because browser tabs can suspend background work when minimized, keep this tab active while running large queues.',
      status: {
        waiting: 'Waiting',
        preparing: 'Preparing',
        processing: 'Processing',
        completed: 'Completed',
        failed: 'Failed',
        cancelled: 'Cancelled',
      },
    },
    settings: {
      title: 'Settings',
      subtitle:
        'Configure language, appearance, interface sounds, memory-safe tiling, export templates, and local browser storage.',
      resetDefaults: 'Reset Defaults',
      languageTitle: 'Language / Bahasa',
      languageDesc: 'Choose the interface display language. Stored locally on this device.',
      appearanceTitle: 'Appearance & Interaction',
      appearanceDesc:
        'Visual motion and interface sounds are stored locally and never affect AI inference, WebGPU, WebAssembly, or image exports.',
      uiAnimations: 'UI Animations',
      uiAnimationsDesc:
        'Enable smooth transitions for tabs, panels, toggles, modals, and button feedback.',
      animationQuality: 'Animation Quality',
      qualityPerformance: 'Performance',
      qualityPerformanceDesc: 'Minimizes nonessential motion and decorative sheen.',
      qualityBalanced: 'Balanced',
      qualityBalancedDesc: 'Smooth, lightweight transitions for daily work.',
      qualityFull: 'Full',
      qualityFullDesc: 'Enables all supported UI transitions and surface lifts.',
      interfaceSounds: 'Interface Sounds',
      interfaceSoundsDesc:
        'Play subtle tactile feedback on eligible button interactions. Works independently of animation settings.',
      soundTheme: 'Sound Theme',
      masterVolume: 'Master Volume',
      testClick: 'Test Click',
      soundDescriptions: {
        lavender: 'Four original warm, soft clicky transients rotated randomly.',
        default: 'Soft, warm, and non-clicky muted tap with zero sharp snap.',
        silent: 'Soft linear red-switch feel — smooth, hushed low-mid thock.',
        tulip: 'Delicate, fragrant, airy soft click with gentle petal-like resonance.',
      },
      memoryTitle: 'Memory & Tiled Inference',
      defaultTileSize: 'Default Tile Size',
      tileOverlap: 'Tile Overlap Border',
      maxInput: 'Safe Input Warning Limit',
      maxOutput: 'Safe Output Ceiling',
      enableTwoStage8x: 'Enable two-stage 8× pipeline',
      enableTwoStage8xDesc:
        'Runs two sequential 4× passes and downsamples cleanly to 8×. High memory requirement; does not guarantee recovered original detail.',
      autoUnload: 'Auto-unload model after each enhancement',
      autoUnloadDesc:
        'Releases WebGPU/WASM session memory immediately after finishing a job (recommended on low-RAM devices).',
      retainResults: 'Retain enhanced outputs in History',
      retainResultsDesc:
        'Saves a local copy of completed PNG outputs inside IndexedDB so they can be re-downloaded later from History. Uses extra browser storage.',
      queueNotify: 'Queue completion notifications',
      queueNotifyDesc:
        'Request browser permission to show a local notification when the Processing Queue finishes.',
      exportTitle: 'Export Defaults & Filename Template',
      format: 'Format',
      lossyQuality: 'Default Lossy Quality',
      filenameTemplate: 'Export Filename Template',
      filenameTemplateDesc:
        'Click tokens below to customize exported filenames across Workspace and Queue.',
      preview: 'Preview',
      offlineTitle: 'Offline App & Storage Management',
      offlineDesc:
        'Install PIXELFORGE AI as a standalone app. Once application assets and at least one ONNX model are cached locally, photo enhancement works fully offline.',
      clearCache: 'Clear Runtime Cache',
      deleteAllModels: (c) => `Delete All Models (${c})`,
      privacyTitle: 'Your images never leave your device.',
      privacyBody:
        'All image decoding, tensor preprocessing, ONNX model inference, tile blending, and PNG/JPEG/WEBP encoding execute strictly inside your browser memory using your own CPU or GPU.',
    },
    statusBar: {
      idle: 'Idle',
      loadingModel: 'Loading model',
      preparingImage: 'Preparing image',
      processing: 'Processing',
      blendingTiles: 'Blending tiles',
      encodingOutput: 'Encoding output',
      completed: 'Completed',
      cancelled: 'Cancelled',
      error: 'Error',
      model: 'Model',
      noneLoaded: 'None loaded',
      provider: 'Provider',
      notInitialized: 'Not initialized',
      localOnly: 'Local only',
      online: 'Online',
      offline: 'Offline',
    },
  },
  id: {
    nav: {
      workspace: 'Ruang Kerja',
      marketplace: 'Marketplace Model',
      lab: 'Lab Model',
      queue: 'Antrean Proses',
      history: 'Riwayat',
      benchmark: 'Benchmark',
      storage: 'Penyimpanan',
      hardware: 'Perangkat Keras',
      settings: 'Pengaturan',
    },
    sidebarPrivacy: 'Pemrosesan lokal sepenuhnya. Gambar tetap di perangkat ini.',
    expandSidebar: 'Perluas sidebar',
    collapseSidebar: 'Ciutkan sidebar',
    openMenu: 'Buka menu navigasi',
    closeMenu: 'Tutup menu navigasi',
    header: {
      openImage: 'Buka Gambar',
      exportImage: 'Ekspor Gambar',
      installApp: 'Pasang Aplikasi',
      installIOS: 'Pasang di iOS',
      offlineMode: 'Mode Offline',
    },
    workspace: {
      sourceImage: 'Gambar Sumber',
      loadImage: 'Pilih Gambar',
      replaceImage: 'Ganti Gambar',
      removeImage: 'Hapus gambar',
      resetCrop: 'Reset Crop',
      noImage: 'Belum ada gambar. Mendukung JPG, JPEG, PNG, dan WEBP.',
      file: 'File',
      dimensions: 'Dimensi',
      area: 'Area',
      size: 'Ukuran',
      localAnalysis: 'Analisis lokal',
      sharpnessNoise: 'Ketajaman / Noise',
      applySuggestion: (s) => `Terapkan saran ${s}×`,
      heuristicNote: 'Estimasi pratinjau heuristik saja.',
      aiModel: 'Model AI',
      manage: 'Kelola',
      native: 'Asli',
      loadModel: 'Muat Model',
      loadingRuntime: 'Memuat ke runtime…',
      modelLoaded: 'Model Aktif',
      downloadOrImport: 'Unduh atau Impor Model',
      importLocalOnnx: 'Impor Model .onnx Lokal',
      upscaleTarget: 'Target Upscale',
      dimensionCaveat: 'Dimensi piksel besar tidak menjamin detail asli pulih sepenuhnya.',
      pipelineStrategy: 'Strategi Pipeline',
      tileSize: 'Ukuran Tile',
      preserveAlpha: 'Pertahankan transparansi alpha',
      enhanceImage: 'Tingkatkan Gambar',
      cancelEnhancement: 'Batalkan Proses',
      privacyNote: 'Gambar Anda tidak pernah meninggalkan perangkat.',
      estimatedEta: 'Est. durasi',
      noBenchmarkEta: 'Jalankan Benchmark untuk ETA perangkat',
      basedOnBenchmarks: (c, p) => `Dari ${c} benchmark lokal ${p}`,
      outputResolution: 'Resolusi Output',
      targetSize: 'Ukuran Target',
      megapixels: 'Megapiksel',
      aspectRatio: 'Rasio Aspek',
      scaleFactor: 'Faktor Skala',
      processingMode: 'Mode Proses',
      autoDesc: 'Memilih WebGPU jika terverifikasi, atau beralih eksplisit ke CPU (WASM).',
      gpuDesc: 'Meminta akselerasi WebGPU. Melaporkan error jika tidak tersedia.',
      cpuDesc: 'Memaksa eksekusi CPU lewat WebAssembly (WASM).',
      showTransparencyGrid: 'Tampilkan grid transparansi',
      exportSettings: 'Pengaturan Ekspor',
      estFileSize: 'Est. ukuran file',
      uncompressed: 'Tanpa kompresi',
      filenamePreview: 'Nama file',
      downloadBtn: (fmt) => `Unduh ${fmt}`,
      encoding: 'Mengompres…',
      unlockExportHint: 'Jalankan peningkatan lokal untuk membuka ekspor.',
      outputHint: 'Estimasi dimensi output muncul setelah gambar dimuat.',
      preserved: 'Terjaga',
      estimated: 'estimasi',
    },
    viewer: {
      sourcePreview: 'Pratinjau sumber',
      slider: 'Slider',
      sideBySide: 'Berdampingan',
      original: 'Asli',
      enhanced: 'Hasil',
      loupe: 'Loupe',
      crop: 'Crop',
      histogram: 'Histogram',
      focus: 'Fokus',
      exitFocus: 'Keluar Fokus',
      fit: 'Pas',
      remove: 'Hapus',
      applyCrop: 'Terapkan Crop',
      cancelCrop: 'Batal',
      cropHint: 'Seret pada gambar untuk memilih area crop sebelum upscale.',
      fullFrame: 'Penuh',
      center50: 'Tengah 50%',
      square11: '1:1',
      enhancingLocally: 'Memproses secara lokal',
      cancelProcessing: 'Batalkan Proses',
      elapsed: 'Berjalan',
      calculatingEta: 'Menghitung ETA',
      histTitle: 'Histogram RGB & Luminance Lokal',
      histSource: 'Sumber',
      histEnhanced: 'Hasil',
      histMeanLuma: 'Rata-rata Luma',
      histShadowClip: 'Kliping gelap',
      histHighlightClip: 'Kliping terang',
    },
    marketplace: {
      title: 'Marketplace Model',
      subtitle:
        'Model diunduh langsung ke browser Anda, diverifikasi SHA-256, dan disimpan di IndexedDB untuk dipakai offline. Tidak ada gambar yang diunggah.',
      localStorageTitle: 'Penyimpanan Browser Lokal (IndexedDB)',
      availableModels: 'Model Tersedia',
      onlyVerifiedNote: 'Hanya sumber terverifikasi atau impor lokal yang bisa dijalankan.',
      allCategories: 'Semua',
      importTitle: 'Impor Model ONNX Lokal',
      importSubtitle:
        'Sudah punya file .onnx terverifikasi untuk Real-ESRGAN, Anime, Denoise, DeJPEG, atau Face Restoration? Impor langsung ke IndexedDB untuk penggunaan offline.',
      importCategory: 'Kategori model',
      importName: 'Nama tampilan (opsional)',
      importScale: 'Skala upscale asli',
      importSha: 'SHA-256 yang diharapkan (opsional)',
      chooseOnnx: 'Pilih File .onnx',
      hashing: 'Menghitung Hash & Mengimpor…',
      staysLocal: '100% tetap lokal',
      downloadModel: 'Unduh Model',
      retryDownload: 'Coba Unduh Lagi',
      loadModel: 'Muat Model',
      reinstall: 'Pasang Ulang',
      deleteBtn: 'Hapus',
      emptyFilter:
        'Belum ada model di kategori ini. Impor file .onnx lokal terverifikasi di bawah dengan kategori ini.',
      guideToggleShow: 'Panduan & detail model',
      guideToggleHide: 'Sembunyikan panduan',
    },
    queue: {
      title: 'Antrean Proses',
      subtitle:
        'Antrekan beberapa gambar untuk peningkatan lokal berurutan di browser. Pekerjaan dijalankan satu per satu untuk menjaga memori perangkat.',
      modelForNew: 'Model untuk tugas baru',
      targetScale: 'Skala target',
      addImages: 'Tambah Gambar',
      startQueue: (c) => `Mulai Antrean (${c})`,
      stopQueue: 'Hentikan',
      exportCompleted: (c) => `Ekspor Selesai (${c})`,
      clearFinished: 'Bersihkan Selesai',
      emptyTitle: 'Antrean masih kosong',
      emptySubtitle:
        'Tambahkan satu atau beberapa gambar PNG, JPG, atau WEBP di atas. Semua file tetap di perangkat Anda.',
      installFirst: 'Pasang model terverifikasi atau lokal sebelum memulai antrean.',
      openMarketplace: 'Buka Marketplace',
      totalEtaLabel: 'Estimasi waktu antrean',
      noBenchmarkNote: 'Jalankan Benchmark lokal dulu agar ETA perangkat tampil.',
      notifyLabel: 'Notifikasi saat antrean selesai',
      notifyDesc: 'Notifikasi browser opsional agar Anda bisa berpindah tab saat antrean panjang.',
      notifyGranted: 'Aktif',
      notifyDenied: 'Diblokir browser',
      notifyUnsupported: 'Tidak didukung',
      activeTabNote:
        'Catatan: Browser dapat menunda proses di latar belakang saat tab diminimalkan. Biarkan tab ini aktif saat antrean besar berjalan.',
      status: {
        waiting: 'Menunggu',
        preparing: 'Menyiapkan',
        processing: 'Memproses',
        completed: 'Selesai',
        failed: 'Gagal',
        cancelled: 'Dibatalkan',
      },
    },
    settings: {
      title: 'Pengaturan',
      subtitle:
        'Atur bahasa, tampilan, suara tombol, tiling hemat memori, pola nama ekspor, dan penyimpanan browser lokal.',
      resetDefaults: 'Kembalikan Default',
      languageTitle: 'Bahasa / Language',
      languageDesc: 'Pilih bahasa tampilan aplikasi. Disimpan secara lokal di perangkat ini.',
      appearanceTitle: 'Tampilan & Interaksi',
      appearanceDesc:
        'Animasi dan suara antarmuka disimpan lokal dan tidak memengaruhi inferensi AI, WebGPU, WebAssembly, atau hasil ekspor.',
      uiAnimations: 'Animasi Antarmuka',
      uiAnimationsDesc:
        'Aktifkan transisi halus pada tab, panel, tombol, modal, dan umpan balik interaksi.',
      animationQuality: 'Kualitas Animasi',
      qualityPerformance: 'Performa',
      qualityPerformanceDesc: 'Meminimalkan animasi tambahan untuk fokus kecepatan.',
      qualityBalanced: 'Seimbang',
      qualityBalancedDesc: 'Transisi halus dan ringan untuk pemakaian harian.',
      qualityFull: 'Penuh',
      qualityFullDesc: 'Mengaktifkan semua animasi antarmuka yang didukung.',
      interfaceSounds: 'Suara Antarmuka',
      interfaceSoundsDesc:
        'Putar suara tombol lembut saat menekan kontrol. Bekerja terpisah dari pengaturan animasi.',
      soundTheme: 'Tema Suara',
      masterVolume: 'Volume Utama',
      testClick: 'Tes Klik',
      soundDescriptions: {
        lavender: 'Empat suara soft clicky hangat orisinal yang diputar bergantian.',
        default: 'Lembut, hangat, dan tidak clicky — ketukan halus tanpa bunyi tajam.',
        silent: 'Lembut seperti red switch — linear, mulus, dan sangat senyap.',
        tulip: 'Klik indah, terasa wangi, dan lembut dengan resonansi halus.',
      },
      memoryTitle: 'Memori & Inferensi Tile',
      defaultTileSize: 'Ukuran Tile Default',
      tileOverlap: 'Batas Overlap Tile',
      maxInput: 'Batas Peringatan Input',
      maxOutput: 'Batas Maksimum Output',
      enableTwoStage8x: 'Aktifkan pipeline 8× dua tahap',
      enableTwoStage8xDesc:
        'Menjalankan dua pass 4× berurutan lalu di-downsample ke 8×. Membutuhkan memori besar; tidak menjamin detail asli pulih.',
      autoUnload: 'Lepas model otomatis setelah selesai',
      autoUnloadDesc:
        'Membebaskan memori sesi WebGPU/WASM segera setelah selesai (disarankan untuk RAM kecil).',
      retainResults: 'Simpan salinan hasil di Riwayat',
      retainResultsDesc:
        'Menyimpan salinan PNG hasil di IndexedDB agar bisa diunduh ulang dari Riwayat. Memakai ruang penyimpanan ekstra.',
      queueNotify: 'Notifikasi selesai antrean',
      queueNotifyDesc:
        'Minta izin browser untuk menampilkan notifikasi lokal saat Antrean Proses selesai.',
      exportTitle: 'Default Ekspor & Pola Nama File',
      format: 'Format',
      lossyQuality: 'Kualitas Lossy Default',
      filenameTemplate: 'Pola Nama File Ekspor',
      filenameTemplateDesc:
        'Klik token di bawah untuk mengatur format nama file ekspor di Ruang Kerja dan Antrean.',
      preview: 'Pratinjau',
      offlineTitle: 'Aplikasi Offline & Penyimpanan',
      offlineDesc:
        'Pasang PIXELFORGE AI sebagai aplikasi mandiri. Setelah aset aplikasi dan minimal satu model ONNX tersimpan, aplikasi berjalan penuh secara offline.',
      clearCache: 'Hapus Cache Runtime',
      deleteAllModels: (c) => `Hapus Semua Model (${c})`,
      privacyTitle: 'Gambar Anda tidak pernah meninggalkan perangkat.',
      privacyBody:
        'Semua proses decoding, preprocessing tensor, inferensi ONNX, penggabungan tile, dan encoding PNG/JPEG/WEBP berjalan sepenuhnya di memori browser menggunakan CPU atau GPU Anda sendiri.',
    },
    statusBar: {
      idle: 'Siaga',
      loadingModel: 'Memuat model',
      preparingImage: 'Menyiapkan gambar',
      processing: 'Memproses',
      blendingTiles: 'Menggabungkan tile',
      encodingOutput: 'Mengompres output',
      completed: 'Selesai',
      cancelled: 'Dibatalkan',
      error: 'Error',
      model: 'Model',
      noneLoaded: 'Belum ada',
      provider: 'Provider',
      notInitialized: 'Belum siap',
      localOnly: 'Lokal saja',
      online: 'Online',
      offline: 'Offline',
    },
  },
};
