import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseStoryService } from '../src/services/supabaseStoryService';

type Row = Record<string, any>;

function fakeStoryDatabase() {
  const tables: Record<string, Row[]> = {
    chapters: [
      { id: 1, author_profile_id: null, title: 'Original chapter', subtitle: '', body: 'Story',
        cover_index: 0, story_date: null, is_custom: false, updated_at: 't1' },
      { id: 2, author_profile_id: null, title: 'Another chapter', subtitle: '', body: 'Story',
        cover_index: 0, story_date: null, is_custom: false, updated_at: 't1' },
      { id: 3, author_profile_id: null, title: 'Delete me', subtitle: '', body: 'Story',
        cover_index: 0, story_date: null, is_custom: false, updated_at: 't1' },
    ],
    chapter_media: [
      { id: 'media-1', chapter_id: 1, author_profile_id: null, media_type: 'image',
        storage_path: null, static_src: '/original.jpg', sort_index: 0, caption: '', is_cover: true },
    ],
    snapshots: [
      { id: 'photo-1', author_profile_id: null, storage_path: null, static_src: '/first.jpg',
        caption: 'Original', tilt: '0deg', animation_delay: '0s', is_custom: false, updated_at: 't1' },
      { id: 'photo-2', author_profile_id: null, storage_path: null, static_src: '/second.jpg',
        caption: 'Second', tilt: '0deg', animation_delay: '0s', is_custom: false, updated_at: 't1' },
      { id: 'photo-3', author_profile_id: null, storage_path: null, static_src: '/third.jpg',
        caption: 'Third', tilt: '0deg', animation_delay: '0s', is_custom: false, updated_at: 't1' },
    ],
  };
  const writes: Array<{ table: string; operation: string; filters: Array<[string, unknown]>; payload: Row | Row[] }> = [];
  let revision = 1;
  const from = (table: string) => {
    let operation = 'select';
    let payload: Row | Row[] = {};
    const filters: Array<[string, unknown]> = [];
    const query = {
      select: (_fields?: string) => query,
      eq: (field: string, value: unknown) => { filters.push([field, value]); return query; },
      is: (field: string, value: unknown) => { filters.push([field, value]); return query; },
      in: (field: string, values: unknown[]) => { filters.push([field, values]); return query; },
      update: (value: Row) => { operation = 'update'; payload = value; return query; },
      delete: () => { operation = 'delete'; return query; },
      upsert: (value: Row[]) => { operation = 'upsert'; payload = value; return query; },
      then: (resolve: (value: { data: Row[]; error: null }) => unknown) => Promise.resolve(run()).then(resolve),
    };
    function run() {
      const rows = tables[table];
      const matches = (row: Row) => filters.every(([field, value]) =>
        Array.isArray(value) ? value.includes(row[field]) : row[field] === value);
      let selected = rows.filter(matches);
      if (operation !== 'select') {
        writes.push({ table, operation, filters: [...filters], payload });
        if (operation === 'update') {
          selected.forEach(row => { Object.assign(row, payload, { updated_at: `t${++revision}` }); });
        } else if (operation === 'delete') {
          tables[table] = rows.filter(row => !matches(row));
        } else {
          for (const next of payload as Row[]) {
            const current = rows.find(row => row.id === next.id);
            if (current) Object.assign(current, next);
            else rows.push({ ...next });
          }
          selected = payload as Row[];
        }
      }
      return { data: selected.map(row => ({ ...row })), error: null as null };
    }
    return query;
  };
  return { client: { from } as unknown as SupabaseClient, tables, writes };
}

test('Supabase Chapter claims unowned row atomically with edit and keeps old media author', async () => {
  const { client, tables, writes } = fakeStoryDatabase();
  const service = new SupabaseStoryService(() => client);
  await service.load();
  const first = service.getChapters().find(item => item.id === 1)!;
  const claimed = await service.updateChapter({ ...first, title: 'Nomita edit' }, 0, first);
  assert.equal(claimed?.authorProfileId, 0);
  assert.equal(tables.chapters[0].author_profile_id, 0);
  assert.equal(tables.chapter_media[0].author_profile_id, null);
  assert.deepEqual(writes.find(item => item.table === 'chapters' && item.operation === 'update')?.filters,
    [['id', 1], ['author_profile_id', null], ['updated_at', 't1']]);
  assert.equal(await service.updateChapter({ ...claimed!, title: 'Other edit' }, 1, claimed!), null);
  assert.equal(await service.deleteChapter(1, 1, claimed!), false);
  await assert.rejects(() => service.updateChapter({ ...claimed!, title: 'Stale' }, 0, first), /another device/);
  assert.equal(await service.deleteChapter(1, 0, claimed!), true);
});

test('Supabase Chapter permits Shizuka claim and either profile unowned delete', async () => {
  const { client, tables, writes } = fakeStoryDatabase();
  const service = new SupabaseStoryService(() => client);
  await service.load();
  const second = service.getChapters().find(item => item.id === 2)!;
  assert.equal((await service.updateChapter({ ...second, title: 'Shizuka edit' }, 1, second))?.authorProfileId, 1);
  assert.equal(await service.deleteChapter(2, 0), false);
  const third = service.getChapters().find(item => item.id === 3)!;
  assert.equal(await service.deleteChapter(3, 0, third), true);
  assert.equal(tables.chapters.some(item => item.id === 3), false);
  assert.deepEqual(writes.find(item => item.table === 'chapters' && item.operation === 'delete')?.filters,
    [['id', 3], ['author_profile_id', null], ['updated_at', 't1']]);
  assert.equal(await service.deleteChapter(2, 1), true);
});

test('Supabase Snapshots claim on edit, reject cross-profile edits, and constrain unowned delete', async () => {
  const { client, tables, writes } = fakeStoryDatabase();
  const service = new SupabaseStoryService(() => client);
  await service.load();
  const first = service.getSnapshots().find(item => item.id === 'photo-1')!;
  const second = service.getSnapshots().find(item => item.id === 'photo-2')!;
  assert.equal((await service.updateSnapshot({ ...first, caption: 'Nomita edit' }, 0, first))?.authorProfileId, 0);
  assert.equal((await service.updateSnapshot({ ...second, caption: 'Shizuka edit' }, 1, second))?.authorProfileId, 1);
  assert.equal(await service.updateSnapshot({ ...first, caption: 'Wrong owner' }, 1, first), null);
  assert.equal(await service.deleteSnapshot(first.id, 1), false);
  assert.equal(await service.deleteSnapshot(second.id, 0), false);
  const third = service.getSnapshots().find(item => item.id === 'photo-3')!;
  assert.equal(await service.deleteSnapshot(third.id, 1, third), true);
  assert.equal(tables.snapshots.some(item => item.id === third.id), false);
  assert.deepEqual(writes.find(item => item.table === 'snapshots' && item.operation === 'delete')?.filters,
    [['id', third.id], ['author_profile_id', null], ['updated_at', 't1']]);
  assert.equal(await service.deleteSnapshot(first.id, 0), true);
  assert.equal(await service.deleteSnapshot(second.id, 1), true);
});

test('Supabase stale update cannot claim a row that changed on another device', async () => {
  const { client, tables } = fakeStoryDatabase();
  const service = new SupabaseStoryService(() => client);
  await service.load();
  const first = service.getSnapshots().find(item => item.id === 'photo-1')!;
  tables.snapshots[0].updated_at = 'changed-elsewhere';
  await assert.rejects(() => service.updateSnapshot({ ...first, caption: 'Stale edit' }, 0, first), /another device/);
  assert.equal(tables.snapshots[0].author_profile_id, null);
});
