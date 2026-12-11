interface Env {
  MEDIA_BUCKET: R2Bucket;
  VITE_SUPABASE_URL: string;
}

const TOKEN_HASH = "b2ff93a06db00efaf92af8b6e8668b22e84449cd685638b9e3c91390096f0995";

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const token = url.searchParams.get('token') || '';
  if (!token || await sha256(token) !== TOKEN_HASH) {
    return new Response('Unauthorized', { status: 401 });
  }

  const helperUrl = `${env.VITE_SUPABASE_URL}/functions/v1/r2-migration-helper`;

  const inventoryResponse = await fetch(helperUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'inventory', token }),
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

      let r2Object = await env.MEDIA_BUCKET.head(key);
      if (!r2Object) {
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

        r2Object = await env.MEDIA_BUCKET.head(key);
        if (!r2Object) throw new Error('R2 verification failed');
      }

      result.migrated += 1;

      const commitResponse = await fetch(helperUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'commit',
          token,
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
