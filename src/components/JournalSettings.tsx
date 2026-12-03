import React from 'react';
import { Profile } from '../types/journal';

interface JournalSettingsProps {
  profiles: Profile[];
  currentUser: number;
  onSwitchProfile: () => void;
  onLogout: () => void;
}

export const JournalSettings: React.FC<JournalSettingsProps> = ({
  profiles,
  currentUser,
  onSwitchProfile,
  onLogout,
}) => {
  const currentProfile = profiles[currentUser] || profiles[0];

  return (
    <div>
      <div className="jf-view-title">
        <div>
          <span className="jf-eyebrow">TAKE CARE OF YOUR SPACE</span>
          <h3>Settings</h3>
        </div>
      </div>

      <div className="jf-panel">
        <h4 className="jf-column-title">Your journal session</h4>
        <p className="jf-intro">
          You are viewing the <strong>{currentProfile.name}</strong> display profile. Both profiles share one Auth account and do not identify separate authenticated users.
        </p>
        <div className="jf-editor-actions">
          <button className="jf-btn" type="button" onClick={onSwitchProfile}>
            Switch profile
          </button>
          <button
            className="jf-btn"
            type="button"
            disabled
            title="The earlier project ZIP is archived outside the deployed site"
            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
          >
            ⬇ Export Project (ZIP)
          </button>
          <button className="jf-btn-primary" type="button" onClick={onLogout}>
            Lock & log out
          </button>
        </div>

        <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '27px 0' }} />

        <h4 className="jf-column-title">Sakura Sunset appearance</h4>
        <p className="jf-intro">
          The original approved Sakura Sunset colours, Playfair Display / Poppins / Caveat fonts, hero image and animations are preserved exactly without alteration.
        </p>

        <h4 className="jf-column-title" style={{ marginTop: '22px' }}>
          Privacy and data
        </h4>
        <p className="jf-intro">
          Journal, chapter, snapshot, and media changes are saved to Supabase. Display profile controls are not person-level security. Separate Auth identities and server-enforced ownership are required for secure individual access. The earlier project ZIP is archived outside the deployed site.
        </p>
      </div>
    </div>
  );
};
