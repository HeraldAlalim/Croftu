import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { mediaUrl } from '../utils/formatting';
import './DevDashboard.css';

const THEMES = ['food', 'product', 'services'];

const DEFAULT_SAMPLE_SUGGESTED_SHOPS = [
  {
    id: 'suggested-shop-1',
    name: "Aling Nena's Native Delicacies",
    category: 'Food',
    suggestedBy: 'tasty.user',
    submitterEmail: 'user@example.com',
    address: '124 Rizal St., Downtown',
    zipCode: '1001',
    contact: '+63 917 123 4567',
    description: 'Famous local shop for traditional bibingka, puto bumbong, and hot tsokolate.',
    status: 'pending',
    submittedAt: new Date(Date.now() - 3600000 * 6).toISOString(),
  },
  {
    id: 'suggested-shop-2',
    name: 'Green Leaf Hydroponics & Herbs',
    category: 'Product',
    suggestedBy: 'maria.customer',
    submitterEmail: 'maria@example.com',
    address: '45 Orchard Avenue',
    zipCode: '1002',
    contact: '+63 918 987 6543',
    description: 'Fresh organic herbs, microgreens, and potted culinary plants.',
    status: 'pending',
    submittedAt: new Date(Date.now() - 3600000 * 18).toISOString(),
  },
  {
    id: 'suggested-shop-3',
    name: 'Swift Stitch Tailoring & Alterations',
    category: 'Services',
    suggestedBy: 'tasty.user',
    submitterEmail: 'user@example.com',
    address: '88 Bonifacio Ave., Plaza Mall',
    zipCode: '1004',
    contact: '+63 920 334 5566',
    description: 'Same-day clothing repair, hem alteration, and custom bespoke uniforms.',
    status: 'pending',
    submittedAt: new Date(Date.now() - 3600000 * 30).toISOString(),
  },
];

const QUICK_DECLINE_REASONS = [
  'Not related to category',
  'Inappropriate or irrelevant content',
  'Duplicate or spam listing',
  'Missing or unclear item details',
  'Violates community guidelines',
];

const QUICK_SHOP_DECLINE_REASONS = [
  'Inaccurate or unverified shop address',
  'Invalid or unreachable contact number',
  'Duplicate storefront listing',
  'Shop is closed or no longer operating',
  'Inappropriate or spam submission',
  'Does not meet community vendor standards',
];

