import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import TopNav from '../components/TopNav';
import TurnstileWidget from '../components/TurnstileWidget';
import BipolarRating from '../components/BipolarRating';
import { mediaUrl } from '../utils/formatting';
import { saveUploadedImage, validateImageFile } from '../utils/imageDb';
import { API_BASE_URL, accountRequest } from '../utils/accountApi';
import './UserProfile.css';

const DEFAULT_SAVED_ITEMS = import.meta.env.DEV ? [
  {
    id: 'saved-1',
    category: 'Food',
    theme: 'food',
    title: 'Crispy Pork Belly',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600&auto=format&fit=crop&q=80',
    shop: "Grandma's Kitchen",
    status: 'In Stock',
  },
  {
    id: 'saved-2',
    category: 'Product',
    theme: 'product',
    title: 'Beaded Pearl Necklace',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=600&auto=format&fit=crop&q=80',
    shop: 'Artisan Crafts',
    status: 'Limited Quantity',
  },
  {
    id: 'saved-3',
    category: 'Services',
    theme: 'services',
    title: 'Acoustic Sound Studio',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=600&auto=format&fit=crop&q=80',
    shop: 'Discovery Studio',
    status: 'Available Today',
  },
] : [];

const DEFAULT_USER_POSTS = import.meta.env.DEV ? [
  {
    id: 'user-post-1',
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80',
    caption: 'Best adobo in town - savory and tender!',
    date: '3 days ago',
    rating: 5,
    likes: 14,
  },
  {
    id: 'user-post-2',
    image: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=600&auto=format&fit=crop&q=80',
    caption: 'Incredible acoustic space for creative sessions.',
    date: '1 week ago',
    rating: 5,
    likes: 22,
  },
] : [];

const INITIAL_ACTIVITY_LOGS = import.meta.env.DEV ? [
  { id: 'act-1', text: 'Authenticated session established via secure portal', time: 'Just now' },
  { id: 'act-2', text: 'Profile security check verified', time: '2 hours ago' },
  { id: 'act-3', text: 'Posted review for Crispy Pork Belly (5/5 Stars)', time: '3 days ago' },
  { id: 'act-4', text: 'Bookmarked 3 items to favorites', time: '5 days ago' },
] : [];

