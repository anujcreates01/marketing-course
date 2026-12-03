import React from 'react';

export const LetterSection: React.FC = () => {
  return (
    <section className="quote-section" id="letter">
      <div className="container">
        <div className="quote-panel reveal visible">
          <div className="floating-heart" style={{ '--left': '14%', '--delay': '-1s' } as React.CSSProperties} aria-hidden="true">♡</div>
          <div className="floating-heart" style={{ '--left': '28%', '--delay': '-3.5s' } as React.CSSProperties} aria-hidden="true">♡</div>
          <div className="floating-heart" style={{ '--left': '48%', '--delay': '-2s' } as React.CSSProperties} aria-hidden="true">♡</div>
          <div className="floating-heart" style={{ '--left': '68%', '--delay': '-5s' } as React.CSSProperties} aria-hidden="true">♡</div>
          <div className="floating-heart" style={{ '--left': '83%', '--delay': '-.5s' } as React.CSSProperties} aria-hidden="true">♡</div>
          <blockquote>“Some friendships feel like home — no matter where the road takes us.”</blockquote>
          <div className="quote-attr">A little letter to my best friend</div>
        </div>
      </div>
    </section>
  );
};
