import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import BipolarRating from './BipolarRating';
import { calculateUserMilestone } from '../utils/userMilestones';
import { getLocationByZip } from '../utils/location';
import './FeedCard.css';

/* ─── Realtime relative timestamp ─── */
function useRelativeTime(rawTimestamp) {
  const [label, setLabel] = useState('');

  useEffect(() => {
    function compute() {
      if (!rawTimestamp) { setLabel('Recently'); return; }

      // If it's already a human string (not parseable as a date), just show it
      const parsed = new Date(rawTimestamp);
      if (isNaN(parsed.getTime())) { setLabel(String(rawTimestamp)); return; }

      const diffMs = Date.now() - parsed.getTime();
      const s = Math.floor(diffMs / 1000);
      if (s < 60)  { setLabel('Just now'); return; }
      const m = Math.floor(s / 60);
      if (m < 60)  { setLabel(`${m}m ago`); return; }
      const h = Math.floor(m / 60);
      if (h < 24)  { setLabel(`${h}h ago`); return; }
      const d = Math.floor(h / 24);
      if (d < 7)   { setLabel(`${d}d ago`); return; }
      setLabel(parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));
    }

    compute();
    const id = setInterval(compute, 30_000); // refresh every 30 s
    return () => clearInterval(id);
  }, [rawTimestamp]);

  return label;
}

/* ─── Account tenure as short string ─── */
function useTenureLabel(joinedAt) {
  if (!joinedAt) return null;
  const { durationFormatted } = calculateUserMilestone(joinedAt);
  return durationFormatted || null;
}

/* ─── AI-crafted create-account prompt lines ─── */
const AUTH_NUDGE_LINES = [
  'Every voice shapes the story. Create an account to join the conversation.',
  'Your perspective matters. Sign up — it takes seconds.',
  'The best discussions start with one comment. Make yours.',
  'Be part of the community. Create a free account to comment.',
  'Create an account and let your words leave a mark.',
];
function randomNudge() {
  return AUTH_NUDGE_LINES[Math.floor(Math.random() * AUTH_NUDGE_LINES.length)];
}

/* ─── Inline location SVG icon (replaced automatically once location.svg lands in /Icons/) ─── */
function LocationIcon({ className }) {
  return (
    <img
      src="/Icons/location.svg"
      alt=""
      className={className}
      aria-hidden="true"
    />
  );
}

