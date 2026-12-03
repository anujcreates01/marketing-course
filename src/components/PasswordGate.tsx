import React, { useState } from 'react';

interface PasswordGateProps {
  onUnlock: (password: string) => Promise<boolean>;
}

export const PasswordGate: React.FC<PasswordGateProps> = ({ onUnlock }) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('Please enter a password');
      return;
    }
    setError('');
    if (busy) return;
    setBusy(true);
    const success = await onUnlock(password);
    setBusy(false);
    if (success) setPassword('');
    else setError('Incorrect password or connection unavailable.');
  };

  return (
    <div className="demo-gate" id="demoGate">
      <div className="gate-card">
        <h1>Marketing Course</h1>
        <form onSubmit={handleSubmit} autoComplete="off">
          <input
            id="demoPassword"
            type="password"
            placeholder="Enter Password"
            aria-label="Enter Password"
            required
            autoComplete="off"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="submit" disabled={busy}>Unlock &nbsp; →</button>
          {error && <p className="gate-error" id="demoGateError">{error}</p>}
        </form>
      </div>
    </div>
  );
};
