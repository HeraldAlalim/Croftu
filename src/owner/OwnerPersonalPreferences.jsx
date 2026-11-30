import { useState } from 'react';

const DEFAULT_SAVED_ITEMS = import.meta.env.DEV ? [
  {
    id: 'saved-1',
    category: 'Food',
    title: 'Crispy Pork Belly',
    shop: "Grandma's Kitchen",
    price: '₱800',
  },
  {
    id: 'saved-2',
    category: 'Product',
    title: 'Beaded Pearl Necklace',
    shop: 'Artisan Crafts',
    price: '₱800',
  },
  {
    id: 'saved-3',
    category: 'Services',
    title: 'Acoustic Sound Studio',
    shop: 'Discovery Studio',
    price: '₱800',
  },
] : [];

const DEFAULT_REVIEWS = import.meta.env.DEV ? [
  { id: 'user-post-1', caption: 'Best adobo in town - savory and tender!', date: '3 days ago', likes: 14, rating: 5 },
  { id: 'user-post-2', caption: 'Incredible acoustic space for creative sessions.', date: '1 week ago', likes: 22, rating: 5 },
] : [];

const INITIAL_ACTIVITY_LOGS = import.meta.env.DEV ? [
  { id: 'act-1', text: 'Authenticated session established via secure portal', time: 'Just now' },
  { id: 'act-2', text: 'Profile security check verified', time: '2 hours ago' },
  { id: 'act-3', text: 'Posted review for Crispy Pork Belly (5/5 Stars)', time: '3 days ago' },
  { id: 'act-4', text: 'Bookmarked 3 items to favorites', time: '5 days ago' },
] : [];

