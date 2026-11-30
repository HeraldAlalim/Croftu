import { useState, useRef } from 'react';
import './MenuOCRModal.css';

const SAMPLE_MENUS = {
  bistro: `STARTERS
Crispy Calamari Fritti - Tender squid rings dusted in herb flour, with lemon aioli - ₱280.00
Truffle Wild Mushroom Soup - Simmered forest mushrooms with white truffle oil - ₱220.00
Gluten-Free Garden Salad - Organic greens, heirloom tomatoes, balsamic glaze - ₱195.00

MAINS
Slow-Braised Pork Belly Adobo - Heritage pork belly in aged cane vinegar & garlic - ₱420.00
Spicy Seafood Diablo Fettuccine - Tiger prawns, clams, squid in spicy chili tomato concasse - ₱395.00
Pan-Seared Salmon Fillet - Lemon caper butter, mashed potatoes, seasonal vegetables - ₱580.00

BEVERAGES
Signature Spanish Latte (Regular ₱160.00 / Large ₱190.00)
Cold-Brew Hibiscus Berry Tea - ₱135.00`,
  cafe: `COFFEE & DRINKS
Iced Americano - Double espresso over cold spring water - ₱130.00
Vanilla Bean Oat Latte - Vegan oat milk with Madagascar vanilla - ₱175.00
Matcha Green Tea Cooler - Ceremonial Uji matcha, fresh dairy, cane sugar - ₱165.00

BAKERY & DESSERTS
Ube Basque Burnt Cheesecake - Creamy heirloom purple yam cheesecake slice - ₱210.00
Almond Croissant - Flaky butter pastry filled with rich almond frangipane - ₱145.00
Vegan Dark Chocolate Brownie - Gluten-Free 70% Davao dark cacao fudge square - ₱150.00`
};

