import { getSupabaseClient } from '../lib/supabase';
import { removeMediaPaths, resolveMediaSource, storeMediaSource } from './supabaseMedia';

export interface BackgroundMusicSettings {
  trackId?: string;
  trackName?: string;
  artistName?: string;
  imageUrl?: string;
  volume: number;
  sourceType?: 'jamendo' | 'upload';
  storagePath?: string;
  fileName?: string;
  playbackUrl?: string;
}

type BackgroundMusicRow = {
  id: number;
  track_id: string | null;
  track_name: string | null;
  artist_name: string | null;
  image_url: string | null;
  volume: number | string;
  source_type: 'jamendo' | 'upload' | null;
  storage_path: string | null;
  file_name: string | null;
};

async function fromRow(row: BackgroundMusicRow): Promise<BackgroundMusicSettings> {
  const sourceType = row.source_type === 'upload' ? 'upload' : 'jamendo';
  const playbackUrl = sourceType === 'upload' && row.storage_path
    ? await resolveMediaSource(row.storage_path, null)
    : undefined;
  return {
    trackId: row.track_id ?? undefined,
    trackName: row.track_name ?? undefined,
    artistName: row.artist_name ?? undefined,
    imageUrl: row.image_url ?? undefined,
    volume: Math.min(1, Math.max(0, Number(row.volume) || 0.35)),
    sourceType,
    storagePath: row.storage_path ?? undefined,
    fileName: row.file_name ?? undefined,
    playbackUrl,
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
    return await fromRow(data as BackgroundMusicRow);
  }

  async save(settings: BackgroundMusicSettings): Promise<BackgroundMusicSettings> {
    const { data, error } = await getSupabaseClient()
      .from('background_music_settings')
      .update({
        track_id: settings.trackId ?? null,
        track_name: settings.trackName ?? null,
        artist_name: settings.artistName ?? null,
        image_url: settings.imageUrl ?? null,
        source_type: settings.sourceType ?? 'jamendo',
        storage_path: settings.storagePath ?? null,
        file_name: settings.fileName ?? null,
        volume: Math.min(1, Math.max(0, settings.volume)),
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1)
      .select('*')
      .single();

    if (error) throw error;
    return await fromRow(data as BackgroundMusicRow);
  }

  async upload(file: File, volume: number): Promise<BackgroundMusicSettings> {
    if (!file.type.startsWith('audio/')) throw new Error('Please choose an audio file.');
    if (file.size > 50 * 1024 * 1024) throw new Error('Music file is too large. Maximum size is 50 MB.');

    const current = await this.load();
    const stored = await storeMediaSource(file, 'background-music', undefined, file.type);
    if (!stored.storagePath) throw new Error('Music could not be uploaded.');

    try {
      const saved = await this.save({
        trackName: file.name.replace(/\.[^.]+$/, ''),
        artistName: 'Uploaded by Nomita',
        volume,
        sourceType: 'upload',
        storagePath: stored.storagePath,
        fileName: file.name,
      });
      if (current.sourceType === 'upload' && current.storagePath && current.storagePath !== stored.storagePath) {
        await removeMediaPaths([current.storagePath]).catch(() => undefined);
      }
      return saved;
    } catch (error) {
      await removeMediaPaths([stored.storagePath]).catch(() => undefined);
      throw error;
    }
  }

  async clear(settings: BackgroundMusicSettings): Promise<BackgroundMusicSettings> {
    const oldPath = settings.sourceType === 'upload' ? settings.storagePath : undefined;
    const saved = await this.save({ volume: settings.volume, sourceType: 'jamendo' });
    if (oldPath) await removeMediaPaths([oldPath]).catch(() => undefined);
    return saved;
  }
}

export const backgroundMusicService = new BackgroundMusicService();