export default function FeedCard({
  post,
  postNumber,
  currentUser,
  isLiked = false,
  isSaved = false,
  onLike,
  onSave,
  onAddComment,
  onAddReply,
  onLikeComment,
  onToggleRatingPrivacy,
  onRemovePost,
  onImageClick,
  onUserClick,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    id,
    username = 'Anonymous',
    avatar,
    image,
    caption = '',
    rating = 5,
    likes = 0,
    zipCode = '1001',
    isRatingPublic = true,
    timestamp = null,
    comments = [],
    shopName,
    shopId,
    isVerifiedShop = false,
  } = post;

  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [isAuthNudgeOpen, setIsAuthNudgeOpen] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');
  const [replyingToCommentId, setReplyingToCommentId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [authNudge] = useState(randomNudge);

  // Post Options Dropdown & Modals state
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteInputText, setNoteInputText] = useState('');
  const [savedNote, setSavedNote] = useState(() => {
    try {
      return localStorage.getItem(`post_note_${id}`) || '';
    } catch {
      return '';
    }
  });
  const optionsRef = useRef(null);

  useEffect(() => {
    if (!isOptionsOpen) return;
    const handleClickOutside = (e) => {
      if (optionsRef.current && !optionsRef.current.contains(e.target)) {
        setIsOptionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isOptionsOpen]);

  const handleSaveNote = (e) => {
    e.preventDefault();
    const clean = noteInputText.trim();
    if (clean) {
      try {
        localStorage.setItem(`post_note_${id}`, clean);
      } catch {
        /* ignore storage error */
      }
      setSavedNote(clean);
    } else {
      try {
        localStorage.removeItem(`post_note_${id}`);
      } catch {
        /* ignore */
      }
      setSavedNote('');
    }
    setShowNoteModal(false);
  };

  const initial = avatar || username.charAt(0).toUpperCase();
  const locationName = getLocationByZip(zipCode);
  const isAuthor = !currentUser || currentUser.username === username || currentUser.name === username;
  const isLoggedIn = Boolean(currentUser);
  const isModerator = currentUser?.role === 'Dev';
  const requestAuth = (mode) => navigate(`/${mode}`, {
    state: { returnTo: `${location.pathname}${location.search}` },
  });

  // Dynamic milestone tier
  const milestone = calculateUserMilestone(post.userJoinedAt || post.joinedAt);
  const tier = milestone.tier;

  // Realtime relative post time
  const relativePostTime = useRelativeTime(timestamp);

  const totalCommentsCount = comments.reduce(
    (acc, c) => acc + 1 + (Array.isArray(c.replies) ? c.replies.length : 0),
    0
  );

  const currentUsername =
    currentUser?.username ||
    currentUser?.name ||
    currentUser?.fullName ||
    'Alex Explorer';

  const hasUserCommented = comments.some(
    (c) =>
      (c.username && c.username.toLowerCase() === currentUsername.toLowerCase()) ||
      (Array.isArray(c.replies) &&
        c.replies.some(
          (r) => r.username && r.username.toLowerCase() === currentUsername.toLowerCase()
        ))
  );

  const isCommentFilled = hasUserCommented || isCommentsOpen;

  const handleAuthorClick = (e) => {
    e.stopPropagation();
    if (!isLoggedIn) {
      setIsAuthNudgeOpen(true);
      return;
    }
    if (onUserClick) onUserClick();
  };

  const handleCommentSubmit = (e) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;
    if (onAddComment) onAddComment(id, newCommentText.trim());
    setNewCommentText('');
  };

  const handleReplySubmit = (e, commentId) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    if (onAddReply) onAddReply(id, commentId, replyText.trim());
    setReplyText('');
    setReplyingToCommentId(null);
  };

  const handleCommentToggle = () => {
    if (!isLoggedIn) {
      setIsAuthNudgeOpen(true);
      return;
    }
    setIsCommentsOpen((prev) => !prev);
  };

  return (
    <article className="feed-card-standardized" data-post-id={id}>

      {/* ── Header ── */}
      <header className="feed-card-header">
        <div className="feed-card-author-group" onClick={handleAuthorClick}>
          <div className="feed-avatar-frame">
            <span className="feed-avatar-initial">{initial}</span>
          </div>
          <div className="feed-author-meta">
            {/* Row: username · tier · time */}
            <div className="feed-author-header-line">
              <span className="feed-author-name">{username}</span>
              {isVerifiedShop && (
                <span className="feed-verified-shop-badge">
                  <img src="/Icons/Check.svg" alt="" />
                  Verified Shop
                </span>
              )}
              <span
                className="feed-ai-test-badge"
                title="AI-generated sample for testing only — not a real person, product, or company"
                style={{
                  background: 'rgba(31, 39, 27, 0.88)',
                  color: '#FFF7E8',
                  fontSize: '0.64rem',
                  fontWeight: 700,
                  letterSpacing: '0.03em',
                  padding: '2px 7px',
                  borderRadius: 6,
                  lineHeight: 1.3,
                  whiteSpace: 'nowrap',
                }}
              >
                AI · Test Only
              </span>
              <span className="feed-meta-dot" aria-hidden="true">·</span>
              <span
                className="feed-tier-label"
                style={{
                  color: tier.textColor || tier.accentColor || '#C2410C',
                }}
              >
                {tier.name}
              </span>
              <span className="feed-meta-dot" aria-hidden="true">·</span>
              <span className="feed-post-time">{relativePostTime}</span>
            </div>

            {/* Location & Shop row */}
            <div className="feed-post-sub-row">
              <div
                className="feed-post-location"
                title={`Zipcode ${zipCode} • ${locationName}`}
              >
                <LocationIcon className="feed-location-icon" />
                <span className="feed-location-text">{zipCode} • {locationName}</span>
              </div>
              {shopName && (
                <>
                  <span className="feed-meta-dot" aria-hidden="true">·</span>
                  <a
                    href={`#/shop/${encodeURIComponent(shopId || shopName)}`}
                    className="feed-post-shop-link"
                    onClick={(e) => e.stopPropagation()}
                    title={`View shop profile for ${shopName}`}
                  >
                    <img src="/Icons/store.svg" alt="" className="feed-shop-icon" aria-hidden="true" />
                    <span className="feed-shop-name">{shopName}</span>
                  </a>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Top Right Options Ellipsis Button & Dropdown Menu */}
        <div className="feed-card-options-wrapper" ref={optionsRef}>
          <button
            type="button"
            className="feed-card-options-btn"
            onClick={(e) => {
              e.stopPropagation();
              setIsOptionsOpen((prev) => !prev);
            }}
            aria-label="Post Options"
            title="Post options menu"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="5" r="2.2" />
              <circle cx="12" cy="12" r="2.2" />
              <circle cx="12" cy="19" r="2.2" />
            </svg>
          </button>

          {isOptionsOpen && (
            <div className="feed-card-options-dropdown" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="feed-dropdown-item"
                onClick={() => {
                  setIsOptionsOpen(false);
                  setShowDetailsModal(true);
                }}
              >
                <img src="/Icons/search.svg" alt="" className="feed-dropdown-icon" />
                <span>View Post Details</span>
              </button>

              <button
                type="button"
                className="feed-dropdown-item"
                onClick={() => {
                  setIsOptionsOpen(false);
                  setNoteInputText(savedNote);
                  setShowNoteModal(true);
                }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
                <span>{savedNote ? 'Edit Personal Note' : 'Add Personal Note'}</span>
              </button>

              <button
                type="button"
                className="feed-dropdown-item"
                onClick={() => {
                  setIsOptionsOpen(false);
                  if (onSave) onSave(id);
                }}
              >
                <img src="/Icons/bookmark.svg" alt="" className="feed-dropdown-icon" />
                <span>{isSaved ? 'Remove Bookmark' : 'Bookmark Post'}</span>
              </button>

              <button
                type="button"
                className="feed-dropdown-item"
                onClick={() => {
                  setIsOptionsOpen(false);
                  if (navigator.clipboard) {
                    navigator.clipboard.writeText(window.location.href);
                    alert('Post link copied to clipboard!');
                  }
                }}
              >
                <img src="/Icons/CONNECT.svg" alt="" className="feed-dropdown-icon" />
                <span>Copy Post Link</span>
              </button>

              <button
                type="button"
                className="feed-dropdown-item danger"
                onClick={() => {
                  setIsOptionsOpen(false);
                  alert('Post has been flagged for community review.');
                }}
              >
                <img src="/Icons/report.svg" alt="" className="feed-dropdown-icon" />
                <span>Report Post</span>
              </button>

              {isModerator && (
                <button
                  type="button"
                  className="feed-dropdown-item danger"
                  onClick={() => {
                    setIsOptionsOpen(false);
                    onRemovePost?.(id);
                  }}
                >
                  <img src="/Icons/close.svg" alt="" className="feed-dropdown-icon" />
                  <span>Remove Post</span>
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {/* ── Media ── */}
      <div
        className="feed-card-media-wrapper"
        onClick={(e) => {
          e.stopPropagation();
          if (!isLoggedIn) {
            setIsAuthNudgeOpen(true);
            return;
          }
          if (onImageClick) onImageClick();
        }}
      >
        <img
          src={image || 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80'}
          alt={caption || `Post by ${username}`}
          className="feed-card-image"
          loading="lazy"
        />
      </div>

      {/* ── Actions Bar ── */}
      <div className="feed-card-actions-bar">
        <button
          type="button"
          className={`feed-action-btn feed-like-btn ${isLiked ? 'is-active' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            if (!isLoggedIn) {
              setIsAuthNudgeOpen(true);
              return;
            }
            if (onLike) onLike(id);
          }}
          aria-label={isLiked ? 'Unlike post' : 'Like post'}
        >
          <img src={isLiked ? '/Icons/Liked.svg' : '/Icons/like.svg'} alt="" className="feed-action-icon feed-like-icon" />
          <span className="feed-action-metric">{likes}</span>
        </button>

        {/* Comment — auth gated */}
        {isLoggedIn ? (
          <button
            type="button"
            className={`feed-action-btn feed-comment-btn ${isCommentFilled ? 'is-active' : ''}`}
            onClick={handleCommentToggle}
            aria-label="Comments"
            title={hasUserCommented ? 'You commented on this post' : 'View or add comments'}
          >
            <img src="/Icons/Comment.svg" alt="" className="feed-action-icon feed-comment-icon" />
            <span className="feed-action-metric">{totalCommentsCount}</span>
          </button>
        ) : (
          <button
            type="button"
            className="feed-action-btn feed-comment-btn"
            onClick={() => setIsAuthNudgeOpen(true)}
            aria-label="Comments (login required)"
          >
            <img src="/Icons/Comment.svg" alt="" className="feed-action-icon feed-comment-icon" />
            <span className="feed-action-metric">{totalCommentsCount}</span>
          </button>
        )}

        <button
          type="button"
          className={`feed-action-btn feed-save-btn ${isSaved ? 'is-active' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            if (!isLoggedIn) {
              setIsAuthNudgeOpen(true);
              return;
            }
            if (onSave) onSave(post);
          }}
          aria-label={isSaved ? 'Saved to profile' : 'Save to profile'}
        >
          <img src="/Icons/Save.svg" alt="" className="feed-action-icon feed-save-icon" />
        </button>
      </div>

      {/* ── Content Body ── */}
      <div
        className="feed-card-content"
        onClick={() => {
          if (!isLoggedIn) {
            setIsAuthNudgeOpen(true);
          }
        }}
      >
        {caption && (
          <p className="feed-card-caption">&ldquo;{caption}&rdquo;</p>
        )}

        {isRatingPublic !== false && (
          <div className="feed-card-evaluation-row">
            <div className="feed-rating-display-wrap">
              <BipolarRating
                value={rating}
                max={5}
                size="sm"
                interactive={false}
                showScore={false}
                showLabel={true}
              />
            </div>
          </div>
        )}
      </div>

      {/* ── Comments Drawer (logged-in only) ── */}
      {isCommentsOpen && isLoggedIn && (
        <section className="feed-card-comments-drawer" aria-label="Post comments">
          <div className="comments-drawer-header">
            <h4 className="comments-drawer-title">
              Discussions ({totalCommentsCount})
            </h4>
            <button
              type="button"
              className="comments-drawer-close-btn"
              onClick={() => setIsCommentsOpen(false)}
              aria-label="Close comments"
            >
              <span className="ui-icon ui-icon-close" aria-hidden="true" />
            </button>
          </div>

          <div className="feed-comments-list">
            {comments.length === 0 ? (
              <p className="feed-comments-empty">
                No comments yet. Be the first to share your thoughts on this post!
              </p>
            ) : (
              comments.map((comment) => {
                const isCommentLiked =
                  (Array.isArray(comment.likedBy) && comment.likedBy.includes(currentUsername)) ||
                  Boolean(comment.isLiked);
                const commentLikes = Number(comment.likes) || 0;

                return (
                  <div key={comment.id} className="feed-comment-thread">
                    <div className="feed-comment-bubble">
                      <div className="feed-comment-avatar">
                        {comment.avatar || (comment.username ? comment.username.charAt(0).toUpperCase() : 'U')}
                      </div>
                      <div className="feed-comment-content">
                        <div className="feed-comment-meta">
                          <span className="feed-comment-user">{comment.username}</span>
                          <span className="feed-comment-date">{comment.timestamp || 'Recently'}</span>
                        </div>
                        <p className="feed-comment-text">{comment.text}</p>
                        <div className="feed-comment-actions-row">
                          <button
                            type="button"
                            className="feed-comment-reply-btn"
                            onClick={() => {
                              setReplyingToCommentId((prev) => prev === comment.id ? null : comment.id);
                              setReplyText('');
                            }}
                          >
                            ↳ Reply to comment
                          </button>
                          <button
                            type="button"
                            className={`feed-comment-like-btn ${isCommentLiked ? 'is-liked' : ''}`}
                            onClick={() => onLikeComment && onLikeComment(id, comment.id)}
                            aria-label="Like comment"
                          >
                            <img
                              src={isCommentLiked ? '/Icons/Liked.svg' : '/Icons/like.svg'}
                              alt=""
                              className="feed-comment-like-icon"
                            />
                            {commentLikes > 0 && (
                              <span className="feed-comment-like-count">{commentLikes}</span>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {Array.isArray(comment.replies) && comment.replies.length > 0 && (
                      <div className="feed-nested-replies-tray">
                        {comment.replies.map((reply) => {
                          const isReplyLiked =
                            (Array.isArray(reply.likedBy) && reply.likedBy.includes(currentUsername)) ||
                            Boolean(reply.isLiked);
                          const replyLikes = Number(reply.likes) || 0;

                          return (
                            <div key={reply.id} className="feed-nested-reply-bubble">
                              <div className="feed-nested-avatar">
                                {reply.avatar || (reply.username ? reply.username.charAt(0).toUpperCase() : 'U')}
                              </div>
                              <div className="feed-nested-content">
                                <div className="feed-comment-meta">
                                  <span className="feed-comment-user">{reply.username}</span>
                                  <span className="feed-comment-date">{reply.timestamp || 'Recently'}</span>
                                </div>
                                <p className="feed-comment-text">{reply.text}</p>
                                <div className="feed-nested-actions-row">
                                  <button
                                    type="button"
                                    className={`feed-comment-like-btn ${isReplyLiked ? 'is-liked' : ''}`}
                                    onClick={() => onLikeComment && onLikeComment(id, reply.id, comment.id)}
                                    aria-label="Like reply"
                                  >
                                    <img
                                      src={isReplyLiked ? '/Icons/Liked.svg' : '/Icons/like.svg'}
                                      alt=""
                                      className="feed-comment-like-icon"
                                    />
                                    {replyLikes > 0 && (
                                      <span className="feed-comment-like-count">{replyLikes}</span>
                                    )}
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {replyingToCommentId === comment.id && (
                      <form className="feed-reply-form" onSubmit={(e) => handleReplySubmit(e, comment.id)}>
                        <input
                          type="text"
                          className="feed-reply-input"
                          placeholder={`Reply to @${comment.username}...`}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          autoFocus
                        />
                        <div className="feed-reply-actions">
                          <button type="submit" className="feed-reply-submit" disabled={!replyText.trim()}>Reply</button>
                          <button type="button" className="feed-reply-cancel" onClick={() => { setReplyingToCommentId(null); setReplyText(''); }}>Cancel</button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <form className="feed-new-comment-form" onSubmit={handleCommentSubmit}>
            <input
              type="text"
              className="feed-new-comment-input"
              placeholder="Write a comment on this post..."
              value={newCommentText}
              onChange={(e) => setNewCommentText(e.target.value)}
            />
            <button type="submit" className="feed-new-comment-btn" disabled={!newCommentText.trim()}>
              <img src="/Icons/Comment.svg" alt="" className="feed-comment-btn-icon" />
              <span>Post</span>
            </button>
          </form>
        </section>
      )}

      {/* ── AI-Crafted Create Account Nudge Modal ── */}
      {isAuthNudgeOpen && (
        createPortal(
          <div
            className="feed-auth-modal-backdrop"
            onClick={() => setIsAuthNudgeOpen(false)}
            role="dialog"
            aria-modal="true"
          >
            <div className="feed-auth-modal-card" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="feed-auth-modal-close"
                onClick={() => setIsAuthNudgeOpen(false)}
                aria-label="Close"
              >
                <span className="ui-icon ui-icon-close" aria-hidden="true" />
              </button>
              <div className="feed-auth-modal-badge">Community Voices</div>
              <h3 className="feed-auth-modal-title">Join the Chronicle</h3>
              <p className="feed-auth-modal-desc">{authNudge}</p>
              <div className="feed-auth-modal-actions">
                <button
                  type="button"
                  className="feed-auth-modal-primary-btn"
                  onClick={() => requestAuth('signup')}
                >
                  Create an Account
                </button>
                <button
                  type="button"
                  className="feed-auth-modal-secondary-btn"
                  onClick={() => requestAuth('login')}
                >
                  Log In
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      )}
      {/* ── View Post Details Modal ── */}
      {showDetailsModal && (
        <div
          className="feed-auth-modal-backdrop"
          onClick={() => setShowDetailsModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="feed-auth-modal-card post-details-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="feed-auth-modal-close"
              onClick={() => setShowDetailsModal(false)}
              aria-label="Close"
            >
              <span className="ui-icon ui-icon-close" aria-hidden="true" />
            </button>
            <div className="feed-auth-modal-badge">Post Specification</div>
            <h3 className="feed-auth-modal-title">Chronicle Entry #{id}</h3>
            
            <div className="post-details-body">
              <div className="post-details-row">
                <span className="details-label">Author:</span>
                <span className="details-val">{username} ({tier.name})</span>
              </div>
              <div className="post-details-row">
                <span className="details-label">Location:</span>
                <span className="details-val">{zipCode} • {locationName}</span>
              </div>
              {shopName && (
                <div className="post-details-row">
                  <span className="details-label">Associated Shop:</span>
                  <span className="details-val">{shopName}</span>
                </div>
              )}
              <div className="post-details-row">
                <span className="details-label">Rating:</span>
                <span className="details-val">{rating} / 5 Stars</span>
              </div>
              <div className="post-details-row">
                <span className="details-label">Posted:</span>
                <span className="details-val">{relativePostTime}</span>
              </div>
              <div className="post-details-row caption-row">
                <span className="details-label">Full Caption:</span>
                <p className="details-caption-quote">“{caption}”</p>
              </div>
              {savedNote && (
                <div className="post-details-row note-row">
                  <span className="details-label">Your Private Note:</span>
                  <p className="details-note-text">{savedNote}</p>
                </div>
              )}
            </div>

            <div className="feed-auth-modal-actions" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="feed-auth-modal-primary-btn"
                onClick={() => setShowDetailsModal(false)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Add / Edit Personal Note Modal ── */}
      {showNoteModal && (
        <div
          className="feed-auth-modal-backdrop"
          onClick={() => setShowNoteModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="feed-auth-modal-card post-note-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="feed-auth-modal-close"
              onClick={() => setShowNoteModal(false)}
              aria-label="Close"
            >
              <span className="ui-icon ui-icon-close" aria-hidden="true" />
            </button>
            <div className="feed-auth-modal-badge">Personal Annotation</div>
            <h3 className="feed-auth-modal-title">
              {savedNote ? 'Edit Note for Post' : 'Add Note to Post'}
            </h3>
            <p className="feed-auth-modal-desc">
              Save private thoughts, reminders, or item highlights about this post.
            </p>

            <form onSubmit={handleSaveNote} style={{ width: '100%' }}>
              <textarea
                className="post-note-textarea"
                placeholder="Type your personal note or reminder here..."
                rows={4}
                value={noteInputText}
                onChange={(e) => setNoteInputText(e.target.value)}
                autoFocus
              />
              <div className="feed-auth-modal-actions" style={{ marginTop: 14 }}>
                <button type="submit" className="feed-auth-modal-primary-btn">
                  Save Note
                </button>
                <button
                  type="button"
                  className="feed-auth-modal-secondary-btn"
                  onClick={() => setShowNoteModal(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </article>
  );
}
