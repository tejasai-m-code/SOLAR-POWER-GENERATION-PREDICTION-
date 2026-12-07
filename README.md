# SolaRizz — Residential Rooftop Solar Owner Application

This project is focused on residential rooftop solar owners. It retains the existing visual identity and the active 11-feature rooftop XGBoost model, and connects the dashboard to the main FastAPI backend and TiDB.

## Scope and important model limitations

- The active predictor is the existing 11-feature Tuned XGBoost rooftop model.
- Its metadata reports validation MAE 2.8136 kWh, RMSE 7.1400 kWh, R² 0.6721; existing holdout MAE 1.5529 kWh, RMSE 4.3076 kWh, R² 0.8795; daylight holdout MAE 2.5178 kWh, RMSE 5.5075 kWh, R² 0.8677.
- These are inherited metadata metrics; this package did not rerun the original training/evaluation pipeline.
- The training data is identified as selected PV sites at HKUST, Sai Kung District, Hong Kong (2021–2023). It has not been validated for Hyderabad or a specific household rooftop.
- The model uses same-hour observed weather. It is an hourly estimate / hindcast, not a day-ahead operational forecast.
- A deviation is `actual - expected`. A negative residual is below estimate; a positive residual is above estimate. A deviation is not proof of an equipment fault.
- Actual generation must come from an actual meter/device/user reading. User-entered values are not labelled as meter measurements.
- The source schema's `household_consumption.consumption_date` is DATE granularity. The API response reports this limitation rather than pretending the existing table stores sub-day timestamps.

## Project layout

- `frontend/` — existing landing page and dashboard, styles, images, fonts, video and JavaScript.
- `backend/app/` — FastAPI app, secure TiDB connection, authentication helpers, dashboard APIs and deviation calculations.
- `backend/rooftop_ml/rooftop_artifacts/` — active rooftop model, feature list and metadata.
- `backend/migrations/` — additive TiDB migration for household tariff settings, actual generation readings and deviation events.
- `backend/tests/` — backend smoke tests and deviation calculation tests.
- `docs/` — implementation notes, requirements mapping and test report.
- `data/` — source archives and data notes.
- `backend/reference_only/` — historical SQLite prototype; not imported or used by the active application.

## Local setup (Windows PowerShell)

From the project root:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` privately. Do not commit or upload it.

Required settings:
- `TIDB_HOST`, `TIDB_PORT`, `TIDB_USER`, `TIDB_PASSWORD`, `TIDB_DATABASE`
- `TIDB_SSL_CA=certs/isrgrootx1.pem`
- `SOLARIZZ_DEFAULT_USER_ID` — the existing `users.user_id` associated with the household for a single-user deployment without a login screen. This is server-side only; the browser cannot choose another user.
- `SOLARIZZ_JWT_SECRET` — random secret at least 32 characters.
- `SOLARIZZ_CORS_ORIGINS` — trusted frontend origins.
- `SOLARIZZ_DEVIATION_THRESHOLD_PCT` — significance threshold (default 20%). Calibrate with representative household data before treating it as an operational alert.

Run backend:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

In another terminal, from project root:

```powershell
cd frontend
py -m http.server 5500
```

Open `http://127.0.0.1:5500/` and `http://127.0.0.1:5500/dashboard.html`.

## Database migration

The original seven TiDB tables are preserved. Apply the additive migration once, using TiDB SQL Editor while connected to `solarizz_db`:

`backend/migrations/001_rooftop_owner_analytics.sql` (verify with `backend/migrations/VERIFY_TIDB_SCHEMA.sql`)

It creates:
- `household_settings` — user-entered tariff per household.
- `solar_generation_readings` — actual generation readings with exact timestamp and source.
- `deviation_events` — signed actual-minus-expected residuals and investigation notes.

The migration does not drop, recreate or rewrite the original seven tables. Review the SQL and backup the database before applying it. Do not use SQLite as a fallback.

## Active API routes

- `GET /`, `GET /health`, `GET /api/health/database`
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` (backend security infrastructure; no login UI is required)
- `POST /api/rooftop/predict` — active 11-feature XGBoost estimate
- `GET /api/geocode?query=...` — Open-Meteo location search.
- `GET /api/weather?latitude=...&longitude=...` — Open-Meteo weather, not a solar forecast.
- `GET /api/rooftop/weather-features?latitude=...&longitude=...` — current weather mapped to the 10 non-capacity rooftop inputs plus historical/forecast insolation compatibility context.
- `GET /api/household`, `POST /api/household` (create household for an authenticated/configured owner), `PUT /api/household`
- `POST /api/consumption`, `GET /api/consumption`
- `POST /api/billing/estimate`, `GET /api/billing`, legacy compatible `GET /api/billing/estimate?consumption_kwh=...`
- `GET /api/energy/summary`
- `POST /api/alerts`, `GET /api/alerts`, `PATCH /api/alerts/{alert_id}/read`
- `POST /api/rooftop/predictions` — save a returned estimate to the household history
- `POST /api/generation/readings` — save actual generation
- `POST /api/deviations/analyze`, `POST /api/deviations/reconcile`, `GET /api/deviations`
- `GET /api/calendar?year=YYYY&month=M`

Household APIs derive ownership from a validated bearer token or the server-side `SOLARIZZ_DEFAULT_USER_ID`. Client-supplied user/household identifiers are not accepted as an access-control mechanism. The static dashboard supports a session-scoped token through `window.SolaRizzAuth.login(email, password)` / `setAccessToken(token)`; no login form is added. For a single-household local setup, use the server-side default user setting instead.

## Testing

From `backend/` after installing requirements:

```powershell
python -m pytest -q
```

The current portable test report is in `docs/FINAL_IMPLEMENTATION_STATUS.md` and the live work checklist is `IMPLEMENTATION_PROGRESS.md`. Live TiDB CRUD and browser end-to-end verification must be performed in the deployment environment with the user's own private `.env`; credentials are intentionally excluded from this deliverable.

## Deployment notes

The frontend is static and can be hosted on Vercel. FastAPI needs a compatible Python runtime/deployment target and a secure TiDB network path. Set `SOLARIZZ_API_BASE` to the deployed API URL (or update `frontend/js/config.js`), configure CORS, and supply secrets through the hosting provider's environment-variable settings. Local tests do not prove cloud connectivity. No GitHub push or cloud deployment is performed in this package.
