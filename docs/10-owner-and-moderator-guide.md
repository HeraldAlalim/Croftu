# 10 – Owner & Moderator Guide

[← Index](README.md)

Screens for **Owner** (shop) and **Dev / Mod** (moderator) accounts. Public pages are in [09 – Website Guide](09-website-guide.md).

## 1. Owner dashboard layout

Owners get the **DashboardShell**: a top bar with a hamburger button, the owner's name and **Log out**, plus a slide-in sidebar. Owners still see public pages (Socials, Food, etc.) but inside this dashboard, and the bottom tab bar is hidden.

**Sidebar links:** Socials · Shop · Staff · Reservation · Customer · Calendar · Order Monitoring · Inventory · Analytics · My Profile · Settings.

> [!IMPORTANT]
> A new Owner can sign in right away, but **catalog editing is locked until a moderator approves the application** (shown as "editing locked until your owner application is approved"). **Analytics** needs a **verified** owner.

## 2. Owner pages

### Shop (`/owner/shop`)
The shop's catalog, grouped by the categories the owner is verified for (Food, Products, Services).
- **Active Listings** per category with **Add**, **Edit** and **Delete**.
- **Catalog editor** fields: item name, price, photos (gallery with lightbox), and category-specific fields: *portion size* and *preparation time* for Food, *service type* for Services, and a *stock number*.
- Saving an item also sets its stock count for the Customer POS.
- Items marked active appear on the public Food / Product / Services tabs and the shop page.

### Ingredients / Inventory (`/ingredients`)
Private stock list kept apart from the public menu: ingredient name, **stock number**, and a **staff note** (supplier, storage, prep). Edit and delete are supported. Locked until the owner is approved.

### Staff POS (`/pos-staff`, `/orders`) – "Cashier POS"
Protected by the **Staff PIN** if enabled.
1. **Select here:** tap active listings to add them to the sale.
2. **Sale panel:** quantities (+/−), subtotal, optional **PWD / Senior citizen discount**, total.
3. **Cash received** with an **Exact** shortcut and automatic **Change**. Checkout is blocked if cash is too low.
4. **Order Notes** for prep instructions.
5. **ORDER COMPLETE** records the order. Staff POS orders skip the stock check.

Below the sale are two queues:
- **POS Staff Order Queue:** per-order status buttons (**Order Cooking → Order Serving → Order Served**), item list and total, a count of attached files, and a **Client Visible / Internal Staff Only** badge with a toggle. **+ Attach Progress Files** opens the media dialog (below). **Preview Client View** shows exactly what the customer's tracker will show.
- **Reservation Queue:** **Confirm** or **Decline** each booking.

**PWD / Senior discount:** a dialog asks for the **ID number** and a photo of the ID (live camera capture or file upload). Both are required before the **20 %** discount applies.

**Attach Progress Files:** type is **Photo**, **Video link** or **PDF/document reference**, with caption and a **visible to client** checkbox. Each upload adds an entry to the order's activity log.

### Customer POS (`/pos-customer`)
Self-order screen for a shop terminal or tablet. Category tabs filter the active listings; the sale panel is the same as Staff POS but cash is optional. Orders created here check **stock** and are rejected if an item is out of stock. Can be made **public** or **staff-only** in Settings.

### Reservation POS (`/pos-reservation`)
Books a table or slot, optionally with pre-ordered items.
- **Reservation information:** date (no past dates), **time slot** (10:00 AM – 08:00 PM), guest name and mobile number (required), guest count (1–50), notes.
- **Sale panel:** optional pre-order and discount.
- **Reservation queue:** status dropdown (**Requested, Confirmed, Seated, Completed, Cancelled**).
- **Live Order Tracking:** status buttons for related orders.

### Calendar (`/calendar`)
Month grid (previous / next month). Each reservation appears on its date as *time — guest*; clicking opens **Reservation Details** (order ID, guest, mobile, date and time, guests, notes, items). A badge shows live-sync status.

### Order Monitoring (`/order-monitoring`)
A live board of orders for the shop (Mods see all). Filter chips: **All / Order Cooking / Order Serving / Order Served**, each with a count. Each card shows a rotating item photo, order number, source (POS), items, time, total and stage, plus buttons to move the stage. The list is **virtualised**, so it stays fast with many orders. Served orders disappear **5 minutes** after being served.

