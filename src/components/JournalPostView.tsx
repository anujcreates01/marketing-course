import React, { useState, useRef } from 'react';
import { Post, Profile, CommentItem, AudioItem } from '../types/journal';
import { UserAvatar } from './UserAvatar';
import { LikeIcon, SaveIcon } from './JournalIcons';
import { formatDate, renderMarkdown } from '../utils/formatters';

interface JournalPostViewProps {
  post: Post;
  profiles: Profile[];
  currentUser: number;
  onBack: () => void;
  onToggleLike: (id: number) => void;
  onToggleBookmark: (id: number) => void;
  onEditPost: (id: number) => void;
  onDeletePost: (id: number) => void;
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
  onOpenLightbox: (src: string, caption?: string) => void;
  onShowToast: (message: string) => void;
}

function countTotalComments(comments: CommentItem[]): number {
  return comments.reduce(
    (acc, c) => acc + 1 + (c.replies ? countTotalComments(c.replies) : 0),
    0
  );
}

export const JournalPostView: React.FC<JournalPostViewProps> = ({
  post,
  profiles,
  currentUser,
  onBack,
  onToggleLike,
  onToggleBookmark,
  onEditPost,
  onDeletePost,
  onAddComment,
  onUpdateComment,
  onDeleteComment,
  onOpenLightbox,
  onShowToast,
}) => {
  const isLiked = post.likedBy.includes(currentUser);
  const isSaved = post.bookmarks.includes(currentUser);
  const author = profiles[post.authorProfileId] || profiles[0];

  const [commentText, setCommentText] = useState('');
  const [commentImage, setCommentImage] = useState<string | null>(null);
  const [commentAudio, setCommentAudio] = useState<AudioItem | null>(null);
  const [isCommentRecording, setIsCommentRecording] = useState(false);
  const [commentRecordingSeconds, setCommentRecordingSeconds] = useState(0);

  const [replyToId, setReplyToId] = useState<number | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioFileInputRef = useRef<HTMLInputElement>(null);
  const commentTextareaRef = useRef<HTMLTextAreaElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const commentSavingRef = useRef(false);

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const remainingSecs = sec % 60;
    return `${mins}:${remainingSecs < 10 ? '0' : ''}${remainingSecs}`;
  };

  const startCommentVoiceRecording = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        onShowToast('Voice recording is not supported in this browser.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64Audio = reader.result as string;
          const durationStr = formatSeconds(commentRecordingSeconds);
          setCommentAudio({
            src: base64Audio,
            name: `Voice Thought (${durationStr || '0:05'})`,
            duration: durationStr,
          });
          onShowToast('Voice recorded for your thought! 🎙');
        };
        reader.readAsDataURL(audioBlob);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsCommentRecording(true);
      setCommentRecordingSeconds(0);
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      recordTimerRef.current = window.setInterval(() => {
        setCommentRecordingSeconds((prev) => prev + 1);
      }, 1000);
      onShowToast('Recording voice thought... 🎙');
    } catch (err) {
      console.error('Audio recording error:', err);
      onShowToast('Microphone access was denied or unavailable.');
    }
  };

  const stopCommentVoiceRecording = () => {
    if (mediaRecorderRef.current && isCommentRecording) {
      mediaRecorderRef.current.stop();
      setIsCommentRecording(false);
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
    }
  };

  const cancelCommentVoiceRecording = () => {
    if (mediaRecorderRef.current && isCommentRecording) {
      audioChunksRef.current = [];
      try {
        mediaRecorderRef.current.stop();
      } catch (_) {}
      setIsCommentRecording(false);
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      onShowToast('Voice recording cancelled.');
    }
  };

  const handleAudioFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|m4a|ogg|aac|flac|webm)$/i.test(file.name)) {
      onShowToast('Please select a valid audio file (.mp3, .wav, .m4a, etc.).');
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      onShowToast('Audio file size should be under 25MB for preview.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setCommentAudio({
        src: String(reader.result),
        name: file.name,
      });
      onShowToast(`Audio "${file.name}" attached to thought! 🎵`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleImageAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onShowToast('Please attach an image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCommentImage(String(reader.result));
      onShowToast('Photo attached to thought.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (commentSavingRef.current) return;
    const text = commentText.trim();
    if (!text && !commentAudio && !commentImage) {
      onShowToast('Please write a thought, record voice, or attach media.');
      return;
    }

    const finalText = text || (commentAudio ? `🎙 ${commentAudio.name}` : 'Photo thought');

    commentSavingRef.current = true;
    try {
    if (editingCommentId) {
      if (!await onUpdateComment(post.id, editingCommentId, finalText, commentImage, commentAudio)) return;
      onShowToast('Thought updated.');
      setEditingCommentId(null);
    } else {
      if (!await onAddComment(post.id, finalText, commentImage, commentAudio, replyToId)) return;
      onShowToast('Thought posted.');
      setReplyToId(null);
    }

    setCommentText('');
    setCommentImage(null);
    setCommentAudio(null);
    } finally { commentSavingRef.current = false; }
  };

  const handleReplyClick = (commentId: number) => {
    setReplyToId(commentId);
    setEditingCommentId(null);
    setTimeout(() => {
      commentTextareaRef.current?.focus();
    }, 50);
  };

  const handleEditClick = (comment: CommentItem) => {
    setEditingCommentId(comment.id);
    setReplyToId(null);
    setCommentText(comment.text);
    setCommentImage(comment.media || null);
    setCommentAudio(comment.audio || null);
    setTimeout(() => {
      commentTextareaRef.current?.focus();
    }, 50);
  };

  const handleCancelFormMode = () => {
    setReplyToId(null);
    setEditingCommentId(null);
    setCommentText('');
    setCommentImage(null);
    setCommentAudio(null);
  };

  const renderCommentItem = (c: CommentItem, level = 0): React.ReactNode => {
    const commentAuthor = profiles[c.authorProfileId] || profiles[0];
    const isOwner = c.authorProfileId === currentUser && !c.deleted;

    return (
      <div key={c.id} className={`jf-comment ${level > 0 ? 'jf-reply' : ''}`}>
        <div className="jf-comment-header">
          <UserAvatar profile={commentAuthor} profiles={profiles} />
          <b>{commentAuthor.name}</b>
          <span className="time">{formatDate(c.date)}</span>
        </div>
        <p className="jf-comment-text">{c.text}</p>
        {c.audio && (
          <div
            style={{
              margin: '10px 0 12px',
              padding: '10px 14px',
              background:
                'linear-gradient(135deg, rgba(201, 182, 238, 0.25), rgba(243, 184, 201, 0.25))',
              borderRadius: '12px',
              border: '1px solid var(--line)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '6px',
                fontSize: '12.5px',
                fontWeight: 600,
                color: 'var(--ink)',
              }}
            >
              <span
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #C9B6EE, #F3B8C9)',
                  display: 'inline-grid',
                  placeItems: 'center',
                  fontSize: '13px',
                }}
              >
                {c.audio.name.toLowerCase().includes('voice') ? '🎙' : '🎵'}
              </span>
              <span>{c.audio.name}</span>
              {c.audio.duration && (
                <span style={{ fontSize: '10.5px', color: 'var(--muted)', marginLeft: 'auto' }}>
                  ⏱ {c.audio.duration}
                </span>
              )}
            </div>
            <audio controls src={c.audio.src} style={{ width: '100%', height: '34px', outline: 'none' }} />
          </div>
        )}
        {c.media && (
          <img
            className="jf-comment-image"
            src={c.media}
            alt="Comment attachment"
            onClick={() => onOpenLightbox(c.media!, 'Attached thought photo')}
          />
        )}
        <div className="jf-comment-tools">
          <button
            className="jf-icon-btn"
            type="button"
            onClick={() => handleReplyClick(c.id)}
          >
            Reply ↗
          </button>
          {isOwner && (
            <>
              <button
                className="jf-icon-btn"
                type="button"
                onClick={() => handleEditClick(c)}
              >
                Edit
              </button>
              <button
                className="jf-icon-btn"
                type="button"
                onClick={() => {
                  if (confirm('Delete this thought?')) {
                    void onDeleteComment(post.id, c.id).then(deleted => { if (deleted) onShowToast('Thought deleted.'); });
                  }
                }}
              >
                Delete
              </button>
            </>
          )}
        </div>
        {c.replies && c.replies.length > 0 && (
          <div className="jf-replies-list">
            {c.replies.map((reply) => renderCommentItem(reply, level + 1))}
          </div>
        )}
      </div>
    );
  };

  const totalComments = countTotalComments(post.comments || []);

  return (
    <div>
      <button className="jf-btn" type="button" onClick={onBack}>
        ← Back to Journal
      </button>

      <article className="jf-panel jf-article" style={{ marginTop: '17px' }}>
        <span className="jf-eyebrow">A STORY TO KEEP</span>
        <h3>{post.title || 'Untitled'}</h3>
        <div className="jf-author">
          <UserAvatar profile={author} profiles={profiles} />
          <span>
            {author.name} &nbsp; · &nbsp; {formatDate(post.date)}
          </span>
        </div>

        {post.media && post.media.length > 0 && (
          post.media[0].kind === 'video' ? (
            <video className="jf-cover" src={post.media[0].src} controls preload="metadata" />
          ) : post.media[0].src === 'sakura' ? (
            <div
              className="jf-cover"
              role="img"
              aria-label="Original Sakura Sunset artwork"
              onClick={() => onOpenLightbox('sakura', post.media[0].caption)}
              style={{ cursor: 'pointer' }}
            />
          ) : (
            <img
              className="jf-cover"
              src={post.media[0].src}
              alt={post.media[0].caption || 'Post photograph'}
              onClick={() => onOpenLightbox(post.media[0].src, post.media[0].caption)}
              style={{ cursor: 'pointer' }}
            />
          )
        )}

        {post.audio && (
          <div
            style={{
              margin: '16px 0 22px',
              padding: '16px 20px',
              background:
                'linear-gradient(135deg, rgba(201, 182, 238, 0.28), rgba(243, 184, 201, 0.32), rgba(255, 233, 160, 0.22))',
              border: '1px solid var(--line)',
              borderRadius: '16px',
              boxShadow: '0 6px 20px rgba(75, 58, 148, 0.08)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
                marginBottom: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #C9B6EE, #F3B8C9)',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: '18px',
                    color: '#3B2A4F',
                    boxShadow: '0 4px 12px rgba(201, 60, 120, 0.2)',
                  }}
                >
                  {post.audio.name.toLowerCase().includes('voice') ? '🎙' : '🎵'}
                </span>
                <div>
                  <div
                    style={{
                      fontFamily: 'Playfair Display, serif',
                      fontWeight: 600,
                      fontSize: '16px',
                      color: 'var(--ink)',
                    }}
                  >
                    {post.audio.name}
                  </div>
                  <span
                    style={{
                      fontSize: '10.5px',
                      color: 'var(--muted)',
                      letterSpacing: '1px',
                      textTransform: 'uppercase',
                    }}
                  >
                    Attached Audio Story
                  </span>
                </div>
              </div>

              {post.audio.duration && (
                <span
                  style={{
                    fontSize: '11px',
                    padding: '3px 10px',
                    borderRadius: '999px',
                    background: 'var(--card)',
                    border: '1px solid var(--line)',
                    color: 'var(--muted)',
                  }}
                >
                  ⏱ {post.audio.duration}
                </span>
              )}
            </div>

            <audio
              controls
              src={post.audio.src}
              style={{
                width: '100%',
                height: '38px',
                borderRadius: '999px',
                outline: 'none',
              }}
            />
          </div>
        )}

        <div
          className="jf-prose"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(post.body) }}
        />

        {post.media && post.media.length > 1 && (
          <div>
            {post.media.slice(1).map((m, i) => (
              <figure key={i}>
                {m.kind === 'video' ? <video src={m.src} controls preload="metadata" style={{ maxWidth: '100%', borderRadius: '15px' }} /> : <img
                  src={m.src === 'sakura' ? '/assets/sakura_hero.png' : m.src}
                  alt={m.caption || 'Journal photo'}
                  onClick={() => onOpenLightbox(m.src, m.caption)}
                  style={{ cursor: 'pointer' }}
                />}
                {m.caption && <figcaption>{m.caption}</figcaption>}
              </figure>
            ))}
          </div>
        )}

        <div className="jf-actions">
          {post.status === 'published' && <button
            className={`jf-icon-btn ${isLiked ? 'on' : ''}`}
            type="button"
            onClick={() => onToggleLike(post.id)}
          >
            <LikeIcon /> {post.likedBy.length} Likes
          </button>}
          {post.status === 'published' && <button
            className={`jf-icon-btn ${isSaved ? 'on' : ''}`}
            type="button"
            onClick={() => onToggleBookmark(post.id)}
          >
            <SaveIcon /> {isSaved ? 'Saved' : 'Save'}
          </button>}
          <span className="jf-spacer" />
          {post.authorProfileId === currentUser && (
            <>
              <button
                className="jf-btn"
                type="button"
                onClick={() => onEditPost(post.id)}
              >
                Edit post
              </button>
              <button
                className="jf-btn"
                type="button"
                onClick={() => {
                  if (confirm('Delete this story?')) {
                    onDeletePost(post.id);
                  }
                }}
              >
                Delete
              </button>
            </>
          )}
        </div>
      </article>

      <section className="jf-panel" style={{ marginTop: '20px' }} id="jfThoughts">
        <div className="jf-view-title">
          <div>
            <span className="jf-eyebrow">SHARE THE LITTLE THINGS</span>
            <h3>Thoughts & Replies</h3>
          </div>
          <span className="jf-note">{totalComments} comments</span>
        </div>

        {post.comments && post.comments.length > 0 ? (
          post.comments.map((c) => renderCommentItem(c, 0))
        ) : (
          <div className="jf-empty">
            <span aria-hidden="true">✿</span>
            <b>No thoughts yet</b>
            <div>Share the first thought on this story.</div>
          </div>
        )}

        <form id="jfCommentForm" className="jf-comment-form" onSubmit={handleCommentSubmit}>
          <div className="jf-form-row">
            <b className="jf-label">
              {editingCommentId
                ? 'Editing your thought'
                : replyToId
                ? 'Replying to a comment'
                : 'Leave a thought'}
            </b>
            {(replyToId !== null || editingCommentId !== null) && (
              <button
                className="jf-textlink"
                type="button"
                onClick={handleCancelFormMode}
              >
                Cancel
              </button>
            )}
          </div>
          <textarea
            className="jf-textarea"
            id="jfCommentInput"
            ref={commentTextareaRef}
            placeholder="Share your thoughts…"
            maxLength={3000}
            required={!commentImage && !commentAudio}
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
          />
          {/* Active Voice Recording Bar */}
          {isCommentRecording && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 16px',
                background: 'linear-gradient(135deg, rgba(201, 60, 120, 0.12), rgba(243, 184, 201, 0.28))',
                border: '1.5px solid #C93C78',
                borderRadius: '14px',
                marginTop: '10px',
                marginBottom: '10px',
                animation: 'pulse 1.8s infinite ease-in-out',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    background: '#C93C78',
                    boxShadow: '0 0 10px #C93C78',
                  }}
                />
                <b style={{ color: '#C93C78', fontSize: '13px' }}>
                  Recording thought: {formatSeconds(commentRecordingSeconds)}
                </b>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="jf-btn-primary"
                  style={{ padding: '6px 14px', fontSize: '12px' }}
                  onClick={stopCommentVoiceRecording}
                >
                  ✓ Done
                </button>
                <button
                  type="button"
                  className="jf-btn"
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                  onClick={cancelCommentVoiceRecording}
                >
                  ✕ Cancel
                </button>
              </div>
            </div>
          )}

          {/* Attached Audio Preview */}
          {commentAudio && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '10px 14px',
                background: 'linear-gradient(135deg, rgba(201, 182, 238, 0.25), rgba(243, 184, 201, 0.25))',
                border: '1px solid var(--line)',
                borderRadius: '12px',
                marginTop: '10px',
                marginBottom: '10px',
              }}
            >
              <span
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #C9B6EE, #F3B8C9)',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: '16px',
                  color: '#3B2A4F',
                  flexShrink: 0,
                }}
              >
                {commentAudio.name.toLowerCase().includes('voice') ? '🎙' : '🎵'}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '12.5px',
                    fontWeight: 600,
                    color: 'var(--ink)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    marginBottom: '4px',
                  }}
                >
                  {commentAudio.name}
                </div>
                <audio controls src={commentAudio.src} style={{ width: '100%', height: '30px', outline: 'none' }} />
              </div>
              <button
                className="jf-textlink"
                type="button"
                style={{ color: '#C93C78', fontSize: '12px', flexShrink: 0 }}
                onClick={() => setCommentAudio(null)}
              >
                Remove
              </button>
            </div>
          )}

          {/* Attached Photo Preview */}
          {commentImage && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '8px 12px',
                background: 'rgba(255, 233, 160, 0.25)',
                border: '1px solid var(--line)',
                borderRadius: '10px',
                marginTop: '8px',
                marginBottom: '8px',
              }}
            >
              <img
                src={commentImage}
                alt="Attached preview"
                style={{ width: '36px', height: '36px', borderRadius: '6px', objectFit: 'cover' }}
              />
              <span className="jf-note" style={{ flex: 1, fontSize: '12px' }}>Photo ready to post</span>
              <button
                className="jf-textlink"
                type="button"
                style={{ color: '#C93C78', fontSize: '12px' }}
                onClick={() => setCommentImage(null)}
              >
                Remove
              </button>
            </div>
          )}

          <div className="jf-editor-actions" style={{ flexWrap: 'wrap', gap: '8px' }}>
            <button
              className="jf-btn"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach a photo"
            >
              📷 Photo
            </button>
            <input
              type="file"
              id="jfCommentFile"
              ref={fileInputRef}
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleImageAttach}
            />

            <button
              className={`jf-btn ${isCommentRecording ? 'on' : ''}`}
              type="button"
              onClick={isCommentRecording ? stopCommentVoiceRecording : startCommentVoiceRecording}
              title="Record voice note directly using microphone"
              style={
                isCommentRecording
                  ? {
                      borderColor: '#C93C78',
                      background: 'rgba(201, 60, 120, 0.15)',
                      color: '#C93C78',
                      fontWeight: 600,
                    }
                  : {}
              }
            >
              {isCommentRecording ? `🔴 Stop (${formatSeconds(commentRecordingSeconds)})` : '🎙 Voice note'}
            </button>

            <button
              className="jf-btn"
              type="button"
              onClick={() => audioFileInputRef.current?.click()}
              title="Attach any MP3 or audio voice recording (.mp3, .wav, .m4a, .ogg, .aac, .flac)"
            >
              🎵 MP3 / Audio
            </button>
            <input
              type="file"
              id="jfCommentAudioFile"
              ref={audioFileInputRef}
              accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac,.flac,.webm"
              style={{ display: 'none' }}
              onChange={handleAudioFilesSelected}
            />

            {(commentImage || commentAudio) && (
              <span className="jf-note" style={{ alignSelf: 'center', fontSize: '11.5px' }}>
                ✓ Media attached
              </span>
            )}

            <span className="jf-spacer" />
            <button className="jf-btn-primary" type="submit">
              {editingCommentId ? 'Save Changes' : 'Post Thought'} →
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
