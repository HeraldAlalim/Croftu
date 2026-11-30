import { useState } from 'react';
import CommunityCTA from '../components/CommunityCTA';
import '../food/FoodShowcaseBanner.css';

export default function ProductShowcaseBanner() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    businessName: '',
    ownerName: '',
    email: '',
    category: 'Soap and skincare',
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
        category: 'Soap and skincare',
      });
    }, 300);
  };

  return (
    <div className="food-showcase-wrapper">

      {/* ── Community Share CTA ── */}
      <CommunityCTA
        badge="COMMUNITY DISCOVERY"
        heading="Share a product you have seen"
        description="Help promote local goods and hidden gems. Share the undiscovered products you love and let the community know what you've found today."
        buttonText="Share Now"
        onShare={() => window.alert('Share product coming soon!')}
      />

      <div className="food-showcase-card">
        {/* Left Green Hero Section */}
        <div className="food-showcase-hero">
          <div>
            <div className="showcase-eyebrow">Merchant & Maker Program</div>
            <h2 className="showcase-hero-title">Showcase your product today.</h2>
            <p className="showcase-hero-desc">
              Partner with us to reach more shoppers, scale your product brand, and unlock exclusive seller tools.
            </p>
          </div>
          <button 
            className="showcase-join-btn" 
            onClick={() => setIsModalOpen(true)}
            id="product-showcase-join-btn"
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
                <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
                <path d="M8 7h8" />
                <path d="M8 11h8" />
                <path d="M8 15h5" />
              </svg>
            </div>
            <h3 className="showcase-feature-title">Organize Transactions</h3>
            <p className="showcase-feature-desc">
              Help you organize your transaction records and track daily inventory sales effortlessly.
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
              Rated by customer by their spend to understand and reward your highest-value shoppers.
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
              Increase your promotion for free and gain prominent spotlight across the product directory.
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
                <span className="showcase-modal-badge">Maker & Seller Application</span>
                <h3 className="showcase-modal-title">Showcase Your Product</h3>
                <p className="showcase-modal-subtitle">
                  Join our verified makers & merchants. Showcase your catalog, manage customer sales, and gain free visibility.
                </p>

                <form onSubmit={handleSubmit} className="showcase-form">
                  <div className="showcase-form-group">
                    <label htmlFor="productBusinessName">Brand or Store Name</label>
                    <input
                      id="productBusinessName"
                      type="text"
                      required
                      placeholder="e.g. Pure Botanicals"
                      value={formData.businessName}
                      onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                    />
                  </div>

                  <div className="showcase-form-group">
                    <label htmlFor="productOwnerName">Contact Person</label>
                    <input
                      id="productOwnerName"
                      type="text"
                      required
                      placeholder="Your Full Name"
                      value={formData.ownerName}
                      onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                    />
                  </div>

                  <div className="showcase-form-group">
                    <label htmlFor="productEmail">Email Address</label>
                    <input
                      id="productEmail"
                      type="email"
                      required
                      placeholder="you@store.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>

                  <div className="showcase-form-group">
                    <label htmlFor="productCategory">Product Category</label>
                    <select
                      id="productCategory"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    >
                      <option value="Soap and skincare">Soap and skincare</option>
                      <option value="CHIPS">Chips & Snacks</option>
                      <option value="Others">Others / Handcrafted</option>
                    </select>
                  </div>

                  <button type="submit" className="showcase-form-submit">
                    Submit Maker Request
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
                  Thank you for applying, <strong>{formData.businessName || 'Partner'}</strong>. Our seller support team will reach out to <strong>{formData.email}</strong> within 24 hours to feature your products.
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
