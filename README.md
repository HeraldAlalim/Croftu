# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

## QR review service

The QR microservice lives in `qr_service/` and generates PNG/SVG review QR codes, redirects scans to the shop's Social review page, and exposes per-shop scan totals.

```powershell
pip install -r qr_service/requirements.txt
uvicorn qr_service.main:app --reload --port 8001
```

The account API uses port 8000, so the standalone QR service uses port 8001. Set `PUBLIC_APP_URL` and `QR_SERVICE_URL` in the Python service for deployed environments.

## Self-Hosted Account Authentication & PostgreSQL Database

All account records, session tokens, passwords, and moderation decisions are stored natively in PostgreSQL. Firebase has been fully replaced with Argon2id password hashing and signed JWT session cookies.

- User and Owner accounts are created with a chosen username and password.
- Moderator (`Dev`) accounts can be created by an existing moderator; public registration cannot grant moderator privileges.
- Passwords are hashed with Argon2id; session cookies use HttpOnly, SameSite=Strict, and Secure in production.

### Ubuntu Server Setup:
1. Initialize the PostgreSQL database on Ubuntu:
   ```bash
   bash database/setup_ubuntu_db.sh
   ```
2. Configure `.env` from `.env.server.example` with strong database/Redis secrets, `JWT_SECRET`, and the production domain/CORS origin.
3. Start the FastAPI backend and QR service or run via Docker:
   ```bash
   docker compose up --build
   ```

## Zero-open-port Cloudflare Tunnel deployment

For the isolated Ubuntu deployment profile with no public host/router ports, see [deployment/self-host/README.md](deployment/self-host/README.md). It includes Cloudflare Tunnel, private Docker networks, host firewall setup, moderated-content APIs, encrypted PostgreSQL backups, and operational cautions.
