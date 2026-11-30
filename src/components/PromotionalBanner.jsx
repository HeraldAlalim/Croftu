import { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { getRandomPseudonym } from '../utils/pseudonyms';
import CommunityCTA from './CommunityCTA';
import './PromotionalBanner.css';

const CTA_CONTENT = {
  food: {
    heading: "Share a food spot you've discovered",
    description:
      "Help promote local eateries and hidden food gems. Share the undiscovered flavors you love and let the community know what you've tasted today.",
  },
  product: {
    heading: 'Share a product you have seen',
    description:
      "Help promote local goods and hidden gems. Share the undiscovered products you love and let the community know what you've found today.",
  },
  services: {
    heading: "Share a service you've experienced",
    description:
      "Help surface local services and hidden providers. Share the undiscovered services you trust and let the community know what you've found today.",
  },
};

const THEME_CATEGORIES = {
  food: ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Beverage'],
  product: ['Soap', 'Pantry', 'Apparel', 'Bags', 'Accessories'],
  services: ['Room Rentals', 'Workshop', 'Experience', 'Coaching', 'Cleaning'],
};

const DEFAULT_FALLBACK_IMAGES = {
  food: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80',
  product: 'https://images.unsplash.com/photo-1607006310405-97dac8ccaac2?w=600&auto=format&fit=crop&q=80',
  services: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=600&auto=format&fit=crop&q=80',
};

export default function PromotionalBanner({
  theme = 'product', // 'food' | 'product' | 'services'
  onListingCreated,
}) {
  const { user } = useAuth();
  const fileInputRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Form Fields
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState(() => THEME_CATEGORIES[theme]?.[0] || 'Breakfast');
  const [comment, setComment] = useState('');
  const [price, setPrice] = useState('800');
  const [shopName, setShopName] = useState(user?.shop?.name || user?.name || '');
  const [isVerifiedShop, setIsVerifiedShop] = useState(user?.role === 'Owner');
  const [shareProfile, setShareProfile] = useState(Boolean(user));
  const [guestName, setGuestName] = useState('');

  const handleGenerateGuestName = () => {
    setGuestName(getRandomPseudonym());
  };

  // Image Upload State
  const [imagePreview, setImagePreview] = useState(null);

  const categories = THEME_CATEGORIES[theme] || THEME_CATEGORIES.product;
  const cta = CTA_CONTENT[theme] || CTA_CONTENT.product;

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImagePreview(event.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleShareSubmit = (e) => {
    e.preventDefault();
    if (!category || !comment.trim()) return;

    const authorDisplayName = shareProfile && user
      ? (user.username || user.name)
      : (guestName.trim() || 'Community Contributor');

    const authorAvatar = authorDisplayName.charAt(0).toUpperCase() || 'C';

    const newListing = {
      id: `${theme}-community-${Date.now()}`,
      category: category,
      subcategory: category,
      title: itemName.trim(),
      subtitle: isVerifiedShop ? 'Verified Shop Discovery' : 'Community Discovery',
      servingTime: '15-20mins',
      portionSize: '1-2',
      price: price ? `₱${price.replace('₱', '')}` : '₱800',
      image: imagePreview || DEFAULT_FALLBACK_IMAGES[theme],
      zipCode: user?.shop?.zipCode || '1001',
      shopId: isVerifiedShop ? (user?.email || 'verified-merchant') : 'community',
      shopName: isVerifiedShop ? (shopName || user?.shop?.name || user?.name || 'Local Verified Merchant') : shopName || null,
      isVerifiedShop: Boolean(isVerifiedShop || user?.role === 'Owner'),
      author: {
        name: authorDisplayName,
        avatar: authorAvatar,
        isGuest: !user || !shareProfile,
      },
      likes: 1,
      likedBy: [authorDisplayName],
      comments: [
        {
          id: `comment-init-${Date.now()}`,
          author: authorDisplayName,
          avatar: authorAvatar,
          text: comment.trim(),
          timestamp: 'Just now',
        },
      ],
      createdAt: new Date().toISOString(),
    };

    // Save to localStorage
    try {
      const storageKey = `minimal_site_community_listings_${theme}`;
      const saved = localStorage.getItem(storageKey);
      const list = saved ? JSON.parse(saved) : [];
      const updated = [newListing, ...list];
      localStorage.setItem(storageKey, JSON.stringify(updated));

      // Dispatch global window event
      window.dispatchEvent(
        new CustomEvent('community-discovery-added', {
          detail: { theme, item: newListing },
        })
      );

      if (onListingCreated) {
        onListingCreated(newListing);
      }
    } catch (err) {
      console.error('Failed to save community listing:', err);
    }

    setSubmitted(true);
  };

  const handleClose = () => {
    setIsOpen(false);
    setSubmitted(false);
    setItemName('');
    setComment('');
    setImagePreview(null);
    setGuestName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <>
      {/* ── Modern Single-Card Community CTA ── */}
      <CommunityCTA
        badge="COMMUNITY DISCOVERY"
        heading={cta.heading}
        description={cta.description}
        buttonText="Share Now"
        onShare={() => {
          setCategory(categories[0]);
          setIsVerifiedShop(user?.role === 'Owner');
          setShareProfile(Boolean(user));
          setIsOpen(true);
        }}
      />

      {/* Discovery Share Modal */}
      {isOpen && (
        <div className="promo-modal-backdrop" onClick={handleClose} role="dialog" aria-modal="true">
          <div className="promo-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="promo-modal-close"
              onClick={handleClose}
              aria-label="Close modal"
            >
              <span className="ui-icon ui-icon-close" aria-hidden="true" />
            </button>

            {!submitted ? (
              <form onSubmit={handleShareSubmit} className="promo-modal-form">
                <span className="promo-modal-badge">COMMUNITY DISCOVERY</span>
                <h3 className="promo-modal-title">{cta.heading}</h3>
                <p className="promo-modal-subtitle">
                  {cta.description}
                </p>

                {/* 1. Item Name */}
                <label className="promo-modal-label">
                  What did you find? <span className="field-required">*</span>
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder={
                      theme === 'food'
                        ? 'e.g. Grandma\'s Crispy Pork Belly or Morning Cafe'
                        : theme === 'product'
                        ? 'e.g. Handmade Herbal Soap or Canvas Tote'
                        : 'e.g. Pottery Wheel Workshop or Room Rental'
                    }
                    className="promo-modal-input"
                  />
                </label>

                {/* 2. Mandatory Category Selection (Breakfast, Lunch, Dinner, etc. - No all caps) */}
                <div className="promo-modal-label">
                  <span>Select Category <span className="field-required">*</span></span>
                  <div className="promo-category-pills-row">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        className={`promo-cat-pill ${category === cat ? 'active' : ''}`}
                        onClick={() => setCategory(cat)}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Image Upload */}
                <div className="promo-modal-label">
                  <span>Upload Discovery Photo</span>
                  <div className="promo-upload-box">
                    {imagePreview ? (
                      <div className="promo-preview-wrap">
                        <img src={imagePreview} alt="Preview" className="promo-image-preview" />
                        <button
                          type="button"
                          className="promo-btn-remove-img"
                          onClick={handleRemoveImage}
                        >
                          <span className="ui-icon ui-icon-close" aria-hidden="true" /> Remove Image
                        </button>
                      </div>
                    ) : (
                      <div
                        className="promo-upload-dropzone"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <span className="upload-icon ui-icon ui-icon-paperclip" aria-hidden="true" />
                        <span className="upload-hint">Click to choose image or drag & drop</span>
                        <span className="upload-sub">Supports JPG, PNG, WEBP</span>
                      </div>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={handleImageChange}
                    />
                  </div>
                </div>

                {/* 4. Mandatory Comment & Review */}
                <label className="promo-modal-label">
                  Comment & Review <span className="field-required">*</span>
                  <textarea
                    rows={3}
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Tell the community what you loved about this spot, the taste, or your honest feedback..."
                    className="promo-modal-input"
                    style={{ resize: 'vertical', fontFamily: 'inherit' }}
                  />
                </label>

                {/* 5. Price Estimate */}
                <label className="promo-modal-label">
                  Estimated Price (₱)
                  <input
                    type="text"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="800"
                    className="promo-modal-input"
                  />
                </label>

                {/* 6. Profile Share Option vs. Guest Sharing */}
                <div className="promo-identity-section">
                  {user ? (
                    <label className="promo-checkbox-label">
                      <input
                        type="checkbox"
                        checked={shareProfile}
                        onChange={(e) => setShareProfile(e.target.checked)}
                      />
                      <span>Share with my profile (<strong>@{user.username || user.name}</strong>)</span>
                    </label>
                  ) : (
                    <div className="promo-guest-card">
                      <div className="guest-badge-pill"><span className="ui-icon ui-icon-people" aria-hidden="true" /> Guest Sharing Active</div>
                      <p className="guest-note">
                        No account required! You can share freely without signing in.
                      </p>
                      <div className="guest-input-action-row">
                        <input
                          type="text"
                          placeholder="Your Contributor Name (Optional)"
                          value={guestName}
                          onChange={(e) => setGuestName(e.target.value)}
                          className="promo-modal-input guest-input"
                          maxLength={30}
                        />
                        <button
                          type="button"
                          onClick={handleGenerateGuestName}
                          className="guest-randomize-btn"
                          title="Generate a random pseudonym just like Connect"
                        >
                          🎲 Random
                        </button>
                      </div>
                      <span className="guest-input-hint">
                        Leave blank, type a name, or tap <strong>Random</strong> to pick an alias.
                      </span>
                    </div>
                  )}
                </div>

                {/* 7. Verified Shop Option & Banner Setting */}
                <div className="promo-verified-shop-section">
                  <label className="promo-checkbox-label">
                    <input
                      type="checkbox"
                      checked={isVerifiedShop}
                      onChange={(e) => setIsVerifiedShop(e.target.checked)}
                    />
                    <span>
                      Attach <strong><span className="ui-icon ui-icon-check" aria-hidden="true" /> Verified Shop</strong> banner to this listing
                    </span>
                  </label>

                  {isVerifiedShop && (
                    <input
                      type="text"
                      placeholder="Shop or Restaurant Name"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      className="promo-modal-input shop-name-input"
                      style={{ marginTop: '8px' }}
                    />
                  )}
                </div>

                <button type="submit" className="promo-modal-submit-btn">
                  Publish Discovery →
                </button>
              </form>
            ) : (
              <div className="promo-modal-success">
                <div className="success-icon"><span className="ui-icon ui-icon-check" aria-hidden="true" /></div>
                <h3>Shared with the Community!</h3>
                <p>
                  Thank you for contributing! Your discovery is now live with comments enabled and visible to all members.
                </p>
                <button type="button" onClick={handleClose} className="promo-modal-submit-btn">
                  View Discovery on Page
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
