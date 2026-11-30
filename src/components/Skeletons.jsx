export function SkeletonBlock({ className = '' }) {
  return <span className={`skeleton-block ${className}`} aria-hidden="true" />;
}

export function ShopListingsSkeleton() {
  return <div className="skeleton-grid" aria-label="Loading shop listings">{Array.from({ length: 6 }, (_, index) => <article className="skeleton-card" key={index}><SkeletonBlock className="skeleton-media" /><SkeletonBlock className="skeleton-line wide" /><SkeletonBlock className="skeleton-line" /></article>)}</div>;
}

export function OrderCardsSkeleton() {
  return <div className="skeleton-stack" aria-label="Loading orders">{Array.from({ length: 4 }, (_, index) => <article className="skeleton-order-card" key={index}><SkeletonBlock className="skeleton-avatar" /><div><SkeletonBlock className="skeleton-line wide" /><SkeletonBlock className="skeleton-line" /></div></article>)}</div>;
}

export function IngredientsGridSkeleton() {
  return <div className="skeleton-grid" aria-label="Loading ingredients">{Array.from({ length: 6 }, (_, index) => <article className="skeleton-card compact" key={index}><SkeletonBlock className="skeleton-line wide" /><SkeletonBlock className="skeleton-line" /></article>)}</div>;
}

export function CalendarSkeleton() {
  return <div className="skeleton-calendar" aria-label="Loading calendar">{Array.from({ length: 35 }, (_, index) => <SkeletonBlock className="skeleton-day" key={index} />)}</div>;
}
