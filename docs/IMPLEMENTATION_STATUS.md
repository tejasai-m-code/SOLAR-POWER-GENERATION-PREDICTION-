> **Historical snapshot:** this report predates the final rooftop-owner integration changes. See `FINAL_IMPLEMENTATION_STATUS.md` and `ROOFTOP_OWNER_REQUIREMENTS_MAP.md` for the current code and test status.

# Implementation status — integrated project build

## Included and locally verified
- Latest supplied frontend preserved as the UI/UX source.
- TiDB/MySQL connection pool with TLS certificate and hostname verification.
- Registration, login and `/api/auth/me` endpoints with salted PBKDF2-HMAC-SHA256 password hashes and JWT bearer tokens.
- Rooftop 11-feature XGBoost model binary included and loaded.
- Separate Phase-1 8-feature prediction contract retained; missing model now yields HTTP 503.
- Open-Meteo weather endpoint retained.
- Frontend API base URL centralized in `frontend/js/config.js`.
- CORS local origins configurable through `SOLARIZZ_CORS_ORIGINS`.
- Python compile check and three local smoke tests passed.

## Exact local smoke-test evidence
- `GET /health`: HTTP 200.
- Rooftop sample request: HTTP 200, `predicted_energy_kwh = 3.290724515914917`, unit `kWh per hour`.
- Missing rooftop input: HTTP 422.
- Phase-1 valid-schema request: HTTP 503 because its original model artifact is absent.
- `pytest -q tests/test_integrated_smoke.py`: 3 passed.
- `GET /api/health/database`: HTTP 503 because `mysql-connector-python` was not installed in the test environment. This is not a successful TiDB connection.

## Not complete / blocked
- No complete DDL for seven required TiDB tables was supplied.
- Household, solar-system settings, consumption, meter readings, prediction history, energy summary, billing/history, alerts and calendar persistence routes are not implemented against TiDB.
- The dashboard currently calls some routes that do not exist yet.
- Authentication endpoints exist, but the frontend does not yet provide a complete registration/login/token workflow.
- Calendar currently shows illustrative sample entries.
- Weather endpoint exists, but dashboard weather auto-fill mapping is not wired.
- No validated future solar-generation forecast exists. Rooftop model uses same-hour observed weather.
- No local Windows Chrome visual QA or cross-user TiDB isolation test has been performed.

## Safety boundary
`backend/reference_only/legacy_sqlite_api_reference.py` is reference material only. Do not run/import it or use SQLite as the production persistence layer. Do not invent schema columns, tariff assumptions, free-unit eligibility or export credits. Do not expose credentials. No destructive migration, GitHub push or deployment has been performed.
