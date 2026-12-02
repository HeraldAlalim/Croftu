import { useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Users,
  Utensils,
  ShoppingBag,
  Wrench,
  Link2,
  MessageCircle,
  Search,
  User,
  LogIn,
  LogOut,
  ChevronDown,
  MapPin,
  Menu,
  X,
} from 'lucide-react';
import './TopNav.css';

/**
 * TopNav – Apple-inspired glassmorphism top navigation bar.
 * Replaces UserBottomNav for the user-facing (book-theme) frontend.
 * Layout (left→right): Logo | Social Food Product Services Connect | Search | Profile/Login
 */
export default function TopNav({
  search = '',
  onSearchChange,
  zipCode = '',
  onZipCodeChange,
  /* Social-feed specific */
  isSocial = false,
  onPostClick,
  isPostDisabled = false,
  postButtonText = 'POST',
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const searchRef = useRef(null);
  const userMenuRef = useRef(null);

  /* Close menus on outside click */
  useEffect(() => {
    const handleOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, []);

  const NAV_LINKS = [
    { to: '/social', label: 'Social', icon: <Users size={16} strokeWidth={2} /> },
    { to: '/food', label: 'Food', icon: <Utensils size={16} strokeWidth={2} /> },
    { to: '/product', label: 'Product', icon: <ShoppingBag size={16} strokeWidth={2} /> },
    { to: '/services', label: 'Services', icon: <Wrench size={16} strokeWidth={2} /> },
    { to: '/connect', label: 'Connect', icon: <Link2 size={16} strokeWidth={2} /> },
    ...(user && user?.role !== 'Owner'
      ? [{ to: '/chat', label: 'Chat', icon: <MessageCircle size={16} strokeWidth={2} /> }]
      : []),
  ];

  const visibleNavLinks =
    user?.role === 'Owner'
      ? NAV_LINKS.filter((link) => link.to !== '/social' && link.to !== '/connect')
      : NAV_LINKS;

  const handleLogout = () => {
    setUserMenuOpen(false);
    logout();
    navigate('/');
  };

  return (
    <header className="top-nav" role="banner">
      <div className="top-nav-inner">
        {/* ─── Brand ─────────────────────────────────────── */}
        <NavLink to="/" className="top-nav-brand" aria-label="Home">
          <img
            src="/image/logo.svg"
            alt="Logo"
            className="top-nav-brand-logo"
            onError={(e) => {
              if (!e.currentTarget.src.endsWith('/favicon.svg')) {
                e.currentTarget.src = '/favicon.svg';
              }
            }}
          />
        </NavLink>

        {/* ─── Desktop nav links ──────────────────────────── */}
        <nav className="top-nav-links" aria-label="Main navigation">
          {visibleNavLinks.map(({ to, label, icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `top-nav-link${isActive ? ' active' : ''}`}
            >
              <span className="top-nav-link-icon" aria-hidden="true">{icon}</span>
              <span className="top-nav-link-label">{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* ─── Right side controls ────────────────────────── */}
        <div className="top-nav-controls">
          {/* Search toggle */}
          <div className="top-nav-search-wrap" ref={searchRef}>
            <button
              type="button"
              className="top-nav-icon-btn"
              onClick={() => setSearchOpen((o) => !o)}
              aria-label="Toggle search"
              aria-expanded={searchOpen}
              id="top-nav-search-toggle"
            >
              <Search size={18} strokeWidth={2} />
            </button>
            {searchOpen && (
              <div className="top-nav-search-panel">
                <Search size={15} strokeWidth={2} className="search-panel-icon" />
                <input
                  type="text"
                  className="top-nav-search-input"
                  placeholder="Search…"
                  value={search}
                  onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
                  autoFocus
                  id="top-nav-search-input"
                />
                {onZipCodeChange && (
                  <>
                    <MapPin size={15} strokeWidth={2} className="search-panel-icon" style={{ marginLeft: 8 }} />
                    <input
                      type="text"
                      className="top-nav-search-input zip"
                      placeholder="Zip code"
                      value={zipCode}
                      onChange={(e) => onZipCodeChange(e.target.value)}
                      maxLength={6}
                      id="top-nav-zip-input"
                    />
                  </>
                )}
              </div>
            )}
          </div>

          {/* Social POST button */}
          {isSocial && user && (
            <button
              type="button"
              className={`top-nav-post-btn${isPostDisabled ? ' disabled' : ''}`}
              onClick={onPostClick}
              disabled={isPostDisabled}
              id="top-nav-post-btn"
            >
              {postButtonText}
            </button>
          )}

          {/* User menu / Login */}
          <div className="top-nav-user-wrap" ref={userMenuRef}>
            {user ? (
              <>
                <button
                  type="button"
                  className="top-nav-avatar-btn"
                  onClick={() => setUserMenuOpen((o) => !o)}
                  aria-label="User menu"
                  aria-expanded={userMenuOpen}
                  id="top-nav-user-btn"
                >
                  <span className="top-nav-avatar">{user.avatar || user.name?.[0]?.toUpperCase() || 'U'}</span>
                  <ChevronDown size={12} strokeWidth={2.5} className={`top-nav-chevron${userMenuOpen ? ' open' : ''}`} />
                </button>
                {userMenuOpen && (
                  <div className="top-nav-user-menu" role="menu" id="top-nav-user-menu">
                    <div className="user-menu-header">
                      <span className="user-menu-name">{user.name}</span>
                      <span className="user-menu-role">{user.role}</span>
                    </div>
                    <NavLink
                      to="/profile"
                      className="user-menu-item"
                      onClick={() => setUserMenuOpen(false)}
                      role="menuitem"
                      id="user-menu-profile"
                    >
                      <User size={15} strokeWidth={2} />
                      <span>Profile</span>
                    </NavLink>
                    <button
                      type="button"
                      className="user-menu-item user-menu-logout"
                      onClick={handleLogout}
                      role="menuitem"
                      id="user-menu-logout"
                    >
                      <LogOut size={15} strokeWidth={2} />
                      <span>Log out</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <NavLink to="/login" className="top-nav-login-btn" id="top-nav-login-btn">
                <LogIn size={15} strokeWidth={2} />
                <span>Log in</span>
              </NavLink>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            type="button"
            className="top-nav-hamburger"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            aria-controls="top-nav-mobile-menu"
            id="top-nav-hamburger"
          >
            {menuOpen ? <X size={22} strokeWidth={2} /> : <Menu size={22} strokeWidth={2} />}
          </button>
        </div>
      </div>

      {/* ─── Mobile drawer ──────────────────────────────── */}
      {menuOpen && (
        <nav
          className="top-nav-mobile-menu"
          id="top-nav-mobile-menu"
          aria-label="Mobile navigation"
        >
          {visibleNavLinks.map(({ to, label, icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `mobile-nav-link${isActive ? ' active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              <span aria-hidden="true">{icon}</span>
              <span>{label}</span>
            </NavLink>
          ))}
          {isSocial && user && (
            <button
              type="button"
              className={`mobile-nav-link mobile-post-btn${isPostDisabled ? ' disabled' : ''}`}
              onClick={() => { setMenuOpen(false); onPostClick && onPostClick(); }}
              disabled={isPostDisabled}
            >
              {postButtonText}
            </button>
          )}
          {!user && (
            <NavLink to="/login" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>
              <LogIn size={16} strokeWidth={2} />
              <span>Log in</span>
            </NavLink>
          )}
          {user && (
            <button type="button" className="mobile-nav-link" onClick={handleLogout}>
              <LogOut size={16} strokeWidth={2} />
              <span>Log out</span>
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
