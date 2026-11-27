# Stockroom — warehouse-api

Django REST API for a fixed 5×5 warehouse: JWT login, backend-enforced ADMIN/AUDITOR/TECHNICIAN permissions, transactional pallet transfers, shuttle status, occupancy reporting and user administration. SQLite is used locally; a TLS PostgreSQL DATABASE_URL is supported for hosting.

## Project and deployment status

- API repository URL: not published (approval required).
- UI repository URL: not published (approval required); companion project name `warehouse-ui`.
- Hosted API/UI URLs: not deployed (provider authorization required).
- [API design](DESIGN.md) · [AI usage and verification](AI_USAGE.md)
- Side-by-side checkout: [frontend setup and complete deployment instructions](../warehouse-ui/README.md), [full system design](../warehouse-ui/DESIGN.md). Replace sibling links with real public GitHub URLs after publication. There are no cross-repository runtime imports.

## Requirements and installation

Python 3.12 (tested 3.12.2); SQLite included with Python. UI requires Node 20.19+ (tested 20.19.4) and npm 10+. PostgreSQL is optional for local work and required for persistent hosted deployment.

```sh
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `.env` with a unique `DJANGO_SECRET_KEY` and choose all six EVAL credential values. Generate a secret with `python -c 'import secrets; print(secrets.token_urlsafe(48))'`. Passwords have no defaults and are never stored in source. Django loads this repository's `.env` without overriding existing process environment. Keep `.env` private.

```sh
python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```

Health: `http://127.0.0.1:8000/health/`. Any free port can replace 8000. For UI:

```sh
cd ../warehouse-ui
npm install
VITE_API_BASE_URL=http://127.0.0.1:8000 npm start
```

Allow its exact origin in CORS_ALLOWED_ORIGINS. With verification ports 8017/5177, set CORS_ALLOWED_ORIGINS to `http://127.0.0.1:5177`. `DJANGO_DEBUG=false` is the default and is safe for local JSON APIs; set true only while debugging locally.

## Configuration

| Variable | Default / meaning |
|---|---|
| DJANGO_SECRET_KEY | Required, stable high-entropy signing secret |
| DJANGO_DEBUG | false |
| DJANGO_ALLOWED_HOSTS | `127.0.0.1,localhost`; comma-separated hostnames, no schemes |
| CORS_ALLOWED_ORIGINS | `http://localhost:5173,http://127.0.0.1:5173`; exact origins |
| SQLITE_PATH | Absolute API-root `db.sqlite3` unless supplied; supplied relative paths resolve from working directory |
| DATABASE_URL | Optional PostgreSQL URL; takes precedence over SQLite, use `sslmode=require` when hosted |
| JWT_ACCESS_MINUTES | 15 |
| JWT_REFRESH_HOURS | 8 |
| EVAL_ADMIN_USERNAME / EVAL_ADMIN_PASSWORD | Required by seed_demo |
| EVAL_AUDITOR_USERNAME / EVAL_AUDITOR_PASSWORD | Required by seed_demo |
| EVAL_TECHNICIAN_USERNAME / EVAL_TECHNICIAN_PASSWORD | Required by seed_demo |

Only the seed command requires EVAL credentials; migration, health and normal server startup do not. Example usernames: `demo_admin`, `demo_auditor`, `demo_technician`; choose private passwords. The seed reads credentials exclusively from environment (including explicitly configured dotenv), uses Django password hashing, and never prints passwords. Distinct usernames are required. Existing non-demo username collisions abort the seed instead of taking over the account. Repeated seeds update only marked demo users, create missing grid/shuttle/history rows, and preserve unrelated users, active stock and existing history. Seeding reactivates demo accounts deliberately; do not reuse demo credentials for real personnel. No destructive reset command is supplied.

`evaluation.json` configures allowed hosts, evaluator-substituted `{ui_url}` CORS, seed setup and `/health/`. The evaluator must supply DJANGO_SECRET_KEY and the six EVAL values. Run migrations before seed. `SQLITE_PATH` is honored by every management/server command.

