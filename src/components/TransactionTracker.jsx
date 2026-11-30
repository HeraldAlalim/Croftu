import { useState, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useOperations } from '../context/OperationsContext';
import { formatCurrency } from '../utils/formatting';
import './TransactionTracker.css';

const STAGES = [
  { key: 'Received', label: '1. Received', icon: 'paperclip' },
  { key: 'In Preparation', label: '2. Preparation', icon: 'food' },
  { key: 'Quality Check', label: '3. Quality Check', icon: 'search' },
  { key: 'Ready for Pickup', label: '4. Ready / Dispatch', icon: 'product' },
  { key: 'Completed', label: '5. Completed', icon: 'check' },
];

const SAMPLE_ORDERS = [
  { id: 'ORD-2026-F92A', label: "Grandma's Kitchen (Photos & Receipt)" },
  { id: 'ORD-2026-B44E', label: 'Artisan Crafts (Video & Photo)' },
  { id: 'ORD-2026-S11X', label: 'Discovery Studio (Restricted Media)' },
];

function getStageIndex(status) {
  if (!status) return 0;
  const s = status.toLowerCase();
  if (s.includes('served') || s.includes('completed')) return 4;
  if (s.includes('ready') || s.includes('serving') || s.includes('dispatch')) return 3;
  if (s.includes('quality') || s.includes('qc') || s.includes('check')) return 2;
  if (s.includes('prep') || s.includes('cooking')) return 1;
  return 0;
}

