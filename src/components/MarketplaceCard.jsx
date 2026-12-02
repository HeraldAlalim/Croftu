import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, MessageSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './MarketplaceCard.css';

export default function MarketplaceCard({
  id = 'card-item',
  theme = 'food', // 'food' | 'product' | 'services'
  image,
  subtitle,
  title,
  lines = [],
  price = '₱800',
  badge,
  ctaText = 'Discover',
  isVerifiedShop = false,
  likes: initialLikes = 12,
  comments: initialComments = [],
  onClick,
}) {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Local likes state
  const storageLikeKey = `minimal_site_liked_${id}`;
  const storageCountKey = `minimal_site_likes_count_${id}`;

  const [isLiked, setIsLiked] = useState(() => {
    try {
      return localStorage.getItem(storageLikeKey) === 'true';
    } catch {
      return false;
    }
  });

  const [likesCount, setLikesCount] = useState(() => {
    try {
      const savedCount = localStorage.getItem(storageCountKey);
      return savedCount !== null ? parseInt(savedCount, 10) : initialLikes;
    } catch {
      return initialLikes;
    }
  });

  // Comments state
  const storageCommentsKey = `minimal_site_comments_${id}`;
  const [commentsList, setCommentsList] = useState(() => {
    try {
      const saved = localStorage.getItem(storageCommentsKey);
      if (saved) return JSON.parse(saved);
      if (Array.isArray(initialComments) && initialComments.length > 0) return initialComments;
      return [
        {
          id: `default-c1-${id}`,
          author: 'Alex Traveler',
          avatar: 'A',
          text: 'Loved the quality and experience here! Highly recommended to everyone.',
          timestamp: '2 hours ago',
        },
      ];
    } catch {
      return [];
    }
  });

  const [showCommentsModal, setShowCommentsModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');
  const [guestCommentName, setGuestCommentName] = useState('');
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Toggle Like handler
  const handleLikeClick = (e) => {
    e.stopPropagation();

    // Guard: Unauthenticated users are prompted to log in or create an account
    if (!user) {
      setShowAuthModal(true);
      return;
    }

    const nextLiked = !isLiked;
    const nextCount = nextLiked ? likesCount + 1 : Math.max(0, likesCount - 1);
    setIsLiked(nextLiked);
    setLikesCount(nextCount);

    try {
      localStorage.setItem(storageLikeKey, nextLiked ? 'true' : 'false');
      localStorage.setItem(storageCountKey, String(nextCount));
    } catch (err) {
      console.error(err);
    }
  };

  // Open comments modal
  const handleCommentClick = (e) => {
    e.stopPropagation();
    setShowCommentsModal(true);
  };

  // Post comment handler
  const handleAddComment = (e) => {
    e.preventDefault();
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    if (!newCommentText.trim()) return;

    const authorName = user?.username || user?.name || 'Community Contributor';
    const authorAvatar = authorName.charAt(0).toUpperCase() || 'C';

    const newComment = {
      id: `comment-${Date.now()}`,
      author: authorName,
      avatar: authorAvatar,
      text: newCommentText.trim(),
      timestamp: 'Just now',
    };

    const updated = [newComment, ...commentsList];
    setCommentsList(updated);
    setNewCommentText('');

    try {
      localStorage.setItem(storageCommentsKey, JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
  };

  const handleCardActivate = (e) => {
    if (isVerifiedShop && onClick) {
      onClick(e);
    } else {
      setShowPreviewModal(true);
    }
  };

  return (
    <>
      <article
        className={`marketplace-card theme-${theme}`}
        onClick={handleCardActivate}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleCardActivate(e);
          }
        }}
        aria-label={`${title}, ${subtitle || theme}, ${price}`}
      >
        {/* Uniform Aspect-Ratio Image Frame */}
        <div className="marketplace-card-image-wrap">
          <img
            src={image || 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80'}
            alt={title}
            className="marketplace-card-img"
            loading="lazy"
          />

          {/* AI Test Only Badge (mirrors Verified Shop badge) */}
          <div
            className="marketplace-ai-test-badge"
            title="AI-generated sample for testing only — not a real product, person, or company"
          >
            <span>AI · Test Only</span>
          </div>

          {/* Badge for Verified Shop or Non-Verified Shared by People */}
          {isVerifiedShop ? (
            <div className="marketplace-verified-badge" title="Verified Shop Account">
              <span className="verified-check-icon ui-icon ui-icon-check" aria-hidden="true" />
              <span>Verified Shop</span>
            </div>
          ) : (
            <div className="marketplace-shared-badge" title="Shared by community people">
              <svg className="shared-people-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/>
              </svg>
              <span>Shared by People</span>
            </div>
          )}

          {badge && <span className="marketplace-card-badge">{badge}</span>}
        </div>

        {/* Auto-Layout Card Body: Minimum 16px Padding */}
        <div className="marketplace-card-body">
          <div className="card-header-group">
            {subtitle && <span className="card-subtitle">{subtitle}</span>}
            <h3 className="card-title">{title}</h3>
          </div>

          {lines.length > 0 && (
            <p className="card-meta-line">{lines.join(' · ')}</p>
          )}

          <p className="card-sample-note">
            <strong>Beta Test</strong> · AI-generated sample listings only — not real products, people, or companies.
          </p>

          <div className="card-price-row">
            <span className="card-price">{price}</span>
          </div>

          <div className="card-footer-row">
            {/* Social Interactions: Saved & Comments on the left of Discover */}
            <div className="card-social-actions-row" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className={`card-social-btn like-btn ${isLiked ? 'active-liked' : ''}`}
                onClick={handleLikeClick}
                title={user ? (isLiked ? 'Unsave' : 'Save') : 'Log in to save'}
                aria-label={`${likesCount} saved`}
              >
                <Bookmark
                  size={13}
                  strokeWidth={2}
                  fill={isLiked ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
                <span className="social-count">{likesCount}</span>
              </button>

              <button
                type="button"
                className="card-social-btn comment-btn"
                onClick={handleCommentClick}
                title="View and add comments"
                aria-label={`${commentsList.length} comments`}
              >
                <MessageSquare size={13} strokeWidth={2} aria-hidden="true" />
                <span className="social-count">{commentsList.length}</span>
              </button>
            </div>

            <span className="card-action-pill">
              {ctaText} →
            </span>
          </div>
        </div>
      </article>

      {/* ── SHARED BY PEOPLE ITEM PREVIEW MODAL (NO ACCOUNT SHOWN) ── */}
      {showPreviewModal && (
        <div
          className="marketplace-comments-backdrop"
          onClick={() => setShowPreviewModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <div className="marketplace-comments-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="comments-dialog-header">
              <div className="comments-item-preview">
                <img
                  src={image || 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80'}
                  alt={title}
                  className="comments-item-thumb"
                />
                <div>
                  <h4 className="comments-item-title">{title}</h4>
                  <span className="comments-item-sub">{price} &bull; Shared by People</span>
                </div>
              </div>
              <button
                type="button"
                className="comments-close-btn"
                onClick={() => setShowPreviewModal(false)}
                aria-label="Close preview"
              >
                ×
              </button>
            </div>
            <div style={{ padding: '14px 18px 18px', fontSize: '0.86rem', color: '#2E3825' }}>
              {lines.length > 0 && <p style={{ margin: '0 0 8px', color: '#57654F' }}>{lines.join(' · ')}</p>}
              <p style={{ margin: 0, fontSize: '0.76rem', color: '#57654F' }}>
                Community-shared listing (account hidden) · AI · Test Only
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── COMMENTS MODAL ── */}
      {showCommentsModal && (
        <div
          className="marketplace-comments-backdrop"
          onClick={() => setShowCommentsModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="marketplace-comments-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="comments-dialog-header">
              <div className="comments-item-preview">
                <img src={image} alt="" className="comments-item-thumb" />
                <div>
                  <h4 className="comments-item-title">{title}</h4>
                  <span className="comments-item-sub">{price} &bull; {subtitle || theme}</span>
                </div>
              </div>
              <button
                type="button"
                className="comments-close-btn"
                onClick={() => setShowCommentsModal(false)}
                aria-label="Close comments"
              >
                <span className="ui-icon ui-icon-close" aria-hidden="true" />
              </button>
            </div>

            <div className="comments-list-body">
              <h5 className="comments-heading">
                Community Comments ({commentsList.length})
              </h5>

              {commentsList.map((comm) => (
                <div key={comm.id} className="comment-entry-row">
                  <div className="comment-avatar">{comm.avatar}</div>
                  <div className="comment-content">
                    <div className="comment-top">
                      <strong className="comment-author">{comm.author}</strong>
                      <span className="comment-time">{comm.timestamp}</span>
                    </div>
                    <p className="comment-text">{comm.text}</p>
                  </div>
                </div>
              ))}

              {commentsList.length === 0 && (
                <div className="no-comments-yet">
                  <p>Be the first to leave a comment on this discovery!</p>
                </div>
              )}
            </div>

            {/* Comment Form for Authenticated Users / Lock Bar for Guest Users */}
            {user ? (
              <form className="comments-input-area" onSubmit={handleAddComment}>
                <div className="comment-input-row">
                  <input
                    type="text"
                    placeholder="Add a comment or question..."
                    value={newCommentText}
                    onChange={(e) => setNewCommentText(e.target.value)}
                    className="comments-text-field"
                    required
                  />
                  <button
                    type="submit"
                    className="comments-send-btn"
                    disabled={!newCommentText.trim()}
                  >
                    Post
                  </button>
                </div>
              </form>
            ) : (
              <div className="comments-guest-blocked-bar">
                <div className="guest-blocked-info">
                  <svg className="guest-blocked-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/>
                  </svg>
                  <span className="guest-blocked-text">Log in or create an account to post a comment</span>
                </div>
                <button
                  type="button"
                  className="comments-guest-auth-btn"
                  onClick={() => {
                    setShowCommentsModal(false);
                    navigate('/profile');
                  }}
                >
                  Log In / Sign Up
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── AUTH PROMPT MODAL (When guest tries to like) ── */}
      {showAuthModal && (
        <div
          className="marketplace-comments-backdrop"
          onClick={() => setShowAuthModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="marketplace-auth-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="auth-dialog-badge">Community Voices</div>
            <h3 className="auth-dialog-title">Account Required</h3>
            <p className="auth-dialog-desc">
              Please log in or create an account to like discoveries and curate your favorite local gems.
            </p>
            <div className="auth-dialog-actions">
              <button
                type="button"
                className="btn-auth-action btn-auth-primary"
                onClick={() => {
                  setShowAuthModal(false);
                  navigate('/profile');
                }}
              >
                Log In / Create Account
              </button>
              <button
                type="button"
                className="btn-auth-action btn-auth-secondary"
                onClick={() => setShowAuthModal(false)}
              >
                Continue Browsing
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
