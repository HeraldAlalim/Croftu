import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import TopNav from '../components/TopNav';
import CategoryScroller from '../components/CategoryScroller';
import MarketplaceCard from '../components/MarketplaceCard';
import { getStoredZipCode, setStoredZipCode } from '../utils/location';
import '../food/Food.css';

const PRODUCT_CATEGORIES = ['All', 'Soap', 'Bag', 'Apparel', 'Snacks', 'Accessories'];

const PRODUCT_DEMO_ITEMS = [
  {
    id: 'prod-1',
    category: 'Soap',
    subcategory: 'Soap',
    subtitle: 'Discovery Soap',
    title: 'Natural Herbal Soap',
    detail: 'Organic and natural',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1607006314644-88b901594916?w=600&auto=format&fit=crop&q=80',
    zipCode: '1001',
    shopId: 'artisan-crafts',
    isVerifiedShop: true,
    likes: 19,
    comments: [
      { id: 'pc1', author: 'CraftLovers', avatar: 'C', text: 'Gentle on skin and smells wonderful!', timestamp: '2 days ago' },
    ],
  },
  {
    id: 'prod-2',
    category: 'Bag',
    subcategory: 'Bag',
    subtitle: 'Discovery Bag',
    title: 'Woven Tote Bag',
    detail: 'Handcrafted natural fiber',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=600&auto=format&fit=crop&q=80',
    zipCode: '1001',
    shopId: 'artisan-crafts',
    isVerifiedShop: true,
    likes: 31,
    comments: [],
  },
  {
    id: 'prod-3',
    category: 'Apparel',
    subcategory: 'Apparel',
    subtitle: 'Discovery Apparel',
    title: 'Linen Vacation Shirt',
    detail: 'Breathable organic cotton',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1523381294911-8d3cead13475?w=600&auto=format&fit=crop&q=80',
    zipCode: '1002',
    shopId: 'artisan-crafts',
    isVerifiedShop: true,
    likes: 14,
    comments: [],
  },
  {
    id: 'prod-4',
    category: 'Snacks',
    subcategory: 'Snacks',
    subtitle: 'Discovery Snacks',
    title: 'Local Spiced Chips',
    detail: 'Crispy small-batch treat',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=600&auto=format&fit=crop&q=80',
    zipCode: '1001',
    shopId: 'grandmas-kitchen',
    isVerifiedShop: false,
    likes: 8,
    comments: [],
  },
  {
    id: 'prod-5',
    category: 'Accessories',
    subcategory: 'Accessories',
    subtitle: 'Discovery Accessories',
    title: 'Beaded Pearl Necklace',
    detail: 'Artisan handcrafted jewelry',
    price: '₱800',
    image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=600&auto=format&fit=crop&q=80',
    zipCode: '1003',
    shopId: 'artisan-crafts',
    isVerifiedShop: true,
    likes: 22,
    comments: [],
  },
  {
    id: 'prod-6',
    category: 'Accessories',
    subcategory: 'Accessories',
    subtitle: 'Balay Kultura Studio (Beta)',
    title: 'Speckled Clay Matcha Bowl',
    detail: 'Hand-thrown stoneware chawan',
    price: '₱750',
    image: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?w=600&auto=format&fit=crop&q=80',
    zipCode: '1002',
    shopId: 'balay-kultura',
    isVerifiedShop: true,
    likes: 17,
    comments: [],
  },
  {
    id: 'prod-7',
    category: 'Snacks',
    subcategory: 'Snacks',
    subtitle: 'Kapehan ni Lolo (Beta)',
    title: 'Whole Bean Benguet Roast (250g)',
    detail: 'Medium-dark washed Arabica',
    price: '₱480',
    image: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=600&auto=format&fit=crop&q=80',
    zipCode: '1001',
    shopId: 'kapehan-ni-lolo',
    isVerifiedShop: true,
    likes: 25,
    comments: [],
  },
];
const DEFAULT_PRODUCT_ITEMS = PRODUCT_DEMO_ITEMS;

export default function Product() {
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
      const saved = localStorage.getItem('minimal_site_community_listings_product');
      return saved ? JSON.parse(saved).filter((i) => i.status !== 'declined' && i.status !== 'deleted') : [];
    } catch {
      return [];
    }
  });

  // Listen for newly added or moderated community discoveries
  useEffect(() => {
    const handleDiscoveryUpdate = (e) => {
      if (e.detail?.theme === 'product') {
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
          .filter((offering) => offering.active !== false && (offering.category === 'Product' || offering.type === 'Product'))
          .map((offering) => ({
            id: `owner-${acc.id || acc.email}-${offering.id}`,
            category: offering.subcategory || 'Soap',
            subcategory: offering.subcategory || 'Soap',
            subtitle: acc.shop?.name || 'Verified Merchant',
            title: offering.name || 'Adobo Soap',
            detail: offering.description || 'Organic and natural',
            price: offering.price ? `â‚±${offering.price}` : 'Price on request',
            image: offering.image || (Array.isArray(offering.images) && offering.images[0]) || '',
            zipCode: acc.shop?.zipCode || '',
            shopId: acc.id || acc.shop?.slug || acc.email,
            shopEmail: acc.id || acc.shop?.slug || acc.email,
            isVerifiedShop: true,
            likes: 16,
            comments: [],
          }))
      );
  }, [accounts]);

  const allProductItems = useMemo(() => {
    const merged = [...communityListings, ...DEFAULT_PRODUCT_ITEMS, ...ownerOfferings];
    const seen = new Set();
    return merged.filter((item) => {
      if (!item?.id || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [communityListings, ownerOfferings]);

  const filteredItems = useMemo(() => {
    return allProductItems.filter((item) => {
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
  }, [allProductItems, filter, search, zipCode]);

  // Section title without ALL CAPS
  const formatTitle = (str) => {
    if (!str || str === 'All') return 'Soap';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  };
  const sectionTitle = formatTitle(filter);

  return (
    <div className="book-app-page product-tab-page">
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
            categories={PRODUCT_CATEGORIES}
            activeCategory={filter}
            onSelectCategory={setFilter}
            theme="product"
            items={allProductItems}
          />

          {/* Interactive Promotional CTA Banner */}
          {/* Section Heading with Dark Burgundy Vertical Line */}
          <div className="marketplace-section-heading theme-product">
            <span className="heading-indicator" aria-hidden="true" />
            <h2 className="heading-text">{sectionTitle}</h2>
          </div>

          {/* Product Cards Grid */}
          <div className="marketplace-card-grid">
            {filteredItems.map((item) => {
              const isVerified = item.isVerifiedShop !== undefined ? Boolean(item.isVerifiedShop) : Boolean(item.id?.startsWith('owner-') || item.shopId === 'artisan-crafts');
              return (
                <MarketplaceCard
                  key={item.id}
                  id={item.id}
                  theme="product"
                  image={item.image}
                  subtitle={item.subtitle}
                  title={item.title}
                  lines={[item.detail || 'Handcrafted local product']}
                  price={item.price}
                  isVerifiedShop={isVerified}
                  likes={item.likes || 14}
                  comments={item.comments || []}
                  onClick={
                    isVerified
                      ? () => navigate(`/shop/${encodeURIComponent(item.shopEmail || item.shopId || 'artisan-crafts')}`)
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
                No products match your selected category, search, or ZIP code filter ({zipCode || 'All Areas'}).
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

