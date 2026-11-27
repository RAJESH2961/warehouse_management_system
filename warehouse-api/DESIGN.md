# API design

## Architecture and schema

Django's accounts, warehouse and dashboard apps share a relational database. User extends AbstractUser with ADMIN/AUDITOR/TECHNICIAN. A fixed set of 25 Location records contains one non-storage transfer point A1. The other 24 are storage. Pallet has a nullable OneToOne/PROTECT location: a pallet is active exactly when location is not null. Shuttle contains synthetic status/battery/timestamp. OccupancyHistory contains unique daily synthetic occupied/free snapshots.

Unique identifiers, coordinates and foreign keys are database-backed. Check constraints bound roles, row/column, positive quantity, battery, transfer-point designation and history capacity sum. A cross-table A1 storage restriction is enforced by the stock API's destination querysets rather than database-specific triggers. No arbitrary pallet/location mutation API is exposed. Application migrations are app-local and checked in with each model's initial migration.

## API, auth and roles

Stateless SimpleJWT Bearer tokens authenticate requests. Django hashes passwords and validates password complexity for administrative creation/reset. The seed intentionally takes evaluation passwords exactly from environment. Token defaults are 15-minute access, eight-hour refresh; configurable through environment. User active status is checked for authenticated API calls. Password fields are write-only, and no serializer returns hashes.

| Resource | ADMIN | AUDITOR | TECHNICIAN |
|---|---|---|---|
| Map, location detail, shuttle | Read | Read | Read |
| Load/unload | Write | Denied | Write |
| Statistics/history | Read | Read | Denied |
| Users/password resets | Manage | Denied | Denied |

Permission classes run before validation, so forbidden writes return 403 even with otherwise malformed payloads. Anonymous protected API access returns 401. User assignment accepts only AUDITOR/TECHNICIAN; there is no self-elevation or create-admin API. Active administrator updates acquire locks in ID order; final administrator deactivation/demotion is rejected. Deletion is not supported. Authentication, warehouse, dashboard, user and health endpoints are listed in README. drf-spectacular generates validated OpenAPI/Swagger routes, with authenticated access.

## Stock workflows, validation and failure modes

Load validates required unique pallet/barcode, nonblank product, positive integer quantity and an existing storage destination. An atomic block locks that destination, rechecks vacancy and inserts. The unique location FK prevents double booking even when two requests pass earlier validation. Duplicates return 400; caught concurrent integrity/lock conflicts return 409 and roll back. A1 cannot be selected. Successful load returns the pallet with HTTP 201.

Unload validates an existing storage destination, locks location and pallet atomically, rejects an empty cell, then sets location null. It never deletes inventory records. A second unload returns 400. Pallet identifiers remain reserved forever, including archived records; this avoids duplicate stock on retry but does not replay a prior successful HTTP response. All operations complete immediately without shuttle movement or transfer clearing.

PostgreSQL supplies row locks; SQLite relies on writer locking and uniqueness. OperationalError from competing stock writes becomes 409. Tests cover concurrent requests on SQLite, not a hosted PostgreSQL deployment. Direct ORM/SQL access is trusted and can bypass application validation; credentials for that access must be protected. Dashboard serializes a single evaluated pallet collection so current counts and its table agree within that response.

## Seed, history and reproducibility

The seed requires six EVAL variables and distinct usernames. It identifies its users through reserved demo email markers and aborts on a collision with an unrelated account. The entire seed is atomic. It does not delete users, stock, telemetry or historical rows. Repeated calls create no duplicates. No destructive reset exists.

Seven date-ordinal-based synthetic daily records are created for the current UTC seven-day window. Occupied + free always equals 24. Existing dates are not overwritten, no transaction history is reconstructed, and stock operations do not alter synthetic history. Current counts always come from active pallet locations. A real snapshot scheduler and event ledger are deferred. verify_setup.py uses an isolated temporary database to exercise fresh migrations and repeated seed safely.

## UI integration and polling

The independent React UI resolves an environment-provided API URL and uses Fetch with centralized errors/JWT refresh. It polls every four seconds, prevents overlapping cycles, clears timers on unmount and ignores late results. Mutations trigger refresh; cross-session polling and visible stock transitions have real-browser coverage. UI guards improve usability but do not replace these backend permissions. Tokens are held in sessionStorage; XSS resistance, HttpOnly cookies/BFF and refresh revocation are deferred hardening.

## Deployment and trade-offs

Environment controls secret, hosts, CORS, database and JWT lifetimes. SQLite honors SQLITE_PATH; DATABASE_URL takes precedence for hosted Postgres. Gunicorn/WhiteNoise configuration and Render Blueprint are supplied. Persistent PostgreSQL should be Neon Free, not ephemeral SQLite or Render's 30-day free Postgres. Vercel handles the independent static UI. All hosting still requires account authorization and verification; no deployment is claimed. Free-tier cold starts, quota suspension and polling costs are documented in README.

Remaining limitations: no MFA, edge login throttling, refresh revocation on password reset/logout, complete operational audit ledger, real telemetry, scheduled historical snapshots, pagination, or PostgreSQL load test. Reads are intended for this small fixed warehouse, not massive inventory. Full frontend/system discussion is in the companion UI's DESIGN.md; replace sibling links with actual repository URLs after publication.
