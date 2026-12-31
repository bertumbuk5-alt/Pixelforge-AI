import { useRef, useState } from 'react';
import { ShieldCheck, Upload } from 'lucide-react';
import { isSupportedImageFile } from '../../utils/imageValidation';

interface ImageUploaderProps {
  onFileSelected: (file: File) => void;
  onInvalidFile: (message: string) => void;
  compact?: boolean;
  label?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export function ImageUploader({
  onFileSelected,
  onInvalidFile,
  compact = false,
  label,
  inputRef,
}: ImageUploaderProps) {
  const localRef = useRef<HTMLInputElement | null>(null);
  const ref = inputRef ?? localRef;
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!isSupportedImageFile(file)) {
      onInvalidFile(`Unsupported format ("${file.name}"). Please choose a JPG, JPEG, PNG, or WEBP image.`);
      return;
    }
    onFileSelected(file);
  };

  const triggerPicker = () => {
    if (ref.current) {
      ref.current.value = '';
      ref.current.click();
    }
  };

  if (compact) {
    return (
      <div>
        <input
          ref={ref}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => handleFiles(e.target.files)}
          aria-label="Choose image file"
        />
        <button
          type="button"
          onClick={triggerPicker}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`flex w-full items-center justify-center gap-2 rounded-md border border-dashed px-3 py-2.5 text-xs font-medium transition-colors ${
            dragging
              ? 'border-[#4F6EF7] bg-[#4F6EF7]/12 text-white'
              : 'border-[#303543] bg-[#181B22] text-[#D7DBE5] hover:border-[#4F6EF7]/60 hover:bg-[#1E222B]'
          }`}
        >
          <Upload className="h-3.5 w-3.5 text-[#7F9BFA]" aria-hidden="true" />
          {label ?? 'Load Image'}
        </button>
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`flex h-full min-h-[380px] w-full flex-col items-center justify-center px-6 py-12 text-center transition-colors ${
        dragging ? 'bg-[#4F6EF7]/8' : ''
      }`}
    >
      <input
        ref={ref}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(e) => handleFiles(e.target.files)}
        aria-label="Upload image to enhance"
      />

      <div
        className={`flex max-w-md flex-col items-center rounded-xl border border-dashed px-8 py-12 transition-colors ${
          dragging
            ? 'border-[#4F6EF7] bg-[#141824]'
            : 'border-[#2D3240] bg-[#111318]'
        }`}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#1A1E28] text-[#7D97FA]">
          <Upload className="h-5 w-5" aria-hidden="true" />
        </div>

        <h1 className="mt-5 font-display text-xl font-semibold tracking-tight text-[#F1F3F8] [text-wrap:balance]">
          Enhance photos locally on your device
        </h1>

        <p className="mt-2.5 max-w-sm text-[13.5px] leading-relaxed text-[#989FAE]">
          Drop a JPG, PNG, or WEBP image here to run real ONNX super-resolution via WebGPU or WebAssembly.
        </p>

        <button
          type="button"
          onClick={triggerPicker}
          className="mt-6 inline-flex items-center gap-2 rounded-md bg-[#4F6EF7] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#607DF9] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6EF7]"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          Choose Image
        </button>

        <div className="mt-6 flex items-center gap-2 text-xs text-[#8D95A6]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#6E8BF9]" aria-hidden="true" />
          <span>Your images never leave your device.</span>
        </div>
      </div>
    </div>
  );
}
