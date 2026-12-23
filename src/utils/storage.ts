import { supabase } from './supabase';

const R2_UPLOAD_ENDPOINT = 'https://topsaas-r2-media.trackkit.workers.dev/upload';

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
 * Compress an image to WebP in-browser and upload it directly to Cloudflare R2
 * (`https://media.topsaas.space/screenshots/...`) via the authenticated upload Worker.
 * If the user is not signed in or upload fails, returns null so the app
 * gracefully falls back to the compressed local data URL.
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

    const res = await fetch(`${R2_UPLOAD_ENDPOINT}?prefix=${encodeURIComponent(cleanPrefix)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': payload.type || 'image/webp',
      },
      body: payload,
    });

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as { ok?: boolean; url?: string };
    return data?.url || null;
  } catch {
    return null;
  }
}
