import { useState } from 'react';
import CommunityCTA from '../components/CommunityCTA';
import '../food/FoodShowcaseBanner.css';

export default function ServicesShowcaseBanner() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    businessName: '',
    ownerName: '',
    email: '',
    category: 'Room for rent',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  const handleClose = () => {
    setIsModalOpen(false);
    setTimeout(() => {
      setSubmitted(false);
      setFormData({
        businessName: '',
        ownerName: '',
        email: '',
        category: 'Room for rent',
      });
    }, 300);
  };

  return (
    <div className="food-showcase-wrapper">

      {/* ── Community Share CTA ── */}
      <CommunityCTA
        badge="COMMUNITY DISCOVERY"
        heading="Share a service you've experienced"
        description="Help surface local services and hidden providers. Share the undiscovered services you trust and let the community know what you've found today."
        buttonText="Share Now"
        onShare={() => window.alert('Share service coming soon!')}
      />

      <div className="food-showcase-card">
        {/* Left Green Hero Section */}
        <div className="food-showcase-hero">
          <div>
            <div className="showcase-eyebrow">Service Partner Program</div>
            <h2 className="showcase-hero-title">Showcase your service today.</h2>
            <p className="showcase-hero-desc">
              Partner with us to reach more clients, manage bookings smoothly, and unlock exclusive provider perks.
            </p>
          </div>
          <button 
            className="showcase-join-btn" 
            onClick={() => setIsModalOpen(true)}
            id="services-showcase-join-btn"
          >
            Join Now
          </button>
        </div>

        {/* Right 3-Column Feature List */}
        <div className="food-showcase-features">
          {/* Feature 1 */}
          <div className="showcase-feature-col">
            <div className="showcase-icon-badge" aria-hidden="true">
              {/* Receipt / Transaction Icon */}
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
                <path d="M8 7h8" />
                <path d="M8 11h8" />
                <path d="M8 15h5" />
              </svg>
            </div>
            <h3 className="showcase-feature-title">Organize Transactions</h3>
            <p className="showcase-feature-desc">
              Help you organize your transaction records and client bookings effortlessly.
            </p>
          </div>

          {/* Feature 2 */}
          <div className="showcase-feature-col">
            <div className="showcase-icon-badge" aria-hidden="true">
              {/* Star / Customer Rating Icon */}
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            </div>
            <h3 className="showcase-feature-title">Rated by Customer</h3>
            <p className="showcase-feature-desc">
              Rated by customer by their spend to understand and reward your highest-value clients.
            </p>
          </div>

          {/* Feature 3 */}
          <div className="showcase-feature-col">
            <div className="showcase-icon-badge" aria-hidden="true">
              {/* Crown / Promotion Sparkle Icon */}
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14" />
              </svg>
            </div>
            <h3 className="showcase-feature-title">Free Promotions</h3>
            <p className="showcase-feature-desc">
              Increase your promotion for free and gain prominent spotlight across the service directory.
            </p>
          </div>
        </div>
      </div>

      {/* Partner Application Modal */}
      {isModalOpen && (
        <div className="showcase-modal-overlay" onClick={handleClose}>
          <div 
            className="showcase-modal-dialog" 
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <button 
              className="showcase-modal-close" 
              onClick={handleClose}
              aria-label="Close modal"
            >
              <span className="ui-icon ui-icon-close" aria-hidden="true" />
            </button>

            {!submitted ? (
              <>
                <span className="showcase-modal-badge">Service Partner Application</span>
                <h3 className="showcase-modal-title">Showcase Your Service</h3>
                <p className="showcase-modal-subtitle">
                  Join our verified service providers. List your offerings, manage bookings, and increase client reach for free.
                </p>

                <form onSubmit={handleSubmit} className="showcase-form">
                  <div className="showcase-form-group">
                    <label htmlFor="serviceBusinessName">Service / Business Name</label>
                    <input
                      id="serviceBusinessName"
                      type="text"
                      required
                      placeholder="e.g. Apex Fitness & Coaching"
                      value={formData.businessName}
                      onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                    />
                  </div>

                  <div className="showcase-form-group">
                    <label htmlFor="serviceOwnerName">Contact Person</label>
                    <input
                      id="serviceOwnerName"
                      type="text"
                      required
                      placeholder="Your Full Name"
                      value={formData.ownerName}
                      onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                    />
                  </div>

                  <div className="showcase-form-group">
                    <label htmlFor="serviceEmail">Email Address</label>
                    <input
                      id="serviceEmail"
                      type="email"
                      required
                      placeholder="you@service.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>

                  <div className="showcase-form-group">
                    <label htmlFor="serviceCategory">Service Category</label>
                    <select
                      id="serviceCategory"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    >
                      <option value="Room for rent">Room for rent</option>
                      <option value="Staycation">Staycation</option>
                      <option value="Online coaching">Online coaching</option>
                      <option value="Consulting & Other">Consulting & Other</option>
                    </select>
                  </div>

                  <button type="submit" className="showcase-form-submit">
                    Submit Partner Request
                  </button>
                </form>
              </>
            ) : (
              <div className="showcase-modal-success">
                <svg className="showcase-success-icon-svg" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#2E3825" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ margin: '0 auto 12px', display: 'block' }}>
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
                <h3 className="showcase-modal-title">You're on the list!</h3>
                <p className="showcase-modal-subtitle" style={{ margin: '12px 0 24px' }}>
                  Thank you for applying, <strong>{formData.businessName || 'Partner'}</strong>. Our provider onboarding team will reach out to <strong>{formData.email}</strong> within 24 hours to activate your showcase listing.
                </p>
                <button 
                  type="button" 
                  className="showcase-form-submit" 
                  onClick={handleClose}
                  style={{ width: '100%' }}
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
