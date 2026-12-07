# SolaRizz TiDB setup guide

## 1. Security first

The earlier setup screenshot exposed a generated database password and connection URI. Rotate the TiDB password in TiDB Cloud before proceeding. Do not reuse the exposed password.

## 2. Configure the backend

From the `backend` directory:

```bash
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env
```

Open `backend/.env` locally and fill in:

- `TIDB_HOST`: hostname from TiDB Cloud connection details (hostname only).
- `TIDB_PORT`: `4000`.
- `TIDB_USER`: username from TiDB Cloud.
- `TIDB_PASSWORD`: the newly rotated password.
- `TIDB_DATABASE`: `solarizz_db`.
- `TIDB_SSL_CA`: `certs/isrgrootx1.pem`.
- `SOLARIZZ_JWT_SECRET`: a newly generated random secret of at least 32 characters.

Generate a JWT secret locally with Python:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Never paste the password or JWT secret into chat, source files, frontend JavaScript, screenshots, or Git.

The supplied `isrgrootx1.pem` is placed at `backend/certs/isrgrootx1.pem`. TLS certificate and hostname verification are enabled. Do not turn either verification setting off.

## 3. Start the backend

```bash
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Open `http://127.0.0.1:8000/docs`.

`GET /api/health/database` performs a real `SELECT DATABASE(), VERSION()` against TiDB. A `connected` response is the only indication that live connectivity succeeded. A 503 response means configuration, dependency, allowlist, certificate or network setup still needs attention.

## 4. Registration endpoints

- `POST /api/auth/register` — JSON: `{"name":"Test User","email":"unique@example.com","password":"a-long-unique-password"}`
- `POST /api/auth/login` — JSON: `{"email":"unique@example.com","password":"a-long-unique-password"}`
- `GET /api/auth/me` — send `Authorization: Bearer <access_token>`.

Passwords are stored as PBKDF2-HMAC-SHA256 hashes with per-user random salts. The API never returns the hash. Duplicate email is rejected by the unique constraint.

Example SQL to inspect a test account (does not reveal password material):

```sql
USE solarizz_db;
SELECT user_id, name, email, created_at
FROM users
WHERE email = 'unique@example.com';
```

## 5. Important current limitations

This ZIP did not contain either trained model binary:
- `backend/phase1_artifacts/solar_generation_model.ubj`
- `backend/rooftop_ml/rooftop_artifacts/rooftop_generation_model.ubj`

The API now starts without them so database/auth routes can be exercised; the corresponding prediction endpoint returns HTTP 503 until the original binary is restored in its documented path. No substitute prediction is generated.

The ZIP also did not contain authoritative `SHOW CREATE TABLE` output for the six non-user tables. The screenshots showed table names and partial column listings, but not every column, index and foreign-key definition. Therefore this package deliberately does not invent or migrate those schemas, and does not claim the consumption, billing, calendar, alerts or household CRUD workflows are TiDB-integrated yet.

Before those operations are implemented, run the following in TiDB SQL Editor and save/share the complete output:

```sql
USE solarizz_db;
SHOW CREATE TABLE users;
SHOW CREATE TABLE households;
SHOW CREATE TABLE solar_systems;
SHOW CREATE TABLE household_consumption;
SHOW CREATE TABLE rooftop_predictions;
SHOW CREATE TABLE bill_estimates;
SHOW CREATE TABLE alerts;
```

No destructive migration is included. Existing records and tables are left untouched.

## 6. Frontend

The existing static frontend is preserved. It currently has dashboard forms and a local integration script, but the handoff does not contain a registration/login UI or a complete authenticated frontend data flow. Do not expose database credentials in browser code. The API integration for the dashboard's user-specific forms is a remaining implementation step.

## 7. Running checks

```bash
python -m compileall app
```

Then start the server and test `/health`, `/api/health/database`, and the auth endpoints using the Swagger UI. Registration/login require a successful TiDB connection and configured JWT secret.
