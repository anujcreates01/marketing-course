import { getSupabaseClient } from '../lib/supabase';

const BUCKET = 'journal-media';
const SIGNED_URL_SECONDS = 3600;

export interface StoredSource {
  storagePath: string | null;
  staticSrc: string | null;
  mimeType: string | null;
  uploadedPath?: string;
}

export async function storeMediaSource(src: string, folder: string, existingPath?: string): Promise<StoredSource> {
  if (existingPath && !src.startsWith('data:')) {
    return { storagePath: existingPath, staticSrc: null, mimeType: null };
  }
  if (src.startsWith('blob:')) throw new Error('Temporary browser media URLs cannot be saved. Please select the file again.');
  if (!src.startsWith('data:')) {
    return { storagePath: null, staticSrc: src, mimeType: null };
  }
  const blob = await (await fetch(src)).blob();
  const path = `${folder}/${crypto.randomUUID()}`;
  const { error } = await getSupabaseClient().storage.from(BUCKET).upload(path, blob, {
    contentType: blob.type || 'application/octet-stream',
    upsert: false,
  });
  if (error) throw error;
  return { storagePath: path, staticSrc: null, mimeType: blob.type || null, uploadedPath: path };
}

export async function resolveMediaSource(path: string | null | undefined, staticSrc: string | null | undefined): Promise<string> {
  if (!path) return staticSrc ?? '';
  const { data, error } = await getSupabaseClient().storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error || !data?.signedUrl) throw error ?? new Error('Could not read private media.');
  return data.signedUrl;
}

export async function removeMediaPaths(paths: Array<string | null | undefined>): Promise<void> {
  const unique = [...new Set(paths.filter((path): path is string => Boolean(path)))];
  if (!unique.length) return;
  const { error } = await getSupabaseClient().storage.from(BUCKET).remove(unique);
  if (error) throw error;
}
