import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useOperations } from '../context/OperationsContext';
import { formatCurrency } from '../utils/formatting';
import BetaSampleBanner from '../components/BetaSampleBanner';
import './OwnerDashboard.css';

export default function OwnerDashboard() {
  const { user } = useAuth();
  const { orders = [], reservations = [], getStock } = useOperations();

  const offerings = useMemo(
    () => (user?.shop?.offerings || []).filter((item) => item.active !== false),
    [user?.shop?.offerings],
  );

  const stats = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'Completed');
    const totalRevenue = orders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const lowStockCount = offerings.filter((item) => {
      const qty = getStock ? getStock(item.id, item.stockQuantity ?? 0) : (item.stockQuantity ?? 0);
      return Number(qty) <= 5;
    }).length;

    return {
      activeOrders: activeOrders.length,
      totalOrders: orders.length,
      totalRevenue,
      reservationsCount: reservations.length,
      offeringsCount: offerings.length,
      lowStockCount,
    };
  }, [orders, reservations, offerings, getStock]);

  const recentOrders = useMemo(() => orders.slice(0, 5), [orders]);
  const shopName = user?.shop?.name || user?.name || 'Your Shop';
  const shopSlug = user?.shop?.slug || user?.username || user?.id || '';

  const quickActions = [
    { label: 'Staff POS', to: '/pos-staff', desc: 'Create and process in-store orders' },
    { label: 'Customer POS', to: '/pos-customer', desc: 'Self-service order & checkout view' },
    { label: 'Order Monitoring', to: '/order-monitoring', desc: 'Track live prep & pickup statuses' },
    { label: 'Reservation', to: '/pos-reservation', desc: 'Manage bookings & appointments' },
    { label: 'Calendar', to: '/calendar', desc: 'View daily schedule & slots' },
    { label: 'Inventory', to: '/ingredients', desc: 'Update stock levels & ingredients' },
    { label: 'Analytics', to: '/analytics', desc: 'Review sales & performance' },
    { label: 'Shop Catalog', to: '/owner/shop', desc: 'Add or edit menu & offerings' },
    ...(shopSlug
      ? [{ label: 'Public Storefront', to: `/shop/${encodeURIComponent(shopSlug)}`, desc: 'Preview customer-facing shop page' }]
      : []),
  ];

  return (
    <section className="owner-dash-page">
      <header className="owner-dash-header">
        <div>
          <p className="owner-dash-eyebrow">Daily Operations</p>
          <h1 className="owner-dash-title">{shopName}</h1>
        </div>
        <div className="owner-dash-header-actions">
          <Link to="/pos-staff" className="owner-dash-btn owner-dash-btn--primary">
            Open Staff POS
          </Link>
          <Link to="/owner/shop" className="owner-dash-btn">
            Manage Shop
          </Link>
        </div>
      </header>

      <BetaSampleBanner />

      {/* KPI Summary Row */}
      <div className="owner-dash-kpis">
        <div className="owner-dash-kpi">
          <span className="owner-dash-kpi-label">Active Orders</span>
          <strong className="owner-dash-kpi-value">{stats.activeOrders}</strong>
          <span className="owner-dash-kpi-sub">{stats.totalOrders} total orders</span>
        </div>
        <div className="owner-dash-kpi">
          <span className="owner-dash-kpi-label">Revenue</span>
          <strong className="owner-dash-kpi-value">{formatCurrency(stats.totalRevenue)}</strong>
          <span className="owner-dash-kpi-sub">Recorded in POS</span>
        </div>
        <div className="owner-dash-kpi">
          <span className="owner-dash-kpi-label">Reservations</span>
          <strong className="owner-dash-kpi-value">{stats.reservationsCount}</strong>
          <span className="owner-dash-kpi-sub">Scheduled bookings</span>
        </div>
        <div className="owner-dash-kpi">
          <span className="owner-dash-kpi-label">Catalog Items</span>
          <strong className="owner-dash-kpi-value">{stats.offeringsCount}</strong>
          <span className="owner-dash-kpi-sub">
            {stats.lowStockCount > 0 ? `${stats.lowStockCount} low stock` : 'Stock healthy'}
          </span>
        </div>
      </div>

      {/* Quick Operations Grid */}
      <div className="owner-dash-section">
        <h2 className="owner-dash-section-title">Quick Access</h2>
        <div className="owner-dash-grid">
          {quickActions.map((action) => (
            <Link key={action.to} to={action.to} className="owner-dash-card">
              <span className="owner-dash-card-title">{action.label}</span>
              <span className="owner-dash-card-desc">{action.desc}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent Orders */}
      <div className="owner-dash-section">
        <div className="owner-dash-section-head">
          <h2 className="owner-dash-section-title">Recent Orders</h2>
          <Link to="/order-monitoring" className="owner-dash-link">
            View all →
          </Link>
        </div>
        {recentOrders.length === 0 ? (
          <div className="owner-dash-empty">
            No orders recorded yet. Open <Link to="/pos-staff">Staff POS</Link> to create one.
          </div>
        ) : (
          <div className="owner-dash-orders">
            {recentOrders.map((order) => (
              <div key={order.id} className="owner-dash-order-row">
                <div>
                  <strong className="owner-dash-order-id">{order.id}</strong>
                  <span className="owner-dash-order-customer">
                    {order.customerName || 'Walk-in Customer'}
                  </span>
                </div>
                <div className="owner-dash-order-right">
                  <span className="owner-dash-order-status">{order.status}</span>
                  <strong className="owner-dash-order-total">
                    {formatCurrency(order.total || 0)}
                  </strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
