interface Env {
  MEDIA_BUCKET: R2Bucket;
  VITE_SUPABASE_URL: string;
  VITE_SUPABASE_PUBLISHABLE_KEY: string;
}

async function isAuthenticated(request: Request, env: Env): Promise<boolean> {
  const auth = request.headers.get('Authorization');
  if (!auth?.startsWith('Bearer ')) return false;
  const response = await fetch(`${env.VITE_SUPABASE_URL}/auth/v1/user`, {
    headers: {
      Authorization: auth,
      apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY,
    },
  });
  return response.ok;
}

function safeKey(input: string): string {
  return input
    .replace(/^\/+/, '')
    .replace(/\.\./g, '')
    .replace(/[^a-zA-Z0-9/_\-.]/g, '_');
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  if (!(await isAuthenticated(request, env))) {
    return new Response('Unauthorized', { status: 401 });
  }

  const rawKey = request.headers.get('X-Media-Key') || '';
  const contentType = request.headers.get('Content-Type') || 'application/octet-stream';
  const key = safeKey(rawKey);
  if (!key) return new Response('Missing media key', { status: 400 });

  const length = Number(request.headers.get('Content-Length') || '0');
  if (length > 50 * 1024 * 1024) {
    return new Response('File too large', { status: 413 });
  }

  await env.MEDIA_BUCKET.put(key, request.body, {
    httpMetadata: {
      contentType,
      cacheControl: 'private, max-age=31536000, immutable',
    },
  });

  return Response.json({ key });
};
