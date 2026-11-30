import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useOperations } from '../context/OperationsContext';
import DiscountVerificationModal from './DiscountVerificationModal';
import { formatCurrency, mediaUrl } from '../utils/formatting';
import '../components/DashboardShell.css';

export default function POSCustomer() {
  const { user } = useAuth();
  const { placeOrder } = useOperations();
  const items = (user?.shop?.offerings || []).filter((i) => i.active !== false);
  const [cart, setCart] = useState([]);
  const [category, setCategory] = useState('All');
  const [discount, setDiscount] = useState(null);
  const [showDiscount, setShowDiscount] = useState(false);
  const [cashReceived, setCashReceived] = useState('');
  const [message, setMessage] = useState('');
  const categories = ['All', ...new Set(items.map((i) => i.subcategory || i.category || i.type).filter(Boolean))];
  const visibleItems = category === 'All' ? items : items.filter((i) => (i.subcategory || i.category || i.type) === category);
  const subtotal = useMemo(() => cart.reduce((t, i) => t + (Number.parseFloat(i.price) || 0) * i.quantity, 0), [cart]);
  const discountAmount = discount ? subtotal * (discount.rate ?? 0.2) : 0;
  const total = subtotal - discountAmount;
  const cashNum = Number.parseFloat(cashReceived) || 0;
  const change = Math.max(0, cashNum - total);
  const setExactCash = () => setCashReceived(total.toFixed(2));

  const addItem = (item) => setCart((cur) => {
    const found = cur.find((e) => e.id === item.id);
    return found ? cur.map((e) => e.id === item.id ? { ...e, quantity: e.quantity + 1 } : e) : [...cur, { ...item, quantity: 1 }];
  });

  const changeQuantity = (itemId, amount) => setCart((cur) =>
    cur.map((i) => i.id === itemId ? { ...i, quantity: Math.max(0, i.quantity + amount) } : i).filter((i) => i.quantity)
  );

  const submitOrder = () => {
    if (!cart.length) return;
    if (cashNum > 0 && cashNum < total) { setMessage(`Insufficient cash. Total: ₱${total.toFixed(2)}`); return; }
    try {
      const result = placeOrder({ customerEmail: user?.email || 'guest@customer.local', shopId: user?.email || 'shop', items: cart, discount, total, source: 'POS Customer' });
      if (result?.error) setMessage(result.error);
      else {
        const orderId = result?.order?.id ? String(result.order.id).slice(0, 8).toUpperCase() : 'ORD';
        setMessage(`Success: Order ${orderId} completed!`);
        setCart([]); setDiscount(null); setCashReceived('');
      }
    } catch (err) {
      setMessage('Failed: ' + (err?.message || 'Unexpected error'));
    }
  };

  return (
    <section className="dp-page">
      <header className="dp-page-header">
        <div>
          <p className="dp-eyebrow">POS Customer</p>
          <h1>Self Order</h1>
          <p>Select an active listing, review the total, and complete payment.</p>
        </div>
        <span className="dp-pill success">Live sync enabled</span>
      </header>

      {message && <div className={`dp-alert ${message.startsWith('Success:') ? '' : 'error'}`}>{message}</div>}

      <div className="dp-pos-layout">
        <section className="dp-panel">
          <h2 className="dp-panel-title">Select here</h2>
          <div className="dp-tabs">
            {categories.map((v) => (
              <button key={v} type="button"
                className={`dp-btn dp-btn-sm${category === v ? ' dp-btn-active' : ' dp-btn-secondary'}`}
                style={{ padding: '7px 12px', fontSize: '0.76rem' }}
                onClick={() => setCategory(v)}>{v}</button>
            ))}
          </div>
          <div className="dp-pos-item-grid">
            {visibleItems.map((item) => (
              <button className="dp-pos-item-card" type="button" onClick={() => addItem(item)} key={item.id}>
                <span className="dp-pos-item-thumb">
                  {item.image ? <img src={mediaUrl(item.image)} alt="" /> : item.name.charAt(0).toUpperCase()}
                </span>
                <strong>{item.name}</strong>
                <small>{item.subcategory || item.category || item.type}</small>
                <b>{formatCurrency(item.price)}</b>
              </button>
            ))}
            {!visibleItems.length && <p className="dp-muted">No active listings available.</p>}
          </div>
        </section>

        <section className="dp-panel dp-checkout">
          <h2 className="dp-panel-title">Sale</h2>
          {cart.map((item) => (
            <div className="dp-cart-row" key={item.id}>
              <div>
                <strong>{item.name}</strong>
                <p>{formatCurrency(item.price)} × {item.quantity}</p>
              </div>
              <div className="dp-qty">
                <button type="button" onClick={() => changeQuantity(item.id, -1)}>−</button>
                <span>{item.quantity}</span>
                <button type="button" onClick={() => changeQuantity(item.id, 1)}>+</button>
              </div>
            </div>
          ))}
          {!cart.length && <p className="dp-muted">Tap an item to start.</p>}
          <p className="dp-muted" style={{ marginTop: 8 }}>A unique order ID is generated when you place the order.</p>

          <button type="button" className={`dp-discount-btn${discount ? ' applied' : ''}`} onClick={() => setShowDiscount(true)}>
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

          <button className="dp-complete-btn" type="button" disabled={!cart.length} onClick={submitOrder}>
            ORDER COMPLETE
          </button>
        </section>
      </div>

      {showDiscount && (
        <DiscountVerificationModal
          onClose={() => setShowDiscount(false)}
          onVerify={(v) => { setDiscount(v); setShowDiscount(false); }}
        />
      )}
    </section>
  );
}
