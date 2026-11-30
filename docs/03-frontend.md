# 03 – Frontend

[← Index](README.md)

## Structure (`src/`)
```
App.jsx / main.jsx       Routing, role switching, provider tree
auth/                    Login / signup
components/              Shared UI (Navbar, DashboardShell, ErrorBoundary, PinProtectedWrapper,
                         VisibilityGuard, TransactionTracker, cards, skeletons, modals)
connect/                 Anonymous chat UI
context/                 AuthContext, ShopSettingsContext, OperationsContext,
                         ReviewsContext, ChatContext
home/ food/ product/ services/   Public discovery pages
owner/                   Owner profile, settings, shop, ingredients, shop page
operations/              Orders, POS, calendar, analytics, reservations, monitoring
dev/                     Moderator dashboard + account management
social/                  Post modal, review verification, account modal
user/                    UserHub, UserProfile
utils/                   accountApi (fetch wrapper), imageDb (upload), location,
                         formatting, shopData, userMilestones
data/                    Static directory data
```

## Provider tree
`ErrorBoundary → AuthProvider → ShopSettingsProvider → HashRouter → OperationsProvider → ReviewsProvider → ChatProvider → AppShell`

## Routing and access control
- `AppShell` picks the layout: pending/declined users get the review notice; `Dev` is forced to `/dev`; Owners get `AdminLayout`; guests/users get the book-style layout.
- `RoleRoute` (role allow-list) and `VerifiedOwnerRoute` (Owner + `is_verified`) guard routes.
- `HashRouter` is used, so URLs look like `/#/shop/...` and need no server rewrite rules.

> [!IMPORTANT]
> Frontend guards are UX only. Real authorization is enforced by the API.

## State and persistence
| Data | Where it lives today |
|---|---|
| Accounts, auth, moderation | **Server** (PostgreSQL via API) |
| Uploaded images | **Server** (disk) |
| Operations (orders, inventory, POS), shop settings, reviews, chat history | **Browser `localStorage`** (operations also broadcast between tabs) |

Operational data is not yet server-persisted — see [Known Gaps](08-known-gaps-and-roadmap.md).

## API client
`utils/accountApi.js`: `fetch` with `credentials: 'include'`, base URL from `VITE_API_BASE_URL` (empty = same origin), normalises FastAPI error details into `Error` messages.

## Build and dev
```bash
npm install
npm run dev        # Vite on :5173, proxies /api -> 127.0.0.1:8000 (incl. WebSocket)
npm run dev:api    # Uvicorn on :8000 (Windows venv path in package.json)
npm run build      # outputs dist/
npm run lint       # Oxlint
```
