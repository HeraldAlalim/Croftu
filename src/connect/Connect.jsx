import { useState, useEffect, useRef, useCallback } from 'react';
import TopNav from '../components/TopNav';
import { getStoredZipCode, setStoredZipCode } from '../utils/location';
import './Connect.css';

const createMessageId = (prefix = 'msg') =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const nowLabel = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

// Same-origin WebSocket endpoint (or external WebSocket server via VITE_CONNECT_WS_URL for Vercel).
const buildSocketUrl = () => {
  const custom = import.meta.env.VITE_CONNECT_WS_URL?.trim();
  if (custom) return custom;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/api/connect/ws`;
};

const RECONNECT_DELAY_MS = 1500;

import { getRandomPseudonym } from '../utils/pseudonyms';

export default function Connect() {
  // Matchmaking State: 'IDLE' | 'SEARCHING' | 'CONNECTED'
  const [matchState, setMatchState] = useState('IDLE');
  const [zipCode, setZipCodeState] = useState(() => getStoredZipCode());

  const handleZipCodeChange = (val) => {
    const cleanNum = String(val || '').replace(/\D/g, '');
    setZipCodeState(cleanNum);
    setStoredZipCode(cleanNum);
  };

  useEffect(() => {
    const handleZipSync = (e) => {
      const raw = e.detail !== undefined ? e.detail : getStoredZipCode();
      setZipCodeState(String(raw || '').replace(/\D/g, ''));
    };
    window.addEventListener('zipcode_changed', handleZipSync);
    return () => window.removeEventListener('zipcode_changed', handleZipSync);
  }, []);

  const [userAlias, setUserAlias] = useState(() => getRandomPseudonym());
  const [queueTime, setQueueTime] = useState(0);

  // Active peer & chat state (real name and location always hidden)
  const [currentUserId, setCurrentUserId] = useState(() => 'usr-self-' + Math.random().toString(36).slice(2, 8));
  const [currentPeer, setCurrentPeer] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [peerLeft, setPeerLeft] = useState(false);
  const [serverOnline, setServerOnline] = useState(true);

  // UI modals & drawers
  const [showShareDrawer, setShowShareDrawer] = useState(false);
  const [itemSearchQuery, setItemSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [showReportModal, setShowReportModal] = useState(false);
  const [previewItem, setPreviewItem] = useState(null);

  const socketRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const reconnectAttemptsRef = useRef(0);
  const transportRef = useRef(
    typeof window !== 'undefined' &&
      window.location.hostname.endsWith('.vercel.app') &&
      !import.meta.env.VITE_CONNECT_WS_URL
      ? 'http'
      : 'ws',
  ); // 'ws' | 'http'
  const httpPeerIdRef = useRef('');
  const httpPollTimerRef = useRef(null);
  const lastPollTsRef = useRef(0);
  const activeSessionRef = useRef(false);
  const [wsUnsupportedNotice, setWsUnsupportedNotice] = useState(false);
  const searchingRef = useRef(false);
  const zipRef = useRef('');
  const aliasRef = useRef('');
  const messagesEndRef = useRef(null);
  const timerRef = useRef(null);

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Search timer
  useEffect(() => {
    if (matchState !== 'SEARCHING') return;
    timerRef.current = setInterval(() => setQueueTime((prev) => prev + 1), 1000);
    return () => clearInterval(timerRef.current);
  }, [matchState]);

  const sendEvent = useCallback((payload) => {
    if (transportRef.current === 'http') {
      const peerId = httpPeerIdRef.current;
      if (!peerId) return false;
      if (payload.event === 'chat:message') {
        fetch('/api/connect/http/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            peerId,
            id: payload.id,
            text: payload.text || '',
            sharedItem: payload.sharedItem || null,
          }),
        }).catch(() => {});
        return true;
      }
      if (payload.event === 'match:cancel') {
        fetch('/api/connect/http/cancel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ peerId }),
        }).catch(() => {});
        return true;
      }
      return true;
    }

    const ws = socketRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const joinQueue = useCallback(() => {
    sendEvent({ event: 'match:join_queue', zipCode: zipRef.current, alias: aliasRef.current });
  }, [sendEvent]);

  const handleServerMessage = useCallback((raw) => {
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }

    if (data.event === 'match:found') {
      searchingRef.current = false;
      if (data.selfId) {
        setCurrentUserId(data.selfId);
      }
      setCurrentPeer({ id: data.peerId, alias: data.peerAlias });
      setPeerLeft(false);
      setMessages([
        {
          id: createMessageId('welcome-sys'),
          isSystem: true,
          text: 'Connected with an anonymous peer. Identities and locations remain private. Maintain respect and abide by community standards.',
          timestamp: nowLabel(),
        },
      ]);
      setMatchState('CONNECTED');
    } else if (data.event === 'chat:message') {
      setMessages((prev) => [
        ...prev,
        {
          id: data.id || createMessageId('peer-msg'),
          senderId: data.senderId,
          senderName: data.senderAlias || getRandomPseudonym(),
          text: data.text || '',
          sharedItem: data.sharedItem || undefined,
          timestamp: nowLabel(),
          isSelf: false,
        },
      ]);
    } else if (data.event === 'peer:disconnected') {
      setPeerLeft(true);
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId('left-sys'),
          isSystem: true,
          text: 'The other person ended the chat.',
          timestamp: nowLabel(),
        },
      ]);
    }
  }, []);

  const openSocketRef = useRef(null);

  const stopHttpPolling = useCallback(() => {
    if (httpPollTimerRef.current) {
      clearInterval(httpPollTimerRef.current);
      httpPollTimerRef.current = null;
    }
  }, []);

  const startHttpPolling = useCallback(async () => {
    transportRef.current = 'http';
    stopHttpPolling();
    setWsUnsupportedNotice(false);
    setServerOnline(true);

    try {
      const res = await fetch('/api/connect/http/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          peerId: httpPeerIdRef.current || undefined,
          zipCode: zipRef.current,
          alias: aliasRef.current,
        }),
      });
      if (!res.ok) throw new Error('HTTP join failed');
      const data = await res.json();
      if (data.peerId) httpPeerIdRef.current = data.peerId;
      for (const ev of data.events || []) {
        handleServerMessage(JSON.stringify(ev));
      }
    } catch {
      setServerOnline(false);
      setWsUnsupportedNotice(true);
      return;
    }

    let cancelled = false;
    const scheduleNextPoll = (delayMs) => {
      if (cancelled || !activeSessionRef.current) return;
      httpPollTimerRef.current = setTimeout(runPoll, delayMs);
    };

    const runPoll = async () => {
      if (cancelled || !activeSessionRef.current || !httpPeerIdRef.current) return;
      try {
        const res = await fetch(
          `/api/connect/http/poll?peerId=${encodeURIComponent(httpPeerIdRef.current)}&after=${lastPollTsRef.current}`,
        );
        if (res.ok) {
          setServerOnline(true);
          const data = await res.json();
          for (const ev of data.events || []) {
            if (ev.timestamp && ev.timestamp > lastPollTsRef.current) {
              lastPollTsRef.current = ev.timestamp;
            }
            handleServerMessage(JSON.stringify(ev));
          }
        }
      } catch {
        setServerOnline(false);
      }
      const nextDelay = document.hidden ? 4500 : (searchingRef.current ? 2000 : 1500);
      scheduleNextPoll(nextDelay);
    };

    httpPollTimerRef.current = setTimeout(runPoll, 1500);
    return () => { cancelled = true; };
  }, [handleServerMessage, stopHttpPolling]);

  // Opens (or re-opens) the WebSocket; automatically falls back to HTTP polling if WebSockets are unsupported (e.g. Vercel).
  const openSocket = useCallback(() => {
    const isVercelHost = typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app');
    if (transportRef.current === 'http' || (isVercelHost && !import.meta.env.VITE_CONNECT_WS_URL)) {
      transportRef.current = 'http';
      startHttpPolling();
      return;
    }

    if (socketRef.current) {
      if (socketRef.current.readyState === WebSocket.OPEN) {
        if (searchingRef.current) joinQueue();
        return;
      }
      if (socketRef.current.readyState === WebSocket.CONNECTING) {
        return;
      }
    }

    let ws;
    try {
      ws = new WebSocket(buildSocketUrl());
    } catch {
      startHttpPolling();
      return;
    }
    socketRef.current = ws;

    ws.onopen = () => {
      reconnectAttemptsRef.current = 0;
      setWsUnsupportedNotice(false);
      setServerOnline(true);
      if (searchingRef.current) joinQueue();
    };
    ws.onmessage = (event) => handleServerMessage(event.data);
    ws.onclose = () => {
      if (socketRef.current === ws) socketRef.current = null;
      if (searchingRef.current) {
        reconnectAttemptsRef.current += 1;
        if (reconnectAttemptsRef.current >= 1) {
          startHttpPolling();
          return;
        }
        setServerOnline(false);
        reconnectTimerRef.current = setTimeout(() => openSocketRef.current?.(), RECONNECT_DELAY_MS);
      }
    };
    ws.onerror = () => {
      /* onclose handles retry / HTTP fallback */
    };
  }, [handleServerMessage, joinQueue, startHttpPolling]);

  useEffect(() => {
    openSocketRef.current = openSocket;
  }, [openSocket]);

  // Keep-alive ping for mobile WebSockets
  useEffect(() => {
    if (matchState !== 'SEARCHING' && matchState !== 'CONNECTED') return;
    const pingInterval = setInterval(() => {
      sendEvent({ event: 'ping' });
    }, 15000);
    return () => clearInterval(pingInterval);
  }, [matchState, sendEvent]);

  // Close the socket / stop HTTP polling when leaving the page
  useEffect(() => {
    return () => {
      activeSessionRef.current = false;
      searchingRef.current = false;
      clearTimeout(reconnectTimerRef.current);
      stopHttpPolling();
      if (transportRef.current === 'http' && httpPeerIdRef.current) {
        fetch('/api/connect/http/cancel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ peerId: httpPeerIdRef.current }),
          keepalive: true,
        }).catch(() => {});
      }
      const ws = socketRef.current;
      if (ws) {
        ws.onclose = null;
        ws.close();
        socketRef.current = null;
      }
    };
  }, [stopHttpPolling]);

  const handleRandomizeAlias = () => {
    setUserAlias(getRandomPseudonym());
  };

  const startMatchmaking = () => {
    zipRef.current = zipCode.trim();
    aliasRef.current = userAlias.trim() || getRandomPseudonym();
    activeSessionRef.current = true;
    searchingRef.current = true;
    lastPollTsRef.current = 0;
    setQueueTime(0);
    setMessages([]);
    setCurrentPeer(null);
    setPeerLeft(false);
    setMatchState('SEARCHING');

    if (transportRef.current === 'http') {
      startHttpPolling();
      return;
    }

    const ws = socketRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      joinQueue();
    } else {
      openSocket();
    }
  };

  const handleCancelSearch = () => {
    activeSessionRef.current = false;
    searchingRef.current = false;
    clearTimeout(reconnectTimerRef.current);
    stopHttpPolling();
    sendEvent({ event: 'match:cancel' });
    setMatchState('IDLE');
  };

  const handleSkipToNext = () => {
    // The server removes us from the old room, avoids re-pairing the same person,
    // and puts us back in the queue.
    startMatchmaking();
  };

  const handleEndChat = () => {
    activeSessionRef.current = false;
    searchingRef.current = false;
    clearTimeout(reconnectTimerRef.current);
    stopHttpPolling();
    sendEvent({ event: transportRef.current === 'http' ? 'match:cancel' : 'chat:leave' });
    setCurrentPeer(null);
    setMessages([]);
    setPeerLeft(false);
    setMatchState('IDLE');
  };

  const handleSendMessage = (e) => {
    e?.preventDefault();
    const text = inputText.trim();
    if (!text || peerLeft) return;

    // Connect Rules Verification (Strictly No Sexual Content / Harassment)
    const hasSexualContent = /\b(sex|horny|nsfw|nude|nudes|boobs|penis|vagina|hookup|fck|fuck|blowjob|masturbat|tits|porn)\b/i.test(text);

    if (hasSexualContent) {
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId('sys-warn'),
          isSystem: true,
          text: 'Message Blocked: Sexual content and solicitations are strictly prohibited under platform rules.',
        },
      ]);
      return;
    }

    const id = createMessageId('msg');
    if (!sendEvent({ event: 'chat:message', id, text })) return;

    setMessages((prev) => [
      ...prev,
      { id, text, timestamp: nowLabel(), senderId: currentUserId, isSelf: true },
    ]);
    setInputText('');
  };

  const handleShareItem = (item) => {
    if (peerLeft) return;
    const id = createMessageId('item-msg');
    const text = ''; // Removed recommendation intro text
    const sharedItem = {
      id: item.id,
      category: item.category,
      shopName: item.shopName || "Grandma's Heritage Kitchen",
      title: item.title,
      price: item.price,
      description: item.description,
      highlights: item.highlights,
      isVerified: true,
      sharedCount: item.sharedCount || '1.2k Shared by Community',
      targetRoute: `/${item.category.toLowerCase()}`,
    };
    if (!sendEvent({ event: 'chat:message', id, text, sharedItem })) return;

    setMessages((prev) => [
      ...prev,
      { id, text, sharedItem, timestamp: nowLabel(), senderId: currentUserId, isSelf: true },
    ]);
    setShowShareDrawer(false);
    setItemSearchQuery('');
  };

  const directoryData = [
    {
      id: 'food-sample-1',
      category: 'Food',
      shopName: "Grandma's Heritage Kitchen",
      title: 'Crispy Pork Belly',
      price: '₱800',
      description: 'Slow-roasted crispy pork belly with spiced dipping vinegar.',
      highlights: ['Crispy Crackling', 'Grandma Kitchen'],
      isVerified: true,
      sharedCount: '1.2k Shared by Community',
    },
    {
      id: 'food-sample-2',
      category: 'Food',
      shopName: "Grandma's Heritage Kitchen",
      title: 'Traditional Adobo',
      price: '₱800',
      description: 'Authentic heirloom braised pork in soy-vinegar marinade.',
      highlights: ['Heritage Recipe', 'Savory & Rich'],
      isVerified: true,
      sharedCount: '950 Shared by Community',
    },
    {
      id: 'prod-sample-1',
      category: 'Product',
      shopName: 'Artisan Herbal Care',
      title: 'Organic Goat Milk Soap',
      price: '₱800',
      description: 'All-natural handcrafted herbal soap nourishing for sensitive skin.',
      highlights: ['Artisan Crafted', 'Zero Chemicals'],
      isVerified: true,
      sharedCount: '840 Shared by Community',
    },
    {
      id: 'serv-sample-1',
      category: 'Services',
      shopName: 'Pottery & Crafts Studio',
      title: 'Handmade Pottery Workshop',
      price: '₱800',
      description: '2-hour beginner friendly ceramic wheel throwing and glazing.',
      highlights: ['Includes Clay', 'Take Home Piece'],
      isVerified: true,
      sharedCount: '620 Shared by Community',
    },
  ];

  const filteredShareItems = directoryData.filter((item) => {
    const matchesCat = selectedCategory === 'All' || item.category.toLowerCase() === selectedCategory.toLowerCase();
    const query = itemSearchQuery.toLowerCase().trim();
    if (!query) return matchesCat;
    return (
      matchesCat &&
      (item.title.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query))
    );
  });

  return (
    <div className="connect-page-shell">
      <TopNav
        zipCode={zipCode}
        onZipCodeChange={handleZipCodeChange}
      />
      {/* ── Active Chat Controls (only when connected) ── */}
      {matchState === 'CONNECTED' && (
        <header className="connect-header">
          <div className="connect-header-actions" style={{ marginLeft: 'auto' }}>
            <button
              type="button"
              className="btn-header-danger"
              onClick={handleEndChat}
              title="End conversation and return to lobby"
              style={{ background: '#475569' }}
            >
              End
            </button>
            <button
              type="button"
              className="btn-header-danger"
              onClick={handleSkipToNext}
              title="End conversation and skip to next person"
            >
              Skip
            </button>
            <button
              type="button"
              className="btn-header-icon"
              onClick={() => setShowReportModal(true)}
              aria-label="Report or Block Peer"
            >
              <img src="/Icons/report.svg" alt="Report" style={{ width: 24, height: 24 }} />
            </button>
          </div>
        </header>
      )}

      {/* Matchmaking Lobby (When IDLE or SEARCHING) */}
      {(matchState === 'IDLE' || matchState === 'SEARCHING') && (
        <section className="matchmaking-lobby-container">
          <div className="lobby-card">
            <div className="radar-visual">
              <div className="radar-static-ring" />
              <div className={`radar-ring ${matchState === 'SEARCHING' ? 'active-pulse' : ''}`} />
              <div className={`radar-ring radar-ring-delay ${matchState === 'SEARCHING' ? 'active-pulse' : ''}`} />
              <div className="radar-core">
                <img src="/Icons/connect-radar.svg" alt="Connect" className="connect-radar-icon" />
              </div>
            </div>

            <h2 className="lobby-heading">
              {matchState === 'SEARCHING' ? 'Searching for the one foretold by ancient prophecy.' : 'Witness the Unwritten Page'}
            </h2>
            <p className="lobby-description">
              {matchState === 'SEARCHING'
                ? serverOnline
                  ? 'Waiting for another literary soul to turn the page with you. Keep this window open as we are scanning the library for a match.'
                  : wsUnsupportedNotice
                    ? 'Unable to connect to the live WebSocket server. Vercel serverless hosting does not support WebSockets—use localhost or set VITE_CONNECT_WS_URL to a WebSocket-enabled backend.'
                    : 'Reconnecting to the server... we will keep trying until someone is found.'
                : 'Discover reading buddies down the street or around you. You will appear as a Ghost Reader'}
            </p>

            {/* Display Name / Pseudonym Section */}
            <div className="proximity-box" style={{ marginBottom: 12 }}>
              {matchState === 'SEARCHING' ? (
                <div className="searching-name-banner">
                  <span className="searching-name-label">Searching As</span>
                  <div className="searching-name-val">
                    {userAlias}
                  </div>
                </div>
              ) : (
                <div className="zip-input-group">
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#2E3825', marginBottom: 4 }}>
                    Your Display Name / Pseudonym
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="text"
                      placeholder="Enter custom name or randomize..."
                      maxLength={30}
                      value={userAlias}
                      onChange={(e) => setUserAlias(e.target.value)}
                      className="connect-zip-input"
                      style={{ flex: 1 }}
                    />
                    <button
                      type="button"
                      onClick={handleRandomizeAlias}
                      style={{
                        background: '#2E3825',
                        color: '#FFF7E8',
                        border: 'none',
                        padding: '0 14px',
                        borderRadius: 8,
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                      title="Pick random pseudonym from list"
                    >
                      Random
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* ZIP Code Filter (Hidden when searching if blank) */}
            {(matchState !== 'SEARCHING' || Boolean(zipCode.trim())) && (
              <div className="proximity-box">
                <div className="zip-input-group">
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#2E3825', marginBottom: 4 }}>
                    Match by ZIP Code (Optional)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder="Enter ZIP code (e.g. 1001)"
                    maxLength={10}
                    value={zipCode}
                    onChange={(e) => handleZipCodeChange(e.target.value)}
                    disabled={matchState === 'SEARCHING'}
                    className="connect-zip-input"
                  />
                  <span className="zip-hint">
                    {zipCode.trim()
                      ? `Searching specifically for peers in ZIP code ${zipCode.trim()}.`
                      : 'Input this so we can find a random person around you.'}
                  </span>
                </div>
              </div>
            )}

            {/* Chapter House Rules Box */}
            <div className="connect-rules-card">
              <div className="connect-rules-card-header">
                <h3 className="connect-rules-card-title">
                  Chapter House Rules
                </h3>
                <span className="connect-ph-law-tag">18+ Only · Enforced</span>
              </div>
              <div className="connect-rules-list">
                <div className="connect-rule-pill-row">
                  <div>
                    <strong>No Sexual or NSFW Content:</strong> Zero tolerance for sexual advances, lewd messages, or adult content. Offenders face instant bans and reporting.
                  </div>
                </div>
                <div className="connect-rule-pill-row">
                  <div>
                    <strong>Food, Products & Services Welcomed:</strong> You are fully welcome to discuss culinary favorites, share book recommendations, and exchange directory items with your peer.
                  </div>
                </div>
                <div className="connect-rule-pill-row">
                  <div>
                    <strong>Fair Trade &amp; Anti-Scam:</strong> Commercial discussions must be authentic and lawful. Counterfeits, scams, and deceptive solicitations are strictly forbidden.
                  </div>
                </div>
                <div className="connect-rule-pill-row">
                  <div>
                    <strong>Data Privacy &amp; Anti-Doxxing:</strong> Protect your identity. Never exchange personal phone numbers, social media, or GCash/bank account details.
                  </div>
                </div>
                <div className="connect-rule-pill-row">
                  <div>
                    <strong>No Cyber-Bullying or Defamation:</strong> Harassment, threats, and cyber-libel are strictly prohibited.
                  </div>
                </div>
              </div>
              <div className="connect-rules-footer-action">
                <span style={{ fontSize: '0.72rem', color: '#7D8E73' }}>
                  Follow the house rules to keep this community safe
                </span>
                <button
                  type="button"
                  className="btn-open-rules-full"
                  onClick={() => window.dispatchEvent(new CustomEvent('open_rules_modal'))}
                >
                  View Full Legal Terms ↗
                </button>
              </div>
            </div>

            {matchState === 'SEARCHING' ? (
              <div className="searching-action-area">
                <span className="timer-badge">Elapsed: {queueTime}s</span>
                <button type="button" className="btn-cancel-search" onClick={handleCancelSearch}>
                  Cancel Discovery
                </button>
              </div>
            ) : (
              <button type="button" className="btn-start-connect" onClick={startMatchmaking}>
                Find Peer Now <span className="ui-icon ui-icon-arrow" aria-hidden="true" style={{ width: 20, height: 20, marginLeft: 6 }} />
              </button>
            )}
          </div>
        </section>
      )}

      {/* Active Discovery Chat Room */}
      {matchState === 'CONNECTED' && (
        <section className="chat-room-container">
          {/* Safety & Compliance Sticky Banner */}
          <div className="connect-chat-safety-bar">
            <div className="connect-chat-safety-text">
              <span>
                <strong>18+ Safe Chat:</strong> Food, Products &amp; Services welcomed · No sexual content · House Rules apply
              </span>
            </div>
            <button
              type="button"
              className="btn-chat-rules-pill"
              onClick={() => window.dispatchEvent(new CustomEvent('open_rules_modal'))}
            >
              Rules
            </button>
          </div>

          {/* Peer Meta Bar */}
          <div className="peer-meta-bar">
            <div className="peer-identity">
              <div>
                <strong className="peer-name">{currentPeer?.alias}</strong>
              </div>
            </div>
          </div>

          {/* Message Thread */}
          <div className="messages-thread" role="log" aria-live="polite">
            {messages.map((msg) => {
              if (msg.isSystem) {
                return (
                  <div key={msg.id} className="system-chat-message">
                    <span>{msg.text}</span>
                  </div>
                );
              }

              const isSelf = msg.senderId ? msg.senderId === currentUserId : Boolean(msg.isSelf);

              return (
                <div key={msg.id} className={`chat-bubble-row ${isSelf ? 'self' : 'peer'}`}>
                  <div className="chat-bubble">
                    {!isSelf && msg.senderName && (
                      <span className="bubble-sender-name">{msg.senderName}</span>
                    )}
                    <p className="bubble-text">{msg.text}</p>
                    {msg.sharedItem && (
                      <SharedItemCard item={msg.sharedItem} isSelf={isSelf} onPreview={setPreviewItem} />
                    )}
                    <span className="bubble-timestamp">{msg.timestamp}</span>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Chat Input Bar */}
          <form className="chat-input-bar" onSubmit={handleSendMessage}>
            <button
              type="button"
              className="btn-share-trigger"
              onClick={() => setShowShareDrawer(true)}
              title="Share item from Food, Product, or Services"
              disabled={peerLeft}
            >
              <img src="/Icons/paperClip.svg" alt="Attach" />
            </button>

            <input
              type="text"
              placeholder={peerLeft ? 'This person ended the chat' : 'Type your message...'}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="chat-text-input"
              disabled={peerLeft}
            />

            <button type="submit" className="btn-send-message" disabled={!inputText.trim() || peerLeft} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              Send <img src="/Icons/rightwardArrow.svg" alt="" style={{ width: 14, height: 14, filter: 'brightness(0) invert(1)' }} />
            </button>
          </form>
        </section>
      )}

      {/* â”€â”€ RICH ITEM SHARE DRAWER â”€â”€ */}
      {showShareDrawer && (
        <div className="modal-backdrop" onClick={() => setShowShareDrawer(false)}>
          <div className="share-sheet-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-top">
              <h3>Share Item into Chat</h3>
              <button
                type="button"
                className="btn-close-modal"
                onClick={() => setShowShareDrawer(false)}
              >
                <img src="/Icons/close.svg" alt="Close" style={{ width: 20, height: 20 }} />
              </button>
            </div>
            <p className="modal-subtext">
              Select an item from Food, Product, or Services to send as an interactive preview card.
            </p>

            {/* Search Box */}
            <div className="share-search-bar">
              <input
                type="text"
                placeholder="Search food, product, service, or place..."
                value={itemSearchQuery}
                onChange={(e) => setItemSearchQuery(e.target.value)}
                className="share-search-input"
                autoFocus
              />
            </div>

            {/* Category Filter Pills */}
            <div className="share-category-pills">
              {['All', 'Food', 'Product', 'Services'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`filter-pill ${selectedCategory === cat ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Items List */}
            <div className="share-items-list">
              {filteredShareItems.length > 0 ? (
                filteredShareItems.map((item) => (
                  <div key={item.id} className="share-item-picker-row">
                    <div className="picker-left">
                      <span className={`badge-pill badge-${item.category.toLowerCase()}`}>
                        {item.category}
                      </span>
                      <strong className="picker-title">{item.title}</strong>
                      <span className="picker-price">
                        <img src="/Icons/peso.svg" alt="₱" style={{ width: 16, height: 18, verticalAlign: 'middle', marginRight: 3 }} />
                        {String(item.price).replace(/₱/g, '')}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn-attach-item"
                      onClick={() => handleShareItem(item)}
                    >
                      Attach
                    </button>
                  </div>
                ))
              ) : (
                <div className="no-items-match">
                  No items found matching "{itemSearchQuery}".
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* â”€â”€ REPORT / BLOCK MODAL â”€â”€ */}
      {showReportModal && (
        <div className="modal-backdrop" onClick={() => setShowReportModal(false)}>
          <div className="report-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-top">
              <h3><img src="/Icons/report.svg" alt="" style={{ width: 24, height: 24, verticalAlign: 'middle', marginRight: 6 }} /> Report or Block User</h3>
              <button
                type="button"
                className="btn-close-modal"
                onClick={() => setShowReportModal(false)}
              >
                <img src="/Icons/close.svg" alt="Close" style={{ width: 20, height: 20 }} />
              </button>
            </div>
            <p className="modal-subtext">
              We review all reports to keep our community safe and respectful.
            </p>

            <div className="report-reasons-group">
              <label>
                <input type="radio" name="reason" defaultChecked /> Sexual content, harassment, or lewd remarks
              </label>
              <label>
                <input type="radio" name="reason" /> Fraud, counterfeit items, scam, or deceptive sales
              </label>
              <label>
                <input type="radio" name="reason" /> Doxxing, asking for personal phone, or financial/GCash details
              </label>
              <label>
                <input type="radio" name="reason" /> Cyber-bullying, defamation, slurs, or threats
              </label>
              <label>
                <input type="radio" name="reason" /> Spam, scam, or fraudulent behavior
              </label>
            </div>

            <div className="report-modal-buttons">
              <button
                type="button"
                className="btn-submit-report"
                onClick={() => {
                  setShowReportModal(false);
                  handleSkipToNext();
                }}
              >
                Block & Disconnect
              </button>
              <button
                type="button"
                className="btn-cancel-flat"
                onClick={() => setShowReportModal(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* â”€â”€ IN-CHAT ITEM PREVIEW MODAL (NEVER LEAVES CHAT) â”€â”€ */}
      {previewItem && (
        <div className="modal-backdrop" onClick={() => setPreviewItem(null)}>
          <div className="share-sheet-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-top">
              <h3><img src="/Icons/store.svg" alt="" style={{ width: 24, height: 24, verticalAlign: 'middle', marginRight: 6 }} /> {previewItem.shopName || "Grandma's Heritage Kitchen"}</h3>
              <button
                type="button"
                className="btn-close-modal"
                onClick={() => setPreviewItem(null)}
              >
                <img src="/Icons/close.svg" alt="Close" style={{ width: 20, height: 20 }} />
              </button>
            </div>
            <p className="modal-subtext" style={{ marginBottom: 12 }}>
              Shop Details (Chat room remains active in background)
            </p>

            <div style={{ background: '#F9F7F1', padding: 14, borderRadius: 12, border: '1px solid #ECE7D9' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className={`badge-pill badge-${previewItem.category?.toLowerCase() || 'food'}`}>
                  {previewItem.category}
                </span>
                <strong style={{ fontSize: '1.05rem', color: '#2E3825' }}>
                  <img src="/Icons/peso.svg" alt="₱" style={{ width: 16, height: 18, verticalAlign: 'middle', marginRight: 3 }} />
                  {String(previewItem.price).replace(/₱/g, '')}
                </strong>
              </div>

              <h4 style={{ margin: '6px 0', fontSize: '1.1rem', color: '#1F271B' }}>{previewItem.title}</h4>
              <p style={{ margin: '0 0 10px', fontSize: '0.88rem', color: '#57654F', lineHeight: 1.45 }}>
                {previewItem.description}
              </p>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                <span style={{ background: '#E8F5E9', color: '#1B5E20', fontSize: '0.72rem', fontWeight: 600, padding: '3px 8px', borderRadius: 6, border: '1px solid #C8E6C9' }}>
                  <img src="/Icons/report.svg" alt="" style={{ width: 18, height: 18, verticalAlign: 'middle', marginRight: 4 }} /> Verified Shop
                </span>
                <span style={{ background: '#FFF3E0', color: '#E65100', fontSize: '0.72rem', fontWeight: 600, padding: '3px 8px', borderRadius: 6, border: '1px solid #FFE0B2' }}>
                  <img src="/Icons/people.svg" alt="" style={{ width: 18, height: 18, verticalAlign: 'middle', marginRight: 4 }} /> {previewItem.sharedCount || '1.2k Shared by Community'}
                </span>
              </div>

              {previewItem.highlights && (
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {previewItem.highlights.map((h, i) => (
                    <span key={i} className="highlight-tag">
                      <img src="/Icons/Check.svg" alt="" style={{ width: 16, height: 16, verticalAlign: 'middle', marginRight: 3 }} /> {h}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div style={{ marginTop: 16, display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn-cancel-flat"
                onClick={() => setPreviewItem(null)}
              >
                Close (Return to Chat)
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

function SharedItemCard({ item, isSelf, onPreview }) {
  if (!item) return null;

  const renderPrice = (priceStr) => {
    if (!priceStr) return '';
    const cleanPrice = String(priceStr).replace(/₱/g, '').trim();
    return (
      <>
        <img src="/Icons/peso.svg" alt="₱" style={{ width: 16, height: 18, verticalAlign: 'middle', marginRight: 3 }} />
        {cleanPrice}
      </>
    );
  };

  return (
    <div
      className={`shared-rich-card ${isSelf ? 'shared-rich-card--self' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        if (onPreview) {
          onPreview(item);
        } else if (item.targetRoute && typeof item.targetRoute === 'string') {
          const route = item.targetRoute.trim();
          if (route.startsWith('/') && !route.startsWith('//') && !route.toLowerCase().includes('javascript:')) {
            window.location.hash = route.startsWith('#') ? route : `#${route}`;
          }
        }
      }}
      style={{ cursor: 'pointer' }}
    >
      <div className="shared-rich-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span className={`badge-pill badge-${item.category?.toLowerCase() || 'food'}`}>
            {item.category}
          </span>
          {item.shopName && (
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#2E3825' }}>
              <img src="/Icons/store.svg" alt="" style={{ width: 18, height: 18, verticalAlign: 'middle', marginRight: 4 }} />
              {item.shopName}
            </span>
          )}
        </div>
        <span className="shared-rich-price">{renderPrice(item.price)}</span>
      </div>

      <h4 className="shared-rich-title" style={{ marginTop: 6 }}>{item.title}</h4>
      <p className="shared-rich-desc">{item.description}</p>

      {/* Verified & Shared by Community Badges */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '6px 0' }}>
        <span style={{ background: '#E8F5E9', color: '#1B5E20', fontSize: '0.68rem', fontWeight: 600, padding: '2px 7px', borderRadius: 5, border: '1px solid #C8E6C9' }}>
          <img src="/Icons/report.svg" alt="" style={{ width: 18, height: 18, verticalAlign: 'middle', marginRight: 4 }} /> Verified Shop
        </span>
        <span style={{ background: '#FFF3E0', color: '#E65100', fontSize: '0.68rem', fontWeight: 600, padding: '2px 7px', borderRadius: 5, border: '1px solid #FFE0B2' }}>
          <img src="/Icons/people.svg" alt="" style={{ width: 18, height: 18, verticalAlign: 'middle', marginRight: 4 }} /> {item.sharedCount || '1.2k Shared by Community'}
        </span>
      </div>

      {item.highlights && item.highlights.length > 0 && (
        <div className="shared-rich-highlights">
          {item.highlights.map((h, i) => (
            <span key={i} className="highlight-tag">
              <img src="/Icons/Check.svg" alt="" style={{ width: 16, height: 16, verticalAlign: 'middle', marginRight: 3 }} /> {h}
            </span>
          ))}
        </div>
      )}

      <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px dashed #E5DEC9', fontSize: '0.72rem', fontWeight: 700, color: '#2E3825', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span>Quick Preview Details (Stay in Chat)</span>
        <img src="/Icons/NortheastArrrow.svg" alt="↗" style={{ width: 18, height: 18, verticalAlign: 'middle', marginLeft: 4 }} />
      </div>
    </div>
  );
}

