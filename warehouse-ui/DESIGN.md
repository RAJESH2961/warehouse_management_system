# Stockroom — design and engineering decisions

## Interpretation and scope

The warehouse has a fixed 5×5 grid, row-major ordered A1–E1 through A5–E5. A1 is an immediate transfer point, never active storage. Capacity is always 24. Loading creates a pallet directly at its destination. Unloading archives the pallet by setting its location to null; no transfer-point clearing step or movement animation exists. Archived pallet numbers and barcodes remain globally reserved. Shuttle telemetry and historical occupancy are explicitly synthetic; current warehouse stock is always API-backed.

## Architecture

Two independent repository roots: `warehouse-ui` (React 19, strict TypeScript, Vite, React Router, Tailwind 4, shadcn/ui-style locally owned Button and Radix Dialog primitives, Recharts) and `warehouse-api` (Python 3.12, Django 5.2 LTS, DRF, SimpleJWT). The UI's centralized Fetch client is the only HTTP transport. Authentication context owns the current user. Route guards prevent navigation, while Django permissions independently authorize every endpoint. Components use domain types; no business authorization decision relies on UI visibility.

API applications: `accounts`, `warehouse`, `dashboard`. Django's standard app-local migrations are included. No physical controller integration, background worker, Redis, or extra orchestration is needed.

## Relationships and constraints

- User extends AbstractUser, with a database-constrained ADMIN/AUDITOR/TECHNICIAN role; Django stores salted password hashes.
- Location has unique code, unique row/column position, row/column bounds, and a transfer-point/A1 consistency check.
- Pallet has unique pallet number and barcode, positive quantity, timestamps, and a nullable OneToOne/PROTECT relationship to Location. The unique location index prevents double booking at the database layer.
- Shuttle has a unique identifier, status, bounded 0–100 battery, and update timestamp.
- OccupancyHistory has a unique date and a check that occupied + free equals 24, with both values bounded.

The API does not permit arbitrary location, pallet, shuttle, or history mutation. The sole supported stock writes are load and unload. Direct ORM/SQL access is trusted administration; the database cannot enforce the cross-table rule prohibiting pallet storage at A1 without database-specific triggers. The API excludes transfer locations from both write serializers.

## API and authorization

JWT login/refresh/me under `/api/auth/`. Warehouse read endpoints under `/api/warehouse/`; POST load and unload change inventory. Shuttle is `/api/shuttle/`; analytics use `/api/dashboard/` and `/api/dashboard/history/`. ADMIN-only user list/create/PATCH/reset-password endpoints are under `/api/users/`. `/health/` performs a database query without requiring authentication. `/api/schema/` and `/api/docs/` provide authenticated OpenAPI and Swagger documentation.

| Capability | ADMIN | AUDITOR | TECHNICIAN |
|---|---|---|---|
| Map, pallet details, shuttle | Yes | Yes | Yes |
| Load/unload | Yes | No | Yes |
| Statistics/history | Yes | Yes | No |
| User administration | Yes | No | No |

Anonymous requests return 401; authenticated but disallowed roles receive 403. Validation normally returns 400; recognized concurrent-write conflicts return 409. No user deletion endpoint is offered. API role assignments are restricted to AUDITOR and TECHNICIAN, including when an administrator edits their own account; no API caller can elevate themselves or another user to ADMIN. Bootstrap administrators come from the explicit environment-driven demo seed (or trusted Django administration). User updates lock active administrators in deterministic order and reject demotion/deactivation of the final active administrator. Password creation and reset use Django validators and hashing; responses never contain credentials or hashes. Deactivated users' existing access tokens are rejected by JWTAuthentication's user lookup.

Tokens live in per-tab sessionStorage, not persistent localStorage. The client coalesces simultaneous refresh attempts and retries requests once. Logout clears both tokens. Trade-off: JavaScript-accessible storage is susceptible to XSS; an HttpOnly same-site cookie/BFF design and refresh revocation would be production hardening. Logout and password reset do not currently revoke issued refresh tokens. Tokens expire after configurable 15 minutes/8 hours by default. HTTPS is required in hosting. API secret, hosts, origins, database and token lifetimes come from environment variables. UI configuration only exposes the API URL, not EVAL secrets.

