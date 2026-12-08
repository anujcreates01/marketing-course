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

export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  if (!(await isAuthenticated(request, env))) {
    return new Response('Unauthorized', { status: 401 });
  }
  const url = new URL(request.url);
  const key = url.searchParams.get('key') || '';
  if (!key) return new Response('Missing key', { status: 400 });

  await env.MEDIA_BUCKET.delete(key);
  return Response.json({ deleted: true });
};
