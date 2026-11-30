import { useState, useEffect } from 'react';
import './PrivacyPolicyModal.css';

export default function PrivacyPolicyModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('summary'); // 'summary' | 'gdpr' | 'dpa' | 'security'

  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    window.addEventListener('open_privacy_modal', handleOpen);
    return () => window.removeEventListener('open_privacy_modal', handleOpen);
  }, []);

  if (!isOpen) return null;

  return (
    <div
      className="privacy-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      onClick={() => setIsOpen(false)}
    >
      <div className="privacy-modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="privacy-modal-header">
          <div>
            <div className="privacy-modal-badge-row">
              <span className="privacy-badge-pill">🔒 Privacy &amp; Data Rights</span>
              <span className="privacy-badge-sub">GDPR &bull; PH DPA (RA 10173) &bull; CCPA</span>
            </div>
            <h2 id="privacy-modal-title" className="privacy-modal-title">
              Privacy Policy &amp; Data Protection Notice
            </h2>
            <p className="privacy-modal-subtitle">
              Last updated: October 2026 &bull; Strict Zero-Tracking Architecture
            </p>
          </div>

          <button
            type="button"
            className="privacy-modal-close-btn"
            onClick={() => setIsOpen(false)}
            aria-label="Close Privacy Policy"
          >
            &times;
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="privacy-tabs-bar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'summary'}
            className={`privacy-tab-btn ${activeTab === 'summary' ? 'active' : ''}`}
            onClick={() => setActiveTab('summary')}
          >
            Executive Summary
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'gdpr'}
            className={`privacy-tab-btn ${activeTab === 'gdpr' ? 'active' : ''}`}
            onClick={() => setActiveTab('gdpr')}
          >
            GDPR &amp; Portability
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'dpa'}
            className={`privacy-tab-btn ${activeTab === 'dpa' ? 'active' : ''}`}
            onClick={() => setActiveTab('dpa')}
          >
            PH DPA (RA 10173)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'security'}
            className={`privacy-tab-btn ${activeTab === 'security' ? 'active' : ''}`}
            onClick={() => setActiveTab('security')}
          >
            Security &amp; Encryption
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="privacy-modal-body">
          {activeTab === 'summary' && (
            <div className="privacy-content-section">
              <div className="privacy-callout-box">
                <h4>🛡️ Our Core Privacy Commitment</h4>
                <p>
                  TastyTeasy is built on privacy-by-design. We do not sell your personal data,
                  do not track you across other websites, and do not embed third-party surveillance scripts,
                  advertising SDKs, or foreign web fonts.
                </p>
              </div>

              <h3>1. Information We Collect</h3>
              <ul>
                <li>
                  <strong>Account Credentials:</strong> Username and cryptographic password hash (Argon2id).
                  Email addresses are strictly optional.
                </li>
                <li>
                  <strong>Contact Information:</strong> Phone/mobile numbers are optional and encrypted
                  at rest using authenticated AES-256-GCM.
                </li>
                <li>
                  <strong>Merchant Verification Documents:</strong> Uploaded government IDs or business permits
                  are encrypted with dedicated keys and stored in isolated storage accessible solely to verification officers.
                </li>
                <li>
                  <strong>Technical Audit Logs:</strong> IP addresses and user agents are logged solely for rate limiting
                  and intrusion defense, and are automatically purged after 60 days.
                </li>
              </ul>

              <h3>2. Third-Party Sharing</h3>
              <p>
                <strong>Zero Selling:</strong> We do not sell, rent, or trade your personal information
                to data brokers, advertising platforms, or marketing entities under any circumstances.
              </p>
            </div>
          )}

          {activeTab === 'gdpr' && (
            <div className="privacy-content-section">
              <h3>European Union General Data Protection Regulation (GDPR)</h3>
              <p>
                Under EU Regulation 2016/679, data subjects residing in the European Economic Area possess
                enforceable rights regarding their personal data:
              </p>

              <div className="privacy-rights-grid">
                <div className="privacy-right-card">
                  <h4>📥 Right to Data Portability (Art. 20)</h4>
                  <p>
                    You may export a complete, machine-readable JSON archive of your account profile,
                    posts, and interaction history at any time from your Profile settings.
                  </p>
                </div>
                <div className="privacy-right-card">
                  <h4>🗑️ Right to Erasure / Forgotten (Art. 17)</h4>
                  <p>
                    You have the right to request permanent account deletion. Erasure requests include a 14-day
                    safety grace period, after which all personal data and credentials are permanently purged.
                  </p>
                </div>
                <div className="privacy-right-card">
                  <h4>✏️ Right to Rectification (Art. 16)</h4>
                  <p>
                    You may correct, update, or modify your display name, username, or contact details
                    in real time via your Account Profile dashboard.
                  </p>
                </div>
                <div className="privacy-right-card">
                  <h4>🛑 Right to Restriction (Art. 18)</h4>
                  <p>
                    You can restrict community visibility by toggling your profile between Public and Private
                    mode, suppressing your listing from discovery feeds.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'dpa' && (
            <div className="privacy-content-section">
              <h3>Philippine Data Privacy Act of 2012 (Republic Act No. 10173)</h3>
              <p>
                In compliance with RA 10173, the National Privacy Commission (NPC) regulations, and the principles
                of Transparency, Legitimate Purpose, and Proportionality:
              </p>

              <div className="privacy-callout-box">
                <h4>🇵🇭 Local Compliance Highlights</h4>
                <ul>
                  <li>
                    <strong>Purpose Limitation:</strong> We collect only the minimum data required to facilitate
                    merchant discovery and community feedback.
                  </li>
                  <li>
                    <strong>Consent &amp; Self-Declaration:</strong> Collection of sensitive personal data
                    (such as business permits) requires affirmative merchant opt-in and submission.
                  </li>
                  <li>
                    <strong>Security Measures (Sec. 20):</strong> We maintain organizational, physical, and technical
                    safeguards including field-level AES-256 encryption and multi-factor authentication (2FA).
                  </li>
                  <li>
                    <strong>Data Breach Management:</strong> Any confirmed unauthorized access to sensitive personal
                    information triggers notification to the NPC and affected data subjects within 72 hours.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="privacy-content-section">
              <h3>Technical Security Architecture</h3>
              <div className="privacy-security-list">
                <div className="privacy-security-item">
                  <strong>🔐 Argon2id Password Hashing:</strong> Passwords are transformed using modern,
                  memory-hard Argon2id salts to prevent GPU brute-force recovery.
                </div>
                <div className="privacy-security-item">
                  <strong>🛡️ AES-256-GCM Field-Level Encryption:</strong> Phone numbers and verification assets
                  are encrypted with unique 96-bit initialization vectors before touching storage disks.
                </div>
                <div className="privacy-security-item">
                  <strong>📱 RFC 6238 TOTP (Two-Factor Authentication):</strong> Real-time TOTP multi-factor
                  authentication is available to safeguard merchant and user accounts.
                </div>
                <div className="privacy-security-item">
                  <strong>⏱️ 60-Day Audit Log Retention:</strong> Request audit logs and IP entries are
                  automatically purged every 60 days to prevent perpetual data retention.
                </div>
                <div className="privacy-security-item">
                  <strong>🌐 Self-Hosted Static Assets:</strong> No remote web font dependencies or third-party
                  CDNs that could leak visitor IP addresses to external surveillance networks.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="privacy-modal-footer">
          <span className="privacy-footer-note">
            Questions regarding our data protection policies? Contact our security team at privacy@tastyteasy.local
          </span>
          <button
            type="button"
            className="privacy-modal-accept-btn"
            onClick={() => setIsOpen(false)}
          >
            I Understand
          </button>
        </div>
      </div>
    </div>
  );
}
