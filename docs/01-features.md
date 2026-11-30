# 01 – Feature Catalogue

[← Index](README.md)

> This is the summary. For page-by-page detail see [09 – Website Guide](09-website-guide.md), [10 – Owner & Moderator Guide](10-owner-and-moderator-guide.md) and [11 – Business Rules & Data](11-business-rules-and-data.md).

## Roles
| Role | How obtained | Capabilities |
|---|---|---|
| **Guest** | Not logged in | Browse Social, Food, Product, Services, Connect, shop pages |
| **User** | Sign-up (default). Needs moderator approval (`pending → approved/declined`) | Everything a guest can, plus profile, reviews, order tracking, QR scanning |
| **Owner** | Sign-up with `requested_role=Owner`; verified by moderator (`is_verified`) | Dashboard, shop profile, settings, ingredients/inventory, POS, orders, calendar, reservations, order monitoring, analytics (verified only) |
| **Dev (Moderator)** | Created by an existing moderator or provisioned through a trusted database-admin session | Review/approve/decline accounts, edit accounts, dev dashboard |

## Public / customer features
- **18+ Age Verification & Legal Rules Gate (`AgeGateModal`)** – Un-dismissible entrance pop-out requiring confirmation of 18+ age and agreement to Philippine legal standards (RA 11313 Safe Spaces Act, RA 10173 Data Privacy, RA 10175 Cybercrime Prevention) before website entry.
- **Social feed (`/`, `/social`)** – posts, reviews, feed cards, post modal, review verification, user account modal.
- **Directory pages** – Food (`/food`), Product (`/product`), Services (`/services`) with category scroller, directory/marketplace cards, showcase banners and skeleton loaders.
- **Shop page (`/shop/:shopEmail`)** – public shop profile; target of QR scans.
- **Connect (`/connect`)** – anonymous 1-to-1 live chat (WebSocket) with strict room rules (18+ only, zero tolerance for sexual/NSFW topics under RA 11313, full support and sharing of food, products, and services). See [Backend](04-backend.md#connect-anonymous-chat).
- **User profile (`/profile`)** – account details, milestones/badges, shop QR (owners).
- **Transaction tracker (`/track`, `/transaction`)** – order status for customers.
- **Customer POS / reservation (`/pos-customer`, `/reservation`)** and **live order board (`/order-monitoring`)** – shown on public terminals behind a `VisibilityGuard`.
- **Auth (`/login`, `/signup`)** – username + password; policy: 8–128 chars, not equal to username, not in a common-password list.
- **Account review gate** – users whose status is not `approved` see an "awaiting review / declined" screen instead of the community.

## Owner features
| Route | Feature |
|---|---|
| `/owner/profile` | Owner profile and verification application |
| `/owner/settings`, `/settings` | Shop settings, verification queue (tab `verification`) |
| `/owner/information` | Business information |
| `/owner/shop` | Shop management (name, cover photo, offerings) |
| `/ingredients` | Ingredient / inventory stock |
| `/orders`, `/pos-staff` | Staff POS terminal (**Staff-PIN protected**) |
| `/pos-reservation` | Reservation POS |
| `/calendar` | Calendar of orders/reservations |
| `/order-monitoring` | Live order board (**PIN protected**) |
| `/analytics` | Financial metrics (**verified owners only, PIN protected**) |
| Discount verification | `DiscountVerificationModal` for PWD/senior-type discount checks |
| Shop QR | PNG + printable PDF sign for review collection |

## Moderator features
- `/dev` dashboard, `/dev/users` account management.
- List all User/Owner accounts, approve/decline with reason, edit account data.
- Every decision is written to `role_audit_log`.

## Cross-cutting
- `ErrorBoundary` around the app and every route group.
- Role-based layouts: cream "book-style" mobile shell for guests/users, `DashboardShell` for owners/mods.
- Cross-tab sync of operations data via `BroadcastChannel`.
- Image upload with validation and metadata stripping.
- Redis-backed sliding-window rate limiting (in-memory fallback in dev).
