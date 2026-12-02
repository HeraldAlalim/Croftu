import { useEffect, useMemo, useState } from 'react';
import './CategoryScroller.css';

const SLIDE_INTERVAL_MS = 4500;

export default function CategoryScroller({
  categories = [],
  activeCategory = 'All',
  onSelectCategory,
  theme = 'food',
  items = [],
}) {
  const isBento = categories.length === 6;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setTick((prev) => prev + 1);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  const imagesByCategory = useMemo(() => {
    const map = {};
    const allImages = [];
    for (const item of items) {
      if (!item?.image) continue;
      if (!allImages.includes(item.image)) allImages.push(item.image);
      const keys = [item.category, item.subcategory]
        .filter(Boolean)
        .map((k) => String(k).toLowerCase());
      for (const k of keys) {
        if (!map[k]) map[k] = [];
        if (!map[k].includes(item.image)) map[k].push(item.image);
      }
    }
    map.all = allImages;
    return map;
  }, [items]);

  return (
    <div className={`category-scroller-wrap theme-${theme}`}>
      <div className={`category-scroller-inner ${isBento ? 'category-bento-grid' : ''}`}>
        {categories.map((cat, idx) => {
          const isActive = activeCategory.toLowerCase() === cat.toLowerCase();
          const pool = imagesByCategory[cat.toLowerCase()] || imagesByCategory.all || [];
          const activeSlideIdx = pool.length > 0 ? (tick + idx) % pool.length : 0;

          return (
            <button
              type="button"
              key={cat}
              className={`category-pill-card ${isBento ? `bento-slot-${idx}` : ''} ${isActive ? 'active' : ''}`}
              onClick={() => onSelectCategory && onSelectCategory(cat)}
            >
              {pool.length > 0 && (
                <div className="category-slide-stack" aria-hidden="true">
                  {pool.map((src, sIdx) => (
                    <img
                      key={src}
                      src={src}
                      alt=""
                      className={`category-slide-img ${sIdx === activeSlideIdx ? 'is-visible' : ''}`}
                      loading="lazy"
                    />
                  ))}
                  <span className="category-slide-scrim" />
                </div>
              )}
              <span className="category-card-text">{cat}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
