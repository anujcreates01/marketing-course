export interface JamendoTrack {
  id: string;
  name: string;
  artist: string;
  image: string;
  duration: number;
  previewUrl: string;
}

type JamendoTrackRow = {
  id: string;
  name: string;
  artist_name: string;
  image?: string;
  album_image?: string;
  duration: number;
  audio: string;
};

function getJamendoClientId(): string {
  return String(import.meta.env.VITE_JAMENDO_CLIENT_ID ?? '').trim();
}

export function isJamendoConfigured(): boolean {
  return Boolean(getJamendoClientId());
}

export async function searchJamendoTracks(query: string): Promise<JamendoTrack[]> {
  const clientId = getJamendoClientId();
  if (!clientId) throw new Error('Music search is not configured yet.');

  const params = new URLSearchParams({
    client_id: clientId,
    format: 'json',
    limit: '20',
    search: query.trim(),
    type: 'single albumtrack',
    audioformat: 'mp31',
    imagesize: '300',
  });

  const response = await fetch(`https://api.jamendo.com/v3.0/tracks/?${params.toString()}`);
  if (!response.ok) throw new Error('Music search is temporarily unavailable.');

  const payload = await response.json() as {
    headers?: { status?: string; error_message?: string };
    results?: JamendoTrackRow[];
  };

  if (payload.headers?.status && payload.headers.status !== 'success') {
    throw new Error(payload.headers.error_message || 'Music search failed.');
  }

  return (payload.results ?? []).map(track => ({
    id: String(track.id),
    name: track.name,
    artist: track.artist_name,
    image: track.image || track.album_image || '',
    duration: Number(track.duration) || 0,
    previewUrl: track.audio,
  }));
}

export function jamendoStreamUrl(trackId: string): string {
  const clientId = getJamendoClientId();
  if (!clientId || !trackId) return '';
  const params = new URLSearchParams({
    client_id: clientId,
    id: trackId,
    action: 'stream',
    audioformat: 'mp31',
  });
  return `https://api.jamendo.com/v3.0/tracks/file/?${params.toString()}`;
}
