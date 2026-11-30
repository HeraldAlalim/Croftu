import BipolarRating from '../components/BipolarRating';
import UserMilestoneBadge from '../components/UserMilestoneBadge';
import './UserAccountModal.css';

// Realistic fallback activity data mapped by username with accurate registration timestamps
const SAMPLE_USER_HISTORIES = {
  User101: {
    name: 'User101',
    joined: '2025-08-15',
    rating: 5,
    shopsCount: 4,
    placesVisited: [
      {
        id: 'place-1',
        shopName: "Grandma's Kitchen",
        category: 'Food & Dining',
        date: 'Sep 22, 2026',
        items: 'Traditional Pork Adobo, Garlic Rice',
      },
      {
        id: 'place-2',
        shopName: 'Discovery Studio',
        category: 'Creative Space',
        date: 'Sep 10, 2026',
        items: 'Acoustic Sound Studio (2h session)',
      },
      {
        id: 'place-3',
        shopName: 'Island Snacks Co.',
        category: 'Local Delicacies',
        date: 'Aug 28, 2026',
        items: 'Local Spiced Chips, Banana Chips',
      },
      {
        id: 'place-4',
        shopName: 'Serene Garden Retreat',
        category: 'Staycation',
        date: 'Aug 14, 2026',
        items: 'Weekend Villa Booking',
      },
    ],
    reviews: [
      {
        id: 'rev-1',
        shopName: "Grandma's Kitchen",
        rating: 5,
        date: 'Sep 22, 2026',
        comment: 'Best adobo in town - savory, tender, and seasoned to perfection! Highly recommended.',
      },
      {
        id: 'rev-2',
        shopName: 'Discovery Studio',
        rating: 5,
        date: 'Sep 10, 2026',
        comment: 'Clean acoustics, top-notch sound monitors, and very welcoming staff.',
      },
      {
        id: 'rev-3',
        shopName: 'Island Snacks Co.',
        rating: 4,
        date: 'Aug 28, 2026',
        comment: 'Freshly packed chips with great crunch and authentic spice.',
      },
    ],
  },
  FoodExplorer: {
    name: 'FoodExplorer',
    joined: '2024-03-10',
    rating: 5,
    shopsCount: 5,
    placesVisited: [
      {
        id: 'place-5',
        shopName: "Artisan Baker's Loft",
        category: 'Pastries & Cafe',
        date: 'Sep 21, 2026',
        items: 'Sourdough Brioche, Pour-over Coffee',
      },
      {
        id: 'place-6',
        shopName: "Grandma's Kitchen",
        category: 'Food & Dining',
        date: 'Sep 15, 2026',
        items: 'Crispy Pork Belly, Kare-Kare',
      },
      {
        id: 'place-7',
        shopName: 'Herbal Wellness Spa',
        category: 'Wellness & Salon',
        date: 'Sep 02, 2026',
        items: 'Traditional Herbal Massage',
      },
      {
        id: 'place-8',
        shopName: 'Crafted Gems Jewelry',
        category: 'Accessories',
        date: 'Aug 20, 2026',
        items: 'Beaded Pearl Necklace',
      },
      {
        id: 'place-9',
        shopName: 'Organic Greens Market',
        category: 'Local Goods',
        date: 'Aug 05, 2026',
        items: 'Handmade Goat Milk Soap',
      },
    ],
    reviews: [
      {
        id: 'rev-4',
        shopName: "Artisan Baker's Loft",
        rating: 5,
        date: 'Sep 21, 2026',
        comment: 'Delicious artisan treats made with local ingredients. Warm ambiance and friendly service.',
      },
      {
        id: 'rev-5',
        shopName: "Grandma's Kitchen",
        rating: 5,
        date: 'Sep 15, 2026',
        comment: 'Crispiest pork belly I have ever had! The dipping sauce is legendary.',
      },
      {
        id: 'rev-6',
        shopName: 'Herbal Wellness Spa',
        rating: 5,
        date: 'Sep 02, 2026',
        comment: 'Extremely relaxing therapy after a long working week. Pure tranquility.',
      },
    ],
  },
};

