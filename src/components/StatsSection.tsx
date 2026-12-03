import React, { useEffect, useRef, useState } from 'react';

export const StatsSection: React.FC = () => {
  const [stat1, setStat1] = useState(0);
  const [stat2, setStat2] = useState(0);
  const [started, setStarted] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !started) {
          setStarted(true);
          const start = performance.now();
          const duration = 1600;

          const tick = (now: number) => {
            const p = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - p, 3);
            setStat1(Math.round(12 * eased));
            setStat2(Math.round(365 * eased));
            if (p < 1) {
              requestAnimationFrame(tick);
            }
          };
          requestAnimationFrame(tick);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => observer.disconnect();
  }, [started]);

  return (
    <section className="stats-section" aria-label="Friendship milestones" ref={sectionRef}>
      <div className="container stats-row reveal visible">
        <div className="stat">
          <div className="stat-number">{stat1}</div>
          <div className="stat-caption">Years together</div>
        </div>
        <div className="stat">
          <div className="stat-number">{stat2}</div>
          <div className="stat-caption">Days of laughter</div>
        </div>
        <div className="stat">
          <div className="stat-number">∞</div>
          <div className="stat-caption">Memories to make</div>
        </div>
      </div>
    </section>
  );
};
