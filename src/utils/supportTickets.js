/**
 * Support Tickets Manager for Users, Shop Owners, and BOD / Moderators.
 */

const STORAGE_KEY = 'minimal_site_support_tickets';

const INITIAL_SAMPLE_TICKETS = [
  {
    id: 'TCK-2026-081',
    submitterName: 'Tasty Owner',
    submitterUsername: 'tasty.owner',
    submitterEmail: 'owner@example.com',
    submitterRole: 'Owner',
    shopName: 'Tasty Teasy Main Shop',
    zipCode: '1001',
    category: 'Verification & Shop Setup',
    subject: 'Verification documents submitted for shop approval',
    message: 'Hello moderators! We submitted our DTI permits and storefront photos for Tasty Teasy Main Shop. Could you please check if our verification is complete?',
    priority: 'High',
    status: 'Open', // 'Open' | 'In Progress' | 'Resolved'
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    attachments: [],
    replies: [
      {
        id: 'rep-1',
        senderName: 'BOD Review Team',
        senderRole: 'Dev',
        message: 'Thank you for submitting! Our verification team is reviewing your permits and shop details.',
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
    ],
  },
  {
    id: 'TCK-2026-079',
    submitterName: 'Mang Juan',
    submitterUsername: 'juan.bakes',
    submitterEmail: 'juan@bakery.ph',
    submitterRole: 'Owner',
    shopName: "Juan's Native Bakery",
    zipCode: '1004',
    category: 'Payment & Terminal Problem',
    subject: 'Need help updating customer terminal QR code',
    message: 'We added new pastry items in our catalog but our terminal QR display took a few moments to sync. Please confirm if terminal sync is running properly.',
    priority: 'Normal',
    status: 'In Progress',
    createdAt: new Date(Date.now() - 3600000 * 18).toISOString(),
    attachments: [],
    replies: [
      {
        id: 'rep-2',
        senderName: 'Moderator Admin',
        senderRole: 'Dev',
        message: 'Your terminal QR is now synced to the latest catalog release. Please test on POSCustomer.',
        createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
      },
    ],
  },
  {
    id: 'TCK-2026-062',
    submitterName: 'Tasty Customer',
    submitterUsername: 'tasty.user',
    submitterEmail: 'user@example.com',
    submitterRole: 'User',
    shopName: null,
    zipCode: '1001',
    category: 'Account Inquiry',
    subject: 'Question regarding order receipts retention',
    message: 'Do my past order milestones in the Transaction Tracker remain saved indefinitely across browser sessions?',
    priority: 'Normal',
    status: 'Resolved',
    createdAt: new Date(Date.now() - 3600000 * 50).toISOString(),
    attachments: [],
    replies: [
      {
        id: 'rep-3',
        senderName: 'BOD Support',
        senderRole: 'Dev',
        message: 'Yes! Order histories with tracking IDs ORD-2026-F92A and ORD-2026-B44E are safely persisted.',
        createdAt: new Date(Date.now() - 3600000 * 42).toISOString(),
      },
    ],
  },
];

export function getStoredTickets() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_SAMPLE_TICKETS));
      return INITIAL_SAMPLE_TICKETS;
    }
    return JSON.parse(raw);
  } catch {
    return INITIAL_SAMPLE_TICKETS;
  }
}

export function saveTicket(ticketData) {
  const list = getStoredTickets();
  const newTicket = {
    id: `TCK-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
    status: 'Open',
    createdAt: new Date().toISOString(),
    replies: [],
    attachments: [],
    ...ticketData,
  };
  const updated = [newTicket, ...list];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  window.dispatchEvent(new CustomEvent('support-ticket-updated', { detail: { ticket: newTicket } }));
  return newTicket;
}

export function updateTicketStatus(ticketId, newStatus) {
  const list = getStoredTickets();
  const updated = list.map((t) => (t.id === ticketId ? { ...t, status: newStatus } : t));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  window.dispatchEvent(new CustomEvent('support-ticket-updated', { detail: { ticketId, newStatus } }));
  return updated;
}

export function addTicketReply(ticketId, { senderName, senderRole = 'Dev', message }) {
  const list = getStoredTickets();
  const reply = {
    id: `rep-${Date.now()}`,
    senderName,
    senderRole,
    message,
    createdAt: new Date().toISOString(),
  };

  const updated = list.map((t) => {
    if (t.id === ticketId) {
      const nextReplies = [...(t.replies || []), reply];
      return {
        ...t,
        replies: nextReplies,
        status: t.status === 'Open' ? 'In Progress' : t.status,
      };
    }
    return t;
  });

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  window.dispatchEvent(new CustomEvent('support-ticket-updated', { detail: { ticketId, reply } }));
  return updated;
}
