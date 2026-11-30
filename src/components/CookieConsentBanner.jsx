import { useState, useEffect } from 'react';
import './CookieConsentBanner.css';

export const COOKIE_CONSENT_KEY = 'tt_cookie_consent_v1';

export default function CookieConsentBanner() {
  const [isVisible, setIsVisible] = useState(false);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [functionalConsent, setFunctionalConsent] = useState(true);
  const [analyticsConsent, setAnalyticsConsent] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(COOKIE_CONSENT_KEY);
      if (!stored) {
        setIsVisible(true);
      } else {
        const parsed = JSON.parse(stored);
        setFunctionalConsent(Boolean(parsed.functional));
        setAnalyticsConsent(Boolean(parsed.analytics));
      }
    } catch {
      setIsVisible(true);
    }

    const handleReopen = () => {
      setShowCustomizer(true);
      setIsVisible(true);
    };

    window.addEventListener('open_cookie_consent_modal', handleReopen);
    return () => window.removeEventListener('open_cookie_consent_modal', handleReopen);
  }, []);

  const saveConsent = (essential, functional, analytics) => {
    const record = {
      essential: true,
      functional,
      analytics,
      timestamp: new Date().toISOString(),
      version: '1.0',
    };
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(record));
    } catch {
      // ignore
    }
    setIsVisible(false);
    setShowCustomizer(false);
  };

  const handleAcceptAll = () => {
    setFunctionalConsent(true);
    setAnalyticsConsent(true);
    saveConsent(true, true, true);
  };

  const handleEssentialOnly = () => {
    setFunctionalConsent(false);
    setAnalyticsConsent(false);
    saveConsent(true, false, false);
  };

  const handleSaveCustom = () => {
    saveConsent(true, functionalConsent, analyticsConsent);
  };

  const handleOpenPrivacy = (e) => {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('open_privacy_modal'));
  };

  if (!isVisible) return null;

  return (
    <aside
      className="cookie-banner-wrapper"
      aria-label="Cookie and Privacy Consent Banner"
      role="region"
    >
      <div className="cookie-banner-card">
        <div className="cookie-banner-header">
          <div className="cookie-banner-icon" aria-hidden="true">
            🍪
          </div>
          <div className="cookie-banner-title-wrap">
            <h3 className="cookie-banner-title">Privacy &amp; Cookie Preferences</h3>
            <span className="cookie-banner-pill">GDPR &bull; PH DPA Compliant</span>
          </div>
        </div>

        <p className="cookie-banner-text">
          TastyTeasy uses essential cookies and local storage tokens for authentication and security.
          We never deploy tracking ads or sell data. You can choose whether to allow optional preferences
          and performance diagnostics. Read our{' '}
          <a href="#privacy" onClick={handleOpenPrivacy} className="cookie-banner-link">
            Privacy Policy
          </a>.
        </p>

        {showCustomizer && (
          <div className="cookie-customizer-panel">
            <div className="cookie-option-row">
              <div className="cookie-option-info">
                <span className="cookie-option-name">Strictly Essential Storage</span>
                <span className="cookie-option-desc">
                  Required for secure login, CSRF defense, and session persistence. Always active.
                </span>
              </div>
              <span className="cookie-required-badge">Required</span>
            </div>

            <div className="cookie-option-row">
              <div className="cookie-option-info">
                <span className="cookie-option-name">Preferences &amp; Functional Cache</span>
                <span className="cookie-option-desc">
                  Saves your private notes, draft review ratings, and filter preferences on this device.
                </span>
              </div>
              <label className="cookie-toggle-label">
                <input
                  type="checkbox"
                  checked={functionalConsent}
                  onChange={(e) => setFunctionalConsent(e.target.checked)}
                  aria-label="Enable Functional Preferences"
                />
                <span className="cookie-toggle-slider" />
              </label>
            </div>

            <div className="cookie-option-row">
              <div className="cookie-option-info">
                <span className="cookie-option-name">Anonymous Performance Diagnostics</span>
                <span className="cookie-option-desc">
                  Measures client-side errors and page latency to help us debug system performance.
                </span>
              </div>
              <label className="cookie-toggle-label">
                <input
                  type="checkbox"
                  checked={analyticsConsent}
                  onChange={(e) => setAnalyticsConsent(e.target.checked)}
                  aria-label="Enable Performance Diagnostics"
                />
                <span className="cookie-toggle-slider" />
              </label>
            </div>
          </div>
        )}

        <div className="cookie-banner-actions">
          {showCustomizer ? (
            <>
              <button
                type="button"
                className="cookie-btn cookie-btn-primary"
                onClick={handleSaveCustom}
              >
                Save Preferences
              </button>
              <button
                type="button"
                className="cookie-btn cookie-btn-secondary"
                onClick={() => setShowCustomizer(false)}
              >
                Back
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="cookie-btn cookie-btn-primary"
                onClick={handleAcceptAll}
              >
                Accept All
              </button>
              <button
                type="button"
                className="cookie-btn cookie-btn-secondary"
                onClick={handleEssentialOnly}
              >
                Essential Only
              </button>
              <button
                type="button"
                className="cookie-btn cookie-btn-outline"
                onClick={() => setShowCustomizer(true)}
              >
                Customize
              </button>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
