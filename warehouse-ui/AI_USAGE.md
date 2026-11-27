# AI usage and verification record

## Tools and contributions

Devin (Cognition), an AI coding agent, implemented this application in response to the assessment specification. Assistance covered architecture, Django models and migrations, DRF/JWT authorization, transactional stock handling, seed safety, React/TypeScript pages, Tailwind styling, locally owned shadcn/ui-style primitives using Radix/CVA, API integration, Playwright tests, environment/deployment configuration, documentation and debugging. Terminal/package-manager tools executed real installation/build/test commands. Official provider documentation was researched through web search. No subagents were used. No human code review, third-party contribution, hosted deployment or repository publication is claimed.

## How generated code was reviewed

The agent inspected generated Django files before extending them, checked serializer and permission boundaries, tested active-stock archival and uniqueness, tested last-admin safety, normalized API errors and reviewed environment precedence. TypeScript build checking and actual Chromium flows validated integration rather than relying on mocks. npm and pip vulnerability audits led to upgrades instead of suppressing advisories. Source and Git ignore rules were reviewed to exclude environment files, databases, tokens, passwords and generated artifacts. Backend test passwords and E2E-created account passwords are generated at runtime; demo credentials come only from process environment. This is automated self-review, not independent human security review.

## Commands actually executed on 2026-11-27

- Installed Python dependencies into a real venv and npm dependencies into the independent UI project.
- Generated all three apps' initial migrations and ran `python manage.py migrate --noinput` successfully.
- Ran `python manage.py seed_demo` twice with private EVAL variables, successfully preserving the 25-position grid.
- Ran `python manage.py test`: **9 passed**.
- Ran `python verify_setup.py`: fresh temporary SQLite migration, two seed calls, migration drift check and count assertions all passed.
- Ran `python manage.py check`: no system-check issues.
- Ran `python manage.py collectstatic --noinput`: 154 files collected.
- Ran `python manage.py spectacular --validate --fail-on-warn --file /tmp/warehouse-openapi-verified.yaml`: passed.
- Ran `npm run build`: strict TypeScript and Vite production build passed; nonfatal large-bundle warning remains.
- Ran `npx playwright install chromium`: completed after the primary download host timed out and the fallback host succeeded.
- Ran `npm test` with separately started UI/API and environment-supplied demo credentials: initial seven-test suite passed after browser installation; expanded nine-test suite passed **9/9, 0 failed, 0 skipped** in 22.3 seconds against the dev server and **9/9, 0 failed, 0 skipped** in 22.0 seconds against the built production bundle served by Vite preview. After final formatting, toast styling, and an API restart to load the final source, the production-bundle suite passed again: **9 passed, 0 failed, 0 skipped in 21.2 seconds**.
- Ran `npm audit`: zero known vulnerabilities after upgrades.
- Ran backend `pip-audit`: zero known vulnerabilities in the checked environment after upgrading Django, DRF, python-dotenv and pip.

E2E tests assert visible map states and notifications, not only HTTP statuses. Additional tests exercise cross-session polling, concurrent loads, admin account workflows, and mobile shuttle navigation. The Playwright JSON reporter writes real full results (passes and failures) to the configured output path, default `test-results/results.json`. Reports are ignored by Git rather than fabricated or committed as source. Each run replaces that run's report. The backend test runner creates and destroys its own test DB; verify_setup uses an isolated temporary directory. E2E tests operate on the explicitly running evaluation database and preserve unrelated stock. Archived synthetic pallets and deactivated synthetic users remain by design.

## Failures found and corrections

1. The first backend run had one test-harness error: multipart encoding cannot represent null. The null-location validation request was corrected to use JSON. All nine backend tests then passed.
2. The default API port 8000 was already occupied. That process was left untouched; verification used API 8017 and UI 5177 with matching CORS.
3. The first Chromium suite launch had **7 failures, 0 passes**, because browser installation had not finished. Browser downloads encountered timeouts on the primary CDN but succeeded through Playwright's fallback. The same seven tests then passed; the final expanded nine-test suite passed too. No application failure was hidden by skipping or retrying tests.
4. Initial npm audit reported three high-severity entries affecting older Router/Vite dependencies. Dependencies were updated to react-router-dom 7.18.6 and Vite 6.4.6 (versions older than seven days at implementation); audit became clean. Backend audit similarly identified older Django REST Framework/python-dotenv and pip advisories; Django was updated to 5.2.19, DRF to 3.18.2, dotenv to 1.2.2 and pip to 26.2. Audits were rerun successfully.
5. API URL precedence was tightened so an evaluator-supplied process API_BASE_URL wins over a VITE_API_BASE_URL in a local dotenv file.
6. OpenAPI response/request annotations were added so schema validation succeeds with warnings treated as failures.
7. Dashboard counts and inventory are now derived from the same evaluated queryset to avoid a count/table mismatch between separate database reads.
8. Desktop browser-tool interaction was unavailable in this session; visual behavior was instead exercised through real headless Chromium tests, including mobile overflow checks. No comprehensive manual visual or screen-reader audit is claimed.

## Remaining uncertainty and deferred validation

No authorized hosted PostgreSQL account was provided, so PostgreSQL-specific row-lock behavior, HTTPS/CORS on the actual provider domains, cold starts and persistence across hosted restarts still need validation after manual deployment. Official free-tier documentation was checked, but provider account eligibility and quotas can change. No paid subscription, payment action or publication was attempted. This implementation has not had independent human review or a penetration test. Read DESIGN for token-revocation, audit-ledger, telemetry/history and bundle-size limitations.
