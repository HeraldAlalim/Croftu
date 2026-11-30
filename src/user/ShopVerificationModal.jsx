import { useState } from 'react';
import './ShopVerificationModal.css';

export default function ShopVerificationModal({ isOpen, onClose, user, onSaveVerification }) {
  const [shopName, setShopName] = useState(user?.shop?.name || user?.name || '');
  const [businessCategory, setBusinessCategory] = useState(user?.verification?.category || 'Food');
  const [zipCode, setZipCode] = useState(user?.zipCode || '1001');
  const [phone, setPhone] = useState(user?.phone || user?.mobile_number || '');
  const [socialLink, setSocialLink] = useState(user?.verification?.social_media_link || '');
  const [originStory, setOriginStory] = useState(user?.verification?.business_intro || '');
  const [images, setImages] = useState(user?.verification?.verification_images || []);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    Promise.all(
      files.map(
        (file) =>
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(file);
          })
      )
    ).then((newImages) => {
      setImages((prev) => [...prev, ...newImages]);
    });
  };

  const handleRemoveImage = (index) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!shopName.trim()) {
      setError('Please provide your shop or business name.');
      return;
    }
    if (!originStory.trim()) {
      setError('Please provide an explanation of how you started your business.');
      return;
    }
    if (!zipCode.trim()) {
      setError('Please provide your location ZIP code for community proximity.');
      return;
    }
    if (images.length === 0) {
      setError('Please attach at least one document or storefront image.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    const verificationPayload = {
      status: 'Submitted',
      submittedAt: new Date().toISOString(),
      shopName: shopName.trim(),
      category: businessCategory,
      zipCode: zipCode.trim(),
      phone: phone.trim(),
      social_media_link: socialLink.trim(),
      business_intro: originStory.trim(),
      verification_images: images,
    };

    onSaveVerification(verificationPayload);
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="verif-modal-backdrop" role="dialog" aria-modal="true">
      <div className="verif-modal-card">
        {/* Header */}
        <div className="verif-modal-header">
          <div>
            <span className="verif-badge-pill">Shop Owner Credentialing</span>
            <h2>Submit Shop Verification</h2>
            <p>
              Submit documentation, business permits, and your founder origin story to earn your Verified Merchant badge.
            </p>
          </div>
          <button type="button" className="verif-close-btn" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="verif-form">
          {error && <div className="verif-alert-error">{error}</div>}

          <div className="verif-grid">
            <label className="verif-field">
              <span>Shop / Trade Name *</span>
              <input
                type="text"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="e.g. Heritage Kitchen &amp; Cafe"
              />
            </label>

            <label className="verif-field">
              <span>Primary Business Category *</span>
              <select value={businessCategory} onChange={(e) => setBusinessCategory(e.target.value)}>
                <option value="Food">Food &amp; Dining</option>
                <option value="Product">Goods &amp; Products</option>
                <option value="Services">Services &amp; Experiences</option>
              </select>
            </label>

            <label className="verif-field">
              <span>Shop Location ZIP Code *</span>
              <input
                type="text"
                required
                maxLength={10}
                value={zipCode}
                onChange={(e) => setZipCode(e.target.value.replace(/\D/g, ''))}
                placeholder="e.g. 1001"
              />
              <small className="verif-hint">Used for proximity matching with nearby patrons.</small>
            </label>

            <label className="verif-field">
              <span>Business Contact / Phone Number</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+63 912 345 6789"
              />
            </label>

            <label className="verif-field verif-field-wide">
              <span>Social Media / Website Link</span>
              <input
                type="url"
                value={socialLink}
                onChange={(e) => setSocialLink(e.target.value)}
                placeholder="https://instagram.com/yourshop or Facebook page"
              />
            </label>

            <label className="verif-field verif-field-wide">
              <span>How You Started Your Business (Founder Origin Story) *</span>
              <textarea
                required
                rows={4}
                value={originStory}
                onChange={(e) => setOriginStory(e.target.value)}
                placeholder="Share your journey: when you began, the inspiration behind your recipes or crafts, family heritage, and your commitment to the community..."
              />
            </label>

            {/* Document & Image Uploads */}
            <div className="verif-field verif-field-wide">
              <span>Images &amp; Documentation (Permits, Storefront, Menu, DTI/SEC) *</span>
              <div className="verif-upload-box">
                <input
                  type="file"
                  id="verif-file-input"
                  multiple
                  accept="image/*,.pdf"
                  onChange={handleImageUpload}
                  style={{ display: 'none' }}
                />
                <label htmlFor="verif-file-input" className="verif-upload-trigger">
                  <span className="verif-upload-icon">📁</span>
                  <strong>Click to upload proof photos or business documents</strong>
                  <small>DTI, Mayor's Permit, BIR Form, storefront photos, or product menus.</small>
                </label>

                {images.length > 0 && (
                  <div className="verif-thumbnails-grid">
                    {images.map((src, idx) => (
                      <div key={idx} className="verif-thumb-wrap">
                        <img src={src} alt={`Documentation ${idx + 1}`} />
                        <button
                          type="button"
                          className="verif-thumb-delete"
                          onClick={() => handleRemoveImage(idx)}
                          title="Remove image"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="verif-footer">
            <button type="button" className="verif-btn-cancel" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="verif-btn-submit" disabled={isSubmitting}>
              {isSubmitting ? 'Submitting Application...' : 'Submit Verification for Moderator Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
