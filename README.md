# Warehouse Management System

A full-stack warehouse management application for a fixed 5×5 warehouse grid.
Loading and unloading pallets is API-driven, transactional, and protected by
backend-enforced role permissions.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui-style components, Recharts |
| Backend | Python 3.12, Django 5.2 LTS, Django REST Framework, SimpleJWT |
| Database | SQLite locally · PostgreSQL for hosted deployment |
| E2E tests | Playwright (Chromium) |
| API docs | drf-spectacular (OpenAPI + Swagger UI) |

## Repository layout

```text
warehouse-api/   Django REST API — auth, warehouse, dashboard, users, seed
warehouse-ui/    React frontend — map, load/unload, shuttle, analytics, admin
```

Each project is an independent app at a repository subdirectory with its own
README, environment template, dependency manifest and test setup. See:

- [warehouse-api/README.md](warehouse-api/README.md) — API setup, endpoints, config
- [warehouse-ui/README.md](warehouse-ui/README.md) — UI setup, E2E suite, deployment guide
- [warehouse-ui/DESIGN.md](warehouse-ui/DESIGN.md) — architecture and decisions
- [warehouse-ui/AI_USAGE.md](warehouse-ui/AI_USAGE.md) — verification record

## Features

- 25 locations A1–E5; A1 is a transfer point, the other 24 store one pallet each.
- JWT login with three roles:
  - **ADMIN** — everything, plus user management and auditor dashboard.
  - **AUDITOR** — map, pallet details, shuttle, statistics, 7-day occupancy chart.
  - **TECHNICIAN** — map, pallet details, shuttle, load/unload pallets.
- Pallet load/unload with validation, atomic transactions and unique constraints.
- Unloading archives the pallet (location cleared) rather than deleting it.
- Live warehouse map polling every 4 seconds, multi-session aware.
- Shuttle status with battery indicator (synthetic telemetry).
- Admin user management: create, assign AUDITOR/TECHNICIAN, reset password,
  activate/deactivate; final active admin is protected.
- Idempotent `seed_demo` command driven entirely by `EVAL_*` environment
  variables — no hardcoded passwords.
- `/health/` readiness endpoint and authenticated OpenAPI schema.

## Quick start

### Backend (Python 3.12)

```sh
cd warehouse-api
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # fill DJANGO_SECRET_KEY + six EVAL_* values
python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8017 --noreload
```

### Frontend (Node 20.19+)

```sh
cd warehouse-ui
npm install
API_BASE_URL=http://127.0.0.1:8017 PORT=5177 npm start
```

Then sign in at `http://127.0.0.1:5177` with the demo users created by
`seed_demo` (`EVAL_ADMIN_USERNAME`, `EVAL_AUDITOR_USERNAME`,
`EVAL_TECHNICIAN_USERNAME` — passwords are whatever you put in `.env`).

## Testing

```sh
# Backend — 9 Django tests
cd warehouse-api && .venv/bin/python manage.py test

# Frontend — 9 Chromium E2E tests (UI + API must be running)
cd warehouse-ui && npx playwright install chromium
UI_BASE_URL=http://127.0.0.1:5177 API_BASE_URL=http://127.0.0.1:8017 npm test
```

Last verified 2026-11-27: **9/9 backend tests and 9/9 E2E tests pass**;
`npm audit` and `pip-audit` report zero known vulnerabilities.

## Deployment

Prepared for **Vercel Hobby** (UI) + **Render Free** (API) + **Neon Free**
(persistent PostgreSQL). See the deployment section in
[warehouse-ui/README.md](warehouse-ui/README.md) for step-by-step instructions —
deployment requires your own provider accounts and is not yet performed.

## Security notes

- No `.env`, secrets, credentials or databases are committed.
- All permissions are enforced on the Django backend, not just hidden in the UI.
- Passwords are hashed with Django validators/hashing and never returned by APIs.