function readStoredArray(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    const parsed = stored ? JSON.parse(stored) : fallback;
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function readSavedItems() {
  const storedItems = readStoredArray('minimal_site_saved_posts', []);
  const storedIds = new Set(storedItems.map((item) => item.id));
  return [
    ...storedItems,
    ...DEFAULT_SAVED_ITEMS.filter((item) => !storedIds.has(item.id)),
  ].map((item) => ({
    ...item,
    isPublic: item.isPublic !== undefined ? item.isPublic : true,
  }));
}

export default function OwnerPersonalPreferences({ onChangePassword }) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(true);
  const [isSecurityOpen, setIsSecurityOpen] = useState(false);
  const [isActivityOpen, setIsActivityOpen] = useState(false);
  const [isReviewsOpen, setIsReviewsOpen] = useState(false);
  const [isBookmarksOpen, setIsBookmarksOpen] = useState(false);
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const [activityLogs] = useState(() => readStoredArray('minimal_site_activity_log', INITIAL_ACTIVITY_LOGS));
  const [savedItems, setSavedItems] = useState(readSavedItems);
  const [note, setNote] = useState(() => {
    try {
      return localStorage.getItem('minimal_site_user_note') ?? 'Note to your self: Remember to claim the weekend dining reward voucher!';
    } catch {
      return 'Note to your self: Remember to claim the weekend dining reward voucher!';
    }
  });
  const [saveStatus, setSaveStatus] = useState('Saved');

  const updateSavedItems = (update) => {
    setSavedItems((previous) => {
      const next = update(previous);
      try {
        localStorage.setItem('minimal_site_saved_posts', JSON.stringify(next));
      } catch {
        setSaveStatus('Error saving');
      }
      return next;
    });
  };

  const handleNoteChange = (event) => {
    const value = event.target.value;
    setNote(value);
    setSaveStatus('Saving...');
    try {
      localStorage.setItem('minimal_site_user_note', value);
      setTimeout(() => setSaveStatus('Saved'), 300);
    } catch {
      setSaveStatus('Error saving');
    }
  };

  return (
    <section className="owner-preferences-card" aria-labelledby="owner-preferences-heading">
      <button
        type="button"
        className={`owner-preferences-header ${isSettingsOpen ? 'open' : ''}`}
        onClick={() => setIsSettingsOpen((open) => !open)}
        aria-expanded={isSettingsOpen}
      >
        <span className="owner-preferences-heading-group">
          <span className="owner-preferences-icon-frame">
            <img src="/Icons/settings-darkgreen.svg" alt="" />
          </span>
          <span id="owner-preferences-heading" className="owner-preferences-title">Settings &amp; Preferences</span>
          <span className="owner-preferences-badge">5 Options</span>
        </span>
        <img
          src="/Icons/chevronDown.svg"
          alt=""
          className={`owner-preferences-chevron ${isSettingsOpen ? 'open' : ''}`}
        />
      </button>

      {isSettingsOpen && (
        <div className="owner-preferences-body">
          <p className="owner-preferences-description">
            Manage your account security, recent activity history, community feedback, and personal bookmarks.
          </p>

          <div className="owner-preferences-options">
            <PreferenceSection
              title="Account Security"
              icon="/Icons/shield.svg"
              badge="Argon2id Hash"
              isOpen={isSecurityOpen}
              onToggle={() => setIsSecurityOpen((open) => !open)}
            >
              <p>
                Your account is protected by a username and password stored as a salted Argon2id hash on this server.
                Choose a long, unique password.
              </p>
              <button type="button" className="owner-preferences-action" onClick={onChangePassword}>
                Change Password
              </button>
            </PreferenceSection>

            <PreferenceSection
              title="Recent Activity Log"
              icon="/Icons/recent-activity-header-darkgreen.svg"
              badge={`${activityLogs.length} Events`}
              isOpen={isActivityOpen}
              onToggle={() => setIsActivityOpen((open) => !open)}
            >
              <p>Chronological summary of your account and community events.</p>
              <div className="owner-preferences-activity-list">
                {activityLogs.map((log) => (
                  <div className="owner-preferences-activity-item" key={log.id}>
                    <span className="owner-preferences-activity-dot" aria-hidden="true" />
                    <div>
                      <span>{log.text}</span>
                      <small>{log.time}</small>
                    </div>
                  </div>
                ))}
              </div>
            </PreferenceSection>

            <PreferenceSection
              title="My Community Reviews"
              icon="/Icons/Comment.svg"
              badge={`${DEFAULT_REVIEWS.length} Reviews`}
              isOpen={isReviewsOpen}
              onToggle={() => setIsReviewsOpen((open) => !open)}
            >
              <p>Recent ratings and feedback shared with local shops.</p>
              <div className="owner-preferences-review-list">
                {DEFAULT_REVIEWS.map((review) => (
                  <article className="owner-preferences-review" key={review.id}>
                    <div>
                      <strong>{review.date}</strong>
                      <span>{review.likes} likes</span>
                    </div>
                    <p>&ldquo;{review.caption}&rdquo;</p>
                    <span className="owner-preferences-rating" aria-label={`${review.rating} out of 5 stars`}>
                      {'★'.repeat(review.rating)}
                    </span>
                  </article>
                ))}
              </div>
            </PreferenceSection>

            <PreferenceSection
              title="Saved Bookmarks"
              icon="/Icons/bookmark-darkgreen.svg"
              badge={`${savedItems.length} Saved`}
              isOpen={isBookmarksOpen}
              onToggle={() => setIsBookmarksOpen((open) => !open)}
            >
              <p>Bookmarked products, food, and services for quick access.</p>
              {savedItems.length ? (
                <div className="owner-preferences-bookmark-list">
                  {savedItems.map((item) => (
                    <article className="owner-preferences-bookmark" key={item.id}>
                      <div>
                        <small>{item.category} · {item.shop}</small>
                        <strong>{item.title}</strong>
                        <span>{item.price}</span>
                      </div>
                      <div className="owner-preferences-bookmark-actions">
                        <button
                          type="button"
                          onClick={() => updateSavedItems((items) =>
                            items.map((saved) => saved.id === item.id
                              ? { ...saved, isPublic: !saved.isPublic }
                              : saved))}
                          aria-label={item.isPublic !== false ? `Make ${item.title} private` : `Make ${item.title} public`}
                        >
                          {item.isPublic !== false ? 'Public' : 'Private'}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateSavedItems((items) => items.filter((saved) => saved.id !== item.id))}
                        >
                          Remove
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="owner-preferences-empty">No saved items yet.</p>
              )}
            </PreferenceSection>

            <PreferenceSection
              title="Note to Yourself"
              icon="/Icons/pencil-darkgreen.svg"
              badge={saveStatus}
              isOpen={isNoteOpen}
              onToggle={() => setIsNoteOpen((open) => !open)}
            >
              <label className="owner-preferences-note-label" htmlFor="owner-self-note">
                Private note (saved on this device)
              </label>
              <textarea
                id="owner-self-note"
                value={note}
                onChange={handleNoteChange}
                placeholder="Write a private note to yourself..."
                rows={3}
              />
            </PreferenceSection>
          </div>
        </div>
      )}
    </section>
  );
}

function PreferenceSection({ title, icon, badge, isOpen, onToggle, children }) {
  const headingId = `owner-preference-${title.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <section className="owner-preferences-option" aria-labelledby={headingId}>
      <button
        type="button"
        className={`owner-preferences-option-header ${isOpen ? 'open' : ''}`}
        onClick={onToggle}
        aria-expanded={isOpen}
      >
        <span className="owner-preferences-heading-group">
          <span className="owner-preferences-icon-frame">
            <img src={icon} alt="" />
          </span>
          <span id={headingId} className="owner-preferences-option-title">{title}</span>
          <span className="owner-preferences-badge">{badge}</span>
        </span>
        <img
          src="/Icons/chevronDown.svg"
          alt=""
          className={`owner-preferences-chevron ${isOpen ? 'open' : ''}`}
        />
      </button>
      {isOpen && <div className="owner-preferences-option-body">{children}</div>}
    </section>
  );
}
