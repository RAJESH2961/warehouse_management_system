# Stockroom — warehouse-ui

A working, API-connected warehouse management dashboard with a responsive 5×5 map, JWT authentication, role-specific navigation, pallet loading/unloading, shuttle telemetry, Recharts occupancy analytics, and administrator user management.

## Delivery status and links

- UI project: this repository (`warehouse-ui`). Public GitHub URL: **not published; awaiting approval**.
- API project: companion `warehouse-api`. Public GitHub URL: **not published; awaiting approval**.
- Hosted UI/API URLs: **not deployed; account authorization required**. No example domain is a claimed deployment.
- When checked out side by side: [backend setup README](../warehouse-api/README.md).
- [Design, architecture, decisions and limitations](DESIGN.md)
- [AI usage and actual verification record](AI_USAGE.md)

After publishing, replace the sibling backend link above with its actual GitHub README URL. Both projects are independent roots with no runtime cross-directory imports.

## Requirements

Node 20.19+ (tested 20.19.4), npm 10+, and the running Django API. Backend: Python 3.12 (tested 3.12.2), SQLite locally or PostgreSQL hosted. Chromium is installed by Playwright, not assumed to be present.

## Local setup

1. Follow the backend README to install, migrate and seed the API.
2. In this repository:

```sh
npm install
cp .env.example .env
```

Edit `.env`: set `VITE_API_BASE_URL` to your API origin, e.g. `http://127.0.0.1:8000`. Then:

```sh
npm start
```

Default frontend: `http://127.0.0.1:5173`. The Vite development server respects `HOST` and `PORT`; ports are strict, so a conflict fails rather than silently switching. Allow the exact UI origin in API `CORS_ALLOWED_ORIGINS`. `localhost` and `127.0.0.1` are different origins.

```sh
HOST=127.0.0.1 PORT=5177 API_BASE_URL=http://127.0.0.1:8017 npm start
npm run build
```

`npm run build` performs strict TypeScript checking and creates `dist/` for static hosting. The API URL is embedded at build time; redeploy after changing it. No API data is mocked in the browser.

### API URL precedence

Process environment always wins over dotenv files: process `VITE_API_BASE_URL`, then `API_BASE_URL`, then `REACT_APP_API_BASE_URL`; only if none is supplied are the same names considered from Vite dotenv files, in that order. Default: `http://127.0.0.1:8000`. Both an origin and a URL ending in `/api/` are accepted. `evaluation.json` supplies the evaluator's `{api_url}` through `API_BASE_URL`; it does not override HOST, PORT, test URLs, or credentials. The evaluator is expected to substitute template URLs before launch. Do not commit a real `.env`.

## Environment variables

| Variable | Purpose |
|---|---|
| VITE_API_BASE_URL / API_BASE_URL / REACT_APP_API_BASE_URL | API origin, precedence above |
| HOST / PORT | Development bind address / port |
| UI_BASE_URL / BASE_URL | Externally started UI origin for Playwright, first wins |
| PLAYWRIGHT_JSON_OUTPUT_FILE | Full report path; defaults to `test-results/results.json` |
| EVAL_ADMIN_USERNAME / EVAL_ADMIN_PASSWORD | Seeded administrator credentials for tests |
| EVAL_AUDITOR_USERNAME / EVAL_AUDITOR_PASSWORD | Seeded auditor credentials for tests |
| EVAL_TECHNICIAN_USERNAME / EVAL_TECHNICIAN_PASSWORD | Seeded technician credentials for tests |

Suggested demo usernames from `.env.example`: `demo_admin`, `demo_auditor`, `demo_technician`. Passwords have no defaults: choose them privately in API environment and export the same values for tests. Never put secrets in `VITE_*` variables. Vite's config exposes only the resolved API URL, not EVAL values.

## Run real end-to-end tests

Start API and UI yourself in separate terminals; Playwright deliberately has **no webServer configuration**. Seed the actual API with the same six EVAL values used below. Tests do not start competing servers.

```sh
npm install
npx playwright install chromium
set -a
. ./.env
set +a
UI_BASE_URL=http://127.0.0.1:5173 npm test
```

For the verification ports used during implementation:

```sh
UI_BASE_URL=http://127.0.0.1:5177 API_BASE_URL=http://127.0.0.1:8017 npm test
```

Fill the six EVAL values in your ignored `.env` before sourcing it. `npm test` does not load dotenv automatically; it reads exported environment variables. When testing hosted applications, pass the actual hosted API URL as well as UI_BASE_URL. No hosted credentials are embedded in source. Missing credentials fail rather than silently skipping tests. Chromium runs headlessly with one worker, no retries, list output and a full JSON report. Traces and videos are disabled to avoid recording login secrets; failure screenshots should still be treated as potentially sensitive.

The nine tests cover technician sign-in; all 25 map positions; load → occupied → inspect → confirmed unload → free; auditor UI and API restrictions; technician user/dashboard restrictions; anonymous redirect/401; administrator create/change-role/reset/deactivate; another session's load/unload appearing through polling; competing writes to one location; and mobile shuttle navigation. Stock identifiers use UUIDs. Cleanup only unloads a pallet when its identifier belongs to that test. Archived test pallets and deactivated synthetic test users remain intentionally; no pre-existing data is deleted. Run on a dedicated evaluation DB with at least one available slot.

### Actual results (2026-11-27)

