import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useOperations } from '../context/OperationsContext';
import '../components/DashboardShell.css';

function monthDays(monthDate) {
  const count = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
  return Array.from({ length: count }, (_, i) => new Date(monthDate.getFullYear(), monthDate.getMonth(), i + 1));
}

export default function Calendar() {
  const { user } = useAuth();
  const { reservations = [], lastSyncedAt } = useOperations();
  const [monthDate, setMonthDate] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedReservation, setSelectedReservation] = useState(null);
  const days = useMemo(() => monthDays(monthDate), [monthDate]);
  const bookings = reservations.filter((r) => r.shopId === user?.email || r.shopId === 'shop');
  const monthLabel = monthDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <section className="dp-page">
      <header className="dp-page-header">
        <div>
          <p className="dp-eyebrow">Scheduling</p>
          <h1>Calendar</h1>
          <p>Track reservations and order slots in a shared live view.</p>
        </div>
        <span className="dp-pill success">{lastSyncedAt ? 'Synced just now' : 'Connected'}</span>
      </header>

      <section className="dp-panel">
        {/* Month navigation */}
        <div className="dp-calendar-toolbar">
          <button
            type="button"
            className="dp-btn dp-btn-secondary"
            style={{ padding: '8px 14px' }}
            onClick={() => setMonthDate((cur) => new Date(cur.getFullYear(), cur.getMonth() - 1, 1))}
          >◀</button>
          <span className="dp-calendar-month">{monthLabel}</span>
          <button
            type="button"
            className="dp-btn dp-btn-secondary"
            style={{ padding: '8px 14px' }}
            onClick={() => setMonthDate((cur) => new Date(cur.getFullYear(), cur.getMonth() + 1, 1))}
          >▶</button>
        </div>

        {/* Day-of-week headers */}
        <div className="dp-calendar-grid" style={{ marginBottom: 6 }}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} style={{ padding: '6px 8px', fontSize: '0.7rem', fontWeight: 800, color: 'var(--ds-ink-faint)', textTransform: 'uppercase', textAlign: 'center', letterSpacing: '0.06em' }}>{d}</div>
          ))}
        </div>

        {/* Offset empty cells for first week */}
        <div className="dp-calendar-grid">
          {Array.from({ length: days[0].getDay() }, (_, i) => (
            <div key={`empty-${i}`} className="dp-calendar-day" style={{ background: 'transparent', border: '1.5px dashed var(--ds-cream-border)', opacity: 0.4 }} />
          ))}
          {days.map((day) => {
            const date = day.toISOString().slice(0, 10);
            const dayBookings = bookings.filter((b) => b.date === date);
            return (
              <div className="dp-calendar-day" key={date}>
                <strong>{day.getDate()}</strong>
                {dayBookings.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className="dp-calendar-booking"
                    style={{ width: '100%', border: 'none', cursor: 'pointer', textAlign: 'left' }}
                    onClick={() => setSelectedReservation(b)}
                  >
                    {b.time} — {b.guestName || b.contactName}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      {/* Reservation detail modal */}
      {selectedReservation && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(28,34,24,.5)', display: 'grid', placeItems: 'center', padding: 20 }}
          role="presentation"
          onClick={() => setSelectedReservation(null)}
        >
          <div
            className="dp-panel"
            style={{ width: 'min(440px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 style={{ margin: 0, fontFamily: 'var(--ds-font-serif)', color: 'var(--ds-green)' }}>Reservation Details</h2>
              <button type="button" className="dp-btn dp-btn-secondary" style={{ padding: '6px 12px' }} onClick={() => setSelectedReservation(null)}>Close</button>
            </div>
            <div style={{ display: 'grid', gap: 10, fontSize: '0.88rem', color: 'var(--ds-ink-muted)' }}>
              <p><strong style={{ color: 'var(--ds-ink)' }}>Order ID:</strong> {selectedReservation.orderId || selectedReservation.id}</p>
              <p><strong style={{ color: 'var(--ds-ink)' }}>Guest:</strong> {selectedReservation.guestName || selectedReservation.contactName}</p>
              <p><strong style={{ color: 'var(--ds-ink)' }}>Mobile:</strong> {selectedReservation.mobileNumber}</p>
              <p><strong style={{ color: 'var(--ds-ink)' }}>Date & Time:</strong> {selectedReservation.date} at {selectedReservation.time}</p>
              <p><strong style={{ color: 'var(--ds-ink)' }}>Guests:</strong> {selectedReservation.partySize}</p>
              <p><strong style={{ color: 'var(--ds-ink)' }}>Notes:</strong> {selectedReservation.notes || 'None'}</p>
              <p><strong style={{ color: 'var(--ds-ink)' }}>Items:</strong> {(selectedReservation.items || []).map((i) => `${i.quantity || 1}× ${i.name}`).join(', ') || 'None'}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
