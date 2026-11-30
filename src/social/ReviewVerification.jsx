import { useMemo, useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useReviews } from '../context/ReviewsContext';
import { mediaUrl } from '../utils/formatting';
import '../components/DashboardShell.css';

/* ─── Constants ─────────────────────────────────────── */
const OFFERING_CATEGORIES = ['Food', 'Product', 'Services'];
const TICKET_TYPES = ['Billing Issue', 'Account Problem', 'Technical Bug', 'Feature Request', 'Other'];
const MAX_FILE_SIZE = 5 * 1024 * 1024;

/* ─── Helpers ────────────────────────────────────────── */
function readImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error(`${file.name} is not an image.`)); return; }
    if (file.size > MAX_FILE_SIZE) { reject(new Error(`${file.name} exceeds 5 MB.`)); return; }
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, data: reader.result });
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

const initialVerifForm = () => ({
  offering_types: [],
  social_media_link: '',
  business_intro: '',
  contact_phone: '',
  business_address: '',
  zipcode: '',
  tax_registration_number: '',
  verification_images: [],
});

const initialTicketForm = () => ({
  ticket_type: '',
  subject: '',
  description: '',
  contact_email: '',
});

/* ═══════════════════════════════════════════════════════
   Main Component
═══════════════════════════════════════════════════════ */
export default function ReviewVerification() {
  const { user, accounts = [], updateOwnerVerification, approveOwner, declineOwner } = useAuth();
  const { reviews, approveProof, rejectProof } = useReviews();

  /* ── Filter state ── */
  const [filterCategory, setFilterCategory] = useState('All');
  const [expandedId, setExpandedId] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [rejectionReason, setRejectionReason] = useState({});
  const [toast, setToast] = useState({ message: '', isError: false });

  /* ── Verify-now form (Owner submits) ── */
  const [showVerifModal, setShowVerifModal] = useState(false);
  const [verifForm, setVerifForm] = useState(initialVerifForm);
  const [verifProcessing, setVerifProcessing] = useState(false);
  const [verifErrors, setVerifErrors] = useState({});

  /* ── Submit-a-ticket form ── */
  const [ticketForm, setTicketForm] = useState(initialTicketForm);
  const [ticketSubmitted, setTicketSubmitted] = useState(false);
  const [ticketErrors, setTicketErrors] = useState({});

  /* ── Derived data ── */
  const isDev = user?.role === 'Dev';
  const isOwner = user?.role === 'Owner';

  const visibleAccounts = isDev
    ? accounts
    : accounts.filter((a) => a.email === user?.email);

  const applications = visibleAccounts
    .filter((a) => a.role === 'Owner' && a.verification?.status === 'Submitted')
    .map((a) => ({
      type: 'application',
      id: `app-${a.email}`,
      account: a,
      categories: a.verification.offering_types || [a.verification.category || 'Food'],
      images: a.verification.verification_images || [],
      createdAt: a.verification.submittedAt,
    }));

  const customerProofs = reviews
    .filter(
      (r) =>
        visibleAccounts.some((a) => a.email === r.shopEmail) &&
        r.status === 'PENDING_VERIFICATION'
    )
    .map((r) => ({
      type: 'review',
      id: r.id,
      review: r,
      categories: [r.category === 'Products' ? 'Product' : r.category || 'Food'],
      images: r.proofImage ? [{ name: 'Purchase proof', data: r.proofImage }] : [],
      createdAt: r.createdAt,
    }));

  const queue = [...applications, ...customerProofs].filter(
    (item) => filterCategory === 'All' || item.categories.includes(filterCategory)
  );

  const stats = useMemo(() => {
    const all = reviews.filter((r) => visibleAccounts.some((a) => a.email === r.shopEmail));
    return {
      pending: queue.length,
      approved: all.filter((r) => r.status === 'APPROVED').length,
      rejected: all.filter((r) => r.status === 'REJECTED').length,
    };
  }, [queue.length, reviews, visibleAccounts]);

  /* ── Toast helper ── */
  const showToast = (message, isError = false) => {
    setToast({ message, isError });
    window.setTimeout(() => setToast({ message: '', isError: false }), 3500);
  };

  /* ── Queue actions ── */
  const approveItem = (item) => {
    if (item.type === 'review') approveProof(item.review.id);
    else approveOwner(item.account.email);
    showToast('Verification approved.');
  };

  const rejectItem = (item) => {
    if (item.type === 'review') rejectProof(item.review.id);
    else declineOwner(item.account.email, rejectionReason[item.id] || 'Verification proof was rejected.');
    showToast('Verification rejected.', true);
  };

  /* ── Verify-now form handlers ── */
  const updateVerifForm = (updates) => setVerifForm((prev) => ({ ...prev, ...updates }));

  const toggleOfferingType = (value) => {
    setVerifForm((prev) => ({
      ...prev,
      offering_types: prev.offering_types.includes(value)
        ? prev.offering_types.filter((v) => v !== value)
        : [...prev.offering_types, value],
    }));
    setVerifErrors((e) => ({ ...e, offering_types: '' }));
  };

  const addVerifImages = async (files) => {
    const selected = Array.from(files || []);
    if (!selected.length) return;
    setVerifProcessing(true);
    try {
      const loaded = await Promise.all(selected.map(readImageFile));
      updateVerifForm({ verification_images: [...verifForm.verification_images, ...loaded] });
      setVerifErrors((e) => ({ ...e, verification_images: '' }));
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setVerifProcessing(false);
    }
  };

  const removeVerifImage = (index) => {
    updateVerifForm({
      verification_images: verifForm.verification_images.filter((_, i) => i !== index),
    });
  };

  const validateVerifForm = () => {
    const errors = {};
    if (verifForm.offering_types.length === 0) errors.offering_types = 'Choose at least one offering category.';
    if (!verifForm.social_media_link.trim()) errors.social_media_link = 'Social media / store URL is required.';
    if (!verifForm.business_intro.trim()) errors.business_intro = 'Business intro is required.';
    if (!verifForm.contact_phone.trim()) errors.contact_phone = 'Contact phone is required.';
    if (!verifForm.business_address.trim()) errors.business_address = 'Business address is required.';
    if (!verifForm.zipcode.trim()) errors.zipcode = 'Zip code is required.';
    if (verifForm.verification_images.length < 2)
      errors.verification_images = 'Upload at least 2 proof photos.';
    setVerifErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const submitVerification = (e) => {
    e.preventDefault();
    if (!validateVerifForm()) {
      showToast('Please fix the highlighted errors.', true);
      return;
    }
    updateOwnerVerification({
      ...verifForm,
      verification_photos: verifForm.verification_images.map((img) => img.data),
      social_link: verifForm.social_media_link.trim(),
      business_story: verifForm.business_intro.trim(),
      offering_categories: verifForm.offering_types,
      zipcode: verifForm.zipcode.trim(),
      submittedAt: new Date().toISOString(),
      status: 'Submitted',
    });
    setShowVerifModal(false);
    setVerifForm(initialVerifForm());
    setVerifErrors({});
    showToast('Shop verification submitted successfully.');
  };

  /* ── Ticket form handlers ── */
  const updateTicketForm = (updates) => setTicketForm((prev) => ({ ...prev, ...updates }));

  const validateTicketForm = () => {
    const errors = {};
    if (!ticketForm.ticket_type) errors.ticket_type = 'Select a ticket type.';
    if (!ticketForm.subject.trim()) errors.subject = 'Subject is required.';
    if (ticketForm.description.trim().length < 20) errors.description = 'Description must be at least 20 characters.';
    if (!ticketForm.contact_email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ticketForm.contact_email))
      errors.contact_email = 'Enter a valid email address.';
    setTicketErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const submitTicket = (e) => {
    e.preventDefault();
    if (!validateTicketForm()) {
      showToast('Please complete all ticket fields.', true);
      return;
    }
    setTicketSubmitted(true);
    showToast('Support ticket submitted. We\'ll respond within 24–48 hours.');
  };

  const resetTicket = () => {
    setTicketForm(initialTicketForm());
    setTicketErrors({});
    setTicketSubmitted(false);
  };

  /* ─── Render ─────────────────────────────────────────── */
  return (
    <section className="dp-page">
      {/* ── Page header ── */}
      <header className="dp-page-header">
        <div>
          <p className="dp-eyebrow">Owner workspace</p>
          <h1>Account Verification</h1>
          <p>Review shop applications, verify customer purchase proofs, and submit support tickets.</p>
        </div>
        {isOwner && (
          <button
            type="button"
            id="open-verify-modal-btn"
            className="dp-btn dp-btn-primary"
            onClick={() => setShowVerifModal(true)}
          >
            + Verify Now
          </button>
        )}
      </header>

      {/* ── Stats bar ── */}
      <div className="dp-verification-stat-bar">
        <div className="dp-stat-item">
          <span className="dp-stat-label">Pending</span>
          <span className="dp-stat-value">{stats.pending}</span>
        </div>
        <div className="dp-stat-item">
          <span className="dp-stat-label">Approved</span>
          <span className="dp-stat-value" style={{ color: 'var(--ds-green-light)' }}>{stats.approved}</span>
        </div>
        <div className="dp-stat-item">
          <span className="dp-stat-label">Rejected</span>
          <span className="dp-stat-value" style={{ color: '#9b2b2b' }}>{stats.rejected}</span>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', fontWeight: 700, color: 'var(--ds-ink-muted)' }}>
            Category
            <select
              id="verification-category-filter"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              style={{ padding: '7px 11px', borderRadius: 'var(--ds-radius-sm)', border: '1.5px solid var(--ds-cream-border)', background: 'var(--ds-cream)', color: 'var(--ds-ink)', fontSize: '0.82rem' }}
            >
              <option>All</option>
              {OFFERING_CATEGORIES.map((v) => <option key={v}>{v}</option>)}
            </select>
          </label>
        </div>
      </div>

      {/* ── Two-column layout: Queue left | Ticket form right ── */}
      <div className="verif-two-col">
        {/* ── LEFT: Verification Queue ── */}
        <div className="verif-queue-col">
          <h2 className="dp-panel-title" style={{ marginBottom: 14 }}>Verification Queue</h2>
          <div style={{ display: 'grid', gap: 16 }}>
            {queue.length
              ? queue.map((item) => (
                <VerificationCard
                  key={item.id}
                  item={item}
                  expanded={expandedId === item.id}
                  onExpand={() => setExpandedId(expandedId === item.id ? null : item.id)}
                  onImage={setLightboxImage}
                  rejectionReason={rejectionReason[item.id] || ''}
                  onReason={(v) => setRejectionReason((cur) => ({ ...cur, [item.id]: v }))}
                  onApprove={() => approveItem(item)}
                  onReject={() => rejectItem(item)}
                />
              ))
              : (
                <div className="dp-panel" style={{ textAlign: 'center', padding: '40px 20px' }}>
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="var(--ds-green)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ margin: '0 auto 12px', display: 'block' }}>
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                  <p className="dp-muted">No proofs awaiting verification.</p>
                </div>
              )}
          </div>
        </div>

        {/* ── RIGHT: Submit a Ticket form ── */}
        <div className="verif-ticket-col">
          <div className="dp-panel" style={{ position: 'sticky', top: 80 }}>
            <div style={{ marginBottom: 18 }}>
              <p className="dp-eyebrow">Support</p>
              <h2 className="dp-panel-title" style={{ margin: '4px 0 0' }}>SUBMIT A TICKET</h2>
              <p className="dp-muted" style={{ marginTop: 4 }}>
                Report a billing issue, account problem, or technical bug. Our team responds within 24–48 hours.
              </p>
            </div>

            {ticketSubmitted ? (
              <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--ds-green)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ margin: '0 auto 12px', display: 'block' }}>
                  <circle cx="12" cy="12" r="10" />
                  <path d="M8 12l3 3 5-5" />
                </svg>
                <h3 style={{ color: 'var(--ds-green)', fontFamily: 'var(--ds-font-serif)', margin: '0 0 8px' }}>Ticket Submitted!</h3>
                <p className="dp-muted">We've received your request and will be in touch shortly.</p>
                <button
                  type="button"
                  id="submit-another-ticket-btn"
                  className="dp-btn dp-btn-primary"
                  style={{ marginTop: 20 }}
                  onClick={resetTicket}
                >
                  Submit Another Ticket
                </button>
              </div>
            ) : (
              <form id="support-ticket-form" onSubmit={submitTicket} noValidate style={{ display: 'grid', gap: 14 }}>
                {/* Ticket Type */}
                <div className="dp-field">
                  <span>Ticket Type <span style={{ color: '#c0392b' }}>*</span></span>
                  <select
                    id="ticket-type-select"
                    value={ticketForm.ticket_type}
                    onChange={(e) => { updateTicketForm({ ticket_type: e.target.value }); setTicketErrors((er) => ({ ...er, ticket_type: '' })); }}
                    style={{ width: '100%' }}
                  >
                    <option value="">— Select a type —</option>
                    {TICKET_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  {ticketErrors.ticket_type && <span className="verif-field-error">{ticketErrors.ticket_type}</span>}
                </div>

                {/* Subject */}
                <div className="dp-field">
                  <span>Subject <span style={{ color: '#c0392b' }}>*</span></span>
                  <input
                    id="ticket-subject-input"
                    type="text"
                    value={ticketForm.subject}
                    onChange={(e) => { updateTicketForm({ subject: e.target.value }); setTicketErrors((er) => ({ ...er, subject: '' })); }}
                    placeholder="Brief summary of your issue"
                    maxLength={120}
                  />
                  {ticketErrors.subject && <span className="verif-field-error">{ticketErrors.subject}</span>}
                </div>

                {/* Description */}
                <div className="dp-field">
                  <span>Description <span style={{ color: '#c0392b' }}>*</span></span>
                  <textarea
                    id="ticket-description-textarea"
                    value={ticketForm.description}
                    onChange={(e) => { updateTicketForm({ description: e.target.value }); setTicketErrors((er) => ({ ...er, description: '' })); }}
                    placeholder="Describe the issue in detail (min. 20 characters)"
                    rows={5}
                    style={{ resize: 'vertical' }}
                  />
                  <small style={{ color: 'var(--ds-ink-faint)', fontSize: '0.74rem', marginTop: 2 }}>
                    {ticketForm.description.length} / 20 min characters
                  </small>
                  {ticketErrors.description && <span className="verif-field-error">{ticketErrors.description}</span>}
                </div>

                {/* Contact Email */}
                <div className="dp-field">
                  <span>Contact Email <span style={{ color: '#c0392b' }}>*</span></span>
                  <input
                    id="ticket-email-input"
                    type="email"
                    value={ticketForm.contact_email}
                    onChange={(e) => { updateTicketForm({ contact_email: e.target.value }); setTicketErrors((er) => ({ ...er, contact_email: '' })); }}
                    placeholder={user?.email || 'your@email.com'}
                  />
                  {ticketErrors.contact_email && <span className="verif-field-error">{ticketErrors.contact_email}</span>}
                </div>

                <button
                  type="submit"
                  id="submit-ticket-btn"
                  className="dp-btn dp-btn-primary"
                  style={{ width: '100%', marginTop: 4 }}
                >
                  Submit Ticket →
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* ── Verify-now modal ── */}
      {showVerifModal && (
        <ShopVerificationModal
          form={verifForm}
          errors={verifErrors}
          processing={verifProcessing}
          onChange={updateVerifForm}
          onToggleOffering={toggleOfferingType}
          onFiles={addVerifImages}
          onRemoveFile={removeVerifImage}
          onSubmit={submitVerification}
          onClose={() => { setShowVerifModal(false); setVerifErrors({}); }}
        />
      )}

      {/* ── Lightbox ── */}
      {lightboxImage && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(28,34,24,.88)', display: 'grid', placeItems: 'center', padding: 20 }}
          role="presentation"
          onClick={() => setLightboxImage(null)}
        >
          <div style={{ position: 'relative', maxWidth: 'min(800px, 94vw)' }} onClick={(e) => e.stopPropagation()}>
            <img
              src={mediaUrl(lightboxImage.data)}
              alt={lightboxImage.name}
              style={{ maxWidth: '100%', maxHeight: '85vh', objectFit: 'contain', borderRadius: 12, boxShadow: '0 24px 80px rgba(0,0,0,.7)' }}
            />
            <button
              type="button"
              className="dp-btn dp-btn-secondary"
              style={{ marginTop: 12, width: '100%' }}
              onClick={() => setLightboxImage(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* ── Toast ── */}
      {toast.message && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed', bottom: 24, right: 24, zIndex: 500,
            padding: '12px 20px', borderRadius: 'var(--ds-radius-md)',
            fontWeight: 700, fontSize: '0.88rem', boxShadow: 'var(--ds-shadow-lg)',
            background: toast.isError ? '#9b2b2b' : 'var(--ds-green)',
            color: 'var(--ds-cream)',
          }}
        >
          {toast.message}
        </div>
      )}
    </section>
  );
}

