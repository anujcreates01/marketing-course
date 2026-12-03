import React, { useState, useRef, useEffect } from 'react';
import { Post, MediaItem, AudioItem } from '../types/journal';
import { renderMarkdown } from '../utils/formatters';

interface JournalWriteProps {
  initialPost?: Post | null;
  onSave: (postData: {
    id?: number;
    title: string;
    body: string;
    media: MediaItem[];
    audio?: AudioItem | null;
    status: 'published' | 'draft';
  }) => Promise<boolean>;
  onCancel: () => void;
  onShowToast: (message: string) => void;
}

export const JournalWrite: React.FC<JournalWriteProps> = ({
  initialPost,
  onSave,
  onCancel,
  onShowToast,
}) => {
  const [title, setTitle] = useState(initialPost?.title || '');
  const [body, setBody] = useState(initialPost?.body || '');
  const [showPreview, setShowPreview] = useState(false);
  const [media, setMedia] = useState<MediaItem[]>(
    initialPost ? initialPost.media.map((m) => ({ ...m })) : []
  );
  const [audio, setAudio] = useState<AudioItem | null>(initialPost?.audio || null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch (_) {}
      }
    };
  }, []);

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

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
          setAudio({
            src: base64Audio,
            name: `Voice Memory (${durationStr || '0:05'})`,
            duration: durationStr,
          });
          onShowToast('Voice recorded successfully! 🎙');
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
      onShowToast('Recording started... Speak your story! 🎙');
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

  const handleAudioFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(file.name)) {
      onShowToast('Please select a valid audio file (.mp3, .wav, .m4a, etc.).');
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      onShowToast('Audio file size should be under 25MB for preview.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setAudio({
        src: String(reader.result),
        name: file.name,
      });
      onShowToast(`Audio "${file.name}" added to story! 🎵`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleFormat = (
    type: 'bold' | 'italic' | 'heading' | 'list' | 'quote' | 'highlight' | 'highlight-pink' | 'highlight-lavender'
  ) => {
    setShowPreview(false);
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const hasSelection = start !== end;
    const selectedText = hasSelection
      ? el.value.slice(start, end)
      : type === 'bold'
      ? 'bold text'
      : type === 'italic'
      ? 'italic text'
      : type === 'heading'
      ? 'Heading title'
      : type === 'list'
      ? 'List item'
      : type === 'quote'
      ? 'Quote text'
      : 'highlighted text';

    let prefix = '';
    let suffix = '';
    switch (type) {
      case 'bold':
        prefix = '**';
        suffix = '**';
        break;
      case 'italic':
        prefix = '*';
        suffix = '*';
        break;
      case 'heading':
        prefix = '\n# ';
        suffix = '';
        break;
      case 'list':
        prefix = '\n- ';
        suffix = '';
        break;
      case 'quote':
        prefix = '\n> ';
        suffix = '';
        break;
      case 'highlight':
        prefix = '==';
        suffix = '==';
        break;
      case 'highlight-pink':
        prefix = '==pink:';
        suffix = '==';
        break;
      case 'highlight-lavender':
        prefix = '==lavender:';
        suffix = '==';
        break;
    }

    const formatted = `${prefix}${selectedText}${suffix}`;
    const newBody = el.value.slice(0, start) + formatted + el.value.slice(end);
    setBody(newBody);
    setTimeout(() => {
      el.focus();
      if (hasSelection) {
        el.setSelectionRange(start, start + formatted.length);
      } else {
        el.setSelectionRange(start + prefix.length, start + prefix.length + selectedText.length);
      }
    }, 0);
  };

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 10);
    if (!files.length) return;

    Promise.all(
      files.map(
        (f) =>
          new Promise<MediaItem | null>((resolve) => {
            const isVideo = f.type.startsWith('video/');
            if (!f.type.startsWith('image/') && !isVideo) {
              onShowToast('Please select an image or video.');
              resolve(null);
              return;
            }
            if (f.size > (isVideo ? 25 : 6) * 1024 * 1024) {
              onShowToast(isVideo ? 'Video size should be under 25MB for demo preview.' : 'Image size should be under 6MB for demo preview.');
              resolve(null);
              return;
            }
            const reader = new FileReader();
            reader.onload = () => {
              resolve({
                src: String(reader.result),
                caption: f.name.replace(/\.[^.]+$/, ''),
                kind: isVideo ? 'video' : 'image',
              });
            };
            reader.readAsDataURL(f);
          })
      )
    ).then((items) => {
      const valid = items.filter((x): x is MediaItem => x !== null);
      if (valid.length > 0) {
        setMedia((prev) => [...prev, ...valid]);
        onShowToast(`${valid.length} media preview(s) added.`);
      }
    });

    e.target.value = '';
  };

  const handleMoveMedia = (idx: number, direction: 'left' | 'right') => {
    const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= media.length) return;
    const updated = [...media];
    const temp = updated[idx];
    updated[idx] = updated[targetIdx];
    updated[targetIdx] = temp;
    setMedia(updated);
  };

  const handleRemoveMedia = (idx: number) => {
    setMedia((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCaptionChange = (idx: number, val: string) => {
    setMedia((prev) => {
      const copy = [...prev];
      copy[idx].caption = val;
      return copy;
    });
  };

  const handleSubmit = async (status: 'published' | 'draft') => {
    if (savingRef.current) return;
    if (status === 'published' && (!title.trim() || !body.trim())) {
      onShowToast('Please add both a title and your story text.');
      return;
    }
    if (status === 'draft' && !title.trim() && !body.trim() && media.length === 0 && !audio) {
      onShowToast('Add a title, story text, or media before saving a draft.');
      return;
    }
    savingRef.current = true;
    setIsSaving(true);
    try { await onSave({
      id: initialPost?.id,
      title: title.trim(),
      body: body.trim(),
      media,
      audio,
      status,
    }); } finally { savingRef.current = false; setIsSaving(false); }
  };

  return (
    <div>
      <div className="jf-view-title">
        <div>
          <span className="jf-eyebrow">✎ &nbsp; YOUR WRITING SPACE</span>
          <h3>{initialPost ? 'Edit your story' : 'Write a new story'}</h3>
        </div>
        <button className="jf-btn" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>

      <form
        className="jf-panel"
        id="jfPostForm"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit('published');
        }}
      >
        <div className="jf-form-row">
          <label htmlFor="jfTitle" className="jf-label">
            Post title
          </label>
          <span className="jf-note">Let every small moment have its page.</span>
        </div>
        <input
          id="jfTitle"
          className="jf-input"
          placeholder="Give your story a title…"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={160}
        />

        <div className="jf-form-row">
          <label className="jf-label" htmlFor="jfBody">
            Your story
          </label>
        </div>
        <div className="jf-editor-toolbar">
          <button type="button" onClick={() => handleFormat('bold')} aria-label="Bold" title="Bold (**text**)">
            B
          </button>
          <button type="button" onClick={() => handleFormat('italic')} aria-label="Italic" title="Italic (*text*)">
            <i>I</i>
          </button>
          <button type="button" onClick={() => handleFormat('heading')} aria-label="Heading" title="Heading (# text)">
            H
          </button>
          <button type="button" onClick={() => handleFormat('list')} aria-label="List" title="Bulleted list (- text)">
            ☷
          </button>
          <button type="button" onClick={() => handleFormat('quote')} aria-label="Quote" title="Blockquote (> text)">
            ❝
          </button>
          <button
            type="button"
            onClick={() => handleFormat('highlight')}
            aria-label="Highlight text"
            title="Gold highlight (==text==)"
            style={{
              background: '#FFE9A0',
              color: '#3B2A4F',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '8px 12px',
              borderRadius: '9px',
              border: '1px solid #E6D080',
            }}
          >
            <span>🖍 Highlight</span>
          </button>
          <button
            type="button"
            onClick={() => handleFormat('highlight-pink')}
            aria-label="Pink highlight"
            title="Pink highlight (==pink:text==)"
            style={{
              background: '#F9B4CD',
              color: '#3B2A4F',
              fontSize: '12px',
              fontWeight: 500,
              padding: '8px 10px',
              borderRadius: '9px',
              border: '1px solid #ECA5BF',
            }}
          >
            🌸 Pink HL
          </button>
          <button
            type="button"
            onClick={() => handleFormat('highlight-lavender')}
            aria-label="Lavender highlight"
            title="Lavender highlight (==lavender:text==)"
            style={{
              background: '#C9B6EE',
              color: '#3B2A4F',
              fontSize: '12px',
              fontWeight: 500,
              padding: '8px 10px',
              borderRadius: '9px',
              border: '1px solid #BCA6E2',
            }}
          >
            💜 Lavender HL
          </button>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setShowPreview(false)}
              style={{
                fontFamily: 'Poppins, sans-serif',
                fontSize: '12px',
                fontWeight: 500,
                background: !showPreview ? '#C93C78' : 'var(--bg)',
                color: !showPreview ? '#fff' : 'var(--ink)',
                border: '1px solid var(--line)',
                padding: '6px 12px',
                borderRadius: '8px',
              }}
            >
              ✎ Edit
            </button>
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              style={{
                fontFamily: 'Poppins, sans-serif',
                fontSize: '12px',
                fontWeight: 500,
                background: showPreview ? '#C93C78' : 'var(--bg)',
                color: showPreview ? '#fff' : 'var(--ink)',
                border: '1px solid var(--line)',
                padding: '6px 12px',
                borderRadius: '8px',
              }}
            >
              👁 Preview
            </button>
          </div>
        </div>
        {showPreview ? (
          <div
            className="jf-prose jf-preview-pane"
            style={{ minHeight: '200px', cursor: 'pointer' }}
            onClick={() => setShowPreview(false)}
            title="Click to edit story"
            dangerouslySetInnerHTML={{
              __html: body.trim()
                ? renderMarkdown(body)
                : '<p style="color:var(--muted);font-style:italic">Nothing written yet. Click Edit to write your story.</p>',
            }}
          />
        ) : (
          <textarea
            className="jf-textarea"
            id="jfBody"
            ref={textareaRef}
            rows={10}
            placeholder="What happened today? Write down the things worth remembering…"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
        )}

        <div
          className="jf-upload-box"
          style={{
            padding: '14px 18px',
            textAlign: 'left',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            {/* Left: Compact photo upload */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                className="jf-btn"
                onClick={() => fileInputRef.current?.click()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '9px 15px',
                  fontSize: '12px',
                  fontWeight: 500,
                  background: media.length > 0 ? '#F3B8C933' : 'var(--card)',
                  borderColor: media.length > 0 ? 'var(--pink)' : 'var(--line)',
                }}
                title="Upload photos or videos for your story"
              >
                <span>📷</span>
                <span>Add media</span>
                {media.length > 0 && (
                  <span
                    style={{
                      background: 'var(--pink)',
                      color: '#fff',
                      borderRadius: '999px',
                      fontSize: '10px',
                      padding: '1px 6px',
                      fontWeight: 600,
                    }}
                  >
                    {media.length}
                  </span>
                )}
              </button>
              <input
                id="jfPostFiles"
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                multiple
                hidden
                onChange={handleFilesSelected}
              />
              <span className="jf-note" style={{ fontSize: '11px', margin: 0 }}>
                {media.length === 0 ? 'Images or video' : `${media.length} item(s) attached`}
              </span>
            </div>

            {/* Right: Mic voice recording & MP3 / audio upload */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {!isRecording ? (
                <>
                  {/* Mic icon button for instant voice recording */}
                  <button
                    type="button"
                    onClick={startVoiceRecording}
                    className="jf-btn"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '9px 15px',
                      fontSize: '12px',
                      fontWeight: 500,
                      background: audio ? '#F3B8C922' : 'var(--card)',
                      borderColor: 'var(--line)',
                      color: 'var(--ink)',
                      cursor: 'pointer',
                    }}
                    title="Press mic to record voice directly into your story"
                    aria-label="Record voice note with mic"
                  >
                    <span style={{ fontSize: '16px' }}>🎙</span>
                    <span>Record voice</span>
                  </button>

                  {/* MP3 & all audio formats upload button */}
                  <button
                    type="button"
                    onClick={() => audioInputRef.current?.click()}
                    className="jf-btn"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '9px 15px',
                      fontSize: '12px',
                      fontWeight: 500,
                      background: 'var(--card)',
                      borderColor: 'var(--line)',
                      color: 'var(--ink)',
                      cursor: 'pointer',
                    }}
                    title="Upload MP3 or any audio music file"
                    aria-label="Upload MP3 sound music"
                  >
                    <span style={{ fontSize: '15px' }}>🎵</span>
                    <span>Upload MP3 / Audio</span>
                  </button>
                  <input
                    id="jfAudioFile"
                    ref={audioInputRef}
                    type="file"
                    accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac,.flac"
                    hidden
                    onChange={handleAudioFilesSelected}
                  />
                </>
              ) : (
                /* Live voice recording state */
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    background: 'rgba(201, 60, 120, 0.14)',
                    border: '1px solid var(--pink)',
                    borderRadius: '999px',
                    padding: '4px 14px 4px 12px',
                  }}
                >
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
                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: 600,
                      color: '#C93C78',
                      fontFamily: 'monospace',
                    }}
                  >
                    🎙 {formatSeconds(recordingSeconds)}
                  </span>
                  <button
                    type="button"
                    onClick={stopVoiceRecording}
                    className="jf-btn-primary"
                    style={{
                      padding: '6px 14px',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    ✓ Done &amp; Save Voice
                  </button>
                  <button
                    type="button"
                    onClick={cancelVoiceRecording}
                    className="jf-icon-btn"
                    style={{ fontSize: '11px', color: 'var(--muted)', cursor: 'pointer' }}
                    title="Cancel voice recording"
                  >
                    ✕ Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Attached Audio Preview Player */}
          {audio && (
            <div
              style={{
                marginTop: '4px',
                padding: '10px 14px',
                background:
                  'linear-gradient(135deg, rgba(201, 182, 238, 0.24), rgba(243, 184, 201, 0.28))',
                border: '1px solid var(--line)',
                borderRadius: '13px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: '180px' }}>
                <span style={{ fontSize: '18px' }}>
                  {audio.name.toLowerCase().includes('voice') ? '🎙' : '🎵'}
                </span>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)' }}>
                    {audio.name}
                  </div>
                  <span className="jf-note" style={{ fontSize: '10px' }}>
                    Attached sound track • Ready to publish
                  </span>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  flex: 1,
                  justifyContent: 'flex-end',
                  minWidth: '240px',
                }}
              >
                <audio
                  controls
                  src={audio.src}
                  style={{
                    height: '32px',
                    maxWidth: '260px',
                    outline: 'none',
                  }}
                />
                <button
                  type="button"
                  className="jf-icon-btn"
                  onClick={() => {
                    setAudio(null);
                    onShowToast('Audio removed.');
                  }}
                  title="Remove audio"
                  style={{ color: 'var(--pink)', fontSize: '12px', fontWeight: 500, cursor: 'pointer' }}
                >
                  ✕ Remove
                </button>
              </div>
            </div>
          )}
        </div>

        {media.length > 0 && (
          <div className="jf-image-previews">
            {media.map((m, i) => (
              <div key={i} className="jf-image-preview">
                {m.src === 'sakura' ? (
                  <div
                    className="jf-artimg"
                    style={{
                      height: '105px',
                      backgroundImage: 'var(--art)',
                      backgroundPosition: 'center',
                      backgroundSize: 'cover',
                      borderRadius: '8px',
                    }}
                  />
                ) : m.kind === 'video' ? (
                  <video src={m.src} controls preload="metadata" style={{ width: '100%', maxHeight: '105px', borderRadius: '8px' }} />
                ) : (
                  <img src={m.src} alt="Selected photo" />
                )}
                <input
                  placeholder="Media caption"
                  aria-label="Media caption"
                  value={m.caption}
                  onChange={(e) => handleCaptionChange(i, e.target.value)}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '7px' }}>
                  <button
                    type="button"
                    className="jf-icon-btn"
                    disabled={i === 0}
                    onClick={() => handleMoveMedia(i, 'left')}
                  >
                    ← Move
                  </button>
                  <button
                    type="button"
                    className="jf-icon-btn"
                    onClick={() => handleRemoveMedia(i)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="jf-editor-actions">
          <button
            type="button"
            className="jf-btn"
            onClick={() => handleSubmit('draft')}
            disabled={isSaving}
          >
            Save Draft
          </button>
          <button type="submit" className="jf-btn-primary" disabled={isSaving}>
            {initialPost ? 'Save & Publish' : 'Publish Story'} →
          </button>
        </div>
      </form>
    </div>
  );
};
