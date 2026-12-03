import assert from 'node:assert/strict';
import { test } from 'node:test';
import { StoryService } from '../src/services/storyService';
import { canManageStoryContent } from '../src/utils/storyOwnership';

function withStorage(run: (service: StoryService) => void) {
  const values = new Map<string, string>();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
    },
  });
  try { run(new StoryService()); }
  finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
}

test('unowned items are manageable by both profiles; authored items only by owner', () => {
  assert.equal(canManageStoryContent(undefined, 0), true);
  assert.equal(canManageStoryContent(null, 1), true);
  assert.equal(canManageStoryContent(0, 0), true);
  assert.equal(canManageStoryContent(0, 1), false);
  assert.equal(canManageStoryContent(1, 0), false);
  assert.equal(canManageStoryContent(1, 1), true);
});

test('first Chapter edit claims for Nomita or Shizuka; the other profile cannot edit or delete', () => withStorage(service => {
  const first = service.getChapters().find(chapter => chapter.id === 1)!;
  const second = service.getChapters().find(chapter => chapter.id === 2)!;
  assert.equal(service.updateChapter({ ...first, title: 'Nomita edit' }, 0, first)?.authorProfileId, 0);
  assert.equal(service.updateChapter({ ...second, title: 'Shizuka edit' }, 1, second)?.authorProfileId, 1);
  assert.equal(service.updateChapter({ ...service.getChapters()[0], title: 'Unauthorized' }, 1), null);
  assert.equal(service.deleteChapter(1, 1), false);
  assert.equal(service.deleteChapter(2, 0), false);
  assert.equal(service.deleteChapter(1, 0), true);
  assert.equal(service.deleteChapter(2, 1), true);
}));

test('either profile can directly delete an unowned Chapter, with stale-version checks intact', () => withStorage(service => {
  const first = service.getChapters().find(chapter => chapter.id === 1)!;
  const second = service.getChapters().find(chapter => chapter.id === 2)!;
  assert.equal(service.deleteChapter(first.id, 0, first), true);
  assert.equal(service.deleteChapter(second.id, 1, second), true);
  const third = service.getChapters().find(chapter => chapter.id === 3)!;
  service.updateChapter({ ...third, title: 'Claimed' }, 0, third);
  assert.throws(() => service.deleteChapter(third.id, 0, third), /another tab/);
}));

test('first Snapshot edit claims for Nomita or Shizuka; owned and unowned deletes follow matrix', () => withStorage(service => {
  const first = service.getSnapshots().find(snapshot => snapshot.id === 'default-0')!;
  const second = service.getSnapshots().find(snapshot => snapshot.id === 'default-1')!;
  assert.equal(service.updateSnapshot({ ...first, caption: 'Nomita edit' }, 0, first)?.authorProfileId, 0);
  assert.equal(service.updateSnapshot({ ...second, caption: 'Shizuka edit' }, 1, second)?.authorProfileId, 1);
  assert.equal(service.updateSnapshot({ ...service.getSnapshots()[0], caption: 'Unauthorized' }, 1), null);
  assert.equal(service.deleteSnapshot(first.id, 1), false);
  assert.equal(service.deleteSnapshot(second.id, 0), false);
  assert.equal(service.deleteSnapshot(first.id, 0), true);
  assert.equal(service.deleteSnapshot(second.id, 1), true);
  const remaining = service.getSnapshots().find(snapshot => snapshot.id === 'default-2')!;
  assert.equal(service.deleteSnapshot(remaining.id, 1, remaining), true);
}));

test('stale unowned Snapshot cannot be claimed or deleted from an old copy', () => withStorage(service => {
  const initial = service.getSnapshots().find(snapshot => snapshot.id === 'default-0')!;
  service.updateSnapshot({ ...initial, caption: 'First claim' }, 0, initial);
  assert.equal(service.updateSnapshot({ ...initial, caption: 'Other claim' }, 1, initial), null);
  assert.equal(service.deleteSnapshot(initial.id, 1, initial), false);
  assert.throws(() => service.deleteSnapshot(initial.id, 0, initial), /another tab/);
}));
