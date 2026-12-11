interface Env {
  MEDIA_BUCKET: R2Bucket;
  VITE_SUPABASE_URL: string;
  VITE_SUPABASE_PUBLISHABLE_KEY: string;
}

type RefSpec = {
  table: string;
  column: string;
};

const REFS: RefSpec[] = [
  { table: 'background_music_settings', column: 'storage_path' },
  { table: 'chapter_media', column: 'storage_path' },
  { table: 'comments', column: 'audio_path' },
  { table: 'comments', column: 'image_path' },
  { table: 'post_media', column: 'storage_path' },
  { table: 'profiles', column: 'avatar_path' },
  { table: 'snapshots', column: 'storage_path' },
  { table: 'stories', column: 'storage_path' },
];

async function getAuth(request: Request, env: Env): Promise<string | null> {
  const auth = request.headers.get('Authorization');
  if (!auth?.startsWith('Bearer ')) return null;
  const check = await fetch(`${env.VITE_SUPABASE_URL}/auth/v1/user`, {
    headers: {
      Authorization: auth,
      apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY,
    },
  });
  return check.ok ? auth : null;
}

function sbHeaders(env: Env, auth: string, extra: Record<string, string> = {}): HeadersInit {
  return {
    Authorization: auth,
    apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY,
    ...extra,
  };
}

function encodeStoragePath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/');
}

function r2KeyFor(oldPath: string): string {
  return `migrated/${oldPath}`;
}

async function fetchRows(env: Env, auth: string, spec: RefSpec): Promise<Array<{ id: string | number; path: string }>> {
  const url = new URL(`${env.VITE_SUPABASE_URL}/rest/v1/${spec.table}`);
  url.searchParams.set('select', `id,${spec.column}`);
  url.searchParams.set(spec.column, 'not.is.null');

  const res = await fetch(url, {
    headers: sbHeaders(env, auth),
  });
  if (!res.ok) throw new Error(`Could not read ${spec.table}.${spec.column}: ${res.status}`);

  const rows = await res.json() as Array<Record<string, unknown>>;
  return rows
    .map(row => ({ id: row.id as string | number, path: String(row[spec.column] ?? '') }))
    .filter(row => row.path && !row.path.startsWith('r2:'));
}

async function downloadSupabaseObject(env: Env, auth: string, path: string): Promise<Response> {
  const url = `${env.VITE_SUPABASE_URL}/storage/v1/object/authenticated/journal-media/${encodeStoragePath(path)}`;
  return await fetch(url, { headers: sbHeaders(env, auth) });
}

async function updateRef(env: Env, auth: string, spec: RefSpec, id: string | number, newPath: string): Promise<void> {
  const url = new URL(`${env.VITE_SUPABASE_URL}/rest/v1/${spec.table}`);
  url.searchParams.set('id', `eq.${id}`);
  const res = await fetch(url, {
    method: 'PATCH',
    headers: sbHeaders(env, auth, {
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    }),
    body: JSON.stringify({ [spec.column]: newPath }),
  });
  if (!res.ok) throw new Error(`Could not update ${spec.table}.${spec.column} row ${id}: ${res.status}`);
}

async function deleteSupabaseObject(env: Env, auth: string, path: string): Promise<boolean> {
  const url = `${env.VITE_SUPABASE_URL}/storage/v1/object/journal-media/${encodeStoragePath(path)}`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: sbHeaders(env, auth),
  });
  return res.ok || res.status === 404;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await getAuth(request, env);
  if (!auth) return new Response('Unauthorized', { status: 401 });

  const refs: Array<{ spec: RefSpec; id: string | number; path: string }> = [];
  for (const spec of REFS) {
    const rows = await fetchRows(env, auth, spec);
    for (const row of rows) refs.push({ spec, ...row });
  }

  const byPath = new Map<string, Array<{ spec: RefSpec; id: string | number }>>();
  for (const ref of refs) {
    const existing = byPath.get(ref.path) ?? [];
    existing.push({ spec: ref.spec, id: ref.id });
    byPath.set(ref.path, existing);
  }

  const result = {
    discoveredReferences: refs.length,
    uniqueFiles: byPath.size,
    migratedFiles: 0,
    updatedReferences: 0,
    deletedSupabaseFiles: 0,
    failed: [] as Array<{ path: string; error: string }>,
  };

  for (const [oldPath, rowRefs] of byPath.entries()) {
    try {
      const key = r2KeyFor(oldPath);
      let object = await env.MEDIA_BUCKET.head(key);

      if (!object) {
        const source = await downloadSupabaseObject(env, auth, oldPath);
        if (!source.ok || !source.body) {
          throw new Error(`Supabase download failed: ${source.status}`);
        }
        const contentType = source.headers.get('content-type') || 'application/octet-stream';
        await env.MEDIA_BUCKET.put(key, source.body, {
          httpMetadata: {
            contentType,
            cacheControl: 'private, max-age=31536000, immutable',
          },
        });
        object = await env.MEDIA_BUCKET.head(key);
        if (!object) throw new Error('R2 verification failed');
      }

      const newPath = `r2:${key}`;
      for (const ref of rowRefs) {
        await updateRef(env, auth, ref.spec, ref.id, newPath);
        result.updatedReferences += 1;
      }

      result.migratedFiles += 1;

      if (await deleteSupabaseObject(env, auth, oldPath)) {
        result.deletedSupabaseFiles += 1;
      }
    } catch (error) {
      result.failed.push({
        path: oldPath,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return Response.json(result, {
    status: result.failed.length ? 207 : 200,
  });
};
