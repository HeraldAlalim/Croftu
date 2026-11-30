# TastyTeasy Documentation

Derived from the code in this repository. Read [08 – Known Gaps](08-known-gaps-and-roadmap.md) **before** going live.

## Contents
| # | Document | What it covers |
|---|---|---|
| 01 | [Features](01-features.md) | Roles, public/owner/moderator features, routes |
| 02 | [Architecture](02-architecture.md) | System diagram, services, request flow |
| 03 | [Frontend](03-frontend.md) | React app structure, routing, state, build |
| 04 | [Backend](04-backend.md) | API + QR services, endpoints, middleware, chat, uploads |
| 05 | [Database](05-database.md) | PostgreSQL schema, Redis, backups |
| 06 | [Security & Configuration](06-security-and-configuration.md) | Security controls, environment variables |
| 07 | [Ubuntu Hosting Plan](07-hosting-ubuntu.md) | Server setup, deploy, Caddy, operations, scaling |
| 08 | [Known Gaps & Roadmap](08-known-gaps-and-roadmap.md) | Pre-launch checklist and phases |
| 09 | [Website Guide](09-website-guide.md) | Every public/customer page: Socials, Food, Product, Services, Shop, Connect, Auth, Profile |
| 10 | [Owner & Moderator Guide](10-owner-and-moderator-guide.md) | Dashboard, POS, reservations, calendar, monitoring, analytics, settings, PIN, moderation |
| 11 | [Business Rules & Data](11-business-rules-and-data.md) | Approval flow, ratings, tiers, orders, reviews, uploads, where data is stored |
| – | [Study Guide](study-guide.md) | Original beginner walkthrough of the Vite/React scaffold (outdated) |

**Reading order:** to understand *what the website does*, read 09 → 10 → 11. To *build or host it*, read 02 → 07 → 08.

## Overview

TastyTeasy is a local-business platform. Customers discover food, product and service
shops, read and post reviews, and chat anonymously. Shop owners run their business with
POS, order monitoring, inventory, reservations and analytics. Moderators ("Dev" role)
approve accounts.

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7 (`HashRouter`), Vite 8, vanilla CSS, `@tanstack/react-virtual`, Oxlint |
| API | Python 3.12, FastAPI, Uvicorn, Pydantic |
| Auth | Argon2id password hashing, HS256 JWT in an HttpOnly cookie (`tt_session`) |
| Database | PostgreSQL 16 (via `psycopg` 3) |
| Cache / rate limit | Redis 7 |
| QR / PDF | `qrcode`, `Pillow`; separate `qr_service` |
| Images | Pillow re-encoding, stored on disk under `uploads/` |
| Reverse proxy / TLS | Caddy 2 (automatic HTTPS) |
| Packaging | Docker Compose (dev + prod override) |
