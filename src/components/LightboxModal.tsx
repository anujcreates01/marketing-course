import React, { useEffect } from 'react';

interface LightboxModalProps {
  image: { src: string; caption?: string } | null;
  onClose: () => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({ image, onClose }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (image) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [image, onClose]);

  if (!image) return null;

  const displaySrc = image.src === 'sakura' ? '/assets/sakura_hero.png' : image.src;

  return (
    <div
      className="jf-dialog is-open"
      id="jfLightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Photo preview"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="jf-dialog-box">
        <button
          className="jf-dialog-close"
          id="jfLightboxClose"
          aria-label="Close image"
          onClick={onClose}
        >
          ×
        </button>
        <div id="jfLightboxContent">
          <img
            className="jf-lightbox-img"
            src={displaySrc}
            alt={image.caption || 'Photo'}
            draggable={false}
          />
          <p className="jf-note" style={{ textAlign: 'center' }}>
            {image.caption || 'A little memory'}
          </p>
        </div>
      </div>
    </div>
  );
};