const SAMPLE_SUGGESTIONS = [
  {
    id: 'food-sample-1',
    theme: 'food',
    title: 'Homemade Crispy Bagnet with Atchara',
    category: 'Dinner',
    subcategory: 'Dinner',
    price: '₱280',
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80',
    author: { name: 'Maria Santos', avatar: 'M', isGuest: false },
    comments: [{ text: 'Locally cooked crispy pork bagnet with homemade pickled papaya atchara.' }],
    status: 'pending',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
  {
    id: 'product-sample-2',
    theme: 'product',
    title: 'Handwoven Balingasag Rattan Tote Bag',
    category: 'Handicrafts',
    subcategory: 'Handicrafts',
    price: '₱450',
    image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=600&auto=format&fit=crop&q=80',
    author: { name: 'Artisan Crafts PH', avatar: 'A', isGuest: false },
    comments: [{ text: '100% eco-friendly natural rattan tote crafted by local artisans.' }],
    status: 'pending',
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
  },
  {
    id: 'services-sample-3',
    theme: 'services',
    title: 'Weekend Acoustic Trio & Sound Rental',
    category: 'Entertainment',
    subcategory: 'Entertainment',
    price: '₱3,500',
    image: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=600&auto=format&fit=crop&q=80',
    author: { name: 'Discovery Sound Studio', avatar: 'D', isGuest: false },
    comments: [{ text: 'Live acoustic setup for intimate cafes, small weddings, and pop-up dinners.' }],
    status: 'pending',
    createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
  },
];

export default function DevDashboard() {
  const { accounts, updateAccount } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const initialTab = ['shops', 'listings'].includes(requestedTab) ? requestedTab : 'items';
  const [activeMainTab, setActiveMainTab] = useState(initialTab);

  // Sync tab with URL search params
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (['items', 'shops', 'listings'].includes(tabParam) && activeMainTab !== tabParam) {
      setActiveMainTab(tabParam);
    } else if (!tabParam && activeMainTab !== 'items') {
      setActiveMainTab('items');
    }
  }, [searchParams, activeMainTab]);

  const handleMainTabChange = (tab) => {
    setActiveMainTab(tab);
    setSearchParams(tab === 'items' ? {} : { tab });
  };

  // ── Items Suggestions State ──
  const [items, setItems] = useState([]);
  const [selectedTheme, setSelectedTheme] = useState('all');
  const [statusFilter, setStatusFilter] = useState('pending');
  const [search, setSearch] = useState('');
  const [listingSearch, setListingSearch] = useState('');
  const [actionError, setActionError] = useState('');

  // ── Suggested Shops State ──
  const [suggestedShops, setSuggestedShops] = useState([]);
  const [shopStatusFilter, setShopStatusFilter] = useState('pending');
  const [shopCategoryFilter, setShopCategoryFilter] = useState('all');
  const [shopSearch, setShopSearch] = useState('');

  // ── Modals & Action Notices ──
  const [declineTarget, setDeclineTarget] = useState(null);
  const [declineReason, setDeclineReason] = useState('');
  const [declineShopTarget, setDeclineShopTarget] = useState(null);
  const [declineShopReason, setDeclineShopReason] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  // ── Load All Item Suggestions across Food, Product, Services ──
  const loadAllSuggestions = () => {
    let combined = [];

    THEMES.forEach((theme) => {
      try {
        const key = `minimal_site_community_listings_${theme}`;
        const raw = localStorage.getItem(key);
        let list = raw ? JSON.parse(raw) : [];

        // Seed sample items if storage is totally empty
        if (!raw) {
          const sample = SAMPLE_SUGGESTIONS.filter((s) => s.theme === theme);
          if (sample.length > 0) {
            list = sample;
            localStorage.setItem(key, JSON.stringify(list));
          }
        }

        // Attach theme if missing and normalize status
        list = list.map((item) => ({
          ...item,
          theme: item.theme || theme,
          status: item.status || 'pending',
        }));

        combined = [...combined, ...list];
      } catch {
        // Continue loading remaining
      }
    });

    setItems(combined);
  };

  // ── Load Community Suggested Shops ──
  const loadSuggestedShops = () => {
    try {
      const raw = localStorage.getItem('minimal_site_community_suggested_shops');
      if (raw) {
        setSuggestedShops(JSON.parse(raw));
      } else {
        localStorage.setItem('minimal_site_community_suggested_shops', JSON.stringify(DEFAULT_SAMPLE_SUGGESTED_SHOPS));
        setSuggestedShops(DEFAULT_SAMPLE_SUGGESTED_SHOPS);
      }
    } catch {
      setSuggestedShops(DEFAULT_SAMPLE_SUGGESTED_SHOPS);
    }
  };

  useEffect(() => {
    loadAllSuggestions();
    loadSuggestedShops();
  }, []);

  // ── Update Item in Storage ──
  const updateItemInStorage = (updatedItem) => {
    const theme = updatedItem.theme || 'food';
    const key = `minimal_site_community_listings_${theme}`;
    try {
      const raw = localStorage.getItem(key);
      const list = raw ? JSON.parse(raw) : [];
      const updatedList = list.map((i) => (i.id === updatedItem.id ? updatedItem : i));
      localStorage.setItem(key, JSON.stringify(updatedList));

      // Dispatch event to keep public pages in sync
      window.dispatchEvent(
        new CustomEvent('community-discovery-moderated', {
          detail: { theme, item: updatedItem },
        })
      );
    } catch (err) {
      console.error('Failed to update suggestion in storage:', err);
    }
  };

  const handleRemoveCommunityItem = (item) => {
    if (!window.confirm(`Permanently remove "${item.title}" from community listings?`)) return;
    const theme = item.theme || 'food';
    const key = `minimal_site_community_listings_${theme}`;
    try {
      const raw = localStorage.getItem(key);
      const list = raw ? JSON.parse(raw) : [];
      localStorage.setItem(key, JSON.stringify(list.filter((entry) => entry.id !== item.id)));
      setItems((currentItems) => currentItems.filter((entry) => (
        entry.id !== item.id || (entry.theme || 'food') !== theme
      )));
      window.dispatchEvent(new CustomEvent('community-discovery-moderated', {
        detail: { theme, item: { ...item, status: 'deleted' }, deleted: true },
      }));
      setActionError('');
      setActionNotice(`Removed "${item.title}" from community listings.`);
      setTimeout(() => setActionNotice(''), 4000);
    } catch (error) {
      setActionError(`Could not remove this community listing: ${error.message}`);
    }
  };

  const handleRemoveOwnerOffering = async (owner, offering) => {
    if (!window.confirm(`Permanently remove "${offering.name}" from ${owner.shop?.name || owner.name}'s shop?`)) return;
    try {
      const offerings = Array.isArray(owner.shop?.offerings) ? owner.shop.offerings : [];
      const result = await updateAccount(owner.email, {
        shop: {
          ...owner.shop,
          offerings: offerings.filter((entry) => entry.id !== offering.id),
        },
      });
      if (result?.error) {
        setActionError(`Could not remove this shop listing: ${result.error}`);
        return;
      }
      setActionError('');
      setActionNotice(`Removed "${offering.name}" from ${owner.shop?.name || owner.name}'s shop.`);
      setTimeout(() => setActionNotice(''), 4000);
    } catch (error) {
      setActionError(`Could not remove this shop listing: ${error.message}`);
    }
  };

  // ── Update Suggested Shop in Storage ──
  const updateSuggestedShopInStorage = (updatedShop) => {
    try {
      const raw = localStorage.getItem('minimal_site_community_suggested_shops');
      const list = raw ? JSON.parse(raw) : DEFAULT_SAMPLE_SUGGESTED_SHOPS;
      const updatedList = list.map((s) => (s.id === updatedShop.id ? updatedShop : s));
      localStorage.setItem('minimal_site_community_suggested_shops', JSON.stringify(updatedList));
      setSuggestedShops(updatedList);

      window.dispatchEvent(
        new CustomEvent('community-suggested-shop-moderated', {
          detail: { shop: updatedShop },
        })
      );
    } catch (err) {
      console.error('Failed to update suggested shop:', err);
    }
  };

  // ── Item Actions: Approve, Decline, Restore ──
  const handleApprove = (item) => {
    const updated = {
      ...item,
      status: 'approved',
      reviewedAt: new Date().toISOString(),
    };

    setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
    updateItemInStorage(updated);
    setActionNotice(`Approved "${item.title}". It is now active in community listings.`);
    setTimeout(() => setActionNotice(''), 4000);
  };

  const openDeclineModal = (item) => {
    setDeclineTarget(item);
    setDeclineReason('Not related to category');
  };

  const handleSubmitDecline = (e) => {
    e.preventDefault();
    if (!declineTarget || !declineReason.trim()) return;

    const updated = {
      ...declineTarget,
      status: 'declined',
      declineReason: declineReason.trim(),
      declinedAt: new Date().toISOString(),
    };

    setItems((prev) => prev.map((i) => (i.id === declineTarget.id ? updated : i)));
    updateItemInStorage(updated);
    setActionNotice(`Declined "${declineTarget.title}" (${declineReason.trim()}). Removed from public view.`);
    setDeclineTarget(null);
    setDeclineReason('');
    setTimeout(() => setActionNotice(''), 4000);
  };

  const handleRestore = (item) => {
    const updated = {
      ...item,
      status: 'pending',
      declineReason: null,
    };

    setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
    updateItemInStorage(updated);
    setActionNotice(`Restored "${item.title}" to Pending Review.`);
    setTimeout(() => setActionNotice(''), 4000);
  };

  // ── Shop Actions: Approve, Decline, Restore ──
  const handleApproveShop = (shop) => {
    const updated = {
      ...shop,
      status: 'approved',
      reviewedAt: new Date().toISOString(),
    };
    updateSuggestedShopInStorage(updated);
    setActionNotice(`Approved shop "${shop.name}". It is now approved and released to the public!`);
    setTimeout(() => setActionNotice(''), 4000);
  };

  const openDeclineShopModal = (shop) => {
    setDeclineShopTarget(shop);
    setDeclineShopReason('Inaccurate or unverified shop address');
  };

  const handleSubmitDeclineShop = (e) => {
    e.preventDefault();
    if (!declineShopTarget || !declineShopReason.trim()) return;

    const updated = {
      ...declineShopTarget,
      status: 'declined',
      declineReason: declineShopReason.trim(),
      reviewedAt: new Date().toISOString(),
    };

    updateSuggestedShopInStorage(updated);
    setActionNotice(`Declined shop "${declineShopTarget.name}" (${declineShopReason.trim()}). Removed from public release queue.`);
    setDeclineShopTarget(null);
    setDeclineShopReason('');
    setTimeout(() => setActionNotice(''), 4000);
  };

  const handleRestoreShop = (shop) => {
    const updated = {
      ...shop,
      status: 'pending',
      declineReason: null,
    };

    updateSuggestedShopInStorage(updated);
    setActionNotice(`Restored shop "${shop.name}" to pending review.`);
    setTimeout(() => setActionNotice(''), 4000);
  };

  // ── Filtered Item Suggestions ──
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesTheme = selectedTheme === 'all' || item.theme === selectedTheme;
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const query = search.trim().toLowerCase();
      const matchesSearch =
        !query ||
        item.title?.toLowerCase().includes(query) ||
        item.category?.toLowerCase().includes(query) ||
        item.subcategory?.toLowerCase().includes(query) ||
        item.author?.name?.toLowerCase().includes(query) ||
        item.comments?.[0]?.text?.toLowerCase().includes(query);

      return matchesTheme && matchesStatus && matchesSearch;
    });
  }, [items, selectedTheme, statusFilter, search]);

  // ── Filtered Suggested Shops ──
  const filteredShops = useMemo(() => {
    return suggestedShops.filter((shop) => {
      const matchesStatus = shopStatusFilter === 'all' || shop.status === shopStatusFilter;
      const matchesCategory =
        shopCategoryFilter === 'all' ||
        shop.category?.toLowerCase() === shopCategoryFilter.toLowerCase();
      const query = shopSearch.trim().toLowerCase();
      const matchesSearch =
        !query ||
        shop.name?.toLowerCase().includes(query) ||
        shop.category?.toLowerCase().includes(query) ||
        shop.suggestedBy?.toLowerCase().includes(query) ||
        shop.submitterEmail?.toLowerCase().includes(query) ||
        shop.address?.toLowerCase().includes(query) ||
        shop.description?.toLowerCase().includes(query);

      return matchesStatus && matchesCategory && matchesSearch;
    });
  }, [suggestedShops, shopStatusFilter, shopCategoryFilter, shopSearch]);

  const ownerListings = useMemo(() => {
    const query = listingSearch.trim().toLowerCase();
    return accounts.flatMap((owner) => (
      owner.role === 'Owner' && !owner.deletedAt
        ? (Array.isArray(owner.shop?.offerings) ? owner.shop.offerings : [])
          .map((offering) => ({ owner, offering }))
          .filter(({ owner: account, offering }) => !query || [
            offering.name,
            offering.category,
            offering.subcategory,
            account.name,
            account.shop?.name,
            account.email,
          ].some((value) => String(value || '').toLowerCase().includes(query)))
        : []
    ));
  }, [accounts, listingSearch]);

  const pendingItemsCount = items.filter((i) => i.status === 'pending').length;
  const pendingShopsCount = suggestedShops.filter((s) => s.status === 'pending').length;
  const totalPendingReviews = pendingItemsCount + pendingShopsCount;

  return (
    <section className="dev-dashboard">
      {/* ── Top Header ── */}
      <div className="dev-dashboard-header">
        <div>
          <p className="eyebrow">Community Moderation Suite</p>
          <h1>Community</h1>
          <p>
            Review community suggested shops and user item recommendations for Food, Products, and Services. Review authenticity and verify details before releasing to the public.
          </p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
          <span className="pending-count">{totalPendingReviews} pending reviews</span>
        </div>
      </div>

      {actionNotice && <div className="dev-alert dev-alert-success" style={{ marginBottom: '16px' }}>{actionNotice}</div>}
      {actionError && <p className="account-review-error" role="alert">{actionError}</p>}

      {/* ── Primary Main Tabs: Item Suggestions vs Suggested Shops ── */}
      <div className="dev-main-tabs" role="tablist" aria-label="Community Moderation Sections">
        <button
          type="button"
          className={`dev-main-tab-btn ${activeMainTab === 'items' ? 'active' : ''}`}
          onClick={() => handleMainTabChange('items')}
        >
          🍲 Item Suggestions ({pendingItemsCount} pending)
        </button>
        <button
          type="button"
          className={`dev-main-tab-btn ${activeMainTab === 'shops' ? 'active' : ''}`}
          onClick={() => handleMainTabChange('shops')}
        >
          🏪 Community Suggested Shops ({pendingShopsCount} pending)
        </button>
        <button
          type="button"
          className={`dev-main-tab-btn ${activeMainTab === 'listings' ? 'active' : ''}`}
          onClick={() => handleMainTabChange('listings')}
        >
          🛍️ Shop Owner Listings
        </button>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          TAB 1: COMMUNITY SUGGESTED SHOPS (Review before release to public)
          ══════════════════════════════════════════════════════════════════ */}
      {activeMainTab === 'shops' && (
        <div className="dev-shops-moderation-section">
          {/* Search bar */}
          <label className="dev-search">
            Search Suggested Shops
            <input
              value={shopSearch}
              onChange={(e) => setShopSearch(e.target.value)}
              placeholder="Search by shop name, category, submitter user, location, or details..."
            />
          </label>

          {/* Filters Row */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="dev-chip-btn"
              style={{
                background: shopStatusFilter === 'pending' ? 'var(--color-forest, #2E3825)' : '#FAF7F0',
                color: shopStatusFilter === 'pending' ? '#FFF7E8' : 'var(--color-forest, #2E3825)',
                fontWeight: '700',
              }}
              onClick={() => setShopStatusFilter('pending')}
            >
              Pending Review ({suggestedShops.filter((s) => s.status === 'pending').length})
            </button>
            <button
              type="button"
              className="dev-chip-btn"
              style={{
                background: shopStatusFilter === 'approved' ? '#047857' : '#FAF7F0',
                color: shopStatusFilter === 'approved' ? '#FFFFFF' : 'var(--color-forest, #2E3825)',
                fontWeight: '700',
              }}
              onClick={() => setShopStatusFilter('approved')}
            >
              Approved & Released ({suggestedShops.filter((s) => s.status === 'approved').length})
            </button>
            <button
              type="button"
              className="dev-chip-btn"
              style={{
                background: shopStatusFilter === 'declined' ? '#B91C1C' : '#FAF7F0',
                color: shopStatusFilter === 'declined' ? '#FFFFFF' : 'var(--color-forest, #2E3825)',
                fontWeight: '700',
              }}
              onClick={() => setShopStatusFilter('declined')}
            >
              Declined ({suggestedShops.filter((s) => s.status === 'declined').length})
            </button>
            <button
              type="button"
              className="dev-chip-btn"
              style={{
                background: shopStatusFilter === 'all' ? '#4B5563' : '#FAF7F0',
                color: shopStatusFilter === 'all' ? '#FFFFFF' : 'var(--color-forest, #2E3825)',
                fontWeight: '700',
              }}
              onClick={() => setShopStatusFilter('all')}
            >
              All Statuses ({suggestedShops.length})
            </button>
          </div>

          {/* Category Tabs for Shops */}
          <div className="dev-view-tabs" role="tablist" aria-label="Shop Category Filter">
            <button
              type="button"
              className={`dev-tab-btn ${shopCategoryFilter === 'all' ? 'active' : ''}`}
              onClick={() => setShopCategoryFilter('all')}
            >
              All Categories ({suggestedShops.length})
            </button>
            <button
              type="button"
              className={`dev-tab-btn ${shopCategoryFilter === 'food' ? 'active' : ''}`}
              onClick={() => setShopCategoryFilter('food')}
            >
              🍲 Food
            </button>
            <button
              type="button"
              className={`dev-tab-btn ${shopCategoryFilter === 'product' ? 'active' : ''}`}
              onClick={() => setShopCategoryFilter('product')}
            >
              🛍️ Products
            </button>
            <button
              type="button"
              className={`dev-tab-btn ${shopCategoryFilter === 'services' ? 'active' : ''}`}
              onClick={() => setShopCategoryFilter('services')}
            >
              🛠️ Services
            </button>
          </div>

          {/* List of Suggested Shops */}
          <div className="dev-suggested-shops-grid" style={{ display: 'grid', gap: '16px', marginTop: '16px' }}>
            {filteredShops.length > 0 ? (
              filteredShops.map((shop) => (
                <article key={shop.id} className="dev-shop-review-card">
                  <div className="dev-shop-card-header">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                        <span className="dev-shop-cat-badge">{shop.category || 'Local Shop'}</span>
                        <span className={`application-status ${shop.status || 'pending'}`}>
                          {shop.status === 'approved' ? 'Approved & Released' : shop.status || 'pending'}
                        </span>
                      </div>
                      <h2 className="dev-shop-card-title">{shop.name}</h2>
                    </div>

                    <div className="dev-shop-submitter-badge">
                      <span className="dev-author-badge">
                        {(shop.suggestedBy || shop.submitterEmail || 'U').charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <div style={{ fontWeight: '700', fontSize: '0.82rem', color: 'var(--color-forest, #2E3825)' }}>
                          Suggested by {shop.suggestedBy || 'Community User'}
                        </div>
                        {shop.submitterEmail && (
                          <div style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>
                            {shop.submitterEmail}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Shop Details */}
                  <div className="dev-shop-card-body">
                    <div className="dev-shop-detail-grid">
                      <div className="dev-shop-detail-item">
                        <strong>📍 Address:</strong>
                        <span>{shop.address || 'Address not provided'} {shop.zipCode ? `(ZIP: ${shop.zipCode})` : ''}</span>
                      </div>
                      {shop.contact && (
                        <div className="dev-shop-detail-item">
                          <strong>📞 Contact:</strong>
                          <span>{shop.contact}</span>
                        </div>
                      )}
                      {shop.submittedAt && (
                        <div className="dev-shop-detail-item">
                          <strong>⏱️ Submitted:</strong>
                          <span>{new Date(shop.submittedAt).toLocaleDateString()}</span>
                        </div>
                      )}
                    </div>

                    {shop.description && (
                      <div className="dev-suggestion-note">
                        <strong>Shop Description & Offering:</strong> {shop.description}
                      </div>
                    )}

                    {shop.status === 'declined' && shop.declineReason && (
                      <div className="dev-decline-reason-box" style={{ marginTop: '10px' }}>
                        <strong>Decline Reason:</strong> {shop.declineReason}
                      </div>
                    )}
                  </div>

                  {/* Action Bar */}
                  <div className="dev-suggestion-footer">
                    <div>
                      <small style={{ color: 'var(--color-text-muted)' }}>ID: {shop.id}</small>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {shop.status !== 'approved' && (
                        <button
                          type="button"
                          className="dev-btn-submit"
                          style={{ padding: '8px 18px', fontSize: '0.85rem' }}
                          onClick={() => handleApproveShop(shop)}
                        >
                          Approve & Release to Public
                        </button>
                      )}

                      {shop.status !== 'declined' && (
                        <button
                          type="button"
                          className="decline-button"
                          style={{ padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: '700' }}
                          onClick={() => openDeclineShopModal(shop)}
                        >
                          Decline Shop
                        </button>
                      )}

                      {shop.status === 'declined' && (
                        <button
                          type="button"
                          className="dev-tab-btn"
                          style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                          onClick={() => handleRestoreShop(shop)}
                        >
                          Restore to Pending
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))
            ) : (
              <div className="empty-approval-state" style={{ textAlign: 'center', padding: '36px' }}>
                <div>
                  <p style={{ fontSize: '2rem', margin: '0 0 10px' }}>🏪</p>
                  <h3>No suggested shops found in this filter.</h3>
                  <p style={{ color: 'var(--color-text-muted)', margin: 0 }}>
                    Switch status filters or clear search query to inspect other shop submissions.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          TAB 2: COMMUNITY ITEM SUGGESTIONS (Food, Products, Services)
          ══════════════════════════════════════════════════════════════════ */}
      {activeMainTab === 'items' && (
        <div className="dev-items-moderation-section">
          {/* Search Bar */}
          <label className="dev-search">
            Search Suggestions
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by title, author, keyword, or category..."
            />
          </label>

          {/* Theme Category Filter Tabs */}
          <div className="dev-view-tabs" role="tablist" aria-label="Theme Filter">
            <button
              type="button"
              className={`dev-tab-btn ${selectedTheme === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedTheme('all')}
            >
              All Categories ({items.length})
            </button>
            <button
              type="button"
              className={`dev-tab-btn ${selectedTheme === 'food' ? 'active' : ''}`}
              onClick={() => setSelectedTheme('food')}
            >
              🍲 Food ({items.filter((i) => i.theme === 'food').length})
            </button>
            <button
              type="button"
              className={`dev-tab-btn ${selectedTheme === 'product' ? 'active' : ''}`}
              onClick={() => setSelectedTheme('product')}
            >
              🛍️ Products ({items.filter((i) => i.theme === 'product').length})
            </button>
            <button
              type="button"
              className={`dev-tab-btn ${selectedTheme === 'services' ? 'active' : ''}`}
              onClick={() => setSelectedTheme('services')}
            >
              🛠️ Services ({items.filter((i) => i.theme === 'services').length})
            </button>
          </div>

          {/* Status Pill Switcher */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="dev-chip-btn"
              style={{
                background: statusFilter === 'pending' ? 'var(--color-forest, #2E3825)' : '#FAF7F0',
                color: statusFilter === 'pending' ? '#FFF7E8' : 'var(--color-forest, #2E3825)',
              }}
              onClick={() => setStatusFilter('pending')}
            >
              Pending Review ({items.filter((i) => i.status === 'pending').length})
            </button>
            <button
              type="button"
              className="dev-chip-btn"
              style={{
                background: statusFilter === 'approved' ? '#047857' : '#FAF7F0',
                color: statusFilter === 'approved' ? '#FFFFFF' : 'var(--color-forest, #2E3825)',
              }}
              onClick={() => setStatusFilter('approved')}
            >
              Approved ({items.filter((i) => i.status === 'approved').length})
            </button>
            <button
              type="button"
              className="dev-chip-btn"
              style={{
                background: statusFilter === 'declined' ? '#B91C1C' : '#FAF7F0',
                color: statusFilter === 'declined' ? '#FFFFFF' : 'var(--color-forest, #2E3825)',
              }}
              onClick={() => setStatusFilter('declined')}
            >
              Declined ({items.filter((i) => i.status === 'declined').length})
            </button>
            <button
              type="button"
              className="dev-chip-btn"
              style={{
                background: statusFilter === 'all' ? '#4B5563' : '#FAF7F0',
                color: statusFilter === 'all' ? '#FFFFFF' : 'var(--color-forest, #2E3825)',
              }}
              onClick={() => setStatusFilter('all')}
            >
              All Statuses ({items.length})
            </button>
          </div>

          {/* List of Suggestions */}
          <div className="dev-suggestion-grid">
            {filteredItems.length > 0 ? (
              filteredItems.map((item) => {
                const authorName = item.author?.name || 'Community Member';
                const authorInitial = (authorName.charAt(0) || 'C').toUpperCase();
                const commentText = item.comments?.[0]?.text || 'No comment provided with suggestion.';

                return (
                  <article key={item.id} className="dev-suggestion-card">
                    {/* Media Thumbnail */}
                    <div className="dev-suggestion-media">
                      {item.image ? (
                        <img src={mediaUrl(item.image)} alt={item.title} loading="lazy" />
                      ) : (
                        <div
                          style={{
                            display: 'grid',
                            placeItems: 'center',
                            height: '100%',
                            color: 'var(--color-text-muted)',
                            fontSize: '2rem',
                          }}
                        >
                          🍲
                        </div>
                      )}
                    </div>

                    {/* Content Body */}
                    <div className="dev-suggestion-body">
                      <div className="dev-suggestion-top">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span className={`dev-theme-badge ${item.theme}`}>
                            {item.theme === 'food' && '🍲 Food'}
                            {item.theme === 'product' && '🛍️ Product'}
                            {item.theme === 'services' && '🛠️ Services'}
                          </span>
                          <span className={`application-status ${item.status || 'pending'}`}>
                            {item.status || 'pending'}
                          </span>
                        </div>
                      </div>

                      <h2 className="dev-suggestion-title">{item.title}</h2>

                      <div className="dev-suggestion-meta">
                        {item.category && <span>Category: <strong>{item.category}</strong></span>}
                        {item.price && <span className="dev-suggestion-price">{item.price}</span>}
                        {item.createdAt && (
                          <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                        )}
                      </div>

                      {/* Submitter Description / Comment */}
                      <div className="dev-suggestion-note">
                        <strong>Suggestion Note:</strong> {commentText}
                      </div>

                      {/* Submitter details */}
                      <div className="dev-suggestion-author">
                        <span className="dev-author-badge">{authorInitial}</span>
                        <span>Submitted by <strong>{authorName}</strong> {item.author?.isGuest ? '(Guest)' : '(Registered)'}</span>
                      </div>

                      {/* Show decline reason if declined */}
                      {item.status === 'declined' && item.declineReason && (
                        <div className="dev-decline-reason-box">
                          <strong>Decline Reason:</strong> {item.declineReason}
                        </div>
                      )}

                      {/* Actions Bar */}
                      <div className="dev-suggestion-footer">
                        <div>
                          <small style={{ color: 'var(--color-text-muted)' }}>ID: {item.id}</small>
                        </div>

                        <div style={{ display: 'flex', gap: '8px' }}>
                          {item.status !== 'approved' && (
                            <button
                              type="button"
                              className="dev-btn-submit"
                              style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                              onClick={() => handleApprove(item)}
                            >
                              Approve Suggestion
                            </button>
                          )}

                          {item.status !== 'declined' && (
                            <button
                              type="button"
                              className="decline-button"
                              style={{ padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: '700' }}
                              onClick={() => openDeclineModal(item)}
                            >
                              Decline
                            </button>
                          )}

                          {item.status === 'declined' && (
                            <button
                              type="button"
                              className="dev-tab-btn"
                              style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                              onClick={() => handleRestore(item)}
                            >
                              Restore
                            </button>
                          )}
                          <button
                            type="button"
                            className="decline-button"
                            style={{ padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: '700' }}
                            onClick={() => handleRemoveCommunityItem(item)}
                          >
                            Remove Permanently
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="empty-approval-state" style={{ textAlign: 'center', padding: '36px' }}>
                <div>
                  <p style={{ fontSize: '2rem', margin: '0 0 10px' }}>🔍</p>
                  <h3>No suggestions found in this category.</h3>
                  <p style={{ color: 'var(--color-text-muted)', margin: 0 }}>
                    Try switching categories, clearing your search, or changing the status filter.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeMainTab === 'listings' && (
        <div className="dev-items-moderation-section">
          <label className="dev-search">
            Search Shop Owner Listings
            <input
              type="search"
              value={listingSearch}
              onChange={(event) => setListingSearch(event.target.value)}
              placeholder="Search by item, category, shop, owner, or email..."
            />
          </label>
          <div className="dev-suggestion-grid">
            {ownerListings.length ? ownerListings.map(({ owner, offering }) => (
              <article className="dev-suggestion-card" key={`${owner.email}-${offering.id}`}>
                <div className="dev-suggestion-media">
                  {offering.image
                    ? <img src={mediaUrl(offering.image)} alt={offering.name || 'Shop listing'} loading="lazy" />
                    : <div style={{ display: 'grid', placeItems: 'center', height: '100%', fontSize: '2rem' }}>🛍️</div>}
                </div>
                <div className="dev-suggestion-body">
                  <div className="dev-suggestion-top">
                    <span className={`dev-theme-badge ${(offering.category || 'product').toLowerCase()}`}>
                      {offering.category || 'Shop item'}
                    </span>
                  </div>
                  <h2 className="dev-suggestion-title">{offering.name || 'Untitled listing'}</h2>
                  <div className="dev-suggestion-meta">
                    <span>Shop: <strong>{owner.shop?.name || owner.name || 'Shop owner'}</strong></span>
                    <span>Owner: <strong>{owner.email}</strong></span>
                    {offering.subcategory && <span>{offering.subcategory}</span>}
                  </div>
                  <div className="dev-suggestion-footer">
                    <small style={{ color: 'var(--color-text-muted)' }}>ID: {offering.id}</small>
                    <button
                      type="button"
                      className="decline-button"
                      style={{ padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: '700' }}
                      onClick={() => handleRemoveOwnerOffering(owner, offering)}
                    >
                      Remove Listing
                    </button>
                  </div>
                </div>
              </article>
            )) : (
              <div className="empty-approval-state" style={{ textAlign: 'center', padding: '36px' }}>
                <h3>No shop owner listings found.</h3>
                <p style={{ color: 'var(--color-text-muted)', margin: 0 }}>Try another search or check back when shops publish listings.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Decline Item Modal ── */}
      {declineTarget && (
        <div className="decline-modal-backdrop" role="presentation">
          <form className="decline-modal" onSubmit={handleSubmitDecline}>
            <p className="eyebrow">Moderation Decision</p>
            <h2>Decline "{declineTarget.title}"?</h2>
            <p>
              This suggestion will be rejected and removed from public listings. Select a reason below so the decision is recorded.
            </p>

            <div className="dev-quick-chips">
              {QUICK_DECLINE_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`dev-chip-btn ${declineReason === r ? 'active' : ''}`}
                  onClick={() => setDeclineReason(r)}
                >
                  {r}
                </button>
              ))}
            </div>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontWeight: '700' }}>
              Decline Reason / Note *
              <textarea
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
                placeholder="Specify why this suggestion is not related or inappropriate..."
                required
                autoFocus
              />
            </label>

            <div className="decline-modal-actions">
              <button
                type="button"
                onClick={() => {
                  setDeclineTarget(null);
                  setDeclineReason('');
                }}
              >
                Cancel
              </button>
              <button type="submit" className="decline-button">
                Confirm & Decline
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Decline Shop Modal ── */}
      {declineShopTarget && (
        <div className="decline-modal-backdrop" role="presentation">
          <form className="decline-modal" onSubmit={handleSubmitDeclineShop}>
            <p className="eyebrow">Shop Moderation Decision</p>
            <h2>Decline Shop "{declineShopTarget.name}"?</h2>
            <p>
              This community-suggested shop will be marked as declined and will NOT be released to the public directory.
            </p>

            <div className="dev-quick-chips">
              {QUICK_SHOP_DECLINE_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`dev-chip-btn ${declineShopReason === r ? 'active' : ''}`}
                  onClick={() => setDeclineShopReason(r)}
                >
                  {r}
                </button>
              ))}
            </div>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontWeight: '700' }}>
              Decline Reason *
              <textarea
                value={declineShopReason}
                onChange={(e) => setDeclineShopReason(e.target.value)}
                placeholder="Specify why this shop was declined..."
                required
                autoFocus
              />
            </label>

            <div className="decline-modal-actions">
              <button
                type="button"
                onClick={() => {
                  setDeclineShopTarget(null);
                  setDeclineShopReason('');
                }}
              >
                Cancel
              </button>
              <button type="submit" className="decline-button">
                Confirm & Decline Shop
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
