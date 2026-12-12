import React, { useEffect, useState } from 'react';
import { Post, Profile, JournalTab, MediaItem, AudioItem } from '../types/journal';
import { UserAvatar } from './UserAvatar';
import { JournalHome } from './JournalHome';
import { JournalFeed } from './JournalFeed';
import { JournalWrite } from './JournalWrite';
import { JournalGallery } from './JournalGallery';
import { JournalTimeline } from './JournalTimeline';
import { JournalProfile } from './JournalProfile';
import { JournalSettings } from './JournalSettings';
import { JournalPostView } from './JournalPostView';
import { JournalInbox } from './JournalInbox';
import type { DirectMessage } from '../services/directMessageService';
import type { BackgroundMusicSettings } from '../services/backgroundMusicService';
import type { NomitaActivitySummary } from '../services/activityService';
import type { Story } from '../types/journal';

interface JournalAppProps {
  posts: Post[];
  profiles: Profile[];
  currentUser: number;
  activeTab: JournalTab;
  activePostId: number | null;
  onTabChange: (tab: JournalTab) => void;
  onOpenPost: (id: number) => void;
  onClosePost: () => void;
  onSwitchProfile: () => void;
  onLogout: () => void;
  onSavePost: (postData: { id?: number; title: string; body: string; media: MediaItem[]; audio?: AudioItem | null; status: 'published' | 'draft' }) => Promise<boolean>;
  onDeletePost: (id: number) => void;
  onToggleLike: (id: number) => void;
  onToggleBookmark: (id: number) => void;
  onAddComment: (
    postId: number,
    text: string,
    media?: string | null,
    audio?: AudioItem | null,
    replyToId?: number | null
  ) => Promise<boolean>;
  onUpdateComment: (
    postId: number,
    commentId: number,
    text: string,
    media?: string | null,
    audio?: AudioItem | null
  ) => Promise<boolean>;
  onDeleteComment: (postId: number, commentId: number) => Promise<boolean>;
  onUpdateProfile: (userId: number, data: Partial<Profile>) => Promise<boolean>;
  onOpenLightbox: (src: string, caption?: string) => void;
  onShowToast: (message: string) => void;
  backgroundMusic: BackgroundMusicSettings;
  onSaveBackgroundMusic: (settings: BackgroundMusicSettings) => Promise<boolean>;
  onUploadBackgroundMusic: (file: File) => Promise<boolean>;
  onRemoveBackgroundMusic: () => Promise<boolean>;
  onPreviewBackgroundVolume: (volume: number) => void;
  activitySummary: NomitaActivitySummary;
  activeStories: Story[];
  messages: DirectMessage[];
  unreadMessages: number;
  onSendMessage: (body: string) => Promise<boolean>;
  onMarkInboxRead: () => Promise<void>;
}

