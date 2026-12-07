# SolaRizz active API contract

This document supersedes the earlier partial-handoff API inventory. Active product scope is residential rooftop solar owners.

## Health and model
- `GET /`, `GET /health`, `GET /api/health/database`
- `POST /api/rooftop/predict` — retained 11-feature rooftop XGBoost model.
- `GET /api/weather?latitude=...&longitude=...` — Open-Meteo current/hourly weather, with pressure and WMO weather code fields; wind speed is m/s.
- `GET /api/geocode?query=...` — Open-Meteo location search.
- `GET /api/rooftop/weather-features?latitude=...&longitude=...` — maps current weather to the exact ten non-capacity model inputs and returns broad insolation compatibility context. It does not change the 11-feature prediction API.

## Household data
- `GET /api/household`, `POST /api/household` (create once for the authenticated/configured owner), `PUT /api/household`
- `POST /api/consumption`, `GET /api/consumption`
- `POST /api/billing/estimate`, `GET /api/billing`
- `GET /api/billing/estimate?consumption_kwh=...` compatibility route
- `GET /api/energy/summary`
- `POST /api/alerts`, `GET /api/alerts`, `PATCH /api/alerts/{alert_id}/read`

## Prediction, generation and deviations
- `GET /api/rooftop/predictions`
- `POST /api/rooftop/predictions` — persists a model result for the active household and registered solar system.
- `POST /api/generation/readings` — stores actual generation; exact timestamp reconciliation runs after insert.
- `POST /api/deviations/analyze` — explicit paired expected/actual analysis with optional weather context.
- `POST /api/deviations/reconcile` — exact timestamp join only; no nearest-neighbour matching.
- `GET /api/deviations`

## Calendar
- `GET /api/calendar?year=YYYY&month=M` — saved predictions, consumption, bills, alerts, deviations and actual generation for the month. Missing data is not converted to zero.

## Security and data ownership
Household scope is resolved on the server from a validated bearer token or `SOLARIZZ_DEFAULT_USER_ID`. Browser requests do not choose a household or user ID. The dashboard attaches a session-stored Bearer token to protected requests when available; no login UI is included. The no-login-UI local deployment setting must identify an existing `users.user_id` whose household is the active household. Do not expose this setting to frontend JavaScript.

## Database migration
Apply `backend/migrations/001_rooftop_owner_analytics.sql` once before using tariff, actual-generation or deviation routes. It adds `household_settings`, `solar_generation_readings`, and `deviation_events` without dropping or recreating the original seven tables.

## Limitations
- The existing `household_consumption.consumption_date` field is DATE granularity; sub-day consumption history is not preserved by that existing table. The API treats this as one daily total: saving the same household/date updates the latest daily row rather than inserting another daily total, and reads/summary calculations select the latest row per date. Older duplicate rows are preserved in TiDB rather than destructively deleted.
- Saved rooftop estimates are hourly records. Saving another estimate for the same household/hour updates the latest record for that exact timestamp; history, energy summary and calendar use one latest estimate per hour. The calendar sums saved hourly estimates into a daily predicted yield.
- Bill estimates require an owner-entered tariff saved in `household_settings`; no default tariff is assumed.
- Household creation requires the account to have a configured authentication context and the actual `households` table's required columns to match the inspected schema. The API returns a clear schema error when mandatory columns cannot be populated.
- Actual-vs-predicted deviation requires a genuine actual-generation reading. Consumption is not generation.
- Reconciliation requires exact matching hourly interval-start timestamps.
- Deviation threshold defaults to 20% and must be calibrated before operational use.
- The model was trained on Hong Kong data, has not been locally validated for Hyderabad and uses same-hour observed weather.
- Authentication endpoints remain available, but a login UI is outside the current product scope.
