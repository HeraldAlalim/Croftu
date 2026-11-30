# 09 – Website Guide: Public & Customer Pages

[← Index](README.md)

Everything a guest or regular user can see and do. Owner and moderator screens are in [10 – Owner & Moderator Guide](10-owner-and-moderator-guide.md). Rules and numbers (rating scale, tiers, statuses) are in [11 – Business Rules & Data](11-business-rules-and-data.md).

## 1. Layout and navigation

Guests and regular **User** accounts get a mobile-first, cream "book-style" layout (`book-shell`). Each page has:

| Element | Behaviour |
|---|---|
| **Top header** | A **More** dropdown plus a **Search bar**. The dropdown has **Profile**, **Post** (Socials page only) and an **Enter Zip code** field. |
| **Bottom navigation (5 tabs)** | **Socials**, **Food**, **Product**, **Services**, **Connect**. Hidden for Owner accounts, who use the sidebar menu instead. |
| **Content** | Page body between faint "book margin" lines. |

Search and ZIP filters are shared across Socials, Food, Product and Services. The ZIP code is saved in the browser and synced between pages, so setting it once applies everywhere.

### ZIP codes and locations
Entering a ZIP shows only items whose ZIP contains what you typed. Known Metro Manila/other codes map to a place name (for example `1001` → Quiapo, Manila; `1630` → Bonifacio Global City, Taguig; `6000` → Cebu City; `8000` → Davao City). Unknown codes show as "District XXXX, Metro Manila".

### Account gate
If you are signed in as a **User** whose account is not yet `approved`, every page is replaced by an **Account review** notice (*awaiting review* or *not approved*) with a **Log out** button. While the account service is being checked you see "Checking your account". If it cannot be reached you see "Account service unavailable".

## 2. Socials (`/` and `/social`)

A community feed of photo posts with a rating, caption and comments.

**What each post card shows**
- Photo, caption, author username and avatar, and the author's **milestone tier badge** (see [tiers](11-business-rules-and-data.md#user-milestone-tiers)).
- A public **rating** shown on the 5-step scale *Footnote → Masterpiece*, unless the author made it private.
- Optional shop name, ZIP and place name, like count and comments.

**What you can do on a post**
| Action | Details |
|---|---|
| Like / unlike | Toggles your like and the count. |
| Comment | Add top-level comments. |
| Reply | Reply to a comment (one nested level). |
| Like a comment or reply | Bookmark-style like on comments and replies. |
| **Bookmark / Save** | Saves the post to **Profile → Saved Bookmarks**. |
| **Personal note** | Attach a private note to a post. |
| **Report Post** | Menu option on the post. |
| Open author | Click a username to open the **member account modal** (shops visited, reviews, tier badge, stats). |
| Toggle rating privacy | Authors can switch their own rating between public and hidden. |

**Search and filter:** the search box matches caption, username, place name and ZIP; the ZIP filter narrows by ZIP. **Clear Filters** appears when nothing matches.

**Creating a post (More → Post)**
1. Guests are shown a *"Join the Chronicle"* pop-up with **Create an Account** and **Log In** buttons.
2. Signed-in users open the **Create New Post** form:
   - **Image** (required): JPEG, PNG or WebP, up to 5 MB. A sample image button exists for demos.
   - **Quoted caption** (required).
   - **Experience evaluation**: 1–5 rating, with a "share my rating publicly" checkbox.
   - **Shop / restaurant / store** (optional text).
   - **ZIP code** (default `1001`) with live place-name preview.
3. After publishing, the button changes to **POSTED** and is disabled for the rest of that page session.

> [!NOTE]
> Posts, likes, comments and bookmarks are saved in the visitor's browser (`localStorage`), not on the server. The four starter posts (User101, FoodExplorer, ScholarElena, MasterArchivist) are built-in demo content.

## 3. Food, Product and Services tabs

All three work the same way and differ only in categories and theme colour.

| Tab | Route | Category chips |
|---|---|---|
| Food | `/food` | All, Breakfast, Lunch, Dinner, Snack, Beverage |
| Product | `/product` | All, Soap, Bag, Apparel, Snacks, Accessories |
| Services | `/services` | All, Room Rentals, Staycation, Online Coaching, Studio, Spa and Salon |

