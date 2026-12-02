import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

const ChatContext = createContext(null);
const STORAGE_KEY = 'minimal_site_shop_chats';
export const CHAT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function pruneExpired(list, now = Date.now()) {
  if (!Array.isArray(list)) return [];
  return list.filter((m) => {
    if (!m || !m.text) return false;
    const createdAt = Number(m.createdAt);
    if (!Number.isFinite(createdAt)) return false;
    return now - createdAt < CHAT_TTL_MS;
  });
}

function readChats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return pruneExpired(parsed);
  } catch {
    return [];
  }
}

export function ChatProvider({ children }) {
  const [messages, setMessages] = useState(readChats);

  // Persist pruned messages to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch (e) {
      console.warn('Failed to persist chat messages:', e);
    }
  }, [messages]);

  // Periodic 24-hour auto-cleanup every 60 seconds
  useEffect(() => {
    const interval = window.setInterval(() => {
      setMessages((prev) => {
        const cleaned = pruneExpired(prev);
        return cleaned.length === prev.length ? prev : cleaned;
      });
    }, 60 * 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Cross-tab sync
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) {
        setMessages(readChats());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const getConversation = useCallback(
    (shopId, clientId) => {
      if (!shopId) return [];
      const targetShop = String(shopId).toLowerCase();
      const targetClient = clientId ? String(clientId).toLowerCase() : null;
      return pruneExpired(messages).filter(
        (m) =>
          String(m.shopEmail || '').toLowerCase() === targetShop &&
          (!targetClient || String(m.clientEmail || '').toLowerCase() === targetClient),
      );
    },
    [messages],
  );

  const sendMessage = useCallback(
    ({ shopEmail, shopName, clientEmail, clientName, senderRole = 'client', text, orderRef = null }) => {
      if (!text || !text.trim() || !shopEmail || !clientEmail) return null;

      const now = Date.now();
      const newMsg = {
        id: `msg-${now}-${Math.random().toString(36).slice(2, 7)}`,
        shopEmail: String(shopEmail),
        shopName: shopName || 'Shop',
        clientEmail: String(clientEmail),
        clientName: clientName || (senderRole === 'client' ? 'Customer' : 'Shop'),
        senderRole,
        senderName: senderRole === 'client' ? (clientName || 'You') : `${shopName || 'Shop'}`,
        text: text.trim(),
        createdAt: now,
        timestamp: new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        date: 'Today',
        orderRef: orderRef || null,
      };

      setMessages((prev) => [...pruneExpired(prev, now), newMsg]);
      return newMsg;
    },
    [],
  );

  const clearConversation = useCallback((shopId, clientId) => {
    const targetShop = String(shopId || '').toLowerCase();
    const targetClient = clientId ? String(clientId).toLowerCase() : null;
    setMessages((prev) =>
      prev.filter(
        (m) =>
          !(
            String(m.shopEmail || '').toLowerCase() === targetShop &&
            (!targetClient || String(m.clientEmail || '').toLowerCase() === targetClient)
          ),
      ),
    );
  }, []);

  const value = useMemo(
    () => ({
      messages: pruneExpired(messages),
      getConversation,
      sendMessage,
      clearConversation,
    }),
    [messages, getConversation, sendMessage, clearConversation],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
}
