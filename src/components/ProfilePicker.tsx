import React, { useState } from 'react';
import { Profile } from '../types/journal';

interface ProfilePickerProps {
  profiles: Profile[];
  onSelect: (profileId: number) => void;
}

const NOMITA_PASSWORD = import.meta.env.VITE_NOMITA_PROFILE_PASSCODE || '';

export const ProfilePicker: React.FC<ProfilePickerProps> = ({ profiles, onSelect }) => {
  const [isNomitaPromptOpen, setIsNomitaPromptOpen] = useState(false);
  const [enteredPassword, setEnteredPassword] = useState('');
  const [error, setError] = useState('');

  const handleProfileClick = (id: number) => {
    // Nomita is profile index 0 / id 0
    if (id === 0) {
      setIsNomitaPromptOpen(true);
      setEnteredPassword('');
      setError('');
    } else {
      // Shizuka or other profiles open directly
      onSelect(id);
    }
  };

  const handleNomitaPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (NOMITA_PASSWORD && enteredPassword.trim() === NOMITA_PASSWORD) {
      setError('');
      setIsNomitaPromptOpen(false);
      onSelect(0);
    } else {
      setError('Incorrect password. Please try again.');
    }
  };

  return (
    <div className="demo-profiles" id="demoProfiles">
      <div className="profile-gate-card">
        <h2>Who's here today?</h2>
        <p>Pick your journal profile to continue.</p>
        <div className="profile-options">
          {profiles.map((p, idx) => {
            const isNomita = idx === 0;
            const avatarSrc = p.avatar || (isNomita ? '/assets/nomita.png' : '/assets/aistudio/Cartoon_Girl_Making_a_Heart_Gesture_8b35819b.png');
            const displayName = p.name || (isNomita ? 'Nomita' : 'Shizuka');

            return (
              <button
                key={p.id}
                type="button"
                className="profile-option"
                onClick={() => handleProfileClick(p.id)}
                style={{ position: 'relative' }}
              >
                {isNomita && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '12px',
                      right: '12px',
                      background: 'rgba(201, 60, 120, 0.15)',
                      border: '1px solid rgba(201, 60, 120, 0.35)',
                      color: '#C93C78',
                      fontSize: '10.5px',
                      fontWeight: 600,
                      padding: '3px 8px',
                      borderRadius: '99px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    🔒 Password Locked
                  </span>
                )}

                <span
                  className="profile-orb"
                  style={{
                    overflow: 'hidden',
                    border: '2px solid var(--line)',
                    background: isNomita ? '#FFE9A0' : '#F3B8C9',
                  }}
                >
                  <img
                    src={avatarSrc}
                    alt={displayName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </span>
                <span id={`demoName${idx}`} style={{ fontWeight: 600 }}>{displayName}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Nomita Password Lock Modal */}
      {isNomitaPromptOpen && (
        <div
          className="modal open"
          role="dialog"
          aria-modal="true"
          aria-labelledby="nomitaLockTitle"
          style={{ zIndex: 120 }}
        >
          <div
            className="modal-backdrop"
            onClick={() => setIsNomitaPromptOpen(false)}
          />
          <div
            className="modal-card"
            style={{
              maxWidth: '400px',
              textAlign: 'center',
              padding: '34px 28px',
              borderRadius: '24px',
              background: 'var(--card)',
              border: '1.5px solid var(--line)',
              boxShadow: '0 25px 60px rgba(71, 41, 93, 0.3)',
            }}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setIsNomitaPromptOpen(false)}
              aria-label="Close"
            >
              ×
            </button>

            <div
              style={{
                width: '74px',
                height: '74px',
                borderRadius: '50%',
                margin: '0 auto 14px',
                overflow: 'hidden',
                border: '3px solid #FFE9A0',
                boxShadow: '0 4px 14px rgba(201, 60, 120, 0.2)',
                background: '#FFE9A0',
              }}
            >
              <img
                src="/assets/nomita.png"
                alt="Nomita"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                background: 'rgba(201, 60, 120, 0.1)',
                color: '#C93C78',
                fontSize: '11px',
                fontWeight: 600,
                padding: '3px 10px',
                borderRadius: '99px',
                marginBottom: '8px',
              }}
            >
              🔒 LOCKED PROFILE
            </div>

            <h3 id="nomitaLockTitle" style={{ fontSize: '24px', margin: '4px 0 8px' }}>
              Unlock Nomita's Profile
            </h3>
            <p style={{ color: 'var(--muted)', fontSize: '13px', margin: '0 0 20px' }}>
              Enter the 6-digit passcode to access Nomita's private journal.
            </p>

            <form onSubmit={handleNomitaPasswordSubmit} style={{ display: 'grid', gap: '14px' }}>
              <input
                type="password"
                placeholder="Enter password"
                value={enteredPassword}
                onChange={(e) => {
                  setEnteredPassword(e.target.value);
                  setError('');
                }}
                autoFocus
                className="jf-input"
                style={{
                  textAlign: 'center',
                  fontSize: '18px',
                  letterSpacing: '0.2em',
                  padding: '13px 16px',
                  borderRadius: '14px',
                  border: '1.5px solid #F7A8C0',
                  background: 'var(--bg)',
                }}
              />

              {error && (
                <div style={{ color: '#d32f2f', fontSize: '12px', fontWeight: 500 }}>
                  {error}
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  className="btn"
                  style={{
                    flex: 1,
                    background: '#F3E8EE',
                    color: '#553958',
                    padding: '11px',
                    fontSize: '13px',
                  }}
                  onClick={() => setIsNomitaPromptOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{
                    flex: 1.4,
                    padding: '11px',
                    fontSize: '13px',
                    background: 'linear-gradient(135deg, #C93C78, #E25C93)',
                    color: '#fff',
                  }}
                >
                  Unlock &nbsp; →
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
