import React from 'react';
import { Post, Profile } from '../types/journal';
import { formatDate, formatMonthYear } from '../utils/formatters';

interface JournalTimelineProps {
  posts: Post[];
  profiles: Profile[];
  onOpenPost: (id: number) => void;
}

export const JournalTimeline: React.FC<JournalTimelineProps> = ({
  posts,
  profiles,
  onOpenPost,
}) => {
  const published = posts
    .filter((p) => p.status === 'published')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const groups: { [month: string]: Post[] } = {};
  published.forEach((p) => {
    const m = formatMonthYear(p.date);
    if (!groups[m]) groups[m] = [];
    groups[m].push(p);
  });

  const monthEntries = Object.entries(groups);

  return (
    <div>
      <div className="jf-view-title">
        <div>
          <span className="jf-eyebrow">ONE MEMORY AT A TIME</span>
          <h3>Memory Timeline</h3>
        </div>
      </div>

      {monthEntries.length > 0 ? (
        monthEntries.map(([month, items]) => (
          <div key={month} style={{ marginBottom: '29px' }}>
            <h4 className="jf-column-title">{month}</h4>
            {items.map((p) => (
              <div key={p.id} className="jf-time-item">
                <span className="jf-time-dot" />
                <button
                  className="jf-time-box"
                  type="button"
                  onClick={() => onOpenPost(p.id)}
                >
                  <small>
                    {formatDate(p.date)} · {profiles[p.authorProfileId]?.name || 'Unknown'}
                  </small>
                  <b>{p.title || 'Untitled'}</b>
                  <small>
                    {p.media && p.media.length > 0 ? '✿ Photo memory · ' : ''}
                    Read the story →
                  </small>
                </button>
              </div>
            ))}
          </div>
        ))
      ) : (
        <div className="jf-empty">
          <span aria-hidden="true">✿</span>
          <b>No timeline memories yet</b>
          <div>Publish stories to populate your memory timeline.</div>
        </div>
      )}
    </div>
  );
};
