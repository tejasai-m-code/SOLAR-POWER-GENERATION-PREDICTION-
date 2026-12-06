# SolaRizz frontend

The SolaRizz frontend is a static, two-page HTML/CSS/JavaScript application. It keeps the original three project feature cards and visual identity, and adds a dedicated rooftop prediction dashboard.

## Pages

- `index.html` — project landing page, hero media, navigation, project overview, process, insights and links to the dashboard.
- `dashboard.html` — 11-feature rooftop prediction form, model evaluation summary, comparison/history empty states, and household analytics / bill / calendar interfaces.

## Run locally

Start the FastAPI service from the repository root in one terminal:

```sh
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

In a second terminal, serve the frontend directory:

```sh
cd frontend
python -m http.server 5500
```

Open `http://127.0.0.1:5500/` and `http://127.0.0.1:5500/dashboard.html`.

The dashboard uses `http://127.0.0.1:8000` by default. Set `window.SOLARIZZ_API_BASE` before `js/integration.js` loads when the API is served from another origin.

## API boundaries

- `POST /predict` remains the original Phase-1 XGBoost model with its eight-feature input contract.
- `POST /api/rooftop/predict` is a separate 11-feature rooftop model endpoint.
- `GET /api/weather?latitude=...&longitude=...` retrieves current and hourly Open-Meteo weather data. Weather retrieval does not itself generate a solar prediction.
- The rooftop model uses same-hour observed weather inputs. Its endpoint does not claim a validated future forecast.
- The rooftop model was trained using selected HKUST rooftop PV/weather data from Hong Kong (2021–2023) and has not been locally validated for Hyderabad.

## SQL-dependent dashboard sections

Household profiles, consumption records, meter readings, bill estimates/history, saved alerts, calendar records and prediction history are included as UI concepts only in this checkpoint. Their persistence is intentionally not implemented here. No SQLite code or local database is used. Connect these features only after the project's SQL/TiDB data layer is ready.

The household forms display a clear pending message and do not claim that records were saved. No sample consumption, billing or calendar records are fabricated.

## Assets and verification

The homepage points to the hero video already present in the repository (`assets/hero/solarizz-hero-refined.mp4`) so it does not reference a missing file. The newer `solarizz-hero-final.mp4` from the integration ZIP is not yet in this Git checkpoint. The alpha mask uses the existing `solarizz-hero-transparent.png` asset.

GSAP and ScrollTrigger are loaded from a public CDN for optional entrance animations. The pages and forms are authored without a build step or npm dependency. Manual Chrome visual QA and live API smoke tests should be completed before treating this branch as production-approved.
