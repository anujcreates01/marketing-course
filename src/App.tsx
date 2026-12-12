import React, { useState, useEffect, useRef } from 'react';
import { Post, Profile, JournalTab, Chapter, MediaItem, AudioItem, Story } from './types/journal';
import { journalService } from './services/supabaseJournalService';
import { storyService } from './services/supabaseStoryService';
import { storiesService } from './services/supabaseStoriesService';
import { backgroundMusicService, type BackgroundMusicSettings } from './services/backgroundMusicService';
import { jamendoStreamUrl } from './services/jamendoMusic';
import { clearLegacyStoredAuthSession, getSharedAuthEmail, getSupabaseClient } from './lib/supabase';
import { activityService, type NomitaActivitySummary } from './services/activityService';
import { directMessageService, type DirectMessage } from './services/directMessageService';
import { PasswordGate } from './components/PasswordGate';
import { ProfilePicker } from './components/ProfilePicker';
import { ParticleLayer } from './components/ParticleLayer';
import { HeroSection } from './components/HeroSection';
import { StorySection } from './components/StorySection';
import { ChaptersSection } from './components/ChaptersSection';
import { ChapterModal } from './components/ChapterModal';
import { AddChapterModal } from './components/AddChapterModal';
import { EditChapterModal } from './components/EditChapterModal';
import { GallerySection } from './components/GallerySection';
import { LetterSection } from './components/LetterSection';
import { JournalApp } from './components/JournalApp';
import { Footer } from './components/Footer';
import { LightboxModal } from './components/LightboxModal';
import { Toast } from './components/Toast';
import { canManageStoryContent } from './utils/storyOwnership';