/* ── VerificationCard sub-component ── */
function VerificationCard({ item, expanded, onExpand, onImage, rejectionReason, onReason, onApprove, onReject }) {
  const title = item.type === 'application'
    ? item.account.shop?.name || item.account.name
    : 'Customer purchase proof';
  const subtitle = item.type === 'application'
    ? `Owner: ${item.account.email}`
    : `Shop: ${item.review?.shopEmail || '—'}`;

  return (
    <article className="dp-panel" style={{ marginBottom: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, marginBottom: 12 }}>
        <div>
          <h2 style={{ margin: '0 0 2px', fontFamily: 'var(--ds-font-serif)', color: 'var(--ds-green)', fontSize: '1.05rem' }}>
            {title}
          </h2>
          <p style={{ margin: '0 0 6px', fontSize: '0.78rem', color: 'var(--ds-ink-faint)' }}>{subtitle}</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {item.categories.map((cat) => (
              <span key={cat} style={{ fontSize: '0.7rem', fontWeight: 700, padding: '3px 9px', background: 'rgba(46,56,37,.08)', borderRadius: 999, color: 'var(--ds-green)' }}>
                {cat}
              </span>
            ))}
          </div>
        </div>
        <small style={{ color: 'var(--ds-ink-faint)', fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
          {item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Recently submitted'}
        </small>
      </div>

      {/* Images */}
      {item.images.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {item.images.map((img, idx) => (
            <button
              key={`${img.name}-${idx}`}
              type="button"
              onClick={() => onImage(img)}
              style={{ padding: 0, border: '1.5px solid var(--ds-cream-border)', borderRadius: 'var(--ds-radius-sm)', overflow: 'hidden', cursor: 'zoom-in', width: 72, height: 72, flexShrink: 0 }}
              aria-label={`View ${img.name}`}
            >
              <img src={mediaUrl(img.data)} alt={img.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </button>
          ))}
        </div>
      )}

      {/* Expand details for applications */}
      {item.type === 'application' && (
        <button
          type="button"
          className="dp-btn dp-btn-secondary"
          style={{ width: '100%', marginBottom: 10, fontSize: '0.78rem' }}
          onClick={onExpand}
        >
          {expanded ? 'Hide submitted information ▲' : 'Show submitted information ▼'}
        </button>
      )}

      {expanded && (
        <div style={{ display: 'grid', gap: 8, padding: '14px', background: 'var(--ds-cream)', borderRadius: 'var(--ds-radius-sm)', marginBottom: 12, fontSize: '0.86rem', color: 'var(--ds-ink-muted)' }}>
          <p style={{ margin: 0 }}><strong style={{ color: 'var(--ds-ink)' }}>Social / Website:</strong> {item.account.verification?.social_media_link || item.account.verification?.social_link || 'Not submitted'}</p>
          <p style={{ margin: 0 }}><strong style={{ color: 'var(--ds-ink)' }}>Business story:</strong> {item.account.verification?.business_intro || item.account.verification?.business_story || 'Not submitted'}</p>
          <p style={{ margin: 0 }}><strong style={{ color: 'var(--ds-ink)' }}>Contact:</strong> {item.account.verification?.contact_phone || 'Not submitted'}</p>
          <p style={{ margin: 0 }}><strong style={{ color: 'var(--ds-ink)' }}>Address:</strong> {item.account.verification?.business_address || 'Not submitted'}{item.account.verification?.zipcode ? `, ${item.account.verification.zipcode}` : ''}</p>
          <p style={{ margin: 0 }}><strong style={{ color: 'var(--ds-ink)' }}>Offering types:</strong> {(item.account.verification?.offering_types || item.account.verification?.offering_categories || []).join(', ') || 'Not submitted'}</p>
        </div>
      )}

      {/* Rejection reason */}
      <div className="dp-field" style={{ marginBottom: 10 }}>
        <textarea
          value={rejectionReason}
          onChange={(e) => onReason(e.target.value)}
          placeholder="Optional: enter a rejection reason before clicking Reject"
          rows={2}
          style={{ width: '100%', boxSizing: 'border-box', padding: '10px', borderRadius: 'var(--ds-radius-sm)', border: '1.5px solid var(--ds-cream-border)', background: 'var(--ds-cream)', color: 'var(--ds-ink)', fontSize: '0.84rem', resize: 'vertical' }}
        />
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <button type="button" className="dp-btn dp-btn-primary" style={{ flex: 1 }} onClick={onApprove}><span className="ui-icon ui-icon-check" aria-hidden="true" /> Approve</button>
        <button type="button" className="dp-btn dp-delete-btn" style={{ flex: 1, border: '1.5px solid rgba(180,40,40,.2)' }} onClick={onReject}><span className="ui-icon ui-icon-close" aria-hidden="true" /> Reject</button>
      </div>
    </article>
  );
}

/* ── ShopVerificationModal sub-component ── */
function ShopVerificationModal({ form, errors, processing, onChange, onToggleOffering, onFiles, onRemoveFile, onSubmit, onClose }) {
  const dropzoneRef = useRef(null);

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 300, display: 'grid', placeItems: 'center', padding: '20px', background: 'rgba(28,34,24,.55)', overflowY: 'auto' }}
      role="presentation"
    >
      <form
        id="shop-verification-form"
        className="dp-panel"
        onSubmit={onSubmit}
        noValidate
        style={{ width: 'min(700px, 100%)', maxHeight: '92vh', overflowY: 'auto', display: 'grid', gap: 18, scrollbarGutter: 'stable' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <p className="dp-eyebrow">Shop onboarding</p>
            <h2 style={{ margin: '4px 0 0', fontFamily: "'Josefin Sans', sans-serif", color: 'var(--ds-green)', letterSpacing: '0.01em' }}>Submit a Shop Verification</h2>
          </div>
          <button type="button" className="dp-btn dp-btn-secondary" style={{ padding: '7px 13px', fontSize: '0.78rem', flexShrink: 0 }} onClick={onClose}>Close <span className="ui-icon ui-icon-close" aria-hidden="true" /></button>
        </div>

        {/* Offering type checkboxes (act as radio groups — multi-select allowed) */}
        <fieldset style={{ border: `1.5px solid ${errors.offering_types ? '#c0392b' : 'var(--ds-cream-border)'}`, borderRadius: 'var(--ds-radius-sm)', padding: '14px 16px', margin: 0 }}>
          <legend style={{ fontSize: '0.78rem', fontWeight: 800, color: errors.offering_types ? '#c0392b' : 'var(--ds-ink-muted)', letterSpacing: '0.06em', textTransform: 'uppercase', padding: '0 6px' }}>
            Offering Categories <span style={{ color: '#c0392b' }}>*</span>
          </legend>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 8 }}>
            {['Food', 'Product', 'Services'].map((v) => (
              <label key={v} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.86rem', cursor: 'pointer', color: 'var(--ds-ink)', userSelect: 'none' }}>
                <input
                  type="checkbox"
                  id={`offering-type-${v.toLowerCase()}`}
                  checked={form.offering_types.includes(v)}
                  onChange={() => onToggleOffering(v)}
                  style={{ width: 16, height: 16, accentColor: 'var(--ds-green)', cursor: 'pointer' }}
                />
                {v}
              </label>
            ))}
          </div>
          {errors.offering_types && <p style={{ margin: '8px 0 0', fontSize: '0.78rem', color: '#c0392b' }}>{errors.offering_types}</p>}
        </fieldset>

        {/* Social Media / Store URL */}
        <div className="dp-field">
          <span>Social Media / Store URL <span style={{ color: '#c0392b' }}>*</span></span>
          <input
            id="verif-social-link"
            type="url"
            value={form.social_media_link}
            onChange={(e) => onChange({ social_media_link: e.target.value })}
            placeholder="https://facebook.com/yourshop"
            style={{ borderColor: errors.social_media_link ? '#c0392b' : undefined }}
          />
          {errors.social_media_link && <span className="verif-field-error">{errors.social_media_link}</span>}
        </div>

        {/* Business Intro */}
        <div className="dp-field">
          <span>Business Intro &amp; Story <span style={{ color: '#c0392b' }}>*</span></span>
          <textarea
            id="verif-business-intro"
            value={form.business_intro}
            onChange={(e) => onChange({ business_intro: e.target.value })}
            placeholder="Briefly describe your business, what you offer, and your story"
            rows={3}
            style={{ resize: 'vertical', borderColor: errors.business_intro ? '#c0392b' : undefined }}
          />
          {errors.business_intro && <span className="verif-field-error">{errors.business_intro}</span>}
        </div>

        {/* Phone + Address + Zipcode + Tax */}
        <div className="dp-form-grid">
          <div className="dp-field">
            <span>Contact Phone <span style={{ color: '#c0392b' }}>*</span></span>
            <input
              id="verif-contact-phone"
              type="tel"
              value={form.contact_phone}
              onChange={(e) => onChange({ contact_phone: e.target.value })}
              placeholder="0917 123 4567"
              style={{ borderColor: errors.contact_phone ? '#c0392b' : undefined }}
            />
            {errors.contact_phone && <span className="verif-field-error">{errors.contact_phone}</span>}
          </div>
          <div className="dp-field">
            <span>Business Address <span style={{ color: '#c0392b' }}>*</span></span>
            <input
              id="verif-business-address"
              value={form.business_address}
              onChange={(e) => onChange({ business_address: e.target.value })}
              placeholder="Street, Barangay, City"
              style={{ borderColor: errors.business_address ? '#c0392b' : undefined }}
            />
            {errors.business_address && <span className="verif-field-error">{errors.business_address}</span>}
          </div>
          <div className="dp-field">
            <span>Zip Code <span style={{ color: '#c0392b' }}>*</span></span>
            <input
              id="verif-zipcode"
              type="text"
              value={form.zipcode}
              onChange={(e) => onChange({ zipcode: e.target.value })}
              placeholder="e.g. 10001"
              style={{ borderColor: errors.zipcode ? '#c0392b' : undefined }}
            />
            {errors.zipcode && <span className="verif-field-error">{errors.zipcode}</span>}
          </div>
          <div className="dp-field">
            <span>Tax / Permit Reg. No. <small style={{ color: 'var(--ds-ink-faint)' }}>(optional)</small></span>
            <input
              id="verif-tax-number"
              value={form.tax_registration_number}
              onChange={(e) => onChange({ tax_registration_number: e.target.value })}
              placeholder="e.g. TIN 123-456-789"
            />
          </div>
        </div>

        {/* Image upload */}
        <div>
          <label
            ref={dropzoneRef}
            style={{ display: 'flex', flexDirection: 'column', gap: 6, cursor: 'pointer', padding: '20px 16px', background: 'var(--ds-cream-dark)', border: `2px dashed ${errors.verification_images ? '#c0392b' : 'var(--ds-cream-border)'}`, borderRadius: 'var(--ds-radius-sm)', textAlign: 'center', transition: 'border-color 0.2s' }}
            onDragOver={(e) => { e.preventDefault(); if (dropzoneRef.current) dropzoneRef.current.style.borderColor = 'var(--ds-green)'; }}
            onDragLeave={() => { if (dropzoneRef.current) dropzoneRef.current.style.borderColor = errors.verification_images ? '#c0392b' : 'var(--ds-cream-border)'; }}
            onDrop={(e) => { e.preventDefault(); if (dropzoneRef.current) dropzoneRef.current.style.borderColor = errors.verification_images ? '#c0392b' : 'var(--ds-cream-border)'; onFiles(e.dataTransfer.files); }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--ds-green)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ margin: '0 auto 4px', display: 'block' }}>
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
              <circle cx="12" cy="13" r="4"/>
            </svg>
            <span style={{ fontWeight: 700, color: 'var(--ds-green)', fontSize: '0.88rem' }}>
              Click to Upload or Drag &amp; Drop Images
            </span>
            <small style={{ color: 'var(--ds-ink-faint)' }}>
              Proof photos — max 5 MB each. <strong>At least 2 photos required.</strong>
            </small>
            <input
              id="verif-image-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => onFiles(e.target.files)}
            />
          </label>

          {processing && (
            <p style={{ margin: '8px 0 0', color: 'var(--ds-ink-faint)', fontSize: '0.82rem' }}>Processing photos…</p>
          )}
          {errors.verification_images && (
            <span className="verif-field-error" style={{ display: 'block', marginTop: 6 }}>{errors.verification_images}</span>
          )}

          {form.verification_images.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {form.verification_images.map((img, i) => (
                <div key={`${img.name}-${i}`} style={{ position: 'relative', width: 72, height: 72 }}>
                  <img
                    src={mediaUrl(img.data)}
                    alt={img.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'var(--ds-radius-sm)', border: '1.5px solid var(--ds-cream-border)' }}
                  />
                  <button
                    type="button"
                    aria-label={`Remove ${img.name}`}
                    onClick={() => onRemoveFile(i)}
                    style={{ position: 'absolute', top: -6, right: -6, width: 20, height: 20, background: '#c0392b', color: '#fff', border: 'none', borderRadius: '50%', fontSize: '0.7rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Submit row */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 8, borderTop: '1.5px solid var(--ds-cream-border)' }}>
          <button type="button" className="dp-btn dp-btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" id="verif-submit-btn" className="dp-btn dp-btn-primary" disabled={processing}>
            {processing ? 'Processing…' : 'Verify Now →'}
          </button>
        </div>
      </form>
    </div>
  );
}
