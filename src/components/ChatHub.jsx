import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, MessageCircle, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import { DEMO_SHOPS } from '../utils/shopData';
import TopNav from './TopNav';
import './ChatHub.css';

export default function ChatHub() {
  const { user, isAuthenticated, accounts = [] } = useAuth();
  const { messages, getConversation, sendMessage, clearConversation } = useChat();
  const [selectedThreadKey, setSelectedThreadKey] = useState('');
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef(null);

  const isOwner = user?.role === 'Owner';
  const myUserKey = user?.username || user?.email || user?.id || '';
  const myShopKey = user?.shop?.slug || user?.username || user?.email || '';

  // Build available conversations
  const threads = useMemo(() => {
    if (!isAuthenticated || !user) return [];

    if (isOwner) {
      // Group incoming messages for this owner's shop by customer
      const ownerKeys = new Set(
        [user?.email, user?.username, user?.shop?.slug, user?.shop?.name]
          .filter(Boolean)
          .map((v) => String(v).toLowerCase()),
      );
      const map = new Map();
      for (const m of messages) {
        if (!ownerKeys.has(String(m.shopEmail || '').toLowerCase())) continue;
        const cKey = String(m.clientEmail || '').toLowerCase();
        const existing = map.get(cKey);
        if (!existing || m.createdAt > existing.lastAt) {
          map.set(cKey, {
            key: `${m.shopEmail}::${m.clientEmail}`,
            shopId: m.shopEmail,
            shopName: user?.shop?.name || m.shopName || 'Your Shop',
            clientId: m.clientEmail,
            clientName: m.clientName || m.clientEmail,
            label: m.clientName || m.clientEmail,
            lastMessage: m.text,
            lastAt: m.createdAt,
          });
        }
      }
      return Array.from(map.values()).sort((a, b) => b.lastAt - a.lastAt);
    }

    // Regular User: list all registered Owner shops + Demo shops
    const shopList = [];
    const seen = new Set();

    for (const acc of accounts) {
      if (acc?.role !== 'Owner' || acc?.approvalStatus !== 'approved') continue;
      const sId = acc.shop?.slug || acc.username || acc.email || acc.id;
      if (!sId || seen.has(String(sId).toLowerCase())) continue;
      seen.add(String(sId).toLowerCase());
      shopList.push({
        shopId: sId,
        shopName: acc.shop?.name || acc.name || acc.username,
      });
    }

    for (const [slug, shopObj] of Object.entries(DEMO_SHOPS)) {
      if (seen.has(slug.toLowerCase())) continue;
      seen.add(slug.toLowerCase());
      shopList.push({
        shopId: slug,
        shopName: shopObj.name,
      });
    }

    return shopList.map((s) => {
      const conv = getConversation(s.shopId, myUserKey);
      const last = conv[conv.length - 1];
      return {
        key: `${s.shopId}::${myUserKey}`,
        shopId: s.shopId,
        shopName: s.shopName,
        clientId: myUserKey,
        clientName: user.name || user.username,
        label: s.shopName,
        lastMessage: last ? last.text : 'Start a conversation',
        lastAt: last ? last.createdAt : 0,
      };
    });
  }, [isAuthenticated, user, isOwner, messages, accounts, getConversation, myUserKey]);

  const activeThread = useMemo(() => {
    if (!threads.length) return null;
    return threads.find((t) => t.key === selectedThreadKey) || threads[0];
  }, [threads, selectedThreadKey]);

  const activeMessages = useMemo(() => {
    if (!activeThread) return [];
    return getConversation(activeThread.shopId, activeThread.clientId);
  }, [activeThread, getConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!inputText.trim() || !activeThread || !user) return;
    sendMessage({
      shopEmail: activeThread.shopId || myShopKey,
      shopName: activeThread.shopName,
      clientEmail: activeThread.clientId,
      clientName: activeThread.clientName,
      senderRole: isOwner ? 'owner' : 'client',
      text: inputText,
    });
    setInputText('');
  };

  if (!isAuthenticated || !user) {
    return (
      <div className="book-app-page">
        <TopNav />
        <main className="chat-hub-auth-gate">
          <div className="chat-hub-auth-card">
            <MessageCircle size={32} strokeWidth={1.8} />
            <h1>Account Required for Chat</h1>
            <p>
              Please sign in or create an account before accessing shop messaging.
            </p>
            <p className="chat-hub-ttl-note">
              <Clock size={14} /> Reminder: All chat messages automatically delete after 24 hours.
            </p>
            <div className="chat-hub-auth-actions">
              <Link to="/login" className="chat-hub-btn-primary">Log in</Link>
              <Link to="/signup" className="chat-hub-btn-secondary">Sign up</Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={isOwner ? 'chat-hub-owner-wrap' : 'book-app-page'}>
      {!isOwner && <TopNav />}

      <main className="chat-hub-main">
        <header className="chat-hub-header">
          <div>
            <p className="chat-hub-eyebrow">{isOwner ? 'Daily Operations' : 'Messaging'}</p>
            <h1 className="chat-hub-title">Chat</h1>
          </div>
          <div className="chat-hub-reminder" role="note">
            <Clock size={14} aria-hidden="true" />
            <span>Reminder: All chats automatically clean up and delete after 24 hours.</span>
          </div>
        </header>

        <div className="chat-hub-shell">
          {/* Conversation List */}
          <aside className="chat-hub-sidebar" aria-label="Conversations">
            {threads.length === 0 ? (
              <div className="chat-hub-empty-list">
                {isOwner
                  ? 'No customer messages in the last 24 hours.'
                  : 'No shops available to message right now.'}
              </div>
            ) : (
              threads.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`chat-hub-thread-btn${activeThread?.key === t.key ? ' is-active' : ''}`}
                  onClick={() => setSelectedThreadKey(t.key)}
                >
                  <span className="chat-hub-thread-avatar">
                    {t.label.charAt(0).toUpperCase()}
                  </span>
                  <span className="chat-hub-thread-meta">
                    <strong>{t.label}</strong>
                    <small>{t.lastMessage}</small>
                  </span>
                </button>
              ))
            )}
          </aside>

          {/* Active Conversation */}
          <section className="chat-hub-panel">
            {!activeThread ? (
              <div className="chat-hub-empty-panel">
                Select a conversation to start chatting.
              </div>
            ) : (
              <>
                <div className="chat-hub-panel-head">
                  <div>
                    <strong>{activeThread.label}</strong>
                    <small>Auto-deletes 24h after sending</small>
                  </div>
                  {activeMessages.length > 0 && (
                    <button
                      type="button"
                      className="chat-hub-clear-btn"
                      onClick={() => clearConversation(activeThread.shopId, activeThread.clientId)}
                      title="Clear conversation"
                    >
                      <Trash2 size={14} />
                      <span>Clear</span>
                    </button>
                  )}
                </div>

                <div className="chat-hub-messages">
                  {activeMessages.length === 0 ? (
                    <div className="chat-hub-empty-panel">
                      No messages yet. Say hello to {activeThread.label}.
                    </div>
                  ) : (
                    activeMessages.map((m) => {
                      const isSelf = isOwner
                        ? m.senderRole === 'owner' || m.senderRole === 'staff'
                        : m.senderRole === 'client';
                      return (
                        <div
                          key={m.id}
                          className={`chat-hub-bubble-row ${isSelf ? 'is-self' : 'is-peer'}`}
                        >
                          <div className="chat-hub-bubble">
                            <p>{m.text}</p>
                            <span>{m.senderName} · {m.timestamp}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                <form className="chat-hub-composer" onSubmit={handleSend}>
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={`Message ${activeThread.label}…`}
                    maxLength={1000}
                  />
                  <button type="submit" disabled={!inputText.trim()} aria-label="Send message">
                    <Send size={15} />
                    <span>Send</span>
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
