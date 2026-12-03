import { Post, Profile, CommentItem, MediaItem, AudioItem } from '../types/journal';
import { INITIAL_POSTS, INITIAL_PROFILES } from '../data/initialData';

/**
 * Journal Service abstraction layer.
 * 
 * DEVELOPMENT-ONLY PROTOTYPE MODE:
 * Stores state in memory with optional sessionStorage to persist edits during session.
 * 
 * FUTURE SUPABASE INTEGRATION (Planned for project: 'marketing-course'):
 * When ready, this module will be replaced with Supabase Client calls using:
 * - supabase.from('posts').select(...)
 * - supabase.from('posts').insert/update/delete(...)
 * - supabase.storage.from('journal-media').createSignedUrl(...)
 * Table RLS and Supabase Auth will enforce server-side security.
 * NEVER store real database secrets or service-role keys in this client bundle.
 */

export class JournalService {
  private posts: Post[];
  private profiles: Profile[];
  private uid: number = 20;

  constructor() {
    this.posts = JSON.parse(JSON.stringify(INITIAL_POSTS));
    this.profiles = JSON.parse(JSON.stringify(INITIAL_PROFILES));
  }

  public getProfiles(): Profile[] {
    return structuredClone(this.profiles);
  }

  public updateProfile(id: number, data: Partial<Profile>): Profile {
    const idx = this.profiles.findIndex(p => p.id === id);
    if (idx !== -1) {
      this.profiles[idx] = structuredClone({ ...this.profiles[idx], ...data, id });
      return structuredClone(this.profiles[idx]);
    }
    throw new Error('Profile not found');
  }

  public getPosts(actor: number): Post[] {
    return structuredClone(this.posts.filter(p => p.status === 'published' || p.authorProfileId === actor));
  }

  public getPostById(id: number, actor: number): Post | undefined {
    const post = this.posts.find(p => p.id === id && (p.status === 'published' || p.authorProfileId === actor));
    return post ? structuredClone(post) : undefined;
  }

  public savePost(postData: {
    id?: number;
    title: string;
    body: string;
    owner: number;
    status: 'published' | 'draft';
    media: MediaItem[];
    audio?: AudioItem | null;
    date?: string;
    likedBy?: number[];
    bookmarks?: number[];
    comments?: CommentItem[];
  }, actor: number): Post {
    if (postData.owner !== actor) throw new Error('Cannot save a post for another profile');
    if (postData.id) {
      const idx = this.posts.findIndex(p => p.id === postData.id);
      if (idx !== -1 && this.posts[idx].authorProfileId === actor) {
        this.posts[idx] = structuredClone({
          ...this.posts[idx],
          ...postData,
          id: postData.id,
          owner: actor,
          authorProfileId: actor,
          media: postData.media.map(m => ({ ...m, authorProfileId: actor })),
          audio: postData.audio ? { ...postData.audio, authorProfileId: actor } : postData.audio
        });
        return structuredClone(this.posts[idx]);
      }
      throw new Error('Post not found or owned by another profile');
    }
    const newPost: Post = structuredClone({
      ...postData,
      id: ++this.uid,
      authorProfileId: actor,
      media: postData.media.map(m => ({ ...m, authorProfileId: actor })),
      audio: postData.audio ? { ...postData.audio, authorProfileId: actor } : postData.audio,
      date: postData.date || new Date().toISOString(),
      likedBy: postData.likedBy || [],
      bookmarks: postData.bookmarks || [],
      comments: postData.comments || []
    });
    this.posts.unshift(newPost);
    return structuredClone(newPost);
  }

  public deletePost(id: number, user: number): boolean {
    const post = this.posts.find(p => p.id === id);
    if (post && post.authorProfileId === user) {
      this.posts = this.posts.filter(p => p.id !== id);
      return true;
    }
    return false;
  }

  public toggleLike(postId: number, userId: number): { liked: boolean; count: number } {
    const post = this.posts.find(p => p.id === postId);
    if (!post || post.status !== 'published') throw new Error('Published post not found');
    const idx = post.likedBy.indexOf(userId);
    let liked = false;
    if (idx >= 0) {
      post.likedBy.splice(idx, 1);
      liked = false;
    } else {
      post.likedBy.push(userId);
      liked = true;
    }
    return { liked, count: post.likedBy.length };
  }

  public toggleBookmark(postId: number, userId: number): boolean {
    const post = this.posts.find(p => p.id === postId);
    if (!post || post.status !== 'published') throw new Error('Published post not found');
    const idx = post.bookmarks.indexOf(userId);
    if (idx >= 0) {
      post.bookmarks.splice(idx, 1);
      return false;
    } else {
      post.bookmarks.push(userId);
      return true;
    }
  }

  public addComment(
    postId: number,
    user: number,
    text: string,
    media?: string | null,
    audio?: AudioItem | null,
    replyToId?: number | null
  ): CommentItem {
    const post = this.posts.find(p => p.id === postId);
    if (!post || (post.status !== 'published' && post.authorProfileId !== user)) throw new Error('Post not available');
    if (replyToId && !this.findComment(post.comments, replyToId)) throw new Error('Comment to reply to not found');

    const newComment: CommentItem = {
      id: ++this.uid,
      owner: user,
      authorProfileId: user,
      text,
      date: new Date().toISOString(),
      media: media || null,
      audio: audio ? structuredClone({ ...audio, authorProfileId: user }) : null,
      replies: []
    };

    if (replyToId) {
      const parent = this.findComment(post.comments, replyToId);
      if (parent) {
        if (!parent.comment.replies) parent.comment.replies = [];
        parent.comment.replies.push(newComment);
        return structuredClone(newComment);
      }
    }

    post.comments.push(newComment);
    return structuredClone(newComment);
  }

  public updateComment(
    postId: number,
    commentId: number,
    user: number,
    text: string,
    media?: string | null,
    audio?: AudioItem | null
  ): boolean {
    const post = this.posts.find(p => p.id === postId);
    if (!post || (post.status !== 'published' && post.authorProfileId !== user)) return false;
    const found = this.findComment(post.comments, commentId);
    if (found && found.comment.authorProfileId === user && !found.comment.deleted) {
      found.comment.text = text;
      if (media !== undefined) found.comment.media = media;
      if (audio !== undefined) found.comment.audio = audio ? structuredClone({ ...audio, authorProfileId: user }) : audio;
      return true;
    }
    return false;
  }

  public deleteComment(postId: number, commentId: number, user: number): boolean {
    const post = this.posts.find(p => p.id === postId);
    if (!post || (post.status !== 'published' && post.authorProfileId !== user)) return false;
    const found = this.findComment(post.comments, commentId);
    if (found && found.comment.authorProfileId === user && !found.comment.deleted) {
      if (found.comment.replies?.length) {
        found.comment.text = 'Comment deleted';
        found.comment.media = null;
        found.comment.audio = null;
        found.comment.deleted = true;
      } else {
        found.container.splice(found.container.indexOf(found.comment), 1);
      }
      return true;
    }
    return false;
  }

  private findComment(arr: CommentItem[], id: number): { comment: CommentItem; container: CommentItem[] } | null {
    for (const c of arr) {
      if (c.id === id) return { comment: c, container: arr };
      if (c.replies && c.replies.length > 0) {
        const res = this.findComment(c.replies, id);
        if (res) return res;
      }
    }
    return null;
  }
}

export const journalService = new JournalService();
