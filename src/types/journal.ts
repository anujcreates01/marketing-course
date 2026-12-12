export interface Profile {
  id: number;
  name: string;
  bio: string;
  avatar: string; // data URL or empty
  avatarStoragePath?: string;
}

export interface MediaItem {
  src: string; // 'sakura' or data URL or asset URL
  caption: string;
  kind?: 'image' | 'video'; // Existing media without a kind is an image.
  authorProfileId?: number;
  mediaId?: string;
  storagePath?: string;
}

export interface CommentItem {
  id: number;
  owner: number; // 0 for You, 1 for Friend
  authorProfileId: number;
  text: string;
  date: string; // ISO string
  media?: string | null;
  audio?: AudioItem | null;
  replies?: CommentItem[];
  deleted?: boolean;
  mediaPath?: string;
}

export interface AudioItem {
  src: string;
  name: string;
  duration?: string;
  blob?: Blob; // Pending local binary; never written to database.
  mimeType?: string;
  authorProfileId?: number;
  mediaId?: string;
  storagePath?: string;
}

export interface Post {
  id: number;
  owner: number; // 0 for You, 1 for Friend
  authorProfileId: number;
  title: string;
  body: string;
  date: string; // ISO string
  status: 'published' | 'draft';
  media: MediaItem[];
  audio?: AudioItem | null;
  likedBy: number[];
  bookmarks: number[];
  comments: CommentItem[];
}

export type JournalTab = 'home' | 'feed' | 'write' | 'gallery' | 'timeline' | 'profile' | 'settings' | 'inbox';

export interface ChapterPhoto {
  id: string;
  src: string;
  caption?: string;
  isCover?: boolean;
  mediaId?: string;
  storagePath?: string;
}

export interface Chapter {
  id: number;
  authorProfileId?: number; // Absent on legacy chapters whose author is unknown.
  title: string;
  subtitle: string;
  body: string;
  image?: string;
  images?: ChapterPhoto[];
  coverIndex?: number;
  audio?: AudioItem | null;
  audios?: AudioItem[];
  date?: string;
  isCustom?: boolean;
  updatedAt?: string;
}

export interface Snapshot {
  id: string;
  image: string;
  caption: string;
  tilt: string;
  delay: string;
  isCustom?: boolean;
  authorProfileId?: number; // Absent on legacy snapshots whose author is unknown.
  storagePath?: string;
  updatedAt?: string;
}


export interface Story {
  id: string;
  authorProfileId: number;
  mediaType: 'image' | 'video';
  src: string;
  storagePath: string;
  caption: string;
  createdAt: string;
  expiresAt: string;
  musicTrackId?: string;
  musicName?: string;
  musicArtist?: string;
  musicImage?: string;
  musicStartSeconds?: number;
  musicClipSeconds?: 15 | 30;
}
