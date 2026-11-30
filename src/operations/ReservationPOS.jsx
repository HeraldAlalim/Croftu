import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useOperations } from '../context/OperationsContext';
import { formatCurrency, mediaUrl } from '../utils/formatting';
import DiscountVerificationModal from './DiscountVerificationModal';
import '../components/DashboardShell.css';

const TIME_SLOTS = ['10:00 AM', '11:00 AM', '12:00 PM', '01:00 PM', '02:00 PM', '05:00 PM', '06:00 PM', '07:00 PM', '08:00 PM'];
const RESERVATION_STATUSES = ['Requested', 'Confirmed', 'Seated', 'Completed', 'Cancelled'];
const ORDER_STATUSES = ['Order Cooking', 'Order Serving', 'Order Served'];

export default function ReservationPOS() {
  const { user, accounts = [] } = useAuth();
  const { orders = [], reservations = [], createReservation, updateReservation, placeOrder, updateOrder } = useOperations();
  const shop = user?.role === 'Owner' ? user : accounts.find((a) => a.role === 'Owner' && a.approvalStatus === 'approved') || user;
  const items = (shop?.shop?.offerings || []).filter((i) => i.active !== false);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState('12:00 PM');
  const [contactName, setContactName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [partySize, setPartySize] = useState(2);
  const [notes, setNotes] = useState('');
  const [cart, setCart] = useState([]);
  const [category, setCategory] = useState('All');
  const [discount, setDiscount] = useState(null);
  const [showDiscount, setShowDiscount] = useState(false);
  const [message, setMessage] = useState('');
  const categories = ['All', ...new Set(items.map((i) => i.subcategory || i.category || i.type).filter(Boolean))];
  const visibleItems = category === 'All' ? items : items.filter((i) => (i.subcategory || i.category || i.type) === category);
  const subtotal = useMemo(() => cart.reduce((s, i) => s + (Number.parseFloat(i.price) || 0) * (i.quantity || 1), 0), [cart]);
  const discountAmount = discount ? subtotal * (discount.rate ?? 0.2) : 0;
  const total = Math.max(0, subtotal - discountAmount);
  const addItem = (item) => setCart((cur) => { const f = cur.find((e) => e.id === item.id); return f ? cur.map((e) => e.id === item.id ? { ...e, quantity: e.quantity + 1 } : e) : [...cur, { ...item, quantity: 1 }]; });
  const changeQuantity = (itemId, amount) => setCart((cur) => cur.map((i) => i.id === itemId ? { ...i, quantity: Math.max(0, i.quantity + amount) } : i).filter((i) => i.quantity > 0));

  const submitReservation = (event) => {
    event.preventDefault();
    if (!contactName.trim() || !mobileNumber.trim()) { setMessage('Guest name and mobile number are required.'); return; }
    try {
      const shopId = shop?.email || user?.email || 'shop';
      let orderId = null;
      if (cart.length) {
        const result = placeOrder({ customerEmail: `${contactName.trim().toLowerCase().replace(/\s+/g, '.')}@guest.local`, shopId, items: cart, notes: `Reservation for ${contactName.trim()} (${date} ${time}) - ${notes}`.trim(), source: 'POS Reservation', discount, total });
        if (result?.error) { setMessage(result.error); return; }
        orderId = result.order.id;
      }
      orderId ||= globalThis.crypto?.randomUUID?.() || `${Date.now()}`;
      createReservation({ orderId, customerEmail: `${contactName.trim().toLowerCase().replace(/\s+/g, '.')}@guest.local`, guestName: contactName.trim(), contactName: contactName.trim(), mobileNumber: mobileNumber.trim(), shopId, date, time, partySize: Number(partySize) || 1, notes: notes.trim(), items: cart, total });
      setMessage(`Success: Reservation booked — Order ${orderId.slice(0, 8).toUpperCase()}`);
      setCart([]); setContactName(''); setMobileNumber(''); setNotes(''); setPartySize(2); setDiscount(null);
    } catch (err) { setMessage(`Failed: ${err?.message || 'Unexpected error'}`); }
  };

  const shopId = shop?.email || user?.email || 'shop';
  const safeReservations = reservations.filter((r) => r && (user?.role === 'Dev' || r.shopId === shopId || r.shopId === 'shop'));
  const safeOrders = orders.filter((o) => o && (user?.role === 'Dev' || o.shopId === shopId || o.shopId === 'shop'));

  return (
    <section className="dp-page">
      <header className="dp-page-header">
        <div>
          <p className="dp-eyebrow">POS Reservation</p>
          <h1>Advance Reservation & Orders</h1>
          <p>Schedule reservations with guest contact details and optional pre-ordered items.</p>
        </div>
        <span className="dp-pill success">Live Sync Enabled</span>
      </header>

      {message && <div className={`dp-alert ${message.startsWith('Success:') ? '' : 'error'}`}>{message}</div>}

      <div className="dp-pos-layout">
        {/* Left: Item selection */}
        <section className="dp-panel">
          <h2 className="dp-panel-title">Select here</h2>
          <div className="dp-tabs">
            {categories.map((v) => (
              <button key={v} type="button"
                className={`dp-btn${category === v ? ' dp-btn-active' : ' dp-btn-secondary'}`}
                style={{ padding: '7px 12px', fontSize: '0.76rem' }}
                onClick={() => setCategory(v)}>{v}</button>
            ))}
          </div>
          <div className="dp-pos-item-grid">
            {visibleItems.map((item) => (
              <button className="dp-pos-item-card" type="button" onClick={() => addItem(item)} key={item.id}>
                <span className="dp-pos-item-thumb">
                  {item.image ? <img src={mediaUrl(item.image)} alt={item.name} /> : item.name.charAt(0).toUpperCase()}
                </span>
                <strong>{item.name}</strong>
                <small>{item.subcategory || item.category || item.type}</small>
                <b>{formatCurrency(item.price)}</b>
              </button>
            ))}
            {!visibleItems.length && <p className="dp-muted">No active listings available.</p>}
          </div>
        </section>

        {/* Right: Reservation Info + Sale */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Reservation Information */}
          <section className="dp-panel">
            <h2 className="dp-panel-title">Reservation Information</h2>
            <form id="reservation-form" onSubmit={submitReservation} className="dp-form">
              <div className="dp-form-grid">
                <div className="dp-field"><span>Date</span><input type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} required /></div>
                <div className="dp-field"><span>Time Slot</span><select value={time} onChange={(e) => setTime(e.target.value)}>{TIME_SLOTS.map((s) => <option key={s}>{s}</option>)}</select></div>
                <div className="dp-field"><span>Guest Name</span><input value={contactName} onChange={(e) => setContactName(e.target.value)} required /></div>
                <div className="dp-field"><span>Mobile Number</span><input value={mobileNumber} onChange={(e) => setMobileNumber(e.target.value)} placeholder="0917 123 4567" required /></div>
                <div className="dp-field"><span>Guest Count</span><input type="number" min="1" max="50" value={partySize} onChange={(e) => setPartySize(e.target.value)} required /></div>
                <div className="dp-field" style={{ gridColumn: '1 / -1' }}><span>Special Notes / Requests</span><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Allergy notes, seating preference, occasion…" /></div>
              </div>
            </form>
          </section>

          {/* Sale panel */}
          <section className="dp-panel">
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
            {!cart.length && <p className="dp-muted">Select items from the left panel.</p>}

            {cart.length > 0 && (
              <>
                <button type="button" className={`dp-discount-btn${discount ? ' applied' : ''}`} onClick={() => setShowDiscount(true)}>
                  {discount ? <><span className="ui-icon ui-icon-check" aria-hidden="true" /> {discount.label} discount applied</> : 'Discount'}
                </button>
                <div className="dp-totals">
                  <span>Subtotal <b>{formatCurrency(subtotal)}</b></span>
                  {discount && <span>Discount ({discount.label}, {Math.round((discount.rate ?? 0.2) * 10000) / 100}%) <b>−{formatCurrency(discountAmount)}</b></span>}
                  <strong>Total <b>{formatCurrency(total)}</b></strong>
                </div>
              </>
            )}

            <button className="dp-complete-btn" type="submit" form="reservation-form" onClick={submitReservation}>
              ORDER COMPLETE
            </button>
          </section>
        </div>
      </div>

      {/* Reservation Queue */}
      <section className="dp-panel" style={{ marginTop: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 className="dp-panel-title" style={{ margin: 0 }}>POS Staff Order Queue</h2>
          <span className="dp-pill">{safeReservations.length} Booking(s)</span>
        </div>
        {safeReservations.map((r) => (
          <div className="dp-reservation-card" key={r.id} style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <strong>{r.guestName || r.contactName || 'Guest'}</strong>
              <span className="dp-order-badge">Order {String(r.orderId || r.id).slice(0, 8).toUpperCase()}</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: '0.82rem', color: 'var(--ds-ink-muted)' }}>
              <span>{r.date} {r.time}</span>
              <span>{r.partySize} guest(s)</span>
              <span>{r.mobileNumber}</span>
            </div>
            <select value={r.status || 'Requested'} onChange={(e) => updateReservation(r.id, { status: e.target.value })}>
              {RESERVATION_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        ))}
        {!safeReservations.length && <p className="dp-muted">No reservations yet.</p>}
      </section>

      {/* Live Order Tracking */}
      <section className="dp-panel" style={{ marginTop: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <h2 className="dp-panel-title" style={{ margin: 0 }}>Live Order Tracking</h2>
          <span className="dp-pill success">{safeOrders.length} Order(s)</span>
        </div>
        {safeOrders.map((order) => (
          <div key={order.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, padding: '12px 0', borderBottom: '1px solid var(--ds-cream-border)', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: '0.95rem', color: 'var(--ds-ink)' }}>Order {String(order.id).slice(0, 8).toUpperCase()}</h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ds-ink-muted)' }}>{(order.items || []).map((i) => `${i.quantity || 1}× ${i.name}`).join(', ')}</p>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {ORDER_STATUSES.map((status) => (
                <button key={status} type="button"
                  className={`dp-monitor-btn${order.status === status ? ' active' : ''}`}
                  style={{ padding: '6px 10px', fontSize: '0.74rem' }}
                  onClick={() => updateOrder(order.id, { status })}>{status}</button>
              ))}
            </div>
          </div>
        ))}
        {!safeOrders.length && <p className="dp-muted">No orders tracked yet.</p>}
      </section>

      {showDiscount && (
        <DiscountVerificationModal onClose={() => setShowDiscount(false)} onVerify={(v) => { setDiscount(v); setShowDiscount(false); }} />
      )}
    </section>
  );
}
