> **Historical snapshot:** this report predates the final rooftop-owner integration changes. See `FINAL_IMPLEMENTATION_STATUS.md` and `ROOFTOP_OWNER_REQUIREMENTS_MAP.md` for the current code and test status.

# SolaRizz API inventory in this handoff

## Active GitHub backend (`backend/app/main.py`)

| Method | Route | Purpose | Model / API |
|---|---|---|---|
| GET | `/` | API information | FastAPI |
| GET | `/health` | Health check | FastAPI |
| POST | `/predict` | Original eight-feature Phase-1 prediction | Phase-1 XGBoost |
| POST | `/api/rooftop/predict` | Eleven-feature hourly rooftop energy estimate | Rooftop XGBoost |
| GET | `/api/weather` | Current/hourly weather data | Open-Meteo Forecast API |

This active backend has no TiDB CRUD routes yet.

## Legacy route reference (`backend/reference_only/legacy_sqlite_api_reference.py`)

The latest uploaded prototype includes route contracts and operations for:

- `GET/PUT /api/household`
- `GET/POST/PUT /api/consumption`
- `GET/POST /api/meter-readings`
- `GET /api/energy/summary`
- `POST /api/billing/estimate`
- `GET /api/billing/history`
- `GET /api/calendar?month=YYYY-MM`
- `GET/POST /api/alerts`
- `PATCH /api/alerts/{alert_id}`
- `GET /api/settings`
- `PUT /api/settings/{key}`
- `GET /api/forecast/status`

These route implementations use SQLite and are included strictly as a reference. Port their validated behavior to the actual seven-table TiDB schema. Do not copy their SQLite database helpers or schema initialization.

## External service

- `GET /api/geocode`
- `GET /api/weather`
- `GET /api/rooftop/weather-features` calls Open-Meteo at `https://api.open-meteo.com/v1/forecast`.
- The weather endpoint only returns weather data. The current rooftop model uses same-hour observed-weather features; the endpoint does not implement a validated 2–3 day solar-generation forecast.
