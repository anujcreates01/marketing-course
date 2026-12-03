import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INITIAL_CHAPTERS } from '../src/data/initialData';
import { StoryService } from '../src/services/storyService';

test('legacy chapters and snapshots remain unattributed while both authors share new items', () => {
  const values = new Map<string, string>([
    ['sakura_chapters', JSON.stringify(INITIAL_CHAPTERS)],
    ['sakura_snapshots_custom', JSON.stringify([{ id: 'old', image: 'legacy-photo', caption: 'Old', tilt: '2deg', delay: '0s' }])],
  ]);
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) },
  });

  try {
    const service = new StoryService();
    assert.equal(service.getChapters().length, 3);
    assert.equal(service.getChapters()[0].authorProfileId, undefined);
    assert.equal(service.getSnapshots()[0].authorProfileId, undefined);
    assert.equal(service.deleteChapter(1, 0), false);
    assert.equal(service.deleteSnapshot('old', 1), false);

    const first = service.addChapter({ title: 'Nomita', subtitle: '', body: 'Story' }, 0);
    const second = service.addChapter({ title: 'Shizuka', subtitle: '', body: 'Story' }, 1);
    assert.deepEqual([first.authorProfileId, second.authorProfileId], [0, 1]);
    assert.equal(service.getChapters().length, 5);
    assert.equal(service.updateChapter({ ...first, title: 'Changed by other' }, 1), null);
    assert.equal(service.updateChapter({ ...first, title: 'Edited', authorProfileId: 1 }, 0)?.authorProfileId, 0);
    assert.equal(service.deleteChapter(second.id, 0), false);
    assert.equal(service.deleteChapter(second.id, 1), true);

    const snap = service.addSnapshot({ id: 'new', image: 'photo', caption: 'New', tilt: '0deg', delay: '0s' }, 0);
    assert.equal(snap?.authorProfileId, 0);
    assert.equal(service.updateSnapshot({ ...snap!, caption: 'Wrong author' }, 1), null);
    assert.equal(service.updateSnapshot({ ...snap!, caption: 'Edited', authorProfileId: 1 }, 0)?.authorProfileId, 0);
    assert.equal(service.deleteSnapshot('new', 1), false);
    assert.equal(service.deleteSnapshot('new', 0), true);
    assert.equal(service.getSnapshots()[0].image, 'legacy-photo');
    assert.equal(service.restoreDefaultSnapshots(), false);

    assert.equal(JSON.parse(values.get('sakura_chapters')!).length, 4);
    assert.equal(JSON.parse(values.get('sakura_snapshots_custom')!)[0].authorProfileId, undefined);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('deep copies prevent chapter and snapshot ownership mutation through returned data', () => {
  const values = new Map<string, string>();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) },
  });
  try {
    const service = new StoryService();
    service.getChapters()[0].authorProfileId = 0;
    service.getSnapshots()[0].authorProfileId = 1;
    assert.equal(service.deleteChapter(1, 0), false);
    assert.equal(service.deleteSnapshot('default-0', 1), false);

    const chapter = service.addChapter({ title: 'Owned', subtitle: '', body: 'Story', images: [{ id: 'photo', src: 'original' }] }, 0);
    chapter.authorProfileId = 1;
    chapter.images![0].src = 'changed';
    assert.equal(service.deleteChapter(chapter.id, 1), false);
    assert.equal(service.getChapters().find(c => c.id === chapter.id)?.images?.[0].src, 'original');

    const snapshot = service.addSnapshot({ id: 'owned', image: 'original', caption: 'Owned', tilt: '0deg', delay: '0s' }, 1)!;
    snapshot.authorProfileId = 0;
    assert.equal(service.deleteSnapshot('owned', 0), false);
    assert.equal(service.getSnapshots().find(s => s.id === 'owned')?.authorProfileId, 1);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('stale service instances merge additions and reject conflicting edits', () => {
  const values = new Map<string, string>();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) },
  });
  try {
    const first = new StoryService();
    const second = new StoryService();
    const a = first.addChapter({ title: 'A', subtitle: '', body: 'Story' }, 0);
    const b = second.addChapter({ title: 'B', subtitle: '', body: 'Story' }, 1);
    assert.notEqual(a.id, b.id);
    assert.deepEqual(JSON.parse(values.get('sakura_chapters')!).slice(-2).map((c: { title: string }) => c.title), ['A', 'B']);

    const original = first.getChapters().find(c => c.id === a.id)!;
    second.updateChapter({ ...second.getChapters().find(c => c.id === a.id)!, title: 'Changed elsewhere' }, 0);
    assert.throws(() => first.updateChapter({ ...original, title: 'Stale edit' }, 0, original), /another tab/);
    assert.throws(() => first.deleteChapter(a.id, 0, original), /another tab/);
    assert.equal(JSON.parse(values.get('sakura_chapters')!).find((c: { id: number }) => c.id === a.id).title, 'Changed elsewhere');

    first.addSnapshot({ id: 'photo-a', image: 'A', caption: 'A', tilt: '0deg', delay: '0s' }, 0);
    second.addSnapshot({ id: 'photo-b', image: 'B', caption: 'B', tilt: '0deg', delay: '0s' }, 1);
    assert.deepEqual(JSON.parse(values.get('sakura_snapshots_custom')!).slice(-2).map((s: { id: string }) => s.id), ['photo-a', 'photo-b']);
    const oldPhoto = first.getSnapshots().find(s => s.id === 'photo-a')!;
    second.updateSnapshot({ ...second.getSnapshots().find(s => s.id === 'photo-a')!, caption: 'Changed elsewhere' }, 0);
    assert.throws(() => first.updateSnapshot({ ...oldPhoto, caption: 'Stale edit' }, 0, oldPhoto), /another tab/);
    assert.throws(() => first.deleteSnapshot('photo-a', 0, oldPhoto), /another tab/);
    assert.equal(JSON.parse(values.get('sakura_snapshots_custom')!).find((s: { id: string }) => s.id === 'photo-a').caption, 'Changed elsewhere');
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('storage failures reject mutations and leave service state unchanged', () => {
  const values = new Map<string, string>();
  let fail = false;
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { if (fail) throw new Error('Storage full'); values.set(key, value); },
    },
  });
  try {
    const service = new StoryService();
    const chapter = service.addChapter({ title: 'Saved', subtitle: '', body: 'Story' }, 0);
    const snapshot = service.addSnapshot({ id: 'saved', image: 'x', caption: 'Saved', tilt: '0deg', delay: '0s' }, 0)!;
    fail = true;
    assert.throws(() => service.addChapter({ title: 'Lost', subtitle: '', body: 'Story' }, 1), /Storage full/);
    assert.throws(() => service.updateChapter({ ...chapter, title: 'Lost edit' }, 0), /Storage full/);
    assert.throws(() => service.deleteChapter(chapter.id, 0), /Storage full/);
    assert.throws(() => service.addSnapshot({ id: 'lost', image: 'x', caption: 'x', tilt: '0deg', delay: '0s' }, 0), /Storage full/);
    assert.throws(() => service.updateSnapshot({ ...snapshot, caption: 'Lost edit' }, 0), /Storage full/);
    assert.throws(() => service.deleteSnapshot('saved', 0), /Storage full/);
    assert.equal(service.getChapters().find(c => c.id === chapter.id)?.title, 'Saved');
    assert.equal(service.getChapters().length, 4);
    assert.equal(service.getSnapshots().some(s => s.id === 'lost'), false);
    assert.equal(service.getSnapshots().find(s => s.id === 'saved')?.caption, 'Saved');
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('storage events refresh the shared chapter and snapshot views', () => {
  const values = new Map<string, string>();
  const handlers: Array<(event: { key: string }) => void> = [];
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { addEventListener: (type: string, handler: (event: { key: string }) => void) => { if (type === 'storage') handlers.push(handler); } },
  });
  try {
    const first = new StoryService();
    const second = new StoryService();
    let notifications = 0;
    const unsubscribe = first.subscribe(() => { notifications += 1; });
    second.addChapter({ title: 'Remote', subtitle: '', body: 'Story' }, 1);
    handlers[0]({ key: 'sakura_chapters' });
    assert.equal(first.getChapters().at(-1)?.title, 'Remote');
    second.addSnapshot({ id: 'remote', image: 'photo', caption: 'Remote', tilt: '0deg', delay: '0s' }, 1);
    handlers[0]({ key: 'sakura_snapshots_custom' });
    assert.equal(first.getSnapshots().at(-1)?.id, 'remote');
    assert.equal(notifications, 2);
    unsubscribe();
  } finally {
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
