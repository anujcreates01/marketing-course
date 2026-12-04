import React from 'react';
import { Post, Profile } from '../types/journal';
import { PostCard } from './PostCard';
import { UserAvatar } from './UserAvatar';

interface JournalHomeProps {
  posts: Post[];
  profiles: Profile[];
  currentUser: number;
  onGoToTab: (tab: 'feed' | 'write' | 'gallery') => void;
  onOpenPost: (id: number) => void;
  onToggleLike: (id: number) => void;
  onToggleBookmark: (id: number) => void;
}

export const JournalHome: React.FC<JournalHomeProps> = ({
  posts,
  profiles,
  currentUser,
  onGoToTab,
  onOpenPost,
  onToggleLike,
  onToggleBookmark,
}) => {
  const currentProfile = profiles[currentUser] || profiles[0];
  const published = posts
    .filter((p) => p.status === 'published')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="jf-social-home">
      <div className="jf-social-topbar">
        <div className="jf-social-brand">
          <span className="jf-social-flower">✿</span>
          <div>
            <strong>Our Story</strong>
            <small>Private little world</small>
          </div>
        </div>
        <button className="jf-social-avatar-btn" type="button" onClick={() => onGoToTab('feed')} aria-label="Open journal">
          <UserAvatar profile={currentProfile} profiles={profiles} />
        </button>
      </div>

      <div className="jf-quick-compose">
        <UserAvatar profile={currentProfile} profiles={profiles} />
        <button type="button" className="jf-quick-compose-input" onClick={() => onGoToTab('write')}>
          Share a little moment…
        </button>
        <button type="button" className="jf-quick-photo" onClick={() => onGoToTab('gallery')} aria-label="Open gallery">
          ▧
        </button>
      </div>

      <div className="jf-feed-heading">
        <div>
          <span className="jf-eyebrow">LATEST MOMENTS</span>
          <h3>Your feed</h3>
        </div>
        <button className="jf-textlink" type="button" onClick={() => onGoToTab('feed')}>
          All posts →
        </button>
      </div>

      <div className="jf-social-feed">
        {published.length > 0 ? (
          published.map((p) => (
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
            <b>No stories yet</b>
            <div>Tap + Post and share your first memory.</div>
          </div>
        )}
      </div>
    </div>
  );
};
