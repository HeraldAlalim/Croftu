import { useState, useRef } from 'react';
import { useOperations } from '../context/OperationsContext';
import { useAuth } from '../context/AuthContext';
import './OrderMediaModal.css';

export default function OrderMediaModal({
  isOpen,
  onClose,
  order,
}) {
  const { attachOrderMedia, addOrderMilestone } = useOperations();
  const { user } = useAuth();

  const [mediaType, setMediaType] = useState('image'); // 'image' | 'video' | 'document'
  const [fileName, setFileName] = useState('');
  const [caption, setCaption] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [isPublicToClient, setIsPublicToClient] = useState(true);
  const [milestoneStatus, setMilestoneStatus] = useState('');
  const [milestoneNote, setMilestoneNote] = useState('');
  const [feedback, setFeedback] = useState('');
  const fileInputRef = useRef(null);

  if (!isOpen || !order) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      setPreviewUrl(event.target?.result);
    };
    reader.readAsDataURL(file);
  };

  const handleApplyPresetSample = () => {
    setMediaType('image');
    setFileName('Final_Dish_Plating_Inspection.jpg');
    setPreviewUrl('https://images.unsplash.com/photo-1544025162-d76694265947?w=800&auto=format&fit=crop&q=80');
    setCaption('Freshly prepared and packaged in heat-sealed packaging.');
    setMilestoneStatus('Ready for Pickup');
    setMilestoneNote('Packaging verified and ready at counter.');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!previewUrl && mediaType === 'image') {
      setFeedback('Please select a photo or load a sample image.');
      return;
    }

    const actor = user?.name ? `${user.name} (${user.role || 'Staff'})` : 'Shop Staff';

    attachOrderMedia(order.id, {
      name: fileName || (mediaType === 'image' ? 'Progress Photo' : 'Document'),
      type: mediaType,
      url: previewUrl || '#',
      caption,
      isPublicToClient,
      actor,
    });

    if (milestoneStatus || milestoneNote) {
      addOrderMilestone(order.id, {
        status: milestoneStatus || order.status,
        text: milestoneNote || `Progress update posted by ${actor}.`,
        actor,
      });
    }

    alert(`Successfully published file to transaction ${order.id}!`);
    onClose();
  };

  return (
    <div className="media-publish-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="media-publish-modal" onClick={(e) => e.stopPropagation()}>
        <header className="media-publish-header">
          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', opacity: 0.85, fontFamily: 'var(--font-ui)' }}>
              Owner & Staff Control
            </span>
            <h2 className="media-publish-title">Attach Progress Files to {order.id}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#FFF', fontSize: '1.2rem', cursor: 'pointer' }}
          >
            <span className="ui-icon ui-icon-close" aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="media-publish-body">
          {feedback && (
            <div style={{ padding: '8px 12px', backgroundColor: '#FEE2E2', color: '#991B1B', borderRadius: '8px', fontSize: '0.85rem' }}>
              {feedback}
            </div>
          )}

          {/* Media Type Select */}
          <div className="media-field-group">
            <label className="media-field-label"><span className="ui-icon ui-icon-paperclip" aria-hidden="true" /> File / Documentation Type</label>
            <select
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value)}
              className="media-field-select"
            >
              <option value="image">Progress Photo / Image</option>
              <option value="video">Video Demonstration Link</option>
              <option value="document">PDF Invoice / Quality Certificate</option>
            </select>
          </div>

          {/* Upload or Sample Selector */}
          {mediaType === 'image' && (
            <div className="media-field-group">
              <label className="media-field-label">Upload Photo / Snapshot</label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleFileChange}
              />
              <div
                className="media-upload-dropzone"
                onClick={() => fileInputRef.current?.click()}
              >
                <span className="ui-icon ui-icon-paperclip" aria-hidden="true" style={{ fontSize: '1.8rem' }} />
                <p style={{ margin: '6px 0 2px', fontWeight: 600, fontSize: '0.88rem', fontFamily: 'var(--font-ui)' }}>
                  {fileName ? fileName : 'Click to select photo from device'}
                </p>
                <small style={{ color: '#64748B' }}>PNG, JPG or WEBP (live client preview)</small>
              </div>

              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Upload preview"
                  className="media-preview-img"
                />
              )}

              <button
                type="button"
                onClick={handleApplyPresetSample}
                style={{
                  marginTop: '8px',
                  alignSelf: 'flex-start',
                  background: 'none',
                  border: '1px dashed var(--color-food)',
                  color: 'var(--color-food)',
                  borderRadius: '6px',
                  padding: '4px 10px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                + Quick Auto-Fill Sample Progress Photo
              </button>
            </div>
          )}

          {mediaType === 'video' && (
            <div className="media-field-group">
              <label className="media-field-label">Video URL (MP4 / Stream)</label>
              <input
                type="url"
                value={previewUrl}
                onChange={(e) => setPreviewUrl(e.target.value)}
                placeholder="https://commondatastorage.googleapis.com/.../sample.mp4"
                className="media-field-input"
              />
            </div>
          )}

          {mediaType === 'document' && (
            <div className="media-field-group">
              <label className="media-field-label">Document Name / Reference</label>
              <input
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="e.g. Receipt_ORD-2026.pdf"
                className="media-field-input"
              />
            </div>
          )}

          {/* Caption */}
          <div className="media-field-group">
            <label className="media-field-label">Caption / Description for Client</label>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Explain the inspection status, ingredients, or progress shown in this file..."
              className="media-field-textarea"
            />
          </div>

          {/* Client Visibility Toggle */}
          <div className="media-visibility-toggle-card">
            <div className="media-visibility-info">
              <h4>Publish to Client Tracking Portal</h4>
              <p>
                When enabled, clients tracking order <strong>{order.id}</strong> can view this file in real-time. Turn off for internal staff eyes only.
              </p>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={isPublicToClient}
                onChange={(e) => setIsPublicToClient(e.target.checked)}
                style={{ width: '20px', height: '20px', accentColor: 'var(--color-forest)' }}
              />
            </label>
          </div>

          {/* Optional Milestone Status Update */}
          <div className="media-field-group">
            <label className="media-field-label">Update Milestone Status (Optional)</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '8px' }}>
              <select
                value={milestoneStatus}
                onChange={(e) => setMilestoneStatus(e.target.value)}
                className="media-field-select"
              >
                <option value="">Keep current ({order.status})</option>
                <option value="In Preparation">In Preparation</option>
                <option value="Quality Check">Quality Check</option>
                <option value="Ready for Pickup">Ready for Pickup</option>
                <option value="Order Served">Order Served</option>
              </select>
              <input
                type="text"
                value={milestoneNote}
                onChange={(e) => setMilestoneNote(e.target.value)}
                placeholder="e.g. 2nd phase roasted; plated."
                className="media-field-input"
              />
            </div>
          </div>

          <div className="media-publish-footer">
            <button
              type="button"
              className="media-cancel-btn"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="media-submit-btn"
            >
              Attach &amp; Publish Files &rarr;
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
