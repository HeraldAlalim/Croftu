import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useOperations } from '../context/OperationsContext';
import './Operations.css';

export default function Reservation() {
  const { user, accounts } = useAuth();
  const { reservations, createReservation } = useOperations();
  const owner = accounts.find((account) => account.role === 'Owner' && account.approvalStatus === 'approved') || user;
  const [form, setForm] = useState({ date: '', time: '', partySize: 1, notes: '' });
  const submit = (event) => { event.preventDefault(); createReservation({ customerEmail: user.email, shopId: owner?.email || 'general', ...form }); setForm({ date: '', time: '', partySize: 1, notes: '' }); };
  return <section className="operations-page"><header className="operations-header"><div><p className="eyebrow">Bookings</p><h1>Reservation</h1><p>Request an order or service slot with custom notes.</p></div><span className="status-pill success">Realtime calendar</span></header><div className="operations-grid"><form className="operations-panel operations-form" onSubmit={submit}><label>Date<input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} required /></label><label>Time<input type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} required /></label><label>Party or order size<input type="number" min="1" value={form.partySize} onChange={(event) => setForm({ ...form, partySize: event.target.value })} /></label><label>Custom notes<textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Accessibility, timing, or order details" /></label><button className="operations-button" type="submit">Request reservation</button></form><section className="operations-panel"><h2>My reservations</h2>{reservations.filter((reservation) => reservation.customerEmail === user?.email).map((reservation) => <div className="booking-row" key={reservation.id}><div><strong>{reservation.date} at {reservation.time}</strong><p>{reservation.notes || 'No notes'}</p></div><span className="status-pill">{reservation.status}</span></div>)}</section></div></section>;
}
