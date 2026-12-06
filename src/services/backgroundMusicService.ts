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
    const current = await this.load();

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

    const saved = await fromRow(data as BackgroundMusicRow);

    if (
      current.sourceType === 'upload' &&
      current.storagePath &&
      current.storagePath !== saved.storagePath
    ) {
      await removeMediaPaths([current.storagePath]).catch(() => undefined);
    }

    return saved;
  }

  async upload(file: File, volume: number): Promise<BackgroundMusicSettings> {
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    const allowedExtensions = ['mp3', 'm4a', 'wav', 'aac', 'ogg', 'opus', 'flac', 'webm'];
    if (!file.type.startsWith('audio/') && !allowedExtensions.includes(extension)) {
      throw new Error('Please choose an audio file.');
    }
    if (file.size > 50 * 1024 * 1024) {
      throw new Error('Music file is too large. Maximum size is 50 MB.');
    }

    const inferredType =
      file.type ||
      ({
        mp3: 'audio/mpeg',
        m4a: 'audio/mp4',
        wav: 'audio/wav',
        aac: 'audio/aac',
        ogg: 'audio/ogg',
        opus: 'audio/ogg',
        flac: 'audio/flac',
        webm: 'audio/webm',
      } as Record<string, string>)[extension] ||
      'audio/mpeg';

    const stored = await storeMediaSource(file, 'background-music', undefined, inferredType);
    if (!stored.storagePath) throw new Error('Music could not be uploaded.');

    try {
      return await this.save({
        trackName: file.name.replace(/\.[^.]+$/, ''),
        artistName: 'Uploaded by Nomita',
        volume,
        sourceType: 'upload',
        storagePath: stored.storagePath,
        fileName: file.name,
      });
    } catch (error) {
      await removeMediaPaths([stored.storagePath]).catch(() => undefined);
      throw error;
    }
  }

  async clear(settings: BackgroundMusicSettings): Promise<BackgroundMusicSettings> {
    return await this.save({
      volume: settings.volume,
      sourceType: 'jamendo',
    });
  }
}

export const backgroundMusicService = new BackgroundMusicService();
