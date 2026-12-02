import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import TopNav from '../components/TopNav';
import PostModal from '../social/PostModal';
import UserAccountModal from '../social/UserAccountModal';
import FeedCard from '../components/FeedCard';
import BetaSampleBanner from '../components/BetaSampleBanner';
import { getLocationByZip, getStoredZipCode, setStoredZipCode } from '../utils/location';
import './Home.css';

const DEFAULT_POSTS = [
  {
    id: 'post-1',
    username: 'User101',
    avatar: 'U',
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80',
    caption: 'Best adobo in town - savory, tender, and deeply satisfying!',
    rating: 5,
    isRatingPublic: true,
    likes: 14,
    likedBy: ['FoodExplorer'],
    comments: [
      {
        id: 'comm-1',
        username: 'FoodExplorer',
        avatar: 'F',
        text: 'Totally agree, the sauce is incredible and rich in flavor!',
        timestamp: '2 hours ago',
        replies: [
          {
            id: 'reply-1',
            username: 'User101',
            avatar: 'U',
            text: 'Glad you tried it! Ask for extra toasted garlic next time.',
            timestamp: '1 hour ago',
          },
        ],
      },
      {
        id: 'comm-2',
        username: 'BookLoverPH',
        avatar: 'B',
        text: 'Adding this to my weekend culinary roadmap.',
        timestamp: '45 mins ago',
        replies: [],
      },
    ],
    zipCode: '1001',
    createdAt: '2026-09-20T10:00:00Z',
    userJoinedAt: '2025-08-15', // Book Connoisseur (1 to 2 Years)
    shopName: "Grandma's Heritage Kitchen",
    shopId: 'grandmas-kitchen',
  },
  {
    id: 'post-2',
    username: 'FoodExplorer',
    avatar: 'F',
    image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600&auto=format&fit=crop&q=80',
    caption: 'Delicious artisan treats made with local ingredients.',
    rating: 5,
    isRatingPublic: true,
    likes: 22,
    likedBy: [],
    comments: [
      {
        id: 'comm-3',
        username: 'Alex Explorer',
        avatar: 'A',
        text: 'Are these available for nationwide delivery?',
        timestamp: '3 hours ago',
        replies: [
          {
            id: 'reply-2',
            username: 'FoodExplorer',
            avatar: 'F',
            text: 'Yes! They ship fresh batches every Wednesday.',
            timestamp: '2 hours ago',
          },
        ],
      },
    ],
    zipCode: '1002',
    createdAt: '2026-09-21T14:30:00Z',
    userJoinedAt: '2024-03-10', // Bibliophile (2 to 3 Years)
    shopName: 'Artisan Crafts & Essentials',
    shopId: 'artisan-crafts',
  },
  {
    id: 'post-3',
    username: 'ScholarElena',
    avatar: 'S',
    image: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=600&auto=format&fit=crop&q=80',
    caption: 'Creative sound recording session in pristine acoustic architecture.',
    rating: 5,
    isRatingPublic: true,
    likes: 38,
    likedBy: ['User101'],
    comments: [],
    zipCode: '1003',
    createdAt: '2026-09-18T11:00:00Z',
    userJoinedAt: '2022-08-20', // Literary Scholar (3 to 5 Years)
    shopName: 'Discovery Sound Studio',
    shopId: 'grandmas-kitchen',
  },
  {
    id: 'post-4',
    username: 'MasterArchivist',
    avatar: 'M',
    image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=600&auto=format&fit=crop&q=80',
    caption: 'Six years cataloging handcrafted heirloom jewelry and authentic island heritage.',
    rating: 5,
    isRatingPublic: true,
    likes: 64,
    likedBy: ['FoodExplorer', 'User101'],
    comments: [],
    zipCode: '1004',
    createdAt: '2026-09-15T09:20:00Z',
    userJoinedAt: '2020-02-10', // Grand Archivist (5+ Years)
    shopName: 'Island Delicacies',
    shopId: 'artisan-crafts',
  },
];

