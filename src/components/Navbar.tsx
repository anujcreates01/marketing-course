import React, { useState } from 'react';

interface NavbarProps {
  onNavigateToJournal?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onNavigateToJournal }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (hash: string) => {
    setMobileMenuOpen(false);
    if (hash === '#journal' && onNavigateToJournal) {
      onNavigateToJournal();
    }
  };

  return (
    <nav className="nav" aria-label="Main navigation">
      <div className="container nav-inner">
        <a className="brand" href="#top" onClick={() => handleLinkClick('#top')}>
          <span className="brand-mark" aria-hidden="true">✿</span> OUR STORY
        </a>
        <div className={`nav-links ${mobileMenuOpen ? 'is-open' : ''}`} id="navLinks">
          <a href="#chapters" onClick={() => handleLinkClick('#chapters')}>Chapters</a>
          <a href="#gallery" onClick={() => handleLinkClick('#gallery')}>Gallery</a>
          <a href="#letter" onClick={() => handleLinkClick('#letter')}>Letter</a>
          <a href="#journal" onClick={() => handleLinkClick('#journal')}>Journal ↗</a>
        </div>
        <span className="nav-badge">A LITTLE PLACE FOR BIG MEMORIES</span>
        <button
          className="mobile-menu-btn"
          id="menuBtn"
          aria-expanded={mobileMenuOpen}
          aria-controls="navLinks"
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? '×' : '☰'}
        </button>
      </div>
    </nav>
  );
};
