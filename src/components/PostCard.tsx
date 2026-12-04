import React from 'react';
import { Post, Profile, CommentItem } from '../types/journal';
import { UserAvatar } from './UserAvatar';
import { LikeIcon, CommentIcon, SaveIcon } from './JournalIcons';
import { formatDate, getExcerpt } from '../utils/formatters';

interface PostCardProps {
  post: Post;
  profiles: Profile[];
  currentUser: number;
  onOpen: (id: number) => void;
  onToggleLike: (id: number) => void;
  onToggleBookmark: (id: number) => void;
}

function countTotalComments(comments: CommentItem[]): number {
  return comments.reduce(
    (acc, c) => acc + 1 + (c.replies ? countTotalComments(c.replies) : 0),
    0
  );
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  profiles,
  currentUser,
  onOpen,
  onToggleLike,
  onToggleBookmark,
}) => {
  const isLiked = post.likedBy.includes(currentUser);
  const isSaved = post.bookmarks.includes(currentUser);
  const author = profiles[post.authorProfileId] || profiles[0];
  const firstMedia = post.media && post.media.length > 0 ? post.media[0] : null;

  const totalComments = countTotalComments(post.comments || []);

  const renderCover = () => {
    if (!firstMedia) {
      return <div className="jf-cover no-cover" />;
    }
    if (firstMedia.src === 'sakura') {
      return (
        <div
          className="jf-cover jf-cover-open"
          role="button"
          tabIndex={0}
          aria-label="Open story"
          onClick={() => onOpen(post.id)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onOpen(post.id); }}
        />
      );
    }
    if (firstMedia.kind === 'video') {
      return <video className="jf-cover" src={firstMedia.src} controls controlsList="nodownload noremoteplayback" disablePictureInPicture preload="metadata" />;
    }
    return (
      <img
        className="jf-cover jf-cover-open"
        draggable={false}
        onClick={() => onOpen(post.id)}
        src={firstMedia.src}
        alt={firstMedia.caption || 'Post photograph'}
      />
    );
  };

  return (
    <article className="jf-post">
      {renderCover()}
      <div className="jf-post-body">
        <div className="jf-author">
          <UserAvatar profile={author} profiles={profiles} />
          <span>
            <b>{author.name}</b>
            <br />
            {formatDate(post.date)}
            {post.status === 'draft' ? ' · Draft' : ''}
          </span>
        </div>
        <h4 className="jf-post-title" onClick={() => onOpen(post.id)}>{post.title || 'Untitled'}</h4>
        {post.audio && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '11px',
              fontWeight: 500,
              color: '#C93C78',
              background: 'rgba(243, 184, 201, 0.25)',
              border: '1px solid rgba(201, 60, 120, 0.25)',
              padding: '2px 8px',
              borderRadius: '999px',
              marginBottom: '8px',
            }}
          >
            <span>{post.audio.name.toLowerCase().includes('voice') ? '🎙' : '🎵'}</span>
            <span style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {post.audio.name}
            </span>
          </div>
        )}
        <p className="excerpt">{getExcerpt(post.body)}</p>
        <div className="jf-actions">
          {post.status === 'published' && <button
            className={`jf-icon-btn ${isLiked ? 'on' : ''}`}
            aria-label="Like post"
            onClick={() => onToggleLike(post.id)}
          >
            <LikeIcon /> {post.likedBy.length}
          </button>}
          <button
            className="jf-icon-btn"
            aria-label="Read comments"
            onClick={() => onOpen(post.id)}
          >
            <CommentIcon /> {totalComments}
          </button>
          {post.status === 'published' && <button
            className={`jf-icon-btn ${isSaved ? 'on' : ''}`}
            aria-label="Bookmark post"
            onClick={() => onToggleBookmark(post.id)}
          >
            <SaveIcon />
          </button>}
          <span className="jf-spacer" />
          <button className="jf-textlink" onClick={() => onOpen(post.id)}>
            Read more →
          </button>
        </div>
      </div>
    </article>
  );
};
