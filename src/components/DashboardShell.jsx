import { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import hamburgerIcon from '../../Icons/hamburgerButton.svg';
import './DashboardShell.css';

/** Operational links shown only to Owner accounts. */
const OWNER_OPERATION_LINKS = [
  { label: 'SOCIALS',            to: '/social' },
  { label: 'SHOP',               to: '/owner/shop' },
  { label: 'STAFF POS',          to: '/pos-staff' },
  { label: 'RESERVATION',        to: '/pos-reservation' },
  { label: 'CUSTOMER POS',       to: '/pos-customer' },
  { label: 'CALENDAR',           to: '/calendar' },
  { label: 'ORDER MONITORING',   to: '/order-monitoring' },
  { label: 'INVENTORY',          to: '/ingredients' },
  { label: 'ANALYTICS',          to: '/analytics' },
];

/** Extra links shown only to Mod accounts. */
const MOD_LINKS = [
  { label: 'DASHBOARD',           to: '/dev' },
  { label: 'COMMUNITY',           to: '/dev/community' },
  { label: 'USER ACCOUNTS',       to: '/dev/users' },
  { label: 'SHOP OWNER ACCOUNTS', to: '/dev/shops' },
  { label: 'MY PROFILE',          to: '/dev/profile' },
];

/** Extra links shown only to Owner accounts. */
const OWNER_LINKS = [
  { label: 'MY PROFILE', to: '/owner/profile' },
  { label: 'SETTINGS',   to: '/owner/settings' },
];

export default function DashboardShell({ children }) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();

  /* Close panel on every route change */
  useEffect(() => { setOpen(false); }, [location.pathname]);

  const isMod   = user?.role === 'Dev';
  const isOwner = user?.role === 'Owner';

  const navLinks = isMod
    ? MOD_LINKS
    : isOwner
      ? [...OWNER_OPERATION_LINKS, ...OWNER_LINKS]
      : [];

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
          <p className="ds-sidebar-eyebrow">Navigation</p>

          <ul className="ds-nav-list">
            {navLinks.map(({ label, to }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    `ds-nav-link${isActive ? ' ds-nav-link--active' : ''}`
                  }
                >
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>

          {user && (
            <div className="ds-sidebar-footer">
              <span className="ds-sidebar-role">{user.role === 'Dev' ? 'Mod' : user.role}</span>
              <button type="button" className="ds-sidebar-logout" onClick={logout}>
                Sign Out
              </button>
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
