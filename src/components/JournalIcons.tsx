import React from 'react';

export const LikeIcon: React.FC<{ filled?: boolean }> = () => (
  <svg viewBox="0 0 24 24" className="like-svg" aria-hidden="true">
    <path d="M7 10v11H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3Zm0 0 4-7a2 2 0 0 1 3-1l1 1v6h5a2 2 0 0 1 2 2l-1.7 8a2 2 0 0 1-2 2H7" />
  </svg>
);

export const CommentIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 1 1 16.1-4Z" />
  </svg>
);

export const SaveIcon: React.FC<{ saved?: boolean }> = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z" />
  </svg>
);
