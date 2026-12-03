import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { JournalFeed } from '../src/components/JournalFeed';
import { JournalService } from '../src/services/journalService';

test('My Posts & Drafts immediately renders only the active author draft', () => {
  const service = new JournalService();
  service.savePost({ owner: 0, title: 'Nomita unique draft', body: '', status: 'draft', media: [] }, 0);
  service.savePost({ owner: 1, title: 'Shizuka unique draft', body: '', status: 'draft', media: [] }, 1);
  const renderFor = (actor: number) => renderToStaticMarkup(React.createElement(JournalFeed, {
    initialFilter: 'mine',
    posts: service.getPosts(actor),
    profiles: service.getProfiles(),
    currentUser: actor,
    onGoToWrite: () => {},
    onOpenPost: () => {},
    onToggleLike: () => {},
    onToggleBookmark: () => {},
  }));

  const nomitaView = renderFor(0);
  assert.match(nomitaView, /Nomita unique draft/);
  assert.doesNotMatch(nomitaView, /Shizuka unique draft/);
  const shizukaView = renderFor(1);
  assert.match(shizukaView, /Shizuka unique draft/);
  assert.doesNotMatch(shizukaView, /Nomita unique draft/);
});
