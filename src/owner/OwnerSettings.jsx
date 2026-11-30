import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import OwnerPersonalPreferences from './OwnerPersonalPreferences';
import OwnerStoreDetails from './OwnerStoreDetails';
import './OwnerSettings.css';

export default function OwnerSettings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, changePassword } = useAuth();
  const activeTab = searchParams.get('tab') || 'preferences';
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordStatus, setPasswordStatus] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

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
            &larr; Back to My Profile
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