### Analytics (`/analytics`)
For **verified Owners**, behind the Staff PIN. Category tabs: All / Food / Products / Services.
- **Income:** sum of tracked order revenue.
- **Sales:** number of orders.
- **Reservations:** number of requested slots.
- **Low Stock Alerts:** any item with stock of **3 or less** ("Restock soon").

### My Profile (`/owner/profile`) and Information (`/owner/information`)
- **Profile:** same account screen as users, plus the shop QR/PDF.
- **Information:** the **application record** (status, warnings, submitted details) and the **verification form**:
  - Shop / organisation name
  - Offering types (Food, Products, Services)
  - Social media or website URL
  - Business story
  - Storefront / menu / operations photos
  - Optional documents (images or PDF)
- Also a **Request a category** box to ask the admin team for a missing category, with a list of earlier requests and their status.

### Settings (`/owner/settings`, `/settings`)
Three tabs, chosen with `?tab=`:

| Tab | What it controls |
|---|---|
| **Visibility** (default) | **Order Monitoring screen** public or staff-only (default *staff-only*). **Customer POS & Reservations terminal** public or staff-only (default *public*). **Operational preferences:** operating mode **OPEN / BUSY / PAUSED**, sound alerts, auto-confirm orders. |
| **Security** | **Change Password**, **Two-Factor Authentication** toggle, active-session list, and **Staff PIN protection** (enable/disable, set a 4–6 digit PIN, choose which screens are protected: Order Monitoring, Analytics, Staff POS). |
| **Verification** | The **verification queue**: shop applications and customer purchase proofs, with metrics (pending, approved, rejected), **Approve**, **Reject** (with reason), **Re-approve**, plus the **Submit Shop Verification** onboarding form (offering types, social link, intro, phone, address, ZIP, tax registration number, **at least 2 proof photos**) and a **Submit a ticket** support form. |

> [!NOTE]
> The 2FA toggle currently changes a saved preference and shows a confirmation message; it is not connected to a real SMS or authenticator service.

When a visitor reaches a staff-only public page (Order Monitoring or Customer POS) they see **"Internal Staff Only"** with **Enter Staff Security PIN**, **Staff Sign In** and **Return to Homepage**.

## 3. Staff PIN protection

| Item | Behaviour |
|---|---|
| Enabled by | Owner turns on **Staff Security PIN** in Settings → Security. |
| PIN | 4–6 digits, default `1234` until changed. |
| Protected screens | Any of `monitoring`, `analytics`, `pos-staff` (default all three). |
| Unlock | A keypad dialog; unlocks for the **current browser session** only; wrong PIN shakes and clears; 6 digits auto-submit. |
| Re-lock | Closing the session, or the owner locking pages. |

## 4. Moderator (Dev) screens

Moderators are redirected to **/dev** after sign-in and only see two links: **Mod Dashboard** and **User Accounts**. Public signup cannot grant moderator access. Create additional moderators from an existing Dev account; bootstrap the first moderator only through a trusted database-admin session after verifying their identity.

### Mod Dashboard (`/dev`) – Shop Accounts (Owner Applications)
- **Search** by shop, owner or email, and a **pending** counter.
- Owner applications in **three columns: Food, Product, Services**. Each card shows the **original application ticket** (offering types, social proof, business intro, shop start details, social links, verification images and proof images).
- **Approve**, **Decline** (reason required) and **Edit**.
- **Edit** dialog: change display name and business category, **Send Warning** (note: *3 warnings = account removal*), or **Remove Account** (reason required).
- **Trashbin:** removed accounts are soft-deleted and can be **Restored**.

### User Accounts (`/dev/users`) – Account Reviews
- Two lists: **User Accounts** and **Shop Owner Accounts**, each with counts.
- Emails are **masked** (`j****@domain`).
- **Accept** or **Decline** (reason required) pending accounts; **Edit** name, username and shop name; warn; remove.
- Decisions are recorded in the server's audit log. Errors from the server are shown at the top.

## 5. Order and reservation flow (end to end)

```mermaid
flowchart LR
    A[Customer or staff places order] --> B[Order created: In Preparation]
    B --> C[Staff updates stage: Cooking, Serving, Served]
    C --> D[Owner attaches photos / video / documents]
    D --> E{Client visible?}
    E -- yes --> F[Customer sees files in tracker]
    E -- no --> G[Customer sees restricted notice]
    C --> H[Served order removed after 5 minutes]
```
