import React, { useState } from 'react';
import { Post, Profile } from '../types/journal';
import { PostCard } from './PostCard';

interface JournalFeedProps {
  initialFilter: 'all' | 'mine';
  posts: Post[];
  profiles: Profile[];
  currentUser: number;
  onGoToWrite: () => void;
  onOpenPost: (id: number) => void;
  onToggleLike: (id: number) => void;
  onToggleBookmark: (id: number) => void;
}

export const JournalFeed: React.FC<JournalFeedProps> = ({
  initialFilter,
  posts,
  profiles,
  currentUser,
  onGoToWrite,
  onOpenPost,
  onToggleLike,
  onToggleBookmark,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'mine' | 'friend'>(initialFilter);

  const filteredPosts = posts
    .filter((p) => {
      // Drafts: only author can see their own drafts under 'mine' or in feed if it belongs to them
      if (p.status !== 'published' && !(filter === 'mine' && p.authorProfileId === currentUser)) {
        return false;
      }
      if (filter === 'mine' && p.authorProfileId !== currentUser) return false;
      if (filter === 'friend' && p.authorProfileId === currentUser) return false;
      if (filter !== 'mine' && p.status !== 'published') return false;

      const authorName = profiles[p.authorProfileId]?.name || '';
      const textToSearch = `${p.title} ${p.body} ${authorName}`.toLowerCase();
      return textToSearch.includes(search.toLowerCase());
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div>
      <div className="jf-view-title">
        <div>
          <div className="jf-eyebrow">OUR LITTLE COLLECTION</div>
          <h3>The Journal</h3>
        </div>
        <button className="jf-btn-primary" onClick={onGoToWrite}>
          ＋ Write a Post
        </button>
      </div>

      <div className="jf-control-row">
        <input
          className="jf-search"
          id="jfSearch"
          placeholder="Search stories or thoughts…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search journal"
        />
        <select
          id="jfFilter"
          className="jf-select"
          aria-label="Filter journal"
          value={filter}
          onChange={(e) => setFilter(e.target.value as 'all' | 'mine' | 'friend')}
        >
          <option value="all">All Posts</option>
          <option value="mine">My Posts & Drafts</option>
          <option value="friend">{profiles.find((p) => p.id !== currentUser)?.name || 'Friend'}'s Posts</option>
        </select>
      </div>

      <div className="jf-grid" id="jfFeedGrid">
        {filteredPosts.length > 0 ? (
          filteredPosts.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              profiles={profiles}
              currentUser={currentUser}
              onOpen={onOpenPost}
              onToggleLike={onToggleLike}
              onToggleBookmark={onToggleBookmark}
            />
          ))
        ) : (
          <div className="jf-empty">
            <span aria-hidden="true">✿</span>
            <b>No stories found</b>
            <div>Try a different search or write a new post.</div>
          </div>
        )}
      </div>
    </div>
  );
};
