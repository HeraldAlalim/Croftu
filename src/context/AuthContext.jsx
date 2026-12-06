/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { accountRequest, publicAccountRequest } from '../utils/accountApi';

const AuthContext = createContext(null);

function normalizeAccount(account) {
  if (!account) return account;
  const role = account.role || 'User';
  const accountIdentifier = account.email || account.id;
  return {
    ...account,
    email: accountIdentifier,
    username: account.username || accountIdentifier,
    is_verified: account.is_verified === true || account.verification?.status === 'Approved',
    role,
    approvalStatus: account.approvalStatus || 'approved',
    placesVisited: account.placesVisited || [],
    warnings: account.warnings || [],
    deletedAt: account.deletedAt || null,
    // Always preserve existing shop & offerings — never reset to empty
    shop: account.shop
      ? {
          ...account.shop,
          offerings: Array.isArray(account.shop.offerings) ? account.shop.offerings : []
        }
      : role === 'Owner' ? { name: `${account.name || accountIdentifier?.split('@')[0] || 'Owner'}'s Shop`, offerings: [] } : null,
    ownerApplication: account.ownerApplication || {
      proofImages: [],
      socialLinks: [],
      startDateComment: '',
      rejectionReason: ''
    }
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [accountReady, setAccountReady] = useState(false);
  const [accountSyncError, setAccountSyncError] = useState('');
  const accountsRef = useRef(accounts);
  const userRef = useRef(user);
  useEffect(() => { accountsRef.current = accounts; }, [accounts]);
  useEffect(() => { userRef.current = user; }, [user]);

  useEffect(() => {
    try {
      localStorage.removeItem('minimal_site_user');
      localStorage.removeItem('minimal_site_accounts');
    } catch (error) {
      console.warn('Could not clear cached account data from this browser:', error);
    }
  }, []);

  /**
   * Keep account data in memory; the server-issued HttpOnly cookie restores the session.
   */
  const commit = useCallback((nextUser, accountUpdater) => {
    setUser(nextUser);
    setAccounts((current) => {
      return typeof accountUpdater === 'function' ? accountUpdater(current) : accountUpdater;
    });
  }, []);

  // Applies a server-authenticated account (login, registration or session restore) to local state.
  const applyAccount = useCallback(async (serverAccount) => {
    const newUser = normalizeAccount(serverAccount);
    commit(newUser, (currentAccounts) => [
      ...currentAccounts.filter((account) => account.email.toLowerCase() !== newUser.email.toLowerCase()),
      newUser,
    ]);
    setAccountReady(true);
    setAccountSyncError('');
    try {
      const remoteAccounts = newUser.role === 'Dev'
        ? await accountRequest('/api/moderation/accounts')
        : await publicAccountRequest('/api/accounts/public');
      const refreshedAccounts = (Array.isArray(remoteAccounts) ? remoteAccounts : []).filter(Boolean).map(normalizeAccount);
      setAccounts([
        ...refreshedAccounts.filter((account) => account.email.toLowerCase() !== newUser.email.toLowerCase()),
        newUser,
      ]);
    } catch (error) {
      setAccountSyncError(error.message);
    }
    return newUser;
  }, [commit]);

  const signIn = useCallback(async (username, password, turnstileToken = '') => {
    const account = await publicAccountRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        username,
        password,
        ...(turnstileToken ? { turnstileToken } : {}),
      }),
    });
    return applyAccount(account);
  }, [applyAccount]);

  const signUp = useCallback(async ({ username, password, name = '', requestedRole = 'User', turnstileToken = '' }) => {
    const account = await publicAccountRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        username,
        password,
        name,
        requested_role: requestedRole,
        ...(turnstileToken ? { turnstileToken } : {}),
      }),
    });
    return applyAccount(account);
  }, [applyAccount]);

  const changePassword = useCallback(async (currentPassword, newPassword) => {
    const result = await accountRequest('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    });
    setUser(null);
    setAccountReady(true);
    return result;
  }, []);

  const replaceAccount = (updatedAccount) => {
    setAccounts((currentAccounts) => currentAccounts.map((account) => (
      account.email.toLowerCase() === updatedAccount.email.toLowerCase() ? updatedAccount : account
    )));
    setUser((currentUser) => (
      currentUser?.email.toLowerCase() === updatedAccount.email.toLowerCase() ? updatedAccount : currentUser
    ));
  };

  const refreshAccounts = useCallback(async () => {
    const remoteAccounts = user?.role === 'Dev'
      ? await accountRequest('/api/moderation/accounts')
      : await publicAccountRequest('/api/accounts/public');
    const normalized = (Array.isArray(remoteAccounts) ? remoteAccounts : []).filter(Boolean).map(normalizeAccount);
    setAccounts(user?.role === 'Dev'
      ? normalized
      : [
          ...accountsRef.current.filter((account) => account.role !== 'Owner'),
          ...normalized,
        ]);
    return normalized;
  }, [user?.role]);

  const reviewAccount = async (email, status, reason = '') => {
    try {
      const updatedAccount = normalizeAccount(await accountRequest(
        `/api/moderation/accounts/${encodeURIComponent(email)}/review`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status, reason }),
        }
      ));
      replaceAccount(updatedAccount);
      setAccountSyncError('');
      return updatedAccount;
    } catch (error) {
      setAccountSyncError(error.message);
      return { error: error.message };
    }
  };

  const approveOwner = (email) => reviewAccount(email, 'approved');
  const declineOwner = (email, reason) => reviewAccount(email, 'declined', reason);

  const updateAccount = async (email, updates) => {
    const currentAccount = accountsRef.current.find((account) => account.email.toLowerCase() === email.toLowerCase());
    if (!currentAccount) return { error: 'Account not found.' };
    const nextUsername = updates.username === undefined ? currentAccount.username || currentAccount.email : String(updates.username).trim();
    if (!nextUsername) return { error: 'Username is required.' };
    if (accountsRef.current.some((account) => account.email.toLowerCase() !== email.toLowerCase() && String(account.username || account.email).toLowerCase() === nextUsername.toLowerCase())) {
      return { error: 'That username is already in use.' };
    }
    const updatedAccount = { ...currentAccount, ...updates, username: nextUsername };
    try {
      const persistedAccount = await accountRequest(
        `/api/moderation/accounts/${encodeURIComponent(email)}`,
        { method: 'PUT', body: JSON.stringify({ account_data: updatedAccount }) }
      );
      const normalizedAccount = normalizeAccount(persistedAccount);
      replaceAccount(normalizedAccount);
      setAccountSyncError('');
      return { account: normalizedAccount };
    } catch (error) {
      setAccountSyncError(error.message);
      return { error: error.message };
    }
  };

  const createModeratorAccount = async ({ name, username, email, password }) => {
    try {
      const persisted = await accountRequest('/api/moderation/create-moderator', {
        method: 'POST',
        body: JSON.stringify({ name, username, email, password }),
      });
      const normalized = normalizeAccount(persisted);
      replaceAccount(normalized);
      setAccountSyncError('');
      return { success: true, account: normalized };
    } catch (error) {
      setAccountSyncError(error.message);
      return { error: error.message };
    }
  };

  const softDeleteOwner = (email, reason = '') => {
    const account = accountsRef.current.find((item) => item.email.toLowerCase() === email.toLowerCase());
    return account ? updateAccount(email, { deletedAt: new Date().toISOString(), deletionReason: reason }) : { error: 'Account not found.' };
  };

  const restoreAccount = (email) => {
    return updateAccount(email, { deletedAt: null, deletionReason: '' });
  };

  const removeAccount = (email, reason = '') => {
    if (email === user?.email) return;
    return softDeleteOwner(email, reason.trim());
  };

  const sendWarning = async (email, reason) => {
    const account = accountsRef.current.find((item) => item.email.toLowerCase() === email.toLowerCase());
    if (!account) return { error: 'Account not found.' };
    const warning = { reason, createdAt: new Date().toLocaleDateString() };
    return updateAccount(email, { warnings: [...(account.warnings || []), warning] });
  };

  const updateOwnerApplication = (applicationUpdates) => {
    if (!user || user.role !== 'Owner') return;
    updateCurrentUser({
      approvalStatus: user.approvalStatus === 'declined' ? 'pending' : user.approvalStatus,
      ownerApplication: { ...user.ownerApplication, ...applicationUpdates, rejectionReason: '' }
    });
  };

  const updateOwnerVerification = (verification) => {
    // Use verification_images (from the form) or verification_photos (already base64 strings)
    const images = Array.isArray(verification.verification_images)
      ? verification.verification_images.map((img) => img.data || img)
      : Array.isArray(verification.verification_photos)
        ? verification.verification_photos
        : [];
    updateOwnerProfile({
      verification,
      ownerApplication: {
        ...user.ownerApplication,
        proofImages: images
      }
    });
  };

  const addCategoryRequest = (message) => {
    if (!user || user.role !== 'Owner') return;
    updateOwnerProfile({
      categoryRequests: [
        ...(user.categoryRequests || []),
        { id: crypto.randomUUID(), message, status: 'Submitted', createdAt: new Date().toLocaleDateString() }
      ]
    });
  };

  const updateOwnerProfile = (profileUpdates) => {
    updateCurrentUser(profileUpdates);
  };

  const updateCurrentUser = (updates) => {
    if (!user) return Promise.resolve({ error: 'Sign in to update your account.' });
    const updatedUser = { ...user, ...updates };
    commit(updatedUser, (currentAccounts) =>
      currentAccounts.map((account) =>
        account.email === user.email ? updatedUser : account
      )
    );
    return accountRequest('/api/accounts/me', {
      method: 'PATCH',
      body: JSON.stringify({ account_data: updatedUser }),
    }).then((synced) => {
      const normalized = normalizeAccount(synced);
      commit(normalized, (currentAccounts) => currentAccounts.map((account) => (
        account.email.toLowerCase() === normalized.email.toLowerCase() ? normalized : account
      )));
      setAccountSyncError('');
      return { account: normalized };
    }).catch((error) => {
      setAccountSyncError(error.message);
      return { error: error.message };
    });
  };

  const addVisitedPlace = (place) => {
    updateCurrentUser({ placesVisited: [...(user?.placesVisited || []), place] });
  };

  const removeVisitedPlace = (placeId) => {
    updateCurrentUser({
      placesVisited: (user?.placesVisited || []).filter((place) => place.id !== placeId)
    });
  };

  const saveOffering = (offering) => {
    const isAuthorized = user?.role === 'Owner' || user?.role === 'Dev' || user?.approvalStatus === 'approved' || user?.applicationStatus === 'APPROVED' || user?.applicationStatus === 'ACCEPTED';
    if (!isAuthorized) return;
    const currentShop = user?.shop || { name: `${user?.name || 'My'}'s Shop`, offerings: [] };
    const offerings = Array.isArray(currentShop.offerings) ? currentShop.offerings : [];
    const savedOffering = offerings.some((item) => item.id === offering.id)
      ? offerings.map((item) => (item.id === offering.id ? { ...item, ...offering } : item))
      : [...offerings, { ...offering, id: offering.id || crypto.randomUUID() }];
    updateCurrentUser({ shop: { ...currentShop, offerings: savedOffering } });
  };

  const deleteOffering = (offeringId) => {
    const isAuthorized = user?.role === 'Owner' || user?.role === 'Dev' || user?.approvalStatus === 'approved' || user?.applicationStatus === 'APPROVED' || user?.applicationStatus === 'ACCEPTED';
    if (!isAuthorized) return;
    const currentShop = user?.shop || { name: `${user?.name || 'My'}'s Shop`, offerings: [] };
    const offerings = Array.isArray(currentShop.offerings) ? currentShop.offerings : [];
    updateCurrentUser({
      shop: {
        ...currentShop,
        offerings: offerings.filter((item) => item.id !== offeringId),
      },
    });
  };

  const logout = () => {
    try {
      const keysToClear = [
        'minimal_site_activity_log',
        'minimal_site_user_note',
        'minimal_site_saved_posts',
        'minimal_site_profile_public',
        'tt_shop_settings',
        'tt_unlocked_pages',
        'support_tickets_v1',
      ];
      keysToClear.forEach((k) => localStorage.removeItem(k));
      // Flush any user-prefixed keys (e.g. tt_*)
      const allKeys = Object.keys(localStorage);
      for (const k of allKeys) {
        if (k.startsWith('tt_user_') || k.startsWith('minimal_site_user_')) {
          localStorage.removeItem(k);
        }
      }
      sessionStorage.clear();
    } catch {
      // Storage unavailable or restricted
    }
    setUser(null);
    setAccounts((currentAccounts) => currentAccounts.filter((account) => (
      account && account.role === 'Owner' && account.approvalStatus === 'approved' && !account.deletedAt
    )));
    setAccountReady(true);
    void publicAccountRequest('/api/auth/logout', { method: 'POST' }).catch((error) => {
      setAccountSyncError(`Could not sign out: ${error.message}`);
    });
  };

  // Restore the session from the server-issued HttpOnly cookie on page load.
  useEffect(() => {
    let cancelled = false;
    accountRequest('/api/auth/me').then((account) => {
      if (!cancelled && account && typeof account === 'object') void applyAccount(account);
    }).catch(() => {
      if (cancelled) return;
      setUser(null);
      setAccounts((currentAccounts) => currentAccounts.filter((account) => (
        account && account.role === 'Owner' && account.approvalStatus === 'approved' && !account.deletedAt
      )));
      setAccountReady(true);
    });
    return () => { cancelled = true; };
  }, [applyAccount]);

  useEffect(() => {
    if (!user?.email) return undefined;
    const sendHeartbeat = () => {
      void accountRequest('/api/auth/heartbeat', { method: 'POST' }).catch(() => undefined);
    };
    sendHeartbeat();
    const interval = window.setInterval(sendHeartbeat, 45_000);
    return () => {
      window.clearInterval(interval);
    };
  }, [user?.email]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#/connect')) {
      return;
    }
    void publicAccountRequest('/api/accounts/public').then((remoteAccounts) => {
      const publicOwners = (Array.isArray(remoteAccounts) ? remoteAccounts : []).filter(Boolean).map(normalizeAccount);
      setAccounts((currentAccounts) => userRef.current?.role === 'Dev'
        ? currentAccounts
        : [
            ...currentAccounts.filter((account) => account.role !== 'Owner'),
            ...publicOwners,
          ]);
    }).catch((error) => {
      console.error('Failed to load approved shop accounts:', error);
    });
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      accounts: accounts.filter((account) => account && !account.deletedAt),
      trashAccounts: accounts.filter((account) => account && account.deletedAt),
      accountReady,
      accountSyncError,
      signIn,
      signUp,
      changePassword,
      logout,
      refreshAccounts,
      reviewAccount,
      createModeratorAccount,
      approveOwner,
      declineOwner,
      updateAccount,
      removeAccount,
      sendWarning,
      softDeleteOwner,
      restoreAccount,
      updateOwnerApplication,
      updateOwnerVerification,
      addCategoryRequest,
      updateOwnerProfile,
      updateCurrentUser,
      addVisitedPlace,
      removeVisitedPlace,
      saveOffering,
      deleteOffering,
      isAuthenticated: !!user,
      isOwner: user?.role === 'Owner' && user?.approvalStatus === 'approved',
      isDev: user?.role === 'Dev'
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
