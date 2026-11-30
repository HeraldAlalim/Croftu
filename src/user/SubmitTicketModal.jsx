import { useState } from 'react';
import { getStoredTickets, saveTicket } from '../utils/supportTickets';
import './SubmitTicketModal.css';

const ISSUE_CATEGORIES = [
  'Account Access & Profile',
  'Shop Verification & Badging',
  'Order & Fulfillment Problem',
  'POS Customer Terminal Sync',
  'Community Listing & Content',
  'Payment & Financial Dispute',
  'Technical Bug / Glitch',
  'Other Inquiries',
];

export default function SubmitTicketModal({ isOpen, onClose, user }) {
  const [activeTab, setActiveTab] = useState('new'); // 'new' | 'history'
  const [category, setCategory] = useState(ISSUE_CATEGORIES[0]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState('Normal');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState(null);
  const [tickets, setTickets] = useState(() => getStoredTickets());

  if (!isOpen) return null;

  const userTickets = tickets.filter(
    (t) =>
      t.submitterEmail?.toLowerCase() === user?.email?.toLowerCase() ||
      t.submitterUsername?.toLowerCase() === (user?.username || user?.name)?.toLowerCase()
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;

    setIsSubmitting(true);
    const newTck = saveTicket({
      submitterName: user?.name || 'Anonymous User',
      submitterUsername: user?.username || user?.name || 'anonymous',
      submitterEmail: user?.email || '',
      submitterRole: user?.role || 'User',
      shopName: user?.shop?.name || null,
      zipCode: user?.zipCode || '1001',
      category,
      subject: subject.trim(),
      message: message.trim(),
      priority,
    });

    setSubmittedTicket(newTck);
    setTickets(getStoredTickets());
    setIsSubmitting(false);
    setSubject('');
    setMessage('');
  };

  return (
    <div className="ticket-modal-backdrop" role="dialog" aria-modal="true">
      <div className="ticket-modal-card">
        {/* Header */}
        <div className="ticket-modal-header">
          <div>
            <span className="ticket-badge-pill">Direct Moderator Support</span>
            <h2>Submit a Support Ticket</h2>
            <p>Need assistance with your account, store verification, or order dispute? Message the BOD &amp; moderators.</p>
          </div>
          <button type="button" className="ticket-close-btn" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        {/* Tab switcher */}
        <div className="ticket-modal-tabs">
          <button
            type="button"
            className={`ticket-tab ${activeTab === 'new' ? 'active' : ''}`}
            onClick={() => setActiveTab('new')}
          >
            ✉️ New Support Ticket
          </button>
          <button
            type="button"
            className={`ticket-tab ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('history');
              setTickets(getStoredTickets());
            }}
          >
            📋 My Ticket History ({userTickets.length})
          </button>
        </div>

        {/* Body */}
        <div className="ticket-modal-body">
          {activeTab === 'new' ? (
            submittedTicket ? (
              <div className="ticket-success-view">
                <div className="ticket-success-icon">✓</div>
                <h3>Ticket Submitted Successfully!</h3>
                <p>
                  Your ticket ID is <strong>{submittedTicket.id}</strong>. Our moderator team has received your inquiry and will review it shortly.
                </p>
                <div className="ticket-success-actions">
                  <button type="button" className="ticket-btn-secondary" onClick={() => setSubmittedTicket(null)}>
                    Submit Another Ticket
                  </button>
                  <button type="button" className="ticket-btn-primary" onClick={() => setActiveTab('history')}>
                    View in Ticket History &rarr;
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="ticket-form">
                <div className="ticket-form-grid">
                  <label className="ticket-field">
                    <span>Issue Category *</span>
                    <select value={category} onChange={(e) => setCategory(e.target.value)}>
                      {ISSUE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="ticket-field">
                    <span>Priority Level *</span>
                    <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                      <option value="Normal">Normal</option>
                      <option value="High">High (Impacting Store/Sales)</option>
                      <option value="Urgent">Urgent (Account Compromised)</option>
                    </select>
                  </label>

                  <label className="ticket-field ticket-field-wide">
                    <span>Subject / Summary of Problem *</span>
                    <input
                      type="text"
                      required
                      placeholder="Brief summary of the issue..."
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                    />
                  </label>

                  <label className="ticket-field ticket-field-wide">
                    <span>Detailed Problem Description *</span>
                    <textarea
                      required
                      rows={5}
                      placeholder="Explain what happened, including any relevant order IDs, shop name, error messages, or steps to reproduce..."
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                    />
                  </label>
                </div>

                <div className="ticket-form-footer">
                  <button type="button" className="ticket-btn-secondary" onClick={onClose}>
                    Cancel
                  </button>
                  <button type="submit" className="ticket-btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? 'Sending Ticket...' : 'Send Ticket to Moderators'}
                  </button>
                </div>
              </form>
            )
          ) : (
            <div className="ticket-history-view">
              {userTickets.length === 0 ? (
                <div className="ticket-empty-state">
                  <p>You have no active support tickets.</p>
                  <button type="button" className="ticket-btn-primary" onClick={() => setActiveTab('new')}>
                    Open a New Ticket
                  </button>
                </div>
              ) : (
                <div className="ticket-list">
                  {userTickets.map((t) => (
                    <div key={t.id} className="ticket-history-card">
                      <div className="ticket-card-header">
                        <div>
                          <strong className="ticket-id">{t.id}</strong>
                          <span className={`ticket-status-pill status-${t.status.toLowerCase().replace(/\s+/g, '-')}`}>
                            {t.status}
                          </span>
                        </div>
                        <small className="ticket-date">{new Date(t.createdAt).toLocaleDateString()}</small>
                      </div>

                      <h4 className="ticket-subject">{t.subject}</h4>
                      <p className="ticket-category-tag">{t.category}</p>
                      <p className="ticket-desc">{t.message}</p>

                      {/* Moderator Responses Thread */}
                      {t.replies && t.replies.length > 0 && (
                        <div className="ticket-replies-box">
                          <strong className="ticket-replies-title">💬 Moderator Responses ({t.replies.length}):</strong>
                          {t.replies.map((rep) => (
                            <div key={rep.id} className="ticket-reply-bubble">
                              <div className="reply-header">
                                <span>{rep.senderName} ({rep.senderRole})</span>
                                <small>{new Date(rep.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
                              </div>
                              <p className="reply-body">{rep.message}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
