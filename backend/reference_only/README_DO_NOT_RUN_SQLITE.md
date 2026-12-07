# Reference-only API implementation — DO NOT RUN AS THE PROJECT BACKEND

`legacy_sqlite_api_reference.py` is copied from the uploaded integrated ZIP. It contains the prototype route logic for household, consumption, meter readings, billing, energy summary, calendar, alerts, settings, weather and forecast status.

**It is not the active application backend. It imports `sqlite3`, creates `data/solarizz.db` at startup and returns `database: sqlite` from `/health`. The project is using TiDB, not SQLite.**

Use this file only to understand the intended API routes, input/output fields and business calculations. Port those route behaviors into `../app/main.py` using TiDB/MySQL-compatible SQL and the CA certificate supplied by the user. Do not copy `connect()`, `init_db()`, `DB_PATH`, SQLite `?` placeholders, SQLite `ON CONFLICT` statements, or the local database initialization into the final backend.
