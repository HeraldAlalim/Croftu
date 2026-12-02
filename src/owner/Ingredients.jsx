import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import './OwnerShop.css';

const NOTE_TYPES = [
  'Supplies & Consumables',
  'Equipment & Gear',
  'Facility / Studio Note',
  'Ingredient',
];

const emptyEntry = { name: '', category: 'Supplies & Consumables', stock_number: 0, note: '' };

export default function Ingredients() {
  const { user, updateCurrentUser } = useAuth();
  const [entry, setEntry] = useState(emptyEntry);
  const [typeFilter, setTypeFilter] = useState('All');
  const entries = user?.shop?.ingredients || [];
  const canEdit =
    user?.approvalStatus === 'approved' ||
    user?.applicationStatus === 'APPROVED' ||
    user?.applicationStatus === 'ACCEPTED';

  const saveEntry = (event) => {
    event.preventDefault();
    if (!canEdit || !entry.name.trim()) return;
    const saved = {
      ...entry,
      name: entry.name.trim(),
      category: entry.category || 'Supplies & Consumables',
      stock_number: Math.max(0, Number(entry.stock_number) || 0),
      id: entry.id || crypto.randomUUID(),
    };
    const next = entries.some((item) => item.id === saved.id)
      ? entries.map((item) => (item.id === saved.id ? saved : item))
      : [...entries, saved];
    updateCurrentUser({ shop: { ...user.shop, ingredients: next } });
    setEntry(emptyEntry);
  };

  const editEntry = (item) => setEntry({ ...emptyEntry, ...item });
  const removeEntry = (id) =>
    updateCurrentUser({ shop: { ...user.shop, ingredients: entries.filter((item) => item.id !== id) } });

  const visibleEntries = typeFilter === 'All'
    ? entries
    : entries.filter((item) => (item.category || 'Ingredient') === typeFilter);

  return (
    <section className="owner-shop-page">
      <header className="owner-page-header shop-page-header">
        <div>
          <p className="eyebrow">Owner workspace</p>
          <h1>Inventory &amp; Notes</h1>
          <p>Organize gym/studio equipment, supplies, ingredients, and private staff notes separately from your public catalog.</p>
        </div>
        <span className="shop-item-count">{entries.length} tracked</span>
      </header>

      {!canEdit && (
        <div className="shop-edit-locked">
          Inventory &amp; note editing is locked until your owner application is approved.
        </div>
      )}

      <section className="operations-panel">
        <form className="shop-modal-grid" onSubmit={saveEntry}>
          <Field label="Item / Note Title">
            <input
              value={entry.name}
              onChange={(event) => setEntry({ ...entry, name: event.target.value })}
              placeholder="e.g. Yoga Mats, Treadmill #2, Espresso Beans"
              required
            />
          </Field>
          <Field label="Type">
            <select
              value={entry.category}
              onChange={(event) => setEntry({ ...entry, category: event.target.value })}
            >
              {NOTE_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Quantity / Slots (optional)">
            <input
              type="number"
              min="0"
              value={entry.stock_number}
              onChange={(event) => setEntry({ ...entry, stock_number: event.target.value })}
            />
          </Field>
          <Field label="Staff / Operations Note" wide>
            <textarea
              value={entry.note}
              onChange={(event) => setEntry({ ...entry, note: event.target.value })}
              placeholder="Maintenance schedule, supplier info, room checklist, or prep notes"
            />
          </Field>
          <button className="operations-button" type="submit" disabled={!canEdit}>
            {entry.id ? 'Save entry' : 'Add entry'}
          </button>
        </form>
      </section>

      <section className="active-listings-section">
        <div className="offerings-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <p className="eyebrow">Operations Notebook</p>
            <h2>Tracked Items &amp; Notes</h2>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['All', ...NOTE_TYPES].map((tab) => (
              <button
                key={tab}
                type="button"
                className={typeFilter === tab ? 'operations-button' : 'secondary-shop-button'}
                style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                onClick={() => setTypeFilter(tab)}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {visibleEntries.length ? (
          <div className="shop-card-grid">
            {visibleEntries.map((item) => (
              <article className="shop-item-card" key={item.id}>
                <div className="shop-item-content">
                  <div className="shop-item-meta">
                    <span>{item.category || 'Ingredient'}</span>
                  </div>
                  <h2>{item.name}</h2>
                  <strong>{item.stock_number} qty / slots</strong>
                  <p>{item.note || 'No staff note added.'}</p>
                  <div className="shop-item-actions">
                    <button type="button" onClick={() => editEntry(item)}>Edit</button>
                    <button type="button" className="delete-shop-button" onClick={() => removeEntry(item.id)}>Delete</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted">No items or notes in this category yet.</p>
        )}
      </section>
    </section>
  );
}

function Field({ label, children, wide = false }) {
  return (
    <label className={wide ? 'shop-modal-field shop-modal-field-wide' : 'shop-modal-field'}>
      <span>{label}</span>
      {children}
    </label>
  );
}
