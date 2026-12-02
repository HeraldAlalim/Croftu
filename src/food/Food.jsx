import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import TopNav from '../components/TopNav';
import CategoryScroller from '../components/CategoryScroller';
import MarketplaceCard from '../components/MarketplaceCard';
import { getStoredZipCode, setStoredZipCode } from '../utils/location';
import './Food.css';

const FOOD_CATEGORIES = ['All', 'Breakfast', 'Lunch', 'Dinner', 'Snack', 'Beverage'];

const FOOD_DEMO_ITEMS = [
  {
    id: 'food-1',
    category: 'Breakfast',
    subcategory: 'Breakfast',
    subtitle: 'Discovery Food',
    title: 'Adobo',
    servingTime: '15mins',
    portionSize: '1-2',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80',
    zipCode: '1001',
    shopId: 'grandmas-kitchen',
    isVerifiedShop: true,
    likes: 18,
    comments: [
      { id: 'c1', author: 'Chef Juan', avatar: 'J', text: 'Classic recipe cooked to tenderness!', timestamp: '1 day ago' },
    ],
  },
  {
    id: 'food-2',
    category: 'Lunch',
    subcategory: 'Lunch',
    subtitle: 'Discovery Food',
    title: 'Crispy Pork Belly',
    servingTime: '20mins',
    portionSize: '2-3',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600&auto=format&fit=crop&q=80',
    zipCode: '1001',
    shopId: 'grandmas-kitchen',
    isVerifiedShop: true,
    likes: 24,
    comments: [
      { id: 'c2', author: 'FoodieElena', avatar: 'E', text: 'Crispy skin with irresistible flavor.', timestamp: '3 hours ago' },
    ],
  },
  {
    id: 'food-3',
    category: 'Dinner',
    subcategory: 'Dinner',
    subtitle: 'Discovery Food',
    title: 'Savory Kare-Kare',
    servingTime: '25mins',
    portionSize: '2-4',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=600&auto=format&fit=crop&q=80',
    zipCode: '1002',
    shopId: 'grandmas-kitchen',
    isVerifiedShop: true,
    likes: 15,
    comments: [],
  },
  {
    id: 'food-4',
    category: 'Snack',
    subcategory: 'Snack',
    subtitle: 'Discovery Food',
    title: 'Artisan Pastries',
    servingTime: '10mins',
    portionSize: '1-2',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&auto=format&fit=crop&q=80',
    zipCode: '1001',
    shopId: 'artisan-crafts',
    isVerifiedShop: false,
    likes: 9,
    comments: [],
  },
  {
    id: 'food-5',
    category: 'Beverage',
    subcategory: 'Beverage',
    subtitle: 'Discovery Food',
    title: 'Brewed Calamansi Drink',
    servingTime: '5mins',
    portionSize: '1',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&auto=format&fit=crop&q=80',
    zipCode: '1003',
    shopId: 'grandmas-kitchen',
    isVerifiedShop: true,
    likes: 12,
    comments: [],
  },
  {
    id: 'food-6',
    category: 'Beverage',
    subcategory: 'Beverage',
    subtitle: 'Kapehan ni Lolo (Beta)',
    title: 'Barako Espresso Tonic',
    servingTime: '5mins',
    portionSize: '1',
    price: '₱195',
    image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=600&auto=format&fit=crop&q=80',
    zipCode: '1001',
    shopId: 'kapehan-ni-lolo',
    isVerifiedShop: true,
    likes: 16,
    comments: [],
  },
  {
    id: 'food-7',
    category: 'Breakfast',
    subcategory: 'Breakfast',
    subtitle: 'Kapehan ni Lolo (Beta)',
    title: 'Brioche Tablea French Toast',
    servingTime: '12mins',
    portionSize: '1-2',
    price: '₱320',
    image: 'https://images.unsplash.com/photo-1484723091739-30a097e8f929?w=600&auto=format&fit=crop&q=80',
    zipCode: '1001',
    shopId: 'kapehan-ni-lolo',
    isVerifiedShop: true,
    likes: 21,
    comments: [],
  },
];
const DEFAULT_FOOD_ITEMS = FOOD_DEMO_ITEMS;

