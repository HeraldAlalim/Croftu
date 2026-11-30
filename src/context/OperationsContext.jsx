import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';

const OperationsContext = createContext(null);
const STORAGE_KEY = 'minimal_site_operations';
const CHANNEL_NAME = 'minimal_site_operations_sync';

const SAMPLE_ORDERS = [
  {
    id: 'ORD-2026-F92A',
    customerEmail: 'alex@example.com',
    customerName: 'Alex Explorer',
    shopId: 'maria@grandmaskitchen.ph',
    shopName: "Grandma's Heritage Kitchen",
    items: [
      { id: 'g-food-2', name: 'Crispy Pork Belly', price: 800, quantity: 2, subcategory: 'Lunch' },
      { id: 'g-food-5', name: 'Brewed Calamansi Drink', price: 800, quantity: 1, subcategory: 'Beverage' },
    ],
    notes: 'Please pack vinegar dip separately. Pickup schedule at 12:30 PM.',
    total: 2400,
    status: 'In Preparation', // 'Received' | 'In Preparation' | 'Quality Check' | 'Ready for Pickup' | 'Completed'
    payment: { method: 'Maya QR', status: 'Paid', transactionRef: 'TXN-984128' },
    createdAt: new Date(Date.now() - 3600000 * 2.5).toISOString(),
    clientVisibility: true, // Shop owner grants client access to media updates
    activityLogs: [
      {
        id: 'log-1',
        timestamp: '10:00 AM',
        date: 'Today',
        status: 'Received',
        text: 'Order received and confirmed by kitchen cashier. Kitchen ticket generated.',
        actor: 'Cashier Staff',
      },
      {
        id: 'log-2',
        timestamp: '10:15 AM',
        date: 'Today',
        status: 'In Preparation',
        text: 'Convection oven preheated. Selected organic pork belly slab enters 2nd phase slow-roast.',
        actor: 'Chef Maria Santos',
      },
      {
        id: 'log-3',
        timestamp: '10:45 AM',
        date: 'Today',
        status: 'In Preparation',
        text: 'Skin blister inspection passed. Progress photo captured and published to client portal.',
        actor: 'Sous Chef Marco',
      },
    ],
    attachments: [
      {
        id: 'att-1',
        name: 'Crispy Crackling Inspection',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800&auto=format&fit=crop&q=80',
        caption: 'Blistered crispy pork belly fresh from the convection oven — passed skin texture inspection.',
        uploadedAt: '10:46 AM',
        isPublicToClient: true,
      },
      {
        id: 'att-2',
        name: 'Official Store Receipt & Safety Certificate',
        type: 'document',
        url: '#',
        fileName: 'Invoice_ORD-2026-F92A.pdf',
        fileSize: '245 KB',
        caption: 'Certified food safety handling and official receipt.',
        uploadedAt: '10:05 AM',
        isPublicToClient: true,
      },
    ],
  },
  {
    id: 'ORD-2026-B44E',
    customerEmail: 'maria@example.com',
    customerName: 'Maria Crafts Lover',
    shopId: 'artisan@crafts.local',
    shopName: 'Artisan Crafts & Jewelry',
    items: [
      { id: 'art-1', name: 'Beaded Pearl Necklace', price: 800, quantity: 1, subcategory: 'Jewelry' },
    ],
    notes: 'Engrave small initial "M" on the clasp tag if possible.',
    total: 800,
    status: 'Quality Check',
    payment: { method: 'GCash', status: 'Paid', transactionRef: 'TXN-771920' },
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    clientVisibility: true,
    activityLogs: [
      {
        id: 'log-201',
        timestamp: '08:30 AM',
        date: 'Today',
        status: 'Received',
        text: 'Custom craft commission confirmed. Materials reserved from vault.',
        actor: 'Artisan Crafts Studio',
      },
      {
        id: 'log-202',
        timestamp: '09:45 AM',
        date: 'Today',
        status: 'In Preparation',
        text: 'Hand-stringing freshwater pearls with reinforced Japanese nylon silk thread.',
        actor: 'Master Jeweler Leo',
      },
      {
        id: 'log-203',
        timestamp: '11:20 AM',
        date: 'Today',
        status: 'Quality Check',
        text: 'Luster check and 14K gold-plated clasp tension test underway.',
        actor: 'QC Department',
      },
    ],
    attachments: [
      {
        id: 'att-201',
        name: 'Finished Pearl Necklace Inspection',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&auto=format&fit=crop&q=80',
        caption: 'Hand-knotted freshwater pearls under studio lighting.',
        uploadedAt: '11:22 AM',
        isPublicToClient: true,
      },
      {
        id: 'att-202',
        name: 'Luster and Clasp Verification Video',
        type: 'video',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        poster: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&auto=format&fit=crop&q=80',
        caption: '360° video demonstration of clasp durability and pearl sheen.',
        uploadedAt: '11:30 AM',
        isPublicToClient: true,
      },
    ],
  },
  {
    id: 'ORD-2026-S11X',
    customerEmail: 'david@example.com',
    customerName: 'David Sound',
    shopId: 'discovery@studio.local',
    shopName: 'Discovery Sound & Visuals',
    items: [
      { id: 'srv-1', name: 'Acoustic Sound Studio Session', price: 800, quantity: 2, subcategory: 'Recording' },
    ],
    notes: 'Vocal booth setup required for acoustic session.',
    total: 1600,
    status: 'Ready for Pickup',
    payment: { method: 'Credit Card', status: 'Paid', transactionRef: 'TXN-110294' },
    createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    clientVisibility: false, // Owner toggled media visibility OFF to demonstrate permission control!
    activityLogs: [
      {
        id: 'log-301',
        timestamp: 'Yesterday',
        date: 'Yesterday',
        status: 'Received',
        text: 'Studio booking confirmed and slot reserved.',
        actor: 'Studio Coordinator',
      },
      {
        id: 'log-302',
        timestamp: '08:00 AM',
        date: 'Today',
        status: 'Ready for Pickup',
        text: 'Microphones calibrated, pop filters mounted, and session engineers assigned.',
        actor: 'Lead Audio Engineer',
      },
    ],
    attachments: [
      {
        id: 'att-301',
        name: 'Studio Equipment Calibration Sheet',
        type: 'document',
        url: '#',
        fileName: 'Internal_Calibration_Log.pdf',
        fileSize: '410 KB',
        caption: 'Internal microphone pre-amp telemetry.',
        uploadedAt: '08:15 AM',
        isPublicToClient: false,
      },
    ],
  },
];
const SEED_ORDERS = import.meta.env.DEV ? SAMPLE_ORDERS : [];

