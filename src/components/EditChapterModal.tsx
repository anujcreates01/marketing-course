import React, { useState, useRef, useEffect } from 'react';
import { Chapter, ChapterPhoto, AudioItem } from '../types/journal';
import { useAudioRecorder } from '../hooks/useAudioRecorder';
import { useAudioUrls } from '../hooks/useAudioUrls';
import { AUDIO_FILE_ACCEPT, createUploadedAudio, formatAudioSeconds, releaseAudio, repairAudioElementDuration, validateAudioFile } from '../utils/audioMedia';

interface EditChapterModalProps {
  isOpen: boolean;
  chapter: Chapter | null;
  displayNumber?: number;
  onClose: () => void;
  onSaveChapter: (updatedChapter: Chapter) => Promise<boolean>;
  onDeleteChapter: (id: number) => Promise<boolean>;
  onShowToast: (message: string) => void;
}

export const EditChapterModal: React.FC<EditChapterModalProps> = ({
  isOpen,
  chapter,
  displayNumber,
  onClose,
  onSaveChapter,
  onDeleteChapter,
  onShowToast,
}) => {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState<ChapterPhoto[]>([]);
  const [coverPhotoIndex, setCoverPhotoIndex] = useState<number>(0);
  const [audios, setAudios] = useState<AudioItem[]>([]);

  // Voice recording state
  const { isRecording, recordingSeconds, start, stop, cancel } = useAudioRecorder(onShowToast);
  const { track, release, releaseAll, isActive } = useAudioUrls();
  const audioSession = useRef(0);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);

  // Prepopulate form when chapter opens
  useEffect(() => {
    if (chapter && isOpen) {
      setTitle(chapter.title || '');
      setSubtitle(chapter.subtitle || '');
      setBody(chapter.body || '');

      // Load photos
      if (chapter.images && chapter.images.length > 0) {
        setPhotos(chapter.images);
        const coverIdx = chapter.images.findIndex((p) => p.isCover);
        setCoverPhotoIndex(coverIdx >= 0 ? coverIdx : 0);
      } else if (chapter.image) {
        setPhotos([
          {
            id: `legacy-${chapter.id}`,
            src: chapter.image,
            caption: 'Cover Photo',
            isCover: true,
          },
        ]);
        setCoverPhotoIndex(0);
      } else {
        setPhotos([]);
        setCoverPhotoIndex(0);
      }

      // Load audios
      if (chapter.audios && chapter.audios.length > 0) {
        setAudios(chapter.audios);
      } else if (chapter.audio) {
        setAudios([chapter.audio]);
      } else {
        setAudios([]);
      }
    }
  }, [chapter, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        handleClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
      cancel();
    };
  }, [isOpen]);

  const handleClose = () => {
    audioSession.current++;
    cancel();
    releaseAll();
    onClose();
  };

  const formatSeconds = formatAudioSeconds;

  // Multiple Photos selection
  const handlePhotosSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    let addedCount = 0;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) {
        onShowToast(`Skipped non-image file: ${file.name}`);
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        onShowToast(`File ${file.name} is larger than 10MB.`);
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          const newPhoto: ChapterPhoto = {
            id: `photo-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            src: event.target.result as string,
            caption: '',
            isCover: false,
          };
          setPhotos((prev) => [...prev, newPhoto]);
        }
      };
      reader.readAsDataURL(file);
      addedCount++;
    });

    if (addedCount > 0) {
      onShowToast(`Added ${addedCount} photo(s)!`);
    }

    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  const handleSetCoverPhoto = (index: number) => {
    setCoverPhotoIndex(index);
    onShowToast(`Photo #${index + 1} set as chapter cover! ★`);
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (coverPhotoIndex >= next.length) {
        setCoverPhotoIndex(Math.max(0, next.length - 1));
      }
      return next;
    });
    onShowToast('Photo removed.');
  };

  const handlePhotoCaptionChange = (index: number, caption: string) => {
    setPhotos((prev) =>
      prev.map((p, i) => (i === index ? { ...p, caption } : p))
    );
  };

  // Multiple MP3 / Audio upload
  const handleAudioSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (audioInputRef.current) audioInputRef.current.value = '';
    const session = audioSession.current;
    for (const file of Array.from(files)) {
      const error = validateAudioFile(file);
      if (error) { onShowToast(`${file.name}: ${error}`); continue; }
      try {
        const item = await createUploadedAudio(file);
        if (!isActive() || session !== audioSession.current) { releaseAudio(item); return; }
        track(item);
        setAudios(prev => [...prev, item]);
        onShowToast(`Attached music: ${file.name} 🎵`);
        if (!item.duration) onShowToast('Audio attached, but this browser may not support playback of its codec.');
      } catch (failure) { onShowToast(failure instanceof Error ? failure.message : 'Audio could not be attached.'); }
    }
  };

  const handleRemoveAudio = (index: number) => {
    setAudios((prev) => { release(prev[index]); return prev.filter((_, i) => i !== index); });
    onShowToast('Audio track removed.');
  };

  // Live microphone recording
  const startVoiceRecording = () => {
    void start(duration => `Voice Memory (${duration})`, item => {
      setAudios(prev => [...prev, track({ ...item, name: `Voice Memory #${prev.filter(a => a.name.toLowerCase().includes('voice')).length + 1} (${item.duration})` })]);
    }, 'Voice memory recorded and added! 🎙️');
  };
  const stopVoiceRecording = stop;
  const cancelVoiceRecording = () => { cancel(); onShowToast('Voice recording cancelled.'); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;
    if (!chapter) return;

    if (!title.trim()) {
      onShowToast('Please provide a chapter title.');
      return;
    }
    if (!body.trim()) {
      onShowToast('Please write some story content for this chapter.');
      return;
    }

    const mappedPhotos: ChapterPhoto[] = photos.map((p, idx) => ({
      ...p,
      isCover: idx === coverPhotoIndex,
    }));

    const coverPhotoSrc = mappedPhotos[coverPhotoIndex]?.src || mappedPhotos[0]?.src || undefined;
    const primaryAudio = audios.length > 0 ? audios[0] : null;

    savingRef.current = true;
    const saved = await onSaveChapter({
      ...chapter,
      title: title.trim(),
      subtitle: subtitle.trim() || 'A special moment added to our story.',
      body: body.trim(),
      image: coverPhotoSrc,
      images: mappedPhotos,
      coverIndex: coverPhotoIndex,
      audio: primaryAudio,
      audios: audios,
    });
    savingRef.current = false;
    if (!saved) return;

    handleClose();
    onShowToast(`Chapter ${String(displayNumber ?? chapter.id).padStart(2, '0')} updated successfully! 🌸`);
  };

  const handleDelete = async () => {
    if (!chapter) return;
    if (window.confirm(`Are you sure you want to delete Chapter ${String(displayNumber ?? chapter.id).padStart(2, '0')}: "${chapter.title}"? This cannot be undone.`)) {
      if (!await onDeleteChapter(chapter.id)) return;
      handleClose();
    }
  };

  if (!isOpen || !chapter) return null;

  const wordCount = body.trim() ? body.trim().split(/\s+/).length : 0;

  return (
    <div
      className="modal open add-chapter-modal-overlay"
      id="editChapterModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editChapterTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="modal-card add-chapter-modal-card">
        <button
          className="modal-close"
          id="editChapterClose"
          aria-label="Close edit chapter dialog"
          type="button"
          onClick={handleClose}
        >
          ×
        </button>

        <div className="section-eyebrow">
          ✧ &nbsp; EDIT CHAPTER {String(displayNumber ?? chapter.id).padStart(2, '0')} &nbsp; ✧
        </div>
        <h3 id="editChapterTitle" style={{ marginBottom: '6px', fontSize: '32px' }}>
          Edit Chapter {String(displayNumber ?? chapter.id).padStart(2, '0')} <span className="small-flower" aria-hidden="true">✿</span>
        </h3>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginBottom: '24px' }}>
          Modify your chapter story, update cover photo, add more pictures, attach background music, or record voice memories.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
          {/* Chapter Title & Subtitle */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
            <div>
              <label
                htmlFor="editChapterTitleInput"
                style={{
                  display: 'block',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'var(--ink)',
                  marginBottom: '6px',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                }}
              >
                Chapter Title *
              </label>
              <input
                id="editChapterTitleInput"
                className="jf-input"
                style={{ width: '100%', boxSizing: 'border-box', fontSize: '15px' }}
                placeholder="Chapter Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={120}
              />
            </div>

            <div>
              <label
                htmlFor="editChapterSubtitleInput"
                style={{
                  display: 'block',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'var(--ink)',
                  marginBottom: '6px',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                }}
              >
                Subtitle / One-line memory
              </label>
              <input
                id="editChapterSubtitleInput"
                className="jf-input"
                style={{ width: '100%', boxSizing: 'border-box', fontSize: '15px' }}
                placeholder="One-line memory or feeling..."
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                maxLength={200}
              />
            </div>
          </div>

          {/* Story Body */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label
                htmlFor="editChapterBodyInput"
                style={{
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: 'var(--ink)',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                }}
              >
                Chapter Story (Large Story View) *
              </label>
              <span style={{ fontSize: '11.5px', color: 'var(--muted)' }}>
                {wordCount} words &bull; {body.length} characters
              </span>
            </div>
            <textarea
              id="editChapterBodyInput"
              className="jf-textarea"
              style={{
                width: '100%',
                minHeight: '220px',
                boxSizing: 'border-box',
                lineHeight: '1.85',
                fontSize: '15.5px',
                padding: '16px 18px',
                borderRadius: '16px',
                background: '#FFF8FA',
                border: '1.5px solid #EAC0D3',
                color: '#3F274E',
              }}
              placeholder="Write the full memories, emotions, conversations, and details..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
            />
          </div>

          {/* Photos & Cover Selection */}
          <div
            style={{
              padding: '20px',
              borderRadius: '20px',
              background: 'linear-gradient(135deg, rgba(255, 243, 248, 0.8), rgba(254, 238, 245, 0.6))',
              border: '1.5px solid rgba(247, 168, 192, 0.55)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
              <div>
                <span style={{ fontSize: '14px', fontWeight: 700, color: '#682F58', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>📸</span> Photos & Cover Photo Selection
                </span>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'var(--muted)' }}>
                  Upload photos and pick which one is the <strong>Cover Photo</strong> for this chapter.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={handlePhotosSelected}
                />
                <button
                  type="button"
                  className="jf-btn"
                  onClick={() => photoInputRef.current?.click()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12.5px',
                    padding: '8px 16px',
                    background: '#fff',
                    borderColor: '#C93C78',
                    color: '#C93C78',
                    fontWeight: 600,
                  }}
                >
                  <span>📷</span> + Add Photos
                </button>
              </div>
            </div>

            {photos.length > 0 ? (
              <div className="chapter-photos-grid">
                {photos.map((p, idx) => {
                  const isCover = idx === coverPhotoIndex;
                  return (
                    <div
                      key={p.id || idx}
                      className={`chapter-photo-card ${isCover ? 'is-cover' : ''}`}
                    >
                      {isCover && (
                        <div className="chapter-cover-badge">
                          <span>★</span> COVER PHOTO
                        </div>
                      )}
                      <img
                        src={p.src}
                        alt={`Photo ${idx + 1}`}
                        className="chapter-photo-thumb"
                        draggable={false}
                      />
                      <div className="chapter-photo-actions">
                        {!isCover ? (
                          <button
                            type="button"
                            className="btn-set-cover"
                            onClick={() => handleSetCoverPhoto(idx)}
                            title="Set as chapter cover photo"
                          >
                            ★ Set as Cover
                          </button>
                        ) : (
                          <span style={{ fontSize: '10.5px', color: '#C93C78', fontWeight: 700 }}>
                            ✓ Active Cover
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(idx)}
                          style={{
                            border: 'none',
                            background: 'none',
                            color: '#d32f2f',
                            fontSize: '11px',
                            cursor: 'pointer',
                            padding: '2px 6px',
                          }}
                          title="Remove photo"
                        >
                          × Remove
                        </button>
                      </div>
                      <div style={{ padding: '0 8px 8px' }}>
                        <input
                          type="text"
                          placeholder="Caption..."
                          value={p.caption || ''}
                          onChange={(e) => handlePhotoCaptionChange(idx, e.target.value)}
                          style={{
                            width: '100%',
                            padding: '4px 6px',
                            fontSize: '11px',
                            borderRadius: '6px',
                            border: '1px solid #E8CDDC',
                            background: '#FFF8FA',
                            boxSizing: 'border-box',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                style={{
                  border: '2px dashed #E8B9CE',
                  borderRadius: '14px',
                  padding: '20px',
                  textAlign: 'center',
                  background: 'rgba(255, 255, 255, 0.6)',
                  cursor: 'pointer',
                }}
                onClick={() => photoInputRef.current?.click()}
              >
                <div style={{ fontSize: '28px', marginBottom: '4px' }}>🌸 📷</div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: '#884968' }}>
                  No photos attached yet. Click to add photos!
                </div>
              </div>
            )}
          </div>

          {/* Audio Tracks & Voice Notes */}
          <div
            style={{
              padding: '20px',
              borderRadius: '20px',
              background: 'linear-gradient(135deg, rgba(246, 241, 255, 0.8), rgba(255, 245, 250, 0.7))',
              border: '1.5px solid rgba(201, 182, 238, 0.55)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
              <div>
                <span style={{ fontSize: '14px', fontWeight: 700, color: '#563570', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>🎵</span> Soundtracks & Voice Memories
                </span>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'var(--muted)' }}>
                  Attach MP3 songs or record new voice notes.
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <input
                  ref={audioInputRef}
                  type="file"
                  accept={AUDIO_FILE_ACCEPT}
                  multiple
                  style={{ display: 'none' }}
                  onChange={handleAudioSelected}
                />
                
                <button
                  type="button"
                  className="jf-btn"
                  onClick={() => audioInputRef.current?.click()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    padding: '8px 14px',
                    background: '#fff',
                    borderColor: 'rgba(154, 107, 194, 0.45)',
                    color: '#65427D',
                    fontWeight: 600,
                  }}
                >
                  <span>🎵</span> + Add MP3
                </button>

                {!isRecording ? (
                  <button
                    type="button"
                    className="jf-btn"
                    onClick={startVoiceRecording}
                    title="Record voice note with microphone"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '12px',
                      padding: '8px 14px',
                      background: 'linear-gradient(135deg, #FDE8EF, #F3D0E2)',
                      borderColor: '#E77EAF',
                      color: '#B82E6B',
                      fontWeight: 600,
                    }}
                  >
                    <span>🎙️</span> Record Voice Story
                  </button>
                ) : (
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 12px',
                        background: '#FFE0EB',
                        borderRadius: '20px',
                        border: '1px solid #FF8FAB',
                        fontSize: '12px',
                        fontWeight: 600,
                        color: '#C92A6B',
                      }}
                    >
                      <span
                        style={{
                          width: '8px',
                          height: '8px',
                          borderRadius: '50%',
                          background: '#E63946',
                          boxShadow: '0 0 8px #E63946',
                          animation: 'pulse 1s infinite',
                        }}
                      />
                      <span>REC {formatSeconds(recordingSeconds)}</span>
                    </div>

                    <button
                      type="button"
                      onClick={stopVoiceRecording}
                      className="jf-btn"
                      style={{
                        background: '#C93C78',
                        color: '#fff',
                        fontSize: '11.5px',
                        padding: '6px 12px',
                      }}
                    >
                      Done ✓
                    </button>

                    <button
                      type="button"
                      onClick={cancelVoiceRecording}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--muted)',
                        fontSize: '11.5px',
                        cursor: 'pointer',
                        padding: '4px 6px',
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            {audios.length > 0 ? (
              <div className="chapter-audios-list">
                {audios.map((a, idx) => (
                  <div key={idx} className="chapter-audio-item-card">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: '6px',
                        fontSize: '12.5px',
                        color: 'var(--ink)',
                        fontWeight: 600,
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>{a.name.toLowerCase().includes('voice') ? '🎙️' : '🎵'}</span>
                        <span>{a.name}</span>
                        {a.duration && (
                          <span style={{ fontSize: '11px', color: 'var(--muted)', fontWeight: 500 }}>
                            ({a.duration})
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveAudio(idx)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#C93C78',
                          fontSize: '11.5px',
                          cursor: 'pointer',
                          fontWeight: 600,
                        }}
                      >
                        × Remove
                      </button>
                    </div>
                    <audio controls controlsList="nodownload noremoteplayback" src={a.src} onLoadedMetadata={(e) => repairAudioElementDuration(e.currentTarget, a.duration)} style={{ width: '100%', height: '34px', outline: 'none' }} />
                  </div>
                ))}
              </div>
            ) : (
              <div
                style={{
                  border: '1.5px dashed rgba(175, 145, 215, 0.45)',
                  borderRadius: '12px',
                  padding: '14px',
                  textAlign: 'center',
                  background: 'rgba(255, 255, 255, 0.5)',
                  fontSize: '12px',
                  color: 'var(--muted)',
                }}
              >
                No audio attached. Add MP3 songs or record voice notes.
              </div>
            )}
          </div>

          {/* Action buttons: Delete Chapter on left, Cancel / Save on right */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '14px',
              marginTop: '10px',
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              className="jf-btn"
              onClick={handleDelete}
              style={{
                borderColor: '#e57373',
                color: '#d32f2f',
                background: '#FFF5F5',
                fontSize: '13px',
                padding: '10px 18px',
                fontWeight: 600,
              }}
            >
              🗑️ Delete Chapter {String(displayNumber ?? chapter.id).padStart(2, '0')}
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginLeft: 'auto' }}>
              <button
                type="button"
                className="btn btn-outline"
                style={{ color: 'var(--ink)', borderColor: 'var(--line)', padding: '10px 20px', fontSize: '13px' }}
                onClick={handleClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ padding: '10px 26px', fontSize: '13.5px' }}
              >
                Save Changes ✿
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
