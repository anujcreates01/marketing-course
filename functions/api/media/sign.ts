interface Env {
  MEDIA_SIGNING_SECRET: string;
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

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function sign(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return toHex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)));
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!(await isAuthenticated(request, env))) {
    return new Response('Unauthorized', { status: 401 });
  }

  const url = new URL(request.url);
  const key = url.searchParams.get('key') || '';
  if (!key) return new Response('Missing key', { status: 400 });

  const exp = Math.floor(Date.now() / 1000) + 3600;
  const sig = await sign(env.MEDIA_SIGNING_SECRET, `${key}:${exp}`);
  const fileUrl = new URL('/api/media/file', url.origin);
  fileUrl.searchParams.set('key', key);
  fileUrl.searchParams.set('exp', String(exp));
  fileUrl.searchParams.set('sig', sig);

  return Response.json({ url: fileUrl.toString(), expiresAt: exp });
};
