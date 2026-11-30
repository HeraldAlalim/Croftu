# 11 – Business Rules & Data

[← Index](README.md)

The rules the website enforces, the numbers behind them, and where each piece of data is stored.

## Account approval

```mermaid
stateDiagram-v2
    [*] --> pending: Sign up (User or Owner)
    pending --> approved: Moderator accepts
    pending --> declined: Moderator declines (reason)
    declined --> pending: Owner re-submits application
    approved --> [*]
```

| Role | Starts as | Notes |
|---|---|---|
| User | `pending` | Blocked from the community until approved. |
| Owner | `pending`, `is_verified = false` | Approval sets `is_verified = true`. Catalog editing and Analytics are locked until then. |
| Dev | `approved` | Not available through public registration; provision by an existing moderator or trusted database operator. |

- **Warnings:** moderators can send warnings; the UI notes "3 warnings = account removal".
- **Removal** is a **soft delete** (`deletedAt` + reason). Removed accounts cannot sign in (the API returns "account disabled") and appear in the Mod Trashbin until restored.

## Rating scale ("Bipolar rating")

| Score | Label |
|---|---|
| 1 | Footnote |
| 2 | Prose |
| 3 | Lyrical |
| 4 | Poetic |
| 5 | Masterpiece |

Posts and shop profiles use this book-themed 1–5 scale. Authors can hide their own rating on a post.

## User milestone tiers

Tier is based on **days since registration**.

| Tier | Name | Account age |
|---|---|---|
| 1 | Turner | 0 – 90 days (up to 3 months) |
| 2 | Avid | 91 – 365 days |
| 3 | Connoisseur | 366 – 730 days (1–2 years) |
| 4 | Bibliophile | 731 – 1,095 days (2–3 years) |
| 5 | Literary Scholar | 1,096 – 1,825 days (3–5 years) |
| 6 | Grand Archivist | 1,826+ days (5+ years) |

The badge shows time as days, months or years, a progress bar and "N months until <next tier>". If no registration date is available it assumes about 6 months.

## Orders

**Order ID** format: `ORD-YYYYMMDD-XXXX` (4 random characters, checked for uniqueness).

**Two status vocabularies exist today:**

| Where | Statuses |
|---|---|
| Customer tracker | Received → In Preparation → Quality Check → Ready for Pickup → Completed |
| Staff POS / Monitoring | Order Cooking → Order Serving → Order Served |

New orders start as `In Preparation`. When staff mark an order **Order Served** (or Completed) the time is recorded and the order is **auto-removed after 5 minutes**.

**Stock:** customer-style orders reduce stock and fail with "<item> does not have enough stock" when stock is short. Staff POS orders skip the check. Stock is entered when saving a catalog item.

**Discount:** PWD / Senior citizen = **20 % off the subtotal**, only after an ID number and ID photo are provided.

**Media visibility:** each order has a **client visibility** switch, and each attachment has its own public flag. Customers only see files that pass both.

## Reviews and proof of purchase (ReviewsContext)

- A review needs a **proof image**; rating is forced into 1–5.
- If an **order ID** is given it must belong to that shop and customer, and the review must be within **48 hours** of the order being completed. A matching order makes the review `APPROVED` and *verified purchase*; otherwise it is `PENDING_VERIFICATION`.
- Owners (Settings → Verification) can **approve** or **reject** pending proofs; a dispute can be **escalated**.
- A shop's average rating counts only `APPROVED` reviews.
- QR scans of a shop code are counted per shop.

## Uploads

| Rule | Value |
|---|---|
| Types | JPEG, PNG, WebP only |
| Max size | 5 MB (client check, then server check) |
| Server processing | Verified, rotated, resized to max 4096 px, **re-encoded** (EXIF/GPS removed), stored under a random name |
| Fallback | If the server is unreachable the image is kept in the browser |

## Connect matching

