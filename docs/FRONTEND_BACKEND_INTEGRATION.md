# SolaRizz frontend and backend integration checkpoint

This checkpoint integrates the latest two-page frontend from the supplied `SolaRizz-integrated-prototype(1).zip` with the existing GitHub API and ML repository. It deliberately does **not** include the ZIP's SQLite implementation or any SQL/TiDB schema, migration, credential, or connection code.

## Integrated into this branch

### Preserved existing repository code

- Original Phase-1 FastAPI `POST /predict` remains an eight-feature model contract.
- The existing Phase-1 model and feature artifacts were not modified.
- The separate rooftop model and its feature schema remain in `rooftop_ml/rooftop_artifacts/`; no model was retrained or replaced.
- Existing research notebooks, datasets, evaluation artifacts and deployment configuration were retained.

### Added or updated

- `frontend/index.html`: current landing page and route to the dashboard.
- `frontend/dashboard.html`: dedicated rooftop prediction, model evaluation and household analytics UI.
- `frontend/css/landing.css`, `refinement.css`, `dashboard.css`, `integration.css`, and updated `scrollbar.css`.
- Updated `frontend/js/main.js`, `dashboard.js`, `integration.js`, and `scrollbar.js`.
- `POST /api/rooftop/predict`: separate 11-input rooftop XGBoost endpoint, loading the already-committed rooftop model artifact.
- `GET /api/weather`: current/hourly Open-Meteo data retrieval, separate from model prediction.
- `requirements.txt`: adds the HTTP client required by the weather route.
- `vercel.json`: includes both model UBJ artifacts in the FastAPI function package.
- Frontend documentation describing run instructions and the SQL-dependent work that remains.

## Database and SQL scope

The ZIP's `app/main.py` initializes SQLite tables at startup and would replace the repository's existing FastAPI application if copied over. That file was intentionally **not** copied.

No SQLite code or local database is included in this checkpoint. No SQL/TiDB connection, schema, migration or CRUD implementation is included either; those are to be committed separately when the SQL work is ready.

As a result, these dashboard areas are currently presentation/input interfaces only and do not persist data:
- household profile and settings
- consumption and meter readings
- bill estimates and bill history
- energy summaries and saved alerts
- calendar records and prediction history

The frontend states this explicitly and does not display fabricated household records or claim that these forms have saved data.

## Prediction and model interpretation

The rooftop endpoint expects the saved 11-feature schema and returns an hourly estimate in kWh per hour. The current model uses same-hour observed weather; the separate three-day weather retrieval route is **not** passed into the model as a validated day-ahead forecast.

The rooftop model was trained on selected HKUST PV and weather data from Hong Kong (2021–2023). It has not been locally validated for Hyderabad. Prediction deviations are signals to investigate, not proof of equipment failure.

## Asset handling

The current homepage uses the hero MP4 already present in the repository, `frontend/assets/hero/solarizz-hero-refined.mp4`, so the page does not reference a missing asset. The ZIP's newer `solarizz-hero-final.mp4` and local font binaries were not transferred by this GitHub integration path. The hero alpha mask reuses the existing committed `solarizz-hero-transparent.png`; its alpha pattern is equivalent to the ZIP's separate mask.

## Verification still required

- Python syntax and dependency installation should be verified in the project environment.
- Run `python -m pytest -q` to confirm the existing Phase-1 tests remain green.
- Start FastAPI and verify both `POST /predict` and `POST /api/rooftop/predict` with valid sample inputs.
- Verify `GET /api/weather` with a valid coordinate pair and provider connectivity.
- Run both frontend pages in Chrome at desktop and mobile sizes; check navigation, pixel-sun dragging/keyboard interaction, hero transition, input validation and API error handling.
- Verify the Vercel build and startup after deployment.

This checkpoint has not been browser-tested or deployed from this environment. Treat it as an integration branch awaiting review, not as a production QA sign-off.
