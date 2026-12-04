import React, { useEffect, useState } from 'react';
import { Chapter } from '../types/journal';
import { repairAudioElementDuration } from '../utils/audioMedia';

interface ChapterModalProps {
  chapter: Chapter | null;
  authorName?: string;
  displayNumber?: number;
  onClose: () => void;
  onEditChapter?: (chapter: Chapter) => void;
  onDeleteChapter?: (id: number) => Promise<boolean>;
  onOpenLightbox?: (src: string, caption?: string) => void;
}

export const ChapterModal: React.FC<ChapterModalProps> = ({
  chapter,
  authorName,
  displayNumber,
  onClose,
  onEditChapter,
  onDeleteChapter,
  onOpenLightbox,
}) => {
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number>(0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (chapter) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
      setSelectedPhotoIndex(chapter.coverIndex ?? 0);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [chapter, onClose]);

  if (!chapter) return null;

  // Aggregate photos
  const allPhotos = chapter.images && chapter.images.length > 0
    ? chapter.images
    : chapter.image
    ? [{ id: 'single-cover', src: chapter.image, caption: 'Chapter Cover Photo', isCover: true }]
    : [];

  const coverPhoto = allPhotos.find((p) => p.isCover) || allPhotos[0];

  // Aggregate audios
  const allAudios = chapter.audios && chapter.audios.length > 0
    ? chapter.audios
    : chapter.audio
    ? [chapter.audio]
    : [];

  // Paragraphs
  const paragraphs = chapter.body.split('\n\n').filter(Boolean);

  return (
    <div
      className="modal open"
      id="chapterModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card chapter-reading-card">
        <button
          className="modal-close"
          id="modalClose"
          aria-label="Close story"
          onClick={onClose}
        >
          ×
        </button>

        {/* Cover Photo / Hero Header Banner */}
        {coverPhoto && (
          <div
            style={{
              width: '100%',
              maxHeight: '340px',
              borderRadius: '20px',
              overflow: 'hidden',
              marginBottom: '22px',
              position: 'relative',
              boxShadow: '0 10px 30px rgba(73, 52, 92, 0.18)',
              cursor: onOpenLightbox ? 'pointer' : 'default',
            }}
            onClick={() => onOpenLightbox && onOpenLightbox(coverPhoto.src, `${chapter.title} — Cover Photo`)}
            title="Click to view full photo in lightbox"
          >
            <img
              src={coverPhoto.src}
              draggable={false}
              alt={chapter.title}
              style={{ width: '100%', height: '340px', objectFit: 'cover', display: 'block' }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(180deg, transparent 55%, rgba(35, 18, 45, 0.7) 100%)',
              }}
            />
            {/* Mention Cover Photo */}
            <div
              style={{
                position: 'absolute',
                top: '14px',
                left: '14px',
                background: 'linear-gradient(135deg, #C93C78, #E25C93)',
                color: '#fff',
                fontSize: '11px',
                fontWeight: 700,
                padding: '5px 12px',
                borderRadius: '99px',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                letterSpacing: '0.03em',
              }}
            >
              <span>★</span> COVER PHOTO
            </div>

            {onOpenLightbox && (
              <div
                style={{
                  position: 'absolute',
                  bottom: '12px',
                  right: '14px',
                  background: 'rgba(25, 10, 35, 0.7)',
                  color: '#fff',
                  fontSize: '11px',
                  padding: '4px 10px',
                  borderRadius: '20px',
                  backdropFilter: 'blur(6px)',
                }}
              >
                🔍 Click to enlarge
              </div>
            )}
          </div>
        )}

        <div className="section-eyebrow" id="modalNumber">
          ✧ &nbsp; CHAPTER {String(displayNumber ?? chapter.id).padStart(2, '0')} &nbsp; ✧
        </div>
        <h3 id="modalTitle" style={{ fontSize: '32px', margin: '4px 0 8px' }}>
          {chapter.title}
        </h3>
        {authorName && <small style={{ display: 'block', color: 'var(--muted)', marginBottom: '8px' }}>By {authorName}</small>}
        {chapter.subtitle && (
          <p
            style={{
              fontFamily: "'Caveat', cursive",
              fontSize: '22px',
              color: 'var(--pink)',
              margin: '0 0 20px',
              lineHeight: '1.4',
            }}
          >
            "{chapter.subtitle}"
          </p>
        )}

        {/* Multiple Audio Tracks / Voice Notes Section */}
        {allAudios.length > 0 && (
          <div
            style={{
              margin: '18px 0 24px',
              padding: '16px 20px',
              borderRadius: '20px',
              background: 'linear-gradient(135deg, rgba(201, 182, 238, 0.3), rgba(247, 168, 192, 0.3))',
              border: '1.5px solid rgba(201, 60, 120, 0.25)',
              boxShadow: '0 6px 20px rgba(71, 41, 93, 0.08)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '12px',
                fontSize: '13px',
                fontWeight: 700,
                color: '#55346B',
                letterSpacing: '0.02em',
                textTransform: 'uppercase',
              }}
            >
              <span>🎶</span> Soundtracks & Voice Memories ({allAudios.length})
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {allAudios.map((aud, idx) => (
                <div
                  key={idx}
                  style={{
                    background: '#fff',
                    borderRadius: '14px',
                    padding: '10px 14px',
                    boxShadow: '0 2px 8px rgba(71, 41, 93, 0.06)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '6px',
                      fontSize: '13px',
                      fontWeight: 600,
                      color: 'var(--ink)',
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          width: '24px',
                          height: '24px',
                          borderRadius: '50%',
                          background: 'linear-gradient(135deg, #C9B6EE, #F3B8C9)',
                          display: 'inline-grid',
                          placeItems: 'center',
                          fontSize: '12px',
                        }}
                      >
                        {aud.name.toLowerCase().includes('voice') ? '🎙️' : '🎵'}
                      </span>
                      <span>{aud.name}</span>
                    </span>
                    {aud.duration && (
                      <span style={{ fontSize: '11.5px', color: 'var(--muted)', fontWeight: 500 }}>
                        ⏱ {aud.duration}
                      </span>
                    )}
                  </div>
                  <audio
                    controls
                    controlsList="nodownload noremoteplayback"
                    src={aud.src}
                    onLoadedMetadata={(e) => repairAudioElementDuration(e.currentTarget, aud.duration)}
                    style={{ width: '100%', height: '36px', outline: 'none' }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Large Story Typography */}
        <div className="chapter-story-large" id="modalBody">
          {paragraphs.map((p, idx) => (
            <p key={idx} style={{ marginBottom: '16px' }}>
              {p}
            </p>
          ))}
        </div>

        {/* Multiple Photos Gallery (if more than 1 photo or custom photos) */}
        {allPhotos.length > 1 && (
          <div
            style={{
              marginTop: '28px',
              paddingTop: '20px',
              borderTop: '1px solid rgba(247, 168, 192, 0.6)',
            }}
          >
            <div
              style={{
                fontSize: '13px',
                fontWeight: 700,
                color: '#673653',
                marginBottom: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                letterSpacing: '0.02em',
                textTransform: 'uppercase',
              }}
            >
              <span>📸</span> Chapter Photo Gallery ({allPhotos.length} photos)
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                gap: '12px',
              }}
            >
              {allPhotos.map((photo, idx) => {
                const isThisCover = photo.isCover;
                return (
                  <div
                    key={photo.id || idx}
                    style={{
                      borderRadius: '12px',
                      overflow: 'hidden',
                      position: 'relative',
                      border: isThisCover ? '2px solid #C93C78' : '1.5px solid #EFE4EB',
                      boxShadow: '0 3px 10px rgba(71, 41, 93, 0.1)',
                      cursor: onOpenLightbox ? 'pointer' : 'default',
                      background: '#fff',
                    }}
                    onClick={() => onOpenLightbox && onOpenLightbox(photo.src, photo.caption || `${chapter.title} — Photo ${idx + 1}`)}
                  >
                    {isThisCover && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '6px',
                          left: '6px',
                          background: '#C93C78',
                          color: '#fff',
                          fontSize: '9.5px',
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: '99px',
                          zIndex: 2,
                        }}
                      >
                        ★ Cover
                      </span>
                    )}
                    <img
                      src={photo.src}
                      draggable={false}
                      alt={photo.caption || `Photo ${idx + 1}`}
                      style={{
                        width: '100%',
                        aspectRatio: '4 / 3',
                        objectFit: 'cover',
                        display: 'block',
                      }}
                    />
                    {photo.caption && (
                      <div
                        style={{
                          padding: '6px 8px',
                          fontSize: '11px',
                          color: '#65427D',
                          fontFamily: "'Caveat', cursive",
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          background: '#FFF8FA',
                        }}
                        title={photo.caption}
                      >
                        {photo.caption}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginTop: '32px',
            paddingTop: '18px',
            borderTop: '1px solid rgba(230, 205, 220, 0.5)',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {onEditChapter && (
              <button
                type="button"
                className="jf-btn"
                style={{
                  borderColor: '#C93C78',
                  color: '#C93C78',
                  background: '#FFF5F9',
                  fontSize: '12.5px',
                  padding: '9px 16px',
                  fontWeight: 600,
                }}
                onClick={() => {
                  onEditChapter(chapter);
                  onClose();
                }}
              >
                ✏️ Edit Chapter
              </button>
            )}

            {onDeleteChapter && (
              <button
                type="button"
                className="jf-btn"
                style={{
                  borderColor: '#e57373',
                  color: '#d32f2f',
                  background: '#FFF5F5',
                  fontSize: '12.5px',
                  padding: '9px 16px',
                  fontWeight: 600,
                }}
                onClick={() => {
                  if (window.confirm(`Delete Chapter ${String(displayNumber ?? chapter.id).padStart(2, '0')}: "${chapter.title}"?`)) {
                    void onDeleteChapter(chapter.id).then(deleted => { if (deleted) onClose(); });
                  }
                }}
              >
                🗑️ Delete Chapter
              </button>
            )}
          </div>

          <button
            className="btn btn-primary"
            type="button"
            id="modalAction"
            onClick={onClose}
            style={{ marginLeft: 'auto', padding: '12px 28px', fontSize: '13.5px' }}
          >
            Back to our story <span className="arr" aria-hidden="true">↗</span>
          </button>
        </div>
      </div>
    </div>
  );
};