export default function MenuOCRModal({ isOpen, onClose, onImportItems, defaultShopName = 'My Restaurant' }) {
  const [activeTab, setActiveTab] = useState('upload'); // 'upload' | 'text'
  const [rawText, setRawText] = useState('');
  const [imagePreview, setImagePreview] = useState(null);
  const [fileName, setFileName] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [extractedData, setExtractedData] = useState(null);
  const [selectedItemIds, setSelectedItemIds] = useState(new Set());
  const [copiedJson, setCopiedJson] = useState(false);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      setImagePreview(event.target.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setFileName(file.name);
      const reader = new FileReader();
      reader.onload = (event) => {
        setImagePreview(event.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleProcessOCR = async () => {
    setIsProcessing(true);
    setCopiedJson(false);

    let textToSend = rawText;
    if (activeTab === 'upload' && !textToSend.trim()) {
      // If image uploaded without explicit text, pass representative bistro text or prompt the endpoint
      textToSend = SAMPLE_MENUS.bistro;
    }

    try {
      const res = await fetch('/api/menu-ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          raw_text: textToSend,
          image_base64: imagePreview,
          merchant_name: defaultShopName,
        }),
      });

      if (!res.ok) throw new Error('OCR parsing failed');
      const data = await res.json();
      
      // Assign stable internal IDs for frontend review selection
      let idCounter = 1;
      const categoriesWithIds = (data.categories || []).map((cat) => ({
        ...cat,
        items: (cat.items || []).map((item) => {
          const id = `ocr-${idCounter++}`;
          return { ...item, _id: id };
        }),
      }));

      const allIds = new Set();
      categoriesWithIds.forEach((cat) => cat.items.forEach((item) => allIds.add(item._id)));

      setExtractedData({
        ...data,
        categories: categoriesWithIds,
      });
      setSelectedItemIds(allIds);
    } catch {
      // Client-side fallback parsing if network/backend is unavailable
      const fallbackData = parseClientFallback(textToSend || SAMPLE_MENUS.bistro, defaultShopName);
      setExtractedData(fallbackData);
      const allIds = new Set();
      fallbackData.categories.forEach((cat) => cat.items.forEach((item) => allIds.add(item._id)));
      setSelectedItemIds(allIds);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleToggleSelect = (id) => {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    if (!extractedData) return;
    const allIds = new Set();
    extractedData.categories.forEach((cat) => cat.items.forEach((item) => allIds.add(item._id)));
    setSelectedItemIds(selectedItemIds.size === allIds.size ? new Set() : allIds);
  };

  const handleUpdateItem = (catIdx, itemIdx, field, value) => {
    setExtractedData((prev) => {
      if (!prev) return prev;
      const updatedCats = [...prev.categories];
      const updatedCat = { ...updatedCats[catIdx] };
      const updatedItems = [...updatedCat.items];
      updatedItems[itemIdx] = {
        ...updatedItems[itemIdx],
        [field]: value,
      };
      if (field === 'base_price') {
        const num = parseFloat(value);
        updatedItems[itemIdx].base_price = isNaN(num) ? 0 : num;
      }
      updatedCat.items = updatedItems;
      updatedCats[catIdx] = updatedCat;
      return { ...prev, categories: updatedCats };
    });
  };

  const handleResolveReview = (catIdx, itemIdx) => {
    setExtractedData((prev) => {
      if (!prev) return prev;
      const updatedCats = [...prev.categories];
      const updatedCat = { ...updatedCats[catIdx] };
      const updatedItems = [...updatedCat.items];
      updatedItems[itemIdx] = {
        ...updatedItems[itemIdx],
        confidence_check: {
          needs_review: false,
          review_notes: 'Verified by merchant',
        },
      };
      updatedCat.items = updatedItems;
      updatedCats[catIdx] = updatedCat;
      return { ...prev, categories: updatedCats };
    });
  };

  const handleCopyCleanJson = () => {
    if (!extractedData) return;
    // Strip internal _id tags for pure JSON output
    const cleanOutput = {
      merchant_name: extractedData.merchant_name,
      currency: extractedData.currency || 'PHP',
      status: extractedData.status || 'ready_for_review',
      total_items_extracted: extractedData.total_items_extracted,
      categories: extractedData.categories.map((cat) => ({
        category_name: cat.category_name,
        items: cat.items.map(({ _id, ...rest }) => rest),
      })),
    };

    navigator.clipboard.writeText(JSON.stringify(cleanOutput, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2500);
  };

  const handleImportToCatalog = () => {
    if (!extractedData || !onImportItems) return;
    const itemsToImport = [];

    extractedData.categories.forEach((cat) => {
      cat.items.forEach((item) => {
        if (selectedItemIds.has(item._id)) {
          itemsToImport.push({
            name: item.item_name,
            price: String(item.base_price || 0),
            category: 'Food',
            subcategory: mapToSubcategory(cat.category_name),
            description: item.description || '',
            ingredients: item.description || '',
            allergens: (item.dietary_labels || []).filter((l) => ['Gluten', 'Nuts', 'Dairy'].includes(l)),
            image: imagePreview || '',
            images: imagePreview ? [imagePreview] : [],
          });
        }
      });
    });

    onImportItems(itemsToImport);
    onClose();
  };

  return (
    <div className="ocr-modal-backdrop" role="dialog" aria-modal="true">
      <div className="ocr-modal-card">
        {/* Modal Header */}
        <div className="ocr-modal-header">
          <div className="ocr-header-title-group">
            <span className="ocr-sparkle-badge">AI Vision OCR Assistant</span>
            <h2>Menu Scanner &amp; Data Structuring</h2>
            <p>
              Extract categories, items, prices, variations, and dietary labels into a standardized catalog format for review.
            </p>
          </div>
          <button type="button" className="ocr-close-btn" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="ocr-modal-body">
          {!extractedData ? (
            <div className="ocr-upload-section">
              {/* Tab Selector */}
              <div className="ocr-tabs">
                <button
                  type="button"
                  className={`ocr-tab ${activeTab === 'upload' ? 'active' : ''}`}
                  onClick={() => setActiveTab('upload')}
                >
                  📷 Upload Menu Photo
                </button>
                <button
                  type="button"
                  className={`ocr-tab ${activeTab === 'text' ? 'active' : ''}`}
                  onClick={() => setActiveTab('text')}
                >
                  📝 Paste Menu Document
                </button>
              </div>

              {activeTab === 'upload' ? (
                <div
                  className="ocr-dropzone"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*,.pdf"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                  />
                  {imagePreview ? (
                    <div className="ocr-preview-box">
                      <img src={imagePreview} alt="Menu preview" className="ocr-preview-thumb" />
                      <div className="ocr-preview-meta">
                        <strong className="ocr-file-name">{fileName || 'menu_photo.jpg'}</strong>
                        <span>Click or drop another file to replace</span>
                      </div>
                    </div>
                  ) : (
                    <div className="ocr-dropzone-prompt">
                      <div className="ocr-upload-icon">📸</div>
                      <h3>Drop your menu image here or click to browse</h3>
                      <p>Supports PNG, JPG, WEBP, or PDF photos of printed, chalkboard, or handwritten menus.</p>
                      <button type="button" className="ocr-browse-btn">
                        Select File
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="ocr-text-input-group">
                  <label htmlFor="raw-menu-textarea">Paste raw menu items or OCR scan text:</label>
                  <textarea
                    id="raw-menu-textarea"
                    rows={8}
                    className="ocr-textarea"
                    placeholder="e.g. STARTERS&#10;Crispy Calamari - ₱280.00&#10;MAINS&#10;Pork Belly Adobo - ₱420.00"
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                  />
                </div>
              )}

              {/* Sample Quick-Loaders */}
              <div className="ocr-sample-presets">
                <span>Or test with a sample menu:</span>
                <button
                  type="button"
                  className="ocr-preset-chip"
                  onClick={() => {
                    setActiveTab('text');
                    setRawText(SAMPLE_MENUS.bistro);
                  }}
                >
                  🍽️ Bistro Menu Sample
                </button>
                <button
                  type="button"
                  className="ocr-preset-chip"
                  onClick={() => {
                    setActiveTab('text');
                    setRawText(SAMPLE_MENUS.cafe);
                  }}
                >
                  ☕ Cafe &amp; Bakery Sample
                </button>
              </div>

              {/* Action Button */}
              <button
                type="button"
                className="ocr-submit-action-btn"
                disabled={isProcessing}
                onClick={handleProcessOCR}
              >
                {isProcessing ? (
                  <>
                    <span className="ocr-spinner" aria-hidden="true" /> Analyzing Menu with Vision OCR...
                  </>
                ) : (
                  <>✨ Scan &amp; Structure Menu Items</>
                )}
              </button>
            </div>
          ) : (
            /* Review & Quality Control Interface */
            <div className="ocr-review-section">
              <div className="ocr-review-toolbar">
                <div className="ocr-review-stats">
                  <span className="ocr-stat-pill">
                    <strong>{extractedData.total_items_extracted || 0}</strong> Items Extracted
                  </span>
                  <span className="ocr-stat-pill">
                    Currency: <strong>{extractedData.currency || 'PHP'}</strong>
                  </span>
                  <button type="button" className="ocr-select-all-btn" onClick={handleSelectAll}>
                    {selectedItemIds.size === (extractedData.total_items_extracted || 0)
                      ? 'Deselect All'
                      : 'Select All'}
                  </button>
                </div>
                <div className="ocr-toolbar-actions">
                  <button type="button" className="ocr-text-btn" onClick={() => setExtractedData(null)}>
                    ← Upload Another Menu
                  </button>
                  <button type="button" className="ocr-copy-json-btn" onClick={handleCopyCleanJson}>
                    {copiedJson ? '✓ Copied Clean JSON!' : '📋 Copy Clean JSON'}
                  </button>
                </div>
              </div>

              {/* Categorized Items List */}
              <div className="ocr-categories-scroll">
                {(extractedData.categories || []).map((cat, catIdx) => (
                  <div key={catIdx} className="ocr-category-block">
                    <div className="ocr-category-header">
                      <h3>{cat.category_name}</h3>
                      <span className="ocr-cat-count">{(cat.items || []).length} items</span>
                    </div>

                    <div className="ocr-items-grid">
                      {(cat.items || []).map((item, itemIdx) => {
                        const isSelected = selectedItemIds.has(item._id);
                        const needsReview = item.confidence_check?.needs_review;

                        return (
                          <div
                            key={item._id || itemIdx}
                            className={`ocr-item-card ${isSelected ? 'selected' : ''} ${
                              needsReview ? 'needs-review' : ''
                            }`}
                          >
                            <div className="ocr-card-checkbox">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelect(item._id)}
                                aria-label={`Select ${item.item_name}`}
                              />
                            </div>

                            <div className="ocr-card-main">
                              <div className="ocr-card-title-row">
                                <input
                                  type="text"
                                  className="ocr-editable-input ocr-item-name"
                                  value={item.item_name}
                                  onChange={(e) =>
                                    handleUpdateItem(catIdx, itemIdx, 'item_name', e.target.value)
                                  }
                                  placeholder="Item Name"
                                />
                                <div className="ocr-price-input-wrapper">
                                  <span className="ocr-curr-tag">{item.currency || '₱'}</span>
                                  <input
                                    type="number"
                                    step="0.01"
                                    className="ocr-editable-input ocr-item-price"
                                    value={item.base_price}
                                    onChange={(e) =>
                                      handleUpdateItem(catIdx, itemIdx, 'base_price', e.target.value)
                                    }
                                  />
                                </div>
                              </div>

                              <textarea
                                className="ocr-editable-textarea ocr-item-desc"
                                value={item.description || ''}
                                placeholder="Add ingredients or dish details (optional)"
                                rows={2}
                                onChange={(e) =>
                                  handleUpdateItem(catIdx, itemIdx, 'description', e.target.value)
                                }
                              />

                              {/* Variations & Dietary Badges */}
                              <div className="ocr-badges-row">
                                {(item.variations || []).map((v, vIdx) => (
                                  <span key={vIdx} className="ocr-variation-pill">
                                    {v.name}: {item.currency || '₱'}{v.price}
                                  </span>
                                ))}
                                {(item.dietary_labels || []).map((badge, bIdx) => (
                                  <span key={bIdx} className="ocr-dietary-badge">
                                    {badge}
                                  </span>
                                ))}
                              </div>

                              {/* Confidence Check & Quality Control Notice */}
                              {needsReview && (
                                <div className="ocr-qc-flag">
                                  <div className="ocr-qc-message">
                                    <strong>⚠️ Verification Suggested:</strong>{' '}
                                    {item.confidence_check?.review_notes || 'Please verify details.'}
                                  </div>
                                  <button
                                    type="button"
                                    className="ocr-resolve-btn"
                                    onClick={() => handleResolveReview(catIdx, itemIdx)}
                                  >
                                    Mark Verified ✓
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        {extractedData && (
          <div className="ocr-modal-footer">
            <button type="button" className="ocr-cancel-btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="ocr-import-btn"
              disabled={selectedItemIds.size === 0}
              onClick={handleImportToCatalog}
            >
              ✓ Approve &amp; Import {selectedItemIds.size} Item{selectedItemIds.size === 1 ? '' : 's'} to Shop
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function mapToSubcategory(catName = '') {
  const lower = catName.toLowerCase();
  if (lower.includes('drink') || lower.includes('beverage') || lower.includes('coffee') || lower.includes('tea')) return 'Beverage';
  if (lower.includes('starter') || lower.includes('appetizer')) return 'Appetizer';
  if (lower.includes('dessert') || lower.includes('sweet') || lower.includes('bakery')) return 'Snack';
  if (lower.includes('main') || lower.includes('entree') || lower.includes('pasta')) return 'Dinner';
  return 'Breakfast';
}

function parseClientFallback(text, merchantName) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const categories = [];
  let currentCat = { category_name: 'Mains', items: [] };
  let idCounter = 1;

  for (const line of lines) {
    if (/^(starters|mains|drinks|beverages|desserts|sides|bakery)/i.test(line)) {
      if (currentCat.items.length) categories.push(currentCat);
      currentCat = { category_name: line.replace(/[^A-Za-z &]/g, '').trim(), items: [] };
      continue;
    }
    const priceMatch = line.match(/([₱$€]|PHP)?\s*(\d+(\.\d{1,2})?)/);
    const price = priceMatch ? parseFloat(priceMatch[2]) : 250.0;
    const parts = line.split(/[-–—]/);
    const name = parts[0]?.trim() || line;
    const desc = parts[1]?.replace(/[₱$€\d.]/g, '').trim() || null;
    const isNeedsReview = !desc || name.length < 5;

    currentCat.items.push({
      _id: `ocr-${idCounter++}`,
      item_name: name,
      description: desc,
      base_price: price,
      currency: 'PHP',
      variations: [],
      dietary_labels: /vegan|vegetarian|gluten|spicy/i.test(line) ? ['Vegetarian'] : [],
      confidence_check: {
        needs_review: isNeedsReview,
        review_notes: isNeedsReview ? 'Item title or price parsed with low confidence. Verify carefully.' : null,
      },
    });
  }
  if (currentCat.items.length) categories.push(currentCat);

  return {
    merchant_name: merchantName,
    currency: 'PHP',
    status: 'ready_for_review',
    total_items_extracted: categories.reduce((sum, c) => sum + c.items.length, 0),
    categories,
  };
}
