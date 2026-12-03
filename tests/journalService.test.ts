import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JournalService } from '../src/services/journalService';

const story = (owner: number, status: 'published' | 'draft' = 'published') => ({
  owner,
  title: 'Two profile test',
  body: 'A short local story.',
  status,
  media: [{ src: 'data:video/mp4;base64,AA==', caption: 'Clip', kind: 'video' as const }],
});

test('published posts share one collection; drafts remain author-only', () => {
  const service = new JournalService();
  assert.equal(service.getPosts(0).filter(p => p.status === 'published').length, 4);
  assert.equal(service.getPosts(1).filter(p => p.status === 'published').length, 4);

  const published = service.savePost(story(0), 0);
  const draft = service.savePost(story(1, 'draft'), 1);
  assert.equal(published.authorProfileId, 0);
  assert.equal(published.media[0].authorProfileId, 0);
  assert.equal(service.getPosts(1).filter(p => p.id === published.id).length, 1);
  assert.equal(service.getPosts(0).some(p => p.id === draft.id), false);
  assert.equal(service.getPostById(draft.id, 0), undefined);
  assert.equal(service.getPostById(draft.id, 1)?.authorProfileId, 1);

  assert.throws(() => service.savePost({ ...story(0), id: published.id, owner: 1 }, 1));
  assert.equal(service.deletePost(published.id, 1), false);
  assert.equal(service.getPostById(published.id, 0)?.authorProfileId, 0);
  const edited = service.savePost({ ...story(0), id: published.id, title: 'Edited' }, 0);
  assert.equal(edited.authorProfileId, 0);
  assert.equal(edited.title, 'Edited');
  assert.equal(service.deletePost(published.id, 0), true);
});

test('likes, comments and replies keep separate profile ownership', () => {
  const service = new JournalService();
  const post = service.savePost(story(1), 1);
  service.toggleLike(post.id, 0);
  service.toggleLike(post.id, 1);
  assert.deepEqual(service.getPostById(post.id, 0)?.likedBy, [0, 1]);
  service.toggleLike(post.id, 1);
  assert.deepEqual(service.getPostById(post.id, 0)?.likedBy, [0]);

  const comment = service.addComment(post.id, 0, 'Nomita comment');
  const reply = service.addComment(post.id, 1, 'Shizuka reply', null, null, comment.id);
  assert.equal(comment.authorProfileId, 0);
  assert.equal(reply.authorProfileId, 1);
  assert.equal(service.updateComment(post.id, comment.id, 1, 'Wrong author'), false);
  assert.equal(service.deleteComment(post.id, reply.id, 0), false);
  assert.equal(service.updateComment(post.id, reply.id, 1, 'Edited reply'), true);
  assert.equal(service.getPostById(post.id, 0)?.comments[0].replies?.[0].text, 'Edited reply');
  assert.equal(service.deleteComment(post.id, comment.id, 0), true);
  assert.equal(service.getPostById(post.id, 0)?.comments[0].deleted, true);
  assert.equal(service.getPostById(post.id, 0)?.comments[0].replies?.[0].text, 'Edited reply');
  assert.equal(service.updateComment(post.id, comment.id, 0, 'Restore'), false);
  assert.equal(service.deleteComment(post.id, reply.id, 1), true);
});

test('returned posts, profiles, comments and nested media cannot bypass ownership', () => {
  const service = new JournalService();
  const returned = service.getPosts(0).find(p => p.id === 2)!;
  returned.authorProfileId = 0;
  returned.media.push({ src: 'unexpected', caption: '' });
  assert.equal(service.deletePost(2, 0), false);
  assert.equal(service.getPostById(2, 0)?.authorProfileId, 1);
  assert.equal(service.getPostById(2, 0)?.media.length, 0);

  const created = service.savePost(story(1), 1);
  created.authorProfileId = 0;
  created.media[0].authorProfileId = 0;
  assert.equal(service.deletePost(created.id, 0), false);
  assert.equal(service.getPostById(created.id, 0)?.media[0].authorProfileId, 1);

  const comment = service.addComment(created.id, 1, 'Mine');
  comment.authorProfileId = 0;
  assert.equal(service.deleteComment(created.id, comment.id, 0), false);

  const profiles = service.getProfiles();
  profiles[1].id = 0;
  assert.equal(service.getProfiles()[1].id, 1);
});

test('drafts appear for their author, update in place, and publish to both profiles', () => {
  const service = new JournalService();
  const nomita = service.savePost({ owner: 0, title: '', body: 'Nomita partial story', status: 'draft', media: [] }, 0);
  assert.equal(service.getPosts(0).find(p => p.id === nomita.id)?.status, 'draft');
  assert.equal(service.getPosts(1).some(p => p.id === nomita.id), false);

  const shizuka = service.savePost({ owner: 1, title: 'Shizuka partial title', body: '', status: 'draft', media: [] }, 1);
  assert.equal(service.getPosts(1).find(p => p.id === shizuka.id)?.status, 'draft');
  assert.equal(service.getPosts(0).some(p => p.id === shizuka.id), false);

  const edited = service.savePost({ owner: 0, id: nomita.id, title: 'Nomita draft', body: 'Updated body', status: 'draft', media: [] }, 0);
  assert.equal(edited.id, nomita.id);
  assert.equal(service.getPosts(0).filter(p => p.id === nomita.id).length, 1);
  assert.equal(service.getPosts(0).find(p => p.id === nomita.id)?.body, 'Updated body');

  const published = service.savePost({ owner: 0, id: nomita.id, title: 'Nomita story', body: 'Published body', status: 'published', media: [] }, 0);
  assert.equal(published.id, nomita.id);
  assert.equal(service.getPosts(0).filter(p => p.id === nomita.id).length, 1);
  assert.equal(service.getPosts(1).find(p => p.id === nomita.id)?.status, 'published');
  assert.equal(service.getPosts(0).some(p => p.id === shizuka.id), false);
});
