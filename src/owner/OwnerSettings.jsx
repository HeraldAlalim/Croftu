import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useShopSettings } from '../context/ShopSettingsContext';
import OwnerPersonalPreferences from './OwnerPersonalPreferences';
import OwnerStoreDetails from './OwnerStoreDetails';
import './OwnerSettings.css';

const PIN_PROTECTABLE_FEATURES = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'pos-staff', label: 'Staff POS' },
  { key: 'pos-customer', label: 'Customer POS' },
  { key: 'monitoring', label: 'Order Monitoring' },
  { key: 'reservation', label: 'Reservation' },
  { key: 'calendar', label: 'Calendar' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'analytics', label: 'Analytics' },
  { key: 'shop', label: 'Shop Catalog' },
  { key: 'catalog-add', label: 'Quick Add Catalog Item (+ in Staff POS)' },
  { key: 'settings', label: 'Settings' },
  { key: 'discount', label: 'Discount Verification (20% PWD/Senior)' },
];

export default function OwnerSettings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, changePassword } = useAuth();
  const { settings, updateSettings, setStaffPin, lockAllPages } = useShopSettings();
  const activeTab = searchParams.get('tab') || 'preferences';
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordStatus, setPasswordStatus] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [pinInput, setPinInput] = useState('');
  const [pinMessage, setPinMessage] = useState('');
  const [pinError, setPinError] = useState('');

  const selectTab = (tab) => setSearchParams({ tab });

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordStatus('');

    if (newPassword.length < 8) {
      setPasswordError('Choose a password with at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.');
      return;
    }

    setIsChangingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setPasswordStatus('Password changed. Your existing sessions were signed out. Sign in again with your new password.');
      window.setTimeout(() => navigate('/login', { replace: true }), 1200);
    } catch (error) {
      setPasswordError(error.message || 'Could not change the password. Please try again.');
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <div className="owner-settings-page">
      <header className="settings-page-header">
        <div className="settings-header-top-row">
          <div className="settings-header-titles">
            <span className="settings-owner-badge">Shop Owner Settings</span>
            <h1>Settings &amp; Preferences</h1>
            <p>Manage your shop profile and account settings. Pilot features that are not server-backed are paused.</p>
          </div>
          <button type="button" className="queue-btn-detail" onClick={() => navigate('/owner/profile')}>
            &larr; Back to Shop Profile
          </button>
        </div>
      </header>

      <nav className="settings-tab-bar" aria-label="Settings sections">
        <button
          type="button"
          className={`settings-nav-tab ${activeTab === 'preferences' ? 'active' : ''}`}
          onClick={() => selectTab('preferences')}
        >
          Store &amp; Personal Details
        </button>
        <button
          type="button"
          className={`settings-nav-tab ${activeTab === 'security' ? 'active' : ''}`}
          onClick={() => selectTab('security')}
        >
          Account Security
        </button>
        <button
          type="button"
          className={`settings-nav-tab ${activeTab === 'pin' ? 'active' : ''}`}
          onClick={() => selectTab('pin')}
        >
          Staff PIN Access
        </button>
        <button
          type="button"
          className={`settings-nav-tab ${activeTab === 'verification' ? 'active' : ''}`}
          onClick={() => selectTab('verification')}
        >
          Pilot status
        </button>
      </nav>

      {activeTab === 'preferences' && (
        <div className="owner-settings-personal-tab">
          <OwnerStoreDetails />
          <OwnerPersonalPreferences onChangePassword={() => selectTab('security')} />
        </div>
      )}

      {activeTab === 'security' && (
        <section className="settings-card" aria-labelledby="account-security-heading">
          <div className="settings-card-header">
            <div className="settings-card-title-group">
              <h2 id="account-security-heading">Account Security</h2>
              <p>Passwords are verified and changed by the server. Active sessions are limited to five per account.</p>
            </div>
          </div>
          <form onSubmit={handlePasswordChange} className="profile-modal-form">
            <label className="profile-modal-label">
              Current password
              <input
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className="profile-modal-input"
                required
              />
            </label>
            <label className="profile-modal-label">
              New password (at least 8 characters)
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className="profile-modal-input"
                required
              />
            </label>
            <label className="profile-modal-label">
              Confirm new password
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="profile-modal-input"
                required
              />
            </label>
            {passwordError && <p className="profile-modal-alert error" role="alert">{passwordError}</p>}
            {passwordStatus && <p className="profile-modal-alert success" role="status">{passwordStatus}</p>}
            <button type="submit" className="profile-save-details-btn" disabled={isChangingPassword}>
              {isChangingPassword ? 'Updating…' : 'Change Password'}
            </button>
          </form>
          <p className="settings-card-title-group" style={{ marginTop: 18 }}>
            Signed in as {user?.username || 'your account'}. Two-factor authentication and device management are not available yet.
          </p>
        </section>
      )}

      {activeTab === 'pin' && (
        <section className="settings-card" aria-labelledby="staff-pin-heading">
          <div className="settings-card-header">
            <div className="settings-card-title-group">
              <h2 id="staff-pin-heading">Staff PIN Access</h2>
              <p>Require a 4–6 digit PIN before staff can open protected side-panel screens or apply discounts.</p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '12px 0', borderBottom: '1px solid rgba(46, 56, 37, 0.1)', marginBottom: 16 }}>
            <div>
              <strong>Enable Staff PIN Lock</strong>
              <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: '#57654F' }}>
                {settings.pinEnabled ? 'Active — selected screens & features require the Staff PIN.' : 'Disabled — all staff screens are currently unlocked.'}
              </p>
            </div>
            <button
              type="button"
              className={settings.pinEnabled ? 'profile-save-details-btn' : 'queue-btn-detail'}
              onClick={() => {
                setPinError('');
                setPinMessage('');
                if (!settings.pinEnabled && !settings.staffPin) {
                  setPinError('Set a 4–6 digit Staff PIN below before enabling PIN lock.');
                  return;
                }
                const next = !settings.pinEnabled;
                updateSettings({ pinEnabled: next });
                if (!next) lockAllPages();
                setPinMessage(next ? 'Staff PIN protection enabled.' : 'Staff PIN protection disabled.');
              }}
            >
              {settings.pinEnabled ? 'Enabled (Click to Disable)' : 'Disabled (Click to Enable)'}
            </button>
          </div>

          <form
            className="profile-modal-form"
            onSubmit={(e) => {
              e.preventDefault();
              setPinError('');
              setPinMessage('');
              const res = setStaffPin(pinInput);
              if (res?.error) {
                setPinError(res.error);
                return;
              }
              updateSettings({ pinEnabled: true });
              lockAllPages();
              setPinInput('');
              setPinMessage('Staff PIN updated and PIN protection enabled.');
            }}
          >
            <label className="profile-modal-label">
              {settings.staffPin ? 'Update Staff PIN (4–6 digits)' : 'Set Staff PIN (4–6 digits)'}
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]{4,6}"
                maxLength={6}
                placeholder="Enter 4–6 digits"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="profile-modal-input"
                required
              />
            </label>
            {pinError && <p className="profile-modal-alert error" role="alert">{pinError}</p>}
            {pinMessage && <p className="profile-modal-alert success" role="status">{pinMessage}</p>}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="submit" className="profile-save-details-btn">
                Save Staff PIN
              </button>
              {settings.pinEnabled && (
                <button
                  type="button"
                  className="queue-btn-detail"
                  onClick={() => {
                    lockAllPages();
                    setPinMessage('All protected screens have been locked for this session.');
                  }}
                >
                  Lock All Screens Now
                </button>
              )}
            </div>
          </form>

          <div style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid rgba(46, 56, 37, 0.1)' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: '0.95rem', color: '#2E3825' }}>Protected Side Panels &amp; Features</h3>
            <p style={{ margin: '0 0 12px', fontSize: '0.82rem', color: '#57654F' }}>
              Choose which screens and actions require the Staff PIN when PIN lock is enabled:
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
              {PIN_PROTECTABLE_FEATURES.map((feat) => {
                const checked = settings.protectedPages.includes(feat.key);
                return (
                  <label
                    key={feat.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(46, 56, 37, 0.14)',
                      background: checked ? 'rgba(46, 56, 37, 0.05)' : '#FFFFFF',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const nextPages = checked
                          ? settings.protectedPages.filter((k) => k !== feat.key)
                          : [...settings.protectedPages, feat.key];
                        updateSettings({ protectedPages: nextPages });
                      }}
                    />
                    <span>{feat.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {(activeTab === 'verification' || activeTab === 'pilot') && (
        <section className="settings-card" aria-labelledby="pilot-status-heading">
          <h2 id="pilot-status-heading">Pilot feature status</h2>
          <p>Shop verification uploads, reviews, order processing, reservations, messaging, and staff PIN controls are paused until they can be supported and protected by server-side services.</p>
          <p>Do not submit identity documents, payment details, or private customer information through this pilot.</p>
        </section>
      )}
    </div>
  );
}
