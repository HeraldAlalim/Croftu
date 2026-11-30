import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './AuthBanner.css';

export default function AuthBanner({ title, desc }) {
  const { user, logout } = useAuth();

  const defaultTitle = title || 'Get More from TastyTeasy';
  const defaultDesc = desc || 'Join our local community to save favorite spots, access members-only spotlights, and submit directory listings.';

  return (
    <div className="auth-banner-wrapper">
      <div className="auth-banner-content">
        <div className="auth-banner-icon">
          <img src={user ? '/Icons/PROFILE.svg' : '/Icons/hide.svg'} alt="" style={{ width: 22, height: 22, verticalAlign: 'middle', marginRight: 6 }} />
        </div>
        <div className="auth-banner-text">
          <h3 className="auth-banner-title">
            {user ? `Welcome back, ${user.name || user.email}!` : defaultTitle}
          </h3>
          <p className="auth-banner-desc">
            {user
              ? 'You have full member access to bookmarks, spotlights, and directory features.'
              : defaultDesc}
          </p>
        </div>
      </div>

      <div className="auth-banner-actions">
        {user ? (
          <button type="button" onClick={logout} className="auth-banner-btn secondary">
            Sign Out
          </button>
        ) : (
          <>
            <Link to="/login" className="auth-banner-btn primary">
              Log In
            </Link>
            <Link to="/signup" className="auth-banner-btn highlight">
              Sign Up Free →
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