export default function UserProfile({ isOwnerView = false }) {
  const { user, logout, updateCurrentUser, signIn, signUp, changePassword } = useAuth();
  const navigate = useNavigate();

  // Auth form states for unauthenticated guests
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup'
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  
  // Login fields
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupName, setSignupName] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [registerAsOwner, setRegisterAsOwner] = useState(false);

  // Details editing states
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editShopName, setEditShopName] = useState('');
  const [copiedShopUrl, setCopiedShopUrl] = useState(false);

  // Profile Visibility state (Public vs Private)
  const [isProfilePublic, setIsProfilePublic] = useState(() => {
    try {
      const saved = localStorage.getItem('minimal_site_profile_public');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  // Password change modal states
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [passwordModalError, setPasswordModalError] = useState('');
  const [passwordModalSuccess, setPasswordModalSuccess] = useState('');

  // Collapsible section toggle states for organized profile layout
  const [isActivityOpen, setIsActivityOpen] = useState(false);
  const [isReviewsOpen, setIsReviewsOpen] = useState(false);
  const [isBookmarksOpen, setIsBookmarksOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(true);
  const [isSecurityOpen, setIsSecurityOpen] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [isNoteOpen, setIsNoteOpen] = useState(false);

  // MFA (TOTP 2FA) states
  const [showMfaModal, setShowMfaModal] = useState(false);
  const [mfaSetupData, setMfaSetupData] = useState(null);
  const [mfaCodeInput, setMfaCodeInput] = useState('');
  const [mfaDisablePassword, setMfaDisablePassword] = useState('');
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaAlert, setMfaAlert] = useState({ type: '', text: '' });
  const [isMfaActive, setIsMfaActive] = useState(Boolean(user?.totp_enabled));

  // GDPR / DPA Privacy Portability & Erasure states
  const [exportLoading, setExportLoading] = useState(false);
  const [exportNotice, setExportNotice] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState({ type: '', text: '' });

  // Activity log state
  const [activityLogs, setActivityLogs] = useState(() => {
    try {
      const saved = localStorage.getItem('minimal_site_activity_log');
      return saved ? JSON.parse(saved) : INITIAL_ACTIVITY_LOGS;
    } catch {
      return INITIAL_ACTIVITY_LOGS;
    }
  });

  // Avatar and Cover file input references
  const avatarInputRef = useRef(null);
  const coverInputRef = useRef(null);

  // "Note to your self" persistent state
  const [note, setNote] = useState(() => {
    try {
      const saved = localStorage.getItem('minimal_site_user_note');
      return saved !== null ? saved : 'Note to your self: Remember to claim the weekend dining reward voucher!';
    } catch {
      return 'Note to your self: Remember to claim the weekend dining reward voucher!';
    }
  });

  const [savedItems, setSavedItems] = useState(() => {
    try {
      const stored = localStorage.getItem('minimal_site_saved_posts');
      const parsedStored = stored ? JSON.parse(stored) : [];
      const storedIds = new Set(parsedStored.map((item) => item.id));
      const combined = [
        ...parsedStored,
        ...DEFAULT_SAVED_ITEMS.filter((item) => !storedIds.has(item.id)),
      ].map((item) => ({
        ...item,
        isPublic: item.isPublic !== undefined ? item.isPublic : true,
      }));
      return combined;
    } catch {
      return DEFAULT_SAVED_ITEMS.map((item) => ({ ...item, isPublic: true }));
    }
  });

  const [userPosts] = useState(DEFAULT_USER_POSTS);
  const [saveStatus, setSaveStatus] = useState('Saved');

  // Synchronize edit fields when user changes
  useEffect(() => {
    if (user) {
      setEditName(user.name || '');
      setEditPhone(user.mobile_number || user.phone || '+63 912 345 6789');
      setEditUsername(user.username || user.email?.split('@')[0] || 'member');
      setEditShopName(user.shop?.name || `${user.name || 'My'}'s Shop`);
    }
  }, [user]);

  const addActivityLog = useCallback((text) => {
    const newEntry = {
      id: `act-${Date.now()}`,
      text,
      time: 'Just now',
    };
    setActivityLogs((prev) => {
      const updated = [newEntry, ...prev.slice(0, 7)];
      try {
        localStorage.setItem('minimal_site_activity_log', JSON.stringify(updated));
      } catch {
        // Ignore
      }
      return updated;
    });
  }, []);

  const handleNoteChange = (e) => {
    const val = e.target.value;
    setNote(val);
    setSaveStatus('Saving...');
    try {
      localStorage.setItem('minimal_site_user_note', val);
      setTimeout(() => setSaveStatus('Saved'), 300);
    } catch {
      setSaveStatus('Error saving');
    }
  };

  const handleLogout = () => {
    logout();
  };

  const handleToggleVisibility = (itemId) => {
    setSavedItems((prev) => {
      const next = prev.map((item) =>
        item.id === itemId ? { ...item, isPublic: !item.isPublic } : item
      );
      try {
        localStorage.setItem('minimal_site_saved_posts', JSON.stringify(next));
      } catch {
        // fallback
      }
      return next;
    });
  };

  const handleRemoveSaved = (itemId) => {
    setSavedItems((prev) => {
      const next = prev.filter((item) => item.id !== itemId);
      try {
        localStorage.setItem('minimal_site_saved_posts', JSON.stringify(next));
      } catch {
        // fallback
      }
      return next;
    });
  };

  // Avatar upload handler
  const handleAvatarFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      validateImageFile(file);
    } catch (validationError) {
      alert(validationError.message);
      return;
    }

    try {
      const result = await saveUploadedImage(file, 'avatar');
      updateCurrentUser({
        avatar: result.url,
        profilePhoto: result.url,
        profile_logo_url: result.url,
      });
      addActivityLog('Updated profile avatar');
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result;
        updateCurrentUser({
          avatar: dataUrl,
          profilePhoto: dataUrl,
          profile_logo_url: dataUrl,
        });
        addActivityLog('Updated profile avatar');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveAvatar = () => {
    const initialGlyph = (user?.name || user?.username || 'M').charAt(0).toUpperCase();
    updateCurrentUser({
      avatar: initialGlyph,
      profilePhoto: null,
      profile_logo_url: null,
    });
    addActivityLog('Removed custom profile avatar');
  };

  // Cover banner upload handler
  const handleCoverFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      validateImageFile(file);
    } catch (validationError) {
      alert(validationError.message);
      return;
    }

    try {
      const result = await saveUploadedImage(file, 'shop_cover');
      updateCurrentUser({ coverPhoto: result.url });
      addActivityLog('Updated profile cover banner');
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result;
        updateCurrentUser({ coverPhoto: dataUrl });
        addActivityLog('Updated profile cover banner');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveCover = () => {
    updateCurrentUser({ coverPhoto: null });
    addActivityLog('Removed custom cover banner');
  };

  const shopUrl = `${window.location.origin}${window.location.pathname}#/shop/${encodeURIComponent(user?.shop?.slug || user?.id || '')}`;

  const handleCopyShopUrl = async () => {
    try {
      await navigator.clipboard?.writeText(shopUrl);
      setCopiedShopUrl(true);
      setTimeout(() => setCopiedShopUrl(false), 2000);
      addActivityLog('Copied shareable shop link to clipboard');
    } catch {
      // Ignore clipboard permission issues
    }
  };

  // Save personal details
  const handleSavePersonalDetails = (e) => {
    e.preventDefault();
    const updates = {
      name: editName.trim(),
      username: editUsername.trim().toLowerCase(),
      mobile_number: editPhone.trim(),
      phone: editPhone.trim(),
    };
    if (user?.role === 'Owner' || isOwnerView) {
      updates.shop = {
        ...(user?.shop || {}),
        name: editShopName.trim() || `${editName.trim()}'s Shop`,
      };
    }
    updateCurrentUser(updates);
    setIsEditingDetails(false);
    addActivityLog(`Updated profile details for ${editName.trim()}`);
  };

  // Password change handler
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordModalError('');
    setPasswordModalSuccess('');

    if (newPasswordInput.length < 8) {
      setPasswordModalError('New password must be at least 8 characters.');
      return;
    }

    if (newPasswordInput !== confirmPasswordInput) {
      setPasswordModalError('New passwords do not match.');
      return;
    }

    try {
      await changePassword(currentPasswordInput, newPasswordInput);
      setPasswordModalSuccess('Password successfully changed!');
      addActivityLog('Changed account password');
      setTimeout(() => {
        setShowPasswordModal(false);
        setCurrentPasswordInput('');
        setNewPasswordInput('');
        setConfirmPasswordInput('');
        setPasswordModalSuccess('');
      }, 1200);
    } catch (error) {
      setPasswordModalError(error.message || 'Unable to change password. Please try again.');
    }
  };

  // GDPR Art. 20 Data Portability Export
  const handleExportData = async () => {
    setExportLoading(true);
    setExportNotice('');
    try {
      const data = await accountRequest('/api/accounts/me/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `tastyteasy_user_data_${user?.username || 'me'}_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
      setExportNotice('âœ“ Account archive downloaded successfully.');
      addActivityLog('Exported personal data archive (GDPR Art. 20 / DPA)');
    } catch (err) {
      setExportNotice(`Export failed: ${err.message || 'Service unavailable'}`);
    } finally {
      setExportLoading(false);
    }
  };

  // GDPR Art. 17 / PH DPA Erasure Request
  const handleRequestDeletion = async (e) => {
    e.preventDefault();
    setDeleteLoading(true);
    setDeleteNotice({ type: '', text: '' });
    try {
      const res = await accountRequest('/api/accounts/me/deletion-request', {
        method: 'POST',
        body: JSON.stringify({ reason: deleteReason }),
      });
      setDeleteNotice({
        type: 'success',
        text: res.message || 'Account erasure scheduled with 14-day safety window.',
      });
      addActivityLog('Submitted account erasure request (14-day grace window)');
      setTimeout(() => {
        setShowDeleteModal(false);
        setDeleteReason('');
      }, 3500);
    } catch (err) {
      setDeleteNotice({ type: 'error', text: err.message || 'Failed to submit erasure request.' });
    } finally {
      setDeleteLoading(false);
    }
  };

  // TOTP 2FA Setup Initialization
  const handleStartMfaSetup = async () => {
    setMfaLoading(true);
    setMfaAlert({ type: '', text: '' });
    setMfaCodeInput('');
    try {
      const data = await accountRequest('/api/auth/mfa/setup', { method: 'POST' });
      setMfaSetupData(data);
      setShowMfaModal(true);
    } catch (err) {
      setMfaAlert({ type: 'error', text: err.message || 'Failed to initialize 2FA.' });
      setShowMfaModal(true);
    } finally {
      setMfaLoading(false);
    }
  };

  // TOTP 2FA Enable Confirmation
  const handleConfirmMfaEnable = async (e) => {
    e.preventDefault();
    setMfaLoading(true);
    setMfaAlert({ type: '', text: '' });
    try {
      await accountRequest('/api/auth/mfa/enable', {
        method: 'POST',
        body: JSON.stringify({ totp_code: mfaCodeInput.trim() }),
      });
      setIsMfaActive(true);
      setMfaAlert({ type: 'success', text: 'âœ“ Two-Factor Authentication is now active!' });
      addActivityLog('Enabled Two-Factor Authentication (TOTP)');
      setTimeout(() => {
        setShowMfaModal(false);
        setMfaSetupData(null);
        setMfaCodeInput('');
      }, 1500);
    } catch (err) {
      setMfaAlert({ type: 'error', text: err.message || 'Invalid verification code. Please check your authenticator app.' });
    } finally {
      setMfaLoading(false);
    }
  };

  // TOTP 2FA Disable
  const handleDisableMfa = async (e) => {
    e.preventDefault();
    setMfaLoading(true);
    setMfaAlert({ type: '', text: '' });
    try {
      await accountRequest('/api/auth/mfa/disable', {
        method: 'POST',
        body: JSON.stringify({
          totp_code: mfaCodeInput.trim(),
          password: mfaDisablePassword,
        }),
      });
      setIsMfaActive(false);
      setMfaAlert({ type: 'success', text: 'âœ“ Two-Factor Authentication disabled.' });
      addActivityLog('Disabled Two-Factor Authentication');
      setTimeout(() => {
        setShowMfaModal(false);
        setMfaCodeInput('');
        setMfaDisablePassword('');
      }, 1500);
    } catch (err) {
      setMfaAlert({ type: 'error', text: err.message || 'Failed to disable 2FA. Verify code and password.' });
    } finally {
      setMfaLoading(false);
    }
  };

  // Login handler for guests
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    if (import.meta.env.VITE_TURNSTILE_SITE_KEY && !turnstileToken) {
      setAuthError('Please complete the Cloudflare bot check before continuing.');
      return;
    }
    setAuthLoading(true);
    try {
      await signIn(loginUsername.trim(), loginPassword, turnstileToken);
    } catch (error) {
      setAuthError(error.message || 'Unable to sign in. Please try again.');
      setTurnstileToken('');
      setTurnstileResetKey((k) => k + 1);
    } finally {
      setAuthLoading(false);
      setLoginPassword('');
    }
  };

  // Sign up handler for guests
  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    const normalizedUsername = signupUsername.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{1,78}[a-z0-9]$/.test(normalizedUsername)) {
      setAuthError('Username must be 3–80 characters, start and end with a letter or number, and use only letters, numbers, dots, underscores, or hyphens.');
      return;
    }
    if (signupPassword.length < 8) {
      setAuthError('Password must be at least 8 characters.');
      return;
    }
    if (import.meta.env.VITE_TURNSTILE_SITE_KEY && !turnstileToken) {
      setAuthError('Please complete the Cloudflare bot check before continuing.');
      return;
    }

    setAuthLoading(true);
    try {
      await signUp({
        username: normalizedUsername,
        password: signupPassword,
        name: signupName.trim(),
        requestedRole: registerAsOwner ? 'Owner' : 'User',
        turnstileToken,
      });
    } catch (error) {
      setAuthError(error.message || 'Unable to create your account. Please try again.');
      setTurnstileToken('');
      setTurnstileResetKey((k) => k + 1);
    } finally {
      setAuthLoading(false);
      setSignupPassword('');
    }
  };

  // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // UNAUTHENTICATED STATE: Guest Auth Form
  // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (!user) {
    return (
      <div className="book-app-page profile-tab-page">
        {!isOwnerView && <TopNav />}
        <main className="profile-stage-auth">
          <div className="profile-auth-card">
            
            <div className="profile-auth-header">
              <div className="profile-auth-badge-icon" aria-hidden="true">
                <img src="/Icons/people.svg" alt="" style={{ width: 28, height: 28, objectFit: 'contain' }} />
              </div>
              <h1 className="profile-auth-title">
                {authMode === 'login' ? 'Sign In to Profile' : 'Join the Community'}
              </h1>
              <p className="profile-auth-sub">
                {authMode === 'login'
                  ? 'Sign in with your username and password.'
                  : 'Create an account with a username and password. No email address is needed.'}
              </p>

              {/* Segmented Auth Toggle */}
              {authMode !== 'mfa' && <div className="profile-auth-toggle-group" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'login'}
                  className={`profile-auth-toggle-btn ${authMode === 'login' ? 'active' : ''}`}
                  onClick={() => { setAuthMode('login'); setAuthError(''); }}
                >
                  Log In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'signup'}
                  className={`profile-auth-toggle-btn ${authMode === 'signup' ? 'active' : ''}`}
                  onClick={() => { setAuthMode('signup'); setAuthError(''); }}
                >
                  Create Account
                </button>
              </div>}
            </div>

            {authError && (
              <div className="profile-auth-alert profile-auth-alert--error" role="alert">
                {authError}
              </div>
            )}
            {authSuccess && (
              <div className="profile-auth-alert profile-auth-alert--success" role="status">
                {authSuccess}
              </div>
            )}

            {authMode === 'login' ? (
              /* Login Form */
              <form onSubmit={handleLoginSubmit} className="profile-auth-form">
                <label className="profile-auth-label">
                  <span className="field-label-text">Username</span>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="Your username"
                    className="profile-auth-input"
                  />
                </label>

                <label className="profile-auth-label">
                  <span className="field-label-text">Password</span>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Your password"
                    className="profile-auth-input"
                  />
                </label>

                <TurnstileWidget
                  action="login"
                  resetKey={turnstileResetKey}
                  onTokenChange={setTurnstileToken}
                />

                <button type="submit" className="profile-auth-submit-btn" disabled={authLoading}>
                  {authLoading ? 'Signing in...' : 'Sign In'}
                </button>

                <p className="profile-auth-footer-prompt">
                  Don&apos;t have an account yet?{' '}
                  <button
                    type="button"
                    className="profile-text-link"
                    onClick={() => {
                      setAuthMode('signup');
                      setAuthError('');
                      setTurnstileToken('');
                      setTurnstileResetKey((k) => k + 1);
                    }}
                  >
                    Create account
                  </button>
                </p>
              </form>
            ) : (
              /* Sign Up Form */
              <form onSubmit={handleSignupSubmit} className="profile-auth-form">
                <label className="profile-auth-label">
                  <span className="field-label-text">Username</span>
                  <input
                    type="text"
                    autoComplete="username"
                    required
                    minLength={3}
                    maxLength={80}
                    value={signupUsername}
                    onChange={(e) => setSignupUsername(e.target.value)}
                    placeholder="Choose a username"
                    className="profile-auth-input"
                  />
                </label>
                {registerAsOwner && (
                  <label className="profile-auth-label">
                    <span className="field-label-text">Shop / display name</span>
                    <input
                      type="text"
                      maxLength={160}
                      value={signupName}
                      onChange={(e) => setSignupName(e.target.value)}
                      placeholder="Your shop name"
                      className="profile-auth-input"
                    />
                  </label>
                )}
                <label className="profile-auth-label">
                  <span className="field-label-text">Password</span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="profile-auth-input"
                  />
                </label>

                <div className="profile-auth-checkbox-group">
                  <label className="profile-checkbox-label" htmlFor="profile-signup-shop">
                    <input
                      type="checkbox"
                      id="profile-signup-shop"
                      checked={registerAsOwner}
                      onChange={(e) => setRegisterAsOwner(e.target.checked)}
                      className="profile-checkbox-input"
                    />
                    <span className="profile-checkbox-text">Sign up as a Shop / Store Owner</span>
                  </label>
                  {registerAsOwner && (
                    <p className="profile-checkbox-hint">
                      Shop accounts can publish and manage listings across food, products, or services after a moderator approves them.
                    </p>
                  )}
                </div>

                <TurnstileWidget
                  action="signup"
                  resetKey={turnstileResetKey}
                  onTokenChange={setTurnstileToken}
                />

                <button type="submit" className="profile-auth-submit-btn" disabled={authLoading}>
                  {authLoading ? 'Creating account...' : 'Create Account'}
                </button>

                <p className="profile-auth-footer-prompt">
                  Already registered?{' '}
                  <button
                    type="button"
                    className="profile-text-link"
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError('');
                      setTurnstileToken('');
                      setTurnstileResetKey((k) => k + 1);
                    }}
                  >
                    Sign in here
                  </button>
                </p>
              </form>
            )}
          </div>
        </main>
      </div>
    );
  }

  // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // AUTHENTICATED STATE: Modern Card-Based Profile Dashboard
  // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const usernameDisplay = (user.name || user.username || 'MEMBER');
  const userHandle = `@${user.username || user.email?.split('@')[0] || 'member'}`;
  const hasUserEmail = !user.email?.endsWith('.invalid');
  const profileEmail = hasUserEmail ? user.email : 'Not provided (username sign-in)';
  const isOwner = user?.role === 'Owner' || isOwnerView;
  const isShopVerified = Boolean(
    user?.is_verified === true ||
    user?.isVerified === true ||
    user?.verification_status === 'Approved' ||
    user?.verification?.status === 'Approved'
  );
  const hasCustomAvatar = typeof user.avatar === 'string' && (user.avatar.startsWith('data:') || user.avatar.startsWith('http') || user.profilePhoto);

  return (
    <div className="book-app-page profile-tab-page">
      {!isOwnerView && user?.role !== 'Owner' && <TopNav />}
      <main className="profile-stage-expanded">
        <div className="profile-dashboard-container">
          
          {/* Card 1: Top Hero & Cover Banner Section */}
          <header className="profile-hero-card">
            {/* Integrated Cover Photo Banner */}
            <div
              className="profile-cover-banner"
              style={user.coverPhoto ? { backgroundImage: `url(${mediaUrl(user.coverPhoto)})` } : undefined}
            >
              <div className="profile-cover-overlay" />
              <div className="profile-cover-actions">
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handleCoverFileSelect}
                />
                <button
                  type="button"
                  className="profile-cover-action-btn"
                  onClick={() => coverInputRef.current?.click()}
                  title="Change profile cover photo"
                >
                  {user.coverPhoto ? 'Change Cover' : 'Add Cover Photo'}
                </button>
                {user.coverPhoto && (
                  <button
                    type="button"
                    className="profile-cover-action-btn secondary"
                    onClick={handleRemoveCover}
                    title="Remove custom cover photo"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="profile-hero-body">
              <div className="profile-hero-identity">
                
                {/* High-visibility avatar uploader with live preview */}
                <div className="profile-avatar-uploader-wrap">
                  <div className="profile-avatar-preview-frame">
                    {hasCustomAvatar ? (
                      <img
                        src={user.profilePhoto || user.avatar}
                        alt={usernameDisplay}
                        className="profile-avatar-preview-img"
                      />
                    ) : (
                      <span className="profile-avatar-preview-fallback">
                        {usernameDisplay.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="profile-avatar-uploader-actions">
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={handleAvatarFileSelect}
                    />
                    <button
                      type="button"
                      className="profile-upload-trigger-btn"
                      onClick={() => avatarInputRef.current?.click()}
                    >
                      Upload Photo
                    </button>
                    {hasCustomAvatar && (
                      <button
                        type="button"
                        className="profile-remove-avatar-btn"
                        onClick={handleRemoveAvatar}
                      >
                        Reset to Default
                      </button>
                    )}
                  </div>
                </div>

                <div className="profile-hero-info">
                  <div className="profile-name-row">
                    <h1 className="profile-display-name">{usernameDisplay}</h1>
                    {isOwner && (
                      <span className="detail-role-badge">Shop Owner</span>
                    )}
                    {isOwner && (
                      isShopVerified ? (
                        <span className="detail-role-badge" style={{ backgroundColor: '#ecfdf5', color: '#059669', borderColor: '#a7f3d0' }}>
                          ✓ Verified Merchant
                        </span>
                      ) : (
                        <span className="detail-role-badge" style={{ backgroundColor: '#fef3c7', color: '#b45309', borderColor: '#fde68a' }}>
                          â³ Verification Needed
                        </span>
                      )
                    )}
                  </div>
                  <p className="profile-handle-subtext">
                    {userHandle} &bull; {profileEmail}
                  </p>

                  <div className="profile-trust-rating-row">
                    <BipolarRating
                      value={5}
                      max={5}
                      size="md"
                      showScore={true}
                      showLabel={true}
                      customLabel={isOwner ? (isShopVerified ? 'Verified Merchant: Masterpiece' : 'Merchant Account: Pending Verification') : 'Community Trust: Masterpiece'}
                    />
                  </div>
                </div>
              </div>

              <div className="profile-hero-actions">
                {isOwner && (
                  <button
                    type="button"
                    className="profile-cta-btn profile-cta-btn--settings"
                    onClick={() => navigate('/owner/settings')}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                    <span>Shop Settings</span>
                  </button>
                )}

                <button
                  type="button"
                  className="profile-cta-btn profile-cta-btn--tracker"
                  onClick={() => navigate('/track')}
                >
                  <img src="/Icons/search.svg" alt="" style={{ width: 15, height: 15 }} />
                  <span>View Transaction</span>
                </button>

                <button
                  type="button"
                  className="profile-cta-btn profile-cta-btn--logout"
                  onClick={handleLogout}
                  id="profile-logout-btn"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          </header>

          {/* Shop Owner Settings Portal Banner (When Shop Owner is logged in) */}
          {isOwner && (
            <section className="profile-settings-portal-banner">
              <div className="portal-banner-text">
                <h3>Store Operations & Settings Portal</h3>
                <p>
                  Manage public visibility for Order Monitoring and Customer Terminals, customize your Staff PIN, and review the Verification Queue.
                </p>
              </div>
              <button
                type="button"
                className="portal-banner-cta-btn"
                onClick={() => navigate('/owner/settings')}
              >
                Open Settings & Access Controls &rarr;
              </button>
            </section>
          )}

          {/* Public Shareable Shop Link & Store Printable QR Poster Card (For Shop Owner) */}
          {isOwner && (
            <section className="profile-details-card" aria-labelledby="shop-share-heading">
              <div className="profile-details-header">
                <div className="profile-details-title-wrap">
                  <h2 id="shop-share-heading" className="profile-details-title">Public Shop Link & Printable Store QR Code</h2>
                </div>
                <span className="widget-badge">Merchant Tools</span>
              </div>
              <p style={{ margin: '0 0 14px', fontSize: '0.85rem', color: 'var(--color-text-muted, #57654F)', lineHeight: 1.5 }}>
                Share your unique shop link or download a print-ready PDF poster featuring your shop name and QR code to display in your physical store.
              </p>
              
              <div className="profile-shop-share-row" style={{ marginBottom: '20px' }}>
                <input
                  value={shopUrl}
                  readOnly
                  aria-label="Shareable shop link"
                  className="profile-share-input"
                />
                <button
                  type="button"
                  onClick={handleCopyShopUrl}
                  className="profile-share-copy-btn"
                >
                  {copiedShopUrl ? (
                    <>
                      <img src="/Icons/Check.svg" alt="" style={{ width: 18, height: 18, verticalAlign: 'middle', marginRight: 4 }} />
                      Copied to Clipboard!
                    </>
                  ) : (
                    'Copy Link'
                  )}
                </button>
              </div>

              {/* Printable Store QR Poster Banner */}
              <div className="store-qr-printable-box" style={{ padding: '18px', backgroundColor: '#F9F8F3', borderRadius: '12px', border: '1.5px solid #2E3825', display: 'flex', flexWrap: 'wrap', gap: '20px', alignItems: 'center' }}>
                <div style={{ backgroundColor: '#FFFFFF', padding: '10px', borderRadius: '10px', border: '1px solid #D2DBC9', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <img
                    src={`${API_BASE_URL}/api/qr/${encodeURIComponent(user.shop?.slug || user.username || 'heritagekitchen')}`}
                    alt="Shop QR Code"
                    style={{ width: 120, height: 120, objectFit: 'contain' }}
                  />
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#2E3825', marginTop: 4 }}>Store QR Code</span>
                </div>

                <div style={{ flex: 1, minWidth: '220px' }}>
                  <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: '#2E3825', fontFamily: 'var(--font-heading)' }}>
                    Printable Store Poster (PDF)
                  </h3>
                  <p style={{ margin: '0 0 14px', fontSize: '0.82rem', color: '#57654F', lineHeight: 1.4 }}>
                    Downloads an A4 printable PDF poster customized with <strong>{usernameDisplay}</strong> and your QR code. Perfect to print, frame, or display on your counter for customer scans!
                  </p>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                    <a
                      href={`${API_BASE_URL}/api/qr-pdf/${encodeURIComponent(user.shop?.slug || user.username || 'heritagekitchen')}`}
                      download
                      className="profile-cta-btn profile-cta-btn--primary"
                      style={{ backgroundColor: '#2E3825', color: '#FFF7E8', padding: '8px 14px', fontSize: '0.82rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px', borderRadius: '8px' }}
                    >
                      <img src="/Icons/Save.svg" alt="" style={{ width: 16, height: 16, filter: 'brightness(0) invert(1)' }} />
                      Download Printable PDF Poster
                    </a>
                    
                    <a
                      href={`${API_BASE_URL}/api/qr/${encodeURIComponent(user.shop?.slug || user.username || 'heritagekitchen')}`}
                      download="shop-qr.png"
                      className="profile-cta-btn"
                      style={{ backgroundColor: '#FFFFFF', color: '#2E3825', border: '1.5px solid #2E3825', padding: '8px 14px', fontSize: '0.82rem', textDecoration: 'none', borderRadius: '8px' }}
                    >
                      Download PNG
                    </a>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Card 2: Personal & Store Details Grid Card */}
          {!isOwner && (
          <section className="profile-details-card" aria-labelledby="details-heading">
            <div className="profile-details-header">
              <div className="profile-details-title-wrap">
                <img src="/Icons/store-details-header-darkgreen.svg" alt="" style={{ width: 24, height: 24, verticalAlign: 'middle' }} />
                <h2 id="details-heading" className="profile-details-title">
                  {isOwner ? 'Store & Personal Details' : 'Personal Details'}
                </h2>
              </div>
              <button
                type="button"
                className="profile-edit-toggle-btn"
                onClick={() => setIsEditingDetails((v) => !v)}
              >
                {isEditingDetails ? (
                  'Cancel Editing'
                ) : (
                  <>
                    <img src="/Icons/pencil.svg" alt="" style={{ width: 18, height: 18, verticalAlign: 'middle', marginRight: 5 }} />
                    Edit Details
                  </>
                )}
              </button>
            </div>

            {isEditingDetails ? (
              <form onSubmit={handleSavePersonalDetails}>
                <div className="profile-details-grid">
                  {isOwner && (
                    <div className="profile-detail-cell">
                      <span className="detail-label-text">Shop / Business Name</span>
                      <input
                        type="text"
                        required
                        value={editShopName}
                        onChange={(e) => setEditShopName(e.target.value)}
                        className="detail-input-field"
                        placeholder="e.g. Grandma's Kitchen"
                      />
                    </div>
                  )}

                  <div className="profile-detail-cell">
                    <span className="detail-label-text">Full Name</span>
                    <input
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="detail-input-field"
                    />
                  </div>

                  <div className="profile-detail-cell">
                    <span className="detail-label-text">Username</span>
                    <input
                      type="text"
                      required
                      value={editUsername}
                      onChange={(e) => setEditUsername(e.target.value)}
                      className="detail-input-field"
                    />
                  </div>

                  <div className="profile-detail-cell">
                    <span className="detail-label-text">Contact Phone / Mobile</span>
                    <input
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="detail-input-field"
                      placeholder="+63 912 345 6789"
                    />
                  </div>

                  <div className="profile-detail-cell">
                    <span className="detail-label-text">Email Address (Read-only)</span>
                    <div className="detail-value-box">
                      <span className="detail-value-text">{profileEmail}</span>
                      {hasUserEmail && <span className="detail-verified-shield">
                        <img src="/Icons/Check.svg" alt="" style={{ width: 16, height: 16, verticalAlign: 'middle', marginRight: 3 }} /> Verified
                      </span>}
                    </div>
                  </div>
                </div>

                <div className="profile-details-save-row">
                  <button
                    type="button"
                    className="profile-modal-btn secondary"
                    onClick={() => setIsEditingDetails(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="profile-save-details-btn">
                    Save Changes &rarr;
                  </button>
                </div>
              </form>
            ) : (
              <div className="profile-details-grid">
                {isOwner && (
                  <div className="profile-detail-cell">
                    <span className="detail-label-text">Shop / Business Name</span>
                    <div className="detail-value-box">
                      <span className="detail-value-text">{user.shop?.name || `${usernameDisplay}'s Shop`}</span>
                      <span className="detail-verified-shield">
                        <img src="/Icons/Check.svg" alt="" style={{ width: 16, height: 16, verticalAlign: 'middle', marginRight: 3 }} /> Live Store
                      </span>
                    </div>
                  </div>
                )}

                <div className="profile-detail-cell">
                  <span className="detail-label-text">{isOwner ? 'Owner Name' : 'Full Name'}</span>
                  <div className="detail-value-box">
                    <span className="detail-value-text">{user.name || 'Not set'}</span>
                  </div>
                </div>

                <div className="profile-detail-cell">
                  <span className="detail-label-text">Email</span>
                  <div className="detail-value-box">
                    <span className="detail-value-text">{profileEmail}</span>
                    {hasUserEmail && <span className="detail-verified-shield">
                      <img src="/Icons/Check.svg" alt="" style={{ width: 16, height: 16, verticalAlign: 'middle', marginRight: 3 }} /> Verified
                    </span>}
                  </div>
                </div>

                <div className="profile-detail-cell">
                  <span className="detail-label-text">Contact</span>
                  <div className="detail-value-box">
                    <span className="detail-value-text">
                      {user.mobile_number || user.phone || 'Not provided'}
                    </span>
                  </div>
                </div>

                <div className="profile-detail-cell">
                  <span className="detail-label-text">Profile Visibility</span>
                  <div className="detail-value-box profile-visibility-box" style={{ justifyContent: 'space-between', width: '100%', gap: '12px' }}>
                    <span className={`profile-visibility-badge ${isProfilePublic ? 'is-public' : 'is-private'}`}>
                      <img
                        src={isProfilePublic ? '/Icons/profile-visibility-public-dirtywhite.svg' : '/Icons/hide.svg'}
                        alt=""
                        className="profile-visibility-icon"
                      />
                      <span>{isProfilePublic ? 'Public Profile (Around You)' : 'Private Profile'}</span>
                    </span>
                    <label className="toggle-switch">
                      <input
                        type="checkbox"
                        checked={isProfilePublic}
                        aria-label="Toggle Public Profile Visibility"
                        onChange={(e) => {
                          const newValue = e.target.checked;
                          setIsProfilePublic(newValue);
                          try {
                            localStorage.setItem('minimal_site_profile_public', String(newValue));
                          } catch (err) {
                            console.error('Failed to save profile visibility preference', err);
                          }
                        }}
                      />
                      <span className="toggle-slider"></span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </section>
          )}

          {/* Quick Metrics Bar */}
          <div className="profile-metrics-bar">
            <div className="metric-pill">
              <span className="metric-num">{savedItems.length}</span>
              <span className="metric-name">Saved Items</span>
            </div>
            <div className="metric-pill">
              <span className="metric-num">{userPosts.length}</span>
              <span className="metric-name">Community Reviews</span>
            </div>
            <div className="metric-pill">
              <span className="metric-num">{activityLogs.length}</span>
              <span className="metric-name">Log Activities</span>
            </div>
            <div className="metric-pill">
              <span className="metric-num">100%</span>
              <span className="metric-name">Trust Score</span>
            </div>
          </div>

          {/* Orders are disabled until server-side ownership checks are available. */}
          <section className="profile-details-card" style={{ marginTop: '24px' }}>
            <div className="profile-details-header">
              <div className="profile-details-title-wrap">
                <img src="/Icons/order-tracking-header-darkgreen.svg" alt="" style={{ width: 24, height: 24, verticalAlign: 'middle' }} />
                <h2 className="profile-details-title">Orders and tracking</h2>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: '0.88rem', color: '#57654F', lineHeight: 1.5 }}>
              Ordering and tracking are paused during the pilot. No customer orders are being accepted or stored here.
            </p>
          </section>

          {/* Master Settings & Activity Dropdown */}
          <div className="profile-dropdown-sections">
            <section className="profile-dropdown-card profile-settings-master-card" aria-labelledby="settings-heading">
              <button
                type="button"
                className={`profile-dropdown-header master-settings-header ${isSettingsOpen ? 'open' : ''}`}
                onClick={() => setIsSettingsOpen((v) => !v)}
                aria-expanded={isSettingsOpen}
              >
                <div className="profile-dropdown-header-left">
                  <div className="profile-dropdown-icon-frame master-icon-frame" aria-hidden="true">
                    <img src="/Icons/settings-darkgreen.svg" alt="" />
                  </div>
                  <h2 id="settings-heading" className="profile-dropdown-title">Settings &amp; Preferences</h2>
                  <span className="section-count-badge">6 Options</span>
                </div>
                <img
                  src="/Icons/chevronDown.svg"
                  alt=""
                  className={`profile-dropdown-chevron-img ${isSettingsOpen ? 'open' : ''}`}
                  style={{ width: 20, height: 20, transition: 'transform 0.2s ease' }}
                />
              </button>

              {isSettingsOpen && (
                <div className="profile-dropdown-body profile-settings-nested-body">
                  <p className="section-subtext" style={{ margin: '0 0 14px' }}>
                    Manage your account security, data privacy rights, recent activity history, community feedback, and personal bookmarks.
                  </p>

                  <div className="profile-nested-dropdowns-group">
                    {/* 1. Sub-Dropdown: Account Security */}
                    <section className="profile-dropdown-card nested-card" aria-labelledby="security-sub-heading">
                      <button
                        type="button"
                        className={`profile-dropdown-header ${isSecurityOpen ? 'open' : ''}`}
                        onClick={() => setIsSecurityOpen((v) => !v)}
                        aria-expanded={isSecurityOpen}
                      >
                        <div className="profile-dropdown-header-left">
                          <div className="profile-dropdown-icon-frame" aria-hidden="true">
                            <img src="/Icons/shield.svg" alt="" />
                          </div>
                          <h3 id="security-sub-heading" className="profile-dropdown-title">Account Security</h3>
                          <span className="section-count-badge security-badge">Argon2id Hash</span>
                          {isMfaActive && <span className="section-count-badge" style={{ background: '#ecfdf5', color: '#059669', borderColor: '#a7f3d0' }}>2FA Active</span>}
                        </div>
                        <img
                          src="/Icons/chevronDown.svg"
                          alt=""
                          className={`profile-dropdown-chevron-img ${isSecurityOpen ? 'open' : ''}`}
                          style={{ width: 18, height: 18, transition: 'transform 0.2s ease' }}
                        />
                      </button>

                      {isSecurityOpen && (
                        <div className="profile-dropdown-body nested-body">
                          <p style={{ margin: '0 0 14px', fontSize: '0.88rem', color: '#57654F', lineHeight: 1.5 }}>
                            Your account is protected by salted Argon2id password hashing and session tokens.
                            Add an extra layer of protection by turning on Two-Factor Authentication (TOTP).
                          </p>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                            <button
                              type="button"
                              className="profile-edit-toggle-btn"
                              onClick={() => setShowPasswordModal(true)}
                            >
                              Change Password
                            </button>
                            <button
                              type="button"
                              className="profile-edit-toggle-btn"
                              style={{ background: isMfaActive ? '#F1F5F9' : '#2E3825', color: isMfaActive ? '#334155' : '#FFF7E8' }}
                              onClick={() => {
                                if (isMfaActive) {
                                  setShowMfaModal(true);
                                  setMfaSetupData(null);
                                } else {
                                  handleStartMfaSetup();
                                }
                              }}
                              disabled={mfaLoading}
                            >
                              {mfaLoading ? 'Loading 2FA...' : isMfaActive ? 'Disable / Manage 2FA' : 'Enable 2FA (TOTP)'}
                            </button>
                          </div>
                        </div>
                      )}
                    </section>

                    {/* 2. Sub-Dropdown: Privacy & Data Rights (GDPR & PH DPA) */}
                    <section className="profile-dropdown-card nested-card" aria-labelledby="privacy-sub-heading">
                      <button
                        type="button"
                        className={`profile-dropdown-header ${isPrivacyOpen ? 'open' : ''}`}
                        onClick={() => setIsPrivacyOpen((v) => !v)}
                        aria-expanded={isPrivacyOpen}
                      >
                        <div className="profile-dropdown-header-left">
                          <div className="profile-dropdown-icon-frame" aria-hidden="true">
                            <img src="/Icons/hide.svg" alt="" />
                          </div>
                          <h3 id="privacy-sub-heading" className="profile-dropdown-title">Privacy &amp; Data Rights</h3>
                          <span className="section-count-badge" style={{ background: '#EFF6FF', color: '#1D4ED8', borderColor: '#BFDBFE' }}>
                            GDPR &bull; PH DPA
                          </span>
                        </div>
                        <img
                          src="/Icons/chevronDown.svg"
                          alt=""
                          className={`profile-dropdown-chevron-img ${isPrivacyOpen ? 'open' : ''}`}
                          style={{ width: 18, height: 18, transition: 'transform 0.2s ease' }}
                        />
                      </button>

                      {isPrivacyOpen && (
                        <div className="profile-dropdown-body nested-body">
                          <p style={{ margin: '0 0 14px', fontSize: '0.88rem', color: '#57654F', lineHeight: 1.5 }}>
                            Under EU GDPR and the Philippine Data Privacy Act of 2012 (RA 10173), you maintain complete ownership over your data.
                            Export your full history, request erasure, or inspect our data governance policies.
                          </p>

                          {exportNotice && (
                            <div className="profile-modal-alert success" style={{ marginBottom: 12 }} role="status">
                              {exportNotice}
                            </div>
                          )}

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                            <button
                              type="button"
                              className="profile-edit-toggle-btn"
                              onClick={handleExportData}
                              disabled={exportLoading}
                              title="Download complete JSON archive of all your personal records"
                            >
                              {exportLoading ? 'Generating Export...' : 'Export My Data (JSON)'}
                            </button>

                            <button
                              type="button"
                              className="profile-edit-toggle-btn"
                              style={{ borderColor: '#FCA5A5', color: '#DC2626' }}
                              onClick={() => {
                                setDeleteNotice({ type: '', text: '' });
                                setShowDeleteModal(true);
                              }}
                              title="Submit formal request for permanent account erasure"
                            >
                               Request Account Erasure
                            </button>

                            <button
                              type="button"
                              className="profile-edit-toggle-btn"
                              onClick={() => window.dispatchEvent(new CustomEvent('open_cookie_consent_modal'))}
                            >
                              Cookie Preferences
                            </button>

                            <button
                              type="button"
                              className="profile-edit-toggle-btn"
                              onClick={() => window.dispatchEvent(new CustomEvent('open_privacy_modal'))}
                            >
                              View Privacy Policy
                            </button>
                          </div>
                        </div>
                      )}
                    </section>

                    {/* 2. Sub-Dropdown: Recent Activity Log */}
                    <section className="profile-dropdown-card nested-card" aria-labelledby="activity-log-heading">
                      <button
                        type="button"
                        className={`profile-dropdown-header ${isActivityOpen ? 'open' : ''}`}
                        onClick={() => setIsActivityOpen((v) => !v)}
                        aria-expanded={isActivityOpen}
                      >
                        <div className="profile-dropdown-header-left">
                          <div className="profile-dropdown-icon-frame" aria-hidden="true">
                            <img src="/Icons/recent-activity-header-darkgreen.svg" alt="" />
                          </div>
                          <h3 id="activity-log-heading" className="profile-dropdown-title">Recent Activity Log</h3>
                          <span className="section-count-badge">{activityLogs.length} Events</span>
                        </div>
                        <img
                          src="/Icons/chevronDown.svg"
                          alt=""
                          className={`profile-dropdown-chevron-img ${isActivityOpen ? 'open' : ''}`}
                          style={{ width: 18, height: 18, transition: 'transform 0.2s ease' }}
                        />
                      </button>

                      {isActivityOpen && (
                        <div className="profile-dropdown-body nested-body">
                          <p className="section-subtext" style={{ margin: '0 0 12px' }}>Chronological summary of your account and community events.</p>
                          <div className="activity-log-timeline">
                            {activityLogs.map((log) => (
                              <div key={log.id} className="activity-log-item">
                                <div className="activity-dot" aria-hidden="true" />
                                <div className="activity-item-content">
                                  <p className="activity-item-text">{log.text}</p>
                                  <span className="activity-item-time">{log.time}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </section>

                    {/* 3. Sub-Dropdown: My Community Reviews */}
                    <section className="profile-dropdown-card nested-card" aria-labelledby="reviews-heading">
                      <button
                        type="button"
                        className={`profile-dropdown-header ${isReviewsOpen ? 'open' : ''}`}
                        onClick={() => setIsReviewsOpen((v) => !v)}
                        aria-expanded={isReviewsOpen}
                      >
                        <div className="profile-dropdown-header-left">
                          <div className="profile-dropdown-icon-frame" aria-hidden="true">
                            <img src="/Icons/Comment.svg" alt="" />
                          </div>
                          <h3 id="reviews-heading" className="profile-dropdown-title">My Community Reviews</h3>
                          <span className="section-count-badge">{userPosts.length} Reviews</span>
                        </div>
                        <img
                          src="/Icons/chevronDown.svg"
                          alt=""
                          className={`profile-dropdown-chevron-img ${isReviewsOpen ? 'open' : ''}`}
                          style={{ width: 18, height: 18, transition: 'transform 0.2s ease' }}
                        />
                      </button>

                      {isReviewsOpen && (
                        <div className="profile-dropdown-body nested-body">
                          <p className="section-subtext" style={{ margin: '0 0 12px' }}>Recent ratings and feedback shared with local shops.</p>
                          <div className="user-activity-feed">
                            {userPosts.map((post) => (
                              <div key={post.id} className="user-activity-card">
                                <img src={post.image} alt={post.caption} className="activity-thumb" />
                                <div className="activity-details">
                                  <div className="activity-meta-line">
                                    <span className="activity-date">{post.date}</span>
                                    <span className="activity-likes">
                                      <img src="/Icons/Liked.svg" alt="" className="profile-activity-like-icon" />
                                      <span>{post.likes} likes</span>
                                    </span>
                                  </div>
                                  <p className="activity-caption">&ldquo;{post.caption}&rdquo;</p>
                                  <BipolarRating
                                    value={post.rating}
                                    max={5}
                                    size="sm"
                                    showScore={true}
                                    showLabel={true}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </section>

                    {/* 4. Sub-Dropdown: Saved Bookmarks */}
                    <section className="profile-dropdown-card nested-card" aria-labelledby="saved-heading">
                      <button
                        type="button"
                        className={`profile-dropdown-header ${isBookmarksOpen ? 'open' : ''}`}
                        onClick={() => setIsBookmarksOpen((v) => !v)}
                        aria-expanded={isBookmarksOpen}
                      >
                        <div className="profile-dropdown-header-left">
                          <div className="profile-dropdown-icon-frame" aria-hidden="true">
                            <img src="/Icons/bookmark-darkgreen.svg" alt="" />
                          </div>
                          <h3 id="saved-heading" className="profile-dropdown-title">Saved Bookmarks</h3>
                          <span className="section-count-badge">{savedItems.length} Saved</span>
                        </div>
                        <img
                          src="/Icons/chevronDown.svg"
                          alt=""
                          className={`profile-dropdown-chevron-img ${isBookmarksOpen ? 'open' : ''}`}
                          style={{ width: 18, height: 18, transition: 'transform 0.2s ease' }}
                        />
                      </button>

                      {isBookmarksOpen && (
                        <div className="profile-dropdown-body nested-body">
                          <p className="section-subtext" style={{ margin: '0 0 12px' }}>Bookmarked products, food, and services for quick access.</p>
                          {savedItems.length > 0 ? (
                            <div className="saved-items-grid">
                              {savedItems.map((item) => (
                                <article key={item.id} className={`saved-item-card theme-${item.theme || 'social'}`}>
                                  <div className="saved-item-image-wrap">
                                    <img src={item.image} alt={item.title} className="saved-item-img" />
                                    <span className="saved-item-category">{item.category}</span>
                                  </div>

                                  <div className="saved-item-body">
                                    <span className="saved-item-shop">{item.shop}</span>
                                    <h3 className="saved-item-title">{item.title}</h3>
                                    
                                    <div className="saved-item-footer">
                                      <span className="saved-item-price">{item.price}</span>
                                      <div className="saved-item-actions-row">
                                        <button
                                          type="button"
                                          className={`saved-visibility-btn ${item.isPublic !== false ? 'is-public' : 'is-private'}`}
                                          onClick={() => handleToggleVisibility(item.id)}
                                          title={item.isPublic !== false ? 'Public: visible to community' : 'Private: visible only to you'}
                                          aria-label={item.isPublic !== false ? 'Make private' : 'Make public'}
                                        >
                                          <img
                                            src={item.isPublic !== false ? '/Icons/unhide.svg' : '/Icons/hide.svg'}
                                            alt=""
                                            className="saved-visibility-icon"
                                          />
                                        </button>
                                        <button
                                          type="button"
                                          className="remove-saved-btn"
                                          onClick={() => handleRemoveSaved(item.id)}
                                          title="Remove bookmark"
                                        >
                                          Remove
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </article>
                              ))}
                            </div>
                          ) : (
                            <div className="empty-section-card">
                              <p>No saved items yet. Browse marketplace listings to bookmark your favorites!</p>
                            </div>
                          )}
                        </div>
                      )}
                    </section>

                    {/* 5. Sub-Dropdown: Note to Yourself */}
                    <section className="profile-dropdown-card nested-card" aria-labelledby="note-heading">
                      <button
                        type="button"
                        className={`profile-dropdown-header ${isNoteOpen ? 'open' : ''}`}
                        onClick={() => setIsNoteOpen((v) => !v)}
                        aria-expanded={isNoteOpen}
                      >
                        <div className="profile-dropdown-header-left">
                          <div className="profile-dropdown-icon-frame" aria-hidden="true">
                            <img src="/Icons/pencil-darkgreen.svg" alt="" />
                          </div>
                          <h3 id="note-heading" className="profile-dropdown-title">Note to Yourself</h3>
                          <span className="section-count-badge widget-save-indicator">{saveStatus}</span>
                        </div>
                        <img
                          src="/Icons/chevronDown.svg"
                          alt=""
                          className={`profile-dropdown-chevron-img ${isNoteOpen ? 'open' : ''}`}
                          style={{ width: 18, height: 18, transition: 'transform 0.2s ease' }}
                        />
                      </button>

                      {isNoteOpen && (
                        <div className="profile-dropdown-body nested-body">
                          <div className="profile-note-wrapper">
                            <textarea
                              id="user-self-note"
                              className="profile-note-input"
                              value={note}
                              onChange={handleNoteChange}
                              placeholder="Write a private note to yourself..."
                              rows={3}
                            />
                            <span className="note-hint">Automatically saved locally on this device.</span>
                          </div>
                        </div>
                      )}
                    </section>
                  </div>
                </div>
              )}
            </section>
          </div>

        </div>
      </main>

      {/* Password Change Modal */}
      {showPasswordModal && (
        <div className="profile-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pwd-modal-title">
          <div className="profile-modal-card">
            <div className="profile-modal-header">
              <h3 id="pwd-modal-title" className="profile-modal-title">Change Password</h3>
              <button
                type="button"
                className="profile-modal-close-btn"
                onClick={() => setShowPasswordModal(false)}
                aria-label="Close modal"
              >
                &times;
              </button>
            </div>

            <p className="profile-modal-desc">
              Enter your new account password. Must be at least 6 characters.
            </p>

            {passwordModalError && (
              <div className="profile-modal-alert error" role="alert">
                {passwordModalError}
              </div>
            )}
            {passwordModalSuccess && (
              <div className="profile-modal-alert success" role="status">
                {passwordModalSuccess}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="profile-modal-form">
              <label className="profile-modal-label">
                Current Password
                <input
                  type="password"
                  value={currentPasswordInput}
                  onChange={(e) => setCurrentPasswordInput(e.target.value)}
                  placeholder="········"
                  className="profile-modal-input"
                  required
                />
              </label>

              <label className="profile-modal-label">
                New Password (minimum 6 characters)
                <input
                  type="password"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="········"
                  className="profile-modal-input"
                  required
                />
              </label>

              <label className="profile-modal-label">
                Confirm New Password
                <input
                  type="password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="········"
                  className="profile-modal-input"
                  required
                />
              </label>

              <div className="profile-modal-actions">
                <button
                  type="button"
                  className="profile-modal-btn secondary"
                  onClick={() => setShowPasswordModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="profile-modal-btn primary">
                  Update Password &rarr;
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Two-Factor Authentication (TOTP) Modal */}
      {showMfaModal && (
        <div className="profile-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="mfa-modal-title">
          <div className="profile-modal-card" style={{ maxWidth: 500 }}>
            <div className="profile-modal-header">
              <h3 id="mfa-modal-title" className="profile-modal-title">
                {isMfaActive ? 'Two-Factor Authentication' : 'Setup Two-Factor Authentication (TOTP)'}
              </h3>
              <button
                type="button"
                className="profile-modal-close-btn"
                onClick={() => {
                  setShowMfaModal(false);
                  setMfaSetupData(null);
                  setMfaCodeInput('');
                  setMfaAlert({ type: '', text: '' });
                }}
                aria-label="Close modal"
              >
                &times;
              </button>
            </div>

            {mfaAlert.text && (
              <div className={`profile-modal-alert ${mfaAlert.type}`} role="alert" style={{ margin: '14px 20px 0' }}>
                {mfaAlert.text}
              </div>
            )}

            {!isMfaActive ? (
              <form onSubmit={handleConfirmMfaEnable} className="profile-modal-form" style={{ padding: '16px 20px 20px' }}>
                <p className="profile-modal-desc" style={{ margin: '0 0 12px' }}>
                  Use any standard authenticator app (Google Authenticator, Authy, Apple Keychain, or 1Password).
                  Enter the secret key below into your app:
                </p>

                {mfaSetupData?.secret_base32 && (
                  <div style={{ background: '#F4EFE2', padding: '10px 14px', borderRadius: 8, border: '1px solid #DED4BD', marginBottom: 14 }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#57654F', display: 'block' }}>MANUAL ENTRY KEY</span>
                    <code style={{ fontSize: '0.95rem', fontWeight: 700, letterSpacing: '0.08em', color: '#1F271B', wordBreak: 'break-all' }}>
                      {mfaSetupData.secret_base32}
                    </code>
                  </div>
                )}

                <label className="profile-modal-label">
                  Enter 6-Digit Code from Authenticator App
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    autoFocus
                    value={mfaCodeInput}
                    onChange={(e) => setMfaCodeInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="profile-modal-input"
                    style={{ fontSize: '1.2rem', letterSpacing: '0.2em', textAlign: 'center' }}
                    required
                  />
                </label>

                <div className="profile-modal-actions">
                  <button
                    type="button"
                    className="profile-modal-btn secondary"
                    onClick={() => setShowMfaModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="profile-modal-btn primary"
                    disabled={mfaLoading || mfaCodeInput.length !== 6}
                  >
                    {mfaLoading ? 'Verifying...' : 'Activate 2FA &rarr;'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleDisableMfa} className="profile-modal-form" style={{ padding: '16px 20px 20px' }}>
                <p className="profile-modal-desc" style={{ margin: '0 0 12px' }}>
                  Two-factor authentication is currently <strong>Active</strong>.
                  To disable it, please verify your current password and a 6-digit TOTP code.
                </p>

                <label className="profile-modal-label">
                  Account Password
                  <input
                    type="password"
                    value={mfaDisablePassword}
                    onChange={(e) => setMfaDisablePassword(e.target.value)}
                    placeholder="········"
                    className="profile-modal-input"
                    required
                  />
                </label>

                <label className="profile-modal-label">
                  Current 6-Digit TOTP Code
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={mfaCodeInput}
                    onChange={(e) => setMfaCodeInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="profile-modal-input"
                    style={{ fontSize: '1.1rem', letterSpacing: '0.15em', textAlign: 'center' }}
                    required
                  />
                </label>

                <div className="profile-modal-actions">
                  <button
                    type="button"
                    className="profile-modal-btn secondary"
                    onClick={() => setShowMfaModal(false)}
                  >
                    Keep 2FA Active
                  </button>
                  <button
                    type="submit"
                    className="profile-modal-btn primary"
                    style={{ background: '#DC2626' }}
                    disabled={mfaLoading || !mfaDisablePassword || mfaCodeInput.length !== 6}
                  >
                    {mfaLoading ? 'Processing...' : 'Disable 2FA'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Account Erasure (GDPR Art. 17 / PH DPA) Confirmation Modal */}
      {showDeleteModal && (
        <div className="profile-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="del-modal-title">
          <div className="profile-modal-card" style={{ maxWidth: 520 }}>
            <div className="profile-modal-header" style={{ background: '#7F1D1D' }}>
              <h3 id="del-modal-title" className="profile-modal-title" style={{ color: '#FEF2F2' }}>
                Request Account Erasure (Right to be Forgotten)
              </h3>
              <button
                type="button"
                className="profile-modal-close-btn"
                onClick={() => setShowDeleteModal(false)}
                aria-label="Close modal"
              >
                &times;
              </button>
            </div>

            <div style={{ padding: '16px 20px 20px' }}>
              {deleteNotice.text ? (
                <div className={`profile-modal-alert ${deleteNotice.type}`} role="status">
                  {deleteNotice.text}
                </div>
              ) : (
                <form onSubmit={handleRequestDeletion} className="profile-modal-form">
                  <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 10, padding: '12px 14px', marginBottom: 14 }}>
                    <h4 style={{ margin: '0 0 6px', color: '#991B1B', fontSize: '0.9rem' }}>Permanent Deletion Notice</h4>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: '#7F1D1D', lineHeight: 1.45 }}>
                      Under GDPR Article 17 and Philippine DPA regulations, requesting deletion will mark your account
                      for permanent erasure after a <strong>14-day safety grace period</strong>.
                      During this period, you can log in to cancel the request.
                    </p>
                  </div>

                  <label className="profile-modal-label">
                    Optional reason for leaving:
                    <textarea
                      value={deleteReason}
                      onChange={(e) => setDeleteReason(e.target.value)}
                      placeholder="Please let us know how we can improve..."
                      rows={3}
                      className="profile-modal-input"
                      style={{ resize: 'vertical' }}
                    />
                  </label>

                  <div className="profile-modal-actions" style={{ marginTop: 14 }}>
                    <button
                      type="button"
                      className="profile-modal-btn secondary"
                      onClick={() => setShowDeleteModal(false)}
                    >
                      Cancel &amp; Keep Account
                    </button>
                    <button
                      type="submit"
                      className="profile-modal-btn primary"
                      style={{ background: '#DC2626' }}
                      disabled={deleteLoading}
                    >
                      {deleteLoading ? 'Submitting...' : 'Confirm Erasure Request'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}


    </div>
  );
}

