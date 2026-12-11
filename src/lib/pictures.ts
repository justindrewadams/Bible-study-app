/**
 * Pictures in lessons: shrunk on this device, then uploaded to the account service (which keeps them in
 * Cloudflare R2). Shrinking keeps them small and drops the hidden details a camera adds, such as where a photo
 * was taken. A picture step can instead show a picture from another website by its address.
 */
import { ACCOUNTS_URL } from '../config';
import { AccountError } from './account';
import type { LessonStep } from './notes';

const MAX_SIDE = 1600;
const MAX_BYTES = 2.5 * 1024 * 1024;

/** The address a picture step shows. */
export function pictureSrc(s: Pick<LessonStep, 'image' | 'url'>): string | null {
  if (s.image) return `${ACCOUNTS_URL}/pictures/${s.image}`;
  if (s.url && /^https:\/\/[^\s/]+\.[^\s]+/.test(s.url)) return s.url;
  return null;
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('shrink'))), 'image/jpeg', quality));
}

async function decode(file: File): Promise<{ img: CanvasImageSource; w: number; h: number; done: () => void }> {
  if ('createImageBitmap' in window) {
    try {
      // imageOrientation keeps a phone photo the right way up
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { img: bmp, w: bmp.width, h: bmp.height, done: () => bmp.close() };
    } catch {
      /* fall back to an <img> */
    }
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  await img.decode();
  return { img, w: img.naturalWidth, h: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
}

/** Shrinks a picture to at most 1600 pixels across, as a JPEG (on a white background, for see-through PNGs). */
export async function shrinkPicture(file: File): Promise<Blob> {
  let d;
  try {
    d = await decode(file);
  } catch {
    throw new AccountError('That file isn’t a picture the app can open. Try a JPEG or PNG.');
  }
  try {
    let side = MAX_SIDE;
    for (let attempt = 0; attempt < 4; attempt++) {
      const k = Math.min(1, side / Math.max(d.w, d.h));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(d.w * k));
      canvas.height = Math.max(1, Math.round(d.h * k));
      const g = canvas.getContext('2d')!;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(d.img, 0, 0, canvas.width, canvas.height);
      const blob = await toBlob(canvas, 0.85);
      if (blob.size <= MAX_BYTES) return blob;
      side = Math.round(side * 0.75);
    }
    throw new AccountError('That picture is too large to upload.');
  } finally {
    d.done();
  }
}

/** Shrinks and uploads a picture; answers its id. */
export async function uploadPicture(file: File): Promise<string> {
  const blob = await shrinkPicture(file);
  let r: Response;
  try {
    r = await fetch(`${ACCOUNTS_URL}/pictures`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
  } catch {
    throw new AccountError("Couldn't reach the account service. Check your connection and try again.", 'network');
  }
  const j = (await r.json().catch(() => ({}))) as { id?: string; error?: string; code?: string };
  if (!r.ok || !j.id) throw new AccountError(j.error || 'The picture couldn’t be uploaded. Please try again.', j.code, r.status);
  return j.id;
}
