import React, { useMemo } from 'react';

export const ParticleLayer: React.FC = () => {
  const particles = useMemo(() => {
    let seed = 9241;
    function rand() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    const items = [];
    for (let i = 0; i < 34; i++) {
      const kind = i % 8 === 0 ? 'flower' : i % 5 === 0 ? 'leaf' : 'petal';
      const size = kind === 'flower' ? 18 + rand() * 10 : kind === 'leaf' ? 12 + rand() * 8 : 9 + rand() * 8;
      const x = rand() * 100 + '%';
      const dur = 11 + rand() * 10 + 's';
      const delay = -rand() * 19 + 's';
      const drift = rand() * 160 - 80 + 'px';
      const spin = 360 + rand() * 540 + 'deg';
      const sway = 3 + rand() * 3 + 's';

      items.push({
        id: i,
        kind,
        style: {
          '--x': x,
          '--size': `${size}px`,
          '--dur': dur,
          '--delay': delay,
          '--drift': drift,
          '--spin': spin,
          '--sway': sway,
        } as React.CSSProperties
      });
    }
    return items;
  }, []);

  return (
    <div className="particle-layer" id="particles" aria-hidden="true">
      {particles.map((p) => (
        <div key={p.id} className="particle" style={p.style}>
          <span className="particle-inner">
            {p.kind === 'flower' ? (
              <svg viewBox="0 0 40 40" className="flower-shape" aria-hidden="true">
                <g fill="#D62839">
                  <ellipse cx="20" cy="11" rx="7" ry="10" />
                  <ellipse cx="29" cy="17" rx="7" ry="10" transform="rotate(72 29 17)" />
                  <ellipse cx="26" cy="29" rx="7" ry="10" transform="rotate(144 26 29)" />
                  <ellipse cx="13" cy="29" rx="7" ry="10" transform="rotate(216 13 29)" />
                  <ellipse cx="10" cy="16" rx="7" ry="10" transform="rotate(288 10 16)" />
                </g>
                <circle cx="20" cy="20" r="5" fill="#FFD34D" />
              </svg>
            ) : p.kind === 'leaf' ? (
              <span className="leaf-shape" style={{ display: 'block' }} />
            ) : (
              <span className="petal-shape" style={{ display: 'block' }} />
            )}
          </span>
        </div>
      ))}
    </div>
  );
};
