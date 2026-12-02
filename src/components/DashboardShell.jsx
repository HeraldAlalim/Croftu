import { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useShopSettings } from '../context/ShopSettingsContext';
import hamburgerIcon from '../../Icons/hamburgerButton.svg';
import './DashboardShell.css';

/** Extra links shown only to Mod accounts. */
const MOD_LINKS = [
  { label: 'DASHBOARD',           to: '/dev' },
  { label: 'COMMUNITY',           to: '/dev/community' },
  { label: 'USER ACCOUNTS',       to: '/dev/users' },
  { label: 'SHOP OWNER ACCOUNTS', to: '/dev/shops' },
  { label: 'MY PROFILE',          to: '/dev/profile' },
];

export default function DashboardShell({ children }) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const { settings, isPageLocked, lockAllPages } = useShopSettings();
  const location = useLocation();

  /* Close panel on every route change */
  useEffect(() => { setOpen(false); }, [location.pathname]);

  const isMod   = user?.role === 'Dev';
  const isOwner = user?.role === 'Owner';
  const ownerShopSlug = user?.shop?.slug || user?.username || user?.id || '';

  const ownerNavGroups = isOwner
    ? [
        {
          title: 'DAILY OPERATIONS',
          links: [
            { label: 'Staff POS',        to: '/pos-staff',        pinKey: 'pos-staff' },
            { label: 'Customer POS',     to: '/pos-customer',     pinKey: 'pos-customer' },
            { label: 'Order Monitor',    to: '/order-monitoring', pinKey: 'monitoring' },
            { label: 'Chat',             to: '/chat' },
            { label: 'Reservation',      to: '/pos-reservation',  pinKey: 'reservation' },
            { label: 'Calendar',         to: '/calendar',         pinKey: 'calendar' },
          ],
        },
        {
          title: 'MANAGEMENT',
          links: [
            { label: 'Dashboard', to: '/owner/dashboard', pinKey: 'dashboard' },
            { label: 'Inventory', to: '/ingredients',     pinKey: 'inventory' },
            { label: 'Analytics', to: '/analytics',       pinKey: 'analytics' },
          ],
        },
        {
          title: 'STOREFRONT',
          links: [
            { label: 'Shop', to: '/owner/shop', pinKey: 'shop' },
            ...(ownerShopSlug
              ? [{ label: 'Public Storefront', to: `/shop/${encodeURIComponent(ownerShopSlug)}` }]
              : []),
          ],
        },
        {
          title: 'ACCOUNT',
          links: [
            { label: 'Shop Profile', to: '/owner/profile' },
            { label: 'Settings',     to: '/owner/settings', pinKey: 'settings' },
          ],
        },
      ]
    : [];

  const navGroups = isMod
    ? [{ title: 'Navigation', links: MOD_LINKS }]
    : ownerNavGroups;

  return (
    <div className="ds-root">
      {/* ── Top bar ── */}
      <header className="ds-topbar">
        <button
          id="ds-hamburger-btn"
          type="button"
          className="ds-hamburger"
          aria-label="Open navigation"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <img src={hamburgerIcon} alt="" aria-hidden="true" width={22} height={22} />
        </button>

        {user && (
          <div className="ds-topbar-user">
            <span className="ds-user-avatar">{user.name?.charAt(0)?.toUpperCase() || '?'}</span>
            <span className="ds-user-name">{user.name}</span>
            <button type="button" className="ds-logout-btn" onClick={logout}>Log out</button>
          </div>
        )}
      </header>

      {/* ── Backdrop (closes sidebar) ── */}
      {open && (
        <div
          id="ds-sidebar-backdrop"
          className="ds-backdrop"
          aria-hidden="true"
          onClick={() => setOpen(false)}
        />
      )}

      {/* ── Slide-in sidebar panel ── */}
      <nav
        id="ds-sidebar"
        className={`ds-sidebar${open ? ' ds-sidebar--open' : ''}`}
        aria-label="Dashboard navigation"
      >
        <div className="ds-sidebar-inner">
          <div className="ds-nav-groups">
            {navGroups.map((group) => (
              <div key={group.title} className="ds-nav-group">
                <p className="ds-nav-group-title">{group.title}</p>
                <ul className="ds-nav-list">
                  {group.links.map(({ label, to, pinKey }) => {
                    const locked = pinKey ? isPageLocked(pinKey) : false;
                    return (
                      <li key={to}>
                        <NavLink
                          to={to}
                          className={({ isActive }) =>
                            `ds-nav-link${isActive ? ' ds-nav-link--active' : ''}`
                          }
                          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
                        >
                          <span>{label}</span>
                          {locked && <Lock size={13} strokeWidth={2.2} aria-label="PIN protected" />}
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          {user && (
            <div className="ds-sidebar-footer">
              <span className="ds-sidebar-role">{user.role === 'Dev' ? 'Mod' : user.role}</span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {isOwner && settings.pinEnabled && (
                  <button type="button" className="ds-sidebar-logout" onClick={lockAllPages} title="Re-lock all PIN-protected screens">
                    Lock
                  </button>
                )}
                <button type="button" className="ds-sidebar-logout" onClick={logout}>
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* ── Page content ── */}
      <main className="ds-content">
        {children}
      </main>
    </div>
  );
}
