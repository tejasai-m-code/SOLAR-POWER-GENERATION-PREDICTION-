> **Historical snapshot:** this report predates the final rooftop-owner integration changes. See `FINAL_IMPLEMENTATION_STATUS.md` and `ROOFTOP_OWNER_REQUIREMENTS_MAP.md` for the current code and test status.

# TiDB/FastAPI integration report — current merged build

## Included
- MySQL Connector connection pool targeting TiDB.
- TLS CA verification and hostname verification enabled.
- Database health endpoint.
- User registration/login/profile API with password hashing and JWT bearer authentication.
- Rooftop model artifact and separate 11-feature prediction endpoint.
- Open-Meteo weather proxy.
- Frontend retained and its API base URL centralized.

## Not yet implemented
No TiDB CRUD implementation is claimed for household profile, solar system, consumption, meter readings, prediction history, billing, energy summary, alerts or calendar. The available schema documentation does not include complete DDL for all seven tables. The SQLite prototype is reference-only.

## Local tests
- Python compile check: passed.
- FastAPI import and route registration: passed.
- `pytest -q tests/test_integrated_smoke.py`: 3 passed.
- `/health`: HTTP 200.
- Rooftop model sample: HTTP 200, predicted 3.290724515914917 kWh per hour.
- Invalid rooftop schema: HTTP 422.
- Phase-1 model route: HTTP 503 because its model binary is not included.
- Database health: HTTP 503 because the test environment did not have `mysql-connector-python`; live TiDB is unverified.

## Required before full completion
1. Install requirements locally.
2. Configure a private `backend/.env` with rotated TiDB credentials and a fresh JWT secret.
3. Verify the TiDB CA certificate for the actual cluster.
4. Supply complete `SHOW CREATE TABLE` output for users, households, solar_systems, household_consumption, rooftop_predictions, bill_estimates and alerts.
5. Implement and test the missing SQL routes and frontend authenticated workflow with per-user isolation.
6. Restore and test the Phase-1 model if required.
7. Perform browser QA and all feature end-to-end tests.

No credentials or `.env` are included. No GitHub push or deployment has been performed.