## API reference

All endpoints below require a Bearer JWT except login, refresh and health. Login POST accepts username/password and returns access/refresh. Send `Authorization: Bearer <access>` on API requests. Never include credentials in query strings or logs.

| Method | Path | Access |
|---|---|---|
| POST | /api/auth/login/ | Public, valid active user |
| POST | /api/auth/refresh/ | Valid refresh JWT |
| GET | /api/auth/me/ | Any authenticated role |
| GET | /api/warehouse/map/ | Any role; 25 positions with nested pallet/null |
| GET | /api/warehouse/locations/ | Any role |
| GET | /api/warehouse/locations/{id}/ | Any role; pallet details included |
| POST | /api/warehouse/load/ | ADMIN, TECHNICIAN |
| POST | /api/warehouse/unload/ | ADMIN, TECHNICIAN |
| GET | /api/shuttle/ | Any role; shuttle array |
| GET | /api/dashboard/ | ADMIN, AUDITOR; actual current counts + active pallets |
| GET | /api/dashboard/history/ | ADMIN, AUDITOR; current seven-day window |
| GET, POST | /api/users/ | ADMIN |
| GET, PATCH | /api/users/{id}/ | ADMIN |
| POST | /api/users/{id}/reset-password/ | ADMIN |
| GET | /api/schema/, /api/docs/ | Authenticated OpenAPI / Swagger |
| GET | /health/ | Public, SELECT 1 database check |

Load JSON: `{"pallet_number":"SYNTH-unique","barcode":"BAR-unique","product_name":"Synthetic widget","quantity":5,"location":2}`. Obtain the numeric destination ID from the map; never assume ID 2 means a particular cell. A1 and occupied destinations are rejected. Empty/duplicate identifiers and non-positive/non-integer quantities return field errors. POST success is 201.

Unload JSON: `{"location":2}`. Unloading archives a pallet by setting its location to null (200). Archived identifiers remain reserved. Empty, nonexistent or transfer destinations are rejected. Neither stock API offers arbitrary edits or deletion.

Create user JSON: username, password, role (AUDITOR or TECHNICIAN); optional is_active. PATCH supports username, role, is_active and write-only password. Reset-password JSON: `{"password":"<privately chosen strong password>"}`. Only trusted seed/bootstrap administration creates ADMIN users; API role elevation is disallowed. The final active administrator cannot be deactivated/demoted; DELETE is not exposed. User representations contain id, username, role, is_active only. Anonymous access returns 401, wrong role 403, invalid input 400, write conflicts 409. Validation response bodies contain field messages or detail; uniqueness and DB constraints are final guards.

## Schema and project layout

```text
manage.py
config/                  settings, URLs, WSGI/ASGI
accounts/                custom User, admin permissions, serializers/viewset
  migrations/0001_initial.py
warehouse/               Location, Pallet, Shuttle; stock/read APIs; tests
  migrations/0001_initial.py
  management/commands/seed_demo.py
dashboard/               OccupancyHistory and auditor APIs
  migrations/0001_initial.py
verify_setup.py          fresh temporary DB reproducibility verification
requirements.txt
render.yaml
evaluation.json
```

Migrations follow Django's app-local `migrations/` convention, not one flattened cross-app migration directory. Location is one-to-zero/one active pallet; unloaded records retain a null FK. Unique code, coordinates, pallet number, barcode and date are indexed/constraint-backed. Quantity, role, coordinates, transfer designation, history sum and battery have DB constraints. All stock-changing operations are atomic. PostgreSQL row locks serialize writes to a destination; SQLite uses writer locking with unique constraints and 409 conflict handling. See DESIGN for caveats on direct ORM writes and token revocation.

History is **deterministic synthetic daily snapshot data**, not reconstructed transaction history. Each day sums to 24. Current dashboard numbers derive from actual non-null pallet locations, not history rows. Re-run the seed if evaluating on a later date to fill the current seven-day chart window; existing snapshots are preserved.

## Verification