**Page structure (top to bottom)**
1. **Category scroller:** horizontally scrolling filter cards.
2. **Community CTA banner:** "Share a food spot / product / service…" with a **Share Now** button.
3. **Section heading** (the selected category name).
4. **Card grid** of listings.
5. An empty state *"Cannot find product, food, services"* with **Reset Filters** when nothing matches.

**Where the listings come from** (merged in this order)
1. **Community discoveries** posted by visitors (saved in the browser).
2. **Built-in sample listings** (for example Adobo, Crispy Pork Belly, Natural Herbal Soap, Deluxe Suite Room 1).
3. **Real offerings from approved, non-deleted shop owners.** Only active offerings in the matching category appear, and they carry a **Verified** badge.

**Listing card:** photo, subtitle (shop or "Discovery …"), title, detail lines (serving time and portion size for food), price in ₱ (default ₱800), **verified-shop badge**, like button and a comments modal (guests can comment with a name). **Clicking a card opens that shop's page** (`/shop/<shop>`).

**Share Now (community discovery) form**
| Field | Notes |
|---|---|
| What did you find? | Required |
| Category | Required; choose one pill |
| Photo | Optional; falls back to a default image |
| Comment & Review | Required; becomes the first comment |
| Estimated price (₱) | Optional, default 800 |
| Identity | Signed-in: "Share with my profile" checkbox. Guests: **no account needed**, optional contributor name |
| **Attach Verified Shop banner** | Optional checkbox with a shop name; pre-ticked for Owners |

On publish the listing appears immediately on the page for everyone using that same browser.

## 4. Shop page (`/shop/:shopEmail`)

The public profile of a business. Reached from listing cards, QR codes and shared links.

