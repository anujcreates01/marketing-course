import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseJournalService } from '../src/services/supabaseJournalService';

type Row = Record<string, any>;

function fakeDatabase() {
  const tables: Record<string, Row[]> = {
    profiles: [
      { id: 0, display_name: 'Nomita', bio: '', avatar_path: null, avatar_static_src: '/assets/nomita.png' },
      { id: 1, display_name: 'Shizuka', bio: '', avatar_path: null, avatar_static_src: '/assets/shizuka.png' },
    ], journal_posts: [], post_media: [], post_likes: [], post_bookmarks: [], comments: [],
  };
  let nextId = 21;
  const subscriptions: Array<Array<{ table?: string; filter?: string }>> = [];
  const from = (table: string) => {
    let operation: 'select' | 'insert' | 'update' | 'delete' = 'select';
    let payload: Row | Row[] = {};
    const filters: Array<[string, unknown]> = [];
    const query = {
      select: (_columns?: string) => query,
      insert: (value: Row | Row[]) => { operation = 'insert' as const; payload = value; return query; },
      update: (value: Row) => { operation = 'update' as const; payload = value; return query; },
      delete: () => { operation = 'delete' as const; return query; },
      eq: (column: string, value: unknown) => { filters.push([column, value]); return query; },
      in: (column: string, values: unknown[]) => { filters.push([column, values]); return query; },
      upsert: (value: Row[]) => { operation = 'insert' as const; payload = value; return query; },
      single: async () => {
        const result = run();
        return { data: result.data[0] ?? null, error: result.error };
      },
      then: (resolve: (value: { data: Row[]; error: null }) => unknown) => Promise.resolve(run()).then(resolve),
    };
    function run() {
      const rows = tables[table];
      if (!rows) throw new Error(`Unknown table ${table}`);
      const matches = (row: Row) => filters.every(([column, value]) => Array.isArray(value) ? value.includes(row[column]) : row[column] === value);
      if (operation === 'insert') {
        const values = Array.isArray(payload) ? payload : [payload];
        const added = values.map(value => ({ id: table === 'journal_posts' || table === 'comments' ? nextId++ : value.id,
          created_at: new Date().toISOString(), ...value }));
        rows.push(...added);
        return { data: added, error: null };
      }
      const selected = rows.filter(matches);
      if (operation === 'update') selected.forEach(row => Object.assign(row, payload));
      if (operation === 'delete') tables[table] = rows.filter(row => !matches(row));
      return { data: selected.map(row => ({ ...row })), error: null };
    }
    return query;
  };
  const channel = () => {
    const filters: Array<{ table?: string; filter?: string }> = [];
    const subscription = {
      on: (_event: string, options: { table?: string; filter?: string }) => { filters.push(options); return subscription; },
      subscribe: () => { subscriptions.push(filters); return subscription; },
    };
    return subscription;
  };
  return { client: { from, channel, removeChannel: async () => {} } as unknown as SupabaseClient, tables, subscriptions };
}

test('Supabase drafts save, update in place, remain private in UI, and publish to both profiles', async () => {
  const { client, tables } = fakeDatabase();
  const service = new SupabaseJournalService(() => client);
  await service.load();
  const nomita = await service.savePost({ owner: 0, title: 'Nomita draft', body: 'Partial', status: 'draft', media: [] }, 0);
  assert.equal(service.getPosts(0).some(post => post.id === nomita.id), true);
  assert.equal(service.getPosts(1).some(post => post.id === nomita.id), false);
  const shizuka = await service.savePost({ owner: 1, title: 'Shizuka draft', body: 'Partial', status: 'draft', media: [] }, 1);
  assert.equal(service.getPosts(1).some(post => post.id === shizuka.id), true);
  assert.equal(service.getPosts(0).some(post => post.id === shizuka.id), false);
  const edited = await service.savePost({ id: nomita.id, owner: 0, title: 'Edited draft', body: 'More', status: 'draft', media: [] }, 0);
  assert.equal(edited.id, nomita.id);
  assert.equal(tables.journal_posts.length, 2);
  const published = await service.savePost({ id: nomita.id, owner: 0, title: 'Edited draft', body: 'Finished', status: 'published', media: [] }, 0);
  assert.equal(published.id, nomita.id);
  assert.equal(service.getPosts(1).some(post => post.id === nomita.id && post.status === 'published'), true);
  assert.equal(tables.journal_posts.length, 2);
  await assert.rejects(service.savePost({ id: nomita.id, owner: 1, title: 'Hijack', body: '', status: 'draft', media: [] }, 1));
  const clone = service.getPosts(0).find(post => post.id === nomita.id)!;
  clone.authorProfileId = 1;
  assert.equal(service.getPostById(nomita.id, 0)?.authorProfileId, 0);
});

test('Realtime comment subscriptions include published post IDs only', async () => {
  const { client, subscriptions } = fakeDatabase();
  const service = new SupabaseJournalService(() => client);
  await service.load();
  const draft = await service.savePost({ owner: 0, title: 'Private', body: '', status: 'draft', media: [] }, 0);
  const published = await service.savePost({ owner: 1, title: 'Shared', body: 'Story', status: 'published', media: [] }, 1);
  const cleanup = service.startRealtime(() => {});
  const commentFilters = subscriptions.at(-1)!.filter(item => item.table === 'comments').map(item => item.filter);
  assert.deepEqual(commentFilters, [`post_id=in.(${published.id})`]);
  assert.equal(commentFilters.some(filter => filter?.includes(String(draft.id))), false);
  cleanup();
});
