import { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getShopProfile } from '../utils/shopData';
import { getLocationByZip } from '../utils/location';
import BipolarRating from '../components/BipolarRating';
import BetaSampleBanner from '../components/BetaSampleBanner';
import './ShopPage.css';

export default function ShopPage() {
  const { shopEmail } = useParams();
  const navigate = useNavigate();
  const { accounts = [] } = useAuth();

  const [activeTab, setActiveTab] = useState('All'); // 'All' | 'Food' | 'Product' | 'Services'
  const [selectedItem, setSelectedItem] = useState(null);
  const [orderNotice, setOrderNotice] = useState(null);

  const shop = useMemo(() => {
    return getShopProfile(shopEmail, accounts);
  }, [shopEmail, accounts]);

  const locationName = getLocationByZip(shop.zipCode);

  const counts = useMemo(() => {
    const list = shop.offerings || [];
    return {
      all: list.length,
      food: list.filter((i) => i.category === 'Food').length,
      product: list.filter((i) => i.category === 'Product').length,
      services: list.filter((i) => i.category === 'Services').length,
    };
  }, [shop]);

  const filteredOfferings = useMemo(() => {
    const list = shop.offerings || [];
    if (activeTab === 'All') return list;
    return list.filter((item) => item.category.toLowerCase() === activeTab.toLowerCase());
  }, [shop, activeTab]);

  const handleAction = (item) => {
    setSelectedItem(item);
    setOrderNotice(`Selected "${item.title}". You can view details or inquire directly with ${shop.ownerName}!`);
    setTimeout(() => {
      setOrderNotice(null);
    }, 4000);
  };

  return (
    <div className="shop-owner-profile-page">
      {/* Top Header with Back Navigation */}
      <header className="shop-profile-top-bar">
        <button
          type="button"
          className="shop-back-btn"
          onClick={() => navigate(-1)}
          aria-label="Back to marketplace"
        >
          ← Back
        </button>
        <span className="shop-header-title">Shop Owner Profile</span>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button
            type="button"
            className="shop-share-btn"
            onClick={() => {
              if (navigator.clipboard) {
                navigator.clipboard.writeText(window.location.href);
                alert('Shop link copied to clipboard!');
              }
            }}
            title="Share Shop Link"
            aria-label="Share shop"
          >
            Share
          </button>
        </div>
      </header>

      {/* Main Book-Inspired Container */}
      <main className="shop-profile-main">
        <div className="shop-profile-card">
          {/* Cover Photo */}
          <div
            className="shop-profile-cover"
            style={{ backgroundImage: `url(${shop.coverPhoto})` }}
          >
            <div className="shop-cover-overlay" />
          </div>

          {/* Profile Header Content */}
          <div className="shop-profile-header-body">
            {/* Avatar */}
            <div className="shop-profile-avatar-wrap">
              {shop.profilePhoto ? (
                <img
                  src={shop.profilePhoto}
                  alt={shop.name}
                  className="shop-profile-avatar-img"
                />
              ) : (
                <span className="shop-profile-avatar-initial">{shop.avatar}</span>
              )}
            </div>

            {/* Shop Titles & Verification */}
            <div className="shop-profile-meta">
              <div className="shop-name-row">
                <h1 className="shop-profile-name">{shop.name}</h1>
                {shop.isVerified && (
                  <span className="shop-verified-badge" title="Verified Community Merchant">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: 3 }}>
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>Verified</span>
                  </span>
                )}
              </div>

              <p className="shop-owner-byline">
                Owned by <strong>{shop.ownerName}</strong> • Community Merchant
              </p>

              {/* Rating with asterisks */}
              <div className="shop-profile-rating-row">
                <BipolarRating
                  value={shop.rating || 5}
                  max={5}
                  size="sm"
                  interactive={false}
                  showScore={true}
                  showLabel={true}
                />
                <span className="shop-review-count">
                  ({shop.reviewCount || 40}+ Community Reviews)
                </span>
              </div>

              {/* Zipcode Location */}
              <div className="shop-profile-location">
                <img src="/Icons/location.svg" alt="" aria-hidden="true" className="shop-location-pin" style={{ width: 20, height: 20, verticalAlign: 'middle', marginRight: 4 }} />
                <span className="shop-location-text">
                  Zipcode {shop.zipCode} • {locationName}
                </span>
              </div>

              {/* Bio / Description */}
              <p className="shop-profile-bio">{shop.bio}</p>

              {/* Merchant Badges */}
              {Array.isArray(shop.badges) && shop.badges.length > 0 && (
                <div className="shop-badges-row">
                  {shop.badges.map((badge, idx) => (
                    <span key={idx} className="shop-pill-badge">
                      {badge}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Quick Metrics Strip */}
          <div className="shop-stats-strip">
            <div className="shop-stat-block">
              <span className="shop-stat-num">{counts.food}</span>
              <span className="shop-stat-label">Food Specialties</span>
            </div>
            <div className="shop-stat-divider" aria-hidden="true" />
            <div className="shop-stat-block">
              <span className="shop-stat-num">{counts.product}</span>
              <span className="shop-stat-label">Handcrafted Products</span>
            </div>
            <div className="shop-stat-divider" aria-hidden="true" />
            <div className="shop-stat-block">
              <span className="shop-stat-num">{counts.services}</span>
              <span className="shop-stat-label">Local Services</span>
            </div>
          </div>

          {/* Client & Shop Interaction Action Hub */}
          <div className="shop-interaction-action-bar">
          </div>
        </div>

        {/* Notice alert toast when item clicked */}
        {orderNotice && (
          <div className="shop-order-toast" role="status">
            <span>{orderNotice}</span>
            <button
              type="button"
              className="toast-close-btn"
              onClick={() => setOrderNotice(null)}
            >
              <span className="ui-icon ui-icon-close" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Section Heading & Category Filter Tabs */}
        <section className="shop-catalog-section">
          <div className="shop-catalog-header">
            <div className="shop-catalog-title-group">
              <span className="heading-indicator" aria-hidden="true" />
              <h2 className="shop-catalog-title">Shop Offerings & Specialties</h2>
            </div>
            <p className="shop-catalog-subtitle">
              Explore food, handcrafted products, and local services available directly from this shop.
            </p>
          </div>

          {/* Tabs for All, Food, Product, Services */}
          <div className="shop-tabs-row" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'All'}
              className={`shop-tab-btn ${activeTab === 'All' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('All')}
            >
              All Items ({counts.all})
            </button>

            {counts.food > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'Food'}
                className={`shop-tab-btn tab-food ${activeTab === 'Food' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('Food')}
              >
                Food ({counts.food})
              </button>
            )}

            {counts.product > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'Product'}
                className={`shop-tab-btn tab-product ${activeTab === 'Product' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('Product')}
              >
                Products ({counts.product})
              </button>
            )}

            {counts.services > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'Services'}
                className={`shop-tab-btn tab-services ${activeTab === 'Services' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('Services')}
              >
                Services ({counts.services})
              </button>
            )}
          </div>

          {/* Offerings Grid */}
          <BetaSampleBanner />
          <div className="shop-offerings-grid">
            {filteredOfferings.map((item) => {
              const themeClass =
                item.category === 'Food'
                  ? 'theme-food'
                  : item.category === 'Product'
                  ? 'theme-product'
                  : 'theme-services';

              return (
                <article
                  key={item.id}
                  className={`shop-offering-card ${themeClass}`}
                  onClick={() => handleAction(item)}
                >
                  <div className="offering-image-wrap">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="offering-img"
                      loading="lazy"
                    />
                    <span
                      title="AI-generated sample for testing only — not a real product, person, or company"
                      style={{
                        position: 'absolute',
                        top: 10,
                        left: 10,
                        background: 'rgba(31, 39, 27, 0.88)',
                        color: '#FFF7E8',
                        fontSize: '0.66rem',
                        fontWeight: 700,
                        letterSpacing: '0.03em',
                        padding: '3px 8px',
                        borderRadius: 6,
                        border: '1px solid rgba(255, 255, 255, 0.2)',
                        zIndex: 2,
                      }}
                    >
                      AI · Test Only
                    </span>
                    <span className="offering-category-badge">
                      {item.category}
                    </span>
                    {item.badge && (
                      <span className="offering-promo-badge">{item.badge}</span>
                    )}
                  </div>

                  <div className="offering-body">
                    <div className="offering-header">
                      {item.subtitle && (
                        <span className="offering-subtitle">{item.subtitle}</span>
                      )}
                      <h3 className="offering-title">{item.title}</h3>
                    </div>

                    {item.detail && (
                      <p className="offering-detail-text">{item.detail}</p>
                    )}

                    {item.description && (
                      <p className="offering-desc">{item.description}</p>
                    )}

                    <p style={{ fontSize: '0.68rem', color: '#57654F', opacity: 0.85, margin: '4px 0 6px', lineHeight: 1.3 }}>
                      <strong>Beta Test</strong> · AI-generated sample listings only — not real products, people, or companies.
                    </p>

                    <div className="offering-footer">
                      <span className="offering-price">{item.price}</span>
                      <button
                        type="button"
                        className="offering-action-pill"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAction(item);
                        }}
                      >
                        Discover →
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {filteredOfferings.length === 0 && (
            <div className="shop-empty-state">
              <p>No items found under this category for this shop.</p>
              <button
                type="button"
                className="clear-search-btn"
                onClick={() => setActiveTab('All')}
              >
                Show All Items
              </button>
            </div>
          )}
        </section>

        {/* Modal Detail / Inquire Overlay */}
        {selectedItem && (
          <div
            className="shop-modal-backdrop"
            onClick={() => setSelectedItem(null)}
          >
            <div
              className="shop-item-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-image-wrap">
                <img
                  src={selectedItem.image}
                  alt={selectedItem.title}
                  className="modal-cover-img"
                />
                <button
                  type="button"
                  className="modal-close-icon"
                  onClick={() => setSelectedItem(null)}
                  aria-label="Close details"
                >
                  <span className="ui-icon ui-icon-close" aria-hidden="true" />
                </button>
              </div>

              <div className="modal-body-content">
                <span className="modal-category-tag">{selectedItem.category} • {selectedItem.subcategory}</span>
                <h3 className="modal-item-title">{selectedItem.title}</h3>
                {selectedItem.subtitle && (
                  <p className="modal-item-subtitle">{selectedItem.subtitle}</p>
                )}

                <div className="modal-price-row">
                  <span className="modal-price-text">{selectedItem.price}</span>
                  <span className="modal-zip-text"><img src="/Icons/location.svg" alt="" aria-hidden="true" style={{ width: 20, height: 20, verticalAlign: 'middle', marginRight: 4 }} /> Zipcode {shop.zipCode} • {locationName}</span>
                </div>

                <p className="modal-detail-highlight">{selectedItem.detail}</p>
                <p className="modal-description-full">{selectedItem.description}</p>

                <div className="modal-action-row">
                  <button
                    type="button"
                    className="modal-confirm-btn"
                    onClick={() => {
                      alert(`Inquiry sent to ${shop.ownerName} for ${selectedItem.title}!`);
                      setSelectedItem(null);
                    }}
                  >
                    Inquire / Order Now
                  </button>
                  <button
                    type="button"
                    className="modal-dismiss-btn"
                    onClick={() => setSelectedItem(null)}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
