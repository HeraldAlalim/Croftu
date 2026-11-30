import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import './DevProfile.css';

export default function DevProfile() {
  const { user, accounts, refreshAccounts, createModeratorAccount, changePassword } = useAuth();

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // ── Change Password State ──
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');

  useEffect(() => {
    refreshAccounts().catch(() => {});
  }, [refreshAccounts]);

  const getPasswordStrength = (pwd) => {
    if (!pwd) return { score: 0, label: '', class: '' };
    let score = 0;
    if (pwd.length >= 8) score++;
    if (pwd.length >= 12) score++;
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    if (score <= 2) return { score: 1, label: 'Weak', class: 'weak' };
    if (score <= 4) return { score: 2, label: 'Good', class: 'medium' };
    return { score: 3, label: 'Strong', class: 'strong' };
  };

  const strength = getPasswordStrength(newPassword);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess('');

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPwdError('Please complete all password fields.');
      return;
    }
    if (newPassword.length < 8) {
      setPwdError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwdError('New passwords do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setPwdError('New password cannot be the same as your current password.');
      return;
    }

    setPwdLoading(true);
    try {
      await changePassword(currentPassword, newPassword);
      setPwdSuccess('Your password has been securely updated! All other sessions have been invalidated.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      setPwdError(err.message || 'Failed to update password. Please check your current password.');
    } finally {
      setPwdLoading(false);
    }
  };

  // Filter existing active moderator accounts
  const moderators = accounts.filter((account) => account.role === 'Dev');

  const handleCreateModerator = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedName = name.trim();
    const trimmedUsername = username.trim().toLowerCase();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName || !trimmedUsername || !trimmedEmail || !password) {
      setError('Please fill out all fields.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await createModeratorAccount({
        name: trimmedName,
        username: trimmedUsername,
        email: trimmedEmail,
        password,
      });

      if (res.error) {
        setError(res.error);
      } else {
        setSuccess(`Successfully created Moderator account for "${trimmedUsername}" (${trimmedEmail})!`);
        setName('');
        setUsername('');
        setEmail('');
        setPassword('');
        setConfirmPassword('');
      }
    } catch (err) {
      setError(err.message || 'Failed to create moderator account.');
    } finally {
      setLoading(false);
    }
  };

  const initialLetter = user?.name?.charAt(0)?.toUpperCase() || user?.username?.charAt(0)?.toUpperCase() || 'M';

  return (
    <section className="dev-profile-page">
      <header className="dev-profile-header">
        <div>
          <p className="eyebrow">Administration & Security</p>
          <h1>Moderator Profile</h1>
          <p>Manage your account identity and provision additional platform moderators.</p>
        </div>
        <div className="dev-badge-active">
          <span>🛡️</span>
          <span>Verified Moderator</span>
        </div>
      </header>

      <div className="dev-grid-layout">
        {/* ── Left Column: Current Moderator Profile ── */}
        <aside className="dev-card dev-current-user-card">
          <h2 className="dev-card-title">My Account</h2>
          
          <div className="dev-avatar-wrapper">
            <div className="dev-avatar-circle">{initialLetter}</div>
            <div className="dev-identity-info">
              <h2>{user?.name || user?.username || 'Moderator'}</h2>
              <p>@{user?.username || 'moderator'}</p>
            </div>
          </div>

          <div className="dev-detail-list">
            <div className="dev-detail-item">
              <span className="label">Role Access</span>
              <span className="value dev-role-pill">Dev / Moderator</span>
            </div>
            <div className="dev-detail-item">
              <span className="label">Email Address</span>
              <span className="value">{user?.email || 'Not configured'}</span>
            </div>
            <div className="dev-detail-item">
              <span className="label">Approval Status</span>
              <span className="value" style={{ color: '#15803D' }}>Approved</span>
            </div>
            <div className="dev-detail-item">
              <span className="label">Privileges</span>
              <span className="value">Full System Access</span>
            </div>
          </div>

          <div style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', lineHeight: '1.45' }}>
            ℹ️ As a Moderator, you have permissions to review merchant applications, approve new users, and manage platform safety.
          </div>

          {/* ── Change Password Card ── */}
          <div style={{ marginTop: '20px', paddingTop: '18px', borderTop: '1px solid rgba(46, 56, 37, 0.12)' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '1.05rem', color: 'var(--color-forest, #2E3825)', fontFamily: "var(--font-heading, 'Josefin Sans', sans-serif)" }}>
              🔐 Change Password
            </h3>
            
            {pwdError && <div className="dev-alert dev-alert-error" style={{ marginBottom: '10px', fontSize: '0.82rem' }}>{pwdError}</div>}
            {pwdSuccess && <div className="dev-alert dev-alert-success" style={{ marginBottom: '10px', fontSize: '0.82rem' }}>{pwdSuccess}</div>}

            <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="dev-input-group">
                <label htmlFor="dev-cur-pwd" style={{ fontSize: '0.8rem' }}>Current Password *</label>
                <input
                  id="dev-cur-pwd"
                  type="password"
                  placeholder="Current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>

              <div className="dev-input-group">
                <label htmlFor="dev-new-pwd" style={{ fontSize: '0.8rem' }}>New Password (min 8 chars) *</label>
                <input
                  id="dev-new-pwd"
                  type="password"
                  placeholder="New secure password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                {newPassword && (
                  <div className="dev-strength-meter">
                    <div className="dev-strength-track">
                      <div className={`dev-strength-fill ${strength.class}`} />
                    </div>
                    <div className="dev-strength-text">
                      <span>Strength: <strong>{strength.label}</strong></span>
                      <span>{newPassword.length}/8+ chars</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="dev-input-group">
                <label htmlFor="dev-conf-new-pwd" style={{ fontSize: '0.8rem' }}>Confirm New Password *</label>
                <input
                  id="dev-conf-new-pwd"
                  type="password"
                  placeholder="Confirm new password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                className="dev-btn-submit"
                style={{ width: '100%', marginTop: '4px', fontSize: '0.88rem', padding: '10px' }}
                disabled={pwdLoading}
              >
                {pwdLoading ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          </div>

          {/* ── Security Information & Anti-Deletion Lock ── */}
          <div className="dev-security-shield-card">
            <div className="dev-shield-header">
              <span className="dev-shield-icon">🛡️</span>
              <div>
                <h3>Database Security</h3>
                <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>Active platform hardening</p>
              </div>
            </div>

            <div className="dev-security-pills">
              <div className="dev-sec-pill"><span className="dot" /> Argon2id Password Encryption</div>
              <div className="dev-sec-pill"><span className="dot" /> Anti-Empty Password Guard</div>
              <div className="dev-sec-pill"><span className="dot" /> Signed JWT Sessions</div>
              <div className="dev-sec-pill"><span className="dot" /> Session Invalidation</div>
            </div>

            <div className="dev-recovery-tip">
              <strong>Forgot Password Recovery Tool:</strong><br />
              Never wipe the database if you forget a password. Run:
              <br />
              <code>python database/recover_account.py</code>
              <br />
              This safely updates passwords without touching accounts or shops.
            </div>
          </div>
        </aside>

        {/* ── Right Column: Create Moderator Form ── */}
        <main className="dev-card dev-form-card">
          <h2 className="dev-card-title">Create New Moderator Account</h2>
          <p className="form-desc">
            Fill in the details below to grant a new team member full Moderator (Dev) privileges. They will be able to log in immediately and assist with community moderation.
          </p>

          {error && <div className="dev-alert dev-alert-error" role="alert">{error}</div>}
          {success && <div className="dev-alert dev-alert-success" role="status">{success}</div>}

          <form className="dev-mod-form" onSubmit={handleCreateModerator}>
            <div className="dev-form-row">
              <div className="dev-input-group">
                <label htmlFor="mod-name">Full Name *</label>
                <input
                  id="mod-name"
                  type="text"
                  placeholder="e.g. Alex Smith"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="dev-input-group">
                <label htmlFor="mod-username">Username *</label>
                <input
                  id="mod-username"
                  type="text"
                  placeholder="e.g. alex.mod"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="dev-input-group">
              <label htmlFor="mod-email">Email Address *</label>
              <input
                id="mod-email"
                type="email"
                placeholder="e.g. alex@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="dev-form-row">
              <div className="dev-input-group">
                <label htmlFor="mod-password">Password (min 8 chars) *</label>
                <input
                  id="mod-password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <div className="dev-input-group">
                <label htmlFor="mod-confirm-password">Confirm Password *</label>
                <input
                  id="mod-confirm-password"
                  type="password"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="dev-security-notice">
              <span>⚠️</span>
              <div>
                <strong>Security Reminder:</strong> Only provision moderator accounts for trusted administrators. Moderators can approve shop applications and view user account records.
              </div>
            </div>

            <button
              type="submit"
              className="dev-btn-submit"
              disabled={loading}
            >
              {loading ? 'Creating Moderator...' : 'Create Moderator Account'}
            </button>
          </form>
        </main>
      </div>

      {/* ── Active Moderators Section ── */}
      <section className="dev-active-mods-section">
        <h2 className="dev-card-title">Active Moderators ({moderators.length})</h2>
        <div className="dev-active-mods-grid">
          {moderators.length > 0 ? (
            moderators.map((mod) => (
              <div key={mod.email} className="dev-mod-card">
                <div className="dev-mod-card-left">
                  <div className="dev-mod-avatar">
                    {mod.name?.charAt(0)?.toUpperCase() || 'M'}
                  </div>
                  <div className="dev-mod-info">
                    <h4>{mod.name || mod.username}</h4>
                    <p>{mod.email}</p>
                  </div>
                </div>
                {mod.email.toLowerCase() === user?.email?.toLowerCase() && (
                  <span className="dev-you-tag">You</span>
                )}
              </div>
            ))
          ) : (
            <div className="dev-mod-card">
              <div className="dev-mod-info">
                <h4>{user?.name || user?.username || 'Current Moderator'}</h4>
                <p>{user?.email}</p>
              </div>
              <span className="dev-you-tag">You</span>
            </div>
          )}
        </div>
      </section>
    </section>
  );
}
