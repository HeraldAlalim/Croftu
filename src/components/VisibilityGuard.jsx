import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShopSettings } from '../context/ShopSettingsContext';
import { useAuth } from '../context/AuthContext';
import StaffPinPromptModal from './StaffPinPromptModal';

export default function VisibilityGuard({ type, children }) {
  const { settings, unlockPageWithPin } = useShopSettings();
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [showPinModal, setShowPinModal] = useState(false);
  const [sessionUnlocked, setSessionUnlocked] = useState(false);

  const isStaff = isAuthenticated && (user?.role === 'Owner' || user?.role === 'Dev');

  const isPublic =
    type === 'monitoring'
      ? settings.monitoringPublic
      : settings.customerPagePublic;

  // Allowed if public, or if user is staff, or if staff PIN unlocked in current session
  if (isPublic || isStaff || sessionUnlocked) {
    return children;
  }

  const handleVerify = (pin) => {
    const success = unlockPageWithPin(type, pin);
    if (success) {
      setSessionUnlocked(true);
      setShowPinModal(false);
    }
    return success;
  };

  return (
    <div
      className="visibility-restricted-container"
      style={{
        minHeight: '70vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 16px',
        backgroundColor: 'var(--color-cream-bg, #FFF7E8)',
        boxSizing: 'border-box',
        fontFamily: 'var(--font-body, "DM Sans", sans-serif)',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          backgroundColor: '#FFFFFF',
          border: '2px solid var(--color-forest, #2E3825)',
          borderRadius: '16px',
          padding: '32px 26px',
          textAlign: 'center',
          boxShadow: '0 8px 30px rgba(46, 56, 37, 0.12)',
        }}
      >
        <div
          style={{
            fontSize: '2.5rem',
            marginBottom: '12px',
          }}
          aria-hidden="true"
        >
          <span className="ui-icon ui-icon-shield" aria-hidden="true" />
        </div>

        <h2
          style={{
            fontFamily: 'var(--font-heading, "Josefin Sans", sans-serif)',
            fontSize: '1.45rem',
            color: 'var(--color-forest, #2E3825)',
            margin: '0 0 8px',
          }}
        >
          Internal Staff Only
        </h2>

        <p
          style={{
            fontFamily: 'var(--font-body, "DM Sans", sans-serif)',
            fontSize: '0.88rem',
            lineHeight: 1.55,
            color: 'var(--color-text-muted, #57654F)',
            margin: '0 0 24px',
          }}
        >
          {type === 'monitoring'
            ? 'The live Order Monitoring board has been restricted to internal staff members by the store owner.'
            : 'The Customer POS & Self-Ordering terminal has been temporarily restricted to internal staff by the store owner.'}
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {settings.pinEnabled && (
            <button
              type="button"
              onClick={() => setShowPinModal(true)}
              style={{
                padding: '11px 18px',
                borderRadius: '9999px',
                border: 'none',
                backgroundColor: 'var(--color-forest, #2E3825)',
                color: '#FFF7E8',
                fontFamily: 'var(--font-ui, Inter, sans-serif)',
                fontWeight: 700,
                fontSize: '0.86rem',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(46, 56, 37, 0.2)',
              }}
            >
              <span className="ui-icon ui-icon-shield" aria-hidden="true" /> Enter Staff Security PIN <span className="ui-icon ui-icon-arrow" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('/login')}
            style={{
              padding: '10px 18px',
              borderRadius: '9999px',
              border: '1.5px solid var(--color-forest, #2E3825)',
              backgroundColor: 'transparent',
              color: 'var(--color-forest, #2E3825)',
              fontFamily: 'var(--font-ui, Inter, sans-serif)',
              fontWeight: 700,
              fontSize: '0.84rem',
              cursor: 'pointer',
            }}
          >
            Staff Sign In &rarr;
          </button>

          <button
            type="button"
            onClick={() => navigate('/')}
            style={{
              padding: '8px',
              border: 'none',
              backgroundColor: 'transparent',
              color: 'var(--color-text-muted, #57654F)',
              fontFamily: 'var(--font-ui, Inter, sans-serif)',
              fontSize: '0.78rem',
              cursor: 'pointer',
              textDecoration: 'underline',
            }}
          >
            Return to Homepage
          </button>
        </div>
      </div>

      <StaffPinPromptModal
        isOpen={showPinModal}
        title="Staff PIN Verification"
        description="Please enter the staff security PIN to unlock this terminal for your session."
        onVerify={handleVerify}
        onCancel={() => setShowPinModal(false)}
      />
    </div>
  );
}
