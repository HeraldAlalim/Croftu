// Centralized Shop Profiles & Multi-Category Offerings for Food, Products, and Services

const DEMO_SHOP_FIXTURES = {
  'grandmas-kitchen': {
    id: 'grandmas-kitchen',
    slug: 'grandmas-kitchen',
    email: 'maria@grandmaskitchen.ph',
    name: "Grandma's Heritage Kitchen",
    ownerName: 'Chef Maria Santos',
    tagline: 'Authentic heirloom recipes and artisanal pantry delicacies handed down with love.',
    bio: 'Rooted in three generations of family culinary tradition, Grandma’s Heritage Kitchen serves time-honored Filipino recipes, handcrafted kitchen staples, and private culinary experiences crafted with heritage ingredients.',
    avatar: 'M',
    profilePhoto: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80',
    coverPhoto: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&auto=format&fit=crop&q=80',
    zipCode: '1001',
    rating: 5.0,
    reviewCount: 48,
    isVerified: true,
    badges: ['Heritage Recipe Master', 'Top Rated Host', 'Community Choice 2026'],
    offerings: [
      // Food
      {
        id: 'g-food-1',
        category: 'Food',
        subcategory: 'Breakfast',
        title: 'Adobo',
        subtitle: 'Heritage Secret Marinade',
        description: 'Slow-simmered pork belly marinated in cane vinegar, crushed garlic, and whole black peppercorns.',
        price: '₱800',
        detail: 'Serving Time: 15mins • Portion Size 1-2',
        servingTime: '15mins',
        portionSize: '1-2',
        image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80',
        badge: 'Bestseller',
      },
      {
        id: 'g-food-2',
        category: 'Food',
        subcategory: 'Lunch',
        title: 'Crispy Pork Belly',
        subtitle: 'Triple-Cooked Crunch',
        description: 'Tender golden pork belly with blistered skin, served with homemade spiced vinegar dip.',
        price: '₱800',
        detail: 'Serving Time: 20mins • Portion Size 2-3',
        servingTime: '20mins',
        portionSize: '2-3',
        image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600&auto=format&fit=crop&q=80',
        badge: 'Chef Favorite',
      },
      {
        id: 'g-food-3',
        category: 'Food',
        subcategory: 'Dinner',
        title: 'Savory Kare-Kare',
        subtitle: 'Artisan Peanut Stew',
        description: 'Tender beef and fresh garden vegetables in rich ground peanut sauce with sautéed bagoong.',
        price: '₱800',
        detail: 'Serving Time: 25mins • Portion Size 2-4',
        servingTime: '25mins',
        portionSize: '2-4',
        image: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 'g-food-4',
        category: 'Food',
        subcategory: 'Snack',
        title: 'Artisan Pastries',
        subtitle: 'Fresh Baked Ensaymada',
        description: 'Buttery brioche pastry topped with buttercream, aged cheddar, and sugar.',
        price: '₱800',
        detail: 'Serving Time: 10mins • Portion Size 1-2',
        servingTime: '10mins',
        portionSize: '1-2',
        image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 'g-food-5',
        category: 'Food',
        subcategory: 'Beverage',
        title: 'Brewed Calamansi Drink',
        subtitle: 'Wild Honey Infusion',
        description: 'Cold-pressed local calamansi sweetened with raw mountain honey and fresh mint leaves.',
        price: '₱800',
        detail: 'Serving Time: 5mins • Portion Size 1',
        servingTime: '5mins',
        portionSize: '1',
        image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&auto=format&fit=crop&q=80',
      },
      // Products
      {
        id: 'g-prod-1',
        category: 'Product',
        subcategory: 'SNACKS',
        title: 'Local Spiced Chips',
        subtitle: 'Crispy Garlic & Sea Salt',
        description: 'Thinly sliced cassava and sweet potato chips kettle-cooked in small batches.',
        price: '₱800',
        detail: 'Small-batch kettle cooked • 250g Jar',
        image: 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=600&auto=format&fit=crop&q=80',
        badge: 'Artisan Made',
      },
      {
        id: 'g-prod-2',
        category: 'Product',
        subcategory: 'PANTRY',
        title: 'Heirloom Adobo Marinade Jar',
        subtitle: 'Pantry Essential',
        description: 'Grandma’s private blend of aged cane vinegar, garlic confit, and peppercorns.',
        price: '₱450',
        detail: '500ml glass jar • Shelf life 6 months',
        image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 'g-prod-3',
        category: 'Product',
        subcategory: 'APPAREL',
        title: 'Embroidered Linen Apron',
        subtitle: 'Kitchen Collection',
        description: 'Durable pre-washed natural linen chef apron with dual utility pockets.',
        price: '₱650',
        detail: '100% Organic Linen • One Size Fits All',
        image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=600&auto=format&fit=crop&q=80',
      },
      // Services
      {
        id: 'g-serv-1',
        category: 'Services',
        subcategory: 'EXPERIENCE',
        title: 'Private Heritage Dining Table',
        subtitle: 'Chef-Curated Feast',
        description: 'An intimate 5-course heritage tasting menu hosted directly at the historic kitchen courtyard.',
        price: '₱3,500',
        detail: 'Duration: 2.5 hours • Up to 6 guests',
        image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&auto=format&fit=crop&q=80',
        badge: 'Exclusive',
      },
      {
        id: 'g-serv-2',
        category: 'Services',
        subcategory: 'ONLINE COACHING',
        title: 'Heirloom Cooking Masterclass',
        subtitle: 'Hands-on Workshop',
        description: 'Learn the foundational techniques of slow braising, seasoning, and traditional clay-pot cookery.',
        price: '₱1,200',
        detail: 'Duration: 90 mins • Includes Recipe Booklet',
        image: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=600&auto=format&fit=crop&q=80',
      },
    ],
  },

  'artisan-crafts': {
    id: 'artisan-crafts',
    slug: 'artisan-crafts',
    email: 'clara@artisancrafts.ph',
    name: 'Artisan Crafts & Essentials',
    ownerName: 'Clara Reyes',
    tagline: 'Handwoven natural textiles, cold-processed soaps, and sustainable lifestyle goods.',
    bio: 'Dedicated to fair-trade craft and earth-friendly living. We collaborate with community weavers and organic farms across the provinces to craft sustainable everyday treasures.',
    avatar: 'C',
    profilePhoto: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
    coverPhoto: 'https://images.unsplash.com/photo-1607006314644-88b901594916?w=1200&auto=format&fit=crop&q=80',
    zipCode: '1001',
    rating: 5.0,
    reviewCount: 39,
    isVerified: true,
    badges: ['Sustainable Craft Certified', 'Fair Trade Partner', 'Zero Waste Advocate'],
    offerings: [
      // Products
      {
        id: 'a-prod-1',
        category: 'Product',
        subcategory: 'SOAP',
        title: 'Adobo',
        subtitle: 'Discovery Soap',
        description: 'Organic cold-processed artisan soap bar enriched with herbal botanical extracts.',
        price: '₱800',
        detail: 'Organic and natural • 120g Bar',
        image: 'https://images.unsplash.com/photo-1607006314644-88b901594916?w=600&auto=format&fit=crop&q=80',
        badge: 'Organic',
      },
      {
        id: 'a-prod-2',
        category: 'Product',
        subcategory: 'BAG',
        title: 'Woven Tote Bag',
        subtitle: 'Discovery Bag',
        description: 'Handcrafted tote woven from natural abaca and seagrass fibers with reinforced handles.',
        price: '₱800',
        detail: 'Handcrafted natural fiber • Reinforced Base',
        image: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 'a-prod-3',
        category: 'Product',
        subcategory: 'APPAREL',
        title: 'Linen Vacation Shirt',
        subtitle: 'Discovery Apparel',
        description: 'Ultralight organic linen relaxed-fit button-down with coconut shell buttons.',
        price: '₱800',
        detail: 'Breathable organic cotton • Relaxed Fit',
        image: 'https://images.unsplash.com/photo-1523381294911-8d3cead13475?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 'a-prod-4',
        category: 'Product',
        subcategory: 'ACCESSORIES',
        title: 'Beaded Shell Necklace',
        subtitle: 'Discovery Accessories',
        description: 'Hand-strung local cowrie shell choker with woven thread details.',
        price: '₱800',
        detail: 'Handmade local jewelry • Adjustable',
        image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=600&auto=format&fit=crop&q=80',
      },
      // Food
      {
        id: 'a-food-1',
        category: 'Food',
        subcategory: 'Snack',
        title: 'Artisan Pastries',
        subtitle: 'Discovery Food',
        description: 'Golden crust artisanal pastries baked fresh daily using local grain flours.',
        price: '₱800',
        detail: 'Serving Time: 10mins • Portion Size 1-2',
        servingTime: '10mins',
        portionSize: '1-2',
        image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 'a-food-2',
        category: 'Food',
        subcategory: 'Beverage',
        title: 'Wild Honey Calamansi Tea',
        subtitle: 'Organic Refreshment',
        description: 'Refreshing iced tea brewed from sun-dried native leaves and forest honey.',
        price: '₱250',
        detail: 'Serving Time: 5mins • 350ml Glass',
        servingTime: '5mins',
        portionSize: '1',
        image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&auto=format&fit=crop&q=80',
      },
      // Services
      {
        id: 'a-serv-1',
        category: 'Services',
        subcategory: 'STUDIO',
        title: 'Botanical Soap Making Workshop',
        subtitle: 'Hands-on Craft Studio',
        description: 'Craft your own signature soap bar with cold-pressed oils, clays, and herbal scents.',
        price: '₱1,500',
        detail: 'Duration: 2 hours • Materials Included',
        image: 'https://images.unsplash.com/photo-1589782182703-2aaa69037b5b?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 'a-serv-2',
        category: 'Services',
        subcategory: 'ONLINE COACHING',
        title: 'Sustainable Wardrobe Consultation',
        subtitle: '1-on-1 Style Coaching',
        description: 'Personalized styling and fabric care roadmap for building a conscious capsule wardrobe.',
        price: '₱900',
        detail: 'Duration: 45 mins • Video Session',
        image: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=600&auto=format&fit=crop&q=80',
      },
    ],
  },

  'serene-retreat': {
    id: 'serene-retreat',
    slug: 'serene-retreat',
    email: 'marco@sereneretreat.ph',
    name: 'Serene Living & Retreats',
    ownerName: 'Marco Valenzuela',
    tagline: 'Quiet sanctuary rooms, acoustic spaces, and restorative wellness retreats.',
    bio: 'Serene Living offers tranquil spaces designed to help you disconnect from urban noise, recharge your spirit, and practice mindful creativity.',
    avatar: 'S',
    profilePhoto: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
    coverPhoto: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1200&auto=format&fit=crop&q=80',
    zipCode: '1001',
    rating: 5.0,
    reviewCount: 54,
    isVerified: true,
    badges: ['Superhost Verified', 'Wellness Certified', 'Quiet Haven'],
    offerings: [
      // Services
      {
        id: 's-serv-1',
        category: 'Services',
        subcategory: 'ROOM RENTALS',
        title: 'Room 1',
        subtitle: 'Discovery Room',
        description: 'Quiet room with natural light, organic linen sheets, private garden view, and fast WiFi.',
        price: '₱800',
        detail: 'Best place to relax • 1 Queen Bed • Ensuite Bath',
        image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=600&auto=format&fit=crop&q=80',
        badge: 'Popular',
      },
      {
        id: 's-serv-2',
        category: 'Services',
        subcategory: 'STAYCATION',
        title: 'Serene Garden Villa',
        subtitle: 'Discovery Staycation',
        description: 'Exclusive private villa featuring a lap pool, bamboo garden, and outdoor meditation deck.',
        price: '₱800',
        detail: 'Private pool & garden retreat • Up to 4 Guests',
        image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 's-serv-3',
        category: 'Services',
        subcategory: 'ONLINE COACHING',
        title: '1-on-1 Fitness Mentorship',
        subtitle: 'Discovery Coaching',
        description: 'Personalized mindful fitness and flexibility training tailored to your body and lifestyle.',
        price: '₱800',
        detail: 'Personalized wellness roadmap • 60 mins',
        image: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 's-serv-4',
        category: 'Services',
        subcategory: 'STUDIO',
        title: 'Acoustic Sound Studio',
        subtitle: 'Discovery Studio',
        description: 'Sound-dampened creative room equipped with premium monitors, condenser mics, and instruments.',
        price: '₱800',
        detail: 'Equipped creative workspace • High-Fidelity',
        image: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 's-serv-5',
        category: 'Services',
        subcategory: 'SPA AND SALON',
        title: 'Holistic Spa & Aromatherapy',
        subtitle: 'Discovery Spa',
        description: 'Full-body rejuvenation using warmed virgin coconut oil and botanical essential drops.',
        price: '₱800',
        detail: 'Rejuvenating care session • 90 mins',
        image: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=600&auto=format&fit=crop&q=80',
      },
      // Food
      {
        id: 's-food-1',
        category: 'Food',
        subcategory: 'Breakfast',
        title: 'Organic Acai & Chia Bowl',
        subtitle: 'Garden Breakfast',
        description: 'Fresh local dragonfruit, toasted granola, chia pudding, and pure wild honeycomb.',
        price: '₱450',
        detail: 'Serving Time: 10mins • Portion Size 1',
        servingTime: '10mins',
        portionSize: '1',
        image: 'https://images.unsplash.com/photo-1590301157890-4810ed352733?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 's-food-2',
        category: 'Food',
        subcategory: 'Beverage',
        title: 'Cold-Brewed Jasmine Calamansi',
        subtitle: 'Restorative Sip',
        description: 'Floral green tea leaves steeped 16 hours with citrus calamansi and mint.',
        price: '₱280',
        detail: 'Serving Time: 5mins • Portion Size 1',
        servingTime: '5mins',
        portionSize: '1',
        image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&auto=format&fit=crop&q=80',
      },
      // Products
      {
        id: 's-prod-1',
        category: 'Product',
        subcategory: 'WELLNESS',
        title: 'Aromatherapy Lavender Mist',
        subtitle: 'Discovery Wellness',
        description: 'Pure essential oil room and pillow mist to support deep and restorative sleep.',
        price: '₱650',
        detail: '100ml spray bottle • Pure plant oils',
        image: 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 's-prod-2',
        category: 'Product',
        subcategory: 'HOME',
        title: 'Hand-Poured Meditation Candle',
        subtitle: 'Soy Wax & Wood Wick',
        description: 'Clean-burning soy candle scented with sandalwood, vetiver, and cedarwood.',
        price: '₱550',
        detail: '50-hour burn time • Ceramic cup',
        image: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?w=600&auto=format&fit=crop&q=80',
      },
    ],
  },
  'kapehan-ni-lolo': {
    id: 'kapehan-ni-lolo',
    slug: 'kapehan-ni-lolo',
    email: '',
    name: 'Kapehan ni Lolo (Beta)',
    ownerName: 'Beta Sample Shop',
    tagline: 'Single-origin highland brews, warm pan de sal, and quiet co-working.',
    bio: 'Beta test sample shop showcasing local coffee roasts, freshly baked morning pastries, and bookable study nooks. AI-generated sample only.',
    avatar: 'K',
    coverPhoto: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=1200&auto=format&fit=crop&q=80',
    zipCode: '1001',
    isVerified: true,
    ratings: { positive: 18, neutral: 2, negative: 0 },
    offerings: [
      {
        id: 'k-food-1',
        category: 'Food',
        subcategory: 'Beverage',
        title: 'Barako Espresso Tonic',
        subtitle: 'Beta Coffee Sample',
        description: 'Double-shot Batangas barako pulled over chilled botanical tonic and calamansi peel.',
        price: '₱195',
        detail: 'Serving Time: 5mins • Portion Size 1',
        servingTime: '5mins',
        portionSize: '1',
        image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 'k-food-2',
        category: 'Food',
        subcategory: 'Breakfast',
        title: 'Brioche Tablea French Toast',
        subtitle: 'Beta Breakfast Sample',
        description: 'Thick-cut brioche soaked in spiced Sikwate tablea custard with caramelized bananas.',
        price: '₱320',
        detail: 'Serving Time: 12mins • Portion Size 1-2',
        servingTime: '12mins',
        portionSize: '1-2',
        image: 'https://images.unsplash.com/photo-1484723091739-30a097e8f929?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 'k-prod-1',
        category: 'Product',
        subcategory: 'Snacks',
        title: 'Whole Bean Benguet Roast (250g)',
        subtitle: 'Beta Roast Sample',
        description: 'Medium-dark washed Arabica beans with tasting notes of dark cacao and toasted almond.',
        price: '₱480',
        detail: '250g resealable kraft pouch',
        image: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 'k-serv-1',
        category: 'Services',
        subcategory: 'Studio',
        title: 'Quiet Reading & Study Nook',
        subtitle: 'Beta Workspace Sample',
        description: 'Reserved timber desk with high-speed Wi-Fi, power outlet, and one complimentary brew.',
        price: '₱350',
        detail: '3-hour reserved pass',
        image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=600&auto=format&fit=crop&q=80',
      },
    ],
  },
  'balay-kultura': {
    id: 'balay-kultura',
    slug: 'balay-kultura',
    email: '',
    name: 'Balay Kultura Studio (Beta)',
    ownerName: 'Beta Sample Shop',
    tagline: 'Wheel-thrown stoneware, hand-dyed textiles, and weekend craft classes.',
    bio: 'Beta test sample studio featuring small-batch home ceramics, natural-dyed apparel, and hands-on pottery sessions. AI-generated sample only.',
    avatar: 'B',
    coverPhoto: 'https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?w=1200&auto=format&fit=crop&q=80',
    zipCode: '1002',
    isVerified: true,
    ratings: { positive: 22, neutral: 1, negative: 0 },
    offerings: [
      {
        id: 'b-prod-1',
        category: 'Product',
        subcategory: 'Accessories',
        title: 'Speckled Clay Matcha Bowl',
        subtitle: 'Beta Ceramic Sample',
        description: 'Hand-thrown stoneware chawan finished in a matte warm-oat glaze.',
        price: '₱750',
        detail: 'Microwave & dishwasher safe',
        image: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 'b-prod-2',
        category: 'Product',
        subcategory: 'Apparel',
        title: 'Indigo Block-Print Scarf',
        subtitle: 'Beta Textile Sample',
        description: 'Lightweight organic cotton scarf hand-stamped with botanical motifs.',
        price: '₱620',
        detail: '100% organic handwoven cotton',
        image: 'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?w=600&auto=format&fit=crop&q=80',
      },
      {
        id: 'b-serv-1',
        category: 'Services',
        subcategory: 'Studio',
        title: 'Weekend Wheel-Throwing Class',
        subtitle: 'Beta Workshop Sample',
        description: 'Guided 2-hour pottery wheel session including clay, glazing, and kiln firing.',
        price: '₱1,200',
        detail: 'All materials & firing included',
        image: 'https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?w=600&auto=format&fit=crop&q=80',
      },
    ],
  },
};

