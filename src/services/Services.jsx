import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import TopNav from '../components/TopNav';
import CategoryScroller from '../components/CategoryScroller';
import MarketplaceCard from '../components/MarketplaceCard';
import { getStoredZipCode, setStoredZipCode } from '../utils/location';
import '../food/Food.css';

const SERVICES_CATEGORIES = [
  'All',
  'Room Rentals',
  'Staycation',
  'Online Coaching',
  'Studio',
  'Spa and Salon',
];

const SERVICES_DEMO_ITEMS = [
  {
    id: 'serv-1',
    category: 'Room Rentals',
    subcategory: 'Room Rentals',
    subtitle: 'Discovery Room',
    title: 'Deluxe Suite Room 1',
    detail: 'Best place to relax and unwind',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=600&auto=format&fit=crop&q=80',
    zipCode: '1001',
    shopId: 'serene-retreat',
    isVerifiedShop: true,
    likes: 27,
    comments: [
      { id: 'sc1', author: 'Mark Vacationer', avatar: 'M', text: 'Serene ambiance and spotless rooms!', timestamp: '4 days ago' },
    ],
  },
  {
    id: 'serv-2',
    category: 'Staycation',
    subcategory: 'Staycation',
    subtitle: 'Discovery Staycation',
    title: 'Serene Garden Villa',
    detail: 'Private pool & garden retreat',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=600&auto=format&fit=crop&q=80',
    zipCode: '1001',
    shopId: 'serene-retreat',
    isVerifiedShop: true,
    likes: 38,
    comments: [],
  },
  {
    id: 'serv-3',
    category: 'Online Coaching',
    subcategory: 'Online Coaching',
    subtitle: 'Discovery Coaching',
    title: '1-on-1 Fitness Mentorship',
    detail: 'Personalized wellness roadmap',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=600&auto=format&fit=crop&q=80',
    zipCode: '1002',
    shopId: 'serene-retreat',
    isVerifiedShop: false,
    likes: 12,
    comments: [],
  },
  {
    id: 'serv-4',
    category: 'Studio',
    subcategory: 'Studio',
    subtitle: 'Discovery Studio',
    title: 'Acoustic Sound Studio',
    detail: 'Equipped creative workspace',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=600&auto=format&fit=crop&q=80',
    zipCode: '1001',
    shopId: 'serene-retreat',
    isVerifiedShop: true,
    likes: 19,
    comments: [],
  },
  {
    id: 'serv-5',
    category: 'Spa and Salon',
    subcategory: 'Spa and Salon',
    subtitle: 'Discovery Wellness',
    title: 'Herbal Massage Therapy',
    detail: 'Traditional body rejuvenation',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=600&auto=format&fit=crop&q=80',
    zipCode: '1003',
    shopId: 'serene-retreat',
    isVerifiedShop: true,
    likes: 35,
    comments: [],
  },
  {
    id: 'serv-6',
    category: 'Studio',
    subcategory: 'Studio',
    subtitle: 'Kapehan ni Lolo (Beta)',
    title: 'Quiet Reading & Study Nook',
    detail: '3-hour desk pass with brew',
    price: '₱350',
    image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=600&auto=format&fit=crop&q=80',
    zipCode: '1001',
    shopId: 'kapehan-ni-lolo',
    isVerifiedShop: true,
    likes: 14,
    comments: [],
  },
  {
    id: 'serv-7',
    category: 'Studio',
    subcategory: 'Studio',
    subtitle: 'Balay Kultura Studio (Beta)',
    title: 'Weekend Wheel-Throwing Class',
    detail: '2-hour pottery workshop',
    price: '₱1,200',
    image: 'https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?w=600&auto=format&fit=crop&q=80',
    zipCode: '1002',
    shopId: 'balay-kultura',
    isVerifiedShop: true,
    likes: 29,
    comments: [],
  },
];
const DEFAULT_SERVICES_ITEMS = SERVICES_DEMO_ITEMS;

