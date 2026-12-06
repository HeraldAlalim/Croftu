import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOperations } from '../context/OperationsContext';
import { useShopSettings } from '../context/ShopSettingsContext';
import DiscountVerificationModal from './DiscountVerificationModal';
import OrderMediaModal from '../components/OrderMediaModal';
import StaffPinPromptModal from '../components/StaffPinPromptModal';
import TransactionTracker from '../components/TransactionTracker';
import { formatCurrency, mediaUrl } from '../utils/formatting';
import '../components/DashboardShell.css';

const SUBCATEGORY_CATEGORY_MAP = {
  Breakfast: 'Food', Lunch: 'Food', Dinner: 'Food', Snack: 'Food', Beverage: 'Food', Appetizer: 'Food', 'Group Share': 'Food',
  Soap: 'Product', Bag: 'Product', Apparel: 'Product', Snacks: 'Product', Accessories: 'Product', 'Home & Living': 'Product',
  'Gym & Fitness': 'Services', Studio: 'Services', 'Spa and Salon': 'Services', 'Online Coaching': 'Services', 'Room Rentals': 'Services', Staycation: 'Services', 'Event Planning': 'Services', Maintenance: 'Services',
};

export default function Orders() {
  const { user, accounts = [], saveOffering } = useAuth();
  const { isPageLocked, unlockPageWithPin } = useShopSettings();
  const {
    orders = [],
    reservations = [],
    placeOrder,
    updateOrder,
    updateReservation,
    toggleOrderMediaVisibility,
  } = useOperations();
  const shop = user?.role === 'Owner'
    ? user
    : accounts.find((a) => a.role === 'Owner' && a.approvalStatus === 'approved') || user;
  const items = (shop?.shop?.offerings || []).filter((i) => i && typeof i === 'object' && i.active !== false);

  const [cart, setCart] = useState([]);
  const [selectedSection, setSelectedSection] = useState('All');
  const [notes, setNotes] = useState('');
  const [cashReceived, setCashReceived] = useState('');
  const [discount, setDiscount] = useState(null);
  const [showDiscount, setShowDiscount] = useState(false);
  const [message, setMessage] = useState('');
  const [selectedOrderForMedia, setSelectedOrderForMedia] = useState(null);
  const [previewTrackingOrder, setPreviewTrackingOrder] = useState(null);
  const [quickAddTarget, setQuickAddTarget] = useState(null);
  const [pendingQuickAddSection, setPendingQuickAddSection] = useState(null);
  const [quickAddForm, setQuickAddForm] = useState({ name: '', category: 'Food', subcategory: 'Lunch', price: '', image: '' });
  const subtotal = useMemo(() => cart.reduce((t, i) => t + (Number.parseFloat(i.price) || 0) * (i.quantity || 1), 0), [cart]);
  const discountAmount = discount ? subtotal * (discount.rate ?? 0.2) : 0;
  const total = Math.max(0, subtotal - discountAmount);
  const cashNum = Number.parseFloat(cashReceived) || 0;
  const change = Math.max(0, cashNum - total);

  const addItem = (item) => {
    if (!item) return;
    setCart((cur) => {
      const found = cur.find((e) => e.id === item.id);
      return found
        ? cur.map((e) => e.id === item.id ? { ...e, quantity: e.quantity + 1 } : e)
        : [...cur, { ...item, quantity: 1 }];
    });
  };

  const changeQuantity = (itemId, amount) => {
    setCart((cur) =>
      cur.map((i) => i.id === itemId ? { ...i, quantity: Math.max(0, i.quantity + amount) } : i)
         .filter((i) => i.quantity > 0)
    );
  };

  const setExactCash = () => setCashReceived(total.toFixed(2));

  const submitOrder = () => {
    setMessage('');
    if (!cart.length) { setMessage('Your cart is empty.'); return; }
    if (!shop) { setMessage('No active shop account found.'); return; }
    if (cashNum < total) { setMessage(`Insufficient cash (${formatCurrency(cashNum)}). Total: ${formatCurrency(total)}.`); return; }
    try {
      const result = placeOrder({
        customerEmail: user?.email || 'walkin@pos.local',
        shopId: shop?.email || user?.email || 'shop',
        items: cart, notes, discount, total, source: 'POS Staff',
        payment: { method: 'Cash', cashReceived: cashNum, change }
      });
      if (result?.error) { setMessage(result.error); }
      else {
        const orderId = result?.order?.id ? String(result.order.id).slice(0, 8) : 'POS';
        setMessage(`Success: Order ${orderId} completed successfully!`);
        setCart([]); setNotes(''); setCashReceived(''); setDiscount(null);
      }
    } catch (err) {
      setMessage('Failed to complete order: ' + (err?.message || 'Unexpected error.'));
    }
  };

  const sections = useMemo(() => {
    const groups = new Map();
    for (const item of items) {
      const label = item.subcategory || item.category || item.type || 'Other';
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(item);
    }
    return Array.from(groups.entries());
  }, [items]);

  const visibleSections = selectedSection === 'All'
    ? sections
    : sections.filter(([label]) => label === selectedSection);
  const openQuickAdd = (sectionLabel) => {
    const inferredCat = SUBCATEGORY_CATEGORY_MAP[sectionLabel] || 'Food';
    const nextForm = {
      name: '',
      category: inferredCat,
      subcategory: sectionLabel || 'General',
      price: '',
      image: '',
    };
    if (isPageLocked('catalog-add')) {
      setPendingQuickAddSection(nextForm);
      return;
    }
    setQuickAddForm(nextForm);
    setQuickAddTarget(sectionLabel || 'Catalog');
  };

  const handleQuickAddImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setQuickAddForm((f) => ({ ...f, image: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveQuickAdd = (e) => {
    e.preventDefault();
    if (!quickAddForm.name.trim() || quickAddForm.price === '' || Number(quickAddForm.price) < 0) return;
    if (saveOffering) {
      saveOffering({
        id: crypto.randomUUID(),
        name: quickAddForm.name.trim(),
        category: quickAddForm.category,
        type: quickAddForm.category,
        subcategory: quickAddForm.subcategory.trim() || 'General',
        serviceType: quickAddForm.subcategory.trim() || 'General',
        price: Number(quickAddForm.price),
        image: quickAddForm.image || '',
        images: quickAddForm.image ? [quickAddForm.image] : [],
        stock_number: 10,
        active: true,
      });
    }
    setQuickAddTarget(null);
    setMessage(`Success: Added "${quickAddForm.name.trim()}" to ${quickAddForm.subcategory}.`);
  };

  const shopEmail = shop?.email || user?.email;
  const shopOrders = (Array.isArray(orders) ? orders : []).filter((o) => o && o.shopId === shopEmail);
  const shopReservations = (reservations || []).filter((r) => r && r.shopId === shopEmail);

  return (
    <section className="dp-page">
      {/* ── Header ── */}
      <header className="dp-page-header">
        <div>
          <p className="dp-eyebrow">Daily Operations</p>
          <h1>Staff POS</h1>
        </div>
      </header>

      {message && <div className={`dp-alert ${message.startsWith('Success:') ? '' : 'error'}`}>{message}</div>}

      {/* ── POS layout ── */}
      <div className="dp-pos-layout">
        {/* Catalog organized by section */}
        <section className="dp-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
            <h2 className="dp-panel-title" style={{ margin: 0 }}>Catalog</h2>
            <button
              type="button"
              className="dp-btn dp-btn-secondary"
              style={{ padding: '5px 10px', fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              onClick={() => openQuickAdd(selectedSection !== 'All' ? selectedSection : 'Lunch')}
              title="Add new catalog item"
            >
              <Plus size={14} strokeWidth={2.4} />
              <span>Add</span>
            </button>
          </div>
          {sections.length > 1 && (
            <div className="dp-tabs" style={{ marginBottom: 14 }}>
              {['All', ...sections.map(([label]) => label)].map((label) => (
                <button
                  key={label}
                  type="button"
                  className={`dp-btn dp-btn-sm${selectedSection === label ? ' dp-btn-active' : ' dp-btn-secondary'}`}
                  style={{ padding: '6px 12px', fontSize: '0.76rem' }}
                  onClick={() => setSelectedSection(label)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {!items.length ? (
            <p className="dp-muted">No active listings available yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {visibleSections.map(([sectionLabel, sectionItems]) => (
                <div key={sectionLabel}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, paddingBottom: 4, borderBottom: '1px solid rgba(46, 56, 37, 0.1)' }}>
                    <h3 style={{ margin: 0, fontSize: '0.86rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ds-green, #2E3825)' }}>
                      {sectionLabel}
                    </h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--ds-ink-faint, #57654F)' }}>
                        {sectionItems.length}
                      </span>
                      <button
                        type="button"
                        className="dp-btn dp-btn-secondary"
                        style={{ padding: '3px 7px', borderRadius: 9999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                        onClick={() => openQuickAdd(sectionLabel)}
                        aria-label={`Add item to ${sectionLabel}`}
                        title={`Add item to ${sectionLabel}`}
                      >
                        <Plus size={13} strokeWidth={2.4} />
                      </button>
                    </div>
                  </div>
                  <div className="dp-pos-item-grid">
                    {sectionItems.map((item) => (
                      <button className="dp-pos-item-card" type="button" key={item.id} onClick={() => addItem(item)}>
                        <span className="dp-pos-item-thumb">
                          {item.image ? <img src={mediaUrl(item.image)} alt="" /> : (item.name || 'P').charAt(0).toUpperCase()}
                        </span>
                        <strong>{item.name}</strong>
                        <small>{item.category || item.type || sectionLabel}</small>
                        <b>{formatCurrency(item.price)}</b>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Sale panel */}
        <section className="dp-panel dp-checkout">
          <h2 className="dp-panel-title">Sale</h2>

          {cart.map((item) => (
            <div className="dp-cart-row" key={item.id}>
              <div>
                <strong>{item.name}</strong>
                <p>{formatCurrency(item.price)} × {item.quantity}</p>
              </div>
              <div className="dp-qty">
                <button type="button" onClick={() => changeQuantity(item.id, -1)} aria-label="Decrease">−</button>
                <span>{item.quantity}</span>
                <button type="button" onClick={() => changeQuantity(item.id, 1)} aria-label="Increase">+</button>
              </div>
            </div>
          ))}
          {!cart.length && <p className="dp-muted">Tap an item to start a sale.</p>}

          <button
            type="button"
            className={`dp-discount-btn${discount ? ' applied' : ''}`}
            onClick={() => setShowDiscount(true)}
          >
            {discount ? <><span className="ui-icon ui-icon-check" aria-hidden="true" /> {discount.label} discount applied</> : 'Discount'}
          </button>

          <div className="dp-totals">
            <span>Subtotal <b>{formatCurrency(subtotal)}</b></span>
            {discount && <span>Discount ({discount.label}, {Math.round((discount.rate ?? 0.2) * 10000) / 100}%) <b>−{formatCurrency(discountAmount)}</b></span>}
            <strong>Total <b>{formatCurrency(total)}</b></strong>
          </div>

          <div className="dp-field">
            <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', fontWeight: 700, color: 'var(--ds-ink-muted)' }}>
              <span>Cash Received</span>
              {total > 0 && <button type="button" className="dp-exact-btn" onClick={setExactCash}>Exact ({formatCurrency(total)})</button>}
            </span>
            <input
              type="number" min="0" step="0.01"
              value={cashReceived}
              onChange={(e) => setCashReceived(e.target.value)}
              placeholder="0.00"
            />
            <span className="dp-change-display">Change: {formatCurrency(change)}</span>
          </div>

          <div className="dp-field" style={{ marginTop: 10 }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ds-ink-muted)' }}>Order Notes</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Special instructions or prep notes"
            />
          </div>

          <button className="dp-complete-btn" type="button" disabled={!cart.length} onClick={submitOrder}>
            ORDER COMPLETE
          </button>
        </section>
      </div>

      {/* POS Staff Order Queue */}
      <section className="dp-panel" style={{ marginTop: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 className="dp-panel-title" style={{ margin: 0 }}>POS Staff Order Queue</h2>
          <span className="dp-pill success">{shopOrders.length} tracked</span>
        </div>
        {!shopOrders.length ? (
          <p className="dp-muted">No orders yet. Complete a checkout to track real-time orders.</p>
        ) : (
          shopOrders.map((order) => (
            <div className="dp-cart-row" key={order.id} style={{ alignItems: 'flex-start', padding: '14px 0', gap: 16 }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                  <strong style={{ color: 'var(--ds-ink)' }}>Order {String(order.id || '').slice(0, 8).toUpperCase()}</strong>
                  <span className={`dp-stage-pill ${order.status === 'Order Served' ? 'served' : order.status === 'Order Serving' ? 'serving' : 'cooking'}`}>
                    {order.status || 'Pending'}
                  </span>
                </div>
                <p style={{ margin: '4px 0', fontSize: '0.88rem', color: 'var(--ds-ink-muted)' }}>
                  {(order.items || []).map((i) => `${i.name} ×${i.quantity}`).join(', ') || 'No items'}
                </p>
                <small style={{ color: 'var(--ds-ink-faint)', fontSize: '0.76rem' }}>
                  Total: <b style={{ color: 'var(--ds-green)' }}>{formatCurrency(order.total)}</b>
                  {order.notes && ` · ${order.notes}`}
                </small>

                {/* Progress Media & Client Visibility Controls */}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                  <span
                    style={{
                      fontFamily: 'var(--font-ui)',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: '4px',
                      backgroundColor: 'rgba(46,56,37,0.08)',
                      color: 'var(--ds-ink)',
                    }}
                  >
                    <span className="ui-icon ui-icon-paperclip" aria-hidden="true" /> {order.attachments?.length || 0} file(s)
                  </span>

                  <span
                    style={{
                      fontFamily: 'var(--font-ui)',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '4px',
                      backgroundColor: order.clientVisibility !== false ? '#ECFDF5' : '#FEF3C7',
                      color: order.clientVisibility !== false ? '#065F46' : '#92400E',
                    }}
                  >
                    <span className={`ui-icon ${order.clientVisibility !== false ? 'ui-icon-people' : 'ui-icon-shield'}`} aria-hidden="true" /> {order.clientVisibility !== false ? 'Client Visible' : 'Internal Staff Only'}
                  </span>

                  <button
                    type="button"
                    style={{
                      border: '1px solid var(--color-food)',
                      background: 'none',
                      color: 'var(--color-food)',
                      borderRadius: '4px',
                      padding: '2px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                    onClick={() => setSelectedOrderForMedia(order)}
                  >
                    + Attach Progress Files
                  </button>

                  <button
                    type="button"
                    style={{
                      border: '1px solid rgba(46,56,37,0.2)',
                      background: 'none',
                      color: 'var(--ds-ink)',
                      borderRadius: '4px',
                      padding: '2px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                    onClick={() => toggleOrderMediaVisibility(order.id)}
                  >
                    {order.clientVisibility !== false ? 'Restrict to Staff' : 'Make Client Visible'}
                  </button>

                  <button
                    type="button"
                    style={{
                      border: '1px solid var(--color-forest)',
                      background: 'none',
                      color: 'var(--color-forest)',
                      borderRadius: '4px',
                      padding: '2px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                    onClick={() => setPreviewTrackingOrder(order.id)}
                  >
                    <span className="ui-icon ui-icon-search" aria-hidden="true" /> Preview Client View
                  </button>
                </div>
              </div>
              <div className="dp-tabs" style={{ margin: 0, gap: 6 }}>
                {['Order Cooking', 'Order Serving', 'Order Served'].map((status) => (
                  <button
                    key={status} type="button"
                    className={`dp-monitor-btn${order.status === status ? ' active' : ''}`}
                    style={{ padding: '6px 10px', fontSize: '0.74rem' }}
                    onClick={() => updateOrder(order.id, { status })}
                  >{status}</button>
                ))}
              </div>
            </div>
          ))
        )}
      </section>

      {/* Reservation queue */}
      <section className="dp-panel" style={{ marginTop: 24 }}>
        <h2 className="dp-panel-title">Reservation Queue</h2>
        {shopReservations.map((r) => (
          <div className="dp-cart-row" key={r.id}>
            <div>
              <strong style={{ color: 'var(--ds-ink)' }}>{r.date} at {r.time}</strong>
              <p>{r.partySize} guest(s) / {r.notes || 'No notes'}</p>
            </div>
            <div className="dp-tabs" style={{ margin: 0, gap: 6 }}>
              <span className="dp-pill">{r.status || 'Pending'}</span>
              <button type="button" className="dp-btn dp-btn-primary" style={{ padding: '6px 12px', fontSize: '0.76rem' }}
                onClick={() => updateReservation(r.id, { status: 'Confirmed' })}>Confirm</button>
              <button type="button" className="dp-btn dp-btn-secondary" style={{ padding: '6px 12px', fontSize: '0.76rem' }}
                onClick={() => updateReservation(r.id, { status: 'Declined' })}>Decline</button>
            </div>
          </div>
        ))}
        {!shopReservations.length && <p className="dp-muted">No reservations in queue.</p>}
      </section>

      {showDiscount && (
        <DiscountVerificationModal
          onClose={() => setShowDiscount(false)}
          onVerify={(v) => { setDiscount(v); setShowDiscount(false); }}
        />
      )}

      {/* Staff File Publishing Modal */}
      {selectedOrderForMedia && (
        <OrderMediaModal
          isOpen={true}
          order={selectedOrderForMedia}
          onClose={() => setSelectedOrderForMedia(null)}
        />
      )}

      {/* Preview Client Tracker Modal */}
      {previewTrackingOrder && (
        <TransactionTracker
          isModal={true}
          initialOrderId={previewTrackingOrder}
          onClose={() => setPreviewTrackingOrder(null)}
        />
      )}

      {pendingQuickAddSection && (
        <StaffPinPromptModal
          isOpen={true}
          title="Staff PIN Required to Add Item"
          description="Adding items to the POS catalog requires the 4–6 digit Staff PIN."
          onVerify={(pin) => {
            const ok = unlockPageWithPin('catalog-add', pin);
            if (ok) {
              setQuickAddForm(pendingQuickAddSection);
              setQuickAddTarget(pendingQuickAddSection.subcategory || 'Catalog');
              setPendingQuickAddSection(null);
            }
            return ok;
          }}
          onCancel={() => setPendingQuickAddSection(null)}
        />
      )}

      {quickAddTarget && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(28,34,24,.45)', display: 'grid', placeItems: 'center', padding: 20 }}
          role="presentation"
          onClick={() => setQuickAddTarget(null)}
        >
          <form
            className="dp-panel"
            style={{ width: 'min(420px, 100%)', display: 'grid', gap: 12 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveQuickAdd}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, color: 'var(--ds-green)', fontFamily: 'var(--ds-font-serif)' }}>
                Add Item — {quickAddForm.subcategory}
              </h3>
              <button type="button" className="dp-btn dp-btn-secondary" style={{ padding: '4px 10px' }} onClick={() => setQuickAddTarget(null)}>
                ×
              </button>
            </div>
            <label className="dp-field">
              <span>Item Name</span>
              <input
                value={quickAddForm.name}
                onChange={(e) => setQuickAddForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Enter item name"
                required
                autoFocus
              />
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label className="dp-field">
                <span>Category</span>
                <select
                  value={quickAddForm.category}
                  onChange={(e) => setQuickAddForm((f) => ({ ...f, category: e.target.value }))}
                >
                  <option value="Food">Food</option>
                  <option value="Product">Product</option>
                  <option value="Services">Services</option>
                </select>
              </label>
              <label className="dp-field">
                <span>Section</span>
                <input
                  value={quickAddForm.subcategory}
                  onChange={(e) => setQuickAddForm((f) => ({ ...f, subcategory: e.target.value }))}
                  required
                />
              </label>
            </div>
            <label className="dp-field">
              <span>Price (₱)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={quickAddForm.price}
                onChange={(e) => setQuickAddForm((f) => ({ ...f, price: e.target.value }))}
                placeholder="0.00"
                required
              />
            </label>
            <div className="dp-field">
              <span>Item Image (optional)</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleQuickAddImage}
              />
              {quickAddForm.image && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
                  <img
                    src={quickAddForm.image}
                    alt="Preview"
                    style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--ds-border, #d8dfd2)' }}
                  />
                  <button
                    type="button"
                    className="dp-btn dp-btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                    onClick={() => setQuickAddForm((f) => ({ ...f, image: '' }))}
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
              <button type="button" className="dp-btn dp-btn-secondary" onClick={() => setQuickAddTarget(null)}>
                Cancel
              </button>
              <button type="submit" className="dp-btn dp-btn-primary">
                Add to Catalog
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}