- Strict TypeScript + Vite production build: passed (one nonfatal >500 kB bundle warning).
- Chromium E2E against running React + Django: **9 passed, 0 failed, 0 skipped** (latest production-bundle run: 21.2 seconds; development-server run also passed in 22.3 seconds).
- Django tests: **9 passed**; fresh SQLite migrations and repeated seed verification passed.
- OpenAPI validation with `--fail-on-warn`: passed.
- `npm audit`: zero known vulnerabilities after upgrades; backend `pip-audit`: zero known vulnerabilities in the checked environment.
- Initial E2E attempt: seven launch failures while Chromium was not yet installed; all passed after browser installation. See AI_USAGE for the complete correction record.

The JSON report is generated locally under ignored `test-results/`; it includes successful and failed outcomes for the current run, not a hand-authored summary.

## Project structure

```text
src/
  components/layout/Layout.tsx
  components/ui/               # locally owned shadcn-style Button, Radix Modal, common states
  context/Auth.tsx
  hooks/usePolling.ts
  pages/                       # Login, Warehouse, Dashboard, Shuttle, Users
  services/api.ts              # URL, error handling, JWT refresh, HTTP client
  types/index.ts
  main.tsx                     # router and role guards
  styles.css                   # Tailwind + responsive design system
 tests/warehouse.spec.ts
 playwright.config.ts
 vite.config.ts
 vercel.json
 evaluation.json
```

## Deployment preparation: Vercel + Render + Neon

**Not deployed.** Requires your provider accounts and approval to publish the two repositories. No card, paid plan or custom domain is intended. Provider terms can change; verified official sources on 2026-11-27:

- [Vercel Hobby](https://vercel.com/docs/plans/hobby): free plan; use for this personal assessment, not a commercial deployment.
- [Vercel pricing](https://vercel.com/pricing): Hobby is $0; remain within included limits.
- [Render free services](https://render.com/docs/free) and [first deploy](https://render.com/docs/your-first-deploy): free API compute, HTTPS, no payment required for the documented workflow; sleeps after 15 idle minutes, approximately one-minute wake-up, 750 instance hours/workspace/month. SQLite files are ephemeral on Free.
- [Neon pricing](https://neon.com/pricing) and [free quotas](https://neon.com/faqs/free-plan-limits-and-quotas): no card/no time limit; 1 GB storage/project, 100 CU-hours/project/month and 5 GB monthly public transfer at verification. Persistent Postgres storage; compute sleeps after five idle minutes. Exceeding compute/network allowance suspends compute until reset or upgrade.

**Do not use Render Free Postgres** for durable delivery: it expires after 30 days. Neon avoids that expiry, but free quotas and account terms still apply. Closing idle UI tabs helps avoid continuous polling consuming database compute.

### Exact manual steps

1. Approve publishing, create two empty public GitHub repositories, and push each independent project root to its own repository. Do not push the parent workspace or any `.env`/database. Record the real repository URLs in both READMEs.
2. Create a free Neon project. Copy its TLS-enabled Postgres connection string (`sslmode=require`) into a private password manager; do not put it in Git.
3. In Render, New → Blueprint, select the API repository and its `render.yaml`. Keep plan **Free**. Set `DATABASE_URL` to Neon, `DJANGO_ALLOWED_HOSTS` to the exact Render hostname after it is assigned (hostname only), and temporarily `CORS_ALLOWED_ORIGINS` to the frontend origin you will use. The Blueprint generates a Django secret; DEBUG remains false. Build installs requirements and collects static assets; start migrates and runs Gunicorn. There is no automatic seed/reset on deploy.
4. From a local activated API venv, export the same `DATABASE_URL`, a Django secret, and all six private EVAL variables. Run `python manage.py migrate --noinput`, then `python manage.py seed_demo`. This initializes the hosted Neon DB without requiring a paid Render shell. Unset `DATABASE_URL` afterwards to avoid accidental hosted writes.
5. Import the UI repository into Vercel **Hobby**, framework Vite, install `npm ci`, build `npm run build`, output `dist`. Set `VITE_API_BASE_URL` to the actual HTTPS Render API origin before building. The supplied `vercel.json` supports direct React Router links and basic security headers. Record the actual HTTPS UI origin.
6. Set Render `CORS_ALLOWED_ORIGINS` to that exact HTTPS UI origin (no path or trailing slash). Redeploy/restart API if needed. Redeploy UI if its API URL changed. Do not use wildcard origins or DEBUG=true.
7. Verify API `/health/`, sign in as all three roles via the HTTPS UI, inspect browser requests for HTTPS/CORS, load and unload a unique pallet, verify audit/user restrictions, then run the same Playwright suite with hosted UI/API URLs and exported credentials. Check persistence after an API restart. Record actual URLs/results only after success.
8. Confirm all services still say Free/Hobby, no payment instrument was required, and no custom domain is necessary. If a provider asks for a card or changes eligibility, stop rather than selecting a paid plan.

## Known limitations

No physical shuttle integration or movement animation. History is clearly labeled synthetic and is not automatically reconstructed or scheduled. Archived IDs cannot be reused. Tokens are per-tab sessionStorage; revocation, MFA and edge login throttling are deferred. No hosted PostgreSQL verification or deployment has occurred. Free-tier cold starts can require retrying after the API wakes. The chart bundle could be split for faster first load. See DESIGN for concurrency and security trade-offs.
