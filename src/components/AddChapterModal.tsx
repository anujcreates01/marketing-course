import React, { useState, useRef, useEffect } from 'react';
import { Chapter, ChapterPhoto, AudioItem } from '../types/journal';

interface AddChapterModalProps {
  isOpen: boolean;
  nextChapterNumber: number;
  onClose: () => void;
  onSaveChapter: (chapter: Omit<Chapter, 'id'>) => Promise<boolean>;
  onShowToast: (message: string) => void;
}

export const AddChapterModal: React.FC<AddChapterModalProps> = ({
  isOpen,
  nextChapterNumber,
  onClose,
  onSaveChapter,
  onShowToast,
}) => {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [body, setBody] = useState('');

  // Multiple photos state
  const [photos, setPhotos] = useState<ChapterPhoto[]>([]);
  const [coverPhotoIndex, setCoverPhotoIndex] = useState<number>(0);

  // Multiple audios & voice notes state
  const [audios, setAudios] = useState<AudioItem[]>([]);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const savingRef = useRef(false);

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
      cleanupRecording();
    };
  }, [isOpen]);

  const cleanupRecording = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch (_) {}
    }
    setIsRecording(false);
  };

  const resetForm = () => {
    setTitle('');
    setSubtitle('');
    setBody('');
    setPhotos([]);
    setCoverPhotoIndex(0);
    setAudios([]);
    cleanupRecording();
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Multiple Images selection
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
      onShowToast(`Added ${addedCount} photo(s)! You can designate which is the cover photo.`);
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
  const handleAudioSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('audio/') && !/\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(file.name)) {
        onShowToast(`Skipped invalid audio: ${file.name}`);
        return;
      }

      if (file.size > 25 * 1024 * 1024) {
        onShowToast(`Audio file ${file.name} exceeds 25MB.`);
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          const src = event.target.result as string;
          const audioEl = new Audio(src);
          audioEl.onloadedmetadata = () => {
            const durationSec = Math.round(audioEl.duration || 0);
            const durationStr = formatSeconds(durationSec);
            setAudios((prev) => [
              ...prev,
              {
                src,
                name: file.name,
                duration: durationStr,
              },
            ]);
            onShowToast(`Attached music: ${file.name} 🎵`);
          };
          audioEl.onerror = () => {
            setAudios((prev) => [
              ...prev,
              {
                src,
                name: file.name,
              },
            ]);
            onShowToast(`Attached audio: ${file.name} 🎵`);
          };
        }
      };
      reader.readAsDataURL(file);
    });

    if (audioInputRef.current) audioInputRef.current.value = '';
  };

  const handleRemoveAudio = (index: number) => {
    setAudios((prev) => prev.filter((_, i) => i !== index));
    onShowToast('Audio track removed.');
  };

  // Live microphone recording
  const startVoiceRecording = async () => {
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
          const durationStr = formatSeconds(recordingSeconds);
          const voiceNumber = audios.filter((a) => a.name.toLowerCase().includes('voice')).length + 1;
          setAudios((prev) => [
            ...prev,
            {
              src: base64Audio,
              name: `Voice Memory #${voiceNumber} (${durationStr || '0:05'})`,
              duration: durationStr,
            },
          ]);
          onShowToast('Voice memory recorded and added! 🎙️');
        };
        reader.readAsDataURL(audioBlob);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
      onShowToast('Recording started... Speak your chapter story! 🎙️');
    } catch (err) {
      console.error('Audio recording error:', err);
      onShowToast('Microphone access was denied or unavailable.');
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
    }
  };

  const cancelVoiceRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      audioChunksRef.current = [];
      try {
        mediaRecorderRef.current.stop();
      } catch (_) {}
      setIsRecording(false);
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      onShowToast('Voice recording cancelled.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;
    if (!title.trim()) {
      onShowToast('Please provide a chapter title.');
      return;
    }
    if (!body.trim()) {
      onShowToast('Please write some story content for this chapter.');
      return;
    }

    // Map photos with cover designation
    const mappedPhotos: ChapterPhoto[] = photos.map((p, idx) => ({
      ...p,
      isCover: idx === coverPhotoIndex,
    }));

    const coverPhotoSrc = mappedPhotos[coverPhotoIndex]?.src || mappedPhotos[0]?.src || undefined;
    const primaryAudio = audios.length > 0 ? audios[0] : null;

    savingRef.current = true;
    const saved = await onSaveChapter({
      title: title.trim(),
      subtitle: subtitle.trim() || 'A special moment added to our story.',
      body: body.trim(),
      image: coverPhotoSrc,
      images: mappedPhotos,
      coverIndex: coverPhotoIndex,
      audio: primaryAudio,
      audios: audios,
      date: new Date().toISOString(),
      isCustom: true,
    });
    savingRef.current = false;
    if (!saved) return;

    handleClose();
    onShowToast(`Chapter 0${nextChapterNumber} published with ${photos.length} photos and ${audios.length} audio tracks! 🌸`);
  };

  if (!isOpen) return null;

  const wordCount = body.trim() ? body.trim().split(/\s+/).length : 0;
  const coverPhoto = photos[coverPhotoIndex];

  return (
    <div
      className="modal open add-chapter-modal-overlay"
      id="addChapterModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="addChapterTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="modal-card add-chapter-modal-card">
        <button
          className="modal-close"
          id="addChapterClose"
          aria-label="Close add chapter dialog"
          type="button"
          onClick={handleClose}
        >
          ×
        </button>

        <div className="section-eyebrow">
          ✧ &nbsp; CHAPTER 0{nextChapterNumber} &nbsp; ✧
        </div>
        <h3 id="addChapterTitle" style={{ marginBottom: '6px', fontSize: '32px' }}>
          Add a New Chapter <span className="small-flower" aria-hidden="true">✿</span>
        </h3>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginBottom: '24px' }}>
          Write your story, upload multiple photos (choose which one is the cover), attach MP3 songs, or record heartfelt voice memories.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
          {/* Chapter Title & Subtitle in 2-column on wider screens */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
            {/* Title */}
            <div>
              <label
                htmlFor="chapterTitleInput"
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
                id="chapterTitleInput"
                className="jf-input"
                style={{ width: '100%', boxSizing: 'border-box', fontSize: '15px' }}
                placeholder="e.g. Under the Starlit Bridge"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={120}
              />
            </div>

            {/* Subtitle */}
            <div>
              <label
                htmlFor="chapterSubtitleInput"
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
                id="chapterSubtitleInput"
                className="jf-input"
                style={{ width: '100%', boxSizing: 'border-box', fontSize: '15px' }}
                placeholder="e.g. Laughing until midnight over warm roasted sweet potatoes."
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                maxLength={200}
              />
            </div>
          </div>

          {/* Story Body - LARGE & SPACIOUS */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label
                htmlFor="chapterBodyInput"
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
              id="chapterBodyInput"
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
              placeholder="Write the full memories, emotions, conversations, and little details that made this moment unforgettable... Take as much space as you need for your story."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
            />
          </div>

          {/* SECTION 1: MULTIPLE PHOTOS UPLOAD & COVER SELECTION */}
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
                  <span>📸</span> Chapter Photos & Cover Selection
                </span>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'var(--muted)' }}>
                  Upload multiple photos. Designate which photo is the <strong>Cover Photo</strong> for the chapter card.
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
                    boxShadow: '0 2px 8px rgba(201, 60, 120, 0.12)',
                  }}
                >
                  <span>📷</span> {photos.length > 0 ? '+ Add More Photos' : 'Upload Photos (Multiple)'}
                </button>
              </div>
            </div>

            {/* Photos Grid with Cover Photo Badge & Selector */}
            {photos.length > 0 ? (
              <div>
                <div style={{ fontSize: '11.5px', color: '#8A4F7D', fontWeight: 600, marginBottom: '8px' }}>
                  {photos.length} Photo{photos.length > 1 ? 's' : ''} uploaded. Current Cover:{' '}
                  <span style={{ color: '#C93C78', fontWeight: 700 }}>
                    Photo #{coverPhotoIndex + 1}
                  </span>
                </div>

                <div className="chapter-photos-grid">
                  {photos.map((p, idx) => {
                    const isCover = idx === coverPhotoIndex;
                    return (
                      <div
                        key={p.id}
                        className={`chapter-photo-card ${isCover ? 'is-cover' : ''}`}
                      >
                        {isCover && (
                          <div className="chapter-cover-badge">
                            <span>★</span> COVER PHOTO
                          </div>
                        )}
                        <img
                          src={p.src}
                          alt={`Upload ${idx + 1}`}
                          className="chapter-photo-thumb"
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
                              borderRadius: '4px',
                            }}
                            title="Remove photo"
                          >
                            × Remove
                          </button>
                        </div>
                        <div style={{ padding: '0 8px 8px' }}>
                          <input
                            type="text"
                            placeholder="Add photo caption..."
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
              </div>
            ) : (
              <div
                style={{
                  border: '2px dashed #E8B9CE',
                  borderRadius: '14px',
                  padding: '24px',
                  textAlign: 'center',
                  background: 'rgba(255, 255, 255, 0.6)',
                  cursor: 'pointer',
                }}
                onClick={() => photoInputRef.current?.click()}
              >
                <div style={{ fontSize: '32px', marginBottom: '6px' }}>🌸 📷</div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: '#884968' }}>
                  Click to select multiple photos
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--muted)', marginTop: '2px' }}>
                  Supports PNG, JPG, GIF, WebP. You can choose which photo becomes the cover.
                </div>
              </div>
            )}
          </div>

          {/* SECTION 2: MULTIPLE MP3s & RECORDED VOICES */}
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
                  <span>🎵</span> Soundtracks & Voice Memories (Multiple Supported)
                </span>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'var(--muted)' }}>
                  Attach multiple MP3 songs, background music, or record your voice live with the mic.
                </p>
              </div>

              {/* Upload MP3 + Mic Record Toolbar */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac"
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
                  <span>🎵</span> + Add MP3 / Audio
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

            {/* List of Multiple Audios */}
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
                    <audio controls src={a.src} style={{ width: '100%', height: '34px', outline: 'none' }} />
                  </div>
                ))}
              </div>
            ) : (
              <div
                style={{
                  border: '1.5px dashed rgba(175, 145, 215, 0.45)',
                  borderRadius: '12px',
                  padding: '16px',
                  textAlign: 'center',
                  background: 'rgba(255, 255, 255, 0.5)',
                  fontSize: '12px',
                  color: 'var(--muted)',
                }}
              >
                No audio attached yet. Click <strong>+ Add MP3</strong> to upload tracks or <strong>Record Voice</strong> to narrate directly.
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '14px', marginTop: '10px' }}>
            <button
              type="button"
              className="btn btn-outline"
              style={{ color: 'var(--ink)', borderColor: 'var(--line)', padding: '12px 24px', fontSize: '13.5px' }}
              onClick={handleClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ padding: '12px 30px', fontSize: '14px' }}
            >
              Publish Chapter 0{nextChapterNumber} <span className="arr" aria-hidden="true">✿</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
