import React from 'react';
import { Post, Profile } from '../types/journal';
import { PostCard } from './PostCard';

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

  const recent = published.slice(0, 2);

  return (
    <div>
      <div className="jf-cols">
        <div className="jf-welcome">
          <div>
            <div className="jf-eyebrow">HELLO, {currentProfile.name.toUpperCase()}</div>
            <h3>Welcome back.</h3>
            <p>Every day has something worth remembering. What would you like to capture today?</p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button className="jf-btn-primary" onClick={() => onGoToTab('write')}>
                ✎ &nbsp; Write a post
              </button>
              <button className="jf-btn" onClick={() => onGoToTab('feed')}>
                Explore Journal →
              </button>
            </div>
          </div>
        </div>
        <div className="jf-mini-art" role="img" aria-label="Original Sakura Sunset landscape" />
      </div>

      <div className="jf-section-heading">
        <h4>Recent stories</h4>
        <button className="jf-textlink" onClick={() => onGoToTab('feed')}>
          View all stories →
        </button>
      </div>

      <div className="jf-grid">
        {recent.length > 0 ? (
          recent.map((p) => (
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
            <div>Start writing your first journal memory today.</div>
          </div>
        )}
      </div>

      <div className="jf-section-heading">
        <h4>Little highlights</h4>
        <button className="jf-textlink" onClick={() => onGoToTab('gallery')}>
          Open gallery →
        </button>
      </div>

      <div className="jf-cols">
        <div className="jf-bubble">
          ✿ &nbsp; Today’s thought: Write about the little moments, even when they seem ordinary.
        </div>
        <div className="jf-bubble">
          ✧ &nbsp; Latest activity:{' '}
          {recent.length > 0
            ? `${profiles[recent[0].authorProfileId]?.name || 'Someone'} shared a story.`
            : 'Start your first story.'}
        </div>
      </div>
    </div>
  );
};
