import { DEFAULT_SNAPSHOTS, INITIAL_CHAPTERS } from '../data/initialData';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from '../lib/supabase';
import type { AudioItem, Chapter, ChapterPhoto, Snapshot } from '../types/journal';
import { canManageStoryContent } from '../utils/storyOwnership';
import { removeMediaPaths, resolveMediaSource, storeMediaSource } from './supabaseMedia';

type Row = Record<string, any>;

export class SupabaseStoryService {
  private chapters: Chapter[] = [];
  private snapshots: Snapshot[] = [];
  private listeners = new Set<() => void>();
  private realtimeCleanup: (() => void) | null = null;
  private loadSequence = 0;
  private appliedLoad = 0;

  constructor(private readonly client: () => SupabaseClient = getSupabaseClient) {}

  getChapters(): Chapter[] { return structuredClone(this.chapters); }
  getSnapshots(): Snapshot[] { return structuredClone(this.snapshots); }
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }
  private notify(): void { this.listeners.forEach(listener => listener()); }

  async load(): Promise<void> {
    const request = ++this.loadSequence;
    const db = this.client();
    const results = await Promise.all([
      db.from('chapters').select('*').order('id', { ascending: true }), db.from('chapter_media').select('*'), db.from('snapshots').select('*'),
    ]);
    for (const result of results) if (result.error) throw result.error;
    const [chapterRows, mediaRows, snapshotRows] = results.map(result => (result.data ?? []) as Row[]);
    const mediaByChapter = new Map<number, Row[]>();
    for (const row of mediaRows) {
      const id = Number(row.chapter_id);
      mediaByChapter.set(id, [...(mediaByChapter.get(id) ?? []), row]);
    }
    const chapters = await Promise.all(chapterRows.map(async row => {
      const rows = (mediaByChapter.get(Number(row.id)) ?? []).sort((a, b) => a.sort_index - b.sort_index);
      const images: ChapterPhoto[] = await Promise.all(rows.filter(item => item.media_type === 'image').map(async item => ({
        id: item.id, mediaId: item.id, src: await resolveMediaSource(item.storage_path, item.static_src),
        caption: item.caption, isCover: item.is_cover, storagePath: item.storage_path ?? undefined,
      })));
      const audios: AudioItem[] = await Promise.all(rows.filter(item => item.media_type === 'audio').map(async item => ({
        mediaId: item.id, src: await resolveMediaSource(item.storage_path, item.static_src),
        name: item.original_name ?? 'Audio note', duration: item.duration ?? undefined,
        authorProfileId: item.author_profile_id ?? undefined, storagePath: item.storage_path ?? undefined,
      })));
      const coverIndex = Number(row.cover_index ?? 0);
      return {
        id: Number(row.id), authorProfileId: row.author_profile_id ?? undefined,
        title: row.title, subtitle: row.subtitle, body: row.body, images,
        image: images[coverIndex]?.src ?? images[0]?.src, coverIndex,
        audio: audios[0] ?? null, audios, date: row.story_date ?? undefined,
        isCustom: Boolean(row.is_custom), updatedAt: row.updated_at,
      } satisfies Chapter;
    }));
    chapters.sort((a, b) => a.id - b.id);
    const snapshots = await Promise.all(snapshotRows.map(async row => ({
      id: row.id, authorProfileId: row.author_profile_id ?? undefined,
      image: await resolveMediaSource(row.storage_path, row.static_src),
      storagePath: row.storage_path ?? undefined, caption: row.caption,
      tilt: row.tilt, delay: row.animation_delay, isCustom: Boolean(row.is_custom),
      updatedAt: row.updated_at,
    } satisfies Snapshot)));
    if (request < this.appliedLoad) return;
    this.appliedLoad = request;
    this.chapters = chapters;
    this.snapshots = snapshots.sort((a, b) => a.id.localeCompare(b.id));
    this.notify();
  }

  private async saveChapterMedia(id: number, actor: number | null, chapter: Chapter): Promise<void> {
    const db = this.client();
    const oldResult = await db.from('chapter_media').select('*').eq('chapter_id', id);
    if (oldResult.error) throw oldResult.error;
    const oldRows = (oldResult.data ?? []) as Row[];
    const oldById = new Map(oldRows.map(row => [row.id as string, row]));
    const rows: Row[] = [];
    const uploaded: string[] = [];
    let databaseChanged = false;
    try {
      const photos = chapter.images?.length ? chapter.images : (chapter.image ? [{ id: crypto.randomUUID(), src: chapter.image, isCover: true }] : []);
      for (const [index, photo] of photos.entries()) {
        const old = photo.mediaId ? oldById.get(photo.mediaId) : undefined;
        if (photo.storagePath && !old) throw new Error('Chapter photo does not belong to this chapter.');
        const source = await storeMediaSource(photo.src, `chapters/${id}`, old?.storage_path);
        if (source.uploadedPath) uploaded.push(source.uploadedPath);
        rows.push({ id: old?.id ?? crypto.randomUUID(), chapter_id: id, author_profile_id: old ? old.author_profile_id : actor,
          media_type: 'image', storage_path: source.storagePath, static_src: source.staticSrc,
          mime_type: source.mimeType ?? old?.mime_type ?? null, sort_index: index,
          caption: photo.caption ?? '', is_cover: Boolean(photo.isCover), original_name: null, duration: null });
      }
      const audioItems = chapter.audios?.length ? chapter.audios : (chapter.audio ? [chapter.audio] : []);
      for (const [index, audio] of audioItems.entries()) {
        const old = audio.mediaId ? oldById.get(audio.mediaId) : undefined;
        if (audio.storagePath && !old) throw new Error('Chapter audio does not belong to this chapter.');
        const source = await storeMediaSource(audio.blob ?? audio.src, `chapters/${id}`, old?.storage_path, audio.mimeType);
        if (source.uploadedPath) uploaded.push(source.uploadedPath);
        rows.push({ id: old?.id ?? crypto.randomUUID(), chapter_id: id, author_profile_id: old ? old.author_profile_id : actor,
          media_type: 'audio', storage_path: source.storagePath, static_src: source.staticSrc,
          mime_type: source.mimeType ?? old?.mime_type ?? null, sort_index: photos.length + index,
          caption: '', is_cover: false, original_name: audio.name, duration: audio.duration ?? null });
      }
      if (rows.length) {
        const result = await db.from('chapter_media').upsert(rows, { onConflict: 'id' });
        if (result.error) throw result.error;
        databaseChanged = true;
      }
      const retained = new Set(rows.map(row => row.id));
      const removed = oldRows.filter(row => !retained.has(row.id));
      if (removed.length) {
        const result = await db.from('chapter_media').delete().in('id', removed.map(row => row.id));
        if (result.error) throw result.error;
      }
      const unused = oldRows.filter(row => !retained.has(row.id) || rows.some(next => next.id === row.id && next.storage_path !== row.storage_path));
      void removeMediaPaths(unused.map(row => row.storage_path)).catch(error => console.warn('Old chapter media cleanup failed:', error));
    } catch (error) {
      if (!databaseChanged) void removeMediaPaths(uploaded).catch(cleanupError => console.warn('New chapter media cleanup failed:', cleanupError));
      throw error;
    }
  }

  async addChapter(data: Omit<Chapter, 'id'>, actor: number): Promise<Chapter> {
    const db = this.client();
    const result = await db.from('chapters').insert({
      author_profile_id: actor, title: data.title, subtitle: data.subtitle, body: data.body,
      cover_index: data.coverIndex ?? 0, story_date: data.date ?? null, is_custom: true,
    }).select('id').single();
    if (result.error || !result.data) throw result.error ?? new Error('Chapter could not be saved.');
    const id = Number(result.data.id);
    try { await this.saveChapterMedia(id, actor, { ...data, id }); }
    catch (error) { await db.from('chapters').delete().eq('id', id); throw error; }
    await this.load();
    return this.getChapters().find(item => item.id === id)!;
  }

  async updateChapter(chapter: Chapter, actor: number, original?: Chapter): Promise<Chapter | null> {
    const existing = this.chapters.find(item => item.id === chapter.id);
    if (!existing || !canManageStoryContent(existing.authorProfileId, actor)) return null;
    if (original?.updatedAt && original.updatedAt !== existing.updatedAt) throw new Error('Chapter changed on another device. Reopen it before editing.');
    const db = this.client();
    let query = db.from('chapters').update({ author_profile_id: actor, title: chapter.title, subtitle: chapter.subtitle,
      body: chapter.body, cover_index: chapter.coverIndex ?? 0, story_date: chapter.date ?? null,
    }).eq('id', chapter.id);
    query = existing.authorProfileId === undefined ? query.is('author_profile_id', null) : query.eq('author_profile_id', actor);
    if (original?.updatedAt) query = query.eq('updated_at', original.updatedAt);
    const result = await query.select('id');
    if (result.error) throw result.error;
    if (!result.data?.length) throw new Error('Chapter changed on another device. Reopen it before editing.');
    await this.saveChapterMedia(chapter.id, actor, chapter);
    await this.load();
    return this.getChapters().find(item => item.id === chapter.id) ?? null;
  }

  async deleteChapter(id: number, actor: number, original?: Chapter): Promise<boolean> {
    const existing = this.chapters.find(item => item.id === id);
    if (!existing || !canManageStoryContent(existing.authorProfileId, actor)) return false;
    const db = this.client();
    const media = await db.from('chapter_media').select('storage_path').eq('chapter_id', id);
    if (media.error) throw media.error;
    let query = db.from('chapters').delete().eq('id', id);
    query = existing.authorProfileId === undefined ? query.is('author_profile_id', null) : query.eq('author_profile_id', actor);
    if (original?.updatedAt) query = query.eq('updated_at', original.updatedAt);
    const result = await query.select('id');
    if (result.error) throw result.error;
    if (!result.data?.length) return false;
    await this.load();
    void removeMediaPaths((media.data ?? []).map(row => row.storage_path)).catch(error => console.warn('Deleted chapter media cleanup failed:', error));
    return true;
  }

  async addSnapshot(data: Snapshot, actor: number): Promise<Snapshot | null> {
    if (data.authorProfileId !== undefined && data.authorProfileId !== actor) return null;
    const source = await storeMediaSource(data.image, `snapshots/${data.id}`);
    const result = await this.client().from('snapshots').insert({ id: data.id, author_profile_id: actor,
      storage_path: source.storagePath, static_src: source.staticSrc, caption: data.caption,
      tilt: data.tilt, animation_delay: data.delay, is_custom: true,
    }).select('id');
    if (result.error || !result.data?.length) {
      if (source.uploadedPath) void removeMediaPaths([source.uploadedPath]);
      throw result.error ?? new Error('Snapshot could not be saved.');
    }
    await this.load();
    return this.getSnapshots().find(item => item.id === data.id) ?? null;
  }

  async updateSnapshot(data: Snapshot, actor: number, original?: Snapshot): Promise<Snapshot | null> {
    const existing = this.snapshots.find(item => item.id === data.id);
    if (!existing || !canManageStoryContent(existing.authorProfileId, actor)) return null;
    // Signed URLs rotate on reload; the Storage path is the stable media identity.
    const changedImage = data.image !== existing.image &&
      (data.image === '' || data.image.startsWith('data:') || !data.storagePath || data.storagePath !== existing.storagePath);
    const source = changedImage ? await storeMediaSource(data.image, `snapshots/${data.id}`) : null;
    const changes: Row = { author_profile_id: actor, caption: data.caption, tilt: data.tilt, animation_delay: data.delay };
    if (source) { changes.storage_path = source.storagePath; changes.static_src = source.staticSrc; }
    let query = this.client().from('snapshots').update(changes).eq('id', data.id);
    query = existing.authorProfileId === undefined ? query.is('author_profile_id', null) : query.eq('author_profile_id', actor);
    if (original?.updatedAt) query = query.eq('updated_at', original.updatedAt);
    const result = await query.select('id');
    if (result.error || !result.data?.length) {
      if (source?.uploadedPath) void removeMediaPaths([source.uploadedPath]);
      throw result.error ?? new Error('Snapshot changed on another device. Reopen it before editing.');
    }
    await this.load();
    if (source && existing.storagePath) void removeMediaPaths([existing.storagePath]).catch(error => console.warn('Old snapshot media cleanup failed:', error));
    return this.getSnapshots().find(item => item.id === data.id) ?? null;
  }

  async deleteSnapshot(id: string, actor: number, original?: Snapshot): Promise<boolean> {
    const existing = this.snapshots.find(item => item.id === id);
    if (!existing || !canManageStoryContent(existing.authorProfileId, actor)) return false;
    let query = this.client().from('snapshots').delete().eq('id', id);
    query = existing.authorProfileId === undefined ? query.is('author_profile_id', null) : query.eq('author_profile_id', actor);
    if (original?.updatedAt) query = query.eq('updated_at', original.updatedAt);
    const result = await query.select('id');
    if (result.error) throw result.error;
    if (!result.data?.length) return false;
    await this.load();
    if (existing.storagePath) void removeMediaPaths([existing.storagePath]).catch(error => console.warn('Deleted snapshot media cleanup failed:', error));
    return true;
  }

  async restoreDefaultSnapshots(): Promise<boolean> {
    if (this.snapshots.length) return false;
    const result = await this.client().from('snapshots').upsert(DEFAULT_SNAPSHOTS.map(item => ({
      id: item.id, author_profile_id: null, static_src: item.image, caption: item.caption,
      tilt: item.tilt, animation_delay: item.delay, is_custom: false,
    })), { onConflict: 'id', ignoreDuplicates: true });
    if (result.error) throw result.error;
    await this.load();
    return true;
  }

  async importLocalData(): Promise<void> {
    // Read only legacy browser keys. Never delete them; retry safely after interruption.
    for (const [key, kind] of [['sakura_chapters', 'chapter'], ['sakura_snapshots_custom', 'snapshot']] as const) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      let items: unknown;
      try { items = JSON.parse(raw); } catch { continue; }
      if (!Array.isArray(items)) continue;
      for (const value of items) {
        if (!value || typeof value !== 'object') continue;
        if (kind === 'chapter') {
          const item = value as Chapter;
          if (item.id <= INITIAL_CHAPTERS.length && !item.isCustom) continue;
          const bytes = new TextEncoder().encode(JSON.stringify(item));
          const digest = await crypto.subtle.digest('SHA-256', bytes);
          const fingerprint = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
          const importKey = `legacy-browser-chapter-${item.id}-${fingerprint}`;
          const existing = await this.client().from('chapters').select('id').eq('import_key', importKey).maybeSingle();
          if (existing.error) throw existing.error;
          if (existing.data) {
            const media = await this.client().from('chapter_media').select('id').eq('chapter_id', existing.data.id);
            if (media.error) throw media.error;
            const expectedMedia = (item.images?.length || (item.image ? 1 : 0)) +
              (item.audios?.length || (item.audio ? 1 : 0));
            if ((media.data?.length ?? 0) < expectedMedia) {
              const author = item.authorProfileId === 0 || item.authorProfileId === 1 ? item.authorProfileId : null;
              await this.saveChapterMedia(Number(existing.data.id), author, item);
            }
            continue;
          }
          const author = item.authorProfileId === 0 || item.authorProfileId === 1 ? item.authorProfileId : null;
          const result = await this.client().from('chapters').insert({ import_key: importKey,
            author_profile_id: author, title: item.title, subtitle: item.subtitle ?? '', body: item.body ?? '',
            cover_index: item.coverIndex ?? 0, story_date: item.date ?? null, is_custom: Boolean(item.isCustom),
          }).select('id').single();
          if (result.error) { if (result.error.code === '23505') continue; throw result.error; }
          await this.saveChapterMedia(Number(result.data.id), author, item);
        } else {
          const item = value as Snapshot;
          if (DEFAULT_SNAPSHOTS.some(defaultItem => defaultItem.id === item.id)) continue;
          const existing = await this.client().from('snapshots').select('id').eq('id', item.id).maybeSingle();
          if (existing.error) throw existing.error;
          if (existing.data) continue;
          const author = item.authorProfileId === 0 || item.authorProfileId === 1 ? item.authorProfileId : null;
          const source = await storeMediaSource(item.image ?? '', `snapshots/${item.id}`);
          const result = await this.client().from('snapshots').insert({ id: item.id,
            author_profile_id: author, storage_path: source.storagePath, static_src: source.staticSrc,
            caption: item.caption, tilt: item.tilt, animation_delay: item.delay, is_custom: Boolean(item.isCustom),
          });
          if (result.error && source.uploadedPath) await removeMediaPaths([source.uploadedPath]);
          if (result.error && result.error.code !== '23505') throw result.error;
        }
      }
    }
    await this.load();
  }

  startRealtime(): () => void {
    if (this.realtimeCleanup) return this.realtimeCleanup;
    const db = this.client();
    const refresh = () => { void this.load().catch(error => console.error('Story refresh failed:', error)); };
    const channel = db.channel('sakura-chapter-snapshot-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chapters' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'snapshots' }, refresh)
      .subscribe();
    const timer = globalThis.setInterval(refresh, 30000);
    this.realtimeCleanup = () => { globalThis.clearInterval(timer); void db.removeChannel(channel); this.realtimeCleanup = null; };
    return this.realtimeCleanup;
  }
}

export const storyService = new SupabaseStoryService();
