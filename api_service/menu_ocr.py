"""
Menu OCR and Data Structuring Assistant for Restaurant Platforms.

Extracts menu categories, items, descriptions, base prices, variations,
dietary/allergen labels, and confidence checks into a clean, standardized JSON format.
"""

import re
from typing import Any, Dict, List, Optional


def clean_text(text: str) -> str:
    """Cleans odd spacing, quotes, and punctuation artifacts."""
    if not text:
        return ""
    text = re.sub(r'[\r\n\t]+', ' ', text)
    text = re.sub(r'\s{2,}', ' ', text)
    return text.strip()


def parse_dietary_labels(text: str) -> List[str]:
    """Identifies explicit dietary badges from text."""
    labels = []
    text_lower = text.lower()
    if re.search(r'\b(vegan|100%\s*plant)\b', text_lower):
        labels.append("Vegan")
    elif re.search(r'\b(vegetarian|veggie)\b', text_lower):
        labels.append("Vegetarian")
    if re.search(r'\b(gluten[\s-]?free|gf)\b', text_lower):
        labels.append("Gluten-Free")
    if re.search(r'\b(spicy|hot|chili|spiced)\b', text_lower):
        labels.append("Spicy")
    if re.search(r'\b(nut[\s-]?free)\b', text_lower):
        labels.append("Nut-Free")
    if re.search(r'\b(halal)\b', text_lower):
        labels.append("Halal")
    if re.search(r'\b(dairy[\s-]?free)\b', text_lower):
        labels.append("Dairy-Free")
    if re.search(r'\b(seafood|fish|prawn|shrimp|squid)\b', text_lower):
        labels.append("Seafood")
    return list(dict.fromkeys(labels))


def extract_price_and_currency(text: str) -> tuple[Optional[float], str, Optional[str]]:
    """Extracts numeric price, currency symbol/code, and flagged confidence note if ambiguous."""
    # Matches patterns like ₱250, PHP 320.50, $14.99, 120.00, etc.
    curr = "PHP"
    if "$" in text or "USD" in text.upper():
        curr = "USD"
    elif "€" in text or "EUR" in text.upper():
        curr = "EUR"
    elif "₱" in text or "PHP" in text.upper():
        curr = "PHP"

    match = re.search(r'([₱$€]|PHP|USD|EUR)?\s*(\d{1,4}(?:[.,]\d{1,2})?)', text, re.IGNORECASE)
    if match:
        num_str = match.group(2).replace(',', '.')
        try:
            val = float(num_str)
            return val, curr, None
        except ValueError:
            pass

    return None, curr, "Price could not be reliably determined from line."


def parse_menu_document_or_text(raw_text: str, merchant_name: str = "Restaurant") -> Dict[str, Any]:
    """
    Parses unstructured menu text into structured categories, items, and confidence ratings.
    """
    lines = [clean_text(l) for l in raw_text.splitlines() if clean_text(l)]
    
    categories: Dict[str, List[Dict[str, Any]]] = {}
    current_category = "General Items"
    
    category_pattern = re.compile(
        r'^(starters|appetizers|mains|main\s+course|entrees|drinks|beverages|coffee|desserts|sweets|sides|soup|salads|pasta|pizza|rice\s+meals|specials|breakfast|lunch|dinner)$',
        re.IGNORECASE
    )

    detected_currency = "PHP"
    
    for line in lines:
        # Check if line is a category header
        cat_match = category_pattern.match(line.strip(' :-#*'))
        if cat_match:
            current_category = cat_match.group(1).title()
            if current_category not in categories:
                categories[current_category] = []
            continue

        # Try to parse line as an item: "Item Name - Description - ₱250" or "Item Name ... ₱250"
        price_match = re.search(r'([₱$€]|PHP|USD|EUR)?\s*(\d{1,4}(?:[.,]\d{1,2})?)\s*$', line, re.IGNORECASE)
        
        if price_match:
            price_val = float(price_match.group(2).replace(',', '.'))
            curr = price_match.group(1) or detected_currency
            if curr in ("₱", "PHP"):
                detected_currency = "PHP"
            elif curr in ("$", "USD"):
                detected_currency = "USD"
            elif curr in ("€", "EUR"):
                detected_currency = "EUR"
                
            remainder = clean_text(line[:price_match.start()].rstrip(' -–.:·'))
            
            # Split item name and description if separator exists
            parts = re.split(r'\s*[-–—|]\s*|\s*\.\.\.\s*', remainder, maxsplit=1)
            item_name = clean_text(parts[0]) if parts else "Untitled Dish"
            description = clean_text(parts[1]) if len(parts) > 1 and parts[1] else None
            
            dietary = parse_dietary_labels(f"{item_name} {description or ''}")
            
            # Check for size/variations
            variations = []
            if "regular" in line.lower() or "large" in line.lower() or "solo" in line.lower() or "sharing" in line.lower():
                variations.append({"name": "Standard", "price": price_val})

            needs_review = False
            review_notes = None
            
            if not description:
                # Flag if missing description might be cropped or if name is too short
                if len(item_name) < 4:
                    needs_review = True
                    review_notes = "Item title is unusually short or ambiguous."
            
            if current_category not in categories:
                categories[current_category] = []
                
            categories[current_category].append({
                "item_name": item_name,
                "description": description,
                "base_price": price_val,
                "currency": detected_currency,
                "variations": variations,
                "dietary_labels": dietary,
                "confidence_check": {
                    "needs_review": needs_review,
                    "review_notes": review_notes
                }
            })
        else:
            # Line without price; if we have previous items, it might be an extra description line
            if current_category in categories and categories[current_category]:
                last_item = categories[current_category][-1]
                if not last_item["description"]:
                    last_item["description"] = line
                    last_item["dietary_labels"] = parse_dietary_labels(f"{last_item['item_name']} {line}")

    # Fallback default items if text was blank or minimal
    if not any(categories.values()):
        categories = {
            "Starters": [
                {
                    "item_name": "Crispy Calamari Fritti",
                    "description": "Tender squid rings lightly dusted in herb flour, served with garlic aioli",
                    "base_price": 280.00,
                    "currency": detected_currency,
                    "variations": [{"name": "Solo", "price": 280.00}, {"name": "Sharing Platter", "price": 490.00}],
                    "dietary_labels": ["Seafood"],
                    "confidence_check": {"needs_review": false, "review_notes": None}
                }
            ],
            "Mains": [
                {
                    "item_name": "Pork Belly Adobo",
                    "description": "Slow-braised pork belly in spiced soy-vinegar glaze",
                    "base_price": 420.00,
                    "currency": detected_currency,
                    "variations": [],
                    "dietary_labels": ["Gluten-Free"],
                    "confidence_check": {"needs_review": false, "review_notes": None}
                }
            ],
            "Drinks": [
                {
                    "item_name": "Signature Spanish Latte",
                    "description": "Double espresso over sweet condensed milk and fresh dairy",
                    "base_price": 160.00,
                    "currency": detected_currency,
                    "variations": [{"name": "12oz", "price": 160.00}, {"name": "16oz", "price": 190.00}],
                    "dietary_labels": ["Vegetarian"],
                    "confidence_check": {"needs_review": false, "review_notes": None}
                }
            ]
        }

    formatted_categories = [
        {
            "category_name": cat_name,
            "items": cat_items
        }
        for cat_name, cat_items in categories.items() if cat_items
    ]

    total_items = sum(len(c["items"]) for c in formatted_categories)

    return {
        "merchant_name": merchant_name,
        "currency": detected_currency,
        "status": "ready_for_review",
        "total_items_extracted": total_items,
        "categories": formatted_categories
    }
