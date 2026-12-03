import { INITIAL_PROFILES } from '../data/initialData';
import { getSupabaseClient } from '../lib/supabase';
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { AudioItem, CommentItem, MediaItem, Post, Profile } from '../types/journal';
import { removeMediaPaths, resolveMediaSource, storeMediaSource } from './supabaseMedia';

type Row = Record<string, any>;

function findComment(items: CommentItem[], id: number): CommentItem | undefined {
  for (const item of items) {
    if (item.id === id) return item;
    const nested = findComment(item.replies ?? [], id);
    if (nested) return nested;
  }
}

export class SupabaseJournalService {
  constructor(private readonly getDb: () => SupabaseClient = getSupabaseClient) {}
  private posts: Post[] = [];
  private profiles: Profile[] = structuredClone(INITIAL_PROFILES);
  private listeners = new Set<() => void>();
  private realtimeCleanup: (() => void) | null = null;
  private realtimeChannel: RealtimeChannel | null = null;
  private realtimeOnChange: (() => void) | null = null;
  private subscribedPostIds = '';
  private loadSequence = 0;
  private appliedLoad = 0;

  getProfiles(): Profile[] { return structuredClone(this.profiles); }
  getPosts(actor: number): Post[] {
    return structuredClone(this.posts.filter(post => post.status === 'published' || post.authorProfileId === actor));
  }
  getPostById(id: number, actor: number): Post | undefined {
    const post = this.posts.find(item => item.id === id && (item.status === 'published' || item.authorProfileId === actor));
    return post ? structuredClone(post) : undefined;
  }
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }
  private notify(): void { this.listeners.forEach(listener => listener()); }

  async load(): Promise<void> {
    const request = ++this.loadSequence;
    const db = this.getDb();
    const results = await Promise.all([
      db.from('profiles').select('*'),
      db.from('journal_posts').select('*'),
      db.from('post_media').select('*'),
      db.from('post_likes').select('*'),
      db.from('post_bookmarks').select('*'),
      db.from('comments').select('*'),
    ]);
    for (const result of results) if (result.error) throw result.error;
    const [profileRows, postRows, mediaRows, likeRows, bookmarkRows, commentRows] = results.map(result => (result.data ?? []) as Row[]);

    const profiles = await Promise.all(profileRows.map(async row => ({
      id: Number(row.id),
      name: row.display_name,
      bio: row.bio,
      avatar: await resolveMediaSource(row.avatar_path, row.avatar_static_src),
      avatarStoragePath: row.avatar_path ?? undefined,
    } satisfies Profile)));

    const mediaByPost = new Map<number, MediaItem[]>();
    const audioByPost = new Map<number, AudioItem>();
    await Promise.all(mediaRows.map(async row => {
      const src = await resolveMediaSource(row.storage_path, row.static_src);
      const postId = Number(row.post_id);
      if (row.media_type === 'audio') {
        audioByPost.set(postId, {
          src, name: row.original_name ?? 'Audio note', duration: row.duration ?? undefined,
          authorProfileId: Number(row.author_profile_id), mediaId: row.id,
          storagePath: row.storage_path ?? undefined,
        });
      } else {
        const items = mediaByPost.get(postId) ?? [];
        items.push({ src, caption: row.caption ?? '', kind: row.media_type,
          authorProfileId: Number(row.author_profile_id), mediaId: row.id,
          storagePath: row.storage_path ?? undefined,
          sortIndex: Number(row.sort_index),
        } as MediaItem & { sortIndex: number });
        mediaByPost.set(postId, items);
      }
    }));
    for (const items of mediaByPost.values()) {
      items.sort((a, b) => Number((a as MediaItem & { sortIndex: number }).sortIndex) - Number((b as MediaItem & { sortIndex: number }).sortIndex));
      items.forEach(item => { delete (item as MediaItem & { sortIndex?: number }).sortIndex; });
    }

    const commentsByPost = new Map<number, CommentItem[]>();
    const commentMap = new Map<number, CommentItem>();
    const sortedComments = [...commentRows].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
    await Promise.all(sortedComments.map(async row => {
      commentMap.set(Number(row.id), {
        id: Number(row.id), owner: Number(row.author_profile_id), authorProfileId: Number(row.author_profile_id),
        text: row.text, date: row.created_at, deleted: Boolean(row.deleted),
        media: row.image_path ? await resolveMediaSource(row.image_path, null) : null,
        mediaPath: row.image_path ?? undefined,
        audio: row.audio_path ? {
          src: await resolveMediaSource(row.audio_path, null), name: row.audio_name ?? 'Audio note',
          duration: row.audio_duration ?? undefined, authorProfileId: Number(row.author_profile_id),
          storagePath: row.audio_path,
        } : null,
        replies: [],
      });
    }));
    for (const row of sortedComments) {
      const comment = commentMap.get(Number(row.id))!;
      const parent = row.parent_comment_id ? commentMap.get(Number(row.parent_comment_id)) : undefined;
      if (parent) parent.replies!.push(comment);
      else {
        const items = commentsByPost.get(Number(row.post_id)) ?? [];
        items.push(comment);
        commentsByPost.set(Number(row.post_id), items);
      }
    }
    const likesByPost = new Map<number, number[]>();
    const bookmarksByPost = new Map<number, number[]>();
    for (const row of likeRows) likesByPost.set(Number(row.post_id), [...(likesByPost.get(Number(row.post_id)) ?? []), Number(row.profile_id)]);
    for (const row of bookmarkRows) bookmarksByPost.set(Number(row.post_id), [...(bookmarksByPost.get(Number(row.post_id)) ?? []), Number(row.profile_id)]);

    if (request < this.appliedLoad) return;
    this.appliedLoad = request;
    this.profiles = profiles.sort((a, b) => a.id - b.id);
    this.posts = postRows.map(row => ({
      id: Number(row.id), owner: Number(row.author_profile_id), authorProfileId: Number(row.author_profile_id),
      title: row.title, body: row.body, date: row.created_at, status: row.status,
      media: mediaByPost.get(Number(row.id)) ?? [], audio: audioByPost.get(Number(row.id)) ?? null,
      likedBy: likesByPost.get(Number(row.id)) ?? [], bookmarks: bookmarksByPost.get(Number(row.id)) ?? [],
      comments: commentsByPost.get(Number(row.id)) ?? [],
    })).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    this.notify();
    this.configureRealtime();
  }

  private async savePostMedia(postId: number, actor: number, media: MediaItem[], audio?: AudioItem | null): Promise<void> {
    const db = this.getDb();
    const oldResult = await db.from('post_media').select('*').eq('post_id', postId);
    if (oldResult.error) throw oldResult.error;
    const oldRows = (oldResult.data ?? []) as Row[];
    const oldById = new Map(oldRows.map(row => [row.id as string, row]));
    const uploaded: string[] = [];
    const rows: Row[] = [];
    let databaseChanged = false;
    try {
      for (const [index, item] of media.entries()) {
        const old = item.mediaId ? oldById.get(item.mediaId) : undefined;
        if (item.storagePath && !old) throw new Error('Media does not belong to this post.');
        const stored = await storeMediaSource(item.src, `posts/${postId}`, old?.storage_path);
        if (stored.uploadedPath) uploaded.push(stored.uploadedPath);
        rows.push({ id: old?.id ?? crypto.randomUUID(), post_id: postId, author_profile_id: actor,
          media_type: item.kind === 'video' ? 'video' : 'image', storage_path: stored.storagePath,
          static_src: stored.staticSrc, mime_type: stored.mimeType ?? old?.mime_type ?? null,
          sort_index: index, caption: item.caption ?? '', original_name: null, duration: null });
      }
      if (audio) {
        const old = audio.mediaId ? oldById.get(audio.mediaId) : undefined;
        if (audio.storagePath && !old) throw new Error('Audio does not belong to this post.');
        const stored = await storeMediaSource(audio.blob ?? audio.src, `posts/${postId}`, old?.storage_path, audio.mimeType);
        if (stored.uploadedPath) uploaded.push(stored.uploadedPath);
        rows.push({ id: old?.id ?? crypto.randomUUID(), post_id: postId, author_profile_id: actor,
          media_type: 'audio', storage_path: stored.storagePath, static_src: stored.staticSrc,
          mime_type: stored.mimeType ?? old?.mime_type ?? null, sort_index: media.length,
          caption: '', original_name: audio.name, duration: audio.duration ?? null });
      }
      if (rows.length) {
        const result = await db.from('post_media').upsert(rows, { onConflict: 'id' });
        if (result.error) throw result.error;
        databaseChanged = true;
      }
      const retained = new Set(rows.map(row => row.id));
      const removed = oldRows.filter(row => !retained.has(row.id));
      if (removed.length) {
        const result = await db.from('post_media').delete().in('id', removed.map(row => row.id));
        if (result.error) throw result.error;
      }
      const replacedPaths = oldRows.filter(row => !retained.has(row.id) || rows.some(next => next.id === row.id && next.storage_path !== row.storage_path)).map(row => row.storage_path);
      if (replacedPaths.length) void removeMediaPaths(replacedPaths).catch(error => console.warn('Old post media could not be removed:', error));
    } catch (error) {
      if (!databaseChanged && uploaded.length) void removeMediaPaths(uploaded).catch(cleanupError => console.warn('New post media cleanup failed:', cleanupError));
      throw error;
    }
  }

  async savePost(data: { id?: number; owner: number; title: string; body: string; status: 'draft' | 'published'; media: MediaItem[]; audio?: AudioItem | null }, actor: number): Promise<Post> {
    if (data.owner !== actor) throw new Error('Cannot save a post for another profile.');
    const db = this.getDb();
    const existing = data.id ? this.posts.find(post => post.id === data.id) : undefined;
    if (data.id && (!existing || existing.authorProfileId !== actor)) throw new Error('Post not found or owned by another profile.');
    const payload = { title: data.title, body: data.body, status: data.status,
      published_at: data.status === 'published' ? new Date().toISOString() : null };
    const result = data.id
      ? await db.from('journal_posts').update(payload).eq('id', data.id).eq('author_profile_id', actor).select('id').single()
      : await db.from('journal_posts').insert({ ...payload, author_profile_id: actor }).select('id').single();
    if (result.error || !result.data) throw result.error ?? new Error('Post could not be saved.');
    const id = Number(result.data.id);
    try {
      await this.savePostMedia(id, actor, data.media, data.audio);
    } catch (error) {
      if (!data.id) await db.from('journal_posts').delete().eq('id', id);
      else if (existing) await db.from('journal_posts').update({ title: existing.title, body: existing.body, status: existing.status,
        published_at: existing.status === 'published' ? existing.date : null }).eq('id', id);
      throw error;
    }
    await this.load();
    const saved = this.getPostById(id, actor);
    if (!saved) throw new Error('Saved post could not be reloaded.');
    return saved;
  }

  async deletePost(id: number, actor: number): Promise<boolean> {
    const post = this.posts.find(item => item.id === id);
    if (!post || post.authorProfileId !== actor) return false;
    const db = this.getDb();
    const media = await db.from('post_media').select('storage_path').eq('post_id', id);
    if (media.error) throw media.error;
    const result = await db.from('journal_posts').delete().eq('id', id).eq('author_profile_id', actor).select('id');
    if (result.error) throw result.error;
    if (!result.data?.length) return false;
    await this.load();
    void removeMediaPaths((media.data ?? []).map(row => row.storage_path)).catch(error => console.warn('Deleted post media cleanup failed:', error));
    return true;
  }

  async toggleLike(postId: number, actor: number): Promise<{ liked: boolean; count: number }> {
    const post = this.posts.find(item => item.id === postId);
    if (!post || post.status !== 'published') throw new Error('Published post not found.');
    const db = this.getDb();
    const wasLiked = post.likedBy.includes(actor);
    const result = wasLiked
      ? await db.from('post_likes').delete().eq('post_id', postId).eq('profile_id', actor)
      : await db.from('post_likes').insert({ post_id: postId, profile_id: actor });
    if (result.error && result.error.code !== '23505') throw result.error;
    await this.load();
    const refreshed = this.posts.find(item => item.id === postId)!;
    return { liked: refreshed.likedBy.includes(actor), count: refreshed.likedBy.length };
  }

  async toggleBookmark(postId: number, actor: number): Promise<boolean> {
    const post = this.posts.find(item => item.id === postId);
    if (!post || post.status !== 'published') throw new Error('Published post not found.');
    const db = this.getDb();
    const wasSaved = post.bookmarks.includes(actor);
    const result = wasSaved
      ? await db.from('post_bookmarks').delete().eq('post_id', postId).eq('profile_id', actor)
      : await db.from('post_bookmarks').insert({ post_id: postId, profile_id: actor });
    if (result.error && result.error.code !== '23505') throw result.error;
    await this.load();
    return Boolean(this.posts.find(item => item.id === postId)?.bookmarks.includes(actor));
  }

  async addComment(postId: number, actor: number, text: string, media?: string | null, audio?: AudioItem | null, replyToId?: number | null): Promise<CommentItem> {
    const post = this.posts.find(item => item.id === postId);
    if (!post || (post.status !== 'published' && post.authorProfileId !== actor)) throw new Error('Post not available.');
    if (replyToId && !findComment(post.comments, replyToId)) throw new Error('Reply target not found.');
    const uploaded: string[] = [];
    let persisted = false;
    try {
      const image = media ? await storeMediaSource(media, `comments/${postId}`) : null;
      if (image?.uploadedPath) uploaded.push(image.uploadedPath);
      const sound = audio ? await storeMediaSource(audio.blob ?? audio.src, `comments/${postId}`, audio.storagePath, audio.mimeType) : null;
      if (sound?.uploadedPath) uploaded.push(sound.uploadedPath);
      const result = await this.getDb().from('comments').insert({
        post_id: postId, author_profile_id: actor, parent_comment_id: replyToId ?? null,
        text, image_path: image?.storagePath ?? null, audio_path: sound?.storagePath ?? null,
        audio_name: audio?.name ?? null, audio_duration: audio?.duration ?? null,
      }).select('id').single();
      if (result.error || !result.data) throw result.error ?? new Error('Comment could not be saved.');
      persisted = true;
      await this.load();
      return findComment(this.posts.find(item => item.id === postId)?.comments ?? [], Number(result.data.id))!;
    } catch (error) {
      if (!persisted && uploaded.length) void removeMediaPaths(uploaded).catch(cleanupError => console.warn('Comment media cleanup failed:', cleanupError));
      throw error;
    }
  }

  async updateComment(postId: number, commentId: number, actor: number, text: string, media?: string | null, audio?: AudioItem | null): Promise<boolean> {
    const comment = findComment(this.posts.find(item => item.id === postId)?.comments ?? [], commentId);
    if (!comment || comment.authorProfileId !== actor || comment.deleted) return false;
    const uploaded: string[] = [];
    let updated = false;
    try {
    const image = media === undefined ? null : media ? await storeMediaSource(media, `comments/${postId}`, comment.mediaPath) : null;
    if (image?.uploadedPath) uploaded.push(image.uploadedPath);
    const sound = audio === undefined ? null : audio ? await storeMediaSource(audio.blob ?? audio.src, `comments/${postId}`, audio.storagePath, audio.mimeType) : null;
    if (sound?.uploadedPath) uploaded.push(sound.uploadedPath);
    const changes: Row = { text };
    if (media !== undefined) changes.image_path = image?.storagePath ?? null;
    if (audio !== undefined) {
      changes.audio_path = sound?.storagePath ?? null;
      changes.audio_name = audio?.name ?? null;
      changes.audio_duration = audio?.duration ?? null;
    }
    const result = await this.getDb().from('comments').update(changes).eq('id', commentId).eq('author_profile_id', actor).select('id');
    if (result.error) throw result.error;
    if (!result.data?.length) {
      await removeMediaPaths(uploaded);
      return false;
    }
    updated = true;
    await this.load();
    const oldPaths = [media !== undefined && image?.storagePath !== comment.mediaPath ? comment.mediaPath : null,
      audio !== undefined && sound?.storagePath !== comment.audio?.storagePath ? comment.audio?.storagePath : null];
    void removeMediaPaths(oldPaths).catch(error => console.warn('Old comment media cleanup failed:', error));
    return true;
    } catch (error) {
      if (!updated) void removeMediaPaths(uploaded).catch(cleanupError => console.warn('Comment media cleanup failed:', cleanupError));
      throw error;
    }
  }

  async deleteComment(postId: number, commentId: number, actor: number): Promise<boolean> {
    const comment = findComment(this.posts.find(item => item.id === postId)?.comments ?? [], commentId);
    if (!comment || comment.authorProfileId !== actor || comment.deleted) return false;
    const db = this.getDb();
    const result = comment.replies?.length
      ? await db.from('comments').update({ text: 'Comment deleted', image_path: null, audio_path: null,
        audio_name: null, audio_duration: null, deleted: true }).eq('id', commentId).eq('author_profile_id', actor).select('id')
      : await db.from('comments').delete().eq('id', commentId).eq('author_profile_id', actor).select('id');
    if (result.error) throw result.error;
    if (!result.data?.length) return false;
    await this.load();
    void removeMediaPaths([comment.mediaPath, comment.audio?.storagePath]).catch(error => console.warn('Deleted comment media cleanup failed:', error));
    return true;
  }

  async updateProfile(id: number, data: Partial<Profile>): Promise<Profile> {
    const old = this.profiles.find(profile => profile.id === id);
    if (!old) throw new Error('Profile not found.');
    const changes: Row = {};
    if (data.name !== undefined) changes.display_name = data.name;
    if (data.bio !== undefined) changes.bio = data.bio;
    let uploadedPath: string | undefined;
    if (data.avatar?.startsWith('data:')) {
      const stored = await storeMediaSource(data.avatar, `profiles/${id}`);
      changes.avatar_path = stored.storagePath;
      uploadedPath = stored.uploadedPath;
    }
    const result = await this.getDb().from('profiles').update(changes).eq('id', id).select('id');
    if (result.error || !result.data?.length) {
      if (uploadedPath) void removeMediaPaths([uploadedPath]).catch(error => console.warn('Profile media cleanup failed:', error));
      throw result.error ?? new Error('Profile could not be updated.');
    }
    await this.load();
    if (old.avatarStoragePath && uploadedPath) void removeMediaPaths([old.avatarStoragePath]).catch(error => console.warn('Old avatar cleanup failed:', error));
    return this.getProfiles().find(profile => profile.id === id)!;
  }

  private configureRealtime(): void {
    if (!this.realtimeOnChange) return;
    const ids = this.posts.filter(post => post.status === 'published').map(post => post.id).sort((a, b) => a - b);
    const key = ids.join(',');
    if (this.realtimeChannel && key === this.subscribedPostIds) return;
    const db = this.getDb();
    if (this.realtimeChannel) void db.removeChannel(this.realtimeChannel);
    const refresh = () => { void this.load().then(() => this.realtimeOnChange?.()).catch(error => console.error('Journal refresh failed:', error)); };
    let channel = db.channel('sakura-journal-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'journal_posts', filter: 'status=eq.published' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'post_likes' }, refresh);
    // Filter on published post IDs so draft comment payloads never reach this subscription.
    for (let index = 0; index < ids.length; index += 100) {
      const filter = `post_id=in.(${ids.slice(index, index + 100).join(',')})`;
      channel = channel.on('postgres_changes', { event: '*', schema: 'public', table: 'comments', filter }, refresh);
    }
    this.subscribedPostIds = key;
    this.realtimeChannel = channel.subscribe();
  }

  startRealtime(onChange: () => void): () => void {
    if (this.realtimeCleanup) return this.realtimeCleanup;
    this.realtimeOnChange = onChange;
    this.configureRealtime();
    // Reconcile deletes and post media changes that may not match Realtime filters.
    const timer = globalThis.setInterval(() => {
      void this.load().then(onChange).catch(error => console.error('Journal refresh failed:', error));
    }, 30000);
    this.realtimeCleanup = () => {
      globalThis.clearInterval(timer);
      if (this.realtimeChannel) void this.getDb().removeChannel(this.realtimeChannel);
      this.realtimeChannel = null;
      this.realtimeOnChange = null;
      this.subscribedPostIds = '';
      this.realtimeCleanup = null;
    };
    return this.realtimeCleanup;
  }
}

export const journalService = new SupabaseJournalService();
