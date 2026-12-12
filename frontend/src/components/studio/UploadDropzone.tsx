import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Clipboard, ImagePlus, Upload } from 'lucide-react';
import { validateLocalImageFile } from '../../lib/resolution';

interface UploadDropzoneProps {
  onFilesSelected: (files: File[]) => void;
  multiple?: boolean;
  compact?: boolean;
  maxUploadMb?: number;
  title?: string;
  subtitle?: string;
}

export const UploadDropzone: React.FC<UploadDropzoneProps> = ({
  onFilesSelected,
  multiple = true,
  compact = false,
  maxUploadMb = 40,
  title = 'Drop an image into the darkroom',
  subtitle = 'JPG, JPEG, PNG, or WebP up to 40 MB · Paste with Ctrl+V',
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = useCallback(
    (rawList: FileList | File[]) => {
      const arr = Array.from(rawList);
      if (arr.length === 0) return;
      const valid: File[] = [];
      for (const f of arr) {
        const err = validateLocalImageFile(f, maxUploadMb);
        if (err) {
          setError(err);
          return;
        }
        valid.push(f);
      }
      setError(null);
      onFilesSelected(multiple ? valid : [valid[0]]);
    },
    [maxUploadMb, multiple, onFilesSelected]
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const item of Array.from(items)) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length > 0) {
        handleFiles(files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFiles]);

  const handleClipboardButton = async () => {
    try {
      const items = await navigator.clipboard.read();
      const files: File[] = [];
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          const ext = imgType.split('/')[1] || 'png';
          files.push(new File([blob], `clipboard_${Date.now()}.${ext}`, { type: imgType }));
        }
      }
      if (files.length === 0) {
        setError('No image found in clipboard. Copy an image first or press Ctrl+V.');
        return;
      }
      handleFiles(files);
    } catch {
      setError('Clipboard read blocked by browser. Press Ctrl+V directly anywhere on the page.');
    }
  };

  return (
    <motion.div
      layout
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        if (e.dataTransfer.files) handleFiles(e.dataTransfer.files);
      }}
      className={`relative border border-dashed transition-colors ${
        dragActive
          ? 'border-accent bg-accent/5'
          : 'border-border bg-bg-secondary/35 hover:border-text-secondary'
      } ${compact ? 'rounded-xl p-5' : 'rounded-2xl p-10 md:p-14'} flex flex-col items-center justify-center text-center`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="w-11 h-11 rounded-full border border-border bg-bg-primary flex items-center justify-center mb-4 text-accent">
        {dragActive ? <ImagePlus className="w-5 h-5" /> : <Upload className="w-5 h-5" />}
      </div>

      <h3 className="font-display text-lg md:text-xl font-medium text-text-primary tracking-tight">
        {title}
      </h3>
      <p className="mt-1.5 text-xs md:text-sm text-text-secondary max-w-md">{subtitle}</p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="px-5 py-2.5 rounded-full bg-accent text-accent-ink text-xs font-medium tracking-wide hover:opacity-90 transition-opacity"
        >
          Browse Local Files
        </button>
        <button
          type="button"
          onClick={handleClipboardButton}
          className="px-4 py-2.5 rounded-full border border-border text-text-primary text-xs font-medium hover:border-text-secondary transition-colors flex items-center gap-1.5"
        >
          <Clipboard className="w-3.5 h-3.5" />
          Paste Clipboard
        </button>
      </div>

      {error && (
        <p className="mt-4 text-xs text-red-400 font-mono max-w-md">{error}</p>
      )}
    </motion.div>
  );
};
