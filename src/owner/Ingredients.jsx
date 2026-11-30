import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import './OwnerShop.css';

const emptyIngredient = { name: '', stock_number: 0, note: '' };

export default function Ingredients() {
  const { user, updateCurrentUser } = useAuth();
  const [ingredient, setIngredient] = useState(emptyIngredient);
  const ingredients = user?.shop?.ingredients || [];
  const canEdit = user?.approvalStatus === 'approved' || user?.applicationStatus === 'APPROVED' || user?.applicationStatus === 'ACCEPTED';
  const saveIngredient = (event) => {
    event.preventDefault();
    if (!canEdit || !ingredient.name.trim()) return;
    const saved = { ...ingredient, name: ingredient.name.trim(), stock_number: Math.max(0, Number(ingredient.stock_number) || 0), id: ingredient.id || crypto.randomUUID() };
    const next = ingredients.some((item) => item.id === saved.id) ? ingredients.map((item) => item.id === saved.id ? saved : item) : [...ingredients, saved];
    updateCurrentUser({ shop: { ...user.shop, ingredients: next } });
    setIngredient(emptyIngredient);
  };
  const editIngredient = (item) => setIngredient(item);
  const removeIngredient = (id) => updateCurrentUser({ shop: { ...user.shop, ingredients: ingredients.filter((item) => item.id !== id) } });
  return <section className="owner-shop-page"><header className="owner-page-header shop-page-header"><div><p className="eyebrow">Owner workspace</p><h1>Ingredients</h1><p>Keep private ingredient notes and stock counts separate from your public menu catalog.</p></div><span className="shop-item-count">{ingredients.length} tracked</span></header>{!canEdit && <div className="shop-edit-locked">Ingredient editing is locked until your owner application is approved.</div>}<section className="operations-panel"><form className="shop-modal-grid" onSubmit={saveIngredient}><Field label="Ingredient"><input value={ingredient.name} onChange={(event) => setIngredient({ ...ingredient, name: event.target.value })} required /></Field><Field label="Stock Number"><input type="number" min="0" value={ingredient.stock_number} onChange={(event) => setIngredient({ ...ingredient, stock_number: event.target.value })} required /></Field><Field label="Staff Note" wide><textarea value={ingredient.note} onChange={(event) => setIngredient({ ...ingredient, note: event.target.value })} placeholder="Supplier, storage, or preparation notes" /></Field><button className="operations-button" type="submit" disabled={!canEdit}>{ingredient.id ? 'Save ingredient' : 'Add ingredient'}</button></form></section><section className="active-listings-section"><div className="offerings-heading"><div><p className="eyebrow">Stock monitoring</p><h2>Tracked Ingredients</h2></div></div>{ingredients.length ? <div className="shop-card-grid">{ingredients.map((item) => <article className="shop-item-card" key={item.id}><div className="shop-item-content"><div className="shop-item-meta"><span>Ingredient</span></div><h2>{item.name}</h2><strong>{item.stock_number} in stock</strong><p>{item.note || 'No staff note added.'}</p><div className="shop-item-actions"><button type="button" onClick={() => editIngredient(item)}>Edit</button><button type="button" className="delete-shop-button" onClick={() => removeIngredient(item.id)}>Delete</button></div></div></article>)}</div> : <p className="muted">No ingredients tracked yet.</p>}</section></section>;
}

function Field({ label, children, wide = false }) { return <label className={wide ? 'shop-modal-field shop-modal-field-wide' : 'shop-modal-field'}><span>{label}</span>{children}</label>; }