export const DEMO_SHOPS = DEMO_SHOP_FIXTURES;

/**
 * Resolves a shop profile from either dynamic accounts (verified Owner accounts)
 * or built-in demo shops. Always returns a valid shop object with categorized items.
 */
export function getShopProfile(shopIdentifier = '', accounts = []) {
  const decoded = decodeURIComponent(shopIdentifier || '').trim();
  const lower = decoded.toLowerCase();

  // 1. Direct match with registered Owner account
  const matchedAccount = accounts.find((acc) => {
    if (!acc || acc.role !== 'Owner') return false;
    const emailMatch = acc.email && acc.email.toLowerCase() === lower;
    const slugMatch = acc.shop?.slug && acc.shop.slug.toLowerCase() === lower;
    const nameMatch = acc.shop?.name && acc.shop.name.toLowerCase() === lower;
    const idMatch = acc.id && String(acc.id).toLowerCase() === lower;
    return emailMatch || slugMatch || nameMatch || idMatch;
  });

  if (matchedAccount) {
    const rawOfferings = Array.isArray(matchedAccount.shop?.offerings)
      ? matchedAccount.shop.offerings
      : [];

    const formattedOfferings = rawOfferings
      .filter((item) => item.active !== false)
      .map((item) => {
        let cat = item.category || 'Food';
        if (cat === 'Food' || item.type === 'Food') cat = 'Food';
        else if (cat === 'Services' || item.type === 'Services') cat = 'Services';
        else cat = 'Product';

        return {
          id: item.id || `item-${Math.random().toString(36).slice(2, 9)}`,
          category: cat,
          subcategory: item.subcategory || item.serviceType || cat,
          title: item.name || 'Artisan Offering',
          subtitle: item.serviceType || item.subcategory || `${cat} Special`,
          description: item.description || item.ingredients || item.bookingRules || 'Carefully prepared by our shop.',
          price: item.price ? `₱${item.price}` : '₱800',
          detail: item.preparationTime
            ? `Serving Time: ${item.preparationTime}mins • Portion ${item.portionSize || '1-2'}`
            : item.duration
            ? `Duration: ${item.duration} • ${item.bookingRules || 'Standard booking'}`
            : item.portionSize
            ? `Portion: ${item.portionSize}`
            : 'Artisan Quality',
          image: item.image || (Array.isArray(item.images) && item.images[0]) || '',
        };
      });

    // Demo listings are only used in development; production shows only saved owner offerings.
    const finalOfferings = formattedOfferings.length > 0
      ? formattedOfferings
      : (import.meta.env.DEV ? DEMO_SHOP_FIXTURES['grandmas-kitchen'].offerings : []);

    return {
      id: matchedAccount.id || matchedAccount.email,
      slug: matchedAccount.shop?.slug || matchedAccount.id || matchedAccount.email,
      email: '',
      name: matchedAccount.shop?.name || `${matchedAccount.name}'s Shop`,
      ownerName: 'Shop owner',
      tagline: matchedAccount.shop?.tagline || 'Local community shop and artisan producer.',
      bio: matchedAccount.shop?.description || 'Welcome to our verified shop page. Explore our collection of handcrafted foods, unique products, and personalized services.',
      avatar: matchedAccount.avatar || (matchedAccount.name ? matchedAccount.name.charAt(0).toUpperCase() : 'O'),
      profilePhoto: matchedAccount.profilePhoto || null,
      coverPhoto: matchedAccount.coverPhoto || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&auto=format&fit=crop&q=80',
      zipCode: matchedAccount.shop?.zipCode || '1001',
      rating: 5.0,
      reviewCount: 32,
      isVerified: matchedAccount.approvalStatus === 'approved',
      badges: ['Verified Shop Owner', 'Community Merchant'],
      offerings: finalOfferings,
    };
  }

  // 2. Match with built-in demo shops by key or email or slug
  if (DEMO_SHOPS[lower]) return DEMO_SHOPS[lower];
  for (const shop of Object.values(DEMO_SHOPS)) {
    if (
      shop.slug.toLowerCase() === lower ||
      shop.email.toLowerCase() === lower ||
      shop.name.toLowerCase() === lower
    ) {
      return shop;
    }
  }

  // 3. Fallback: If identifier matches product keywords or services keywords
  if (lower.includes('artisan') || lower.includes('product') || lower.includes('soap') || lower.includes('bag')) {
    if (DEMO_SHOPS['artisan-crafts']) return DEMO_SHOPS['artisan-crafts'];
  }
  if (lower.includes('serene') || lower.includes('service') || lower.includes('room') || lower.includes('stay')) {
    if (DEMO_SHOPS['serene-retreat']) return DEMO_SHOPS['serene-retreat'];
  }

  if (DEMO_SHOPS['grandmas-kitchen']) return DEMO_SHOPS['grandmas-kitchen'];
  return {
    id: decoded,
    slug: decoded,
    email: '',
    name: 'Shop',
    ownerName: 'Shop owner',
    tagline: '',
    bio: '',
    avatar: 'S',
    profilePhoto: null,
    coverPhoto: '',
    zipCode: '',
    rating: 0,
    reviewCount: 0,
    isVerified: false,
    badges: [],
    offerings: [],
  };
}
