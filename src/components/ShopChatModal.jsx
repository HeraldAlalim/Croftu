import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import './ShopChatModal.css';

const QUICK_INQUIRIES = [
  'Is this item available for pickup today?',
  'What is the turnaround/prep time?',
  'Can I request custom specifications?',
  'How do I track my active transaction?',
];

export default function ShopChatModal({
  isOpen,
  onClose,
  shop,
  initialOrderRef = null,
  onOpenTransaction = null,
}) {
  const { user } = useAuth();
  const { getConversation, sendMessage } = useChat();
  const [inputText, setInputText] = useState('');
  const activeOrderRef = initialOrderRef;
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const shopEmail = shop?.slug || shop?.email || 'grandmas-kitchen';
  const clientEmail = user?.username || user?.email || '';
  const clientName = user?.name || user?.username || '';
  const isOwnerViewing = user?.role === 'Owner' && (user?.email === shop?.email || user?.shop?.slug === shop?.slug);

  const conversation = getConversation(shopEmail, isOwnerViewing ? null : clientEmail);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      const timer = setTimeout(() => inputRef.current?.focus(), 150);
      return () => clearTimeout(timer);
    }
  }, [isOpen, conversation.length]);

  if (!isOpen || !shop) return null;

  if (!user) {
    return (
      <div className="shop-chat-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="chat-heading">
        <div className="shop-chat-modal" onClick={(e) => e.stopPropagation()} style={{ padding: 24, textAlign: 'center' }}>
          <h2 id="chat-heading" style={{ margin: '0 0 8px', color: '#2E3825' }}>Account Required</h2>
          <p style={{ margin: '0 0 12px', fontSize: '0.86rem', color: '#57654F' }}>
            Please sign in or create an account before chatting with {shop.name}.
          </p>
          <p style={{ margin: '0 0 16px', fontSize: '0.76rem', color: '#57654F' }}>
            Reminder: All chats automatically delete after 24 hours.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
            <a href="#/login" onClick={onClose} style={{ padding: '8px 18px', borderRadius: 9999, background: '#2E3825', color: '#FFF7E8', textDecoration: 'none', fontSize: '0.84rem', fontWeight: 600 }}>
              Log in
            </a>
            <button type="button" onClick={onClose} style={{ padding: '8px 16px', borderRadius: 9999, border: '1px solid rgba(46,56,37,0.2)', background: 'transparent', cursor: 'pointer' }}>
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSend = (e) => {
    if (e) e.preventDefault();
    if (!inputText.trim()) return;

    sendMessage({
      shopEmail,
      shopName: shop.name || "Grandma's Heritage Kitchen",
      clientEmail,
      clientName,
      senderRole: isOwnerViewing ? 'owner' : 'client',
      text: inputText,
      orderRef: activeOrderRef,
    });

    setInputText('');
  };

  const handleQuickChip = (question) => {
    sendMessage({
      shopEmail,
      shopName: shop.name || "Grandma's Heritage Kitchen",
      clientEmail,
      clientName,
      senderRole: 'client',
      text: question,
      orderRef: activeOrderRef,
    });
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="shop-chat-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="chat-heading">
      <div className="shop-chat-modal" onClick={(e) => e.stopPropagation()}>
        
        {/* Chat Header */}
        <header className="shop-chat-header">
          <div className="chat-header-identity">
            <div className="chat-shop-avatar-wrap">
              {shop.profilePhoto ? (
                <img src={shop.profilePhoto} alt={shop.name} className="chat-shop-avatar-img" />
              ) : (
                <span className="chat-shop-avatar-fallback">{shop.avatar || shop.name?.charAt(0) || 'S'}</span>
              )}
              <span className="chat-online-indicator-dot" title="Staff Online" />
            </div>

            <div className="chat-header-info">
              <h2 id="chat-heading" className="chat-shop-name">{shop.name}</h2>
              <span className="chat-staff-status">
                <span aria-hidden="true">●</span> Staff Active &bull; Avg reply &lt; 2m
              </span>
            </div>
          </div>

          <button
            type="button"
            className="chat-close-btn"
            onClick={onClose}
            aria-label="Close chat"
          >
            <span className="ui-icon ui-icon-close" aria-hidden="true" />
          </button>
        </header>

        <div style={{ padding: '6px 14px', background: 'rgba(46, 56, 37, 0.06)', borderBottom: '1px solid rgba(46, 56, 37, 0.1)', fontSize: '0.74rem', fontWeight: 600, color: '#2E3825', textAlign: 'center' }}>
          Reminder: All chat messages automatically clean up and delete after 24 hours.
        </div>

        {/* Order Reference Banner */}
        {activeOrderRef && (
          <div className="chat-order-ref-strip">
            <span>
              Referencing Transaction: <strong>{activeOrderRef}</strong>
            </span>
            {onOpenTransaction && (
              <button
                type="button"
                className="chat-view-tx-link"
                onClick={() => {
                  onClose();
                  onOpenTransaction(activeOrderRef);
                }}
              >
                Track Live &rarr;
              </button>
            )}
          </div>
        )}

        {/* Quick Inquiries Strip */}
        <div className="chat-quick-inquiries" aria-label="Suggested quick questions">
          {QUICK_INQUIRIES.map((q, idx) => (
            <button
              key={idx}
              type="button"
              className="chat-quick-chip"
              onClick={() => handleQuickChip(q)}
            >
              <span className="ui-icon ui-icon-comment" aria-hidden="true" /> {q}
            </button>
          ))}
        </div>

        {/* Conversation Feed */}
        <div className="chat-messages-container" tabIndex={0} aria-live="polite">
          {conversation.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 16px', color: '#57654F' }}>
              <p style={{ margin: 0, fontWeight: 600, fontFamily: 'var(--font-heading)' }}>
                Welcome to {shop.name}!
              </p>
              <p style={{ margin: '6px 0 0', fontSize: '0.84rem', lineHeight: 1.5 }}>
                Send a message directly to shop staff or tap a suggested inquiry above.
              </p>
            </div>
          ) : (
            conversation.map((msg) => {
              const isClientMsg = msg.senderRole === 'client';
              const senderIcon = isClientMsg ? 'profile' : msg.senderRole === 'owner' ? 'store' : 'food';
              const senderTitle = isClientMsg
                ? 'You (Client)'
                : msg.senderRole === 'owner'
                ? (shop.ownerName || 'Shop Owner')
                : (msg.senderName || 'Shop Staff');

              return (
                <div key={msg.id} className={`chat-bubble-row ${msg.senderRole}`}>
                  <span className="chat-sender-badge">
                    <span className={`ui-icon ui-icon-${senderIcon}`} aria-hidden="true" /> {senderTitle}
                  </span>
                  <div className="chat-bubble">
                    {msg.text}
                    {msg.orderRef && (
                      <div className="chat-order-tag">
                        <span className="ui-icon ui-icon-paperclip" aria-hidden="true" /> Ref: {msg.orderRef}
                      </div>
                    )}
                  </div>
                  <div className="chat-meta-row">
                    <span>{msg.timestamp}</span>
                    {isClientMsg && <span className="ui-icon ui-icon-check" aria-hidden="true" />}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Footer */}
        <form className="chat-input-area" onSubmit={handleSend}>
          <textarea
            ref={inputRef}
            rows={1}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Message ${shop.name}...`}
            className="chat-input-field"
            aria-label="Write a message"
          />
          <button
            type="submit"
            className="chat-send-btn"
            disabled={!inputText.trim()}
            aria-label="Send message"
          >
            <span>Send</span>
            <span className="ui-icon ui-icon-arrow" aria-hidden="true" />
          </button>
        </form>

      </div>
    </div>
  );
}
