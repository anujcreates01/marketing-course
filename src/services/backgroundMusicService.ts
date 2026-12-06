import { getSupabaseClient } from '../lib/supabase';

export interface BackgroundMusicSettings {
  trackId?: string;
  trackName?: string;
  artistName?: string;
  imageUrl?: string;
  volume: number;
}

type BackgroundMusicRow = {
  id: number;
  track_id: string | null;
  track_name: string | null;
  artist_name: string | null;
  image_url: string | null;
  volume: number | string;
};

function fromRow(row: BackgroundMusicRow): BackgroundMusicSettings {
  return {
    trackId: row.track_id ?? undefined,
    trackName: row.track_name ?? undefined,
    artistName: row.artist_name ?? undefined,
    imageUrl: row.image_url ?? undefined,
    volume: Math.min(1, Math.max(0, Number(row.volume) || 0.35)),
  };
}

class BackgroundMusicService {
  async load(): Promise<BackgroundMusicSettings> {
    const { data, error } = await getSupabaseClient()
      .from('background_music_settings')
      .select('*')
      .eq('id', 1)
      .single();
    if (error) throw error;
    return fromRow(data as BackgroundMusicRow);
  }

  async save(settings: BackgroundMusicSettings): Promise<BackgroundMusicSettings> {
    const { data, error } = await getSupabaseClient()
      .from('background_music_settings')
      .update({
        track_id: settings.trackId ?? null,
        track_name: settings.trackName ?? null,
        artist_name: settings.artistName ?? null,
        image_url: settings.imageUrl ?? null,
        volume: Math.min(1, Math.max(0, settings.volume)),
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1)
      .select('*')
      .single();

    if (error) throw error;
    return fromRow(data as BackgroundMusicRow);
  }
}

export const backgroundMusicService = new BackgroundMusicService();
