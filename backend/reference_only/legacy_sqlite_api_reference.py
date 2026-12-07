"""SolaRizz API: separate Phase-1 and rooftop ML contracts plus local analytics storage."""
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta
from pathlib import Path
import json, sqlite3
import httpx
import numpy as np
from fastapi import FastAPI, HTTPException, Request, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / "artifacts"
DB_PATH = ROOT / "data" / "solarizz.db"
ROOFTOP_FEATURES = ["Irradiance_W_m2", "Temperature_C", "Relative_Humidity_pct", "Wind_Speed_m_s", "Sea_Level_Pressure_hPa", "Visibility_km", "Rainfall_mm", "Hour", "Month", "DayOfYear", "Rated_Capacity_kW"]
PHASE1_FEATURES = ["ALLSKY_SFC_SW_DWN", "T2M", "T2MDEW", "RH2M", "WS10M", "Hour", "Month", "DayOfYear"]


def connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    return db


def init_db():
    with connect() as db:
        db.executescript('''
        CREATE TABLE IF NOT EXISTS household (id INTEGER PRIMARY KEY CHECK(id=1), name TEXT, location TEXT, latitude REAL, longitude REAL, capacity_kw REAL, tariff_inr_kwh REAL, updated_at TEXT);
        CREATE TABLE IF NOT EXISTS consumption (id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp TEXT NOT NULL, energy_kwh REAL NOT NULL, source TEXT NOT NULL DEFAULT 'user');
        CREATE TABLE IF NOT EXISTS meter_readings (id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp TEXT NOT NULL, import_kwh REAL, export_kwh REAL);
        CREATE TABLE IF NOT EXISTS bills (id INTEGER PRIMARY KEY AUTOINCREMENT, period TEXT NOT NULL, consumption_kwh REAL NOT NULL, tariff_inr_kwh REAL, estimated_amount_inr REAL, created_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS alerts (id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp TEXT NOT NULL, severity TEXT NOT NULL, title TEXT NOT NULL, message TEXT NOT NULL, is_read INTEGER NOT NULL DEFAULT 0, dismissed INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS predictions (id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp TEXT NOT NULL, predicted_energy_kwh REAL NOT NULL, inputs_json TEXT NOT NULL, model TEXT NOT NULL);
        ''')
        db.execute("INSERT OR IGNORE INTO household(id,name,location,updated_at) VALUES(1,'My household','',?)", (datetime.utcnow().isoformat(),))


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    app.state.models = {}
    try:
        from xgboost import Booster
        rooftop_path = ARTIFACTS / "rooftop_generation_model.ubj"
        if rooftop_path.exists():
            model = Booster(params={"nthread": 1})
            model.load_model(str(rooftop_path))
            if model.feature_names and model.feature_names != ROOFTOP_FEATURES:
                raise RuntimeError("Rooftop model feature order does not match the documented 11-feature contract.")
            app.state.models["rooftop"] = model
        phase1_path = ARTIFACTS / "phase1_generation_model.ubj"
        if phase1_path.exists():
            model = Booster(params={"nthread": 1})
            model.load_model(str(phase1_path))
            if model.feature_names and model.feature_names != PHASE1_FEATURES:
                raise RuntimeError("Phase-1 model feature schema mismatch.")
            app.state.models["phase1"] = model
    except ImportError:
        pass
    yield