export default function Food() {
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
      const saved = localStorage.getItem('minimal_site_community_listings_food');
      return saved ? JSON.parse(saved).filter((i) => i.status !== 'declined' && i.status !== 'deleted') : [];
    } catch {
      return [];
    }
  });

  // Listen for newly added or moderated community discoveries
  useEffect(() => {
    const handleDiscoveryUpdate = (e) => {
      if (e.detail?.theme === 'food') {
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
          .filter((offering) => offering.active !== false && (offering.category === 'Food' || offering.type === 'Food'))
          .map((offering) => ({
            id: `owner-${acc.id || acc.email}-${offering.id}`,
            category: offering.subcategory || 'Breakfast',
            subcategory: offering.subcategory || 'Breakfast',
            subtitle: acc.shop?.name || 'Verified Merchant',
            title: offering.name || 'Adobo',
            servingTime: offering.preparationTime ? `${offering.preparationTime}mins` : '15mins',
            portionSize: offering.portionSize || '1-2',
            price: offering.price ? `₱${offering.price}` : 'Price on request',
            image: offering.image || (Array.isArray(offering.images) && offering.images[0]) || '',
            zipCode: acc.shop?.zipCode || '',
            shopId: acc.id || acc.shop?.slug || acc.email,
            shopEmail: acc.id || acc.shop?.slug || acc.email,
            isVerifiedShop: true,
            likes: 12,
            comments: [],
          }))
      );
  }, [accounts]);

  const allFoodItems = useMemo(() => {
    const merged = [...communityListings, ...DEFAULT_FOOD_ITEMS, ...ownerOfferings];
    const seen = new Set();
    return merged.filter((item) => {
      if (!item?.id || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [communityListings, ownerOfferings]);

  const filteredItems = useMemo(() => {
    return allFoodItems.filter((item) => {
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
  }, [allFoodItems, filter, search, zipCode]);

  // Format section title without ALL CAPS (e.g. "Breakfast", "Lunch", "Dinner")
  const formatTitle = (str) => {
    if (!str || str === 'All') return 'Breakfast';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  };
  const sectionTitle = formatTitle(filter);

  return (
    <div className="book-app-page food-tab-page">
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
            categories={FOOD_CATEGORIES}
            activeCategory={filter}
            onSelectCategory={setFilter}
            theme="food"
            items={allFoodItems}
          />

          {/* Section Heading with Warm Brown Vertical Line */}
          <div className="marketplace-section-heading theme-food">
            <span className="heading-indicator" aria-hidden="true" />
            <h2 className="heading-text">{sectionTitle}</h2>
          </div>

          {/* Food Cards Grid */}
          <div className="marketplace-card-grid">
            {filteredItems.map((item) => {
              const isVerified = item.isVerifiedShop !== undefined ? Boolean(item.isVerifiedShop) : Boolean(item.id?.startsWith('owner-') || item.shopId === 'grandmas-kitchen');
              return (
                <MarketplaceCard
                  key={item.id}
                  id={item.id}
                  theme="food"
                  image={item.image}
                  subtitle={item.subtitle}
                  title={item.title}
                  lines={[
                    `Serving Time: ${item.servingTime || '15-20mins'}`,
                    `Portion Size ${item.portionSize || '1-2'}`,
                  ]}
                  price={item.price}
                  isVerifiedShop={isVerified}
                  likes={item.likes || 14}
                  comments={item.comments || []}
                  onClick={
                    isVerified
                      ? () => navigate(`/shop/${encodeURIComponent(item.shopEmail || item.shopId || 'grandmas-kitchen')}`)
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
                No food listings match your selected category, search, or ZIP code filter ({zipCode || 'All Areas'}).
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
