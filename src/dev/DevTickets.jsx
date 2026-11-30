import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { getStoredTickets, updateTicketStatus, addTicketReply } from '../utils/supportTickets';
import './DevTickets.css';

export default function DevTickets() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [filterRole, setFilterRole] = useState('ALL'); // 'ALL' | 'OWNER' | 'USER'
  const [filterStatus, setFilterStatus] = useState('ALL'); // 'ALL' | 'Open' | 'In Progress' | 'Resolved'
  const [searchTerm, setSearchTerm] = useState('');
  const [replyText, setReplyText] = useState('');
  const [replyStatus, setReplyStatus] = useState('');
  const [notification, setNotification] = useState('');

  const reloadTickets = () => {
    const list = getStoredTickets();
    setTickets(list);
    if (!selectedTicketId && list.length > 0) {
      setSelectedTicketId(list[0].id);
    }
  };

  useEffect(() => {
    reloadTickets();
    const handleUpdate = () => reloadTickets();
    window.addEventListener('support-ticket-updated', handleUpdate);
    return () => window.removeEventListener('support-ticket-updated', handleUpdate);
  }, []);

  // Compute counters
  const shopOwnerTickets = useMemo(() => tickets.filter((t) => t.submitterRole === 'Owner'), [tickets]);
  const userTickets = useMemo(() => tickets.filter((t) => t.submitterRole === 'User'), [tickets]);
  const openShopTickets = useMemo(() => shopOwnerTickets.filter((t) => t.status !== 'Resolved'), [shopOwnerTickets]);
  const openTotalTickets = useMemo(() => tickets.filter((t) => t.status !== 'Resolved'), [tickets]);

  // Filtered tickets
  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      // Role filter
      if (filterRole === 'OWNER' && t.submitterRole !== 'Owner') return false;
      if (filterRole === 'USER' && t.submitterRole !== 'User') return false;

      // Status filter
      if (filterStatus !== 'ALL' && t.status !== filterStatus) return false;

      // Search term
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchId = t.id?.toLowerCase().includes(query);
        const matchSubject = t.subject?.toLowerCase().includes(query);
        const matchName = t.submitterName?.toLowerCase().includes(query);
        const matchShop = t.shopName?.toLowerCase().includes(query);
        const matchZip = t.zipCode?.toLowerCase().includes(query);
        if (!matchId && !matchSubject && !matchName && !matchShop && !matchZip) return false;
      }

      return true;
    });
  }, [tickets, filterRole, filterStatus, searchTerm]);

  const selectedTicket = useMemo(() => {
    return tickets.find((t) => t.id === selectedTicketId) || filteredTickets[0] || null;
  }, [tickets, selectedTicketId, filteredTickets]);

  const handleStatusChange = (newStatus) => {
    if (!selectedTicket) return;
    updateTicketStatus(selectedTicket.id, newStatus);
    showNotice(`Ticket ${selectedTicket.id} marked as ${newStatus}`);
  };

  const handleSendReply = (e) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;

    const modName = user?.name || user?.username || 'BOD Moderator';
    addTicketReply(selectedTicket.id, {
      senderName: modName,
      senderRole: 'Dev',
      message: replyText.trim(),
    });

    if (replyStatus && replyStatus !== selectedTicket.status) {
      updateTicketStatus(selectedTicket.id, replyStatus);
    }

    setReplyText('');
    setReplyStatus('');
    showNotice(`Response sent to ${selectedTicket.submitterName}`);
  };

  const showNotice = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(''), 3500);
  };

  const applyQuickTemplate = (templateText, targetStatus = '') => {
    setReplyText(templateText);
    if (targetStatus) setReplyStatus(targetStatus);
  };

  return (
    <div className="dev-tickets-page">
      {/* ── Top Header ── */}
      <header className="dev-tickets-header">
        <div>
          <span className="dev-tickets-eyebrow">BOD Support &amp; Moderation Center</span>
          <h1 className="dev-tickets-title">Account Tickets &amp; Communication</h1>
          <p className="dev-tickets-subtext">
            Monitor and answer tickets submitted by shop owners and users. Review shop onboarding requests, business verification, and technical support.
          </p>
        </div>

        {notification && (
          <div className="dev-tickets-toast" role="status">
            ✓ {notification}
          </div>
        )}
      </header>

      {/* ── Metrics Summary Cards ── */}
      <div className="dev-tickets-metrics">
        <div className="metric-box highlight">
          <span className="metric-label">Shop Owner Tickets</span>
          <div className="metric-num-row">
            <span className="metric-num">{shopOwnerTickets.length}</span>
            <span className="metric-pill active">{openShopTickets.length} Action Needed</span>
          </div>
          <span className="metric-hint">Inquiries and credential tickets from registered merchants</span>
        </div>

        <div className="metric-box">
          <span className="metric-label">Regular User Tickets</span>
          <div className="metric-num-row">
            <span className="metric-num">{userTickets.length}</span>
            <span className="metric-pill neutral">{userTickets.filter((t) => t.status !== 'Resolved').length} Active</span>
          </div>
          <span className="metric-hint">Customer questions and account support</span>
        </div>

        <div className="metric-box">
          <span className="metric-label">All Active Tickets</span>
          <div className="metric-num-row">
            <span className="metric-num">{openTotalTickets.length}</span>
            <span className="metric-pill">{tickets.length} Total</span>
          </div>
          <span className="metric-hint">Across entire platform</span>
        </div>
      </div>

      {/* ── Filter Bar ── */}
      <div className="dev-tickets-controls">
        <div className="dev-tickets-search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input
            type="text"
            placeholder="Search by ticket ID, merchant, ZIP code, or subject..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button type="button" className="clear-search-btn" onClick={() => setSearchTerm('')}>×</button>
          )}
        </div>

        <div className="dev-filter-group">
          <div className="filter-segment">
            <button
              type="button"
              className={`segment-btn ${filterRole === 'ALL' ? 'active' : ''}`}
              onClick={() => setFilterRole('ALL')}
            >
              All ({tickets.length})
            </button>
            <button
              type="button"
              className={`segment-btn ${filterRole === 'OWNER' ? 'active' : ''}`}
              onClick={() => setFilterRole('OWNER')}
            >
              🏪 Shop Owners ({shopOwnerTickets.length})
            </button>
            <button
              type="button"
              className={`segment-btn ${filterRole === 'USER' ? 'active' : ''}`}
              onClick={() => setFilterRole('USER')}
            >
              👤 Users ({userTickets.length})
            </button>
          </div>

          <div className="filter-segment">
            <button
              type="button"
              className={`segment-btn ${filterStatus === 'ALL' ? 'active' : ''}`}
              onClick={() => setFilterStatus('ALL')}
            >
              All Status
            </button>
            <button
              type="button"
              className={`segment-btn ${filterStatus === 'Open' ? 'active' : ''}`}
              onClick={() => setFilterStatus('Open')}
            >
              Open
            </button>
            <button
              type="button"
              className={`segment-btn ${filterStatus === 'In Progress' ? 'active' : ''}`}
              onClick={() => setFilterStatus('In Progress')}
            >
              In Progress
            </button>
            <button
              type="button"
              className={`segment-btn ${filterStatus === 'Resolved' ? 'active' : ''}`}
              onClick={() => setFilterStatus('Resolved')}
            >
              Resolved
            </button>
          </div>
        </div>
      </div>

      {/* ── Main Layout: Sidebar List + Conversation Panel ── */}
      <div className="dev-tickets-workspace">
        {/* Left List */}
        <aside className="dev-tickets-sidebar">
          <div className="sidebar-header">
            <span>Tickets ({filteredTickets.length})</span>
          </div>

          <div className="tickets-scroll-area">
            {filteredTickets.length === 0 ? (
              <div className="no-tickets-found">
                <p>No tickets match your filters.</p>
              </div>
            ) : (
              filteredTickets.map((t) => {
                const isSelected = selectedTicket?.id === t.id;
                const isShopOwner = t.submitterRole === 'Owner';
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`ticket-summary-item ${isSelected ? 'active' : ''} ${isShopOwner ? 'is-owner' : ''}`}
                    onClick={() => setSelectedTicketId(t.id)}
                  >
                    <div className="ticket-summary-top">
                      <span className="ticket-id-tag">{t.id}</span>
                      <span className={`ticket-status-pill ${t.status.toLowerCase().replace(' ', '-')}`}>
                        {t.status}
                      </span>
                    </div>

                    <h4 className="ticket-summary-subject">{t.subject}</h4>

                    <div className="ticket-summary-meta">
                      <span className={`role-badge ${isShopOwner ? 'owner' : 'user'}`}>
                        {isShopOwner ? '🏪 Shop Owner' : '👤 User'}
                      </span>
                      <span className="submitter-name">
                        {t.shopName ? t.shopName : t.submitterName}
                      </span>
                    </div>

                    {t.zipCode && (
                      <span className="ticket-zip-badge">📍 ZIP: {t.zipCode}</span>
                    )}

                    <div className="ticket-summary-bottom">
                      <span className="category-tag">{t.category}</span>
                      <span className="reply-count">
                        {(t.replies || []).length} {t.replies?.length === 1 ? 'reply' : 'replies'}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Detail & Reply Panel */}
        <main className="dev-tickets-detail-panel">
          {selectedTicket ? (
            <div className="detail-card">
              {/* Detail Header */}
              <div className="detail-card-header">
                <div>
                  <div className="detail-header-tags">
                    <span className="ticket-id-large">{selectedTicket.id}</span>
                    <span className={`ticket-status-pill ${selectedTicket.status.toLowerCase().replace(' ', '-')}`}>
                      {selectedTicket.status}
                    </span>
                    <span className={`priority-pill ${selectedTicket.priority?.toLowerCase() || 'normal'}`}>
                      {selectedTicket.priority || 'Normal'} Priority
                    </span>
                    <span className="category-pill">{selectedTicket.category}</span>
                  </div>
                  <h2 className="detail-subject-title">{selectedTicket.subject}</h2>
                </div>

                {/* Status action buttons */}
                <div className="detail-header-actions">
                  <span className="actions-label">Change Status:</span>
                  <div className="status-button-group">
                    <button
                      type="button"
                      className={`status-btn open ${selectedTicket.status === 'Open' ? 'current' : ''}`}
                      onClick={() => handleStatusChange('Open')}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      className={`status-btn progress ${selectedTicket.status === 'In Progress' ? 'current' : ''}`}
                      onClick={() => handleStatusChange('In Progress')}
                    >
                      In Progress
                    </button>
                    <button
                      type="button"
                      className={`status-btn resolved ${selectedTicket.status === 'Resolved' ? 'current' : ''}`}
                      onClick={() => handleStatusChange('Resolved')}
                    >
                      ✓ Resolved
                    </button>
                  </div>
                </div>
              </div>

              {/* Submitter Profile Info Bar */}
              <div className="submitter-info-bar">
                <div className="submitter-info-item">
                  <span className="info-label">Submitter</span>
                  <span className="info-val">
                    {selectedTicket.submitterName} (@{selectedTicket.submitterUsername || 'user'})
                  </span>
                </div>
                <div className="submitter-info-item">
                  <span className="info-label">Account Role</span>
                  <span className={`role-badge ${selectedTicket.submitterRole === 'Owner' ? 'owner' : 'user'}`}>
                    {selectedTicket.submitterRole === 'Owner' ? '🏪 Shop Owner' : '👤 Regular User'}
                  </span>
                </div>
                {selectedTicket.shopName && (
                  <div className="submitter-info-item">
                    <span className="info-label">Registered Shop</span>
                    <span className="info-val bold">{selectedTicket.shopName}</span>
                  </div>
                )}
                {selectedTicket.zipCode && (
                  <div className="submitter-info-item">
                    <span className="info-label">ZIP Code</span>
                    <span className="info-val">📍 {selectedTicket.zipCode}</span>
                  </div>
                )}
                <div className="submitter-info-item">
                  <span className="info-label">Submitted On</span>
                  <span className="info-val">{new Date(selectedTicket.createdAt).toLocaleString()}</span>
                </div>
              </div>

              {/* Conversation Feed */}
              <div className="conversation-container">
                {/* Original Ticket Description */}
                <div className="message-bubble original">
                  <div className="message-header">
                    <div className="sender-tag submitter">
                      <span>{selectedTicket.submitterRole === 'Owner' ? '🏪' : '👤'}</span>
                      <strong>{selectedTicket.submitterName}</strong>
                      <span className="sender-role">({selectedTicket.submitterRole})</span>
                    </div>
                    <time className="message-time">{new Date(selectedTicket.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
                  </div>
                  <div className="message-content">
                    <p>{selectedTicket.message}</p>
                  </div>

                  {selectedTicket.attachments && selectedTicket.attachments.length > 0 && (
                    <div className="message-attachments">
                      <span className="attach-title">Attached Verification / Documentation:</span>
                      <div className="attach-gallery">
                        {selectedTicket.attachments.map((img, idx) => (
                          <a key={idx} href={img} target="_blank" rel="noopener noreferrer" className="attach-preview-link">
                            <img src={img} alt={`Attachment ${idx + 1}`} className="attach-thumb" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Thread of replies */}
                {(selectedTicket.replies || []).map((reply, index) => {
                  const isModerator = reply.senderRole === 'Dev';
                  return (
                    <div key={reply.id || index} className={`message-bubble ${isModerator ? 'moderator' : 'submitter'}`}>
                      <div className="message-header">
                        <div className={`sender-tag ${isModerator ? 'mod' : 'submitter'}`}>
                          <span>{isModerator ? '🛡️' : '👤'}</span>
                          <strong>{reply.senderName}</strong>
                          <span className="sender-role">
                            {isModerator ? 'BOD Moderator' : `(${reply.senderRole || 'User'})`}
                          </span>
                        </div>
                        <time className="message-time">
                          {new Date(reply.createdAt).toLocaleDateString()} {new Date(reply.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </time>
                      </div>
                      <div className="message-content">
                        <p>{reply.message}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Moderator Templates */}
              <div className="quick-templates-bar">
                <span className="template-label">Quick Responses:</span>
                <button
                  type="button"
                  className="template-btn"
                  onClick={() =>
                    applyQuickTemplate(
                      'Hello! Your shop verification documentation and founder origin details have been received. Everything looks great and your account has been approved!',
                      'Resolved'
                    )
                  }
                >
                  ✓ Approve Shop Verification
                </button>
                <button
                  type="button"
                  className="template-btn"
                  onClick={() =>
                    applyQuickTemplate(
                      'Thank you for reaching out! We are currently investigating this technical issue and will deploy an update shortly.',
                      'In Progress'
                    )
                  }
                >
                  ⚙️ Investigating Issue
                </button>
                <button
                  type="button"
                  className="template-btn"
                  onClick={() =>
                    applyQuickTemplate(
                      'Please provide a clearer photo of your business permit or municipal ZIP code confirmation so our team can finalize your verification.',
                      'In Progress'
                    )
                  }
                >
                  📎 Request Clearer Documents
                </button>
              </div>

              {/* Reply Composer Form */}
              <form className="reply-composer-form" onSubmit={handleSendReply}>
                <div className="composer-row">
                  <textarea
                    rows={3}
                    placeholder={`Write an official moderator response to ${selectedTicket.submitterName}...`}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    required
                  />
                </div>

                <div className="composer-footer">
                  <div className="composer-status-select">
                    <label htmlFor="reply-status-select">Set Status upon response:</label>
                    <select
                      id="reply-status-select"
                      value={replyStatus || selectedTicket.status}
                      onChange={(e) => setReplyStatus(e.target.value)}
                    >
                      <option value="Open">Keep Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>

                  <button type="submit" className="send-reply-btn" disabled={!replyText.trim()}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                    Send Response to Account
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="no-ticket-selected">
              <span className="empty-icon">📬</span>
              <h3>No Ticket Selected</h3>
              <p>Select a support ticket from the sidebar to inspect details and send moderator replies.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
