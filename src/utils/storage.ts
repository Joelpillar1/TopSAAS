import { supabase } from './supabase';

const R2_UPLOAD_ENDPOINT = 'https://topsaas-r2-media.trackkit.workers.dev/upload';
const R2_PUBLIC_ORIGIN = 'https://media.topsaas.space/';
const MAX_UPLOAD_ATTEMPTS = 2;

export function isDataImageUrl(value?: string | null): value is string {
  return typeof value === 'string' && value.trim().toLowerCase().startsWith('data:');
}

export function isR2MediaUrl(value?: string | null): value is string {
  return typeof value === 'string' && value.startsWith(R2_PUBLIC_ORIGIN);
}

async function compressToWebP(fileOrBlob: File | Blob): Promise<Blob> {
  const mime = (fileOrBlob.type || '').toLowerCase();
  if (
    typeof document === 'undefined' ||
    mime === 'image/webp' ||
    mime === 'image/svg+xml' ||
    mime === 'image/gif'
  ) {
    return fileOrBlob;
  }

  try {
    const objectUrl = URL.createObjectURL(fileOrBlob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image decode failed'));
        el.src = objectUrl;
      });

      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return fileOrBlob;
      ctx.drawImage(img, 0, 0, width, height);

      const webpBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/webp', 0.82)
      );
      if (webpBlob && webpBlob.size > 0 && webpBlob.size <= fileOrBlob.size) {
        return webpBlob;
      }
      return fileOrBlob;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return fileOrBlob;
  }
}

/**
 * Compress an image to WebP in-browser and upload it exclusively to Cloudflare R2
 * (`https://media.topsaas.space/screenshots/...`) via the authenticated upload Worker.
 * Never falls back to Supabase Storage or inline base64 data URLs.
 */
export async function uploadScreenshotToStorage(
  fileOrBlob: File | Blob,
  filenamePrefix: string = 'shot'
): Promise<string | null> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const accessToken = session?.access_token;
    if (!accessToken) {
      return null;
    }

    const payload = await compressToWebP(fileOrBlob);
    const cleanPrefix = filenamePrefix.replace(/[^a-z0-9_-]/gi, '').slice(0, 32) || 'shot';
    const uploadUrl = `${R2_UPLOAD_ENDPOINT}?prefix=${encodeURIComponent(cleanPrefix)}`;

    for (let attempt = 1; attempt <= MAX_UPLOAD_ATTEMPTS; attempt++) {
      try {
        const res = await fetch(uploadUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': payload.type || 'image/webp',
          },
          body: payload,
        });

        if (res.ok) {
          const data = (await res.json()) as { ok?: boolean; url?: string };
          if (data?.url && isR2MediaUrl(data.url)) {
            return data.url;
          }
          return null;
        }

        // Only retry transient server/rate-limit errors
        if (attempt < MAX_UPLOAD_ATTEMPTS && (res.status >= 500 || res.status === 429)) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        return null;
      } catch {
        if (attempt < MAX_UPLOAD_ATTEMPTS) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        return null;
      }
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Guarantee an image value is a hosted URL rather than an inline base64 data URL.
 * - Empty strings return `undefined`.
 * - Non-data URLs (R2 / external https) are returned unchanged.
 * - `data:` URLs are uploaded to Cloudflare R2; returns `null` if upload fails.
 */
export async function ensureUploadedToR2(
  value: string | undefined | null,
  filenamePrefix: string
): Promise<string | null | undefined> {
  const trimmed = (value || '').trim();
  if (!trimmed) return undefined;
  if (!isDataImageUrl(trimmed)) return trimmed;

  try {
    const blob = await (await fetch(trimmed)).blob();
    if (!blob || blob.size === 0) return null;
    return await uploadScreenshotToStorage(blob, filenamePrefix);
  } catch {
    return null;
  }
}
