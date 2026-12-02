# UniEats — Sukkur IBA University Cafeteria Ordering System

Single-cafeteria food ordering platform (React + Vite frontend, Node/Express API, MongoDB Atlas).
**Status:** Phase 3 complete — backend API + student-facing frontend (home, auth, menu, food detail, cart, profile). Checkout and order tracking (Phase 4), staff dashboard (Phase 5) and admin dashboard (Phase 6) are next.

> Sample menu items and prices created by the seed script are placeholders, not the real cafeteria menu.

## Run the backend locally

```bash
cd backend
npm install
cp .env.example .env        # then fill in MONGODB_URI, JWT_SECRET (and Cloudinary keys for image uploads)
npm run seed                # sample categories + demo food + default cafeteria settings
npm run create-admin        # prompts for admin name/email/password (password hidden, min 12 chars)
npm run dev                 # API on http://localhost:5000/api
```

- Local standalone `mongod` (no replica set)? Set `USE_TRANSACTIONS=false`. MongoDB Atlas works with the default.
- Health check: `GET /api/health`

## Run the frontend locally

```bash
cd frontend
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:5000/api
npm run dev                 # http://localhost:5173
```

The backend must be running, and `CLIENT_URL` in `backend/.env` must be `http://localhost:5173`.

## Run the automated end-to-end test (94 checks)

Use a throw-away database, never production:

```bash
SMOKE_API=http://localhost:5000/api SMOKE_ADMIN_EMAIL=you@example.com SMOKE_ADMIN_PASSWORD=... npm run smoke-test
```

## Folder layout

```
backend/    config, controllers, middleware, models, routes, services, validators, scripts
database/   seed.js (wrapper), README (export/restore guide added in Phase 8)
frontend/   React + Vite app: src/{components,pages,layouts,services,context,hooks,styles}
```

Full documentation (API reference, deployment, database export/restore) is completed in Phase 8.
