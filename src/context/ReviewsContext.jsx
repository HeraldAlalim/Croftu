import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useOperations } from './OperationsContext';

const ReviewsContext = createContext(null);
const STORAGE_KEY = 'minimal_site_reviews';
const QR_STORAGE_KEY = 'minimal_site_qr_scans';

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is optional */ }
}

function id() { return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`; }

export function ReviewsProvider({ children }) {
  const { orders = [] } = useOperations();
  const [reviews, setReviews] = useState(() => import.meta.env.DEV ? readStorage(STORAGE_KEY, []) : []);
  const [qrScans, setQrScans] = useState(() => import.meta.env.DEV ? readStorage(QR_STORAGE_KEY, {}) : {});

  const commitReviews = useCallback((updater) => {
    setReviews((current) => {
      const next = typeof updater === 'function' ? updater(current) : updater;
      writeStorage(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const submitReview = useCallback(({ shopEmail, reviewerEmail, rating, comment, proofImage, orderId = '', category = 'Food' }) => {
    if (!shopEmail || !reviewerEmail || !proofImage) return { error: 'A proof image is required.' };
    const matchingOrder = orderId ? orders.find((order) => order.id === orderId && order.shopId === shopEmail && (order.customerEmail === reviewerEmail || order.customerEmail?.endsWith('@guest.local'))) : null;
    if (orderId && !matchingOrder) return { error: 'That Order ID could not be matched to this shop.' };
    const completionTime = matchingOrder?.servedAt || matchingOrder?.createdAt;
    if (matchingOrder && Date.now() - new Date(completionTime).getTime() > 48 * 60 * 60 * 1000) return { error: 'Reviews must be submitted within 48 hours of order completion.' };
    const review = {
      id: id(), shopEmail, reviewerEmail, rating: Math.min(5, Math.max(1, Number(rating) || 1)), comment: comment.trim(),
      proofImage, orderId: orderId.trim(), category, status: matchingOrder ? 'APPROVED' : 'PENDING_VERIFICATION',
      verifiedPurchase: Boolean(matchingOrder), disputeStatus: null, createdAt: new Date().toISOString(), approvedAt: matchingOrder ? new Date().toISOString() : null
    };
    commitReviews((current) => [...current, review]);
    return { review };
  }, [commitReviews, orders]);

  const updateReview = useCallback((reviewId, updates) => commitReviews((current) => current.map((review) => review.id === reviewId ? { ...review, ...updates } : review)), [commitReviews]);
  const approveProof = useCallback((reviewId) => updateReview(reviewId, { status: 'APPROVED', verifiedPurchase: true, approvedAt: new Date().toISOString() }), [updateReview]);
  const rejectProof = useCallback((reviewId) => updateReview(reviewId, { status: 'REJECTED', verifiedPurchase: false, rejectedAt: new Date().toISOString() }), [updateReview]);
  const escalateReview = useCallback((reviewId) => updateReview(reviewId, { disputeStatus: 'ESCALATED', escalatedAt: new Date().toISOString() }), [updateReview]);
  const recordQrScan = useCallback((shopEmail) => setQrScans((current) => { const next = { ...current, [shopEmail]: (current[shopEmail] || 0) + 1 }; writeStorage(QR_STORAGE_KEY, next); return next; }), []);
  const averageForShop = useCallback((shopEmail) => {
    const published = reviews.filter((review) => review.shopEmail === shopEmail && review.status === 'APPROVED');
    return published.length ? published.reduce((sum, review) => sum + review.rating, 0) / published.length : 0;
  }, [reviews]);
  const value = useMemo(() => ({ reviews, qrScans, submitReview, approveProof, rejectProof, escalateReview, recordQrScan, averageForShop }), [reviews, qrScans, submitReview, approveProof, rejectProof, escalateReview, recordQrScan, averageForShop]);
  return <ReviewsContext.Provider value={value}>{children}</ReviewsContext.Provider>;
}

export function useReviews() {
  const context = useContext(ReviewsContext);
  if (!context) throw new Error('useReviews must be used within a ReviewsProvider');
  return context;
}
