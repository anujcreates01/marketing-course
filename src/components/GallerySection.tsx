import React, { useRef, useState, useEffect } from 'react';
import { Profile, Snapshot } from '../types/journal';
import { storyService } from '../services/supabaseStoryService';
import { canManageStoryContent } from '../utils/storyOwnership';

interface GallerySectionProps {
  profiles: Profile[];
  currentUser: number;
  onShowToast: (message: string) => void;
  onOpenLightbox?: (src: string, caption?: string) => void;
}

const TILTS = ['-3deg', '2.5deg', '-2deg', '3deg', '-1.5deg', '2deg'];

export const GallerySection: React.FC<GallerySectionProps> = ({
  profiles,
  currentUser,
  onShowToast,
  onOpenLightbox,
}) => {
  const [snapshots, setSnapshots] = useState<Snapshot[]>(() => storyService.getSnapshots());

  // Add modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newImage, setNewImage] = useState<string>('');
  const [newCaption, setNewCaption] = useState<string>('');
  const [addError, setAddError] = useState<string>('');

  // Edit modal state
  const [editingSnapshot, setEditingSnapshot] = useState<Snapshot | null>(null);
  const [editImage, setEditImage] = useState<string>('');
  const [editCaption, setEditCaption] = useState<string>('');
  const [editError, setEditError] = useState<string>('');

  // File input refs
  const addFileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);
  const replaceFileInputRef = useRef<HTMLInputElement>(null);
  const [activeReplaceId, setActiveReplaceId] = useState<string | null>(null);
  const fileSessionRef = useRef(0);
  const activeProfileRef = useRef(currentUser);
  const savingRef = useRef(false);

  activeProfileRef.current = currentUser;

  const clearAddSnapshot = () => {
    fileSessionRef.current += 1;
    setNewImage('');
    setNewCaption('');
    setAddError('');
    if (addFileInputRef.current) addFileInputRef.current.value = '';
  };

  const openAddSnapshot = () => {
    clearAddSnapshot();
    setIsAddModalOpen(true);
  };

  const closeAddSnapshot = () => {
    clearAddSnapshot();
    setIsAddModalOpen(false);
  };

  const closeEditSnapshot = () => {
    fileSessionRef.current += 1;
    setEditingSnapshot(null);
    setEditImage('');
    setEditCaption('');
    setEditError('');
  };

  useEffect(() => storyService.subscribe(() => setSnapshots(storyService.getSnapshots())), []);

  useEffect(() => {
    closeAddSnapshot();
    closeEditSnapshot();
    setActiveReplaceId(null);
  }, [currentUser]);

  // Click on photo directly to replace image if no custom image
  const handlePolaroidClick = (id: string) => {
    const target = snapshots.find((s) => s.id === id);
    if (!target || !canManageStoryContent(target.authorProfileId, currentUser)) {
      openAddSnapshot();
      return;
    }
    setActiveReplaceId(id);
    replaceFileInputRef.current?.click();
  };

  const handleReplaceFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const original = snapshots.find((s) => s.id === activeReplaceId);
    if (!file || !activeReplaceId || !original || !canManageStoryContent(original.authorProfileId, currentUser)) return;
    if (!file.type.startsWith('image/')) {
      onShowToast('Please select a valid image file.');
      return;
    }
    const targetId = activeReplaceId;
    const profileId = currentUser;
    const session = ++fileSessionRef.current;
    const reader = new FileReader();
    reader.onload = async () => {
      if (session !== fileSessionRef.current || activeProfileRef.current !== profileId) return;
      const result = reader.result as string;
      if (original.id !== targetId || !canManageStoryContent(original.authorProfileId, profileId)) return;
      try {
        if (!await storyService.updateSnapshot({ ...original, image: result }, profileId, original)) return;
        setSnapshots(storyService.getSnapshots());
        onShowToast('Snapshot photo updated!');
      } catch (error) {
        setSnapshots(storyService.getSnapshots());
        onShowToast(error instanceof Error ? error.message : 'Snapshot photo could not be saved.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
    setActiveReplaceId(null);
  };

  // Add Snapshot Handler
  const handleAddFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAddError('Please select a valid image file.');
      return;
    }
    setAddError('');
    const profileId = currentUser;
    const session = ++fileSessionRef.current;
    const reader = new FileReader();
    reader.onload = () => {
      if (session !== fileSessionRef.current || activeProfileRef.current !== profileId) return;
      setNewImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAddSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;
    if (!newImage) {
      setAddError('Please choose or upload a photo.');
      return;
    }

    const tiltIndex = snapshots.length % TILTS.length;
    const assignedTilt = TILTS[tiltIndex];
    const delay = `${((snapshots.length % 5) * -0.8).toFixed(1)}s`;

    const newSnapshot: Snapshot = {
      id: `snap-${crypto.randomUUID()}`,
      image: newImage,
      caption: newCaption.trim() || 'sweet memories ✿',
      tilt: assignedTilt,
      delay,
      isCustom: true,
      authorProfileId: currentUser,
    };

    savingRef.current = true;
    try {
      if (!await storyService.addSnapshot(newSnapshot, currentUser)) {
        onShowToast('Snapshot could not be added. Please try again.');
        return;
      }
      setSnapshots(storyService.getSnapshots());
      onShowToast('New snapshot added to your collection! ✿');
      closeAddSnapshot();
    } catch (error) {
      setSnapshots(storyService.getSnapshots());
      onShowToast(error instanceof Error ? error.message : 'Snapshot could not be saved.');
    } finally { savingRef.current = false; }
  };

  // Edit Snapshot Handlers
  const handleStartEditSnapshot = (snap: Snapshot) => {
    if (!canManageStoryContent(snap.authorProfileId, currentUser)) return;
    fileSessionRef.current += 1;
    setEditingSnapshot(snap);
    setEditImage(snap.image || '');
    setEditCaption(snap.caption || '');
    setEditError('');
  };

  const handleEditFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setEditError('Please select a valid image file.');
      return;
    }
    setEditError('');
    const profileId = currentUser;
    const session = ++fileSessionRef.current;
    const reader = new FileReader();
    reader.onload = () => {
      if (session !== fileSessionRef.current || activeProfileRef.current !== profileId) return;
      setEditImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveEditSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;
    const current = editingSnapshot && snapshots.find((s) => s.id === editingSnapshot.id);
    if (!editingSnapshot || !current || !canManageStoryContent(current.authorProfileId, currentUser)) return;

    savingRef.current = true;
    try {
      if (!await storyService.updateSnapshot({ ...editingSnapshot, image: editImage, caption: editCaption.trim() || editingSnapshot.caption }, currentUser, editingSnapshot)) return;
      setSnapshots(storyService.getSnapshots());
      onShowToast('Snapshot updated successfully! ✿');
      closeEditSnapshot();
    } catch (error) {
      setSnapshots(storyService.getSnapshots());
      onShowToast(error instanceof Error ? error.message : 'Snapshot could not be updated.');
    } finally { savingRef.current = false; }
  };

  // Delete Snapshot Handler (supports all snapshots)
  const handleDeleteSnapshot = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const target = snapshots.find((s) => s.id === id);
    if (!target || !canManageStoryContent(target.authorProfileId, currentUser)) return;
    const label = target?.caption ? `"${target.caption}"` : 'this snapshot';
    if (window.confirm(`Delete ${label}?`)) {
      try {
        if (!await storyService.deleteSnapshot(id, currentUser, target)) return;
        setSnapshots(storyService.getSnapshots());
        if (editingSnapshot?.id === id) closeEditSnapshot();
        onShowToast('Snapshot deleted.');
      } catch (error) {
        setSnapshots(storyService.getSnapshots());
        onShowToast(error instanceof Error ? error.message : 'Snapshot could not be deleted.');
      }
    }
  };

  // Restore only the unowned default cards when the collection is empty.
  const handleRestoreDefaults = async () => {
    try {
      if (!await storyService.restoreDefaultSnapshots()) return;
      setSnapshots(storyService.getSnapshots());
      onShowToast('Restored original snapshots ✿');
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : 'Snapshots could not be restored.');
    }
  };

  return (
    <section className="section gallery-section" id="gallery">
      <div className="container">
        <div className="section-header reveal visible">
          <div className="section-eyebrow">OUR OWN LITTLE COLLECTION</div>
          <div className="chapters-heading-wrapper gallery-heading-wrapper">
            <h2>Snapshots of us</h2>
            <button
              type="button"
              className="btn-add-chapter-header"
              id="btnAddSnapshot"
              onClick={openAddSnapshot}
              title="Add Snapshot — upload photo and set bottom title text"
              aria-label="Add snapshot"
            >
              <span className="add-icon-circle">＋</span>
              <span className="add-text">(add snapshot)</span>
            </button>
          </div>
          <p>A gallery for ordinary afternoons, unforgettable skies, and the good stuff in between.</p>
        </div>

        {snapshots.length > 0 ? (
          <div className="polaroids gallery-grid">
            {snapshots.map((p, idx) => {
              const hasCustomSrc = Boolean(p.image);
              const isDefault = !p.isCustom;

              return (
                <div
                  key={p.id}
                  className="polaroid reveal visible"
                  style={
                    {
                      '--tilt': p.tilt,
                      '--float-delay': p.delay,
                    } as React.CSSProperties
                  }
                >
                  {/* Action Icons: Edit & Delete */}
                  {canManageStoryContent(p.authorProfileId, currentUser) && <div className="polaroid-actions-overlay" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="polaroid-action-btn edit-btn"
                      title="Edit photo & bottom title"
                      aria-label={`Edit snapshot ${p.caption}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartEditSnapshot(p);
                      }}
                    >
                      ✏️
                    </button>
                    <button
                      type="button"
                      className="polaroid-action-btn delete-btn"
                      title="Delete snapshot"
                      aria-label={`Delete snapshot ${p.caption}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSnapshot(p.id, e);
                      }}
                    >
                      🗑️
                    </button>
                  </div>}

                  <button
                    className={`polaroid-photo ${!hasCustomSrc && isDefault ? `polaroid-default-${idx % 3}` : ''}`}
                    type="button"
                    data-upload={p.id}
                    aria-label={`Snapshot ${p.caption}`}
                    onClick={() => {
                      if (hasCustomSrc && onOpenLightbox) {
                        onOpenLightbox(p.image, p.caption);
                      } else {
                        handlePolaroidClick(p.id);
                      }
                    }}
                    style={
                      hasCustomSrc
                        ? {
                            backgroundImage: `url("${p.image}")`,
                            backgroundSize: 'cover',
                            backgroundPosition: 'center',
                          }
                        : undefined
                    }
                  >
                    <span className="upload-cue">
                      {hasCustomSrc ? '🔍 View / Click to change' : '＋ Add your photo'}
                    </span>
                  </button>

                  <div
                    className="polaroid-caption"
                    title="Click to view or edit"
                    onClick={() => {
                      if (hasCustomSrc && onOpenLightbox) {
                        onOpenLightbox(p.image, p.caption);
                      } else if (canManageStoryContent(p.authorProfileId, currentUser)) {
                        handleStartEditSnapshot(p);
                      }
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    {p.caption}
                    {p.authorProfileId !== undefined && <small style={{ marginLeft: '6px', color: 'var(--muted)', fontFamily: 'Poppins, sans-serif', fontSize: '10px' }}>By {profiles[p.authorProfileId]?.name || 'Unknown'}</small>}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            style={{
              textAlign: 'center',
              padding: '50px 20px',
              background: 'rgba(255, 255, 255, 0.7)',
              borderRadius: '24px',
              margin: '20px 0',
              border: '2px dashed #E8B9CE',
            }}
          >
            <div style={{ fontSize: '38px', marginBottom: '8px' }}>🌸 📷</div>
            <h3 style={{ fontSize: '20px', color: '#673653', margin: '0 0 8px' }}>
              Your snapshot collection is empty
            </h3>
            <p style={{ color: 'var(--muted)', fontSize: '13.5px', margin: '0 0 16px' }}>
              Add your own photos or restore the original polaroids anytime.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={openAddSnapshot}
                style={{ padding: '9px 18px', fontSize: '12.5px' }}
              >
                ＋ Add Snapshot
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleRestoreDefaults}
                style={{ padding: '9px 18px', fontSize: '12.5px' }}
              >
                Restore Defaults ✿
              </button>
            </div>
          </div>
        )}

        <p className="gallery-foot reveal visible">
          Add your photos and use the <strong>✏️ Edit</strong> or <strong>🗑️ Delete</strong> icons on snapshots you created.
        </p>

        {/* Hidden File Input for Replace */}
        <input
          type="file"
          id="galleryInput"
          ref={replaceFileInputRef}
          accept="image/*"
          hidden
          onChange={handleReplaceFileChange}
        />

        {/* ================= ADD SNAPSHOT MODAL ================= */}
        {isAddModalOpen && (
          <div
            className="modal open"
            role="dialog"
            aria-modal="true"
            aria-labelledby="addSnapshotTitle"
          >
            <div className="modal-backdrop" onClick={closeAddSnapshot} />
            <div className="modal-card add-chapter-modal-card" style={{ maxWidth: '520px' }}>
              <button
                type="button"
                className="modal-close"
                onClick={closeAddSnapshot}
                aria-label="Close modal"
              >
                ×
              </button>

              <div className="modal-header-badge">
                <span className="badge-flower">✿</span>
                <span className="badge-text">PHOTO POLAROID KEEPSAKE</span>
              </div>

              <h3 id="addSnapshotTitle" style={{ fontSize: '26px', marginTop: '6px' }}>
                Add a Snapshot
              </h3>
              <p style={{ fontSize: '13px', color: 'var(--muted)', marginBottom: '18px' }}>
                Upload your photo and set the bottom handwritten title text for your collection.
              </p>

              <form onSubmit={handleSaveAddSnapshot} className="add-snapshot-form">
                {/* Photo Upload Section */}
                <div className="form-group" style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontWeight: 600, fontSize: '12px', marginBottom: '6px', color: '#673653' }}>
                    1. Upload Photo <span style={{ color: '#C93C78' }}>*</span>
                  </label>

                  <div className="snapshot-upload-controls" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn"
                      style={{
                        padding: '9px 16px',
                        fontSize: '12.5px',
                        background: 'linear-gradient(135deg, #FFE8F2, #FFD2E5)',
                        color: '#9C2758',
                        border: '1.5px solid #F7A8C0',
                      }}
                      onClick={() => addFileInputRef.current?.click()}
                    >
                      📷 {newImage ? 'Change Photo' : 'Select Photo File'}
                    </button>
                    {newImage && (
                      <span style={{ fontSize: '12px', color: '#2b825b', fontWeight: 600 }}>
                        ✓ Photo ready
                      </span>
                    )}
                  </div>

                  <input
                    type="file"
                    ref={addFileInputRef}
                    accept="image/*"
                    hidden
                    onChange={handleAddFileChange}
                  />

                  {addError && (
                    <div style={{ color: '#d32f2f', fontSize: '12px', marginTop: '6px' }}>
                      {addError}
                    </div>
                  )}
                </div>

                {/* Bottom Title Text Input */}
                <div className="form-group" style={{ marginBottom: '18px' }}>
                  <label htmlFor="snapshotCaption" style={{ display: 'block', fontWeight: 600, fontSize: '12px', marginBottom: '6px', color: '#673653' }}>
                    2. Bottom Title Text <span style={{ fontSize: '11px', color: 'var(--muted)' }}>(appears in cursive script on the polaroid)</span>
                  </label>
                  <input
                    id="snapshotCaption"
                    type="text"
                    value={newCaption}
                    onChange={(e) => setNewCaption(e.target.value)}
                    placeholder="e.g. cherry blossom stroll ✿ or golden afternoon ♡"
                    className="jf-input"
                    maxLength={50}
                    style={{
                      width: '100%',
                      padding: '11px 14px',
                      borderRadius: '12px',
                      border: '1.5px solid #E8B9CE',
                      background: '#FFF8FA',
                      fontSize: '14px',
                      fontFamily: 'Caveat, cursive, Poppins, sans-serif',
                      letterSpacing: '0.02em',
                      color: '#47295D',
                    }}
                  />
                </div>

                {/* Live Polaroid Preview */}
                <div style={{ marginBottom: '22px' }}>
                  <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--muted)', marginBottom: '8px', fontWeight: 600 }}>
                    Live Polaroid Preview:
                  </div>

                  <div
                    style={{
                      background: '#ffffff',
                      padding: '12px 12px 8px',
                      borderRadius: '4px',
                      boxShadow: '0 10px 25px rgba(103, 54, 83, 0.18)',
                      maxWidth: '220px',
                      margin: '0 auto',
                      transform: 'rotate(-1.5deg)',
                      transition: 'transform 0.3s ease',
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        aspectRatio: '1 / 1',
                        background: newImage
                          ? `url("${newImage}") center / cover`
                          : 'linear-gradient(135deg, #FAD0C4, #FFD1FF)',
                        borderRadius: '2px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#fff',
                        fontSize: '12px',
                        textAlign: 'center',
                        padding: '10px',
                      }}
                    >
                      {!newImage && (
                        <span style={{ color: '#884968', fontWeight: 500, fontSize: '12px' }}>
                          Upload photo to preview
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        marginTop: '10px',
                        textAlign: 'center',
                        fontFamily: 'Caveat, cursive',
                        fontSize: '22px',
                        color: '#674268',
                        lineHeight: 1.2,
                        minHeight: '28px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {newCaption.trim() || 'your bottom title text ✿'}
                    </div>
                  </div>
                </div>

                {/* Form Buttons */}
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn"
                    style={{
                      background: '#F3E8EE',
                      color: '#553958',
                      padding: '10px 20px',
                      fontSize: '13px',
                    }}
                    onClick={() => {
                      closeAddSnapshot();
                      setAddError('');
                    }}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{
                      padding: '10px 24px',
                      fontSize: '13px',
                      background: 'linear-gradient(135deg, #C93C78, #E25C93)',
                      color: '#fff',
                    }}
                  >
                    ＋ Save Snapshot
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ================= EDIT SNAPSHOT MODAL ================= */}
        {editingSnapshot && (
          <div
            className="modal open"
            role="dialog"
            aria-modal="true"
            aria-labelledby="editSnapshotTitle"
          >
            <div className="modal-backdrop" onClick={closeEditSnapshot} />
            <div className="modal-card add-chapter-modal-card" style={{ maxWidth: '520px' }}>
              <button
                type="button"
                className="modal-close"
                onClick={closeEditSnapshot}
                aria-label="Close modal"
              >
                ×
              </button>

              <div className="modal-header-badge">
                <span className="badge-flower">✿</span>
                <span className="badge-text">EDIT SNAPSHOT</span>
              </div>

              <h3 id="editSnapshotTitle" style={{ fontSize: '26px', marginTop: '6px' }}>
                Edit Snapshot
              </h3>
              <p style={{ fontSize: '13px', color: 'var(--muted)', marginBottom: '18px' }}>
                Update the photo and bottom handwritten title text for this polaroid keepsake.
              </p>

              <form onSubmit={handleSaveEditSnapshot} className="edit-snapshot-form">
                {/* Photo Upload Section */}
                <div className="form-group" style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontWeight: 600, fontSize: '12px', marginBottom: '6px', color: '#673653' }}>
                    1. Change Photo (Optional)
                  </label>

                  <div className="snapshot-upload-controls" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn"
                      style={{
                        padding: '9px 16px',
                        fontSize: '12.5px',
                        background: 'linear-gradient(135deg, #FFE8F2, #FFD2E5)',
                        color: '#9C2758',
                        border: '1.5px solid #F7A8C0',
                      }}
                      onClick={() => editFileInputRef.current?.click()}
                    >
                      📷 {editImage ? 'Choose Different Photo' : 'Select Photo File'}
                    </button>
                    {editImage && (
                      <button
                        type="button"
                        onClick={() => setEditImage('')}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--muted)',
                          fontSize: '11.5px',
                          textDecoration: 'underline',
                          cursor: 'pointer',
                        }}
                      >
                        Reset to default art
                      </button>
                    )}
                  </div>

                  <input
                    type="file"
                    ref={editFileInputRef}
                    accept="image/*"
                    hidden
                    onChange={handleEditFileChange}
                  />

                  {editError && (
                    <div style={{ color: '#d32f2f', fontSize: '12px', marginTop: '6px' }}>
                      {editError}
                    </div>
                  )}
                </div>

                {/* Bottom Title Text Input */}
                <div className="form-group" style={{ marginBottom: '18px' }}>
                  <label htmlFor="editSnapshotCaption" style={{ display: 'block', fontWeight: 600, fontSize: '12px', marginBottom: '6px', color: '#673653' }}>
                    2. Bottom Title Text <span style={{ fontSize: '11px', color: 'var(--muted)' }}>(appears in cursive script on the polaroid)</span>
                  </label>
                  <input
                    id="editSnapshotCaption"
                    type="text"
                    value={editCaption}
                    onChange={(e) => setEditCaption(e.target.value)}
                    placeholder="e.g. cherry blossom stroll ✿"
                    className="jf-input"
                    maxLength={50}
                    style={{
                      width: '100%',
                      padding: '11px 14px',
                      borderRadius: '12px',
                      border: '1.5px solid #E8B9CE',
                      background: '#FFF8FA',
                      fontSize: '14px',
                      fontFamily: 'Caveat, cursive, Poppins, sans-serif',
                      letterSpacing: '0.02em',
                      color: '#47295D',
                    }}
                  />
                </div>

                {/* Live Polaroid Preview */}
                <div style={{ marginBottom: '22px' }}>
                  <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--muted)', marginBottom: '8px', fontWeight: 600 }}>
                    Live Polaroid Preview:
                  </div>

                  <div
                    style={{
                      background: '#ffffff',
                      padding: '12px 12px 8px',
                      borderRadius: '4px',
                      boxShadow: '0 10px 25px rgba(103, 54, 83, 0.18)',
                      maxWidth: '220px',
                      margin: '0 auto',
                      transform: 'rotate(1.5deg)',
                      transition: 'transform 0.3s ease',
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        aspectRatio: '1 / 1',
                        background: editImage
                          ? `url("${editImage}") center / cover`
                          : 'var(--art) center / cover',
                        borderRadius: '2px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#fff',
                        fontSize: '12px',
                        textAlign: 'center',
                        padding: '10px',
                      }}
                    />
                    <div
                      style={{
                        marginTop: '10px',
                        textAlign: 'center',
                        fontFamily: 'Caveat, cursive',
                        fontSize: '22px',
                        color: '#674268',
                        lineHeight: 1.2,
                        minHeight: '28px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {editCaption.trim() || 'your bottom title text ✿'}
                    </div>
                  </div>
                </div>

                {/* Form Buttons */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <button
                    type="button"
                    className="jf-btn"
                    style={{
                      borderColor: '#e57373',
                      color: '#d32f2f',
                      background: '#FFF5F5',
                      fontSize: '12px',
                      padding: '8px 14px',
                      fontWeight: 600,
                    }}
                    onClick={() => handleDeleteSnapshot(editingSnapshot.id)}
                  >
                    🗑️ Delete Snapshot
                  </button>

                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      type="button"
                      className="btn"
                      style={{
                        background: '#F3E8EE',
                        color: '#553958',
                        padding: '9px 18px',
                        fontSize: '12.5px',
                      }}
                      onClick={closeEditSnapshot}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="btn btn-primary"
                      style={{
                        padding: '9px 22px',
                        fontSize: '12.5px',
                        background: 'linear-gradient(135deg, #C93C78, #E25C93)',
                        color: '#fff',
                      }}
                    >
                      Save Changes ✿
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