export default function Services() {
  const navigate = useNavigate();
  const { accounts = [] } = useAuth();
  const [filter, setFilter] = useState('All');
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

  // Local community uploaded discoveries
  const [communityListings, setCommunityListings] = useState(() => {
    try {
      const saved = localStorage.getItem('minimal_site_community_listings_services');
      return saved ? JSON.parse(saved).filter((i) => i.status !== 'declined' && i.status !== 'deleted') : [];
    } catch {
      return [];
    }
  });

  // Listen for newly added or moderated community discoveries
  useEffect(() => {
    const handleDiscoveryUpdate = (e) => {
      if (e.detail?.theme === 'services') {
        if (e.detail.deleted || e.detail.item?.status === 'declined' || e.detail.item?.status === 'deleted') {
          setCommunityListings((prev) => prev.filter((i) => i.id !== e.detail.item.id));
        } else {
          setCommunityListings((prev) => [e.detail.item, ...prev.filter((i) => i.id !== e.detail.item.id)]);
        }
      }
    };
    window.addEventListener('community-discovery-added', handleDiscoveryUpdate);
    window.addEventListener('community-discovery-moderated', handleDiscoveryUpdate);
    return () => {
      window.removeEventListener('community-discovery-added', handleDiscoveryUpdate);
      window.removeEventListener('community-discovery-moderated', handleDiscoveryUpdate);
    };
  }, []);

  // Pull active offerings from verified shop owners
  const ownerOfferings = useMemo(() => {
    return accounts
      .filter(
        (acc) =>
          acc &&
          acc.role === 'Owner' &&
          acc.approvalStatus === 'approved' &&
          !acc.deletedAt &&
          Array.isArray(acc.shop?.offerings)
      )
      .flatMap((acc) =>
        acc.shop.offerings
          .filter((offering) => offering.active !== false && (offering.category === 'Services' || offering.type === 'Services'))
          .map((offering) => ({
            id: `owner-${acc.id || acc.email}-${offering.id}`,
            category: offering.subcategory || 'Room Rentals',
            subcategory: offering.subcategory || 'Room Rentals',
            subtitle: acc.shop?.name || 'Verified Merchant',
            title: offering.name || 'Discovery Service',
            detail: offering.description || 'Best place to relax',
            price: offering.price ? `â‚±${offering.price}` : 'Price on request',
            image: offering.image || (Array.isArray(offering.images) && offering.images[0]) || '',
            zipCode: acc.shop?.zipCode || '',
            shopId: acc.id || acc.shop?.slug || acc.email,
            shopEmail: acc.id || acc.shop?.slug || acc.email,
            isVerifiedShop: true,
            likes: 15,
            comments: [],
          }))
      );
  }, [accounts]);

  const allServiceItems = useMemo(() => {
    const merged = [...communityListings, ...DEFAULT_SERVICES_ITEMS, ...ownerOfferings];
    const seen = new Set();
    return merged.filter((item) => {
      if (!item?.id || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [communityListings, ownerOfferings]);

  const filteredItems = useMemo(() => {
    return allServiceItems.filter((item) => {
      const matchesCategory =
        filter === 'All' ||
        item.subcategory?.toLowerCase() === filter.toLowerCase() ||
        item.category?.toLowerCase() === filter.toLowerCase();
      const matchesSearch =
        !search ||
        item.title?.toLowerCase().includes(search.toLowerCase()) ||
        item.subtitle?.toLowerCase().includes(search.toLowerCase());
      const matchesZip = !zipCode || (item.zipCode && item.zipCode.includes(zipCode));
      return matchesCategory && matchesSearch && matchesZip;
    });
  }, [allServiceItems, filter, search, zipCode]);

  // Section title without ALL CAPS
  const formatTitle = (str) => {
    if (!str || str === 'All') return 'Room Rentals';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  };
  const sectionTitle = formatTitle(filter);

  return (
    <div className="book-app-page services-tab-page">
      {/* Apple-inspired top navigation */}
      <TopNav
        search={search}
        onSearchChange={setSearch}
        zipCode={zipCode}
        onZipCodeChange={handleZipCodeChange}
      />

      <main className="marketplace-page-body">
        <div className="marketplace-content-wrapper">
          {/* Horizontally Scrollable Category Filter Cards */}
          <CategoryScroller
            categories={SERVICES_CATEGORIES}
            activeCategory={filter}
            onSelectCategory={setFilter}
            theme="services"
            items={allServiceItems}
          />

          {/* Interactive Promotional CTA Banner */}
          {/* Section Heading with Slate Blue Vertical Line */}
          <div className="marketplace-section-heading theme-services">
            <span className="heading-indicator" aria-hidden="true" />
            <h2 className="heading-text">{sectionTitle}</h2>
          </div>

          {/* Service Cards Grid */}
          <div className="marketplace-card-grid">
            {filteredItems.map((item) => {
              const isVerified = item.isVerifiedShop !== undefined ? Boolean(item.isVerifiedShop) : Boolean(item.id?.startsWith('owner-') || item.shopId === 'serene-retreat');
              return (
                <MarketplaceCard
                  key={item.id}
                  id={item.id}
                  theme="services"
                  image={item.image}
                  subtitle={item.subtitle}
                  title={item.title}
                  lines={[item.detail || 'Quality local service']}
                  price={item.price}
                  isVerifiedShop={isVerified}
                  likes={item.likes || 14}
                  comments={item.comments || []}
                  onClick={
                    isVerified
                      ? () => navigate(`/shop/${encodeURIComponent(item.shopEmail || item.shopId || 'serene-retreat')}`)
                      : undefined
                  }
                />
              );
            })}
          </div>

          {filteredItems.length === 0 && (
            <div className="empty-marketplace-state">
              <p style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--color-forest, #2E3825)' }}>
                Cannot find product, food, services
              </p>
              <p style={{ fontSize: '0.85rem', color: '#57654F', margin: '4px 0 14px' }}>
                No services match your selected category, search, or ZIP code filter ({zipCode || 'All Areas'}).
              </p>
              <button
                type="button"
                className="clear-search-btn"
                onClick={() => { setFilter('All'); setSearch(''); handleZipCodeChange(''); }}
              >
                Reset Filters
              </button>
            </div>
          )}
        </div>
      </main>

    </div>
  );
}

