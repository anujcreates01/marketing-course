interface Env {
  MEDIA_BUCKET: R2Bucket;
  VITE_SUPABASE_URL: string;
}

async function getAuth(request: Request): Promise<string | null> {
  const auth = request.headers.get('Authorization');
  return auth?.startsWith('Bearer ') ? auth : null;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await getAuth(request);
  if (!auth) return new Response('Unauthorized', { status: 401 });

  const helperUrl = `${env.VITE_SUPABASE_URL}/functions/v1/r2-migration-helper`;

  const inventoryResponse = await fetch(helperUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: auth,
    },
    body: JSON.stringify({ action: 'inventory' }),
  });

  if (!inventoryResponse.ok) {
    return new Response(await inventoryResponse.text(), { status: 502 });
  }

  const inventory = await inventoryResponse.json() as {
    items: Array<{ path: string; signedUrl: string }>;
  };

  const result = {
    found: inventory.items.length,
    migrated: 0,
    committed: 0,
    failures: [] as Array<{ path: string; error: string }>,
  };

  for (const item of inventory.items) {
    try {
      const key = `migrated/${item.path}`;

      let object = await env.MEDIA_BUCKET.head(key);
      if (!object) {
        const source = await fetch(item.signedUrl);
        if (!source.ok || !source.body) {
          throw new Error(`Supabase download failed: ${source.status}`);
        }

        await env.MEDIA_BUCKET.put(key, source.body, {
          httpMetadata: {
            contentType: source.headers.get('content-type') || 'application/octet-stream',
            cacheControl: 'private, max-age=31536000, immutable',
          },
        });

        object = await env.MEDIA_BUCKET.head(key);
        if (!object) throw new Error('R2 verification failed');
      }

      result.migrated += 1;

      const commitResponse = await fetch(helperUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: auth,
        },
        body: JSON.stringify({
          action: 'commit',
          oldPath: item.path,
          newPath: `r2:${key}`,
        }),
      });

      if (!commitResponse.ok) {
        throw new Error(`Commit failed: ${await commitResponse.text()}`);
      }

      result.committed += 1;
    } catch (error) {
      result.failures.push({
        path: item.path,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return Response.json(result, {
    status: result.failures.length ? 207 : 200,
  });
};