app = FastAPI(title="SolaRizz API", version="1.0.0", description="Solar generation and household analytics. Estimated and measured values remain distinct.", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

class RooftopInput(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    Irradiance_W_m2: float = Field(ge=0)
    Temperature_C: float
    Relative_Humidity_pct: float = Field(ge=0, le=100)
    Wind_Speed_m_s: float = Field(ge=0)
    Sea_Level_Pressure_hPa: float = Field(gt=0)
    Visibility_km: float = Field(ge=0)
    Rainfall_mm: float = Field(ge=0)
    Hour: int = Field(ge=0, le=23)
    Month: int = Field(ge=1, le=12)
    DayOfYear: int = Field(ge=1, le=366)
    Rated_Capacity_kW: float = Field(gt=0)

class Phase1Input(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    ALLSKY_SFC_SW_DWN: float = Field(ge=0)
    T2M: float
    T2MDEW: float
    RH2M: float = Field(ge=0, le=100)
    WS10M: float = Field(ge=0)
    Hour: int = Field(ge=0, le=23)
    Month: int = Field(ge=1, le=12)
    DayOfYear: int = Field(ge=1, le=366)

class ConsumptionInput(BaseModel):
    timestamp: datetime
    energy_kwh: float = Field(ge=0)
    source: str = "user"

class MeterInput(BaseModel):
    timestamp: datetime
    import_kwh: float | None = Field(default=None, ge=0)
    export_kwh: float | None = Field(default=None, ge=0)

class HouseholdInput(BaseModel):
    name: str = "My household"
    location: str = ""
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    capacity_kw: float | None = Field(default=None, gt=0)
    tariff_inr_kwh: float | None = Field(default=None, gt=0)

class AlertInput(BaseModel):
    timestamp: datetime
    severity: str = "info"
    title: str
    message: str

@app.get("/")
def root(): return {"name":"SolaRizz API", "docs":"/docs", "workflows":{"phase1":"POST /predict (8 features)","rooftop":"POST /api/rooftop/predict (11 features)"}}

@app.get("/health")
def health(request: Request):
    return {"status":"ok", "loaded_models":list(request.app.state.models.keys()), "database":"sqlite"}

@app.post("/predict")
def phase1_predict(payload: Phase1Input, request: Request):
    model = request.app.state.models.get("phase1")
    if model is None: raise HTTPException(503, "Phase-1 model artifact is not installed. Add artifacts/phase1_generation_model.ubj from the existing repository.")
    from xgboost import DMatrix
    values = payload.model_dump()
    row = np.array([[values[k] for k in PHASE1_FEATURES]], dtype=np.float32)
    result = float(model.predict(DMatrix(row, feature_names=PHASE1_FEATURES, nthread=1))[0])
    return {"predicted_generation":result, "unit":"source dataset unit unverified", "workflow":"phase1"}

@app.post("/api/rooftop/predict")
def rooftop_predict(payload: RooftopInput, request: Request):
    model = request.app.state.models.get("rooftop")
    if model is None: raise HTTPException(503, "Rooftop model artifact is not installed. Add artifacts/rooftop_generation_model.ubj from the existing repository.")
    from xgboost import DMatrix
    values = payload.model_dump()
    row = np.array([[values[k] for k in ROOFTOP_FEATURES]], dtype=np.float32)
    prediction = max(0.0, float(model.predict(DMatrix(row, feature_names=ROOFTOP_FEATURES, nthread=1))[0]))
    with connect() as db:
        db.execute("INSERT INTO predictions(timestamp,predicted_energy_kwh,inputs_json,model) VALUES(?,?,?,?)", (datetime.utcnow().isoformat(),prediction,json.dumps(values),"rooftop_xgboost"))
    return {"predicted_energy_kwh":prediction,"unit":"kWh per hour","model":"Tuned XGBoost","is_estimate":True,"uses_same_hour_observed_weather":True}

@app.get("/api/household")
def get_household():
    with connect() as db: return dict(db.execute("SELECT * FROM household WHERE id=1").fetchone())

@app.put("/api/household")
def save_household(payload: HouseholdInput):
    with connect() as db:
        db.execute("UPDATE household SET name=?,location=?,latitude=?,longitude=?,capacity_kw=?,tariff_inr_kwh=?,updated_at=? WHERE id=1", (*payload.model_dump().values(),datetime.utcnow().isoformat()))
    return get_household()

@app.get("/api/consumption")
def list_consumption(start: date | None=None, end: date | None=None):
    query="SELECT * FROM consumption"; params=[]
    if start and end: query += " WHERE timestamp>=? AND timestamp<?"; params=[start.isoformat(),(end+timedelta(days=1)).isoformat()]
    query += " ORDER BY timestamp"
    with connect() as db: return [dict(r) for r in db.execute(query,params).fetchall()]

@app.post("/api/consumption")
def add_consumption(payload: ConsumptionInput):
    with connect() as db:
        cur=db.execute("INSERT INTO consumption(timestamp,energy_kwh,source) VALUES(?,?,?)",(payload.timestamp.isoformat(),payload.energy_kwh,payload.source))
        return dict(db.execute("SELECT * FROM consumption WHERE id=?",(cur.lastrowid,)).fetchone())

@app.put("/api/consumption/{record_id}")
def update_consumption(record_id: int, payload: ConsumptionInput):
    with connect() as db:
        cur=db.execute("UPDATE consumption SET timestamp=?,energy_kwh=?,source=? WHERE id=?",(payload.timestamp.isoformat(),payload.energy_kwh,payload.source,record_id))
        if not cur.rowcount: raise HTTPException(404,"Consumption record not found")
        return dict(db.execute("SELECT * FROM consumption WHERE id=?",(record_id,)).fetchone())

@app.get("/api/meter-readings")
def list_meter_readings():
    with connect() as db: return [dict(r) for r in db.execute("SELECT * FROM meter_readings ORDER BY timestamp DESC").fetchall()]

@app.post("/api/meter-readings")
def add_meter_reading(payload: MeterInput):
    if payload.import_kwh is None and payload.export_kwh is None: raise HTTPException(422,"Provide import_kwh and/or export_kwh")
    with connect() as db:
        cur=db.execute("INSERT INTO meter_readings(timestamp,import_kwh,export_kwh) VALUES(?,?,?)",(payload.timestamp.isoformat(),payload.import_kwh,payload.export_kwh))
        return dict(db.execute("SELECT * FROM meter_readings WHERE id=?",(cur.lastrowid,)).fetchone())

@app.get("/api/energy/summary")
def energy_summary():
    with connect() as db:
        consumption=db.execute("SELECT COALESCE(SUM(energy_kwh),0) FROM consumption").fetchone()[0]
        exports=db.execute("SELECT COALESCE(SUM(export_kwh),0) FROM meter_readings").fetchone()[0]
        imports=db.execute("SELECT COALESCE(SUM(import_kwh),0) FROM meter_readings").fetchone()[0]
        predictions=db.execute("SELECT COALESCE(SUM(predicted_energy_kwh),0) FROM predictions").fetchone()[0]
    return {"user_provided_consumption_kwh":consumption,"measured_grid_export_kwh":exports,"measured_grid_import_kwh":imports,"saved_model_estimates_kwh":predictions,"estimated_surplus_or_deficit":None,"note":"Surplus/deficit requires aligned generation and consumption intervals. Model estimates are not measured generation or grid export."}

@app.post("/api/billing/estimate")
def estimate_bill(consumption_kwh: float = Query(gt=0), tariff_inr_kwh: float | None=Query(default=None, gt=0), period: str="unspecified"):
    household=get_household(); tariff=tariff_inr_kwh or household.get("tariff_inr_kwh")
    if tariff is None: return {"status":"withheld","reason":"No verified tariff is configured. Enter a user-supplied tariff to calculate an illustrative estimate.","official_bill":False}
    amount=consumption_kwh*tariff
    with connect() as db:
        cur=db.execute("INSERT INTO bills(period,consumption_kwh,tariff_inr_kwh,estimated_amount_inr,created_at) VALUES(?,?,?,?,?)",(period,consumption_kwh,tariff,amount,datetime.utcnow().isoformat()))
        record=dict(db.execute("SELECT * FROM bills WHERE id=?",(cur.lastrowid,)).fetchone())
    return {**record,"status":"estimated","official_bill":False,"note":"Illustrative calculation using a user-supplied tariff; excludes unconfigured slabs, fixed charges, taxes and DISCOM rules."}

@app.get("/api/billing/history")
def billing_history():
    with connect() as db: return [dict(r) for r in db.execute("SELECT * FROM bills ORDER BY id DESC").fetchall()]

@app.get("/api/calendar")
def calendar_data(month: str):
    try: month_date=datetime.strptime(month,"%Y-%m")
    except ValueError: raise HTTPException(422,"month must use YYYY-MM")
    next_month=(month_date.replace(day=28)+timedelta(days=4)).replace(day=1)
    with connect() as db:
        consumption=db.execute("SELECT substr(timestamp,1,10) day,SUM(energy_kwh) kwh FROM consumption WHERE timestamp>=? AND timestamp<? GROUP BY day",(month_date.isoformat(),next_month.isoformat())).fetchall()
        predictions=db.execute("SELECT substr(timestamp,1,10) day,SUM(predicted_energy_kwh) kwh FROM predictions WHERE timestamp>=? AND timestamp<? GROUP BY day",(month_date.isoformat(),next_month.isoformat())).fetchall()
        alerts=db.execute("SELECT * FROM alerts WHERE timestamp>=? AND timestamp<? ORDER BY timestamp",(month_date.isoformat(),next_month.isoformat())).fetchall()
        exports=db.execute("SELECT substr(timestamp,1,10) day,SUM(export_kwh) kwh FROM meter_readings WHERE timestamp>=? AND timestamp<? GROUP BY day",(month_date.isoformat(),next_month.isoformat())).fetchall()
    return {"month":month,"consumption_by_day":[dict(r) for r in consumption],"estimated_generation_by_day":[dict(r) for r in predictions],"confirmed_export_by_day":[dict(r) for r in exports],"alerts":[dict(r) for r in alerts],"quality":"Only saved local records are shown; missing days are not assumed to be zero."}

@app.get("/api/alerts")
def get_alerts():
    with connect() as db: return [dict(r) for r in db.execute("SELECT * FROM alerts WHERE dismissed=0 ORDER BY timestamp DESC").fetchall()]

@app.post("/api/alerts")
def create_alert(payload: AlertInput):
    with connect() as db:
        cur=db.execute("INSERT INTO alerts(timestamp,severity,title,message) VALUES(?,?,?,?)",(payload.timestamp.isoformat(),payload.severity,payload.title,payload.message))
        return dict(db.execute("SELECT * FROM alerts WHERE id=?",(cur.lastrowid,)).fetchone())

@app.patch("/api/alerts/{alert_id}")
def update_alert(alert_id: int, is_read: bool | None=None, dismissed: bool | None=None):
    with connect() as db:
        row=db.execute("SELECT * FROM alerts WHERE id=?",(alert_id,)).fetchone()
        if not row: raise HTTPException(404,"Alert not found")
        db.execute("UPDATE alerts SET is_read=?,dismissed=? WHERE id=?",(int(is_read if is_read is not None else row['is_read']),int(dismissed if dismissed is not None else row['dismissed']),alert_id))
        return dict(db.execute("SELECT * FROM alerts WHERE id=?",(alert_id,)).fetchone())

@app.get("/api/settings")
def get_settings():
    with connect() as db: return {r['key']:json.loads(r['value']) for r in db.execute("SELECT * FROM settings").fetchall()}

@app.put("/api/settings/{key}")
def set_setting(key: str, value: str):
    with connect() as db: db.execute("INSERT INTO settings(key,value,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at",(key,json.dumps(value),datetime.utcnow().isoformat()))
    return {"key":key,"value":value}

@app.get("/api/weather")
async def weather(latitude: float, longitude: float):
    url="https://api.open-meteo.com/v1/forecast"
    params={"latitude":latitude,"longitude":longitude,"current":"temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,surface_pressure,visibility,shortwave_radiation","hourly":"shortwave_radiation,temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,surface_pressure,visibility","forecast_days":3,"timezone":"auto"}
    try:
        async with httpx.AsyncClient(timeout=15) as client: response=await client.get(url,params=params); response.raise_for_status()
        return response.json()
    except httpx.HTTPError as exc: raise HTTPException(502,f"Weather provider unavailable: {exc}")

@app.get("/api/forecast/status")
def forecast_status():
    return {"status":"not_configured","message":"A reliable day-ahead forecast requires forecast-weather inputs mapped to the rooftop model schema. Current rooftop model was trained on same-hour observed weather; do not present its output as a validated future forecast."}