const initialState = {
  inventory: {},
  orders: SEED_ORDERS,
  reservations: []
};

function sanitizeState(data) {
  const ordersList = data && Array.isArray(data.orders) ? data.orders : SEED_ORDERS;
  return {
    inventory: (data && typeof data.inventory === 'object' && data.inventory !== null && !Array.isArray(data.inventory)) ? data.inventory : {},
    orders: ordersList,
    reservations: (data && Array.isArray(data.reservations)) ? data.reservations : []
  };
}

function readState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return sanitizeState(raw ? JSON.parse(raw) : initialState);
  } catch {
    return initialState;
  }
}

function id() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function orderId(existingOrders = []) {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  let candidate = '';
  do {
    candidate = `ORD-${date}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  } while (existingOrders.some((order) => order?.id === candidate));
  return candidate;
}

export function OperationsProvider({ children }) {
  const [state, setState] = useState(readState);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  // Sync state changes to localStorage and BroadcastChannel safely outside setState
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('Failed to persist operations state to localStorage:', err);
    }

    try {
      if ('BroadcastChannel' in window) {
        const channel = new BroadcastChannel(CHANNEL_NAME);
        channel.postMessage({ source: 'local', state });
        channel.close();
      }
    } catch (err) {
      console.warn('Failed to broadcast operations sync:', err);
    }
  }, [state]);

  useEffect(() => {
    let channel = null;
    try {
      if ('BroadcastChannel' in window) {
        channel = new BroadcastChannel(CHANNEL_NAME);
      }
    } catch {
      channel = null;
    }

    const receive = (event) => {
      let incoming = event.data?.source === 'local' ? event.data.state : null;
      if (!incoming && event.key === STORAGE_KEY && event.newValue) {
        try {
          incoming = JSON.parse(event.newValue);
        } catch {
          incoming = null;
        }
      }
      if (incoming) {
        setState(sanitizeState(incoming));
        setLastSyncedAt(new Date().toISOString());
      }
    };

    channel?.addEventListener('message', receive);
    window.addEventListener('storage', receive);
    return () => {
      channel?.removeEventListener('message', receive);
      try {
        channel?.close();
      } catch {
        // ignore
      }
      window.removeEventListener('storage', receive);
    };
  }, []);

  const commit = useCallback((updater) => {
    setState((current) => {
      const prev = sanitizeState(current);
      const nextRaw = typeof updater === 'function' ? updater(prev) : updater;
      return sanitizeState(nextRaw);
    });
  }, []);

  useEffect(() => {
    const timers = (state.orders || [])
      .filter((order) => order?.status === 'Order Served' && order.servedAt)
      .map((order) => {
        const remaining = Math.max(0, new Date(order.servedAt).getTime() + 5 * 60 * 1000 - Date.now());
        return window.setTimeout(() => commit((current) => ({
          ...current,
          orders: current.orders.filter((candidate) => candidate?.id !== order.id)
        })), remaining);
      });
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [state.orders, commit]);

  const getStock = useCallback((shopId, itemId) => {
    return state?.inventory?.[`${shopId}:${itemId}`] ?? 0;
  }, [state.inventory]);

  const setStock = useCallback((shopId, itemId, quantity) => commit((current) => ({
    ...current,
    inventory: { ...(current.inventory || {}), [`${shopId}:${itemId}`]: Math.max(0, Number(quantity) || 0) }
  })), [commit]);

  const placeOrder = useCallback(({ customerEmail, customerName, shopId, shopName, items = [], notes = '', source = 'Customer', payment = null, discount = null, total = null }) => {
    const insufficient = source === 'POS Staff' ? null : items.find((item) => getStock(shopId, item.id) < item.quantity);
    if (insufficient) return { error: `${insufficient.name} does not have enough stock.` };
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const order = {
      id: orderId(state.orders),
      customerEmail: customerEmail || 'guest@customer.local',
      customerName: customerName || 'Valued Client',
      shopId: shopId || 'shop',
      shopName: shopName || 'Shop Merchant',
      items: Array.isArray(items) ? items : [],
      notes: notes || '',
      discount: discount || null,
      total: Number(total) || 0,
      payment: payment || null,
      status: 'In Preparation',
      createdAt: new Date().toISOString(),
      clientVisibility: true,
      activityLogs: [
        {
          id: `log-${Date.now()}`,
          timestamp: nowTime,
          date: 'Today',
          status: 'Received',
          text: `Transaction recorded via ${source || 'Online Portal'}. Kitchen and fulfillment queue alerted.`,
          actor: 'System Automated',
        },
      ],
      attachments: [],
    };
    commit((current) => ({
      ...current,
      orders: [...(current.orders || []), order],
      inventory: source === 'POS Staff' ? (current.inventory || {}) : items.reduce((inventory, item) => ({
        ...inventory,
        [`${shopId}:${item.id}`]: (inventory[`${shopId}:${item.id}`] ?? 0) - item.quantity
      }), current.inventory || {})
    }));
    return { order };
  }, [commit, getStock, state.orders]);

  const updateOrder = useCallback((orderId, updates) => commit((current) => ({
    ...current,
    orders: (current.orders || []).map((order) => {
      if (!order || order.id !== orderId) return order;
      const willBeServed = updates.status === 'Order Served' || updates.status === 'Completed';
      const statusChanged = updates.status && updates.status !== order.status;
      const newLogs = statusChanged
        ? [
            ...(order.activityLogs || []),
            {
              id: `log-${Date.now()}`,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              date: 'Today',
              status: updates.status,
              text: `Status updated to ${updates.status}.`,
              actor: updates.actor || 'Shop Staff',
            },
          ]
        : order.activityLogs;

      return {
        ...order,
        ...updates,
        activityLogs: newLogs,
        servedAt: willBeServed ? (order.servedAt || new Date().toISOString()) : null,
      };
    })
  })), [commit]);

  const attachOrderMedia = useCallback((orderId, mediaItem) => commit((current) => ({
    ...current,
    orders: (current.orders || []).map((order) => {
      if (!order || order.id !== orderId) return order;
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const newMedia = {
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        uploadedAt: nowStr,
        isPublicToClient: mediaItem.isPublicToClient !== false,
        ...mediaItem,
      };
      const newLog = {
        id: `log-${Date.now()}`,
        timestamp: nowStr,
        date: 'Today',
        status: order.status || 'In Preparation',
        text: `Attached progress file: ${mediaItem.name || 'Progress documentation'}${mediaItem.caption ? ` ("${mediaItem.caption}")` : ''}.`,
        actor: mediaItem.actor || 'Shop Staff',
      };
      return {
        ...order,
        attachments: [...(order.attachments || []), newMedia],
        activityLogs: [...(order.activityLogs || []), newLog],
      };
    }),
  })), [commit]);

  const addOrderMilestone = useCallback((orderId, { status, text, actor }) => commit((current) => ({
    ...current,
    orders: (current.orders || []).map((order) => {
      if (!order || order.id !== orderId) return order;
      const newLog = {
        id: `log-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        date: 'Today',
        status: status || order.status || 'In Preparation',
        text: text || `Status milestone updated to ${status || order.status}.`,
        actor: actor || 'Shop Staff',
      };
      return {
        ...order,
        status: status || order.status,
        activityLogs: [...(order.activityLogs || []), newLog],
      };
    }),
  })), [commit]);

  const toggleOrderMediaVisibility = useCallback((orderId, isVisible) => commit((current) => ({
    ...current,
    orders: (current.orders || []).map((order) => {
      if (!order || order.id !== orderId) return order;
      return {
        ...order,
        clientVisibility: isVisible !== undefined ? isVisible : !order.clientVisibility,
      };
    }),
  })), [commit]);

  const createReservation = useCallback((reservation) => commit((current) => ({
    ...current,
    reservations: [...(current.reservations || []), { ...reservation, id: id(), orderId: reservation.orderId || id(), status: 'Requested', createdAt: new Date().toISOString() }]
  })), [commit]);

  const updateReservation = useCallback((reservationId, updates) => commit((current) => ({
    ...current,
    reservations: (current.reservations || []).map((reservation) => reservation && reservation.id === reservationId ? { ...reservation, ...updates } : reservation)
  })), [commit]);

  const value = useMemo(() => ({
    ...state,
    lastSyncedAt,
    getStock,
    setStock,
    placeOrder,
    updateOrder,
    attachOrderMedia,
    addOrderMilestone,
    toggleOrderMediaVisibility,
    createReservation,
    updateReservation
  }), [
    state,
    lastSyncedAt,
    getStock,
    setStock,
    placeOrder,
    updateOrder,
    attachOrderMedia,
    addOrderMilestone,
    toggleOrderMediaVisibility,
    createReservation,
    updateReservation
  ]);

  return <OperationsContext.Provider value={value}>{children}</OperationsContext.Provider>;
}

export function useOperations() {
  const context = useContext(OperationsContext);
  if (!context) throw new Error('useOperations must be used within an OperationsProvider');
  return context;
}
