import { useEffect, useMemo, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useAuth } from '../context/AuthContext';
import { useOperations } from '../context/OperationsContext';
import { formatCurrency, mediaUrl } from '../utils/formatting';
import '../components/DashboardShell.css';

const ORDER_STATUSES = ['Order Cooking', 'Order Serving', 'Order Served'];

function OrderMediaCarousel({ items = [] }) {
  const images = useMemo(() => {
    const collected = [];
    for (const item of items) {
      if (Array.isArray(item?.images) && item.images.length > 0) collected.push(...item.images);
      else if (item?.image) collected.push(item.image);
    }
    return collected.filter(Boolean);
  }, [items]);

  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (images.length <= 1) return;
    const interval = setInterval(() => setCurrentIndex((p) => (p + 1) % images.length), 2800);
    return () => clearInterval(interval);
  }, [images.length]);

  if (!images.length) {
    return (
      <div style={{ width: 72, height: 72, display: 'grid', placeItems: 'center', background: 'var(--ds-cream-dark)', borderRadius: 'var(--ds-radius-sm)', fontSize: '1.6rem', color: 'var(--ds-green)' }}>
        <span className="ui-icon ui-icon-food" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', width: 72, height: 72, borderRadius: 'var(--ds-radius-sm)', overflow: 'hidden', border: '1.5px solid var(--ds-cream-border)' }}>
      <img src={mediaUrl(images[currentIndex])} alt="Item" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      {images.length > 1 && (
        <div style={{ position: 'absolute', bottom: 3, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 3 }}>
          {images.map((_, i) => (
            <span key={i} style={{ width: 4, height: 4, borderRadius: '50%', background: i === currentIndex ? 'var(--ds-green)' : 'rgba(46,56,37,.3)' }} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function OrderMonitoring() {
  const { user } = useAuth();
  const { orders = [], updateOrder } = useOperations();
  const [filterStatus, setFilterStatus] = useState('All');
  const [listElement, setListElement] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState('');

  const shopOrders = useMemo(() => {
    const list = Array.isArray(orders) ? orders : [];
    return list.filter((o) => {
      if (!o) return false;
      if (user?.role === 'Dev') return true;
      return o.shopId === user?.email || o.shopId === 'shop';
    });
  }, [orders, user]);

  const filteredOrders = useMemo(() => {
    if (filterStatus === 'All') return shopOrders;
    return shopOrders.filter((o) => o.status === filterStatus);
  }, [shopOrders, filterStatus]);

  const rowVirtualizer = useVirtualizer({
    count: filteredOrders.length,
    getScrollElement: () => listElement,
    estimateSize: () => 180,
    overscan: 6
  });

  const stageClass = (status) => {
    if (status === 'Order Cooking') return 'cooking';
    if (status === 'Order Serving') return 'serving';
    if (status === 'Order Served') return 'served';
    return 'cooking';
  };

  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(document.fullscreenElement === listElement?.parentElement);
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, [listElement]);

  const toggleFullscreen = async () => {
    setFullscreenError('');
    const page = listElement?.parentElement;
    if (!page) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (page.requestFullscreen) {
        await page.requestFullscreen();
      } else {
        setFullscreenError('Fullscreen mode is not supported by this browser.');
      }
    } catch (error) {
      setFullscreenError(`Could not change fullscreen mode: ${error.message}`);
    }
  };

  return (
    <section className={`dp-page order-monitoring-page${isFullscreen ? ' is-fullscreen' : ''}`}>
      <header className="dp-page-header">
        <div>
          <p className="dp-eyebrow">Real-Time Operations</p>
          <h1>Order Monitoring</h1>
          <p>Live stream of incoming orders — track prep status and lifecycle states.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className="dp-pill success">Live Sync</span>
          <span className="dp-pill">{shopOrders.length} Total</span>
          <button type="button" className="dp-btn dp-btn-secondary" onClick={toggleFullscreen}>
            {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Orders'}
          </button>
        </div>
      </header>
      {fullscreenError && <p className="alert-box" role="alert">{fullscreenError}</p>}

      {/* Filter bar */}
      <div className="dp-filter-bar">
        {['All', ...ORDER_STATUSES].map((status) => (
          <button
            key={status}
            type="button"
            className={`dp-btn${filterStatus === status ? ' dp-btn-active' : ' dp-btn-secondary'}`}
            style={{ padding: '8px 14px', fontSize: '0.78rem' }}
            onClick={() => setFilterStatus(status)}
          >
            {status}
            {status !== 'All' && (
              <span className="dp-filter-count">
                {shopOrders.filter((o) => o.status === status).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Large centralized data viewing area */}
      <section
        className="dp-panel"
        ref={setListElement}
        style={{ maxHeight: '72vh', overflowY: 'auto' }}
      >
        {!filteredOrders.length ? (
          <div style={{ textAlign: 'center', padding: '48px 24px' }}>
            <span className="ui-icon ui-icon-product" aria-hidden="true" style={{ display: 'block', fontSize: '2.5rem', margin: '0 auto 12px', color: 'var(--ds-green)' }} />
            <h3 style={{ margin: '0 0 8px', color: 'var(--ds-green)', fontFamily: 'var(--ds-font-serif)' }}>No orders matching "{filterStatus}"</h3>
            <p className="dp-muted">Orders from POS Staff or POS Customer appear here automatically.</p>
          </div>
        ) : (
          <div style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative' }}>
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const order = filteredOrders[virtualRow.index];
              return (
                <article
                  key={order.id}
                  className="dp-order-card"
                  data-index={virtualRow.index}
                  ref={rowVirtualizer.measureElement}
                  style={{ position: 'absolute', top: 0, left: 0, width: '100%', transform: `translateY(${virtualRow.start}px)`, marginBottom: 0, boxSizing: 'border-box' }}
                >
                  <OrderMediaCarousel items={order?.items || []} />

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 6 }}>
                      <div>
                        <h3 style={{ margin: '0 0 2px', fontSize: '1rem', color: 'var(--ds-ink)' }}>
                          Order {String(order?.id || '').slice(0, 8).toUpperCase()}
                        </h3>
                        <span style={{ fontSize: '0.7rem', padding: '2px 7px', background: 'rgba(46,56,37,.07)', borderRadius: 4, color: 'var(--ds-ink-faint)' }}>
                          {order?.source || 'POS'}
                        </span>
                      </div>
                      <strong className="dp-order-badge">Order {String(order?.id || '').slice(0, 8).toUpperCase()}</strong>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', fontSize: '0.82rem', color: 'var(--ds-ink-muted)', marginBottom: 6 }}>
                      {(order?.items || []).map((item, idx) => (
                        <span key={idx}>
                          <b style={{ color: 'var(--ds-green)', fontWeight: 800 }}>{item?.quantity || 1}×</b> {item?.name}
                        </span>
                      ))}
                    </div>

                    <div style={{ display: 'flex', gap: 14, fontSize: '0.78rem', color: 'var(--ds-ink-faint)', flexWrap: 'wrap' }}>
                      <span>{order?.createdAt ? new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent'}</span>
                      <span>Total: <b style={{ color: 'var(--ds-green)', fontWeight: 800 }}>{formatCurrency(order?.total || 0)}</b></span>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gap: 10, justifyItems: 'end' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--ds-ink-faint)' }}>Stage:</span>
                      <span className={`dp-stage-pill ${stageClass(order?.status)}`}>
                        {order?.status || 'Order Cooking'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {ORDER_STATUSES.map((status) => (
                        <button
                          key={status}
                          type="button"
                          className={`dp-monitor-btn${order.status === status ? ' active' : ''}`}
                          style={{ padding: '6px 10px', fontSize: '0.74rem' }}
                          onClick={() => updateOrder(order.id, { status })}
                        >{status}</button>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </section>
  );
}