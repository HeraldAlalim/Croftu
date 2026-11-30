import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useOperations } from '../context/OperationsContext';
import { formatCurrency } from '../utils/formatting';
import '../components/DashboardShell.css';

export default function Analytics() {
  const { user } = useAuth();
  const { orders = [], reservations = [], getStock } = useOperations();
  const [category, setCategory] = useState('All');
  const safeOrders = (Array.isArray(orders) ? orders : []).filter((o) => o && o.shopId === user?.email);
  const safeReservations = (Array.isArray(reservations) ? reservations : []).filter((r) => r && r.shopId === user?.email);

  const categoryMatches = (item) => category === 'All' || (category === 'Products' ? item?.category === 'Product' : category === 'Services' ? item?.category === 'Services' || item?.category === 'Service' : item?.category === 'Food');
  const categoryOrders = safeOrders.filter((o) => category === 'All' || (o.items || []).some(categoryMatches));
  const revenue = categoryOrders.reduce((sum, order) => {
    const items = Array.isArray(order?.items) ? order.items : [];
    return sum + items.filter(categoryMatches).reduce((s, item) => s + (Number.parseFloat(item?.price) || 0) * (item?.quantity || 1), 0);
  }, 0);

  const lowStock = (user?.shop?.offerings || []).filter((item) => item && getStock(user?.email || '', item.id) <= 3);

  return (
    <section className="dp-page">
      <header className="dp-page-header">
        <div>
          <p className="dp-eyebrow">Business Intelligence</p>
          <h1>Analytics</h1>
          <p>Monitor income, sales activity, reservations, and low-stock alerts.</p>
        </div>
        <span className="dp-pill success">Live data</span>
      </header>

      {/* Category filter tabs */}
      <div className="dp-tabs" style={{ marginBottom: 24 }}>
        {['All', 'Food', 'Products', 'Services'].map((v) => (
          <button key={v} type="button"
            className={`dp-btn${category === v ? ' dp-btn-active' : ' dp-btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.8rem' }}
            onClick={() => setCategory(v)}>{v}</button>
        ))}
      </div>

      {/* Stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16, marginBottom: 24 }}>
        {[
          { label: 'Income', value: formatCurrency(revenue), sub: 'Tracked order revenue' },
          { label: 'Sales', value: categoryOrders.length, sub: 'Orders received' },
          { label: 'Reservations', value: safeReservations.length, sub: 'Requested slots' },
        ].map(({ label, value, sub }) => (
          <article key={label} className="dp-panel">
            <p className="dp-eyebrow" style={{ marginBottom: 8 }}>{label}</p>
            <div style={{ fontFamily: 'var(--ds-font-serif)', fontSize: '2.2rem', fontWeight: 800, color: 'var(--ds-green)', lineHeight: 1 }}>{value}</div>
            <p className="dp-muted" style={{ marginTop: 6 }}>{sub}</p>
          </article>
        ))}
      </div>

      {/* Low stock alerts */}
      <section className="dp-panel">
        <h2 className="dp-panel-title">Low Stock Alerts</h2>
        {!lowStock.length ? (
          <p className="dp-muted">All tracked items have healthy stock levels.</p>
        ) : (
          lowStock.map((item) => (
            <div className="dp-cart-row" key={item.id}>
              <div>
                <strong style={{ color: 'var(--ds-ink)' }}>{item.name}</strong>
                <p>Stock is running low</p>
              </div>
              <span className="dp-pill warning">Restock soon</span>
            </div>
          ))
        )}
      </section>
    </section>
  );
}