export const JournalApp: React.FC<JournalAppProps> = ({
  posts,
  profiles,
  currentUser,
  activeTab,
  activePostId,
  onTabChange,
  onOpenPost,
  onClosePost,
  onSwitchProfile,
  onLogout,
  onSavePost,
  onDeletePost,
  onToggleLike,
  onToggleBookmark,
  onAddComment,
  onUpdateComment,
  onDeleteComment,
  onUpdateProfile,
  onOpenLightbox,
  onShowToast,
  backgroundMusic,
  onSaveBackgroundMusic,
  onUploadBackgroundMusic,
  onRemoveBackgroundMusic,
  onPreviewBackgroundVolume,
  activitySummary,
  activeStories,
  messages,
  unreadMessages,
  onSendMessage,
  onMarkInboxRead,
}) => {
  const currentProfile = profiles[currentUser] || profiles[0];
  const [editingPostId, setEditingPostId] = useState<number | null>(null);
  const [feedInitialFilter, setFeedInitialFilter] = useState<'all' | 'mine'>('all');

  useEffect(() => {
    setEditingPostId(null);
    setFeedInitialFilter('all');
  }, [currentUser]);
  useEffect(() => {
    if (activeTab !== 'feed') setFeedInitialFilter('all');
  }, [activeTab]);
  const activePost = activePostId ? posts.find((p) => p.id === activePostId && (p.status === 'published' || p.authorProfileId === currentUser)) : null;
  const editingPost = editingPostId ? posts.find((p) => p.id === editingPostId && p.authorProfileId === currentUser) : null;

  const scrollJournalIntoView = () => {
    window.requestAnimationFrame(() => {
      const journal = document.getElementById('journal');
      if (journal) {
        journal.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  };

  const handleTabNavigate = (tab: JournalTab) => {
    onClosePost();
    setEditingPostId(null);
    onTabChange(tab);
    scrollJournalIntoView();
  };

  const handleStartCompose = () => {
    setEditingPostId(null);
    onTabChange('write');
    scrollJournalIntoView();
  };

  const handleEditPost = (id: number) => {
    if (posts.find((p) => p.id === id)?.authorProfileId !== currentUser) return;
    setEditingPostId(id);
    onTabChange('write');
  };

  const handleSavePostWrapper = (data: {
    id?: number;
    title: string;
    body: string;
    media: MediaItem[];
    audio?: AudioItem | null;
    status: 'published' | 'draft';
  }) => {
    return onSavePost(data).then(saved => {
    if (!saved) return false;
    setFeedInitialFilter(data.status === 'draft' ? 'mine' : 'all');
    setEditingPostId(null);
    return true;
    });
  };

  const tabs: { key: JournalTab; label: string; icon: string }[] = [
    { key: 'home', label: 'Home', icon: '⌂' },
    { key: 'feed', label: 'Journal', icon: '▤' },
    { key: 'write', label: 'Post', icon: '＋' },
    { key: 'gallery', label: 'Gallery', icon: '▧' },
    { key: 'profile', label: 'Profile', icon: '♙' },
  ];

  return (
    <section className="journal-app" id="journal" aria-label="Private journal">
      <div className="container">
        <div className="jf-head">
          <div>
            <div className="jf-eyebrow">✧ &nbsp; A PLACE TO REMEMBER &nbsp; ✧</div>
            <h2>
              Our Journal <span aria-hidden="true">✿</span>
            </h2>
            <p className="jf-intro">Your stories, little adventures, photographs and everyday thoughts.</p>
          </div>
          <div className="jf-current">
            <UserAvatar profile={currentProfile} profiles={profiles} />
            <span id="jfCurrentName">{currentProfile.name}</span>
            <button
              type="button"
              className="jf-inbox-shortcut"
              onClick={() => handleTabNavigate('inbox')}
              aria-label={unreadMessages ? `Inbox, ${unreadMessages} unread messages` : 'Inbox'}
            >
              <span aria-hidden="true">✉</span>
              <span>Inbox</span>
              {unreadMessages > 0 && (
                <b className="jf-unread-badge">+{unreadMessages > 99 ? '99' : unreadMessages}</b>
              )}
            </button>
            <div className="jf-secondary-links">
              <button className="jf-btn" type="button" onClick={() => handleTabNavigate('timeline')}>Timeline</button>
              <button className="jf-btn" type="button" onClick={() => handleTabNavigate('settings')}>Settings</button>
              <button className="jf-btn" type="button" onClick={onSwitchProfile}>Switch profile</button>
            </div>
          </div>
        </div>

        <nav className="jf-nav" aria-label="Journal navigation" id="jfNav">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              className={!activePost && activeTab === tab.key ? 'active' : ''}
              type="button"
              onClick={() => handleTabNavigate(tab.key)}
            >
              <span className="jf-nav-icon" aria-hidden="true">{tab.icon}</span>
              <span className="jf-nav-label">{tab.label}</span>
            </button>
          ))}
        </nav>

        <div className="jf-view" id="jfView" aria-live="polite">
          {activePost ? (
            <JournalPostView
              post={activePost}
              profiles={profiles}
              currentUser={currentUser}
              onBack={onClosePost}
              onToggleLike={onToggleLike}
              onToggleBookmark={onToggleBookmark}
              onEditPost={handleEditPost}
              onDeletePost={onDeletePost}
              onAddComment={onAddComment}
              onUpdateComment={onUpdateComment}
              onDeleteComment={onDeleteComment}
              onOpenLightbox={onOpenLightbox}
              onShowToast={onShowToast}
            />
          ) : activeTab === 'home' ? (
            <JournalHome
              posts={posts}
              profiles={profiles}
              currentUser={currentUser}
              onGoToTab={(t) => {
                if (t === 'write') handleStartCompose();
                else handleTabNavigate(t);
              }}
              onOpenPost={onOpenPost}
              onToggleLike={onToggleLike}
              onToggleBookmark={onToggleBookmark}
            />
          ) : activeTab === 'feed' ? (
            <JournalFeed
              initialFilter={feedInitialFilter}
              posts={posts}
              profiles={profiles}
              currentUser={currentUser}
              onGoToWrite={handleStartCompose}
              onOpenPost={onOpenPost}
              onToggleLike={onToggleLike}
              onToggleBookmark={onToggleBookmark}
            />
          ) : activeTab === 'write' ? (
            <JournalWrite
              initialPost={editingPost}
              onSave={handleSavePostWrapper}
              onCancel={() => {
                setEditingPostId(null);
                onTabChange('feed');
              }}
              onShowToast={onShowToast}
            />
          ) : activeTab === 'gallery' ? (
            <JournalGallery
              posts={posts}
              profiles={profiles}
              onOpenLightbox={onOpenLightbox}
              onGoToWrite={handleStartCompose}
            />
          ) : activeTab === 'timeline' ? (
            <JournalTimeline
              posts={posts}
              profiles={profiles}
              onOpenPost={onOpenPost}
            />
          ) : activeTab === 'inbox' ? (
            <JournalInbox
              profiles={profiles}
              currentUser={currentUser}
              messages={messages}
              onSend={onSendMessage}
              onMarkRead={onMarkInboxRead}
            />
          ) : activeTab === 'profile' ? (
            <JournalProfile
              profiles={profiles}
              currentUser={currentUser}
              posts={posts}
              onUpdateProfile={onUpdateProfile}
              onOpenPost={onOpenPost}
              onToggleLike={onToggleLike}
              onToggleBookmark={onToggleBookmark}
              onShowToast={onShowToast}
              onGoToTab={(tab) => handleTabNavigate(tab)}
              backgroundMusic={backgroundMusic}
              onSaveBackgroundMusic={onSaveBackgroundMusic}
              onUploadBackgroundMusic={onUploadBackgroundMusic}
              onRemoveBackgroundMusic={onRemoveBackgroundMusic}
              onPreviewBackgroundVolume={onPreviewBackgroundVolume}
              activitySummary={activitySummary}
              activeStories={activeStories}
            />
          ) : activeTab === 'settings' ? (
            <JournalSettings
              profiles={profiles}
              currentUser={currentUser}
              onSwitchProfile={onSwitchProfile}
              onLogout={onLogout}
            />
          ) : null}
        </div>

        <p className="jf-note" style={{ marginTop: '25px', textAlign: 'center' }}>
          Stories are saved online and can appear across devices. Profile selection does not securely verify Nomita or Shizuka as separate people.
        </p>
      </div>
    </section>
  );
};
