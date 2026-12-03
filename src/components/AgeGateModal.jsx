import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './AgeGateModal.css';

export const AGE_DECLARATION_KEY = 'tt_age_rules_acknowledged_v2';

export default function AgeGateModal() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState('welcome'); // 'welcome' | 'rules'
  const [isReviewMode, setIsReviewMode] = useState(false);
  const [isDenied, setIsDenied] = useState(false);
  const [hasAgreed, setHasAgreed] = useState(false);
  const [logoSrc, setLogoSrc] = useState('/image/logo.svg');

  useEffect(() => {
    try {
      const acknowledged = localStorage.getItem(AGE_DECLARATION_KEY);
      if (!acknowledged) {
        setIsOpen(true);
        setStep('welcome');
        setIsReviewMode(false);
      }
    } catch {
      setIsOpen(true);
      setStep('welcome');
      setIsReviewMode(false);
    }

    const handleOpenReview = () => {
      setIsDenied(false);
      setIsReviewMode(true);
      setStep('rules');
      setIsOpen(true);
    };

    window.addEventListener('open_rules_modal', handleOpenReview);
    return () => window.removeEventListener('open_rules_modal', handleOpenReview);
  }, []);

  const handleConfirmAge = () => {
    if (!hasAgreed && !isReviewMode) return;
    try {
      localStorage.setItem(AGE_DECLARATION_KEY, 'true');
    } catch {
      // ignore local storage errors
    }
    setIsOpen(false);
    setIsDenied(false);
    navigate('/social');
  };

  const handleGoToLogin = () => {
    setIsOpen(false);
    setIsDenied(false);
    navigate('/login');
  };

  const handleDeclineAge = () => {
    setIsDenied(true);
  };

  const handleExitSite = () => {
    window.location.href = 'https://www.google.com';
  };

  const handleCloseReview = () => {
    if (isReviewMode) {
      setIsOpen(false);
    }
  };

  if (!isOpen) return null;

  const isWelcomeView = !isReviewMode && !isDenied && step === 'welcome';

  return (
    <div
      className={`age-gate-backdrop${isWelcomeView ? ' age-gate-backdrop--welcome' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-gate-title"
      onClick={handleCloseReview}
    >
      <div
        className={`age-gate-modal${isWelcomeView ? ' age-gate-modal--welcome' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        {isWelcomeView ? (
          <div className="age-gate-welcome">
            <img
              src={logoSrc}
              alt="Croftu Logo"
              className="age-gate-welcome-logo"
              onError={() => {
                if (logoSrc !== '/favicon.svg') setLogoSrc('/favicon.svg');
              }}
            />
            <h2 id="age-gate-title" className="age-gate-welcome-title">
              Welcome!
            </h2>
            <p className="age-gate-welcome-subtitle">
              A place to satisfy your cravings, unwind, and explore new things.
            </p>
            <div className="age-gate-welcome-actions">
              <button
                type="button"
                className="age-gate-welcome-cta"
                onClick={() => setStep('rules')}
                id="age-gate-next-btn"
              >
                Get started
              </button>
              <button
                type="button"
                className="age-gate-welcome-login"
                onClick={handleGoToLogin}
                id="age-gate-login-btn"
              >
                Already have an account? <span>Login</span>
              </button>
            </div>
          </div>
        ) : (
        <>
        {/* Header */}
        <div className="age-gate-header">
          <div>
            <div className="age-gate-badge-row">
              <span className="age-gate-pill-badge">
                🔞 18+ Self-Declaration
              </span>
              <span className="age-gate-legal-badge">
                House Rules
              </span>
            </div>
            <h2 id="age-gate-title" className="age-gate-title">
              {isDenied
                ? 'Access Restricted'
                : isReviewMode
                ? 'House Rules & Guidelines'
                : 'House Rules'}
            </h2>
            <p className="age-gate-subtitle">
              {isDenied
                ? 'You must be 18 years of age or older to enter TastyTeasy.'
                : 'Confirm that you are at least 18 and read our platform rules before entering. This is a self-declaration, not identity or age verification.'}
            </p>
          </div>

          {isReviewMode && (
            <button
              type="button"
              className="age-gate-close-btn"
              onClick={handleCloseReview}
              aria-label="Close Rules"
            >
              ✕
            </button>
          )}
        </div>

        {/* Modal Body */}
        {isDenied ? (
          <div className="age-gate-denied">
            <div className="age-gate-denied-icon">🚫</div>
            <h3 className="age-gate-denied-title">18+ Age Requirement</h3>
            <p className="age-gate-denied-desc">
              TastyTeasy is intended for adults aged 18 and older. This age check is a self-declaration and does not independently verify a visitor's age.
            </p>
            <div className="age-gate-denied-actions">
              <button
                type="button"
                className="age-gate-btn-secondary"
                onClick={handleExitSite}
              >
                Leave Website
              </button>
              <button
                type="button"
                className="age-gate-btn-primary"
                onClick={() => setIsDenied(false)}
              >
                I made a mistake
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="age-gate-body">
              <div className="age-gate-callout">
                <span className="age-gate-callout-icon">⚖️</span>
                <div>
                  <strong>Age declaration:</strong> By continuing, you declare that you are at least 18 years old. This website does not independently verify your age.
                </div>
              </div>

              <div className="age-gate-rules-heading">
                <span>Platform Code of Conduct</span>
                <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#57654F' }}>
                  Updated & Enforced
                </span>
              </div>

              <div className="age-gate-rules-list">
                {/* Rule 1: Age */}
                <div className="age-rule-item">
                  <div className="age-rule-top">
                    <div className="age-rule-title-group">
                      <span className="age-rule-icon">🔞</span>
                      <span className="age-rule-title">1. Adult Audience (18+)</span>
                    </div>
                    <span className="age-rule-citation">Mandatory</span>
                  </div>
                  <p className="age-rule-desc">
                    This website is intended for adults aged 18 or older. Continuing is a self-declaration; age is not independently verified.
                  </p>
                </div>

                {/* Rule 2: No Sexual Content */}
                <div className="age-rule-item">
                  <div className="age-rule-top">
                    <div className="age-rule-title-group">
                      <span className="age-rule-icon">🚫</span>
                      <span className="age-rule-title">2. Zero Tolerance: Sexual Content & Harassment</span>
                    </div>
                    <span className="age-rule-citation">RA 11313 & RA 11930</span>
                  </div>
                  <p className="age-rule-desc">
                    Strictly <strong>NO sexually explicit (NSFW) material</strong>, sexual solicitations, or lewd remarks anywhere on the site or in Connect chat. Under the <em>Safe Spaces Act (Bawal Bastos Law, RA 11313)</em> and anti-OSAEC regulations (RA 11930 / RA 9775), offenders face immediate permanent bans and law enforcement reporting.
                  </p>
                </div>

                {/* Rule 3: Food, Products & Services Welcomed */}
                <div className="age-rule-item">
                  <div className="age-rule-top">
                    <div className="age-rule-title-group">
                      <span className="age-rule-icon">🍲</span>
                      <span className="age-rule-title">3. Food, Products & Services Discussions Welcomed</span>
                    </div>
                    <span className="age-rule-citation">Community Core</span>
                  </div>
                  <p className="age-rule-desc">
                    TastyTeasy actively celebrates community discoveries! You are <strong>fully encouraged to discuss, review, and recommend delicious food, artisan products, and local services</strong> across the website and in Connect chats.
                  </p>
                </div>

                {/* Rule 4: Legitimate Commerce & Consumer Protection */}
                <div className="age-rule-item">
                  <div className="age-rule-top">
                    <div className="age-rule-title-group">
                      <span className="age-rule-icon">🛍️</span>
                      <span className="age-rule-title">4. Fair Trade & Consumer Protection</span>
                    </div>
                    <span className="age-rule-citation">RA 7394 & RA 8792</span>
                  </div>
                  <p className="age-rule-desc">
                    Under the <em>Consumer Act of the Philippines (RA 7394)</em> and the <em>E-Commerce Act (RA 8792)</em>, all food, product, and service discussions must be genuine and lawful. Fake reviews, counterfeit items, misleading claims, or fraudulent transactions are strictly prohibited.
                  </p>
                </div>

                {/* Rule 5: Data Privacy & Anti-Doxxing */}
                <div className="age-rule-item">
                  <div className="age-rule-top">
                    <div className="age-rule-title-group">
                      <span className="age-rule-icon">🛡️</span>
                      <span className="age-rule-title">5. Data Privacy & Anti-Doxxing</span>
                    </div>
                    <span className="age-rule-citation">RA 10173</span>
                  </div>
                  <p className="age-rule-desc">
                    Under the <em>Data Privacy Act of 2012 (RA 10173)</em>, protect your personal information. <strong>Never share or demand</strong> real full names, residential addresses, personal mobile numbers, social media handles, or GCash / bank account details with strangers.
                  </p>
                </div>

                {/* Rule 6: Cybercrime & Anti-Harassment */}
                <div className="age-rule-item">
                  <div className="age-rule-top">
                    <div className="age-rule-title-group">
                      <span className="age-rule-icon">⚖️</span>
                      <span className="age-rule-title">6. Cybercrime & Anti-Defamation</span>
                    </div>
                    <span className="age-rule-citation">RA 10175</span>
                  </div>
                  <p className="age-rule-desc">
                    Under the <em>Cybercrime Prevention Act of 2012 (RA 10175)</em>, online libel, stalking, intimidation, extortion, discriminatory slurs, and cyber-bullying are strictly prohibited and punishable by law.
                  </p>
                </div>

                {/* Rule 7: Scams, Fraud & Illegal Gambling */}
                <div className="age-rule-item">
                  <div className="age-rule-top">
                    <div className="age-rule-title-group">
                      <span className="age-rule-icon">🛑</span>
                      <span className="age-rule-title">7. Anti-Fraud & Illegal Gambling</span>
                    </div>
                    <span className="age-rule-citation">PD 1602 & RA 8792</span>
                  </div>
                  <p className="age-rule-desc">
                    Financial scams, phishing, spamming, counterfeit schemes, or promotion of illegal gambling and regulated substances are strictly forbidden.
                  </p>
                </div>
              </div>

              {!isReviewMode && (
                <label className="age-gate-confirm-box">
                  <input
                    type="checkbox"
                    className="age-gate-checkbox"
                    checked={hasAgreed}
                    onChange={(e) => setHasAgreed(e.target.checked)}
                    id="age-gate-agree-checkbox"
                  />
                  <span className="age-gate-confirm-text">
                    I confirm that I am at least 18 years of age and agree to comply strictly with all community rules and Philippine laws.
                  </span>
                </label>
              )}
            </div>

            {/* Footer Buttons */}
            <div className="age-gate-footer">
              {isReviewMode ? (
                <button
                  type="button"
                  className="age-gate-btn-primary"
                  onClick={handleCloseReview}
                >
                  Close & Continue Browsing
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="age-gate-btn-primary"
                    disabled={!hasAgreed}
                    onClick={handleConfirmAge}
                    id="age-gate-enter-btn"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    className="age-gate-btn-secondary"
                    onClick={handleDeclineAge}
                    id="age-gate-decline-btn"
                  >
                    I am Under 18 / Exit
                  </button>
                </>
              )}
            </div>
          </>
        )}
        </>
        )}
      </div>
    </div>
  );
}
