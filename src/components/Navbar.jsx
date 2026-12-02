import { useEffect, useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';

export default function Navbar() {
  const { user, logout } = useAuth();
  const profilePath = user?.role === 'Dev' ? '/dev/profile' : user?.role === 'Owner' ? '/owner/profile' : '/user/profile';
  const isOwner = user?.role === 'Owner';
  const isDev = user?.role === 'Dev';
  const [showNotifications, setShowNotifications] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  const closeMenu = () => setIsMenuOpen(false);

  const userFrontendPaths = ['/', '/social', '/food', '/services', '/product', '/profile', '/user/profile'];
  const isUserFrontend = userFrontendPaths.includes(location.pathname);

  // Strictly render clean mobile frontend for all users on user-facing paths
  if (isUserFrontend) {
    return null;
  }

  return (
    <header className={`site-header ${isMenuOpen ? 'menu-open' : ''}`}>
      <div className="navbar-inner">
        {/* Brand / Logo */}
        <Link to="/" className="navbar-brand" aria-label="Home">
          <img
            src="/image/logo.svg"
            alt="Logo"
            style={{ height: 56, width: 'auto', maxWidth: 220, objectFit: 'contain', transform: 'scale(1.6)', transformOrigin: 'left center', display: 'block' }}
            onError={(e) => {
              if (!e.currentTarget.src.endsWith('/favicon.svg')) {
                e.currentTarget.src = '/favicon.svg';
              }
            }}
          />
        </Link>

        <button type="button" className="nav-menu-toggle" onClick={() => setIsMenuOpen((open) => !open)} aria-expanded={isMenuOpen} aria-controls="primary-navigation" aria-label="Toggle navigation menu">
          <span></span><span></span><span></span>
        </button>

        {/* Navigation links */}
        <nav id="primary-navigation" className="navbar-links" aria-label="Main Navigation">
          <NavLink to="/social" onClick={closeMenu} className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            Social
          </NavLink>
          <NavLink to="/food" onClick={closeMenu} className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            Food
          </NavLink>
          <NavLink to="/services" onClick={closeMenu} className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            Services
          </NavLink>
          <NavLink to="/product" onClick={closeMenu} className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            Product
          </NavLink>
          <NavLink to="/connect" onClick={closeMenu} className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            Connect
          </NavLink>
          {isDev && <><NavLink to="/dev" end onClick={closeMenu} className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>Mod Dashboard</NavLink><NavLink to="/dev/users" onClick={closeMenu} className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>User Accounts</NavLink></>}
          {isOwner && <>
            <NavLink to="/owner/shop" onClick={closeMenu} className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>Shop</NavLink>
            <NavLink to="/ingredients" onClick={closeMenu} className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>Ingredients</NavLink>
            <NavLink to="/owner/settings" onClick={closeMenu} className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>Settings</NavLink>
          </>}

          <div className="notification-control">
            <button type="button" className="notification-button" onClick={() => setShowNotifications((open) => !open)} aria-label="Open notifications" aria-expanded={showNotifications} title="Notifications">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></svg>
            </button>
            {showNotifications && <div className="notification-panel" role="status"><strong>Notifications</strong><p>Notifications are not available during the pilot.</p></div>}
          </div>

          {/* Auth buttons placed right after Product */}
          <div className="nav-auth-inline">
            {user ? (
              <div className="navbar-user-box">
                <Link to={profilePath} className="user-profile-badge" title="View account profile">
                  <span className="user-avatar-sm">{user.avatar}</span>
                  <span className="user-name-sm">{user.name}</span>
                </Link>
                {isOwner && (
                  <Link to="/owner/settings" onClick={closeMenu} className="nav-settings-link" title="Shop Settings" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', textDecoration: 'none', color: '#1F271B', fontSize: '0.8125rem', fontWeight: 600, padding: '4px 8px', borderRadius: '6px', backgroundColor: 'rgba(46,56,37,0.06)' }}>
                    Settings
                  </Link>
                )}
                <button type="button" onClick={() => { logout(); closeMenu(); }} className="nav-logout-btn" title="Sign out">
                  Log Out
                </button>
              </div>
            ) : (
              <div className="navbar-auth-buttons">
                <NavLink to="/login" className={({ isActive }) => (isActive ? "nav-auth-btn login active" : "nav-auth-btn login")}>
                  Log In
                </NavLink>
                <NavLink to="/signup" className={({ isActive }) => (isActive ? "nav-auth-btn signup active" : "nav-auth-btn signup")}>
                  Sign Up Free →
                </NavLink>
              </div>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
