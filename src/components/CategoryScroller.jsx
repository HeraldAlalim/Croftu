import './CategoryScroller.css';

export default function CategoryScroller({
  categories = [],
  activeCategory = 'All',
  onSelectCategory,
  theme = 'food',
}) {
  const isBento = categories.length === 6;

  return (
    <div className={`category-scroller-wrap theme-${theme}`}>
      <div className={`category-scroller-inner ${isBento ? 'category-bento-grid' : ''}`}>
        {categories.map((cat, idx) => {
          const isActive = activeCategory.toLowerCase() === cat.toLowerCase();
          return (
            <button
              type="button"
              key={cat}
              className={`category-pill-card ${isBento ? `bento-slot-${idx}` : ''} ${isActive ? 'active' : ''}`}
              onClick={() => onSelectCategory && onSelectCategory(cat)}
            >
              <span className="category-card-text">{cat}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
