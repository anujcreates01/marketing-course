import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Profile, Story } from '../types/journal';
import {
  isJamendoConfigured,
  jamendoStreamUrl,
  searchJamendoTracks,
  type JamendoTrack,
} from '../services/jamendoMusic';

interface StoryMusicSelection {
  trackId: string;
  name: string;
  artist: string;
  image?: string;
  startSeconds: number;
  clipSeconds: 15 | 30;
}

interface StorySectionProps {
  stories: Story[];
  profiles: Profile[];
  currentUser: number;
  onAddStory: (file: File, caption: string, music?: StoryMusicSelection) => Promise<boolean>;
  onDeleteStory: (id: string) => Promise<boolean>;
  onStoryViewed: (story: Story) => void;
  onShowToast: (message: string) => void;
}

function remainingLabel(expiresAt: string, now: number): string {
  const ms = Math.max(0, new Date(expiresAt).getTime() - now);
  const minutes = Math.ceil(ms / 60000);
  if (minutes < 60) return `${minutes}m left`;
  return `${Math.ceil(minutes / 60)}h left`;
}

export const StorySection: React.FC<StorySectionProps> = ({
  stories,
  profiles,
  currentUser,
  onAddStory,
  onDeleteStory,
  onStoryViewed,
  onShowToast,
}) => {
  const [now, setNow] = useState(Date.now());
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const [musicOpen, setMusicOpen] = useState(false);
  const [musicQuery, setMusicQuery] = useState('');
  const [musicResults, setMusicResults] = useState<JamendoTrack[]>([]);
  const [musicLoading, setMusicLoading] = useState(false);
  const [selectedMusic, setSelectedMusic] = useState<JamendoTrack | null>(null);
  const [musicStartSeconds, setMusicStartSeconds] = useState(0);
  const [musicClipSeconds, setMusicClipSeconds] = useState<15 | 30>(30);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const storyMusicRef = useRef<HTMLAudioElement>(null);
  const locallyMarkedViewsRef = useRef(new Set<string>());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const activeStories = useMemo(
    () => stories.filter(story => new Date(story.expiresAt).getTime() > now),
    [stories, now]
  );

  useEffect(() => {
    if (viewerIndex !== null && viewerIndex >= activeStories.length) {
      setViewerIndex(activeStories.length ? activeStories.length - 1 : null);
    }
  }, [activeStories.length, viewerIndex]);

  const selected = viewerIndex === null ? null : activeStories[viewerIndex] ?? null;

  useEffect(() => {
    if (!selected) return;
    if (selected.authorProfileId === currentUser) return;
    const key = `${currentUser}:${selected.id}`;
    if (locallyMarkedViewsRef.current.has(key)) return;
    locallyMarkedViewsRef.current.add(key);
    onStoryViewed(selected);
  }, [selected?.id, selected?.authorProfileId, currentUser, onStoryViewed]);

  useEffect(() => {
    const audio = storyMusicRef.current;
    if (!audio || !selected?.musicTrackId) return;
    const start = Math.max(0, selected.musicStartSeconds ?? 0);
    const clip = selected.musicClipSeconds ?? 30;
    const handleTime = () => {
      if (audio.currentTime >= start + clip) {
        audio.pause();
      }
    };
    const handleReady = () => {
      try { audio.currentTime = start; } catch { /* browser may defer seeking */ }
      void audio.play().catch(() => undefined);
    };
    audio.addEventListener('timeupdate', handleTime);
    audio.addEventListener('canplay', handleReady, { once: true });
    return () => {
      audio.removeEventListener('timeupdate', handleTime);
      audio.pause();
    };
  }, [selected?.id, selected?.musicTrackId, selected?.musicStartSeconds, selected?.musicClipSeconds]);

  const resetAdd = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setPendingFile(null);
    setCaption('');
    setSaving(false);
    setMusicOpen(false);
    setMusicQuery('');
    setMusicResults([]);
    setSelectedMusic(null);
    setMusicStartSeconds(0);
    setMusicClipSeconds(30);
    setIsAddOpen(false);
  };

  const selectFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      onShowToast('Please select a photo or video.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      onShowToast('Story file is too large. Maximum size is 50 MB.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const searchMusic = async () => {
    if (!musicQuery.trim()) return;
    if (!isJamendoConfigured()) {
      onShowToast('Music needs one-time Jamendo setup.');
      return;
    }
    setMusicLoading(true);
    try {
      setMusicResults(await searchJamendoTracks(musicQuery));
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : 'Music search failed.');
    } finally {
      setMusicLoading(false);
    }
  };

  const chooseMusic = (track: JamendoTrack) => {
    setSelectedMusic(track);
    setMusicStartSeconds(0);
    const maxClip = track.duration < 30 ? 15 : 30;
    setMusicClipSeconds(maxClip as 15 | 30);
  };

  const submitStory = async () => {
    if (!pendingFile || saving) return;
    setSaving(true);
    const music = selectedMusic
      ? {
          trackId: selectedMusic.id,
          name: selectedMusic.name,
          artist: selectedMusic.artist,
          image: selectedMusic.image,
          startSeconds: musicStartSeconds,
          clipSeconds: musicClipSeconds,
        }
      : undefined;
    const saved = await onAddStory(pendingFile, caption, music);
    setSaving(false);
    if (saved) resetAdd();
  };

  return (
    <section className="story-section" aria-label="24 hour stories">
      <div className="container">
        <div className="story-heading-row">
          <div>
            <span className="section-eyebrow">✦ 24 HOUR MOMENTS</span>
            <h2 className="story-title">Stories</h2>
          </div>
          <span className="story-helper">Photos & videos disappear after 24 hours</span>
        </div>

        <div className="story-rail">
          <button type="button" className="story-add-card" onClick={() => setIsAddOpen(true)} aria-label="Add a 24 hour story">
            <span className="story-add-avatar">＋</span>
            <span>Add Story</span>
          </button>

          {activeStories.map((story, index) => {
            const author = profiles[story.authorProfileId];
            return (
              <button
                type="button"
                className="story-bubble"
                key={story.id}
                onClick={() => setViewerIndex(index)}
                aria-label={`Open ${author?.name ?? 'profile'} story`}
              >
                <span className="story-ring">
                  {story.mediaType === 'video' ? (
                    <video src={story.src} muted preload="metadata" playsInline />
                  ) : (
                    <img src={story.src} alt="" draggable={false} />
                  )}
                </span>
                <span className="story-bubble-name">{author?.name ?? 'Story'}</span>
                <span className="story-bubble-time">
                  {story.musicTrackId ? '♫ ' : ''}{remainingLabel(story.expiresAt, now)}
                </span>
              </button>
            );
          })}

          {!activeStories.length && (
            <div className="story-empty">No active stories yet. Add the first little moment ✿</div>
          )}
        </div>
      </div>

      {isAddOpen && (
        <div className="story-modal" role="dialog" aria-modal="true" aria-label="Add story">
          <div className="story-modal-card" onClick={event => event.stopPropagation()}>
            <button className="story-close" type="button" onClick={resetAdd} aria-label="Close">×</button>
            <span className="section-eyebrow">24 HOURS ONLY</span>
            <h3>Add Story</h3>
            <p>Choose a photo/video, optionally add online music, then publish.</p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              hidden
              onChange={event => selectFile(event.target.files?.[0])}
            />

            <button type="button" className="story-upload" onClick={() => fileInputRef.current?.click()}>
              {pendingFile ? 'Change Photo / Video' : '＋ Choose Photo / Video'}
            </button>

            {previewUrl && (
              <div className="story-preview">
                {pendingFile?.type.startsWith('video/') ? (
                  <video src={previewUrl} controls controlsList="nodownload noremoteplayback" disablePictureInPicture playsInline />
                ) : (
                  <img src={previewUrl} alt="Story preview" draggable={false} />
                )}
              </div>
            )}

            <button type="button" className="story-music-toggle" onClick={() => setMusicOpen(open => !open)}>
              <span>♫</span>
              <span>{selectedMusic ? `${selectedMusic.name} · ${selectedMusic.artist}` : 'Add Music'}</span>
              <span>{musicOpen ? '⌃' : '⌄'}</span>
            </button>

            {musicOpen && (
              <div className="story-music-panel">
                {!isJamendoConfigured() ? (
                  <div className="story-music-setup">
                    Music search is ready in the app, but needs a one-time Jamendo Client ID in Cloudflare.
                  </div>
                ) : (
                  <>
                    <div className="story-music-search">
                      <input
                        className="jf-input"
                        value={musicQuery}
                        onChange={event => setMusicQuery(event.target.value)}
                        onKeyDown={event => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            void searchMusic();
                          }
                        }}
                        placeholder="Search music, artist or mood…"
                      />
                      <button type="button" className="jf-btn" onClick={() => void searchMusic()}>
                        {musicLoading ? '…' : 'Search'}
                      </button>
                    </div>

                    <div className="story-music-results">
                      {musicResults.map(track => (
                        <div key={track.id} className={`story-track ${selectedMusic?.id === track.id ? 'selected' : ''}`}>
                          <img src={track.image || '/assets/sakura_hero.png'} alt="" draggable={false} />
                          <div className="story-track-info">
                            <strong>{track.name}</strong>
                            <small>{track.artist}</small>
                          </div>
                          <audio src={track.previewUrl} controls controlsList="nodownload noremoteplayback" preload="none" />
                          <button type="button" className="story-track-use" onClick={() => chooseMusic(track)}>
                            {selectedMusic?.id === track.id ? '✓ Added' : 'Use'}
                          </button>
                        </div>
                      ))}
                    </div>

                    {selectedMusic && (
                      <div className="story-music-editor">
                        <div className="story-selected-track">
                          <img src={selectedMusic.image || '/assets/sakura_hero.png'} alt="" draggable={false} />
                          <div>
                            <strong>{selectedMusic.name}</strong>
                            <small>{selectedMusic.artist}</small>
                          </div>
                          <button type="button" onClick={() => setSelectedMusic(null)}>Remove</button>
                        </div>

                        <div className="story-clip-row">
                          <span>Clip</span>
                          <button type="button" className={musicClipSeconds === 15 ? 'active' : ''} onClick={() => setMusicClipSeconds(15)}>15 sec</button>
                          <button
                            type="button"
                            className={musicClipSeconds === 30 ? 'active' : ''}
                            disabled={selectedMusic.duration < 30}
                            onClick={() => setMusicClipSeconds(30)}
                          >
                            30 sec
                          </button>
                        </div>

                        <label className="story-start-label">
                          Start at {musicStartSeconds}s
                          <input
                            type="range"
                            min={0}
                            max={Math.max(0, Math.floor(selectedMusic.duration - musicClipSeconds))}
                            value={Math.min(musicStartSeconds, Math.max(0, Math.floor(selectedMusic.duration - musicClipSeconds)))}
                            onChange={event => setMusicStartSeconds(Number(event.target.value))}
                          />
                        </label>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <textarea
              className="jf-textarea story-caption"
              value={caption}
              onChange={event => setCaption(event.target.value)}
              placeholder="Optional caption…"
              maxLength={160}
              rows={3}
            />

            <button type="button" className="btn btn-primary story-publish" onClick={submitStory} disabled={!pendingFile || saving}>
              {saving ? 'Publishing…' : 'Publish for 24 hours'}
            </button>
          </div>
        </div>
      )}

      {selected && (
        <div className="story-viewer" role="dialog" aria-modal="true" aria-label="Story viewer">
          <div className="story-viewer-card">
            <div className="story-progress">
              <span style={{ width: `${Math.max(0, Math.min(100, ((new Date(selected.expiresAt).getTime() - now) / (24 * 60 * 60 * 1000)) * 100))}%` }} />
            </div>

            <div className="story-viewer-top">
              <div className="story-viewer-author">
                <div className="story-viewer-avatar">
                  {profiles[selected.authorProfileId]?.avatar
                    ? <img src={profiles[selected.authorProfileId].avatar} alt="" draggable={false} />
                    : profiles[selected.authorProfileId]?.name?.charAt(0) ?? '?'}
                </div>
                <div>
                  <strong>{profiles[selected.authorProfileId]?.name ?? 'Story'}</strong>
                  <small>{remainingLabel(selected.expiresAt, now)}</small>
                </div>
              </div>
              <div className="story-viewer-actions">
                {selected.authorProfileId === currentUser && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (window.confirm('Delete this story now?')) {
                        const deleted = await onDeleteStory(selected.id);
                        if (deleted) setViewerIndex(null);
                      }
                    }}
                  >
                    Delete
                  </button>
                )}
                <button type="button" onClick={() => setViewerIndex(null)} aria-label="Close story">×</button>
              </div>
            </div>

            <div className="story-media">
              {selected.mediaType === 'video' ? (
                <video
                  src={selected.src}
                  controls
                  autoPlay
                  muted={Boolean(selected.musicTrackId)}
                  playsInline
                  controlsList="nodownload noremoteplayback"
                  disablePictureInPicture
                />
              ) : (
                <img src={selected.src} alt={selected.caption || 'Story'} draggable={false} />
              )}
            </div>

            {selected.musicTrackId && (
              <>
                <audio
                  ref={storyMusicRef}
                  src={jamendoStreamUrl(selected.musicTrackId)}
                  preload="auto"
                  autoPlay
                />
                <div className="story-now-playing">
                  {selected.musicImage && <img src={selected.musicImage} alt="" draggable={false} />}
                  <span>♫ <strong>{selected.musicName}</strong> · {selected.musicArtist}</span>
                </div>
              </>
            )}

            {selected.caption && <div className="story-viewer-caption">{selected.caption}</div>}

            {activeStories.length > 1 && (
              <>
                <button type="button" className="story-nav story-prev" onClick={() => setViewerIndex(index => index === null ? null : (index - 1 + activeStories.length) % activeStories.length)} aria-label="Previous story">‹</button>
                <button type="button" className="story-nav story-next" onClick={() => setViewerIndex(index => index === null ? null : (index + 1) % activeStories.length)} aria-label="Next story">›</button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
