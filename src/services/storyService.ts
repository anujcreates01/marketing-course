import { DEFAULT_SNAPSHOTS, INITIAL_CHAPTERS } from '../data/initialData';
import { Chapter, Snapshot } from '../types/journal';
import { canManageStoryContent } from '../utils/storyOwnership';

const CHAPTERS_KEY = 'sakura_chapters';
const SNAPSHOTS_KEY = 'sakura_snapshots_custom';

export { DEFAULT_SNAPSHOTS } from '../data/initialData';

function readCollection<T>(key: string, fallback: T[]): T[] {
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null) {
      const parsed: unknown = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed as T[];
    }
  } catch (_) {
    // Leave unreadable legacy data untouched in storage.
  }
  return structuredClone(fallback);
}

function readForWrite<T>(key: string, fallback: T[]): T[] {
  const saved = localStorage.getItem(key);
  if (saved === null) return structuredClone(fallback);
  const parsed: unknown = JSON.parse(saved);
  if (!Array.isArray(parsed)) throw new Error(`Cannot save: ${key} contains invalid data.`);
  return parsed as T[];
}

function sameItem<T>(left: T | undefined, right: T | undefined): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

/** Local prototype collection. Replace these methods with shared backend calls later. */
export class StoryService {
  private chapters = readCollection(CHAPTERS_KEY, INITIAL_CHAPTERS);
  private snapshots = readCollection(SNAPSHOTS_KEY, DEFAULT_SNAPSHOTS);
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event) => {
        if (event.key === CHAPTERS_KEY || event.key === SNAPSHOTS_KEY) {
          if (event.key === CHAPTERS_KEY) this.chapters = readCollection(CHAPTERS_KEY, INITIAL_CHAPTERS);
          else this.snapshots = readCollection(SNAPSHOTS_KEY, DEFAULT_SNAPSHOTS);
          this.listeners.forEach(listener => listener());
        }
      });
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private commitChapters(next: Chapter[]): void {
    localStorage.setItem(CHAPTERS_KEY, JSON.stringify(next));
    this.chapters = next;
    this.listeners.forEach(listener => listener());
  }

  private commitSnapshots(next: Snapshot[]): void {
    localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(next));
    this.snapshots = next;
    this.listeners.forEach(listener => listener());
  }

  getChapters(): Chapter[] { return structuredClone(this.chapters); }
  getSnapshots(): Snapshot[] { return structuredClone(this.snapshots); }

  addChapter(data: Omit<Chapter, 'id'>, actor: number): Chapter {
    const latest = readForWrite(CHAPTERS_KEY, INITIAL_CHAPTERS);
    this.chapters = latest;
    const chapter = structuredClone({ ...data, id: Math.max(0, ...latest.map(c => c.id)) + 1, authorProfileId: actor });
    this.commitChapters([...latest, chapter]);
    return structuredClone(chapter);
  }

  updateChapter(updated: Chapter, actor: number, originalVersion?: Chapter): Chapter | null {
    const expected = originalVersion ?? this.chapters.find(c => c.id === updated.id);
    const latest = readForWrite(CHAPTERS_KEY, INITIAL_CHAPTERS);
    this.chapters = latest;
    const original = latest.find(c => c.id === updated.id);
    if (!original || !canManageStoryContent(original.authorProfileId, actor)) return null;
    if (!sameItem(expected, original)) throw new Error('Chapter changed in another tab. Reopen it before editing.');
    const chapter = structuredClone({ ...updated, authorProfileId: actor });
    this.commitChapters(latest.map(c => c.id === chapter.id ? chapter : c));
    return structuredClone(chapter);
  }

  deleteChapter(id: number, actor: number, originalVersion?: Chapter): boolean {
    const expected = originalVersion ?? this.chapters.find(c => c.id === id);
    const latest = readForWrite(CHAPTERS_KEY, INITIAL_CHAPTERS);
    this.chapters = latest;
    const original = latest.find(c => c.id === id);
    if (!original || !canManageStoryContent(original.authorProfileId, actor)) return false;
    if (!sameItem(expected, original)) throw new Error('Chapter changed in another tab. Reopen it before deleting.');
    this.commitChapters(latest.filter(c => c.id !== id));
    return true;
  }

  addSnapshot(data: Snapshot, actor: number): Snapshot | null {
    const latest = readForWrite(SNAPSHOTS_KEY, DEFAULT_SNAPSHOTS);
    this.snapshots = latest;
    if (latest.some(s => s.id === data.id)) return null;
    const snapshot = structuredClone({ ...data, authorProfileId: actor });
    this.commitSnapshots([...latest, snapshot]);
    return structuredClone(snapshot);
  }

  updateSnapshot(updated: Snapshot, actor: number, originalVersion?: Snapshot): Snapshot | null {
    const expected = originalVersion ?? this.snapshots.find(s => s.id === updated.id);
    const latest = readForWrite(SNAPSHOTS_KEY, DEFAULT_SNAPSHOTS);
    this.snapshots = latest;
    const original = latest.find(s => s.id === updated.id);
    if (!original || !canManageStoryContent(original.authorProfileId, actor)) return null;
    if (!sameItem(expected, original)) throw new Error('Snapshot changed in another tab. Reopen it before editing.');
    const snapshot = structuredClone({ ...updated, authorProfileId: actor });
    this.commitSnapshots(latest.map(s => s.id === snapshot.id ? snapshot : s));
    return structuredClone(snapshot);
  }

  deleteSnapshot(id: string, actor: number, originalVersion?: Snapshot): boolean {
    const expected = originalVersion ?? this.snapshots.find(s => s.id === id);
    const latest = readForWrite(SNAPSHOTS_KEY, DEFAULT_SNAPSHOTS);
    this.snapshots = latest;
    const original = latest.find(s => s.id === id);
    if (!original || !canManageStoryContent(original.authorProfileId, actor)) return false;
    if (!sameItem(expected, original)) throw new Error('Snapshot changed in another tab. Reopen it before deleting.');
    this.commitSnapshots(latest.filter(s => s.id !== id));
    return true;
  }

  restoreDefaultSnapshots(): boolean {
    const latest = readForWrite(SNAPSHOTS_KEY, DEFAULT_SNAPSHOTS);
    this.snapshots = latest;
    if (latest.length > 0) return false;
    this.commitSnapshots(structuredClone(DEFAULT_SNAPSHOTS));
    return true;
  }
}

export const storyService = new StoryService();
