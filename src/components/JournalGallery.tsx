import React, { useState } from 'react';
import { Post, Profile } from '../types/journal';

interface JournalGalleryProps {
  posts: Post[];
  profiles: Profile[];
  onOpenLightbox: (src: string, caption?: string) => void;
  onGoToWrite: () => void;
}

export const JournalGallery: React.FC<JournalGalleryProps> = ({
  posts,
  profiles,
  onOpenLightbox,
  onGoToWrite,
}) => {
  const [authorFilter, setAuthorFilter] = useState<string>('all');

  const publishedPhotos = posts
    .filter((p) => p.status === 'published')
    .flatMap((p) =>
      p.media.map((m) => ({
        ...m,
        authorProfileId: p.authorProfileId,
        postTitle: p.title,
      }))
    );

  const filtered = publishedPhotos.filter(
    (item) => authorFilter === 'all' || item.authorProfileId === Number(authorFilter)
  );

  return (
    <div>
      <div className="jf-view-title">
        <div>
          <span className="jf-eyebrow">THE ALBUM OF LITTLE ADVENTURES</span>
          <h3>Photo Gallery</h3>
        </div>
        <button className="jf-btn-primary" onClick={onGoToWrite}>
          ＋ Add Photos
        </button>
      </div>

      <div className="jf-control-row">
        <label htmlFor="jfGalleryFilter" className="jf-label">
          Filter photos by
        </label>
        <select
          id="jfGalleryFilter"
          className="jf-select"
          value={authorFilter}
          onChange={(e) => setAuthorFilter(e.target.value)}
        >
          <option value="all">Everyone</option>
          <option value="0">{profiles[0]?.name || 'Nomita'}</option>
          <option value="1">{profiles[1]?.name || 'Shizuka'}</option>
        </select>
      </div>

      <div className="jf-photo-grid">
        {filtered.length > 0 ? (
          filtered.map((item, idx) => (
            <figure
              key={idx}
              className="jf-photo"
              onClick={() => item.kind !== 'video' && onOpenLightbox(item.src, item.caption || item.postTitle)}
            >
              {item.kind === 'video' ? (
                <video src={item.src} controls controlsList="nodownload noremoteplayback" disablePictureInPicture preload="metadata" />
              ) : item.src === 'sakura' ? (
                <div
                  className="jf-artimg"
                  role="img"
                  aria-label={item.caption || 'Photo'}
                />
              ) : (
                <img
                  src={item.src}
                  alt={item.caption || 'Photo'}
                  loading="lazy"
                  draggable={false}
                />
              )}
              <figcaption>{item.caption || item.postTitle} · {profiles[item.authorProfileId]?.name || 'Unknown'}</figcaption>
            </figure>
          ))
        ) : (
          <div className="jf-empty">
            <span aria-hidden="true">✿</span>
            <b>Your gallery is waiting</b>
            <div>Attach photos to a post to see them here.</div>
          </div>
        )}
      </div>
    </div>
  );
};
