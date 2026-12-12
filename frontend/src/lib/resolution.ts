import { EnhancementOptions } from '../types/resolve';

export interface TargetResolutionPreview {
  width: number;
  height: number;
  multiplier: number;
  megapixels: number;
  pixelIncreasePercent: number;
}

export function previewTargetResolution(
  origW: number,
  origH: number,
  options: EnhancementOptions
): TargetResolutionPreview {
  if (origW <= 0 || origH <= 0) {
    return { width: 0, height: 0, multiplier: 1, megapixels: 0, pixelIncreasePercent: 0 };
  }

  const aspect = origW / origH;
  const isLandscape = origW >= origH;
  let targetW = origW;
  let targetH = origH;

  switch (options.upscale_mode) {
    case '2x':
      targetW = origW * 2;
      targetH = origH * 2;
      break;
    case '3x':
      targetW = origW * 3;
      targetH = origH * 3;
      break;
    case '4x':
      targetW = origW * 4;
      targetH = origH * 4;
      break;
    case '1080p':
    case '2k':
    case '4k': {
      const box =
        options.upscale_mode === '1080p'
          ? [1920, 1080]
          : options.upscale_mode === '2k'
            ? [2560, 1440]
            : [3840, 2160];
      const [bw, bh] = isLandscape ? box : [box[1], box[0]];
      const scale = Math.min(bw / origW, bh / origH);
      targetW = Math.max(16, Math.round(origW * scale));
      targetH = Math.max(16, Math.round(origH * scale));
      break;
    }
    case 'custom': {
      const cw = options.custom_width;
      const ch = options.custom_height;
      if (options.preserve_aspect_ratio) {
        if (cw && ch) {
          const scale = Math.min(cw / origW, ch / origH);
          targetW = Math.max(16, Math.round(origW * scale));
          targetH = Math.max(16, Math.round(origH * scale));
        } else if (cw) {
          targetW = cw;
          targetH = Math.max(16, Math.round(cw / aspect));
        } else if (ch) {
          targetH = ch;
          targetW = Math.max(16, Math.round(ch * aspect));
        }
      } else {
        targetW = cw ?? origW;
        targetH = ch ?? origH;
      }
      break;
    }
  }

  const origPx = origW * origH;
  const targetPx = targetW * targetH;
  const multiplier = Math.sqrt(targetPx / origPx);
  const pixelIncreasePercent = ((targetPx - origPx) / origPx) * 100;

  return {
    width: targetW,
    height: targetH,
    multiplier: Number(multiplier.toFixed(2)),
    megapixels: Number((targetPx / 1_000_000).toFixed(2)),
    pixelIncreasePercent: Number(pixelIncreasePercent.toFixed(0)),
  };
}

export function validateLocalImageFile(
  file: File,
  maxUploadMb = 40
): string | null {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  const allowedExts = ['jpg', 'jpeg', 'png', 'webp'];
  if (!allowedTypes.includes(file.type) && !allowedExts.includes(ext)) {
    return `"${file.name}" is not a supported format (JPG, JPEG, PNG, WebP).`;
  }
  if (file.size <= 0) {
    return `"${file.name}" is empty.`;
  }
  if (file.size > maxUploadMb * 1024 * 1024) {
    return `"${file.name}" exceeds the ${maxUploadMb} MB limit.`;
  }
  return null;
}
