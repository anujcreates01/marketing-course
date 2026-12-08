import { getSupabaseClient } from '../lib/supabase';

const SUPABASE_BUCKET = 'journal-media';
const SIGNED_URL_SECONDS = 3600;
const R2_PREFIX = 'r2:';

export interface StoredSource {
  storagePath: string | null;
  staticSrc: string | null;
  mimeType: string | null;
  uploadedPath?: string;
}

function useR2ForNewUploads(): boolean {
  return String(import.meta.env.VITE_MEDIA_BACKEND ?? '').toLowerCase() === 'r2';
}

function isR2Path(path: string | null | undefined): path is string {
  return Boolean(path?.startsWith(R2_PREFIX));
}

function rawR2Key(path: string): string {
  return path.slice(R2_PREFIX.length);
}

async function authHeader(): Promise<Record<string, string>> {
  const { data, error } = await getSupabaseClient().auth.getSession();
  if (error || !data.session?.access_token) throw error ?? new Error('Please sign in again.');
  return { Authorization: `Bearer ${data.session.access_token}` };
}

function extensionFromMime(mime: string): string {
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'audio/mpeg': 'mp3',
    'audio/mp4': 'm4a',
    'audio/wav': 'wav',
    'audio/aac': 'aac',
    'audio/ogg': 'ogg',
    'audio/flac': 'flac',
    'audio/webm': 'webm',
  };
  return map[mime] || 'bin';
}

async function uploadToR2(blob: Blob, folder: string, contentType?: string): Promise<StoredSource> {
  const mime = (contentType || blob.type || 'application/octet-stream').split(';')[0];
  const ext = extensionFromMime(mime);
  const key = `${folder}/${crypto.randomUUID()}.${ext}`;
  const headers = {
    ...(await authHeader()),
    'Content-Type': mime,
    'X-Media-Key': key,
  };

  const response = await fetch('/api/media/upload', {
    method: 'POST',
    headers,
    body: blob,
  });

  if (!response.ok) {
    const message = await response.text().catch(() => '');
    throw new Error(message || 'Cloudflare media upload failed.');
  }

  const data = await response.json() as { key: string };
  const storagePath = `${R2_PREFIX}${data.key}`;
  return {
    storagePath,
    staticSrc: null,
    mimeType: contentType || blob.type || null,
    uploadedPath: storagePath,
  };
}

export async function storeMediaSource(
  src: string | Blob,
  folder: string,
  existingPath?: string,
  contentType?: string,
): Promise<StoredSource> {
  if (existingPath && typeof src === 'string' && !src.startsWith('data:')) {
    return { storagePath: existingPath, staticSrc: null, mimeType: null };
  }

  if (typeof src === 'string' && src.startsWith('blob:')) {
    throw new Error('Temporary browser media URLs cannot be saved. Please select the file again.');
  }

  if (typeof src === 'string' && !src.startsWith('data:')) {
    return { storagePath: null, staticSrc: src, mimeType: null };
  }

  const blob = typeof src === 'string' ? await (await fetch(src)).blob() : src;

  if (useR2ForNewUploads()) {
    return await uploadToR2(blob, folder, contentType);
  }

  const uploadType = (contentType || blob.type || 'application/octet-stream').split(';')[0];
  const path = `${folder}/${crypto.randomUUID()}`;
  const { error } = await getSupabaseClient().storage.from(SUPABASE_BUCKET).upload(path, blob, {
    contentType: uploadType,
    upsert: false,
  });
  if (error) throw error;

  return {
    storagePath: path,
    staticSrc: null,
    mimeType: contentType || blob.type || null,
    uploadedPath: path,
  };
}

export async function resolveMediaSource(
  path: string | null | undefined,
  staticSrc: string | null | undefined,
): Promise<string> {
  if (!path) return staticSrc ?? '';

  if (isR2Path(path)) {
    const params = new URLSearchParams({ key: rawR2Key(path) });
    const response = await fetch(`/api/media/sign?${params.toString()}`, {
      headers: await authHeader(),
    });
    if (!response.ok) throw new Error('Could not read private Cloudflare media.');
    const data = await response.json() as { url: string };
    return data.url;
  }

  const { data, error } = await getSupabaseClient()
    .storage
    .from(SUPABASE_BUCKET)
    .createSignedUrl(path, SIGNED_URL_SECONDS);

  if (error || !data?.signedUrl) {
    throw error ?? new Error('Could not read private media.');
  }
  return data.signedUrl;
}

export async function removeMediaPaths(paths: Array<string | null | undefined>): Promise<void> {
  const unique = [...new Set(paths.filter((path): path is string => Boolean(path)))];
  if (!unique.length) return;

  const r2Paths = unique.filter(isR2Path);
  const supabasePaths = unique.filter(path => !isR2Path(path));

  if (r2Paths.length) {
    const headers = await authHeader();
    await Promise.all(r2Paths.map(async path => {
      const params = new URLSearchParams({ key: rawR2Key(path) });
      const response = await fetch(`/api/media/delete?${params.toString()}`, {
        method: 'DELETE',
        headers,
      });
      if (!response.ok && response.status !== 404) {
        throw new Error('Cloudflare media cleanup failed.');
      }
    }));
  }

  if (supabasePaths.length) {
    const { error } = await getSupabaseClient()
      .storage
      .from(SUPABASE_BUCKET)
      .remove(supabasePaths);
    if (error) throw error;
  }
}
