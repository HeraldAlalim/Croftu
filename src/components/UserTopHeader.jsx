import { useState, useRef, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './UserTopHeader.css';

export default function UserTopHeader({
  isSocial = false,
  onPostClick,
  isPostDisabled = false,
  postButtonText = 'POST',
  search = '',
  onSearchChange,
  zipCode = '',
  onZipCodeChange,
}) {
  const { user } = useAuth();
  const showSocialAuth = isSocial && !user;
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreRef = useRef(null);

  useEffect(() => {
    if (!isMoreOpen) return;
    const handleClickOutside = (e) => {
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setIsMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isMoreOpen]);

  return (
    <header className="user-top-header">
      <div className="user-top-header-inner">
        {/* Consolidated "More" Dropdown Button */}
        <div className="header-more-wrap" ref={moreRef}>
          <button
            type="button"
            className={`header-pill-btn header-more-btn ${isMoreOpen ? 'active' : ''}`}
            onClick={() => setIsMoreOpen((prev) => !prev)}
            id="user-header-more-btn"
            aria-expanded={isMoreOpen}
            title="More Options"
          >
            <span>{showSocialAuth ? 'Log In / Sign Up' : 'More'}</span>
            <svg
              className={`header-more-chevron ${isMoreOpen ? 'open' : ''}`}
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {isMoreOpen && (
            <div className="header-more-dropdown" id="user-header-more-menu">
              {!showSocialAuth ? (
                <NavLink
                  to="/profile"
                  className="more-dropdown-item"
                  onClick={() => setIsMoreOpen(false)}
                  id="more-menu-profile-btn"
                >
                  <img
                    src="/Icons/PROFILE.svg"
                    alt=""
                    className="more-dropdown-icon"
                    aria-hidden="true"
                  />
                  <span>Profile</span>
                </NavLink>
              ) : (
                <>
                  <NavLink
                    to="/login"
                    state={{ returnTo: '/' }}
                    className="more-dropdown-item"
                    onClick={() => setIsMoreOpen(false)}
                    id="more-menu-login-btn"
                  >
                    <span>Log In</span>
                  </NavLink>
                  <NavLink
                    to="/signup"
                    state={{ returnTo: '/' }}
                    className="more-dropdown-item"
                    onClick={() => setIsMoreOpen(false)}
                    id="more-menu-signup-btn"
                  >
                    <span>Sign Up</span>
                  </NavLink>
                </>
              )}

              {/* Dropdown Option: Community Rules (18+) */}
              <button
                type="button"
                className="more-dropdown-item"
                onClick={() => {
                  setIsMoreOpen(false);
                  window.dispatchEvent(new CustomEvent('open_rules_modal'));
                }}
                id="more-menu-rules-btn"
              >
                <img
                  src="/Icons/shield.svg"
                  alt=""
                  className="more-dropdown-icon"
                  aria-hidden="true"
                />
                <span>Rules (18+)</span>
              </button>

              {/* Dropdown Option 2: Post (Social Feed only) */}
              {isSocial && user && (
                <button
                  type="button"
                  className={`more-dropdown-item ${isPostDisabled ? 'is-disabled' : ''}`}
                  onClick={() => {
                    setIsMoreOpen(false);
                    if (onPostClick) onPostClick();
                  }}
                  disabled={isPostDisabled}
                  id="more-menu-post-btn"
                >
                  <svg
                    className="more-dropdown-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  <span>{postButtonText || 'Post'}</span>
                </button>
              )}

              {/* Dropdown Option 3: Enter Zip code */}
              <div className="more-dropdown-zip-wrap">
                <img
                  src="/Icons/location.svg"
                  alt=""
                  className="more-dropdown-icon zip-icon"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  className="more-zip-input"
                  placeholder="Enter Zip code"
                  value={zipCode}
                  onChange={(e) => onZipCodeChange && onZipCodeChange(e.target.value)}
                  id="more-menu-zip-input"
                />
              </div>
            </div>
          )}
        </div>

        {/* Standalone Search Bar (Unchanged) */}
        <div className="header-search-wrap">
          <img
            src="/Icons/search.svg"
            alt=""
            className="header-input-icon search-icon"
            aria-hidden="true"
          />
          <input
            type="text"
            className="header-input search-input"
            placeholder="Search bar"
            value={search}
            onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
            id="user-header-search-input"
          />
        </div>
      </div>
    </header>
  );
}
