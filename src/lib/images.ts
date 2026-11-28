// src/lib/images.ts
// Browser-side image processing: one big upload becomes a display version and a thumbnail.
// Everything here is for speed and storage. Security is enforced by the database and storage rules.

export interface ImageVariants {
  display: Blob; // max 1600px on the long side, full picture
  thumb: Blob;   // max 800px on the long side, used on gallery cards
  width: number; // size of the display version
  height: number;
}

const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
const DISPLAY_SIDE = 1600;
const THUMB_SIDE = 800;

function encode(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

async function render(bitmap: ImageBitmap, maxSide: number, quality: number) {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('unsupported');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);

  let blob = await encode(canvas, 'image/webp', quality);
  // Browsers that cannot encode WebP (older Safari) quietly return PNG, so fall back to JPEG.
  if (!blob || blob.type !== 'image/webp') blob = await encode(canvas, 'image/jpeg', Math.min(0.95, quality + 0.05));
  if (!blob) throw new Error('unsupported');
  return { blob, width, height };
}

export async function processImage(file: File): Promise<ImageVariants> {
  if (!file.type.startsWith('image/')) throw new Error('not_image');
  if (file.size > MAX_SOURCE_BYTES) throw new Error('too_large');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('unsupported');
  }

  try {
    const display = await render(bitmap, DISPLAY_SIDE, 0.85);
    const thumb = await render(bitmap, THUMB_SIDE, 0.8);
    return { display: display.blob, thumb: thumb.blob, width: display.width, height: display.height };
  } finally {
    bitmap.close();
  }
}

export const extensionFor = (blob: Blob) =>
  blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';

export const sizeLabel = (blob: Blob) => `${Math.max(1, Math.round(blob.size / 1024))} KB`;

export function imageError(err: unknown): string {
  switch ((err as Error)?.message) {
    case 'not_image': return 'Please choose an image file.';
    case 'too_large': return 'That image is too large (25 MB maximum).';
    case 'unsupported': return 'That image format is not supported. Try a JPG, PNG or WebP.';
    default: return 'Could not prepare that image. Please try another.';
  }
}