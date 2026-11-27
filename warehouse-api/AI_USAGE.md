# AI usage — warehouse-api

Devin (Cognition), an AI coding agent, authored this API and its companion React UI in response to the provided assessment. AI assistance included architecture, models, migrations, authentication, permissions, serializers, atomic stock operations, demo seeding, tests, configuration, deployment preparation and documentation. Terminal/package-manager tools performed actual installation and verification. Official hosting documentation was researched via web search. No subagents, independent human review, published GitHub repository or completed deployment are claimed.

## Review and actual verification (2026-11-27)

The agent inspected generated source, checked authorization against direct API calls, validated stock archival/uniqueness and admin safety, ran Django system/schema checks, and executed actual Chromium workflows through the independent React frontend. This was automated self-review, not a human audit.

- Initial migrations generated for accounts, warehouse and dashboard; `migrate --noinput` passed.
- `seed_demo` run twice successfully with environment-only credentials.
- `python manage.py test`: nine passed, including authentication/deactivation, duplicate/load/unload lifecycle, invalid destinations/quantity, role permissions, admin/password safety, DB constraints, seed preservation and actual dashboard stock.
- `python verify_setup.py`: fresh temporary SQLite migrations, repeated seed, migration drift and count assertions passed without resetting the app database.
- `python manage.py check`: clean. `collectstatic --noinput`: 154 files collected.
- `spectacular --validate --fail-on-warn`: passed after request/response annotations.
- Companion strict TypeScript/Vite build passed with a nonfatal bundle-size warning.
- Nine Chromium E2E tests passed with zero failed/skipped against both the development server (22.3 seconds) and built production bundle (22.0 seconds), connected to Django on port 8017. Includes polling, competing stock writes and mobile behavior.
- npm audit and backend pip-audit: zero known vulnerabilities after dependency upgrades. Audit tooling is not a production dependency.

## Problems found and corrected

The first backend test run had one null-input test error caused by multipart encoding; switching that test request to JSON resolved it. Default port 8000 was already occupied, so verification moved to 8017/5177 without terminating the unrelated service. Initial seven E2E tests all failed to launch because Chromium was still being installed; after fallback-CDN downloads completed, all seven passed, and the expanded nine-test suites passed. No tests were skipped or falsified. Older Router/Vite, DRF/dotenv and pip versions had advisories and were upgraded; audits were rerun. Django was also brought to the current checked 5.2 LTS patch. API URL process-environment precedence was corrected. Dashboard counts and pallet table were made consistent within a response. Test account passwords are generated at runtime rather than committed; actual demo passwords exist only in the external evaluation environment.

## Limitations and uncertainty

PostgreSQL/hosting has not been executed: account authorization is still required. SQLite concurrency has real E2E coverage but does not prove every PostgreSQL contention scenario. No hosted URLs, repository URLs or deployment success are invented. Free-tier provider documentation was checked but eligibility can change. Token revocation on password reset/logout, MFA, edge rate limiting, actual shuttle telemetry, scheduled historical snapshots and a full event audit trail are deferred. No penetration test or comprehensive screen-reader/manual visual audit was performed. See DESIGN and README; the companion UI AI_USAGE contains the longer cross-project record.