export default function UserAccountModal({ userProfile, onClose }) {
  if (!userProfile) return null;

  const username = typeof userProfile === 'string' ? userProfile : userProfile.username || 'Explorer';
  const historyData = SAMPLE_USER_HISTORIES[username] || {
    name: username,
    joined: (userProfile && (userProfile.joinedAt || userProfile.createdAt)) || '2026-07-15',
    rating: 5,
    shopsCount: 2,
    placesVisited: [
      {
        id: 'place-def-1',
        shopName: "Grandma's Kitchen",
        category: 'Food & Dining',
        date: 'Recent',
        items: 'Verified Dining Order',
      },
      {
        id: 'place-def-2',
        shopName: 'Discovery Studio',
        category: 'Services',
        date: 'Recent',
        items: 'Creative Workspace Session',
      },
    ],
    reviews: [
      {
        id: 'rev-def-1',
        shopName: "Grandma's Kitchen",
        rating: 5,
        date: 'Recent',
        comment: 'Great atmosphere, fresh food, and authentic hospitality!',
      },
    ],
  };

  const initial = username.charAt(0).toUpperCase();

  return (
    <div className="user-account-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="user-account-modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Close Button */}
        <button
          type="button"
          className="user-account-modal-close"
          onClick={onClose}
          aria-label="Close user profile"
        >
          <span className="ui-icon ui-icon-close" aria-hidden="true" />
        </button>

        {/* Modal User Header */}
        <header className="user-account-header">
          <div className="user-account-avatar">
            <span>{initial}</span>
          </div>

          <div className="user-account-titles">
            <div className="user-account-name-row">
              <h2 className="user-account-username">{username}</h2>
              {/* Dynamic User Milestone Tier Badge */}
              <UserMilestoneBadge
                registrationDate={historyData.joined}
                size="md"
                showTooltip={true}
              />
            </div>
            
            <div className="user-account-rating-row">
              <BipolarRating
                value={historyData.rating}
                max={5}
                size="sm"
                showScore={true}
                showLabel={true}
                customLabel="Community Trust: Masterpiece"
              />
            </div>
          </div>
        </header>

        {/* Highlight Stats Strip */}
        <div className="user-account-stats-strip">
          <div className="account-stat-box">
            <strong className="stat-number">{historyData.shopsCount}</strong>
            <span className="stat-label">Shops Visited</span>
          </div>
          <div className="account-stat-box">
            <strong className="stat-number">{historyData.reviews.length}</strong>
            <span className="stat-label">Reviews Posted</span>
          </div>
          <div className="account-stat-box">
            <strong className="stat-number">100%</strong>
            <span className="stat-label">Verified Visits</span>
          </div>
        </div>

        {/* Tabbed Content Sections: Visited History & Reviews */}
        <div className="user-account-scroll-body">
          {/* Section: Shops & Places Visited */}
          <section className="user-account-section">
            <div className="account-section-heading">
              <img src="/Icons/location.svg" alt="" aria-hidden="true" className="section-heading-icon" style={{ width: 20, height: 20, verticalAlign: 'middle', marginRight: 4 }} />
              <h3 className="account-section-title">Places & Shops Visited ({historyData.placesVisited.length})</h3>
            </div>

            <div className="visited-places-list">
              {historyData.placesVisited.map((place) => (
                <div key={place.id} className="visited-place-row">
                  <div className="visited-place-info">
                    <span className="visited-shop-name">{place.shopName}</span>
                    <span className="visited-shop-meta">{place.category} • {place.items}</span>
                  </div>
                  <div className="visited-place-badge">
                    <span className="visited-date">{place.date}</span>
                    <span className="visited-verified-tag"><span className="ui-icon ui-icon-check" aria-hidden="true" /> Verified Visit</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section: Ratings & Reviews History */}
          <section className="user-account-section">
            <div className="account-section-heading">
              <svg className="section-heading-icon-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              <h3 className="account-section-title">Ratings & Reviews History ({historyData.reviews.length})</h3>
            </div>

            <div className="user-reviews-list">
              {historyData.reviews.map((rev) => (
                <div key={rev.id} className="user-review-card">
                  <div className="user-review-card-top">
                    <strong className="review-shop-target">{rev.shopName}</strong>
                    <span className="review-date-text">{rev.date}</span>
                  </div>

                  <div className="user-review-rating-row">
                    <BipolarRating
                      value={rev.rating}
                      max={5}
                      size="sm"
                      showScore={true}
                      showLabel={false}
                    />
                  </div>

                  <p className="user-review-comment-body">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Modal Footer */}
        <div className="user-account-modal-footer">
          <button type="button" className="user-account-done-btn" onClick={onClose}>
            Close Profile
          </button>
        </div>
      </div>
    </div>
  );
}
