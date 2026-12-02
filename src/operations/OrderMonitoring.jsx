import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Tv } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOperations } from '../context/OperationsContext';
import '../components/DashboardShell.css';

const MONITOR_STAGES = ['Preparing', 'Cooking', 'Ready', 'Delivered'];

function normalizeStage(rawStatus) {
  const s = String(rawStatus || '').trim();
  if (s === 'Order Cooking' || s === 'Cooking') return 'Cooking';
  if (s === 'Order Serving' || s === 'Ready' || s === 'Ready for Pickup') return 'Ready';
  if (s === 'Order Served' || s === 'Delivered' || s === 'Completed') return 'Delivered';
  return 'Preparing';
}

function formatElapsed(createdAt, nowMs) {
  if (!createdAt) return 'Just ordered';
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ago`;
  if (mins > 0) return `${mins}m ${secs}s ago`;
  return `${secs}s ago`;
}

function getEstimatedMinutes(order) {
  if (Number.isFinite(Number(order?.estimatedMinutes)) && Number(order.estimatedMinutes) > 0) {
    return Number(order.estimatedMinutes);
  }
  const itemMins = (order?.items || []).reduce((max, item) => {
    const parsed = parseInt(item?.preparationTime, 10);
    return Number.isFinite(parsed) && parsed > max ? parsed : max;
  }, 0);
  return itemMins > 0 ? itemMins : 15;
}

function formatEstimate(order, nowMs) {
  const stage = normalizeStage(order?.status);
  if (stage === 'Delivered') return 'Completed';
  if (stage === 'Ready') return 'Ready now';
  if (!order?.createdAt) return '~15 mins';

  const estMins = getEstimatedMinutes(order);
  const targetMs = new Date(order.createdAt).getTime() + estMins * 60 * 1000;
  const remainingMin = Math.ceil((targetMs - nowMs) / 60000);
  const targetTime = new Date(targetMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (remainingMin <= 0) return `Due (${targetTime})`;
  return `${targetTime} (~${remainingMin}m left)`;
}

export default function OrderMonitoring() {
  const { user } = useAuth();
  const { orders = [], updateOrder } = useOperations();
  const containerRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [tvMode, setTvMode] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isStaff = user?.role === 'Owner' || user?.role === 'Dev';

  // Live 1-second ticker for elapsed time and countdown
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        // Fallback for Android TV browsers without Fullscreen API
        setIsFullscreen((prev) => !prev);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  const visibleOrders = useMemo(() => {
    const list = Array.isArray(orders) ? orders.filter(Boolean) : [];
    if (!isStaff || user?.role === 'Dev') return list;
    const ownerKeys = new Set(
      [user?.email, user?.shop?.slug, user?.shop?.name, 'shop', 'owner']
        .filter(Boolean)
        .map((v) => String(v).toLowerCase()),
    );
    const matched = list.filter((o) => !o.shopId || ownerKeys.has(String(o.shopId).toLowerCase()));
    return matched.length > 0 ? matched : list;
  }, [orders, isStaff, user]);

  const showStaffControls = isStaff && !tvMode && !isFullscreen;

  const stageStyle = (stage) => {
    if (stage === 'Preparing') return { background: '#F3EFE6', color: '#5C4B28', border: '1px solid #DED4BE' };
    if (stage === 'Cooking') return { background: '#F9EBE0', color: '#94460A', border: '1px solid #EBCBB2' };
    if (stage === 'Ready') return { background: '#E6F4EA', color: '#1B5E20', border: '1px solid #B7DFC1' };
    return { background: '#ECEFF1', color: '#2B485C', border: '1px solid #CFD8DC' };
  };

  return (
    <section
      ref={containerRef}
      className={`dp-page order-monitoring-page${isFullscreen ? ' is-fullscreen' : ''}`}
      style={
        isFullscreen
          ? {
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              background: '#FFF7E8',
              padding: '28px 36px',
              overflowY: 'auto',
              maxWidth: '100vw',
            }
          : undefined
      }
    >
      <header className="dp-page-header" style={{ marginBottom: 20 }}>
        <div>
          <p className="dp-eyebrow">Daily Operations</p>
          <h1 style={{ fontSize: isFullscreen ? '2.1rem' : undefined }}>Order Monitor</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {isStaff && !isFullscreen && (
            <button
              type="button"
              className="dp-btn dp-btn-secondary"
              onClick={() => setTvMode((v) => !v)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Tv size={15} />
              <span>{tvMode ? 'Staff Controls' : 'Customer TV View'}</span>
            </button>
          )}
          <button
            type="button"
            className="dp-btn dp-btn-primary"
            onClick={toggleFullscreen}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen (TV)'}</span>
          </button>
        </div>
      </header>

      {!visibleOrders.length ? (
        <div
          className="dp-panel"
          style={{ textAlign: 'center', padding: '56px 24px', borderRadius: 14 }}
        >
          <h3 style={{ margin: '0 0 6px', color: 'var(--ds-green)', fontFamily: 'var(--ds-font-serif)' }}>
            No active orders
          </h3>
          <p className="dp-muted" style={{ margin: 0 }}>
            New orders from Staff POS or Customer POS will appear here automatically.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isFullscreen
              ? 'repeat(auto-fill, minmax(340px, 1fr))'
              : 'repeat(auto-fill, minmax(290px, 1fr))',
            gap: isFullscreen ? 18 : 14,
          }}
        >
          {visibleOrders.map((order) => {
            const stage = normalizeStage(order?.status);
            const orderCode = String(order?.id || '').slice(0, 10).toUpperCase();
            const estMins = getEstimatedMinutes(order);

            return (
              <article
                key={order.id}
                style={{
                  background: '#FFFFFF',
                  border: '1px solid rgba(46, 56, 37, 0.12)',
                  borderRadius: 14,
                  padding: isFullscreen ? '20px 22px' : '16px 18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <strong
                    style={{
                      fontFamily: 'var(--font-heading, Josefin Sans, sans-serif)',
                      fontSize: isFullscreen ? '1.35rem' : '1.1rem',
                      color: 'var(--ds-green, #2E3825)',
                    }}
                  >
                    #{orderCode}
                  </strong>
                  <span
                    style={{
                      ...stageStyle(stage),
                      padding: '4px 12px',
                      borderRadius: 9999,
                      fontSize: isFullscreen ? '0.85rem' : '0.75rem',
                      fontWeight: 700,
                    }}
                  >
                    {stage}
                  </span>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'rgba(46, 56, 37, 0.04)',
                  }}
                >
                  <div>
                    <span style={{ display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#57654F', fontWeight: 700 }}>
                      Ordered
                    </span>
                    <strong style={{ fontSize: isFullscreen ? '1.05rem' : '0.9rem', color: '#1F271B' }}>
                      {formatElapsed(order?.createdAt, nowMs)}
                    </strong>
                  </div>
                  <div>
                    <span style={{ display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#57654F', fontWeight: 700 }}>
                      Est. Finish
                    </span>
                    <strong style={{ fontSize: isFullscreen ? '1.05rem' : '0.9rem', color: '#1F271B' }}>
                      {formatEstimate(order, nowMs)}
                    </strong>
                  </div>
                </div>

                {showStaffControls && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4, borderTop: '1px solid rgba(46, 56, 37, 0.08)' }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {MONITOR_STAGES.map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={`dp-monitor-btn${stage === s ? ' active' : ''}`}
                          style={{ padding: '5px 10px', fontSize: '0.74rem', flex: '1 1 auto' }}
                          onClick={() => updateOrder(order.id, { status: s })}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.74rem', color: '#57654F' }}>
                      <span>Est. prep: <strong>{estMins} min</strong></span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="dp-btn dp-btn-secondary"
                          style={{ padding: '3px 9px', fontSize: '0.72rem' }}
                          onClick={() => updateOrder(order.id, { estimatedMinutes: Math.max(5, estMins - 5) })}
                        >
                          -5m
                        </button>
                        <button
                          type="button"
                          className="dp-btn dp-btn-secondary"
                          style={{ padding: '3px 9px', fontSize: '0.72rem' }}
                          onClick={() => updateOrder(order.id, { estimatedMinutes: estMins + 5 })}
                        >
                          +5m
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
