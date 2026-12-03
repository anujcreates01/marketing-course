import React from 'react';
import { Navbar } from './Navbar';

interface HeroSectionProps {
  onShowToast?: (message: string) => void;
  onNavigateToJournal: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onNavigateToJournal }) => {
  const titleOne = 'A sunset walk,';
  const titleTwo = 'side by side.';

  return (
    <header className="hero" id="top">
      <div
        className="hero-bg"
        role="img"
        aria-label="Two childhood friends strolling through pink cherry blossoms at sunset, with a winding road and village in the distance"
      />
      <div className="hero-sun-glow" aria-hidden="true" />
      <svg
        className="hero-svg"
        viewBox="0 0 1440 850"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <g className="rays" stroke="#FFF3C4" strokeWidth="1.5" opacity=".15">
          <line x1="1045" y1="246" x2="1045" y2="216" />
          <line x1="1045" y1="354" x2="1045" y2="384" />
          <line x1="990" y1="300" x2="960" y2="300" />
          <line x1="1100" y1="300" x2="1130" y2="300" />
          <line x1="1005" y1="260" x2="985" y2="240" />
          <line x1="1085" y1="340" x2="1105" y2="360" />
          <line x1="1005" y1="340" x2="985" y2="360" />
          <line x1="1085" y1="260" x2="1105" y2="240" />
          <line x1="1023" y1="250" x2="1012" y2="223" />
          <line x1="1067" y1="350" x2="1078" y2="377" />
          <line x1="996" y1="277" x2="968" y2="266" />
          <line x1="1094" y1="323" x2="1122" y2="334" />
        </g>
        <g fill="#ffffff" opacity=".3">
          <g className="cloud-a">
            <ellipse cx="115" cy="144" rx="58" ry="13" />
            <ellipse cx="91" cy="135" rx="29" ry="19" />
            <ellipse cx="136" cy="132" rx="32" ry="21" />
          </g>
          <g className="cloud-b">
            <ellipse cx="570" cy="111" rx="74" ry="12" />
            <ellipse cx="544" cy="100" rx="33" ry="21" />
            <ellipse cx="597" cy="101" rx="32" ry="18" />
          </g>
          <g className="cloud-c">
            <ellipse cx="1260" cy="183" rx="55" ry="10" />
            <ellipse cx="1242" cy="175" rx="22" ry="17" />
            <ellipse cx="1280" cy="175" rx="29" ry="17" />
          </g>
        </g>
        <g fill="#FFF3C4">
          <g className="sparkle"><path d="M157 270l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" /></g>
          <g className="sparkle"><path d="M426 174l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" /></g>
          <g className="sparkle"><path d="M880 124l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" /></g>
          <g className="sparkle"><path d="M1305 296l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" /></g>
        </g>
        <g className="tree-sway-left" opacity=".19">
          <path d="M0 320 Q35 430 68 540" fill="none" stroke="#7A4F3F" strokeWidth="9" />
          <circle cx="28" cy="388" r="25" fill="#F9C4D4" />
          <circle cx="58" cy="450" r="23" fill="#F7A8C0" />
          <circle cx="21" cy="476" r="20" fill="#FBD3E0" />
        </g>
        <g className="tree-sway-right" opacity=".18">
          <path d="M1440 235 Q1383 309 1370 423" fill="none" stroke="#7A4F3F" strokeWidth="10" />
          <circle cx="1401" cy="300" r="30" fill="#F9C4D4" />
          <circle cx="1360" cy="355" r="24" fill="#F7A8C0" />
        </g>
      </svg>

      <Navbar onNavigateToJournal={onNavigateToJournal} />

      <div className="container hero-inner">
        <div className="hero-copy">
          <div className="eyebrow">BEST FRIENDS FOREVER</div>
          <h1 aria-label="A sunset walk, side by side">
            <span id="title-one">
              {Array.from(titleOne).map((c, i) => (
                <span
                  key={i}
                  style={{
                    display: 'inline-block',
                    animation: `fade-rise .8s cubic-bezier(.2,.8,.2,1) both ${0.35 + i * 0.045}s`,
                  }}
                >
                  {c === ' ' ? '\u00a0' : c}
                </span>
              ))}
            </span>
            <br />
            <em id="title-two">
              {Array.from(titleTwo).map((c, i) => (
                <span
                  key={i}
                  style={{
                    display: 'inline-block',
                    animation: `fade-rise .8s cubic-bezier(.2,.8,.2,1) both ${0.9 + i * 0.045}s`,
                  }}
                >
                  {c === ' ' ? '\u00a0' : c}
                </span>
              ))}
            </em>
          </h1>
          <p className="hero-sub">
            Some days feel like a page from a storybook. Here's to quiet walks, unexpected adventures, and all the little moments that became our favorite memories.
          </p>
          <div className="hero-buttons">
            <a className="btn btn-primary" href="#chapters">
              Begin reading <span className="arr" aria-hidden="true">↗</span>
            </a>
            <a className="btn btn-outline" href="#gallery">
              See our photos <span className="arr" aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
        <span className="hero-hint">
          <i />SCROLL TO EXPLORE
        </span>
      </div>
    </header>
  );
};