- **Top bar:** **Back**, title, **View Transaction**, and **Share** (copies the link).
- **Header card:** cover photo, avatar, shop name, **Verified** badge, owner name, rating and review count, ZIP and place name, bio and badge chips.
- **Stats strip:** counts of Food Specialties, Handcrafted Products and Local Services.
- **Action buttons:** **Chat with Shop Staff** and **View Transaction & Tracking**.
- **Catalog:** tabs **All / Food / Product / Services**; each offering opens a detail modal.
- Shop data comes from the real owner account when one matches; otherwise from three built-in demo shops (*Grandma's Heritage Kitchen*, *Artisan Crafts & Essentials*, *Serene Living & Retreats*).

### Chat with Shop Staff
A modal conversation between the customer and the shop (roles: client, staff, owner). A message can reference an **order ID**, with a shortcut to open that transaction. Messages are stored in the browser.

### Transaction tracker (`/track`, `/transaction`, or the modal on a shop page)
Customers look up an order by **order ID or transaction reference** (for example `ORD-2026-F92A` or `TXN-984128`). Quick-pick chips load demo orders.

Shows the order title, a **5-stage progress bar** (Received → In Preparation → Quality Check → Ready / Dispatch → Completed), an **activity log** with time and actor, and **attachments** (photos, videos, documents such as receipts or certificates).

Attachments are visible **only if the owner has made the order "client visible"** (and each file is public). Otherwise the customer sees a restricted-media notice.

## 5. Connect (`/connect`)

Anonymous, real-time 1-to-1 chat (Chapter House) designed for book discussions and platonic peer connections.

| State | What the user sees |
|---|---|
| **Idle** | Pick or change an **alias** (random pseudonym such as *Ghost Reader*, *The Silent Scribe*), optionally enter a **ZIP**, review the **Chapter House Rules & Philippine Law Compliance** card, then **Find Peer Now**. |
| **Searching** | A timer counts up. The user stays in the queue until matched, cancelling, or leaving. There is no timeout and no fake partner. |
| **Connected** | A chat with the peer's alias. A sticky compliance bar reminds users: *"18+ Safe Chat: Food, Products & Services welcomed • No sexual content • RA 11313 & RA 10175 apply"*. |

### Connect Room Rules & Philippine Legal Compliance
To protect users and maintain compliance with Republic of the Philippines regulations:
1. **18+ Strictly Enforced**: All users must be 18 years of age or older.
2. **Zero Tolerance for Sexual Content & Harassment (Safe Spaces Act / RA 11313 & OSAEC RA 11930 / RA 9775)**: Strictly NO sexually explicit, NSFW, or suggestive topics, messages, or solicitations. Violations trigger an immediate permanent ban and PNP-ACG / NBI reporting.
3. **Food, Products & Services Discussions Welcomed**: Users are fully encouraged to share culinary stories, discuss favorite local dishes, recommend books and items, and attach cards from the Food, Product, or Services directories directly into chat.
4. **Fair Trade & Anti-Scam (Consumer Act / RA 7394 & E-Commerce Act / RA 8792)**: Commercial offerings and recommendations must be genuine and lawful. No counterfeit goods, scams, or fraudulent pitches.
5. **Data Privacy & Anti-Doxxing (Data Privacy Act of 2012 / RA 10173)**: Users must never share or ask for real full names, residential locations, personal phone numbers, or GCash/bank account passwords.
6. **No Cyber-Bullying, Threats, or Libel (Cybercrime Prevention Act of 2012 / RA 10175)**: Defamation, harassment, and threats are punishable by law.

**In a chat:** Send text; **Share (Attach)** opens the drawer to search and share Food, Product, or Services listing cards; **Rules (18+)** opens the complete legal compliance terms; **Report** opens a dialog with legal violation categories; **Next / Skip** leaves and queues for a new peer without re-matching the same user. Client-side message validation blocks sexually explicit phrases.

---

### 5.1 Age Verification & Rules Pop-out (`AgeGateModal`)
When any user arrives at TastyTeasy, an entrance modal appears:
- Verifies that the user is **18 years of age or older**.
- Enumerates all platform rules and Philippine legal citations (RA 11313, RA 10173, RA 10175, PD 1602).
- Requires a mandatory confirmation checkbox before access is granted.
- Persists approval in `localStorage` (`tt_age_rules_verified_v1`).
- Re-accessible at any time via the "Rules (18+)" buttons in the header, navigation dropdown, or Connect lobby.
- Users indicating they are under 18 receive an "Access Restricted" screen with an option to leave.

## 6. Authentication (`/login`, `/signup`)

One screen with two modes: **Sign In** and **Create Account**.

| Field | Rule |
|---|---|
| Username | 3–80 characters, starts and ends with a letter or number, only letters, numbers, `.`, `_`, `-` (saved in lowercase) |
| Password | 8–128 characters, not your username, not a common password |
| Shop / display name | Shown only when signing up as an owner |
| **Sign up as Shop / Store Owner** | Checkbox; owner accounts need moderator approval |

**No email address is needed.** On success the user is told either *"Welcome back!"* or *"Signed in. Your account is awaiting moderator review."* When already signed in, the page shows a welcome card with **Return to Home** and **Sign Out**.

## 7. Profile (`/profile`, `/user/profile`)

**Guests** see an embedded sign-in / sign-up form. **Signed-in users** see:

| Section | Contents |
|---|---|
| **Header** | Avatar (upload or remove), display name, username, **milestone badge** with progress to the next tier |
| **Details** | Editable account details |
| **Account Security** | **Change Password** (revokes other sessions) |
| **Transaction & Order Tracking** | Order lookup and history |
| **Recent Activity Log** | Actions such as "Updated profile avatar" |
| **My Community Reviews** | Reviews the user has written |
| **Saved Bookmarks** | Posts saved from the Socials feed |
| **Note to Yourself** | A private, auto-saved note |
| **Log out** | Ends the session |

**Owners** also see a **Store Operations & Settings Portal** shortcut and a **Public Shop Link & Printable Store QR Code** section: the QR image and a **PDF** sign for the counter. Scanning the QR opens the shop's Socials page filtered to that shop.

## 8. Shared building blocks

| Component | Purpose |
|---|---|
| `BipolarRating` | 5-segment rating bar with labels (see rating scale) |
| `UserMilestoneBadge` | Tier badge with tooltip and progress |
| `CommunityCTA` / `PromotionalBanner` | "Share Now" call-to-action and share form |
| `AuthBanner` | Prompt with **Log in** / **Sign up** buttons for guests |
| `Skeletons` | Loading placeholders |
| `ErrorBoundary` | Catches page errors and shows a fallback instead of a blank screen |
