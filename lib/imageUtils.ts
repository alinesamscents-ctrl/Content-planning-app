'use client';

import { LIMITS } from './types';

export interface CompressedImageResult {
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  width: number;
  height: number;
  byteEstimate: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode selected image file.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function compressImageForFirestore(
  file: File,
  kind: 'post' | 'story'
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPEG, PNG, or WebP).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const maxWidth = kind === 'story' ? 900 : 1080;
  const maxHeight = kind === 'story' ? 1600 : 1440;

  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;

  const scale = Math.min(1, maxWidth / targetW, maxHeight / targetH);
  targetW = Math.max(1, Math.round(targetW * scale));
  targetH = Math.max(1, Math.round(targetH * scale));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas context unavailable for image compression.');
  }

  const mimeCandidates: Array<'image/webp' | 'image/jpeg'> = ['image/webp', 'image/jpeg'];
  const qualitySteps = [0.82, 0.72, 0.62, 0.52, 0.42];
  const scaleSteps = [1, 0.85, 0.7];

  for (const shrink of scaleSteps) {
    const w = Math.max(1, Math.round(targetW * shrink));
    const h = Math.max(1, Math.round(targetH * shrink));
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    for (const mime of mimeCandidates) {
      for (const quality of qualitySteps) {
        const encoded = canvas.toDataURL(mime, quality);
        if (encoded.startsWith(`data:${mime};base64,`) && encoded.length <= LIMITS.DATA_URL_MAX - 50000) {
          return {
            dataUrl: encoded,
            mimeType: mime,
            width: w,
            height: h,
            byteEstimate: Math.round((encoded.length * 3) / 4),
          };
        }
      }
    }
  }

  throw new Error('Image is still too large after compression. Please pick a smaller image.');
}

export async function compressAvatarForFirestore(
  file: File
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPEG, PNG, or WebP).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const cropSize = Math.min(srcW, srcH);
  const sx = Math.max(0, Math.round((srcW - cropSize) / 2));
  const sy = Math.max(0, Math.round((srcH - cropSize) / 2));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas context unavailable for image compression.');
  }

  const sizes = [256, 192, 128];
  const mimeCandidates: Array<'image/webp' | 'image/jpeg'> = ['image/webp', 'image/jpeg'];
  const qualitySteps = [0.86, 0.76, 0.64, 0.52];

  for (const size of sizes) {
    canvas.width = size;
    canvas.height = size;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, size, size);

    for (const mime of mimeCandidates) {
      for (const quality of qualitySteps) {
        const encoded = canvas.toDataURL(mime, quality);
        if (
          encoded.startsWith(`data:${mime};base64,`) &&
          encoded.length <= LIMITS.AVATAR_DATA_URL_MAX - 10000
        ) {
          return {
            dataUrl: encoded,
            mimeType: mime,
            width: size,
            height: size,
            byteEstimate: Math.round((encoded.length * 3) / 4),
          };
        }
      }
    }
  }

  throw new Error('Avatar image is too large after compression. Please choose another image.');
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
