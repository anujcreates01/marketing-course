import React, { useEffect, useRef, useState } from 'react';
import {
  isJamendoConfigured,
  searchJamendoTracks,
  type JamendoTrack,
} from '../services/jamendoMusic';
import type { BackgroundMusicSettings } from '../services/backgroundMusicService';

interface NomitaBackgroundMusicProps {
  settings: BackgroundMusicSettings;
  onSave: (settings: BackgroundMusicSettings) => Promise<boolean>;
  onUpload: (file: File) => Promise<boolean>;
  onRemove: () => Promise<boolean>;
  onPreviewVolume: (volume: number) => void;
  onShowToast: (message: string) => void;
}

export const NomitaBackgroundMusic: React.FC<NomitaBackgroundMusicProps> = ({
  settings,
  onSave,
  onUpload,
  onRemove,
  onPreviewVolume,
  onShowToast,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<JamendoTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [localVolume, setLocalVolume] = useState(settings.volume);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocalVolume(settings.volume);
  }, [settings.volume]);

  const search = async () => {
    if (!query.trim()) return;
    if (!isJamendoConfigured()) {
      onShowToast('Jamendo music is not configured yet.');
      return;
    }

    setLoading(true);
    try {
      setResults(await searchJamendoTracks(query));
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : 'Music search failed.');
    } finally {
      setLoading(false);
    }
  };

  const chooseTrack = async (track: JamendoTrack) => {
    setSaving(true);
    const ok = await onSave({
      trackId: track.id,
      trackName: track.name,
      artistName: track.artist,
      imageUrl: track.image,
      volume: localVolume,
      sourceType: 'jamendo',
    });
    setSaving(false);
    if (ok) onShowToast('Background music updated.');
  };

  const commitVolume = async () => {
    if (saving) return;
    setSaving(true);
    const ok = await onSave({ ...settings, volume: localVolume });
    setSaving(false);
    if (ok) onShowToast('Background music volume updated.');
  };

  const removeTrack = async () => {
    setSaving(true);
    const ok = await onRemove();
    setSaving(false);
    if (ok) onShowToast('Background music removed.');
  };

  const handleUpload = async (file?: File) => {
    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    const allowed = ['mp3', 'm4a', 'wav', 'aac', 'ogg', 'opus', 'flac', 'webm'];
    if (!file.type.startsWith('audio/') && !allowed.includes(extension)) {
      onShowToast('Please choose an audio file.');
      return;
    }

    setSaving(true);
    const ok = await onUpload(file);
    setSaving(false);
    if (ok) onShowToast('Local background music uploaded.');
  };

  const hasTrack = Boolean(settings.trackId || settings.playbackUrl || settings.storagePath);

  return (
    <div className="bg-music-panel">
      <div className="bg-music-panel-head">
        <div>
          <span className="jf-eyebrow">NOMITA ONLY</span>
          <h4>Background Music</h4>
          <p>Choose the song that plays automatically when either profile opens.</p>
        </div>
        <span className="bg-music-badge">♫</span>
      </div>

      {hasTrack ? (
        <div className="bg-music-current">
          {settings.imageUrl ? (
            <img src={settings.imageUrl} alt="" draggable={false} />
          ) : (
            <div className="bg-music-local-icon" aria-hidden="true">♫</div>
          )}
          <div>
            <strong>{settings.trackName || settings.fileName || 'Background music'}</strong>
            <small>
              {settings.sourceType === 'upload'
                ? 'Uploaded from device'
                : settings.artistName || 'Online music'}
            </small>
          </div>
          <button type="button" className="jf-btn" onClick={() => void removeTrack()} disabled={saving}>
            Remove
          </button>
        </div>
      ) : (
        <div className="bg-music-empty">No background song selected yet.</div>
      )}

      <label className="bg-music-volume">
        <span>
          Master volume
          <strong>{Math.round(localVolume * 100)}%</strong>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round(localVolume * 100)}
          onChange={(event) => {
            const next = Number(event.target.value) / 100;
            setLocalVolume(next);
            onPreviewVolume(next);
          }}
          onPointerUp={() => void commitVolume()}
          onMouseUp={() => void commitVolume()}
          onTouchEnd={() => void commitVolume()}
          onBlur={() => void commitVolume()}
          onKeyUp={() => void commitVolume()}
          aria-label="Background music volume"
        />
      </label>

      <div className="bg-music-upload-row">
        <input
          ref={uploadInputRef}
          type="file"
          accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg,.opus,.flac,.webm"
          hidden
          onChange={(event) => {
            void handleUpload(event.target.files?.[0]);
            event.currentTarget.value = '';
          }}
        />
        <button
          type="button"
          className="jf-btn bg-music-upload-btn"
          onClick={() => uploadInputRef.current?.click()}
          disabled={saving}
        >
          ⬆ Upload music from phone / computer
        </button>
        <span>MP3, M4A, WAV, AAC, OGG, FLAC, WebM · max 50 MB</span>
      </div>

      <div className="bg-music-divider"><span>or choose online music</span></div>

      <div className="bg-music-search">
        <input
          className="jf-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void search();
            }
          }}
          placeholder="Search online background music…"
        />
        <button type="button" className="jf-btn" onClick={() => void search()} disabled={loading}>
          {loading ? 'Searching…' : 'Search'}
        </button>
      </div>

      <div className="bg-music-results">
        {results.map((track) => (
          <div className="bg-music-result" key={track.id}>
            <img src={track.image || '/assets/sakura_hero.png'} alt="" draggable={false} />
            <div>
              <strong>{track.name}</strong>
              <small>{track.artist}</small>
            </div>
            <audio
              src={track.previewUrl}
              controls
              controlsList="nodownload noremoteplayback"
              preload="none"
            />
            <button
              type="button"
              className="bg-music-use"
              onClick={() => void chooseTrack(track)}
              disabled={saving}
            >
              Use
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