export default function App() {
  const [authState, setAuthState] = useState<'locked' | 'profile_picker' | 'unlocked'>('locked');
  const [currentUser, setCurrentUser] = useState<number>(0);
  const [profiles, setProfiles] = useState<Profile[]>(() => journalService.getProfiles());
  const [posts, setPosts] = useState<Post[]>(() => journalService.getPosts(0));
  const [chapters, setChapters] = useState<Chapter[]>(() => storyService.getChapters());
  const [stories, setStories] = useState<Story[]>([]);
  const [backgroundMusic, setBackgroundMusic] = useState<BackgroundMusicSettings>({ volume: 0.35 });
  const [backgroundMuted, setBackgroundMuted] = useState(false);
  const [activitySummary, setActivitySummary] = useState<NomitaActivitySummary>({ recentVisits: [], storyViews: {} });
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [isAddChapterOpen, setIsAddChapterOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<Chapter | null>(null);
  const [activeTab, setActiveTab] = useState<JournalTab>('home');
  const [activePostId, setActivePostId] = useState<number | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<Chapter | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; caption?: string } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const realtimeCleanupRef = useRef<Array<() => void>>([]);
  const backgroundAudioRef = useRef<HTMLAudioElement | null>(null);

  // Manage body class for locked state
  useEffect(() => {
    if (authState !== 'unlocked') {
      document.body.classList.add('demo-locked');
    } else {
      document.body.classList.remove('demo-locked');
    }
  }, [authState]);

  useEffect(() => storyService.subscribe(() => setChapters(storyService.getChapters())), []);
  useEffect(() => journalService.subscribe(() => {
    setProfiles(journalService.getProfiles());
    setPosts(journalService.getPosts(currentUserRef.current));
  }), []);

  useEffect(() => {
    clearLegacyStoredAuthSession();

    const blockMediaContextMenu = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (target?.closest('img, audio, video')) event.preventDefault();
    };
    const blockMediaDrag = (event: DragEvent) => {
      const target = event.target as Element | null;
      if (target?.closest('img, audio, video')) event.preventDefault();
    };
    const blockSaveShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') event.preventDefault();
    };

    document.addEventListener('contextmenu', blockMediaContextMenu, true);
    document.addEventListener('dragstart', blockMediaDrag, true);
    window.addEventListener('keydown', blockSaveShortcut, true);

    return () => {
      document.removeEventListener('contextmenu', blockMediaContextMenu, true);
      document.removeEventListener('dragstart', blockMediaDrag, true);
      window.removeEventListener('keydown', blockSaveShortcut, true);
      realtimeCleanupRef.current.forEach(cleanup => cleanup());
      realtimeCleanupRef.current = [];
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleUnlockPassword = async (password: string): Promise<boolean> => {
    try {
      const db = getSupabaseClient();
      const { data: authData, error } = await db.auth.signInWithPassword({ email: getSharedAuthEmail(), password });
      if (error) return false;

      const [, , , loadedBackgroundMusic] = await Promise.all([
        journalService.load(),
        storyService.load(),
        storiesService.load(),
        backgroundMusicService.load(),
      ]);
      setStories(storiesService.getStories());
      setBackgroundMusic(loadedBackgroundMusic);
      setAuthState('profile_picker');
      if (!realtimeCleanupRef.current.length) realtimeCleanupRef.current = [journalService.startRealtime(() => {}), storyService.startRealtime()];
      try { await storyService.importLocalData(); }
      catch (importError) { console.error('Legacy browser import failed:', importError); showToast('Some local stories could not be imported. They remain in this browser.'); }
      return true;
    } catch (error) {
      console.error('Sign in failed:', error);
      return false;
    }
  };

  useEffect(() => {
    if (authState !== 'unlocked' || currentUser !== 0) return;
    let cancelled = false;

    const refresh = async () => {
      try {
        const nomitaStoryIds = stories.filter(story => story.authorProfileId === 0).map(story => story.id);
        const summary = await activityService.loadNomitaSummary(nomitaStoryIds);
        if (!cancelled) setActivitySummary(summary);
      } catch (error) {
        console.warn('Could not refresh activity summary:', error);
      }
    };

    void refresh();
    const timer = window.setInterval(() => void refresh(), 30000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [authState, currentUser, stories]);

  useEffect(() => {
    if (authState !== 'unlocked') return;
    let cancelled = false;

    const refreshMessages = async () => {
      try {
        const [loaded, unread] = await Promise.all([
          directMessageService.loadConversation(),
          directMessageService.unreadCount(currentUser),
        ]);
        if (cancelled) return;
        setMessages(loaded);
        setUnreadMessages(unread);
      } catch (error) {
        console.warn('Could not refresh inbox:', error);
      }
    };

    void refreshMessages();
    const timer = window.setInterval(() => void refreshMessages(), 12000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [authState, currentUser]);

  const handleSelectProfile = (id: number) => {
    void activityService.recordProfileVisit(id).catch(error => {
      console.warn('Could not record profile visit:', error);
    });
    if (id === 0) {
      const nomitaStoryIds = stories.filter(story => story.authorProfileId === 0).map(story => story.id);
      void activityService.loadNomitaSummary(nomitaStoryIds)
        .then(setActivitySummary)
        .catch(error => console.warn('Could not load activity summary:', error));
    }
    setBackgroundMuted(false);
    if (backgroundAudioRef.current && (backgroundMusic.trackId || backgroundMusic.playbackUrl)) {
      backgroundAudioRef.current.muted = false;
      backgroundAudioRef.current.volume = backgroundMusic.volume;
      void backgroundAudioRef.current.play().catch(() => undefined);
    }
    setCurrentUser(id);
    setUnreadMessages(0);
    void Promise.all([
      directMessageService.loadConversation(),
      directMessageService.unreadCount(id),
    ]).then(([loaded, unread]) => {
      setMessages(loaded);
      setUnreadMessages(unread);
    }).catch(error => console.warn('Could not load inbox for selected profile:', error));
    setPosts(journalService.getPosts(id));
    setActivePostId(null);
    setActiveTab('home');
    setSelectedChapter(null);
    setEditingChapter(null);
    setIsAddChapterOpen(false);
    setAuthState('unlocked');
    window.scrollTo({ top: 0, behavior: 'instant' });
    showToast('Shared stories are saved online. Profile selection is not secure person-level login.');
  };

  const handleSwitchProfile = () => {
    backgroundAudioRef.current?.pause();
    setActivePostId(null);
    setActiveTab('home');
    setSelectedChapter(null);
    setEditingChapter(null);
    setIsAddChapterOpen(false);
    setAuthState('profile_picker');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    backgroundAudioRef.current?.pause();
    realtimeCleanupRef.current.forEach(cleanup => cleanup());
    realtimeCleanupRef.current = [];
    const { error } = await getSupabaseClient().auth.signOut();
    if (error) {
      realtimeCleanupRef.current = [journalService.startRealtime(() => {}), storyService.startRealtime()];
      showToast('Could not sign out. Please try again.');
      return;
    }
    setAuthState('locked');
    setActivePostId(null);
    setActiveTab('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSavePost = async (data: {
    id?: number;
    title: string;
    body: string;
    media: MediaItem[];
    audio?: AudioItem | null;
    status: 'published' | 'draft';
  }): Promise<boolean> => {
    try {
      await journalService.savePost({ ...data, owner: currentUser }, currentUser);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Story could not be saved.');
      return false;
    }
    setPosts(journalService.getPosts(currentUser));
    setActivePostId(null);
    setActiveTab('feed');
    showToast(
      data.status === 'draft'
        ? 'Draft saved.'
        : 'Story published!'
    );
    return true;
  };

  const handleDeletePost = async (id: number) => {
    try {
    const success = await journalService.deletePost(id, currentUser);
    if (success) {
      setPosts(journalService.getPosts(currentUser));
      setActivePostId(null);
      setActiveTab('feed');
      showToast('Story deleted.');
    }
    } catch (error) { showToast(error instanceof Error ? error.message : 'Story could not be deleted.'); }
  };

  const handleToggleLike = async (id: number) => {
    try { await journalService.toggleLike(id, currentUser); }
    catch (error) { showToast(error instanceof Error ? error.message : 'Like could not be saved.'); }
  };

  const handleToggleBookmark = async (id: number) => {
    try {
      const isSaved = await journalService.toggleBookmark(id, currentUser);
      showToast(isSaved ? 'Story bookmarked.' : 'Bookmark removed.');
    } catch (error) { showToast(error instanceof Error ? error.message : 'Bookmark could not be saved.'); }
  };

  const handleAddComment = async (
    postId: number,
    text: string,
    media?: string | null,
    audio?: AudioItem | null,
    replyToId?: number | null
  ): Promise<boolean> => {
    try { await journalService.addComment(postId, currentUser, text, media, audio, replyToId); return true; }
    catch (error) { showToast(error instanceof Error ? error.message : 'Thought could not be saved.'); return false; }
  };

  const handleUpdateComment = async (
    postId: number,
    commentId: number,
    text: string,
    media?: string | null,
    audio?: AudioItem | null
  ): Promise<boolean> => {
    try { return await journalService.updateComment(postId, commentId, currentUser, text, media, audio); }
    catch (error) { showToast(error instanceof Error ? error.message : 'Thought could not be updated.'); return false; }
  };

  const handleDeleteComment = async (postId: number, commentId: number): Promise<boolean> => {
    try { return await journalService.deleteComment(postId, commentId, currentUser); }
    catch (error) { showToast(error instanceof Error ? error.message : 'Thought could not be deleted.'); return false; }
  };

  const handleUpdateProfile = async (userId: number, data: Partial<Profile>): Promise<boolean> => {
    if (userId !== currentUser) return false;
    try { await journalService.updateProfile(userId, data); return true; }
    catch (error) { showToast(error instanceof Error ? error.message : 'Profile could not be saved.'); return false; }
  };

  const handleOpenPost = (id: number) => {
    setActivePostId(id);
    const journalEl = document.getElementById('journal');
    if (journalEl) {
      journalEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleClosePost = () => {
    setActivePostId(null);
    setActiveTab('feed');
  };

  const handleNavigateToJournal = () => {
    const journalEl = document.getElementById('journal');
    if (journalEl) {
      journalEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleAddStory = async (
    file: File,
    caption: string,
    music?: {
      trackId: string;
      name: string;
      artist: string;
      image?: string;
      startSeconds: number;
      clipSeconds: 15 | 30;
    }
  ): Promise<boolean> => {
    try {
      await storiesService.addStory(file, caption, currentUser, music);
      setStories(storiesService.getStories());
      showToast('Story published for 24 hours ✦');
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Story could not be published.');
      return false;
    }
  };

  const handleStoryViewed = (story: Story) => {
    if (currentUser !== 1 || story.authorProfileId !== 0) return;
    void activityService.markStoryViewed(story.id, currentUser).catch(error => {
      console.warn('Could not save story view:', error);
    });
  };

  const handleDeleteStory = async (id: string): Promise<boolean> => {
    try {
      const deleted = await storiesService.deleteStory(id, currentUser);
      if (!deleted) {
        showToast('Only the profile that posted this story can delete it.');
        return false;
      }
      setStories(storiesService.getStories());
      showToast('Story deleted.');
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Story could not be deleted.');
      return false;
    }
  };


  const handleSendMessage = async (body: string): Promise<boolean> => {
    try {
      const sent = await directMessageService.send(currentUser, body);
      setMessages(prev => [...prev.filter(item => item.id !== sent.id), sent].sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Message could not be sent.');
      return false;
    }
  };

  const handleMarkInboxRead = async (): Promise<void> => {
    try {
      await directMessageService.markInboxRead(currentUser);
      setUnreadMessages(0);
      setMessages(prev => prev.map(message => (
        message.recipientProfileId === currentUser && !message.readAt
          ? { ...message, readAt: new Date().toISOString() }
          : message
      )));
    } catch (error) {
      console.warn('Could not mark inbox read:', error);
    }
  };

  const handleSaveBackgroundMusic = async (settings: BackgroundMusicSettings): Promise<boolean> => {
    if (currentUser !== 0) {
      showToast('Only Nomita can change the background music.');
      return false;
    }
    try {
      const saved = await backgroundMusicService.save(settings);
      setBackgroundMusic(saved);
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Background music could not be saved.');
      return false;
    }
  };

  const handleUploadBackgroundMusic = async (file: File): Promise<boolean> => {
    if (currentUser !== 0) {
      showToast('Only Nomita can upload background music.');
      return false;
    }
    try {
      const saved = await backgroundMusicService.upload(file, backgroundMusic.volume);
      setBackgroundMusic(saved);
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Background music upload failed.');
      return false;
    }
  };

  const handleRemoveBackgroundMusic = async (): Promise<boolean> => {
    if (currentUser !== 0) {
      showToast('Only Nomita can remove background music.');
      return false;
    }
    try {
      const saved = await backgroundMusicService.clear(backgroundMusic);
      backgroundAudioRef.current?.pause();
      setBackgroundMusic(saved);
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Background music could not be removed.');
      return false;
    }
  };

  const handlePreviewBackgroundVolume = (volume: number) => {
    const safeVolume = Math.min(1, Math.max(0, volume));
    setBackgroundMusic((prev) => ({ ...prev, volume: safeVolume }));
    if (backgroundAudioRef.current) {
      backgroundAudioRef.current.volume = safeVolume;
    }
  };

  const toggleBackgroundMute = () => {
    const audio = backgroundAudioRef.current;
    const nextMuted = !backgroundMuted;
    setBackgroundMuted(nextMuted);
    if (!audio) return;
    audio.muted = nextMuted;
    if (!nextMuted) {
      audio.volume = backgroundMusic.volume;
      void audio.play().catch(() => undefined);
    }
  };

  useEffect(() => {
    const audio = backgroundAudioRef.current;
    if (!audio) return;
    audio.volume = backgroundMusic.volume;
    audio.muted = backgroundMuted;
  }, [backgroundMusic.volume, backgroundMuted]);

  useEffect(() => {
    if (authState !== 'unlocked' || !(backgroundMusic.trackId || backgroundMusic.playbackUrl) || backgroundMuted) return;
    const audio = backgroundAudioRef.current;
    if (!audio) return;

    const tryPlay = () => {
      audio.volume = backgroundMusic.volume;
      audio.muted = false;
      void audio.play().catch(() => undefined);
    };

    tryPlay();
    const resumeOnInteraction = () => tryPlay();
    document.addEventListener('pointerdown', resumeOnInteraction, { once: true });
    document.addEventListener('keydown', resumeOnInteraction, { once: true });
    return () => {
      document.removeEventListener('pointerdown', resumeOnInteraction);
      document.removeEventListener('keydown', resumeOnInteraction);
    };
  }, [authState, backgroundMusic.trackId, backgroundMusic.playbackUrl, backgroundMusic.sourceType, backgroundMusic.volume, backgroundMuted]);

  const handleSaveChapter = async (chapterData: Omit<Chapter, 'id'>): Promise<boolean> => {
    try {
      await storyService.addChapter(chapterData, currentUser);
      setChapters(storyService.getChapters());
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Chapter could not be saved.');
      return false;
    }
  };

  const handleUpdateChapter = async (updatedChapter: Chapter): Promise<boolean> => {
    try {
      const saved = await storyService.updateChapter(updatedChapter, currentUser, editingChapter ?? undefined);
      if (!saved) return false;
      setChapters(storyService.getChapters());
      if (selectedChapter && selectedChapter.id === updatedChapter.id) {
        setSelectedChapter(saved);
      }
      const displayNumber = storyService.getChapters().findIndex(ch => ch.id === updatedChapter.id) + 1;
      showToast(`Chapter ${String(displayNumber || updatedChapter.id).padStart(2, '0')} updated! 🌸`);
      return true;
    } catch (error) {
      setChapters(storyService.getChapters());
      showToast(error instanceof Error ? error.message : 'Chapter could not be updated.');
      return false;
    }
  };

  const handleDeleteChapter = async (id: number): Promise<boolean> => {
    try {
      const original = selectedChapter?.id === id ? selectedChapter : editingChapter?.id === id ? editingChapter : chapters.find(ch => ch.id === id);
      if (!await storyService.deleteChapter(id, currentUser, original)) return false;
      setChapters(storyService.getChapters());
      if (selectedChapter && selectedChapter.id === id) {
        setSelectedChapter(null);
      }
      if (editingChapter && editingChapter.id === id) {
        setEditingChapter(null);
      }
      showToast('Chapter deleted.');
      return true;
    } catch (error) {
      setChapters(storyService.getChapters());
      showToast(error instanceof Error ? error.message : 'Chapter could not be deleted.');
      return false;
    }
  };

  return (
    <>
      <a className="skip-link" href="#chapters">
        Skip to stories
      </a>

      {/* Floating interactive particles (Sakura petals, leaves, and blossom flowers) */}
      <ParticleLayer />

      {/* Authentication Gates */}
      {authState === 'locked' && (
        <PasswordGate onUnlock={handleUnlockPassword} />
      )}

      {authState === 'profile_picker' && (
        <ProfilePicker
          profiles={profiles}
          onSelect={handleSelectProfile}
        />
      )}

      {/* Main Website (visible once unlocked, hidden while locked) */}
      <div style={{ display: authState === 'unlocked' ? 'block' : 'none' }}>
        <HeroSection
          onShowToast={showToast}
          onNavigateToJournal={handleNavigateToJournal}
        />

        <main>
          <StorySection
            stories={stories}
            profiles={profiles}
            currentUser={currentUser}
            onAddStory={handleAddStory}
            onDeleteStory={handleDeleteStory}
            onStoryViewed={handleStoryViewed}
            onShowToast={showToast}
          />

          <ChaptersSection
            chapters={chapters}
            profiles={profiles}
            currentUser={currentUser}
            onSelectChapter={(ch) => setSelectedChapter(ch)}
            onOpenAddChapter={() => setIsAddChapterOpen(true)}
            onEditChapter={(ch) => setEditingChapter(ch)}
            onDeleteChapter={handleDeleteChapter}
          />

          <GallerySection
            profiles={profiles}
            currentUser={currentUser}
            onShowToast={showToast}
            onOpenLightbox={(src, caption) => setLightboxImage({ src, caption })}
          />

          <LetterSection />

          <JournalApp
            posts={posts}
            profiles={profiles}
            currentUser={currentUser}
            activeTab={activeTab}
            activePostId={activePostId}
            onTabChange={(t) => {
              setActiveTab(t);
              setActivePostId(null);
            }}
            onOpenPost={handleOpenPost}
            onClosePost={handleClosePost}
            onSwitchProfile={handleSwitchProfile}
            onLogout={handleLogout}
            onSavePost={handleSavePost}
            onDeletePost={handleDeletePost}
            onToggleLike={handleToggleLike}
            onToggleBookmark={handleToggleBookmark}
            onAddComment={handleAddComment}
            onUpdateComment={handleUpdateComment}
            onDeleteComment={handleDeleteComment}
            onUpdateProfile={handleUpdateProfile}
            onOpenLightbox={(src, caption) => setLightboxImage({ src, caption })}
            onShowToast={showToast}
            backgroundMusic={backgroundMusic}
            onSaveBackgroundMusic={handleSaveBackgroundMusic}
            onUploadBackgroundMusic={handleUploadBackgroundMusic}
            onRemoveBackgroundMusic={handleRemoveBackgroundMusic}
            onPreviewBackgroundVolume={handlePreviewBackgroundVolume}
            activitySummary={activitySummary}
            activeStories={stories}
            messages={messages}
            unreadMessages={unreadMessages}
            onSendMessage={handleSendMessage}
            onMarkInboxRead={handleMarkInboxRead}
          />
        </main>

        <Footer />
      </div>

      {(backgroundMusic.trackId || backgroundMusic.playbackUrl) && (
        <audio
          ref={backgroundAudioRef}
          src={backgroundMusic.sourceType === 'upload' ? backgroundMusic.playbackUrl : jamendoStreamUrl(backgroundMusic.trackId ?? '')}
          loop
          preload="auto"
        />
      )}

      {authState === 'unlocked' && (backgroundMusic.trackId || backgroundMusic.playbackUrl) && (
        <button
          type="button"
          className={`background-mute-button ${backgroundMuted ? 'is-muted' : ''}`}
          onClick={toggleBackgroundMute}
          aria-label={backgroundMuted ? 'Unmute background music' : 'Mute background music'}
          title={backgroundMuted ? 'Unmute music' : 'Mute music'}
        >
          <span aria-hidden="true">{backgroundMuted ? '🔇' : '🔊'}</span>
        </button>
      )}

      {/* Dialog Modals */}
      <ChapterModal
        chapter={selectedChapter}
        authorName={selectedChapter?.authorProfileId === undefined ? undefined : profiles[selectedChapter.authorProfileId]?.name}
        displayNumber={selectedChapter ? chapters.findIndex(ch => ch.id === selectedChapter.id) + 1 : undefined}
        onClose={() => setSelectedChapter(null)}
        onEditChapter={selectedChapter && canManageStoryContent(selectedChapter.authorProfileId, currentUser) ? (ch) => setEditingChapter(ch) : undefined}
        onDeleteChapter={selectedChapter && canManageStoryContent(selectedChapter.authorProfileId, currentUser) ? handleDeleteChapter : undefined}
        onOpenLightbox={(src, caption) => setLightboxImage({ src, caption })}
      />

      <AddChapterModal
        key={authState === 'unlocked' ? currentUser : 'closed'}
        isOpen={isAddChapterOpen}
        nextChapterNumber={chapters.length + 1}
        onClose={() => setIsAddChapterOpen(false)}
        onSaveChapter={handleSaveChapter}
        onShowToast={showToast}
      />

      <EditChapterModal
        isOpen={Boolean(editingChapter && canManageStoryContent(editingChapter.authorProfileId, currentUser))}
        chapter={editingChapter && canManageStoryContent(editingChapter.authorProfileId, currentUser) ? editingChapter : null}
        displayNumber={editingChapter ? chapters.findIndex(ch => ch.id === editingChapter.id) + 1 : undefined}
        onClose={() => setEditingChapter(null)}
        onSaveChapter={handleUpdateChapter}
        onDeleteChapter={handleDeleteChapter}
        onShowToast={showToast}
      />

      <LightboxModal
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
      />

      <Toast message={toastMessage} />
    </>
  );
}