## Stock workflows and transaction handling

Load: validate required strings, unique identifiers, positive integer quantity and storage destination → begin atomic transaction → lock destination → check absence of pallet → insert → commit → UI notification and refresh. The database OneToOne constraint is the final concurrency backstop. Duplicate identifiers are rejected even after archival. A lost success response can therefore be safely retried without duplicate insertion, although the retry reports a validation error rather than replaying the original success (no idempotency-key response cache).

Unload: validate existing storage location → atomic transaction → lock location and resident pallet → reject empty location → clear location FK and update timestamp → commit → refresh. A repeated unload returns 400. The UI requires explicit confirmation and disables duplicate form submission.

PostgreSQL provides row locking. SQLite ignores select_for_update but serializes writes, and uniqueness still prevents double booking; lock-contention OperationalError is reported as 409. Busy/conflict callers should refresh before retrying. Integrity errors roll back the entire transaction. Concurrent requests to one empty slot are covered by the E2E suite. PostgreSQL-specific behavior is designed for but not yet executed against a hosted database.

## Failure handling and UI

Required fields and integer bounds are checked by HTML forms and independently by serializers. Server validation details are normalized into readable field messages. Request failures remain visible without destroying the last successful map. Accessible Radix dialogs trap focus and support keyboard dismissal; navigation, inputs, and icon-only actions have labels. Occupancy is conveyed through text/icons as well as green/red/blue colors. Empty inventory, no shuttle, initial loading, authorization failures, and API errors have explicit states. Desktop sidebar collapses into a mobile drawer.

A reusable polling hook refreshes every four seconds. A per-instance in-flight flag prevents overlapping fetch cycles; unmount clears the timer and prevents state updates. Network requests already in flight may finish after unmount (they are ignored, not aborted). Stock operations request a refresh immediately; if a poll is already in flight the next regular cycle guarantees reconciliation. Analytics and shuttle also poll. Under prolonged network failure the interval continues trying without exponential backoff. Multi-tab and multi-device sessions reconcile through the API rather than frontend-only state.

## History definition

Each point represents one UTC calendar day's occupancy snapshot, with occupied + free = 24. `seed_demo` creates seven deterministic values based on the date ordinal, including today, without overwriting existing rows. These are **synthetic examples**, not automatically reconstructed history and not automatically updated by transactions. Current counts are derived from actual non-null pallet locations and can differ from today's synthetic point. Re-run the seed on a later evaluation day to populate the current seven-day window. An actual daily scheduled snapshot command and immutable stock-event audit trail are deferred.

## Seed safety and reproducibility

`seed_demo` requires all six EVAL credential variables and distinct usernames. It updates only accounts bearing its demo ownership email marker; a collision with an unrelated account aborts the entire atomic seed. Locations, shuttle and dated history use get_or_create; non-demo accounts, real stock, custom telemetry and existing history are retained. No destructive reset command exists or runs automatically. `verify_setup.py` uses an automatically removed temporary SQLite database, checks migrations and runs seeding twice without touching the application database.

## Deployment and trade-offs

Vercel Hobby serves the static UI over HTTPS; Render Free runs Gunicorn/Django; Neon Free supplies persistent PostgreSQL with TLS. Render's ephemeral filesystem is never used for production stock. Render's own expiring free database is intentionally avoided. Free API and DB compute sleep and monthly quotas apply; four-second polling can keep compute awake, so close unused tabs. Account authorization and publication are manual prerequisites, not completed deployments. Setup and provider source links are in README.

Known deferred work: real telemetry, true daily history scheduler, full audit/event ledger, pagination/search for large organizations, password-change token revocation, MFA, login rate limiting at the edge, CSP tightening, PostgreSQL load/locking tests, automated CI/deployment verification, and additional accessibility/screen-reader audits. The Recharts bundle is relatively large; route-level code splitting can optimize larger deployments. No SLA or suitability for unattended industrial control is implied.
