import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useOperations } from '../context/OperationsContext';
import { formatCurrency, mediaUrl } from '../utils/formatting';
import MenuOCRModal from './MenuOCRModal';
import BetaSampleBanner from '../components/BetaSampleBanner';
import '../components/DashboardShell.css';
import './OwnerShop.css';

const categoryOptions = {
  Food: ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Beverage', 'Appetizer', 'Group Share'],
  Services: ['Gym & Fitness', 'Studio', 'Spa and Salon', 'Online Coaching', 'Room Rentals', 'Staycation', 'Event Planning', 'Maintenance'],
  Product: ['Soap', 'Bag', 'Apparel', 'Snacks', 'Accessories', 'Home & Living', 'Other']
};

const emptyItem = {
  id: null, category: 'Food', subcategory: 'Breakfast', name: '', portionSize: '', ingredients: '', allergens: [], allergenNote: '',
  preparationTime: '', preparationUnit: 'min', serviceType: 'Gym & Fitness', duration: '', bookingRules: '', staffNote: '', stockQuantity: 0, stock_number: 0, price: '', image: '', images: []
};
const allergenOptions = ['Nuts', 'Dairy', 'Gluten'];

function readImages(files, setImages) {
  const selectedFiles = Array.from(files || []);
  if (!selectedFiles.length) return;
  Promise.all(selectedFiles.map((file) => new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  }))).then(setImages);
}

function Field({ label, children, wide = false }) {
  return <label className={wide ? 'shop-modal-field shop-modal-field-wide' : 'shop-modal-field'}><span>{label}</span>{children}</label>;
}

