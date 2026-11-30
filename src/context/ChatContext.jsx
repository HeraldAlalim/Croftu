import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

const ChatContext = createContext(null);
const STORAGE_KEY = 'minimal_site_shop_chats';

const INITIAL_CONVERSATIONS = [
  {
    id: 'msg-1',
    shopEmail: 'maria@grandmaskitchen.ph',
    clientEmail: 'alex@example.com',
    clientName: 'Alex Explorer',
    senderRole: 'client', // 'client' | 'staff' | 'owner'
    senderName: 'Alex Explorer',
    text: 'Hello Chef Maria! Is the Crispy Pork Belly available for pickup around 12:30 PM today?',
    timestamp: new Date(Date.now() - 3600000 * 2).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    date: 'Today',
    orderRef: 'ORD-2026-F92A',
  },
  {
    id: 'msg-2',
    shopEmail: 'maria@grandmaskitchen.ph',
    clientEmail: 'alex@example.com',
    clientName: 'Alex Explorer',
    senderRole: 'staff',
    senderName: "Grandma's Kitchen Staff",
    text: 'Good morning Alex! Yes, we have a fresh batch roasting right now in our convection ovens. It will be golden crisp and ready for you at 12:30 PM!',
    timestamp: new Date(Date.now() - 3600000 * 1.8).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    date: 'Today',
    orderRef: 'ORD-2026-F92A',
  },
  {
    id: 'msg-3',
    shopEmail: 'maria@grandmaskitchen.ph',
    clientEmail: 'alex@example.com',
    clientName: 'Alex Explorer',
    senderRole: 'client',
    senderName: 'Alex Explorer',
    text: 'Wonderful, thank you! I just submitted order #ORD-2026-F92A. Can I see the progress photos once prepared?',
    timestamp: new Date(Date.now() - 3600000 * 1.5).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    date: 'Today',
    orderRef: 'ORD-2026-F92A',
  },
  {
    id: 'msg-4',
    shopEmail: 'maria@grandmaskitchen.ph',
    clientEmail: 'alex@example.com',
    clientName: 'Alex Explorer',
    senderRole: 'owner',
    senderName: 'Chef Maria (Owner)',
    text: 'Of course! We just uploaded the plating photo to your live transaction tracking portal. You can view the file and certificate directly with order #ORD-2026-F92A.',
    timestamp: new Date(Date.now() - 3600000 * 0.5).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    date: 'Today',
    orderRef: 'ORD-2026-F92A',
  },
];

function readChats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_CONVERSATIONS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_CONVERSATIONS;
  } catch {
    return INITIAL_CONVERSATIONS;
  }
}

export function ChatProvider({ children }) {
  const [messages, setMessages] = useState(readChats);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch (e) {
      console.warn('Failed to persist chat messages:', e);
    }
  }, [messages]);

  const getConversation = useCallback(
    (shopEmail, clientEmail) => {
      if (!shopEmail) return [];
      return messages.filter(
        (m) =>
          m.shopEmail?.toLowerCase() === shopEmail.toLowerCase() &&
          (!clientEmail || m.clientEmail?.toLowerCase() === clientEmail.toLowerCase())
      );
    },
    [messages]
  );

  const sendMessage = useCallback(
    ({ shopEmail, shopName, clientEmail, clientName, senderRole = 'client', text, orderRef = null }) => {
      if (!text || !text.trim() || !shopEmail) return null;

      const newMsg = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        shopEmail,
        shopName: shopName || 'Shop',
        clientEmail: clientEmail || 'guest@client.local',
        clientName: clientName || (senderRole === 'client' ? 'Client' : 'Staff'),
        senderRole,
        senderName: senderRole === 'client' ? (clientName || 'You') : `${shopName || 'Shop'} Staff`,
        text: text.trim(),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        date: 'Today',
        orderRef: orderRef || null,
      };

      setMessages((prev) => [...prev, newMsg]);

      return newMsg;
    },
    []
  );

  const clearConversation = useCallback((shopEmail, clientEmail) => {
    setMessages((prev) =>
      prev.filter(
        (m) =>
          !(
            m.shopEmail?.toLowerCase() === shopEmail.toLowerCase() &&
            m.clientEmail?.toLowerCase() === clientEmail.toLowerCase()
          )
      )
    );
  }, []);

  const value = useMemo(
    () => ({
      messages,
      getConversation,
      sendMessage,
      clearConversation,
    }),
    [messages, getConversation, sendMessage, clearConversation]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return ctx;
}
