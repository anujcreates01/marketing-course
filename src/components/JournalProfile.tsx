import React, { useState, useRef } from 'react';
import { Post, Profile } from '../types/journal';
import { UserAvatar } from './UserAvatar';
import { PostCard } from './PostCard';
import { NomitaBackgroundMusic } from './NomitaBackgroundMusic';
import type { BackgroundMusicSettings } from '../services/backgroundMusicService';

interface JournalProfileProps {
  profiles: Profile[];
  currentUser: number;
  posts: Post[];
  onUpdateProfile: (userId: number, data: Partial<Profile>) => Promise<boolean>;
  onOpenPost: (id: number) => void;
  onToggleLike: (id: number) => void;
  onToggleBookmark: (id: number) => void;
  onShowToast: (message: string) => void;
  onGoToTab: (tab: 'timeline' | 'settings') => void;
  backgroundMusic: BackgroundMusicSettings;
  onSaveBackgroundMusic: (settings: BackgroundMusicSettings) => Promise<boolean>;
  onUploadBackgroundMusic: (file: File) => Promise<boolean>;
  onRemoveBackgroundMusic: () => Promise<boolean>;
  onPreviewBackgroundVolume: (volume: number) => void;
}

export const JournalProfile: React.FC<JournalProfileProps> = ({
  profiles,
  currentUser,
  posts,
  onUpdateProfile,
  onOpenPost,
  onToggleLike,
  onToggleBookmark,
  onShowToast,
  onGoToTab,
  backgroundMusic,
  onSaveBackgroundMusic,
  onUploadBackgroundMusic,
  onRemoveBackgroundMusic,
  onPreviewBackgroundVolume,
}) => {
  const currentProfile = profiles[currentUser] || profiles[0];
  const [name, setName] = useState(currentProfile.name);
  const [bio, setBio] = useState(currentProfile.bio);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const myPosts = posts.filter((p) => p.authorProfileId === currentUser);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onShowToast('Please choose an image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      void onUpdateProfile(currentUser, { avatar: String(reader.result) }).then(saved => {
        if (saved) onShowToast('Profile picture updated!');
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (await onUpdateProfile(currentUser, { name: name.trim(), bio: bio.trim() })) onShowToast('Profile updated.');
  };

  return (
    <div>
      <div className="jf-view-title">
        <div>
          <span className="jf-eyebrow">YOUR CORNER OF THIS LITTLE WORLD</span>
          <h3>Profile</h3>
        </div>
      </div>

      <div className="jf-profile-shortcuts">
        <button type="button" className="jf-btn" onClick={() => onGoToTab('timeline')}>◷ Timeline</button>
        <button type="button" className="jf-btn" onClick={() => onGoToTab('settings')}>⚙ Settings</button>
      </div>

      <div className="jf-panel">
        <div className="jf-profile-head">
          <UserAvatar
            profile={currentProfile}
            profiles={profiles}
            style={{ width: '92px', height: '92px', fontSize: '38px' }}
          />
          <div>
            <h3>{currentProfile.name}</h3>
            <p className="jf-intro">{currentProfile.bio}</p>
          </div>
        </div>

        <form id="jfProfileForm" onSubmit={handleSubmit}>
          <div className="jf-form-row">
            <label className="jf-label" htmlFor="jfProfileName">
              Display name
            </label>
          </div>
          <input
            id="jfProfileName"
            className="jf-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={30}
            required
          />

          <div className="jf-form-row">
            <label htmlFor="jfProfileBio" className="jf-label">
              Short bio
            </label>
          </div>
          <input
            id="jfProfileBio"
            className="jf-input"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={150}
          />

          <div className="jf-editor-actions">
            <label
              className="jf-btn"
              htmlFor="jfProfilePic"
              onClick={(e) => {
                e.preventDefault();
                avatarInputRef.current?.click();
              }}
            >
              Change avatar
            </label>
            <input
              id="jfProfilePic"
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handleAvatarChange}
            />
            <button className="jf-btn-primary" type="submit">
              Save profile
            </button>
          </div>
        </form>
      </div>

      {currentUser === 0 && (
        <NomitaBackgroundMusic
          settings={backgroundMusic}
          onSave={onSaveBackgroundMusic}
          onUpload={onUploadBackgroundMusic}
          onRemove={onRemoveBackgroundMusic}
          onPreviewVolume={onPreviewBackgroundVolume}
          onShowToast={onShowToast}
        />
      )}

      <div className="jf-section-heading">
        <h4>Your stories</h4>
      </div>

      <div className="jf-grid">
        {myPosts.length > 0 ? (
          myPosts.map((p) => (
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
            <b>Your page is waiting</b>
            <div>Start writing your first journal entry.</div>
          </div>
        )}
      </div>
    </div>
  );
};