// Arrow Gallery Preview component for multi-image uploads
function ArrowGalleryPreview({ images = [], _onRemove }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  if (!images.length) return null;

  const goPrev = () => setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
  const goNext = () => setCurrentIndex((prev) => (prev + 1) % images.length);

  return (
    <div className="gallery-preview-wrapper">
      {/* Main preview area */}
      <div className="gallery-preview-main">
        <img
          src={mediaUrl(images[currentIndex])}
          alt={`Preview ${currentIndex + 1}`}
          className="gallery-preview-img"
          onClick={() => setLightboxOpen(true)}
          title="Click to enlarge"
        />
        <div className="gallery-preview-count">{currentIndex + 1} / {images.length}</div>

        {images.length > 1 && (
          <>
            <button type="button" className="gallery-arrow gallery-arrow-left" onClick={goPrev} aria-label="Previous image">
              ◀
            </button>
            <button type="button" className="gallery-arrow gallery-arrow-right" onClick={goNext} aria-label="Next image">
              ▶
            </button>
          </>
        )}
      </div>

      {/* 1:1 thumbnail strip */}
      {images.length > 1 && (
        <div className="gallery-thumbnails">
          {images.map((src, idx) => (
            <button
              key={idx}
              type="button"
              className={`gallery-thumb ${idx === currentIndex ? 'active' : ''}`}
              onClick={() => setCurrentIndex(idx)}
              aria-label={`View image ${idx + 1}`}
            >
              <img src={mediaUrl(src)} alt={`Thumbnail ${idx + 1}`} />
            </button>
          ))}
        </div>
      )}

      {/* Click-to-enlarge lightbox */}
      {lightboxOpen && (
        <div className="gallery-lightbox-backdrop" onClick={() => setLightboxOpen(false)}>
          <div className="gallery-lightbox" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="gallery-lightbox-close" onClick={() => setLightboxOpen(false)} aria-label="Close">×</button>
            {images.length > 1 && (
              <button type="button" className="gallery-lightbox-arrow left" onClick={goPrev}>◀</button>
            )}
            <img
              src={mediaUrl(images[currentIndex])}
              alt={`Enlarged view ${currentIndex + 1}`}
              className="gallery-lightbox-img"
            />
            {images.length > 1 && (
              <button type="button" className="gallery-lightbox-arrow right" onClick={goNext}>▶</button>
            )}
            <p className="gallery-lightbox-caption">{currentIndex + 1} of {images.length}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OwnerShop() {
  const { user, saveOffering, deleteOffering } = useAuth();
  const { getStock, setStock } = useOperations();
  const [item, setItem] = useState(emptyItem);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isOcrOpen, setIsOcrOpen] = useState(false);
  const [catalogFilter, setCatalogFilter] = useState('All');
  const offerings = (user?.shop?.offerings || []).filter((offering) => offering.active !== false);
  const businessCategory = user?.verification?.category || user?.shop?.category || 'Food';
  const canEditShop = true;
  const activeFilterCategory = catalogFilter === 'All' ? businessCategory : catalogFilter;
  const visibleOfferings = catalogFilter === 'All'
    ? offerings
    : offerings.filter((offering) => (offering.category || offering.type) === catalogFilter);
  const listingCategories = [...new Set([
    ...(categoryOptions[activeFilterCategory] || categoryOptions.Food),
    ...visibleOfferings.map((offering) => offering.subcategory).filter(Boolean)
  ])];

  const inferCategoryForSub = (sub) => {
    for (const [catKey, subs] of Object.entries(categoryOptions)) {
      if (subs.includes(sub)) return catKey;
    }
    return catalogFilter !== 'All' ? catalogFilter : businessCategory || 'Food';
  };

  const updateItem = (updates) => setItem((current) => ({ ...current, ...updates }));
  const openCreate = (subcategory, explicitCategory) => {
    const cat = explicitCategory || (subcategory ? inferCategoryForSub(subcategory) : activeFilterCategory) || 'Food';
    const sub = subcategory || (categoryOptions[cat] ? categoryOptions[cat][0] : 'Breakfast');
    setItem({ ...emptyItem, category: cat, subcategory: sub, serviceType: sub });
    setIsModalOpen(true);
  };
  const editItem = (selectedItem) => {
    const cat = selectedItem.category || selectedItem.type || businessCategory || 'Food';
    const sub = selectedItem.subcategory || (categoryOptions[cat] ? categoryOptions[cat][0] : 'Breakfast');
    setItem({ ...emptyItem, ...selectedItem, category: cat, subcategory: sub });
    setIsModalOpen(true);
  };
  const saveItem = (event) => {
    event.preventDefault();
    if (!item.name.trim() || item.price === '' || Number.isNaN(Number(item.price)) || Number(item.price) < 0) {
      alert('Please enter a valid item name and non-negative price.');
      return;
    }
    const cat = item.category || businessCategory || 'Food';
    const sub = item.subcategory || (categoryOptions[cat] ? categoryOptions[cat][0] : 'General');
    const savedItem = {
      ...item,
      category: cat,
      type: cat,
      subcategory: sub,
      stock_number: Number(item.stock_number ?? item.stockQuantity) || 0,
      id: item.id || crypto.randomUUID(),
      name: item.name.trim(),
    };
    saveOffering(savedItem);
    if (cat === 'Product') {
      const itemId = item.id || savedItem.id;
      if (itemId) setStock(user?.email || 'owner@example.com', itemId, savedItem.stock_number);
    }
    setItem(emptyItem);
    setIsModalOpen(false);
  };
  const toggleAllergen = (allergen) => updateItem({ allergens: item.allergens.includes(allergen) ? item.allergens.filter((value) => value !== allergen) : [...item.allergens, allergen] });

  const handleImportOCRItems = (items) => {
    items.forEach((newItem) => {
      saveOffering({
        ...newItem,
        id: crypto.randomUUID(),
        active: true,
        stock_number: 10,
        portionSize: '1-2',
        preparationTime: '15',
        preparationUnit: 'min',
      });
    });
  };

  return (
    <section className="dp-page">
      <header className="dp-page-header">
        <div>
          <p className="dp-eyebrow">Owner workspace</p>
          <h1>Shop</h1>
          <p>Build your catalog with category-specific details and keep displayed items up to date.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="dp-btn dp-btn-primary"
            style={{ padding: '9px 18px', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700 }}
            onClick={() => openCreate(listingCategories[0] || 'Breakfast')}
          >
            <span aria-hidden="true" style={{ fontSize: '1.1rem' }}>+</span> Add Item
          </button>
          <button
            type="button"
            className="dp-btn dp-btn-secondary"
            style={{ padding: '9px 16px', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            onClick={() => setIsOcrOpen(true)}
            title="Scan menu image or document with AI Vision OCR"
          >
            <span>✨</span> AI Menu Scanner (OCR)
          </button>
          <span className="dp-pill">{offerings.length} items</span>
        </div>
      </header>
      <div style={{ marginTop: 16 }}>
        <BetaSampleBanner />
      </div>
      <section style={{ marginTop: 12 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, marginBottom: 14, flexWrap: 'wrap' }}>
          <div><p className="dp-eyebrow">Shop dashboard</p><h2 style={{ margin: '4px 0 0', fontFamily: 'var(--ds-font-serif)', color: 'var(--ds-green)' }}>Active Listings</h2></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {['All', 'Food', 'Product', 'Services'].map((tab) => (
              <button
                key={tab}
                type="button"
                className={`dp-btn ${catalogFilter === tab ? 'dp-btn-primary' : 'dp-btn-secondary'}`}
                style={{ padding: '6px 12px', fontSize: '0.76rem' }}
                onClick={() => setCatalogFilter(tab)}
              >
                {tab}
              </button>
            ))}
            <span className="dp-pill">{visibleOfferings.length} active</span>
          </div>
        </div>

        {listingCategories.map((listingCategory) => {
          const categoryOfferings = visibleOfferings.filter((offering) => offering.subcategory === listingCategory);
          return (
              <section className="dp-listing-row" key={listingCategory}>
                <div className="dp-listing-row-header">
                  <div className="dp-listing-row-title">
                    <h3>{listingCategory}</h3>
                    <span className="dp-listing-count">{categoryOfferings.length} {categoryOfferings.length === 1 ? 'item' : 'items'}</span>
                  </div>
                  <button type="button" className="dp-btn dp-btn-primary" style={{ padding: '8px 14px', fontSize: '0.8rem' }} onClick={() => openCreate(listingCategory)}>
                    <span aria-hidden="true">+</span> Add Item
                  </button>
                </div>
                <div className="dp-shop-card-grid">
                {categoryOfferings.map((offering) => {
                  const allImages = Array.isArray(offering.images) && offering.images.length > 0
                    ? offering.images
                    : offering.image ? [offering.image] : [];

                  return (
                    <article className="dp-shop-item-card" key={offering.id}>
                      <div className="dp-shop-item-media">
                        {allImages.length > 2 ? (
                          <ArrowGalleryPreview images={allImages} />
                        ) : allImages.length > 0 ? (
                          <div style={{ display: 'flex', width: '100%', height: '100%', overflowX: 'auto', scrollSnapType: 'x mandatory', scrollbarWidth: 'none' }}>
                            {allImages.map((image, index) => (
                              <img style={{ flex: '0 0 100%', scrollSnapAlign: 'start', width: '100%', height: '100%', objectFit: 'cover' }} src={mediaUrl(image)} alt={`${offering.name} ${index + 1}`} key={index} />
                            ))}
                          </div>
                        ) : (
                          <div className="dp-media-placeholder" style={{ aspectRatio: '1/1' }}>
                            {offering.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>

                      <div className="dp-shop-item-body">
                        <div className="dp-shop-item-meta">
                          <span>{offering.category || offering.type}</span>
                          <span>{offering.subcategory || offering.serviceType || 'General'}</span>
                        </div>
                        <h2>{offering.name}</h2>
                        <p>{offering.description || offering.ingredients || offering.bookingRules || 'No description added.'}</p>
                        <strong>{offering.price ? formatCurrency(offering.price) : 'Price not set'}</strong>
                        {offering.category === 'Food' && <small>{offering.portionSize} persons · {offering.preparationTime} prep</small>}
                        {offering.category === 'Services' && <small>{offering.serviceType} · {offering.duration || 'Flexible'}{offering.stock_number ? ` · ${offering.stock_number} slots` : ''}</small>}
                        {offering.category === 'Product' && <small>{offering.stock_number ?? getStock(user.email, offering.id)} in stock</small>}
                        {offering.staffNote && (
                          <small style={{ display: 'block', marginTop: 4, color: '#57654F', fontStyle: 'italic' }}>
                            Note: {offering.staffNote}
                          </small>
                        )}
                        <div className="dp-shop-actions">
                          {canEditShop && <>
                            <button type="button" className="dp-btn dp-btn-secondary" style={{ flex: 1, padding: '8px 10px', fontSize: '0.76rem' }} onClick={() => editItem(offering)}>Edit</button>
                            <button type="button" className="dp-btn dp-delete-btn" style={{ flex: 1, padding: '8px 10px', fontSize: '0.76rem' }} onClick={() => deleteOffering(offering.id)}>Delete</button>
                          </>}
                        </div>
                      </div>
                    </article>
                  );
                })}
                <button type="button" className="dp-btn-ghost-add" style={{ minHeight: 200 }} onClick={() => openCreate(listingCategory)}>
                    <span className="dp-add-icon" aria-hidden="true">+</span>
                    <strong>Add {listingCategory}</strong>
                    <small>{categoryOfferings.length ? 'Add another item' : 'Start this category'}</small>
                  </button>
                </div>
              </section>
          );
        })}

        {!offerings.length && (
          <p className="dp-muted" style={{ textAlign: 'center', padding: 32 }}>
            No active listings yet. Use the buttons above to add your first item.
          </p>
        )}
      </section>

      {isModalOpen && <div className="shop-modal-backdrop" role="presentation"><form className="shop-modal" onSubmit={saveItem}>
        <div className="shop-modal-header"><div><p className="eyebrow">Catalog editor</p><h2>{item.id ? 'Edit item' : 'Add item'}</h2></div><button type="button" className="shop-modal-close" onClick={() => setIsModalOpen(false)} aria-label="Close item form">×</button></div>
        <div className="shop-modal-grid">
          <Field label="Category">
            <select
              value={item.category || 'Food'}
              onChange={(e) => {
                const newCat = e.target.value;
                const newSub = categoryOptions[newCat] ? categoryOptions[newCat][0] : 'General';
                updateItem({ category: newCat, subcategory: newSub, serviceType: newSub });
              }}
            >
              <option value="Food">Food &amp; Dining</option>
              <option value="Product">Products &amp; Retail</option>
              <option value="Services">Services &amp; Bookings</option>
            </select>
          </Field>
          <Field label="Subcategory / Section">
            <select
              value={item.subcategory || 'Breakfast'}
              onChange={(e) => updateItem({ subcategory: e.target.value, serviceType: e.target.value })}
            >
              {(categoryOptions[item.category || 'Food'] || ['General']).map((sub) => (
                <option key={sub} value={sub}>{sub}</option>
              ))}
            </select>
          </Field>
          <Field label="Item Name"><input value={item.name} onChange={(event) => updateItem({ name: event.target.value })} placeholder="Enter item name" required /></Field>
          <Field label="Price"><input type="number" min="0" step="0.01" inputMode="decimal" value={item.price} onChange={(event) => updateItem({ price: event.target.value })} placeholder="₱25.00" required /></Field>
          {item.category === 'Food' && <><Field label="Portion Size (number of persons)"><input type="number" min="1" value={item.portionSize} onChange={(event) => updateItem({ portionSize: event.target.value })} placeholder="2" /></Field><Field label="Preparation Time"><div className="preparation-time-field"><input type="number" min="0" value={item.preparationTime} onChange={(event) => updateItem({ preparationTime: event.target.value })} placeholder="30" /><select value={item.preparationUnit} onChange={(event) => updateItem({ preparationUnit: event.target.value })}><option value="min">min</option><option value="hrs">hrs</option></select></div></Field><Field label="Ingredients" wide><textarea value={item.ingredients} onChange={(event) => updateItem({ ingredients: event.target.value })} placeholder="List key ingredients" /></Field><Field label="Allergen Tagging (optional)" wide><div className="allergen-options">{allergenOptions.map((allergen) => <label key={allergen}><input type="checkbox" checked={item.allergens.includes(allergen)} onChange={() => toggleAllergen(allergen)} />{allergen}</label>)}</div><input value={item.allergenNote} onChange={(event) => updateItem({ allergenNote: event.target.value })} placeholder="Additional allergen details" /></Field></>}
          {item.category === 'Services' && <><Field label="Service Type"><select value={item.serviceType} onChange={(event) => updateItem({ serviceType: event.target.value, subcategory: event.target.value })}>{categoryOptions.Services.map((type) => <option key={type}>{type}</option>)}</select></Field><Field label="Duration (mins/hrs)"><input value={item.duration} onChange={(event) => updateItem({ duration: event.target.value })} placeholder="60 mins / Day Pass" /></Field><Field label="Available Slots / Capacity"><input type="number" min="0" value={item.stock_number} onChange={(event) => updateItem({ stock_number: event.target.value, stockQuantity: event.target.value })} placeholder="10" /></Field><Field label="Booking Rules & Client Notes" wide><textarea value={item.bookingRules} onChange={(event) => updateItem({ bookingRules: event.target.value })} placeholder="Arrival time, gear requirements, cancellation policy..." /></Field></>}
          {item.category === 'Product' && <><Field label="Product Sub-category"><select value={item.subcategory} onChange={(event) => updateItem({ subcategory: event.target.value })}>{categoryOptions.Product.map((subcategory) => <option key={subcategory}>{subcategory}</option>)}</select></Field><Field label="Stock Number"><input type="number" min="0" value={item.stock_number} onChange={(event) => updateItem({ stock_number: event.target.value, stockQuantity: event.target.value })} /></Field></>}
          <Field label="Private Staff Note (optional)" wide><textarea value={item.staffNote || ''} onChange={(event) => updateItem({ staffNote: event.target.value })} placeholder="Internal note for staff (e.g. Room 2 key, trainer assigned, prep reminder)" /></Field>

          {/* Arrow Gallery Preview in the modal form (>2 images) */}
          <Field label="Upload Images" wide>
            <small className="shop-image-guidance">
              Recommended: 1200 × 1200 px (1:1 square). Listings use a consistent square crop; keep the main subject centered.
            </small>
            <input
              type="file"
              accept="image/*"
              multiple
              required={!item.id && !item.image && !item.images?.length}
              onChange={(event) => readImages(event.target.files, (images) => updateItem({ images, image: images[0] }))}
            />
            {item.images?.length > 0 && (
              <div className="shop-modal-preview-gallery">
                <p className="gallery-preview-label">{item.images.length} image(s) selected</p>
                <ArrowGalleryPreview images={item.images} />
              </div>
            )}
          </Field>
        </div>
        <div className="shop-modal-actions"><button type="button" className="secondary-shop-button" onClick={() => setIsModalOpen(false)}>Cancel</button><button type="submit" className="operations-button">{item.id ? 'Save changes' : 'Create item'}</button></div>
      </form></div>}

      <MenuOCRModal
        isOpen={isOcrOpen}
        onClose={() => setIsOcrOpen(false)}
        onImportItems={handleImportOCRItems}
        defaultShopName={user?.shop?.name || user?.name || 'My Restaurant'}
      />
    </section>
  );
}