export default function Home() {
  const { user } = useAuth();
  const currentUsername = user?.username || user?.name || 'Alex Explorer';

  const [search, setSearch] = useState('');
  const [zipCode, setZipCodeState] = useState(() => getStoredZipCode());

  const handleZipCodeChange = (val) => {
    setZipCodeState(val);
    setStoredZipCode(val);
  };

  useEffect(() => {
    const handleZipSync = (e) => {
      setZipCodeState(e.detail !== undefined ? e.detail : getStoredZipCode());
    };
    window.addEventListener('zipcode_changed', handleZipSync);
    return () => window.removeEventListener('zipcode_changed', handleZipSync);
  }, []);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [hasPosted, setHasPosted] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [selectedUserAccount, setSelectedUserAccount] = useState(null);

  const [posts, setPosts] = useState(() => {
    try {
      const saved = localStorage.getItem('minimal_site_social_posts');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Ensure default fields exist on saved items
        return parsed.map((p) => ({
          ...p,
          likes: p.likes ?? 0,
          likedBy: p.likedBy || [],
          comments: p.comments || [],
          isRatingPublic: p.isRatingPublic !== undefined ? p.isRatingPublic : true,
          zipCode: p.zipCode || '1001',
        }));
      }
      return DEFAULT_POSTS;
    } catch {
      return DEFAULT_POSTS;
    }
  });

  // Track saved posts from localStorage
  const [savedPostIds, setSavedPostIds] = useState(() => {
    try {
      const stored = localStorage.getItem('minimal_site_saved_posts');
      if (!stored) return new Set();
      const parsed = JSON.parse(stored);
      return new Set(parsed.map((item) => item.postId || item.id));
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('minimal_site_social_posts', JSON.stringify(posts));
    } catch {
      // LocalStorage error handling
    }
  }, [posts]);

  const handleAddPost = (newPost) => {
    const isVerifiedShop = user?.role === 'Owner' && user.is_verified === true;
    const postWithMeta = {
      ...newPost,
      isShopOwnerPost: user?.role === 'Owner',
      isVerifiedShop,
      ownerEmail: user?.email || '',
      shopName: user?.role === 'Owner'
        ? (user.shop?.name || newPost.shopName || `${user.name || 'My'}'s Shop`)
        : newPost.shopName,
      shopId: user?.role === 'Owner'
        ? (user.email || newPost.shopId)
        : newPost.shopId,
      likes: 0,
      likedBy: [],
      comments: [],
      isRatingPublic: newPost.isRatingPublic !== undefined ? newPost.isRatingPublic : true,
      zipCode: newPost.zipCode || zipCode || '1001',
    };
    setPosts([postWithMeta, ...posts]);
    setHasPosted(true);
  };

  const handleRemovePost = (postId) => {
    if (user?.role !== 'Dev' || !window.confirm('Remove this post from the community feed? This cannot be undone.')) return;
    setPosts((currentPosts) => currentPosts.filter((post) => post.id !== postId));
  };

  const handlePostButtonClick = () => {
    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }
    if (hasPosted) {
      return;
    }
    setIsPostModalOpen(true);
  };

  // Toggle Like on other user's post
  const handleToggleLike = (postId) => {
    setPosts((prevPosts) =>
      prevPosts.map((p) => {
        if (p.id !== postId) return p;
        const likedBy = Array.isArray(p.likedBy) ? p.likedBy : [];
        const isAlreadyLiked = likedBy.includes(currentUsername) || p.isLiked;
        let newLikedBy;
        let newLikes = Number(p.likes) || 0;

        if (isAlreadyLiked) {
          newLikedBy = likedBy.filter((u) => u !== currentUsername);
          newLikes = Math.max(0, newLikes - 1);
        } else {
          newLikedBy = [...likedBy, currentUsername];
          newLikes = newLikes + 1;
        }

        return {
          ...p,
          likes: newLikes,
          likedBy: newLikedBy,
          isLiked: !isAlreadyLiked,
        };
      })
    );
  };

  // Toggle rating visibility (public vs private) for author's rating
  const handleToggleRatingPrivacy = (postId) => {
    setPosts((prevPosts) =>
      prevPosts.map((p) => {
        if (p.id !== postId) return p;
        const currentPublic = p.isRatingPublic !== false;
        return {
          ...p,
          isRatingPublic: !currentPublic,
        };
      })
    );
  };

  // Save post to Profile
  const handleToggleSavePost = (post) => {
    try {
      const stored = localStorage.getItem('minimal_site_saved_posts');
      const list = stored ? JSON.parse(stored) : [];
      const targetId = `saved-post-${post.id}`;
      const existingIndex = list.findIndex(
        (item) => item.id === targetId || item.postId === post.id
      );
      let updated;

      if (existingIndex >= 0) {
        updated = list.filter((_, idx) => idx !== existingIndex);
      } else {
        const newSaved = {
          id: targetId,
          postId: post.id,
          category: 'Social Post',
          theme: 'social',
          title: post.caption || `Post by ${post.username}`,
          shop: `@${post.username}`,
          author: post.username,
          avatar: post.avatar,
          image: post.image,
          price: `${post.rating || 5} Rating`,
          rating: post.rating || 5,
          likes: post.likes || 0,
          isPublic: true,
          savedAt: new Date().toISOString(),
        };
        updated = [newSaved, ...list];
      }

      localStorage.setItem('minimal_site_saved_posts', JSON.stringify(updated));
      setSavedPostIds(new Set(updated.map((item) => item.postId || item.id)));
    } catch {
      // LocalStorage error handling
    }
  };

  // Comment on post
  const handleAddComment = (postId, commentText) => {
    if (!commentText || !commentText.trim()) return;
    const authorName = user?.username || user?.name || 'Alex Explorer';
    const authorAvatar = user?.avatar || authorName.charAt(0).toUpperCase();

    const newComment = {
      id: `comm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      username: authorName,
      avatar: authorAvatar,
      text: commentText.trim(),
      timestamp: 'Just now',
      replies: [],
    };

    setPosts((prevPosts) =>
      prevPosts.map((p) => {
        if (p.id !== postId) return p;
        const currentComments = Array.isArray(p.comments) ? p.comments : [];
        return {
          ...p,
          comments: [...currentComments, newComment],
        };
      })
    );
  };

  // Reply to another user's comment (nested replies)
  const handleAddReply = (postId, parentCommentId, replyText) => {
    if (!replyText || !replyText.trim()) return;
    const authorName = user?.username || user?.name || 'Alex Explorer';
    const authorAvatar = user?.avatar || authorName.charAt(0).toUpperCase();

    const newReply = {
      id: `reply-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      username: authorName,
      avatar: authorAvatar,
      text: replyText.trim(),
      timestamp: 'Just now',
    };

    setPosts((prevPosts) =>
      prevPosts.map((p) => {
        if (p.id !== postId) return p;
        const currentComments = Array.isArray(p.comments) ? p.comments : [];
        const updatedComments = currentComments.map((c) => {
          if (c.id !== parentCommentId) return c;
          const currentReplies = Array.isArray(c.replies) ? c.replies : [];
          return {
            ...c,
            replies: [...currentReplies, newReply],
          };
        });
        return {
          ...p,
          comments: updatedComments,
        };
      })
    );
  };

  // Like or unlike a comment (or reply) using the bookmark like icon
  const handleToggleLikeComment = (postId, commentId, parentCommentId = null) => {
    setPosts((prevPosts) =>
      prevPosts.map((p) => {
        if (p.id !== postId) return p;
        const currentComments = Array.isArray(p.comments) ? p.comments : [];

        const updatedComments = currentComments.map((c) => {
          if (!parentCommentId && c.id === commentId) {
            // Top-level comment
            const likedBy = Array.isArray(c.likedBy) ? c.likedBy : [];
            const isLiked = likedBy.includes(currentUsername);
            const newLikedBy = isLiked
              ? likedBy.filter((u) => u !== currentUsername)
              : [...likedBy, currentUsername];
            const currentLikes = Number(c.likes) || 0;
            const newLikes = isLiked ? Math.max(0, currentLikes - 1) : currentLikes + 1;

            return {
              ...c,
              likes: newLikes,
              likedBy: newLikedBy,
            };
          }

          if (parentCommentId && c.id === parentCommentId) {
            // Reply under this comment
            const currentReplies = Array.isArray(c.replies) ? c.replies : [];
            const updatedReplies = currentReplies.map((r) => {
              if (r.id !== commentId) return r;
              const likedBy = Array.isArray(r.likedBy) ? r.likedBy : [];
              const isLiked = likedBy.includes(currentUsername);
              const newLikedBy = isLiked
                ? likedBy.filter((u) => u !== currentUsername)
                : [...likedBy, currentUsername];
              const currentLikes = Number(r.likes) || 0;
              const newLikes = isLiked ? Math.max(0, currentLikes - 1) : currentLikes + 1;

              return {
                ...r,
                likes: newLikes,
                likedBy: newLikedBy,
              };
            });

            return {
              ...c,
              replies: updatedReplies,
            };
          }

          return c;
        });

        return {
          ...p,
          comments: updatedComments,
        };
      })
    );
  };

  const filteredPosts = posts.filter((p) => {
    const loc = getLocationByZip(p.zipCode);
    const matchesSearch =
      !search ||
      p.caption.toLowerCase().includes(search.toLowerCase()) ||
      p.username.toLowerCase().includes(search.toLowerCase()) ||
      loc.toLowerCase().includes(search.toLowerCase()) ||
      (p.zipCode && p.zipCode.includes(search));
    const matchesZip = !zipCode || (p.zipCode && p.zipCode.includes(zipCode));
    return matchesSearch && matchesZip;
  });

  return (
    <div className="book-app-page social-tab-page">
      {/* Apple-inspired top navigation */}
      <TopNav
        isSocial={true}
        onPostClick={handlePostButtonClick}
        isPostDisabled={hasPosted}
        postButtonText={hasPosted ? 'POSTED' : 'POST'}
        search={search}
        onSearchChange={setSearch}
        zipCode={zipCode}
        onZipCodeChange={handleZipCodeChange}
      />

      {/* Book-Inspired Main Stage with Side Creases/Margins */}
      <main className="book-stage">
        <div className="book-page-wrapper">
          <div className="book-margin-line left-line" aria-hidden="true" />

          <div className="book-page-content">
            <BetaSampleBanner />
            <div className="social-post-feed">
              {filteredPosts.map((post, index) => {
                const isLiked =
                  (Array.isArray(post.likedBy) &&
                    post.likedBy.includes(currentUsername)) ||
                  Boolean(post.isLiked);
                const isSaved =
                  savedPostIds.has(post.id) ||
                  savedPostIds.has(`saved-post-${post.id}`);

                return (
                  <FeedCard
                    key={post.id}
                    post={post}
                    postNumber={index + 1}
                    currentUser={user}
                    isLiked={isLiked}
                    isSaved={isSaved}
                    onLike={handleToggleLike}
                    onSave={handleToggleSavePost}
                    onAddComment={handleAddComment}
                    onAddReply={handleAddReply}
                    onLikeComment={handleToggleLikeComment}
                    onToggleRatingPrivacy={handleToggleRatingPrivacy}
                    onRemovePost={handleRemovePost}
                    onUserClick={() => setSelectedUserAccount(post.username)}
                  />
                );
              })}

              {filteredPosts.length === 0 && (
                <div className="empty-feed-placeholder">
                  <p>No posts found matching your search.</p>
                  <button
                    type="button"
                    className="clear-search-btn"
                    onClick={() => {
                      setSearch('');
                      setZipCode('');
                    }}
                  >
                    Clear Filters
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="book-margin-line right-line" aria-hidden="true" />
        </div>
      </main>

      {/* Post Creation Modal */}
      <PostModal
        isOpen={isPostModalOpen}
        onClose={() => setIsPostModalOpen(false)}
        onAddPost={handleAddPost}
        currentUser={user}
      />

      {/* Member Account History Modal */}
      <UserAccountModal
        userProfile={selectedUserAccount}
        onClose={() => setSelectedUserAccount(null)}
      />

      {/* Auth Pop-up for guests clicking POST */}
      {isAuthModalOpen && (
        <div
          className="feed-auth-modal-backdrop"
          onClick={() => setIsAuthModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="feed-auth-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="feed-auth-modal-close"
              onClick={() => setIsAuthModalOpen(false)}
              aria-label="Close"
            >
              <span className="ui-icon ui-icon-close" aria-hidden="true" />
            </button>
            <div className="feed-auth-modal-badge">Community Voices</div>
            <h3 className="feed-auth-modal-title">Join the Chronicle</h3>
            <p className="feed-auth-modal-desc">
              Every voice shapes the story. Create an account or log in to publish posts and share local discoveries with the community.
            </p>
            <div className="feed-auth-modal-actions">
              <button
                type="button"
                className="feed-auth-modal-primary-btn"
                onClick={() => {
                  window.location.hash = '#/signup';
                }}
              >
                Create an Account
              </button>
              <button
                type="button"
                className="feed-auth-modal-secondary-btn"
                onClick={() => {
                  window.location.hash = '#/login';
                }}
              >
                Log In
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