export default function TransactionTracker({
  isModal = false,
  initialOrderId = '',
  onClose = null,
  onOpenChat = null,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { orders = [] } = useOperations();

  const queryId = searchParams.get('id') || initialOrderId || 'ORD-2026-F92A';
  const [searchQuery, setSearchQuery] = useState(queryId);
  const [activeLookupId, setActiveLookupId] = useState(queryId);
  const [zoomImg, setZoomImg] = useState(null);

  // Find matching order by ID or reference
  const currentOrder = useMemo(() => {
    if (!activeLookupId) return null;
    const clean = activeLookupId.trim().toLowerCase();
    return orders.find(
      (o) =>
        o &&
        (o.id?.toLowerCase() === clean ||
          o.id?.toLowerCase().includes(clean) ||
          o.payment?.transactionRef?.toLowerCase() === clean ||
          o.notes?.toLowerCase().includes(clean))
    );
  }, [orders, activeLookupId]);

  const handleSearch = (e) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;
    setActiveLookupId(searchQuery.trim());
    if (!isModal) {
      setSearchParams({ id: searchQuery.trim() });
    }
  };

  const handleSelectSample = (sampleId) => {
    setSearchQuery(sampleId);
    setActiveLookupId(sampleId);
    if (!isModal) {
      setSearchParams({ id: sampleId });
    }
  };

  const stageIdx = getStageIndex(currentOrder?.status);
  const isMediaAllowed = currentOrder?.clientVisibility !== false;
  const attachments = currentOrder?.attachments || [];

  const content = (
    <div className="tx-tracker-container">
      {/* Header bar */}
      <header className="tx-tracker-header">
        <div className="tx-tracker-nav-row">
          {!isModal && (
            <button
              type="button"
              className="tx-back-btn"
              onClick={() => navigate(-1)}
            >
              &larr; Back to App
            </button>
          )}
          <span className="tx-badge-client-hub">
            Client Self-Service &bull; Live Transaction Hub
          </span>
        </div>
        <h1 className="tx-tracker-title">View Transaction & Status Updates</h1>
        <p className="tx-tracker-desc">
          Input your order number, schedule reference, or transaction ID to inspect live preparation milestones, activity logs, and verified media published directly by the merchant.
        </p>
      </header>

      {/* Search Input Box */}
      <div className="tx-search-card">
        <form onSubmit={handleSearch} className="tx-search-form">
          <div className="tx-search-input-wrap">
            <span className="tx-search-icon ui-icon ui-icon-search" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. ORD-2026-F92A or TXN-984128"
              className="tx-search-input"
              aria-label="Order or transaction reference"
            />
          </div>
          <button type="submit" className="tx-search-submit-btn">
            Track Progress &rarr;
          </button>
        </form>

        {/* Quick sample chips */}
        <div className="tx-demo-pills-row">
          <span className="tx-demo-pills-label">Sample Transactions:</span>
          {SAMPLE_ORDERS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              className="tx-demo-pill"
              onClick={() => handleSelectSample(sample.id)}
            >
              {sample.id} &bull; {sample.label}
            </button>
          ))}
        </div>
      </div>

      {/* Transaction Result Display */}
      {currentOrder ? (
        <article className="tx-result-card">
          {/* Header */}
          <div className="tx-result-header">
            <div>
              <div className="tx-id-row">
                <h2 className="tx-order-id-title">
                  {currentOrder.id}
                </h2>
                <span
                  className={`tx-status-pill ${
                    stageIdx === 1 ? 'in-prep' : stageIdx === 2 ? 'qc' : ''
                  }`}
                >
                  {currentOrder.status || 'In Progress'}
                </span>
                {currentOrder.payment?.status && (
                  <span
                    style={{
                      fontFamily: 'var(--font-ui)',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      padding: '3px 8px',
                      borderRadius: '6px',
                      backgroundColor: 'rgba(255,255,255,0.15)',
                      color: '#FFF',
                    }}
                  >
                    <span className="ui-icon ui-icon-peso" aria-hidden="true" /> {currentOrder.payment.method} ({currentOrder.payment.status})
                  </span>
                )}
              </div>
              <p className="tx-shop-byline">
                Merchant: <strong>{currentOrder.shopName || currentOrder.shopId}</strong> &bull; Client: {currentOrder.customerName || currentOrder.customerEmail}
              </p>
            </div>

            <div className="tx-header-actions">
              {onOpenChat && (
                <button
                  type="button"
                  className="tx-chat-shop-btn"
                  onClick={() => onOpenChat(currentOrder.shopId, currentOrder.id)}
                >
                  <span className="ui-icon ui-icon-comment" aria-hidden="true" /> Inquire in Chat
                </button>
              )}
            </div>
          </div>

          {/* 5-Stage Stepper Bar */}
          <div className="tx-stepper-wrap" aria-label="Transaction progress stages">
            <div className="tx-stepper-track">
              {STAGES.map((stg, i) => {
                const isCompleted = i < stageIdx;
                const isActive = i === stageIdx;
                return (
                  <div
                    key={stg.key}
                    className={`tx-step-item ${isCompleted ? 'completed' : ''} ${isActive ? 'active' : ''}`}
                  >
                    <div className="tx-step-circle">
                      <span className={`ui-icon ui-icon-${isCompleted ? 'check' : stg.icon}`} aria-hidden="true" />
                    </div>
                    <span className="tx-step-title">{stg.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Grid: Left (Logs & Items) | Right (Media / Documents) */}
          <div className="tx-content-grid">
            
            {/* Left Column: Live Logs & Items Summary */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* Live Activity Logs */}
              <div className="tx-section-box">
                <div className="tx-section-heading">
                  <span>Real-Time Milestone Logs</span>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#22C55E' }}>
                    ● Live Streamed
                  </span>
                </div>

                <div className="tx-logs-timeline">
                  {(!currentOrder.activityLogs || currentOrder.activityLogs.length === 0) ? (
                    <p style={{ margin: 0, color: '#64748B', fontSize: '0.85rem' }}>
                      No milestone updates posted yet for this transaction.
                    </p>
                  ) : (
                    currentOrder.activityLogs.map((log) => (
                      <div key={log.id} className="tx-log-item">
                        <div className="tx-log-dot">●</div>
                        <div className="tx-log-info">
                          <div className="tx-log-header">
                            <span className="tx-log-actor">{log.actor || 'Shop Staff'}</span>
                            <span className="tx-log-time">{log.timestamp || 'Today'}</span>
                          </div>
                          <p className="tx-log-text">{log.text}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Order Items Breakdown */}
              <div className="tx-section-box">
                <h3 className="tx-section-heading">
                  <span><span className="ui-icon ui-icon-product" aria-hidden="true" /> Order Specifications &amp; Items</span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--color-food)', fontFeatureSettings: '"tnum" 1' }}>
                    Total: {formatCurrency(currentOrder.total)}
                  </span>
                </h3>

                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {(currentOrder.items || []).map((item, idx) => (
                    <li
                      key={idx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 12px',
                        backgroundColor: '#F8FAFC',
                        borderRadius: '8px',
                        fontFamily: 'var(--font-ui)',
                        fontSize: '0.85rem',
                      }}
                    >
                      <span>
                        <strong>{item.quantity}×</strong> {item.name || item.title}
                        {item.subcategory && (
                          <span style={{ color: '#64748B', fontSize: '0.75rem', marginLeft: '6px' }}>
                            ({item.subcategory})
                          </span>
                        )}
                      </span>
                      <span style={{ fontWeight: 600, fontFeatureSettings: '"tnum" 1' }}>
                        {formatCurrency((Number.parseFloat(item.price) || 0) * (item.quantity || 1))}
                      </span>
                    </li>
                  ))}
                </ul>

                {currentOrder.notes && (
                  <div
                    style={{
                      padding: '10px 12px',
                      backgroundColor: '#FFF7E8',
                      borderLeft: '3px solid var(--color-food)',
                      borderRadius: '4px',
                      fontSize: '0.8125rem',
                      color: '#1F271B',
                    }}
                  >
                    <strong>Client Instructions:</strong> {currentOrder.notes}
                  </div>
                )}
              </div>

            </div>

            {/* Right Column: Conditional Media / File Viewer */}
            <div>
              <div className="tx-section-box">
                <h3 className="tx-section-heading">
                  <span><span className="ui-icon ui-icon-paperclip" aria-hidden="true" /> Attached Progress Files &amp; Media</span>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      padding: '3px 8px',
                      borderRadius: '6px',
                      backgroundColor: isMediaAllowed ? '#ECFDF5' : '#FEF3C7',
                      color: isMediaAllowed ? '#065F46' : '#92400E',
                      fontWeight: 600,
                    }}
                  >
                    {isMediaAllowed ? 'Client View Granted' : 'Internal Only'}
                  </span>
                </h3>

                {!isMediaAllowed ? (
                  <div className="tx-restricted-banner">
                    <h4><span className="ui-icon ui-icon-shield" aria-hidden="true" /> Media Reserved for Internal Staff</h4>
                    <p>
                      The merchant has designated the photos and documentation for this transaction as restricted internal records. Please reach out via In-App Shop Chat if you need copies forwarded.
                    </p>
                  </div>
                ) : attachments.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '32px 14px',
                      backgroundColor: '#F8FAFC',
                      borderRadius: '10px',
                      border: '1px dashed #CBD5E1',
                    }}
                  >
                    <span className="ui-icon ui-icon-paperclip" aria-hidden="true" style={{ fontSize: '2rem' }} />
                    <p style={{ margin: '8px 0 0', fontSize: '0.85rem', color: '#64748B', fontFamily: 'var(--font-body)' }}>
                      No progress photos or documentation files have been uploaded for this transaction yet.
                    </p>
                  </div>
                ) : (
                  <div className="tx-media-area">
                    {attachments.map((file) => (
                      <div key={file.id} className="tx-media-card">
                        {file.type === 'image' && (
                          <div>
                            <img
                              src={file.url}
                              alt={file.name || 'Progress photo'}
                              className="tx-media-photo"
                              onClick={() => setZoomImg(file.url)}
                              title="Click to view full size"
                            />
                            <div className="tx-media-caption">
                              <strong>{file.name || 'Progress Inspection Photo'}</strong>
                              {file.caption && <p style={{ margin: '4px 0 0' }}>{file.caption}</p>}
                              <small>Uploaded {file.uploadedAt || 'Recently'}</small>
                            </div>
                          </div>
                        )}

                        {file.type === 'video' && (
                          <div>
                            <video
                              controls
                              className="tx-media-video"
                              poster={file.poster}
                            >
                              <source src={file.url} type="video/mp4" />
                              Your browser does not support video playback.
                            </video>
                            <div className="tx-media-caption">
                              <strong><span className="ui-icon ui-icon-product" aria-hidden="true" /> {file.name || 'Work-in-Progress Video'}</strong>
                              {file.caption && <p style={{ margin: '4px 0 0' }}>{file.caption}</p>}
                              <small>Uploaded {file.uploadedAt || 'Recently'}</small>
                            </div>
                          </div>
                        )}

                        {file.type === 'document' && (
                          <div className="tx-doc-card">
                            <span className="tx-doc-icon ui-icon ui-icon-paperclip" aria-hidden="true" />
                            <div className="tx-doc-info">
                              <p className="tx-doc-title">{file.name || file.fileName}</p>
                              <p className="tx-doc-meta">
                                {file.fileSize || 'PDF Document'} &bull; Uploaded {file.uploadedAt || 'Today'}
                              </p>
                              {file.caption && (
                                <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#475569' }}>
                                  {file.caption}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              className="tx-doc-view-btn"
                              onClick={() => alert(`Opening ${file.fileName || file.name}... (Sample Document)`)}
                            >
                              View PDF
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

          </div>
        </article>
      ) : (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '2px dashed var(--color-forest)',
            borderRadius: '16px',
            padding: '48px 24px',
            textAlign: 'center',
          }}
        >
          <span className="ui-icon ui-icon-search" aria-hidden="true" style={{ fontSize: '3rem', color: 'var(--color-forest)' }} />
          <h2 style={{ margin: '12px 0 6px', fontFamily: 'var(--font-heading)' }}>
            No Matching Transaction Found
          </h2>
          <p style={{ margin: '0 0 16px', color: '#57654F', maxWidth: '440px', marginLeft: 'auto', marginRight: 'auto' }}>
            We could not find a transaction matching &quot;{activeLookupId}&quot;. Please verify the order number or select one of the sample transactions above.
          </p>
          <button
            type="button"
            className="tx-search-submit-btn"
            onClick={() => handleSelectSample('ORD-2026-F92A')}
          >
            Load Sample Order &rarr;
          </button>
        </div>
      )}

      {/* Lightbox Modal for Zooming Attached Images */}
      {zoomImg && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100000,
            padding: '20px',
          }}
          onClick={() => setZoomImg(null)}
        >
          <img
            src={zoomImg}
            alt="Zoomed progress photo"
            style={{ maxWidth: '92vw', maxHeight: '90vh', borderRadius: '12px', boxShadow: '0 10px 40px rgba(0,0,0,0.5)' }}
          />
        </div>
      )}
    </div>
  );

  if (isModal) {
    return (
      <div className="tx-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
        <div className="tx-modal-dialog" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="tx-modal-close"
            onClick={onClose}
            aria-label="Close transaction tracker"
          >
            <span className="ui-icon ui-icon-close" aria-hidden="true" />
          </button>
          {content}
        </div>
      </div>
    );
  }

  return <section className="tx-tracker-page">{content}</section>;
}
