# UniEats — Sukkur IBA University Cafeteria Ordering System

Single-cafeteria food ordering platform (React + Vite frontend, Node/Express API, MongoDB Atlas).
**Status:** Phases 1–6 complete. Student site (menu, cart, checkout with pickup slots, order tracking), staff dashboard (live orders, menu management, photo upload) and admin dashboard (stats, users, categories, cafeteria settings) all work. Still to do: UI redesign, deployment guide and database export (Phases 7–8).

## Features

- **Students:** register (any valid email + Student ID), browse/search the menu, cart saved in the database, checkout with ASAP or a time slot, cash on pickup, order history, live status tracking (auto-refreshes), cancel while Pending.
- **Staff:** live order board (auto-refresh every 10 s, new-order alert, tab-title counter), Accept → Preparing → Ready → Completed (cash received), reject/cancel with a reason, order history with date/status/number filters, full menu management with Cloudinary photo upload and an availability switch.
- **Admin:** everything staff can do, plus statistics, student/staff accounts (create staff, suspend, reset password, delete), categories, and cafeteria settings (opening hours, open days, slot length, capacity per slot, pause ordering).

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

## Image uploads (Cloudinary)

Create a free Cloudinary account and put `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` in `backend/.env` (on Render: Environment tab). Staff then upload photos from Menu → Add/Edit item. Images live on Cloudinary, so they survive deployments and restarts. Replaced, removed or abandoned photos are deleted from Cloudinary automatically.

## Automated tests

`npm run upload-test` (in `backend`) checks the whole upload pipeline using a fake Cloudinary client, so it needs no keys.

## Run the automated end-to-end test (95 checks)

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
