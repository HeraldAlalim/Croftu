import React from 'react';
import { useNavigate } from 'react-router-dom';
import './SharedItemCard.css';

/**
 * item: {
 *   id: string | number,
 *   category: 'Food' | 'Product' | 'Services',
 *   title: string,
 *   price: string,
 *   description: string,
 *   highlights?: string[],
 *   targetRoute: string
 * }
 */
export default function SharedItemCard({ item, isSelf, onPreviewItem }) {
  const navigate = useNavigate();

  if (!item) return null;

  const categoryThemeClass = `theme-${item.category?.toLowerCase() || 'food'}`;

  const handleCardClick = (e) => {
    e.stopPropagation();
    if (onPreviewItem) {
      onPreviewItem(item);
    } else if (item.targetRoute && typeof item.targetRoute === 'string') {
      const route = item.targetRoute.trim();
      // Only allow relative internal paths starting with / or #/
      if (route.startsWith('/') && !route.startsWith('//') && !route.toLowerCase().includes('javascript:')) {
        navigate(route);
      } else if (route.startsWith('#/') && !route.toLowerCase().includes('javascript:')) {
        navigate(route.substring(1));
      }
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleCardClick(e);
    }
  };

  const renderPrice = (priceStr) => {
    if (!priceStr) return '';
    const cleanPrice = String(priceStr).replace(/₱/g, '').trim();
    return (
      <>
        <img src="/Icons/peso.svg" alt="₱" style={{ width: 16, height: 18, verticalAlign: 'middle', marginRight: 3 }} />
        {cleanPrice}
      </>
    );
  };

  return (
    <div
      className={`shared-item-card ${categoryThemeClass} ${isSelf ? 'align-self' : ''}`}
      onClick={handleCardClick}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`View shared ${item.category}: ${item.title}`}
    >
      <div className="shared-card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span className="shared-card-badge">{item.category}</span>
          {item.shopName && (
            <span className="shared-card-shop-name">
              <img src="/Icons/store.svg" alt="" style={{ width: 18, height: 18, verticalAlign: 'middle', marginRight: 4 }} />
              {item.shopName}
            </span>
          )}
        </div>
        <span className="shared-card-price">{renderPrice(item.price)}</span>
      </div>

      <div className="shared-card-body">
        <div className="shared-card-content">
          <h4 className="shared-card-title">{item.title}</h4>
          <p className="shared-card-desc">{item.description}</p>
        </div>
      </div>

      {/* Trust Badges: Verified & Shared by Community */}
      <div className="shared-card-trust-badges">
        <span className="badge-trust verified-badge">
          <img src="/Icons/report.svg" alt="" style={{ width: 18, height: 18, verticalAlign: 'middle', marginRight: 4 }} />
          Verified Shop
        </span>
        <span className="badge-trust shared-badge">
          <img src="/Icons/people.svg" alt="" style={{ width: 18, height: 18, verticalAlign: 'middle', marginRight: 4 }} />
          {item.sharedCount || '1.2k Shared by Community'}
        </span>
      </div>

      {item.highlights && item.highlights.length > 0 && (
        <div className="shared-card-highlights">
          {item.highlights.map((tag, idx) => (
            <span key={idx} className="highlight-pill">
              <img src="/Icons/Check.svg" alt="" style={{ width: 16, height: 16, verticalAlign: 'middle', marginRight: 3 }} />
              {tag}
            </span>
          ))}
        </div>
      )}

      <div className="shared-card-action">
        <span>Preview Details (Stay in Chat)</span>
        <span className="arrow-icon" aria-hidden="true">
          <img src="/Icons/NortheastArrrow.svg" alt="" style={{ width: 18, height: 18, verticalAlign: 'middle', marginLeft: 4 }} />
        </span>
      </div>
    </div>
  );
}
