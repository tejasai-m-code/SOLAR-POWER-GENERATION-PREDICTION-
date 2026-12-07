# Instructions for the AI integrating SolaRizz with TiDB

You are receiving a project handoff containing the current frontend, the active FastAPI base from the GitHub feature branch, model schemas/metadata, and an older SQLite prototype for route reference.

## Source-of-truth rules

1. Keep `frontend/` as the current uploaded frontend source. Preserve its design and all assets.
2. Use `backend/app/main.py` as the active FastAPI backend base. It preserves:
   - Phase-1 8-feature `POST /predict`
   - Rooftop 11-feature `POST /api/rooftop/predict`
   - Open-Meteo `GET /api/weather`
3. `backend/reference_only/legacy_sqlite_api_reference.py` is reference material ONLY. It contains useful route contracts/calculation logic, but it creates SQLite tables and must not be used as the final runtime backend.
4. Connect the backend to TiDB/MySQL-compatible SQL using the real DDL and CA certificate supplied by the user. Do not create or use SQLite.
5. Do not invent schema fields. Request/inspect the real `SHOW CREATE TABLE` output for the seven required tables before implementing database queries.
6. Preserve the two ML models and their distinct feature contracts. Do not retrain, rename, merge, or replace them.
7. The actual model binaries exist in the project's GitHub `main` branch at the exact locations listed in `backend/MODEL_BINARIES_NOT_INCLUDED.md`. The uploaded ZIP lacked the binaries, so retrieve those exact files from GitHub and place them at the runtime paths specified in that note.
8. The CA certificate is not included. The user must download their TiDB cluster CA cert and save it as `backend/certs/ca.pem`. Never disable certificate verification.
9. Keep secrets in a local `.env`, never in source files, the frontend, or GitHub. `.env.example` contains placeholders only.
10. Do not deploy to Vercel in this phase. The current goal is a working local website.

## Required TiDB-backed features to implement

- Users and household registration/login (if the actual user workflow requires it).
- Household profile and solar-system settings.
- Consumption and meter-reading CRUD.
- Save rooftop prediction inputs/results and expose prediction history.
- Bill estimates and bill history using explicitly configured tariff assumptions.
- Energy summary and calendar aggregation based on actual records.
- Alerts: list, create, mark read, dismiss.
- Per-user/per-household data isolation and server-side authorization.

## Frontend integration

The latest `frontend/js/integration.js` expects these APIs (check exact paths/methods in the source):
- `POST /api/rooftop/predict`
- `POST /api/consumption`
- `GET /api/household`, `PUT /api/household`
- `GET /api/billing/estimate?...` in the latest JavaScript (compare the prototype method; resolve this method/route mismatch deliberately)
- `GET /api/energy/summary`
- `GET /api/alerts`
- `GET /api/calendar?month=YYYY-MM`
- Weather refresh/auto-fill is not fully wired into the latest frontend and needs a UI action + mapping logic.

Do not claim a feature is complete until its frontend request, FastAPI route, model/business logic, and SQL persistence/retrieval have all been tested together.

## Local run

Backend from `backend/`:
```bash
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Frontend from `frontend/` in a second terminal:
```bash
python -m http.server 5500
```

Open `http://127.0.0.1:5500/` and `http://127.0.0.1:5500/dashboard.html`.
