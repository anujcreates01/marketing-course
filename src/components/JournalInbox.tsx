import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Profile } from '../types/journal';
import type { DirectMessage } from '../services/directMessageService';
import { UserAvatar } from './UserAvatar';

interface JournalInboxProps {
  profiles: Profile[];
  currentUser: number;
  messages: DirectMessage[];
  onSend: (body: string) => Promise<boolean>;
  onMarkRead: () => Promise<void>;
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value));
}

function formatDay(value: string): string {
  const date = new Date(value);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

export const JournalInbox: React.FC<JournalInboxProps> = ({
  profiles,
  currentUser,
  messages,
  onSend,
  onMarkRead,
}) => {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const partnerId = currentUser === 0 ? 1 : 0;
  const partner = profiles[partnerId] || profiles[0];

  useEffect(() => {
    void onMarkRead();
    // Mark again when a newly fetched message arrives while the inbox is open.
    // Message count is used deliberately to avoid repeat writes on unrelated renders.
  }, [currentUser, messages.length]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const latestMessage = messages[messages.length - 1];

  const grouped = useMemo(() => {
    const result: Array<{ day: string; items: DirectMessage[] }> = [];
    for (const message of messages) {
      const day = formatDay(message.createdAt);
      const last = result[result.length - 1];
      if (last?.day === day) last.items.push(message);
      else result.push({ day, items: [message] });
    }
    return result;
  }, [messages]);

  const submit = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    const ok = await onSend(body);
    setSending(false);
    if (ok) setDraft('');
  };

  return (
    <div className="jf-inbox jf-inbox-instagram">
      <aside className="jf-inbox-list" aria-label="Conversations">
        <div className="jf-inbox-list-head">
          <div>
            <span className="jf-eyebrow">MESSAGES</span>
            <h3>{profiles[currentUser]?.name ?? 'Inbox'}</h3>
          </div>
          <span className="jf-compose-mark" aria-hidden="true">✎</span>
        </div>

        <div className="jf-inbox-search">⌕ <span>Search</span></div>

        <button type="button" className="jf-conversation-card active">
          <UserAvatar
            profile={partner}
            profiles={profiles}
            style={{ width: '48px', height: '48px', fontSize: '18px' }}
          />
          <div className="jf-conversation-copy">
            <strong>{partner.name}</strong>
            <small>
              {latestMessage
                ? `${latestMessage.senderProfileId === currentUser ? 'You: ' : ''}${latestMessage.body}`
                : 'Start a conversation'}
            </small>
          </div>
          {latestMessage && <time>{formatTime(latestMessage.createdAt)}</time>}
        </button>
      </aside>

      <section className="jf-inbox-chat">
      <div className="jf-inbox-head">
        <div className="jf-inbox-person">
          <UserAvatar
            profile={partner}
            profiles={profiles}
            style={{ width: '48px', height: '48px', fontSize: '20px' }}
          />
          <div>
            <span className="jf-eyebrow">PRIVATE INBOX</span>
            <h3>{partner.name}</h3>
            <small>Just between you two ✦</small>
          </div>
        </div>
        <span className="jf-inbox-heart" aria-hidden="true">♡</span>
      </div>

      <div className="jf-chat-window" aria-live="polite">
        {!messages.length && (
          <div className="jf-chat-empty">
            <span aria-hidden="true">✉</span>
            <strong>Start a little conversation</strong>
            <p>Send the first private message to {partner.name}.</p>
          </div>
        )}

        {grouped.map(group => (
          <React.Fragment key={group.day}>
            <div className="jf-chat-day"><span>{group.day}</span></div>
            {group.items.map(message => {
              const mine = message.senderProfileId === currentUser;
              return (
                <div key={message.id} className={`jf-chat-row ${mine ? 'mine' : 'theirs'}`}>
                  {!mine && (
                    <UserAvatar
                      profile={profiles[message.senderProfileId] || partner}
                      profiles={profiles}
                      style={{ width: '30px', height: '30px', fontSize: '12px' }}
                    />
                  )}
                  <div className="jf-chat-bubble">
                    <p>{message.body}</p>
                    <div className="jf-chat-meta">
                      <span>{formatTime(message.createdAt)}</span>
                      {mine && (
                        <span className={message.readAt ? 'is-read' : ''}>
                          {message.readAt ? '✓✓ Seen' : '✓ Sent'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </React.Fragment>
        ))}
        <div ref={endRef} />
      </div>

      <div className="jf-chat-compose">
        <textarea
          value={draft}
          onChange={event => setDraft(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              void submit();
            }
          }}
          placeholder={`Message ${partner.name}…`}
          maxLength={2000}
          rows={1}
          aria-label="Write a message"
        />
        <button type="button" onClick={() => void submit()} disabled={!draft.trim() || sending}>
          {sending ? '…' : '➤'}
        </button>
      </div>
      <div className="jf-chat-hint">Enter to send · Shift + Enter for a new line</div>
      </section>
    </div>
  );
};
