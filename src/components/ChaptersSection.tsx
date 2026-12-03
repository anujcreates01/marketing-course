import React from 'react';
import { Chapter, Profile } from '../types/journal';
import { canManageStoryContent } from '../utils/storyOwnership';

interface ChaptersSectionProps {
  chapters: Chapter[];
  profiles: Profile[];
  currentUser: number;
  onSelectChapter: (chapter: Chapter) => void;
  onOpenAddChapter: () => void;
  onEditChapter: (chapter: Chapter) => void;
  onDeleteChapter: (id: number) => Promise<boolean>;
}

export const ChaptersSection: React.FC<ChaptersSectionProps> = ({
  chapters,
  profiles,
  currentUser,
  onSelectChapter,
  onOpenAddChapter,
  onEditChapter,
  onDeleteChapter,
}) => {
  return (
    <section className="section" id="chapters">
      <div className="container">
        <div className="section-header reveal visible">
          <div className="section-eyebrow">✧ &nbsp; LITTLE MOMENTS, BIG STORIES &nbsp; ✧</div>
          <div className="chapters-heading-wrapper">
            <h2>
              The Chapters <span className="small-flower" aria-hidden="true">✿</span>
            </h2>
            <button
              type="button"
              className="btn-add-chapter-header"
              id="btnAddChapter"
              onClick={onOpenAddChapter}
              title="Add Chapter — upload photo, attach MP3, or record voice memory"
              aria-label="Add chapter"
            >
              <span className="add-icon-circle">＋</span>
              <span className="add-text">(add chapter)</span>
            </button>
          </div>
          <p>Every friendship is made of a thousand tiny stories. Here are the ones we keep close.</p>
        </div>

        <div className="chapters-grid">
          {chapters.map((ch, idx) => {
            const coverImage = ch.image || (ch.images && ch.images.length > 0 ? (ch.images.find((p) => p.isCover)?.src || ch.images[0].src) : undefined);
            const hasCustomImage = Boolean(coverImage);
            const isInitial = idx < 3;
            const photoCount = ch.images && ch.images.length > 0 ? ch.images.length : (ch.image ? 1 : 0);
            const audioCount = ch.audios && ch.audios.length > 0 ? ch.audios.length : (ch.audio ? 1 : 0);
            const photoStyle: React.CSSProperties = hasCustomImage
              ? {
                  backgroundImage: `linear-gradient(0deg, rgba(71, 41, 93, 0.45), transparent 60%), url(${coverImage})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }
              : {};

            return (
              <div
                key={ch.id}
                className="chapter-card reveal visible"
                data-chapter={idx}
                style={{ cursor: 'pointer' }}
                aria-label={`Chapter ${idx + 1}, ${ch.title}`}
                onClick={() => onSelectChapter(ch)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectChapter(ch);
                  }
                }}
              >
                <div
                  className={`chapter-photo ${!hasCustomImage && !isInitial ? 'chapter-photo-custom' : ''}`}
                  style={photoStyle}
                >
                  <span className="number-chip">CHAPTER 0{ch.id}</span>
                  {photoCount > 1 && (
                    <span
                      style={{
                        position: 'absolute',
                        left: '16px',
                        bottom: '16px',
                        background: 'rgba(35, 18, 45, 0.75)',
                        backdropFilter: 'blur(6px)',
                        border: '1px solid rgba(255, 255, 255, 0.3)',
                        borderRadius: '99px',
                        padding: '4px 10px',
                        color: '#FFE8F2',
                        fontSize: '10.5px',
                        fontWeight: 600,
                        zIndex: 2,
                      }}
                    >
                      📷 {photoCount} photos
                    </span>
                  )}
                  {audioCount > 0 && (
                    <span className="chapter-audio-chip" title={ch.audio?.name || `${audioCount} audio tracks`}>
                      {audioCount > 1
                        ? `🎵 ${audioCount} audio tracks`
                        : (ch.audio?.name.toLowerCase().includes('voice') ? '🎙️ Voice note' : '🎵 MP3 track')}
                    </span>
                  )}
                </div>
                <div className="card-body">
                  <h3>{ch.title}</h3>
                  {ch.authorProfileId !== undefined && <small className="chapter-author" style={{ color: 'var(--muted)' }}>By {profiles[ch.authorProfileId]?.name || 'Unknown'}</small>}
                  <p>{ch.subtitle}</p>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '10px',
                      marginTop: 'auto',
                    }}
                  >
                    <span className="text-link">
                      Read our story <span aria-hidden="true">→</span>
                    </span>

                    {canManageStoryContent(ch.authorProfileId, currentUser) && <div className="chapter-card-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn-chapter-action"
                        title={`Edit Chapter 0${ch.id}`}
                        aria-label={`Edit Chapter 0${ch.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditChapter(ch);
                        }}
                      >
                        ✏️ Edit
                      </button>
                      <button
                        type="button"
                        className="btn-chapter-action delete-action"
                        title={`Delete Chapter 0${ch.id}`}
                        aria-label={`Delete Chapter 0${ch.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`Delete Chapter 0${ch.id}: "${ch.title}"?`)) {
                            onDeleteChapter(ch.id);
                          }
                        }}
                      >
                        🗑️ Delete
                      </button>
                    </div>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