```sh
python manage.py test
python verify_setup.py
python manage.py makemigrations --check --dry-run
python manage.py check
python manage.py collectstatic --noinput
python manage.py spectacular --validate --fail-on-warn --file /tmp/warehouse-openapi.yaml
```

`verify_setup.py` needs the six EVAL values and secret. It creates a fresh SQLite file in a temporary directory, migrates, seeds twice, checks counts (25 locations, 24 storage, one shuttle, seven history records, three users), and automatically removes only that temporary directory. It never resets your application DB.

**Actual verification on 2026-11-27:** nine Django tests passed; fresh migration + repeated seed assertions passed; no missing migrations; system check clean; 154 static files collected; OpenAPI validated with `--fail-on-warn`; pip-audit reported zero known vulnerabilities after upgrading Django/DRF/python-dotenv and the venv's pip. Frontend strict production build passed; nine real Chromium E2E tests passed against React + this Django API, including concurrent competing loads and cross-session polling. No tests skipped. For E2E commands and full reports see the UI README. PostgreSQL and hosted infrastructure have not been exercised.

## Deployment preparation (authorization required)

Use **Render Free Python web service + Neon Free persistent PostgreSQL**, with **Vercel Hobby** for UI. Do not use local SQLite on Render; the filesystem is ephemeral. Do not use Render's expiring free Postgres for durable submission. Official terms checked 2026-11-27: [Render Free](https://render.com/docs/free), [Render no-payment first deploy](https://render.com/docs/your-first-deploy), [Neon free/no-card pricing](https://neon.com/pricing), [Neon quotas](https://neon.com/faqs/free-plan-limits-and-quotas), [Vercel Hobby](https://vercel.com/docs/plans/hobby). Free quotas, sleep and account eligibility apply. No deployment was performed or billing authorized.

1. After your explicit approval, publish API and UI as separate public repositories. Record real URLs; no remotes are preconfigured.
2. Create Neon Free project; keep its TLS Postgres connection string private.
3. Connect API repo to Render as a Blueprint using `render.yaml`. Retain Free plan. Supply DATABASE_URL, exact Render hostname in DJANGO_ALLOWED_HOSTS and exact UI HTTPS origin in CORS_ALLOWED_ORIGINS. The Blueprint generates the secret, collects static assets, and starts `migrate --noinput && gunicorn ...` with the provider's PORT. It never seeds/resets automatically.
4. To seed without a paid Render shell, locally export the Neon DATABASE_URL and six EVAL variables, activate this venv, run `python manage.py migrate --noinput` and `python manage.py seed_demo`. Unset DATABASE_URL afterward. Never paste the connection string into Git or support logs.
5. Deploy UI on Vercel Hobby, build `npm run build`, output `dist`, with VITE_API_BASE_URL set to the real Render HTTPS origin. Its vercel.json handles SPA routes. Update Render's CORS to the exact resulting UI origin and restart.
6. Verify health, all roles, a real load/unload, HTTPS/CORS, data persistence after API restart, and hosted Playwright. Only then fill real hosted URLs/results in READMEs.

Render sleeps after 15 minutes idle and can take about a minute to wake; 750 free instance hours/workspace/month apply. Neon compute sleeps after five idle minutes but storage persists; at verification Free included 1 GB/project, 100 CU-hours/project/month, 5 GB public transfer. Four-second UI polling can keep compute awake. Quota exhaustion can suspend service until reset; do not upgrade to a paid plan automatically. If any account workflow demands a card, stop and reassess eligibility.

## Known limitations

Synthetic shuttle/history; no controller integration, real event audit ledger or scheduled historical snapshots. No pagination or large-warehouse tuning. JWT logout/password reset does not revoke already issued refresh tokens; expiry and per-request active-user checks apply. Browser tokens use sessionStorage, with XSS trade-offs. MFA and edge rate limiting are deferred. PostgreSQL locking and hosted deployment still need verification with authorized infrastructure. The free-tier deployment is preparation, not a production SLA. More detail: [DESIGN](DESIGN.md).
