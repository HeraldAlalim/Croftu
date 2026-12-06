import { useState, useCallback } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import TopNav from '../components/TopNav';
import TurnstileWidget from '../components/TurnstileWidget';
import './Auth.css';

export default function Auth({ initialMode = 'login' }) {
  const { signIn, signUp, logout, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const requestedOwner = useCallback(() => location.state?.requestedRole === 'Owner', [location.state?.requestedRole]);

  const [mode, setMode] = useState(initialMode === 'signup' ? 'signup' : 'login');
  const [username, setUsername] = useState(() => location.state?.username || '');
  const [password, setPassword] = useState('');
  const [shopName, setShopName] = useState(() => location.state?.name || '');
  const [asOwner, setAsOwner] = useState(requestedOwner);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showOwnerTutorial, setShowOwnerTutorial] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccessMsg('');
    const cleanUsername = username.trim();

    if (mode === 'signup') {
      const normalized = cleanUsername.toLowerCase();
      if (!/^[a-z0-9][a-z0-9._-]{1,78}[a-z0-9]$/.test(normalized)) {
        setError('Username must be 3–80 characters, start and end with a letter or number, and use only letters, numbers, dots, underscores, or hyphens.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
    } else if (!cleanUsername || !password) {
      setError('Enter your username and password.');
      return;
    }

    if (import.meta.env.VITE_TURNSTILE_SITE_KEY && !turnstileToken) {
      setError('Please complete the Cloudflare bot check before continuing.');
      return;
    }

    setLoading(true);
    try {
      const account = mode === 'signup'
        ? await signUp({
          username: cleanUsername.toLowerCase(),
          password,
          name: shopName.trim(),
          requestedRole: asOwner ? 'Owner' : 'User',
          turnstileToken,
        })
        : await signIn(cleanUsername, password, turnstileToken);
      setSuccessMsg(account.approvalStatus === 'approved'
        ? 'Welcome back!'
        : 'Signed in. Your account is awaiting moderator review.');
      if (mode === 'signup' && account.role === 'Owner') {
        setShowOwnerTutorial(true);
      }
      const returnTo = location.state?.returnTo;
      const ownerSignup = mode === 'signup' && account.role === 'Owner';
      if (!ownerSignup) {
        if (typeof returnTo === 'string' && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
          navigate(returnTo, { replace: true });
        } else if (account.role === 'Owner') {
          navigate('/owner/dashboard', { replace: true });
        } else if (account.role === 'Dev') {
          navigate('/dev', { replace: true });
        } else {
          navigate('/', { replace: true });
        }
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
      setTurnstileToken('');
      setTurnstileResetKey((k) => k + 1);
    } finally {
      setLoading(false);
      setPassword('');
    }
  };

  const handleSignOut = () => {
    logout();
    setError('');
    setSuccessMsg('');
  };

  return (
    <div className="book-app-page auth-book-page">
      {user?.role !== 'Owner' && user?.role !== 'Dev' && <TopNav />}
      <div className="auth-page-container">
        <div className="auth-card">
          <div className="auth-glow" aria-hidden="true" />

          {error && (
            <div className="auth-alert error">
              <span>{error}</span>
              <button type="button" onClick={() => setError('')} className="alert-close-btn">×</button>
            </div>
          )}
          {successMsg && (
            <div className="auth-alert success">
              <span>{successMsg}</span>
              <button type="button" onClick={() => setSuccessMsg('')} className="alert-close-btn">×</button>
            </div>
          )}

          {!user ? (
            <>
              <div className="auth-header">
                <h1 className="auth-title">{mode === 'signup' ? 'Join TastyTeasy' : 'Welcome to TastyTeasy'}</h1>
                <p className="auth-subtitle">
                  {mode === 'signup'
                    ? 'Create an account with a username and password. No email address is needed.'
                    : 'Sign in with your username and password.'}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="auth-form">
                <div className="auth-input-group">
                  <label htmlFor="auth-username">Username</label>
                  <input
                    id="auth-username"
                    type="text"
                    autoComplete="username"
                    placeholder={mode === 'signup' ? 'Choose a username' : 'Your username'}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={loading}
                    maxLength={80}
                    required
                  />
                </div>

                {mode === 'signup' && asOwner && (
                  <div className="auth-input-group">
                    <label htmlFor="auth-shopname">Shop / display name</label>
                    <input
                      id="auth-shopname"
                      type="text"
                      placeholder="Your shop name"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      disabled={loading}
                      maxLength={160}
                    />
                  </div>
                )}

                <div className="auth-input-group">
                  <label htmlFor="auth-password">Password</label>
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    minLength={mode === 'signup' ? 8 : undefined}
                    maxLength={128}
                    required
                  />
                </div>

                {mode === 'signup' && (
                  <label className="auth-checkbox-row" htmlFor="auth-owner">
                    <input
                      id="auth-owner"
                      type="checkbox"
                      checked={asOwner}
                      onChange={(e) => setAsOwner(e.target.checked)}
                      disabled={loading}
                    />
                    <span>Sign up as a Shop / Store Owner (requires moderator approval)</span>
                  </label>
                )}

                <TurnstileWidget
                  action={mode === 'signup' ? 'signup' : 'login'}
                  resetKey={turnstileResetKey}
                  onTokenChange={setTurnstileToken}
                />

                <button id="auth-submit-btn" type="submit" className="auth-submit-btn" disabled={loading}>
                  {loading
                    ? (mode === 'signup' ? 'Creating account...' : 'Signing in...')
                    : (mode === 'signup' ? 'Create Account' : 'Sign In')}
                </button>

                <button
                  type="button"
                  className="auth-link-text-btn"
                  onClick={() => {
                    setMode(mode === 'signup' ? 'login' : 'signup');
                    setError('');
                    setTurnstileToken('');
                    setTurnstileResetKey((k) => k + 1);
                  }}
                  disabled={loading}
                >
                  {mode === 'signup' ? 'Already registered? Sign in' : "Don't have an account? Create one"}
                </button>
              </form>
            </>
          ) : (
            <div className="auth-logged-in-box">
              <div className="auth-user-badge">
                <span className="user-avatar-large">
                  {(typeof user.avatar === 'string' && user.avatar.length <= 2 ? user.avatar : (user.name || user.username || 'U')[0]).toUpperCase()}
                </span>
                <h2>Welcome, {user.name || user.username}</h2>
                <p className="user-email-text">@{user.username}</p>
              </div>

              <div className="auth-actions-row">
                <Link to="/" className="auth-btn-primary">Return to Home</Link>
                <button type="button" onClick={handleSignOut} className="auth-btn-secondary">
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      {showOwnerTutorial && (
        <div className="auth-tutorial-backdrop" role="presentation">
          <section className="auth-tutorial-card" role="dialog" aria-modal="true" aria-labelledby="owner-tutorial-title">
            <p className="auth-badge">Shop Owner Quick Start</p>
            <h2 id="owner-tutorial-title">Your shop account is ready</h2>
            <p>
              {user?.approvalStatus === 'approved'
                ? 'Here are the first places to explore in your owner dashboard.'
                : 'Your account is awaiting moderator approval. While you wait, here is what you can do next.'}
            </p>
            <ol>
              <li><strong>Complete your shop details</strong> in Settings so customers can recognize your business.</li>
              <li><strong>Add products or services</strong> under Shop and upload clear, square product photos.</li>
              <li><strong>Track incoming orders</strong> in Order Monitoring once your store is active.</li>
            </ol>
            <button type="button" className="auth-submit-btn" onClick={() => setShowOwnerTutorial(false)}>
              Got it
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
