import { useState } from 'react';
import BipolarRating from '../components/BipolarRating';
import { getLocationByZip } from '../utils/location';
import { saveUploadedImage, validateImageFile } from '../utils/imageDb';
import './PostModal.css';

export default function PostModal({ isOpen, onClose, onAddPost, currentUser }) {
  const [image, setImage] = useState('');
  const [caption, setCaption] = useState('');
  const [shopName, setShopName] = useState('');
  const [rating, setRating] = useState(5);
  const [isRatingPublic, setIsRatingPublic] = useState(true);
  const [zipCode, setZipCode] = useState('1001');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        validateImageFile(file);
      } catch (validationError) {
        alert(validationError.message);
        e.target.value = '';
        return;
      }
      try {
        const result = await saveUploadedImage(file, 'post');
        setImage(result.url);
      } catch {
        const reader = new FileReader();
        reader.onload = () => setImage(reader.result);
        reader.readAsDataURL(file);
      }
    }
  };

  const useSampleImage = () => {
    // High quality Philippine adobo image fallback matching mock
    setImage('https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!image) {
      alert('Please upload or select an image for your post.');
      return;
    }
    if (isSubmitting) return;
    setIsSubmitting(true);

    const trimmedShop = shopName.trim();
    const matchedShopId = trimmedShop
      ? trimmedShop.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
      : undefined;

    const newPost = {
      id: crypto.randomUUID ? crypto.randomUUID() : `post-${Date.now()}`,
      username: currentUser?.username || currentUser?.name || 'User101',
      avatar: currentUser?.avatar || 'U',
      image,
      caption: caption.trim() || 'Best adobo in town',
      rating: Number(rating) || 5,
      isRatingPublic: Boolean(isRatingPublic),
      zipCode: zipCode.trim() || '1001',
      shopName: trimmedShop || undefined,
      shopId: matchedShopId || undefined,
      likes: 0,
      likedBy: [],
      comments: [],
      createdAt: new Date().toISOString(),
    };

    onAddPost(newPost);
    setImage('');
    setCaption('');
    setShopName('');
    setRating(5);
    setIsRatingPublic(true);
    setZipCode('1001');
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="post-modal-backdrop" onClick={onClose}>
      <div className="post-modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="post-modal-header">
          <h3>Create New Post</h3>
          <button type="button" className="post-modal-close-btn" onClick={onClose}>
            <span className="ui-icon ui-icon-close" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="post-modal-form">
          <div className="post-field-group">
            <label className="post-field-label">Post Image</label>
            <div className="post-image-uploader">
              {image ? (
                <div className="post-preview-container">
                  <img src={image} alt="Preview" className="post-image-preview" />
                  <button
                    type="button"
                    className="post-change-img-btn"
                    onClick={() => setImage('')}
                  >
                    Change Image
                  </button>
                </div>
              ) : (
                <div className="post-drop-zone">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    id="post-file-input"
                    className="post-file-input"
                  />
                  <label htmlFor="post-file-input" className="post-upload-button" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <img src="/Icons/paperClip.svg" alt="" style={{ width: 18, height: 18 }} />
                    Choose Photo from Device
                  </label>
                </div>
              )}
            </div>
          </div>

          <div className="post-field-group">
            <label className="post-field-label">Quoted Caption</label>
            <input
              type="text"
              className="post-caption-input"
              placeholder='e.g. Best adobo in town'
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              required
            />
          </div>

          <div className="post-field-group">
            <label className="post-field-label">
              Experience Evaluation
            </label>
            <div className="bipolar-post-rating-wrap">
              <BipolarRating
                value={rating}
                max={5}
                size="lg"
                interactive={true}
                onChange={(newRating) => setRating(newRating)}
                showScore={true}
                showLabel={true}
              />
            </div>

            <div className="post-rating-privacy-row">
              <label className="post-rating-privacy-label">
                <input
                  type="checkbox"
                  checked={isRatingPublic}
                  onChange={(e) => setIsRatingPublic(e.target.checked)}
                />
                <img
                  src={isRatingPublic ? '/Icons/unhide.svg' : '/Icons/hide.svg'}
                  alt=""
                  className="post-rating-privacy-icon"
                />
                <span>Share my rating publicly on post (Default)</span>
              </label>
            </div>
          </div>

          <div className="post-field-group">
            <label className="post-field-label">Shop, Restaurant, or Store (Optional)</label>
            <input
              type="text"
              className="post-caption-input"
              placeholder="e.g. Grandma's Heritage Kitchen, Artisan Bakery, Sound Studio"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
            />
          </div>

          <div className="post-field-group">
            <label className="post-field-label">Location Zip Code</label>
            <div className="post-zipcode-input-wrap">
              <input
                type="text"
                className="post-zipcode-input"
                placeholder="e.g. 1001"
                value={zipCode}
                onChange={(e) => setZipCode(e.target.value)}
                maxLength={10}
              />
              <span className="post-zipcode-location-preview">
                <img src="/Icons/location.svg" alt="" aria-hidden="true" style={{ width: 20, height: 20, verticalAlign: 'middle', marginRight: 4 }} />
                {zipCode ? `${zipCode} • ${getLocationByZip(zipCode)}` : 'Location preview'}
              </span>
            </div>
          </div>

          <div className="post-modal-actions">
            <button type="button" className="post-cancel-btn" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="post-submit-btn" disabled={!image || isSubmitting} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}>
              {isSubmitting ? 'Publishing...' : (
                <>
                  Publish Post
                  <img src="/Icons/rightwardArrow.svg" alt="" style={{ width: 14, height: 14, filter: 'brightness(0) invert(1)' }} />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
