import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './DevDashboard.css';

function maskEmail(email = '') {
  const [name, domain] = email.split('@');
  return domain ? `${name.slice(0, 1)}****@${domain}` : '******';
}

export default function DevUserAccounts({ viewType }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { accounts, accountSyncError, refreshAccounts, reviewAccount, updateAccount, removeAccount, sendWarning } = useAuth();

  const isShops = viewType === 'shops' || location.pathname === '/dev/shops';
  const isUsers = viewType === 'users' || location.pathname === '/dev/users';
  const isAll = !isShops && !isUsers;

  const [editingAccount, setEditingAccount] = useState(null);
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editShopName, setEditShopName] = useState('');
  const [removalReason, setRemovalReason] = useState('');
  const [warningReason, setWarningReason] = useState('');
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewReason, setReviewReason] = useState('');
  const [actionError, setActionError] = useState('');
  const [suggestedShops, setSuggestedShops] = useState([]);
  const [accountSearch, setAccountSearch] = useState('');
  const users = accounts.filter((account) => account.role === 'User');
  const owners = accounts.filter((account) => account.role === 'Owner');
  const searchTerm = accountSearch.trim().toLowerCase();
  const matchesAccount = (account) => !searchTerm || [
    account.name,
    account.username,
    account.email,
    account.shop?.name,
    account.approvalStatus,
  ].some((value) => String(value || '').toLowerCase().includes(searchTerm));
  const filteredUsers = users.filter(matchesAccount);
  const filteredOwners = owners.filter(matchesAccount);
  const pendingCount = [...users, ...owners].filter((account) => account.approvalStatus === 'pending').length;
  const liveEditingAccount = editingAccount && accounts.find((account) => account.email === editingAccount.email);

  const loadSuggestedShops = () => {
    try {
      const raw = localStorage.getItem('minimal_site_community_suggested_shops');
      if (raw) setSuggestedShops(JSON.parse(raw));
    } catch {
      // Continue
    }
  };

  useEffect(() => {
    refreshAccounts().catch((error) => setActionError(error.message));
    loadSuggestedShops();

    const handleSync = () => loadSuggestedShops();
    window.addEventListener('community-suggested-shop-moderated', handleSync);
    return () => window.removeEventListener('community-suggested-shop-moderated', handleSync);
  }, [refreshAccounts]);

  const handleQuickApproveShop = (shop) => {
    try {
      const raw = localStorage.getItem('minimal_site_community_suggested_shops');
      const list = raw ? JSON.parse(raw) : [];
      const updated = list.map((s) => s.id === shop.id ? { ...s, status: 'approved', reviewedAt: new Date().toISOString() } : s);
      localStorage.setItem('minimal_site_community_suggested_shops', JSON.stringify(updated));
      setSuggestedShops(updated);
      window.dispatchEvent(new CustomEvent('community-suggested-shop-moderated', { detail: { shop: { ...shop, status: 'approved' } } }));
    } catch (e) {
      console.error(e);
    }
  };

  const handleQuickDeclineShop = (shop) => {
    const reason = window.prompt(`Reason for declining shop "${shop.name}":`, 'Inaccurate address or unverified business');
    if (!reason) return;
    try {
      const raw = localStorage.getItem('minimal_site_community_suggested_shops');
      const list = raw ? JSON.parse(raw) : [];
      const updated = list.map((s) => s.id === shop.id ? { ...s, status: 'declined', declineReason: reason.trim(), reviewedAt: new Date().toISOString() } : s);
      localStorage.setItem('minimal_site_community_suggested_shops', JSON.stringify(updated));
      setSuggestedShops(updated);
      window.dispatchEvent(new CustomEvent('community-suggested-shop-moderated', { detail: { shop: { ...shop, status: 'declined', declineReason: reason } } }));
    } catch (e) {
      console.error(e);
    }
  };
  const openEdit = (account) => { setEditingAccount(account); setEditName(account.name || ''); setEditUsername(account.username || account.email); setEditShopName(account.shop?.name || ''); setRemovalReason(''); setWarningReason(''); };
  const saveEdit = async (event) => {
    event.preventDefault();
    if (!liveEditingAccount || !editName.trim() || !editUsername.trim()) return;
    try {
      const result = await updateAccount(liveEditingAccount.email, {
        name: editName.trim(),
        username: editUsername.trim(),
        ...(liveEditingAccount.role === 'Owner' ? { shop: { ...liveEditingAccount.shop, name: editShopName.trim() } } : {})
      });
      if (result?.error) setActionError(result.error);
      else setEditingAccount(null);
    } catch (error) {
      setActionError(error.message);
    }
  };
  const removeFromEdit = async () => {
    if (!liveEditingAccount || !removalReason.trim()) return;
    try {
      const result = await removeAccount(liveEditingAccount.email, removalReason.trim());
      if (result?.error) setActionError(result.error);
      else setEditingAccount(null);
    } catch (error) {
      setActionError(error.message);
    }
  };
  const warnFromEdit = async () => {
    if (!liveEditingAccount || !warningReason.trim()) return;
    try {
      const result = await sendWarning(liveEditingAccount.email, warningReason.trim());
      if (result?.error) setActionError(result.error);
      else setWarningReason('');
    } catch (error) {
      setActionError(error.message);
    }
  };
  const approveAccount = async (account) => {
    try {
      const result = await reviewAccount(account.email, 'approved');
      setActionError(result?.error || '');
    } catch (error) {
      setActionError(error.message);
    }
  };
  const declineAccount = async (event) => {
    event.preventDefault();
    if (!reviewTarget || !reviewReason.trim()) return;
    try {
      const result = await reviewAccount(reviewTarget.email, 'declined', reviewReason.trim());
      if (result?.error) {
        setActionError(result.error);
        return;
      }
      setReviewTarget(null);
      setReviewReason('');
      setActionError('');
    } catch (error) {
      setActionError(error.message);
    }
  };

  const renderAccount = (account) => {
    // Find shops suggested by this user
    const userShops = account.role === 'User' ? suggestedShops.filter(
      (s) =>
        (s.submitterEmail && account.email && s.submitterEmail.toLowerCase() === account.email.toLowerCase()) ||
        (s.suggestedBy && account.username && s.suggestedBy.toLowerCase() === account.username.toLowerCase()) ||
        (s.suggestedBy && account.name && s.suggestedBy.toLowerCase() === account.name.toLowerCase())
    ) : [];

    return (
      <article className="user-account-row" key={account.email}>
        <div>
          <h3>{account.role === 'Owner' ? account.shop?.name || account.name : account.name || 'Unnamed user'}</h3>
          <p>{maskEmail(account.email)}</p>
          {account.role === 'Owner' && (
            <>
              <small>Shop owner / {account.verification?.category || account.verification?.offering_types?.join(', ') || 'Category not submitted'}</small>
              {account.verification?.business_intro && <small>Business intro: {account.verification.business_intro}</small>}
              {account.verification?.social_media_link && <small>Social proof: {account.verification.social_media_link}</small>}
            </>
          )}
          <small>{account.approvalStatus || 'approved'} / {account.warnings?.length || 0} warnings</small>
          {account.role === 'User' && account.reviewNote && <small>Review note: {account.reviewNote}</small>}
          {account.role === 'Owner' && account.approvalStatus !== 'approved' && (
            <small>Owner application and evidence can also be reviewed on the DASHBOARD.</small>
          )}

          {/* User's Suggested Shops Section */}
          {userShops.length > 0 && (
            <div className="user-suggested-shops-container">
              <div className="user-suggested-shops-header">
                <span>🏪 User Suggested Shops ({userShops.length})</span>
                <button
                  type="button"
                  onClick={() => navigate('/dev/community?tab=shops')}
                  style={{ background: 'none', border: 'none', color: '#2E3825', fontWeight: '700', cursor: 'pointer', fontSize: '0.76rem', textDecoration: 'underline' }}
                >
                  Review in Community ➔
                </button>
              </div>
              {userShops.map((shop) => (
                <div key={shop.id} className="user-suggested-shop-item">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <strong>{shop.name}</strong>
                      <span className="dev-shop-cat-badge">{shop.category || 'Shop'}</span>
                      <span className={`application-status ${shop.status || 'pending'}`}>
                        {shop.status === 'approved' ? 'Approved & Released' : shop.status || 'pending'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                      📍 {shop.address} {shop.contact ? `| 📞 ${shop.contact}` : ''}
                    </div>
                    {shop.description && (
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-forest, #2E3825)', marginTop: '2px', fontStyle: 'italic' }}>
                        "{shop.description}"
                      </div>
                    )}
                    {shop.status === 'declined' && shop.declineReason && (
                      <div style={{ fontSize: '0.75rem', color: '#B91C1C', marginTop: '2px' }}>
                        Decline reason: {shop.declineReason}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
                    {shop.status !== 'approved' && (
                      <button
                        type="button"
                        style={{ padding: '4px 10px', fontSize: '0.75rem', background: '#047857', color: '#FFF', borderRadius: '6px', border: 'none', cursor: 'pointer' }}
                        onClick={() => handleQuickApproveShop(shop)}
                      >
                        Approve (Release)
                      </button>
                    )}
                    {shop.status !== 'declined' && (
                      <button
                        type="button"
                        className="decline-button"
                        style={{ padding: '4px 8px', fontSize: '0.75rem', borderRadius: '6px', cursor: 'pointer' }}
                        onClick={() => handleQuickDeclineShop(shop)}
                      >
                        Decline
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="owner-application-actions">
          <span className={`application-status ${account.approvalStatus || 'approved'}`}>{account.approvalStatus || 'approved'}</span>
          {account.approvalStatus !== 'approved' && <>
            <button type="button" onClick={() => approveAccount(account)}>Accept</button>
            <button type="button" className="decline-button" onClick={() => { setReviewTarget(account); setReviewReason(''); }}>Decline</button>
          </>}
          <button type="button" onClick={() => openEdit(account)}>Edit</button>
        </div>
      </article>
    );
  };

  const pageTitle = isShops
    ? 'Shop Owner Accounts'
    : isUsers
      ? 'User Accounts'
      : 'Account Reviews';

  const pageDescription = isShops
    ? 'Review and manage registered merchant and store profiles.'
    : isUsers
      ? 'Review and manage registered customer and community accounts.'
      : 'Review all registered community and shop accounts.';

  return (
    <section className="dev-dashboard">
      <div className="dev-dashboard-header">
        <div>
          <p className="eyebrow">Mod Management</p>
          <h1>{pageTitle}</h1>
          <p>{pageDescription}</p>
        </div>
        <span className="pending-count">{pendingCount} pending</span>
      </div>

      {/* ── View Navigation Tabs ── */}
      <div className="dev-view-tabs" role="tablist" aria-label="Account Views">
        <button
          type="button"
          className={`dev-tab-btn ${isUsers ? 'active' : ''}`}
          onClick={() => navigate('/dev/users')}
        >
          User Accounts ({users.length})
        </button>
        <button
          type="button"
          className={`dev-tab-btn ${isShops ? 'active' : ''}`}
          onClick={() => navigate('/dev/shops')}
        >
          Shop Owner Accounts ({owners.length})
        </button>
        <button
          type="button"
          className={`dev-tab-btn ${isAll ? 'active' : ''}`}
          onClick={() => navigate('/dev/all')}
        >
          All Accounts ({users.length + owners.length})
        </button>
      </div>

      {(actionError || accountSyncError) && <p className="account-review-error" role="alert">{actionError || accountSyncError}</p>}

      <label className="dev-search">
        Search Accounts
        <input
          type="search"
          value={accountSearch}
          onChange={(event) => setAccountSearch(event.target.value)}
          placeholder="Search by name, username, email, shop, or status..."
          aria-label="Search moderator-managed accounts"
        />
      </label>

      {(isUsers || isAll) && (
        <section className="user-accounts-section" style={{ marginTop: isUsers ? '12px' : '36px' }}>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Community access</p>
              <h2>User Accounts</h2>
            </div>
            <span>{users.length} users</span>
          </div>
          <div className="user-account-list">
            {filteredUsers.length ? filteredUsers.map(renderAccount) : <p className="empty-approval-state">{users.length ? 'No user accounts match this search.' : 'No regular user accounts yet.'}</p>}
          </div>
        </section>
      )}

      {(isShops || isAll) && (
        <section className="user-accounts-section" style={{ marginTop: isShops ? '12px' : '36px' }}>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Shop applications</p>
              <h2>Shop Owner Accounts</h2>
            </div>
            <span>{owners.length} owners</span>
          </div>
          <div className="user-account-list">
            {filteredOwners.length ? filteredOwners.map(renderAccount) : <p className="empty-approval-state">{owners.length ? 'No shop owner accounts match this search.' : 'No shop owner accounts yet.'}</p>}
          </div>
        </section>
      )}

      {liveEditingAccount && (
        <div className="decline-modal-backdrop" role="presentation">
          <form className="decline-modal edit-account-modal" onSubmit={saveEdit}>
            <p className="eyebrow">Account editor</p>
            <h2>Edit {liveEditingAccount.name}</h2>
            <label>Display name<input value={editName} onChange={(event) => setEditName(event.target.value)} required /></label>
            <label>Username<input value={editUsername} onChange={(event) => setEditUsername(event.target.value)} required /></label>
            {liveEditingAccount.role === 'Owner' && <label>Shop name<input value={editShopName} onChange={(event) => setEditShopName(event.target.value)} required /></label>}
            <div className="warning-notice">3 Warnings = Account Removal.</div>
            <label>Send Warning<textarea value={warningReason} onChange={(event) => setWarningReason(event.target.value)} placeholder="Reason for this warning" /></label>
            <button type="button" onClick={warnFromEdit}>Send Warning ({liveEditingAccount.warnings?.length || 0})</button>
            <label>Reason for Removal<textarea value={removalReason} onChange={(event) => setRemovalReason(event.target.value)} placeholder="Required to remove this account" /></label>
            <button type="button" className="decline-button" disabled={!removalReason.trim()} onClick={removeFromEdit}>Remove Account</button>
            <div className="decline-modal-actions"><button type="button" onClick={() => setEditingAccount(null)}>Close</button><button type="submit">Save changes</button></div>
          </form>
        </div>
      )}

      {reviewTarget && (
        <div className="decline-modal-backdrop" role="presentation">
          <form className="decline-modal" onSubmit={declineAccount}>
            <p className="eyebrow">Review decision</p>
            <h2>Decline {reviewTarget.role === 'Owner' ? 'shop owner' : 'user'} account?</h2>
            <p>{reviewTarget.name || reviewTarget.email}</p>
            <label>Reason for declining<textarea value={reviewReason} onChange={(event) => setReviewReason(event.target.value)} required autoFocus /></label>
            <div className="decline-modal-actions"><button type="button" onClick={() => setReviewTarget(null)}>Cancel</button><button type="submit" className="decline-button">Decline account</button></div>
          </form>
        </div>
      )}
    </section>
  );
}
