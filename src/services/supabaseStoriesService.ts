import { getSupabaseClient } from '../lib/supabase';
import { removeMediaPaths, resolveMediaSource, storeMediaSource } from './supabaseMedia';
import type { Story } from '../types/journal';

type StoryRow = {
  id: string;
  author_profile_id: number;
  media_type: 'image' | 'video';
  storage_path: string;
  caption: string | null;
  created_at: string;
  expires_at: string;
  music_track_id: string | null;
  music_name: string | null;
  music_artist: string | null;
  music_image: string | null;
  music_start_seconds: number | null;
  music_clip_seconds: number | null;
};

const MAX_STORY_FILE_SIZE = 50 * 1024 * 1024;

class SupabaseStoriesService {
  private stories: Story[] = [];

  getStories(): Story[] {
    const now = Date.now();
    return structuredClone(this.stories.filter(story => new Date(story.expiresAt).getTime() > now));
  }

  async load(): Promise<void> {
    const { data, error } = await getSupabaseClient()
      .from('stories')
      .select('*')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false });
    if (error) throw error;

    const rows = (data ?? []) as StoryRow[];
    this.stories = await Promise.all(rows.map(async row => ({
      id: row.id,
      authorProfileId: row.author_profile_id,
      mediaType: row.media_type,
      storagePath: row.storage_path,
      src: await resolveMediaSource(row.storage_path, null),
      caption: row.caption ?? '',
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      musicTrackId: row.music_track_id ?? undefined,
      musicName: row.music_name ?? undefined,
      musicArtist: row.music_artist ?? undefined,
      musicImage: row.music_image ?? undefined,
      musicStartSeconds: row.music_start_seconds ?? 0,
      musicClipSeconds: row.music_clip_seconds === 15 ? 15 : 30,
    })));
  }

  async addStory(
    file: File,
    caption: string,
    actor: number,
    music?: {
      trackId: string;
      name: string;
      artist: string;
      image?: string;
      startSeconds: number;
      clipSeconds: 15 | 30;
    }
  ): Promise<Story> {
    if (![0, 1].includes(actor)) throw new Error('Invalid profile.');
    const mediaType: 'image' | 'video' | null = file.type.startsWith('image/')
      ? 'image'
      : file.type.startsWith('video/')
        ? 'video'
        : null;
    if (!mediaType) throw new Error('Please select a photo or video.');
    if (file.size > MAX_STORY_FILE_SIZE) throw new Error('Story file is too large. Maximum size is 50 MB.');

    const stored = await storeMediaSource(file, `stories/${actor}`, undefined, file.type);
    if (!stored.storagePath) throw new Error('Story media could not be stored.');

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await getSupabaseClient()
      .from('stories')
      .insert({
        author_profile_id: actor,
        media_type: mediaType,
        storage_path: stored.storagePath,
        caption: caption.trim().slice(0, 160),
        expires_at: expiresAt,
        music_track_id: music?.trackId ?? null,
        music_name: music?.name ?? null,
        music_artist: music?.artist ?? null,
        music_image: music?.image ?? null,
        music_start_seconds: Math.max(0, Math.floor(music?.startSeconds ?? 0)),
        music_clip_seconds: music?.clipSeconds ?? 30,
      })
      .select('*')
      .single();

    if (error) {
      await removeMediaPaths([stored.storagePath]).catch(() => undefined);
      throw error;
    }

    const row = data as StoryRow;
    const story: Story = {
      id: row.id,
      authorProfileId: row.author_profile_id,
      mediaType: row.media_type,
      storagePath: row.storage_path,
      src: await resolveMediaSource(row.storage_path, null),
      caption: row.caption ?? '',
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      musicTrackId: row.music_track_id ?? undefined,
      musicName: row.music_name ?? undefined,
      musicArtist: row.music_artist ?? undefined,
      musicImage: row.music_image ?? undefined,
      musicStartSeconds: row.music_start_seconds ?? 0,
      musicClipSeconds: row.music_clip_seconds === 15 ? 15 : 30,
    };
    this.stories = [story, ...this.stories.filter(item => item.id !== story.id)];
    return structuredClone(story);
  }

  async deleteStory(id: string, actor: number): Promise<boolean> {
    const existing = this.stories.find(story => story.id === id);
    if (!existing || existing.authorProfileId !== actor) return false;

    const { data, error } = await getSupabaseClient()
      .from('stories')
      .delete()
      .eq('id', id)
      .eq('author_profile_id', actor)
      .select('id');
    if (error) throw error;
    if (!data?.length) return false;

    await removeMediaPaths([existing.storagePath]).catch(() => undefined);
    this.stories = this.stories.filter(story => story.id !== id);
    return true;
  }
}

export const storiesService = new SupabaseStoriesService();
