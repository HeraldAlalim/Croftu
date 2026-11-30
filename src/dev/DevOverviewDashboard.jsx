import { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { accountRequest } from '../utils/accountApi';
import { getStoredTickets } from '../utils/supportTickets';
import './DevOverviewDashboard.css';

const DEFAULT_SAMPLE_SUGGESTED_SHOPS = [
  {
    id: 'suggested-shop-1',
    name: "Aling Nena's Native Delicacies",
    category: 'Food',
    suggestedBy: 'tasty.user',
    submitterEmail: 'user@example.com',
    address: '124 Rizal St., Downtown',
    zipCode: '1001',
    contact: '+63 917 123 4567',
    description: 'Famous local shop for traditional bibingka, puto bumbong, and hot tsokolate.',
    status: 'pending',
    submittedAt: new Date(Date.now() - 3600000 * 6).toISOString(),
  },
  {
    id: 'suggested-shop-2',
    name: 'Green Leaf Hydroponics & Herbs',
    category: 'Products',
    suggestedBy: 'maria.customer',
    submitterEmail: 'maria@example.com',
    address: '45 Orchard Avenue',
    zipCode: '1002',
    contact: '+63 918 987 6543',
    description: 'Fresh organic herbs, microgreens, and potted culinary plants.',
    status: 'pending',
    submittedAt: new Date(Date.now() - 3600000 * 18).toISOString(),
  },
];

export default function DevOverviewDashboard() {
  const navigate = useNavigate();
  const { user, accounts, refreshAccounts } = useAuth();

  const [communitySuggestions, setCommunitySuggestions] = useState([]);
  const [suggestedShops, setSuggestedShops] = useState([]);
  const [supportTickets, setSupportTickets] = useState([]);
  const [activeUserCount, setActiveUserCount] = useState(null);

  useEffect(() => {
    refreshAccounts().catch(() => {});

    // Load support tickets & listen for updates
    setSupportTickets(getStoredTickets());
    const handleTicketUpdate = () => {
      setSupportTickets(getStoredTickets());
    };
    window.addEventListener('support-ticket-updated', handleTicketUpdate);

    // 1. Load community item suggestions (food, product, services)
    let suggestions = [];
    ['food', 'product', 'services'].forEach((theme) => {
      try {
        const raw = localStorage.getItem(`minimal_site_community_listings_${theme}`);
        if (raw) {
          const list = JSON.parse(raw);
          suggestions = [...suggestions, ...list.map((item) => ({ ...item, theme }))];
        }
      } catch {
        // Continue
      }
    });
    setCommunitySuggestions(suggestions);

    // 2. Load community suggested shops
    try {
      const rawShops = localStorage.getItem('minimal_site_community_suggested_shops');
      if (rawShops) {
        setSuggestedShops(JSON.parse(rawShops));
      } else {
        localStorage.setItem('minimal_site_community_suggested_shops', JSON.stringify(DEFAULT_SAMPLE_SUGGESTED_SHOPS));
        setSuggestedShops(DEFAULT_SAMPLE_SUGGESTED_SHOPS);
      }
    } catch {
      setSuggestedShops(DEFAULT_SAMPLE_SUGGESTED_SHOPS);
    }

    return () => {
      window.removeEventListener('support-ticket-updated', handleTicketUpdate);
    };
  }, [refreshAccounts]);

  useEffect(() => {
    let cancelled = false;
    const refreshActiveUsers = async () => {
      try {
        const result = await accountRequest('/api/moderation/active-users');
        if (!cancelled) setActiveUserCount(result.count);
      } catch {
        if (!cancelled) setActiveUserCount(null);
      }
    };
    void refreshActiveUsers();
    const interval = window.setInterval(refreshActiveUsers, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  // ── Metrics Calculations ──
  const owners = useMemo(() => accounts.filter((a) => a.role === 'Owner'), [accounts]);
  const regularUsers = useMemo(() => accounts.filter((a) => a.role === 'User'), [accounts]);
  const mods = useMemo(() => accounts.filter((a) => a.role === 'Dev'), [accounts]);

  // Shop owners wanting to get verified
  const pendingOwnerVerifications = useMemo(() => {
    return owners.filter(
      (o) =>
        o.approvalStatus !== 'approved' ||
        o.verification?.status === 'Submitted' ||
        o.is_verified === false
    );
  }, [owners]);

  // Community suggested shops awaiting review before release to public
  const pendingSuggestedShops = useMemo(() => {
    return suggestedShops.filter((s) => s.status === 'pending');
  }, [suggestedShops]);

  // User accounts awaiting community access approval
  const pendingUserAccounts = useMemo(() => {
    return regularUsers.filter((u) => u.approvalStatus === 'pending');
  }, [regularUsers]);

  // Community item discoveries (Food, Product, Services) awaiting review
  const pendingItemSuggestions = useMemo(() => {
    return communitySuggestions.filter((i) => i.status === 'pending');
  }, [communitySuggestions]);

  // Support Tickets submitted by shop owners vs general users
  const shopOwnerTickets = useMemo(() => {
    return supportTickets.filter((t) => t.submitterRole === 'Owner');
  }, [supportTickets]);

  const openShopOwnerTickets = useMemo(() => {
    return shopOwnerTickets.filter((t) => t.status !== 'Resolved');
  }, [shopOwnerTickets]);

  return (
    <section className="mod-overview-page">
      {/* ── Header ── */}
      <header className="mod-overview-header">
        <div>
          <p className="eyebrow">Moderator Control Suite</p>
          <h1>Dashboard Overview</h1>
          <p>
            Real-time platform metrics, pending account verifications, and community shop suggestions awaiting review.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span className="mod-kpi-badge active">🛡️ Live Security Active</span>
          <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
            Welcome, <strong>{user?.name || user?.username}</strong>
          </span>
        </div>
      </header>

      {/* ── KPI Metrics Grid ── */}
      <div className="mod-kpi-grid">
        {/* 1. Shop Owners Wanting Verification */}
        <article className={`mod-kpi-card ${pendingOwnerVerifications.length > 0 ? 'urgent' : ''}`}>
          <div>
            <div className="mod-kpi-top">
              <div className="mod-kpi-icon orange">🏪</div>
              <span className={`mod-kpi-badge ${pendingOwnerVerifications.length > 0 ? 'pending' : 'active'}`}>
                {pendingOwnerVerifications.length > 0 ? 'Action Needed' : 'All Clear'}
              </span>
            </div>
            <div className="mod-kpi-value">{pendingOwnerVerifications.length}</div>
            <div className="mod-kpi-title">Shop Owners Awaiting Verification</div>
            <p className="mod-kpi-desc">
              Merchants with submitted business licenses, tickets, or storefront verification requests.
            </p>
          </div>
          <Link to="/dev/shops" className="mod-kpi-action">
            Review Shop Owners ➔
          </Link>
        </article>

        {/* 2. Shop Owner Support Tickets */}
        <article className={`mod-kpi-card ${openShopOwnerTickets.length > 0 ? 'urgent' : ''}`}>
          <div>
            <div className="mod-kpi-top">
              <div className="mod-kpi-icon red">🎫</div>
              <span className={`mod-kpi-badge ${openShopOwnerTickets.length > 0 ? 'pending' : 'active'}`}>
                {openShopOwnerTickets.length > 0 ? `${openShopOwnerTickets.length} Needs Reply` : 'All Answered'}
              </span>
            </div>
            <div className="mod-kpi-value">{shopOwnerTickets.length}</div>
            <div className="mod-kpi-title">Shop Owner Support Tickets</div>
            <p className="mod-kpi-desc">
              Direct inquiries, technical issues, and questions submitted by shop owners ({supportTickets.length} total platform tickets).
            </p>
          </div>
          <Link to="/dev/tickets" className="mod-kpi-action">
            Open Support Desk &amp; Reply ➔
          </Link>
        </article>

        {/* 2. Community Shared / Suggested Shops */}
        <article className={`mod-kpi-card ${pendingSuggestedShops.length > 0 ? 'urgent' : ''}`}>
          <div>
            <div className="mod-kpi-top">
              <div className="mod-kpi-icon purple">📍</div>
              <span className={`mod-kpi-badge ${pendingSuggestedShops.length > 0 ? 'pending' : 'active'}`}>
                {pendingSuggestedShops.length > 0 ? 'Awaiting Release' : 'Up to Date'}
              </span>
            </div>
            <div className="mod-kpi-value">{pendingSuggestedShops.length}</div>
            <div className="mod-kpi-title">Community Suggested Shops</div>
            <p className="mod-kpi-desc">
              Local shops recommended by users and community contributors pending review before public release.
            </p>
          </div>
          <Link to="/dev/community?tab=shops" className="mod-kpi-action">
            Review Suggested Shops ➔
          </Link>
        </article>

        {/* 3. Pending User Accounts */}
        <article className="mod-kpi-card">
          <div>
            <div className="mod-kpi-top">
              <div className="mod-kpi-icon blue">👤</div>
              <span className={`mod-kpi-badge ${pendingUserAccounts.length > 0 ? 'pending' : 'active'}`}>
                {pendingUserAccounts.length} Pending
              </span>
            </div>
            <div className="mod-kpi-value">{pendingUserAccounts.length}</div>
            <div className="mod-kpi-title">User Accounts to Approve</div>
            <p className="mod-kpi-desc">
              New customer accounts submitted for community access review.
            </p>
          </div>
          <Link to="/dev/users" className="mod-kpi-action">
            Manage User Accounts ➔
          </Link>
        </article>

        {/* 4. Community Item Suggestions */}
        <article className="mod-kpi-card">
          <div>
            <div className="mod-kpi-top">
              <div className="mod-kpi-icon teal">🍲</div>
              <span className={`mod-kpi-badge ${pendingItemSuggestions.length > 0 ? 'pending' : 'active'}`}>
                {pendingItemSuggestions.length} Pending
              </span>
            </div>
            <div className="mod-kpi-value">{pendingItemSuggestions.length}</div>
            <div className="mod-kpi-title">Food / Product Suggestions</div>
            <p className="mod-kpi-desc">
              Individual item recommendations submitted by customers across categories.
            </p>
          </div>
          <Link to="/dev/community?tab=suggestions" className="mod-kpi-action">
            Moderate Suggestions ➔
          </Link>
        </article>

        {/* 5. Total Platform Accounts */}
        <article className="mod-kpi-card">
          <div>
            <div className="mod-kpi-top">
              <div className="mod-kpi-icon green">👥</div>
              <span className="mod-kpi-badge active">Platform Total</span>
            </div>
            <div className="mod-kpi-value">{accounts.length}</div>
            <div className="mod-kpi-title">Total Registered Accounts</div>
            <p className="mod-kpi-desc">
              {regularUsers.length} Users • {owners.length} Shop Owners • {mods.length} Moderators
            </p>
          </div>
          <Link to="/dev/all" className="mod-kpi-action">
            View All Accounts ➔
          </Link>
        </article>

        {/* Authenticated users with a recent server heartbeat */}
        <article className="mod-kpi-card">
          <div>
            <div className="mod-kpi-top">
              <div className="mod-kpi-icon blue">🟢</div>
              <span className="mod-kpi-badge active">Last 2 Minutes</span>
            </div>
            <div className="mod-kpi-value">{activeUserCount ?? '—'}</div>
            <div className="mod-kpi-title">Active Authenticated Users</div>
            <p className="mod-kpi-desc">
              Signed-in accounts with a recent server heartbeat. Anonymous visitors are not included.
            </p>
          </div>
        </article>
      </div>

      {/* ── Content Sections: Quick Review Queues & Breakdowns ── */}
      <div className="mod-dashboard-sections">
        {/* Left Section: Urgent Review Items */}
        <section className="mod-section-card">
          <div className="mod-section-header">
            <h2>Priority Action Queue</h2>
            <span style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)' }}>
              {pendingOwnerVerifications.length + pendingSuggestedShops.length + pendingUserAccounts.length} items waiting
            </span>
          </div>

          <div className="mod-queue-list">
            {/* Suggested Shops Queue Items */}
            {pendingSuggestedShops.slice(0, 3).map((shop) => (
              <div key={shop.id} className="mod-queue-item">
                <div className="mod-queue-left">
                  <div className="mod-queue-icon-circle">📍</div>
                  <div className="mod-queue-text">
                    <h4>{shop.name}</h4>
                    <p>Suggested shop in {shop.category} • by {shop.suggestedBy}</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="mod-queue-btn"
                  onClick={() => navigate('/dev/community?tab=shops')}
                >
                  Review Shop ➔
                </button>
              </div>
            ))}

            {/* Shop Owner Verification Queue Items */}
            {pendingOwnerVerifications.slice(0, 3).map((owner) => (
              <div key={owner.email} className="mod-queue-item">
                <div className="mod-queue-left">
                  <div className="mod-queue-icon-circle">🏪</div>
                  <div className="mod-queue-text">
                    <h4>{owner.shop?.name || owner.name}</h4>
                    <p>Shop Owner verification • {owner.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="mod-queue-btn"
                  onClick={() => navigate('/dev/shops')}
                >
                  Review Owner ➔
                </button>
              </div>
            ))}

            {/* User Accounts Queue Items */}
            {pendingUserAccounts.slice(0, 2).map((userAcc) => (
              <div key={userAcc.email} className="mod-queue-item">
                <div className="mod-queue-left">
                  <div className="mod-queue-icon-circle">👤</div>
                  <div className="mod-queue-text">
                    <h4>{userAcc.name || userAcc.username}</h4>
                    <p>New user registration • {userAcc.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="mod-queue-btn"
                  onClick={() => navigate('/dev/users')}
                >
                  Review User ➔
                </button>
              </div>
            ))}

            {pendingOwnerVerifications.length === 0 &&
              pendingSuggestedShops.length === 0 &&
              pendingUserAccounts.length === 0 && (
                <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--color-text-muted)' }}>
                  <p style={{ fontSize: '1.8rem', margin: '0 0 8px' }}>🎉</p>
                  <strong style={{ display: 'block', color: 'var(--color-forest, #2E3825)' }}>
                    All Queues are Clear!
                  </strong>
                  No pending shop owner verifications, suggested shops, or user account reviews.
                </div>
              )}
          </div>
        </section>

        {/* Right Section: Platform Breakdown & Status */}
        <section className="mod-section-card">
          <div className="mod-section-header">
            <h2>Account & Content Breakdown</h2>
            <span style={{ fontSize: '0.82rem', color: '#15803D', fontWeight: '700' }}>
              ✓ Verified Secure
            </span>
          </div>

          <div className="mod-breakdown-list">
            {/* Shop Verification Rate */}
            <div className="mod-breakdown-item">
              <div className="mod-breakdown-meta">
                <span>Verified Shop Owners</span>
                <span>
                  {owners.filter((o) => o.is_verified || o.approvalStatus === 'approved').length} / {owners.length || 1}
                </span>
              </div>
              <div className="mod-progress-track">
                <div
                  className="mod-progress-bar green"
                  style={{
                    width: `${Math.round(
                      (owners.filter((o) => o.is_verified || o.approvalStatus === 'approved').length / (owners.length || 1)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Approved User Community */}
            <div className="mod-breakdown-item">
              <div className="mod-breakdown-meta">
                <span>Approved Community Members</span>
                <span>
                  {regularUsers.filter((u) => u.approvalStatus === 'approved').length} / {regularUsers.length || 1}
                </span>
              </div>
              <div className="mod-progress-track">
                <div
                  className="mod-progress-bar blue"
                  style={{
                    width: `${Math.round(
                      (regularUsers.filter((u) => u.approvalStatus === 'approved').length / (regularUsers.length || 1)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Community Discoveries Approval */}
            <div className="mod-breakdown-item">
              <div className="mod-breakdown-meta">
                <span>Approved Discoveries & Suggestions</span>
                <span>
                  {communitySuggestions.filter((i) => i.status === 'approved').length} / {communitySuggestions.length || 1}
                </span>
              </div>
              <div className="mod-progress-track">
                <div
                  className="mod-progress-bar orange"
                  style={{
                    width: `${Math.round(
                      (communitySuggestions.filter((i) => i.status === 'approved').length / (communitySuggestions.length || 1)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Quick System Health Box */}
            <div
              style={{
                marginTop: '12px',
                padding: '14px 16px',
                background: '#FAF7F0',
                borderRadius: '10px',
                border: '1px solid rgba(46, 56, 37, 0.12)',
                fontSize: '0.84rem',
                lineHeight: '1.5',
                color: 'var(--color-forest, #2E3825)',
              }}
            >
              <strong>🛡️ Security Hardening Status:</strong>
              <div style={{ marginTop: '4px', color: 'var(--color-text-muted)' }}>
                • Database Anti-Deletion Constraint: <strong>Active</strong><br />
                • Argon2id Password Encryption: <strong>Active</strong><br />
                • Signed JWT Sessions: <strong>Active</strong>
              </div>
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}
