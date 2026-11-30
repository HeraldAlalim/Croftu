# 08 – Known Gaps & Roadmap

[← Index](README.md)

Findings from reading the code. Resolved items are omitted; the remaining IDs are retained for existing references. Fix these before relying on the [hosting plan](07-hosting-ubuntu.md).

| # | Severity | Issue | Fix |
|---|---|---|---|
| 2 | High | **Operational data (orders, inventory, POS, reviews, chat history, shop settings) lives in browser `localStorage`.** The tables exist but no endpoints use them, so data is per-device. | Build REST endpoints for orders/inventory/reviews/shops and migrate contexts to the API. |
| 4 | High | **Connect WebSocket state is in-memory while two API replicas run behind a load balancer**: users on different replicas may never match; IP affinity is not a correctness guarantee. | Move matchmaking state to Redis or run one API replica. |
| 7 | Medium | `/api/reviews` and `/api/shop-verifications` are stubs that save nothing. | Persist to `reviews` / `shop_verifications`. |
| 8 | Medium | Uploads aren't recorded in `uploaded_images`; the directory is public with no cleanup. | Insert metadata rows; add orphan cleanup; back up the volume. |
| 9 | Medium | QR scan counts are in process memory. | Store in Redis/Postgres. |
| 10 | Medium | No notification (email) when accounts are approved/declined. | Add email notifications. |
| 11 | Medium | Application rate limits do not protect the host/network from volumetric DDoS, and the public deployment has no CDN/WAF configured by this repository. | Before public launch, use upstream DDoS protection and restrict direct origin access; see [hosting](07-hosting-ubuntu.md#before-public-launch-upstream-ddos-protection). |
| 13 | Low | `nginx.conf` is stale and unused (Caddy is the proxy). | Delete it or document as an alternative. |
| 15 | Low | No automated tests or CI. | Add pytest and a GitHub Actions pipeline. |
| 16 | Low | Root `README.md` is the Vite template; `study-guide.md` is outdated. | Link these docs from the README. |
| 17 | High | **Demo/seed data ships in the app** (sample posts, listings, 3 shops, 3 orders, a sample chat, `User101` histories). Real visitors would see fictional content, and the shop chat/orders are shared per browser only. | Remove or gate seed data behind a dev flag before launch. |
| 18 | Medium | **Customer reviews cannot be submitted from the UI.** `ReviewsContext.submitReview` is never called, and `social/ReviewVerification.jsx` is not routed (dead code; the live queue is in Owner Settings → Verification). | Build the review form (proof image + order ID) and remove the dead file, or wire it up. |
| 19 | Medium | **Two order-status vocabularies** (tracker: Received…Completed; staff: Order Cooking/Serving/Served) and new orders start as `In Preparation`, which the staff buttons do not include. | Define one status list and map it to both views. |
| 20 | Medium | **Stock defaults to 0**, so Customer POS orders fail "not enough stock" unless the owner set a stock number, and Analytics flags every item as low stock. | Default untracked items to "unlimited", or require stock when listing. |
| 21 | Medium | **Staff PIN is stored in browser storage** (`minimal_site_shop_settings`, default `1234`) and checked client-side only; it is a convenience lock, not real security. | Move PIN verification to the API (hashed). |
| 22 | Low | **2FA toggle is cosmetic**: it saves a flag and shows a message but no SMS/authenticator is involved. | Implement TOTP or hide the toggle. |
| 23 | Low | Category lists differ between the browse tabs and the "Share Now" form (for example Product: *Bag* vs *Bags/Pantry*; Services: *Staycation/Studio* vs *Workshop/Experience*), so community listings may not appear under a filter. | Use one shared category list. |
| 24 | Low | "POSTED" lock on the Socials post button resets on reload, so the one-post-per-session rule is not enforced. | Enforce on the server or remove the rule. |
| 25 | Low | `Navbar.jsx` (top nav with notifications) is hidden on all user pages and only shows on other routes; most routes never render it. | Remove or finish it. |

## Roadmap
1. **Phase 1 – Launchable:** items 2, 4, backups, monitoring, DNS/TLS.
2. **Phase 2 – Real data:** server-side orders, inventory, reviews, shop verification; image metadata; Redis-backed QR analytics.
3. **Phase 3 – Scale and quality:** Connect on Redis, CI/CD, Alembic, tests, email notifications, object storage + CDN.