| Rule | Value |
|---|---|
| Max message | 2,000 characters |
| Local match | Same first 3 ZIP digits, immediately |
| Open match | After 1.5 s, or no ZIP given |
| Re-match | Never the same person after pressing **Next** |
| Retry | Server retries matching every second while anyone waits |

## Where data lives

| Data | Storage | Key / table |
|---|---|---|
| Accounts, roles, approval, password hash, sessions | **Server – PostgreSQL** | `app_users`, `shops`, `role_audit_log` |
| Uploaded image files | **Server – disk** (`uploads/images`) | served at `/uploads/...` |
| Rate limits | **Server – Redis** | `ratelimit:*` |
| Logged-in user and public account list (cache) | Browser `localStorage` | user and accounts keys |
| Social posts | Browser | `minimal_site_social_posts` |
| Saved bookmarks | Browser | `minimal_site_saved_posts` |
| Community listings | Browser | `minimal_site_community_listings_food` / `_product` / `_services` |
| Listing likes and comments | Browser | `minimal_site_liked_*`, `minimal_site_likes_count_*`, `minimal_site_comments_*` |
| ZIP code | Browser | `minimal_site_user_zipcode` |
| Personal note | Browser | `minimal_site_user_note` |
| Orders, reservations, inventory | Browser (synced across tabs) | `minimal_site_operations` |
| Shop settings (visibility, PIN, mode) | Browser | `minimal_site_shop_settings` |
| Unlocked PIN pages | Browser **session** | `minimal_site_unlocked_pages` |
| Reviews and QR scans | Browser | `minimal_site_reviews`, `minimal_site_qr_scans` |
| Shop chat messages | Browser | `minimal_site_shop_chats` |
| Image cache | Browser **IndexedDB** | `MinimalSiteImageDB` |
| 18+ Age verification & Rules agreement | Browser `localStorage` | `tt_age_rules_verified_v1` |
| Connect queue and rooms | Server **memory** | lost on restart |

> [!WARNING]
> Anything stored in the browser is visible only on that device and is lost if the visitor clears site data. A shop owner using a tablet at the counter and a phone at home will **not** see the same orders. See [Known Gaps](08-known-gaps-and-roadmap.md).

## Age & Philippine Legal Compliance Rules
1. **Age Requirement (18+)**: TastyTeasy strictly requires users to be 18 years of age or older (`AgeGateModal`). Unverified visitors cannot enter without verifying age and agreeing to the community code of conduct.
2. **Safe Spaces Act (RA 11313) & Anti-OSAEC (RA 11930 / RA 9775)**: Zero tolerance for gender-based cybersexual harassment, sexual advances, or lewd/NSFW content. Mandatory reporting and permanent ban.
3. **Food, Products & Services Sharing Welcomed**: Users are fully encouraged to discuss local culinary offerings, artisan crafts, and creative services across the platform and in Connect chats. Commercial offerings must be lawful, authentic, and non-fraudulent (Consumer Act RA 7394 & E-Commerce Act RA 8792).
4. **Data Privacy Act (RA 10173)**: Absolute prohibition on doxxing, publishing, or soliciting personal mobile numbers, home addresses, social handles, or GCash/bank passwords.
5. **Cybercrime Prevention Act (RA 10175)**: Prohibition on cyber-libel, cyber-bullying, harassment, and threats.
6. **Anti-Fraud & Illegal Gambling (PD 1602 / RA 8792)**: Prohibits scams, counterfeit schemes, and illegal gambling promotion.

## Built-in demo content

The site ships with sample data so pages are not empty:
- 4 starter social posts, 5 sample items per Food / Product / Services tab.
- 3 demo shops: *Grandma's Heritage Kitchen*, *Artisan Crafts & Essentials*, *Serene Living & Retreats*.
- 3 demo orders (`ORD-2026-F92A`, `ORD-2026-B44E`, `ORD-2026-S11X`) and a sample shop chat.
- Sample member histories for *User101* and *FoodExplorer* in the member modal.

Replace or remove these before launch so real customers do not see fictional shops and orders.
