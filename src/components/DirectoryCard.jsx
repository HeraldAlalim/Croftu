import { formatCurrency, mediaUrl } from '../utils/formatting';

export default function DirectoryCard({ item }) {
  if (!item) return null;

  const displayTitle = item.title || item.name || 'Listing Item';
  const displaySubtitle = Array.isArray(item.highlights) && item.highlights.length > 0
    ? item.highlights[0]
    : item.description || item.ingredients || item.bookingRules || 'Verified Shop Offering';

  const displayPrice = typeof item.price === 'number'
    ? formatCurrency(item.price)
    : item.price || '₱0.00';

  const displayBadge = item.badge || item.subcategory || item.category || 'Featured';
  const displayImage = item.image || (Array.isArray(item.images) && item.images[0]) || '';
  const displayCta = item.cta || 'Order Now';

  return (
    <div className="directory-card">
      <div className="card-image-area">
        {displayImage ? (
          <img src={mediaUrl(displayImage)} alt={displayTitle} className="card-image" />
        ) : (
          <div className="card-image-placeholder">
            <span>{displayTitle.charAt(0).toUpperCase()}</span>
          </div>
        )}
        <div className="card-badge">{displayBadge}</div>
        <div className="card-verified-tag" title="Verified Shop Owner"><span className="ui-icon ui-icon-check" aria-hidden="true" /> Verified</div>
      </div>

      <div className="card-content">
        <div className="card-info">
          <h3 className="card-title">{displayTitle}</h3>
          <p className="card-subtitle">{displaySubtitle}</p>

          <div className="card-price-row">
            <span className="card-price-current">{displayPrice}</span>
            {item.ownerName && (
              <span className="card-owner-name">{item.ownerName}</span>
            )}
          </div>
        </div>

        <div className="card-action">
          <button className="card-cta-button" type="button">
            <span className="ui-icon ui-icon-store" aria-hidden="true" /> {displayCta}
          </button>
        </div>
      </div>
    </div>
  );
}
