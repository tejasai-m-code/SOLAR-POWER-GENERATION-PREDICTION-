"""TiDB-backed household APIs for the residential rooftop-owner dashboard.

All household scope is derived server-side from a validated JWT or the
server-configured SOLARIZZ_DEFAULT_USER_ID. Client-supplied household/user IDs
are deliberately ignored.
"""
from __future__ import annotations
from datetime import date, datetime, time, timedelta
from decimal import Decimal
import os
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

from .database import get_connection, table_columns
from .auth import current_user, bearer
from .deviation_math import calculate_deviation
from fastapi.security import HTTPAuthorizationCredentials

router = APIRouter(prefix="/api", tags=["rooftop-owner dashboard"])
ALLOWED_TABLES = {"households","solar_systems","household_consumption","rooftop_predictions","bill_estimates","alerts","household_settings","solar_generation_readings","deviation_events"}

def _cols(table: str) -> set[str]:
    return {r["COLUMN_NAME"] for r in table_columns(table)}

def _pick(columns: set[str], *names: str) -> Optional[str]:
    return next((n for n in names if n in columns), None)

def _ident(name: str) -> str:
    if not name.replace("_","").isalnum():
        raise ValueError("Unsafe SQL identifier")
    return "`" + name + "`"

def _active_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)) -> dict:
    if credentials:
        return current_user(credentials)
    configured = os.getenv("SOLARIZZ_DEFAULT_USER_ID","").strip()
    if not configured.isdigit():
        raise HTTPException(status_code=401, detail="Sign-in token required. For a single-household local deployment, configure SOLARIZZ_DEFAULT_USER_ID server-side.")
    return {"user_id": int(configured), "name": "Configured local household"}

def _tariff_for(household_id: int):
    try:
        rows = _rows("SELECT tariff_inr_kwh FROM household_settings WHERE household_id=%s", (household_id,))
    except Exception as exc:
        raise HTTPException(503, "Household settings migration is not available. Apply backend/migrations/001_rooftop_owner_analytics.sql.") from exc
    return rows[0]["tariff_inr_kwh"] if rows else None

def _household(user: dict) -> dict:
    cols = _cols("households")
    if "user_id" not in cols or "household_id" not in cols:
        raise HTTPException(503, "TiDB households table is missing required ownership columns.")
    conn=get_connection()
    try:
        cur=conn.cursor(dictionary=True)
        cur.execute("SELECT * FROM households WHERE user_id=%s ORDER BY household_id LIMIT 1",(int(user["user_id"]),))
        row=cur.fetchone()
        cur.close()
    finally: conn.close()
    if not row:
        raise HTTPException(404, "No household is associated with the active account. Create the household record first.")
    return row

def _insert(table: str, values: dict[str, Any]) -> int:
    cols=_cols(table)
    payload={k:v for k,v in values.items() if k in cols and v is not None}
    if not payload:
        raise HTTPException(503, f"{table} has no compatible writable columns for this operation.")
    names=list(payload)
    sql=f"INSERT INTO {_ident(table)} ({','.join(_ident(n) for n in names)}) VALUES ({','.join(['%s']*len(names))})"
    conn=get_connection()
    try:
        cur=conn.cursor()
        cur.execute(sql,tuple(payload[n] for n in names))
        new_id=cur.lastrowid
        conn.commit()
        cur.close()
        return int(new_id or 0)
    except Exception:
        conn.rollback()
        raise
    finally: conn.close()

def _rows(sql: str, params: tuple=()) -> list[dict]:
    conn=get_connection()
    try:
        cur=conn.cursor(dictionary=True)
        cur.execute(sql,params)
        result=cur.fetchall()
        cur.close()
        return result
    finally: conn.close()

class ConsumptionInput(BaseModel):
    model_config=ConfigDict(extra="forbid")
    timestamp: datetime
    energy_kwh: float=Field(ge=0, allow_inf_nan=False)
    source: str="user"

class HouseholdInput(BaseModel):
    model_config=ConfigDict(extra="forbid")
    name: str|None=Field(default=None,min_length=1,max_length=100)
    location: str|None=None
    city: str|None=Field(default=None,max_length=120)
    state: str|None=Field(default=None,max_length=120)
    latitude: float|None=Field(default=None,ge=-90,le=90)
    longitude: float|None=Field(default=None,ge=-180,le=180)
    capacity_kw: float|None=Field(default=None,gt=0)
    tariff_inr_kwh: float|None=Field(default=None,ge=0)

class BillInput(BaseModel):
    model_config=ConfigDict(extra="forbid")
    consumption_kwh: float=Field(ge=0,allow_inf_nan=False)
    billing_period_start: date|None=None
    billing_period_end: date|None=None

class AlertInput(BaseModel):
    model_config=ConfigDict(extra="forbid")
    alert_type: str=Field(min_length=1,max_length=50)
    severity: str=Field(default="info",pattern="^(info|low|medium|high|critical)$")
    message: str=Field(min_length=1,max_length=2000)
    prediction_id: int|None=None

class GenerationInput(BaseModel):
    model_config=ConfigDict(extra="forbid")
    timestamp: datetime
    actual_energy_kwh: float=Field(ge=0,allow_inf_nan=False)
    source: str=Field(default="user_entered",pattern="^(meter|user_entered|device)$")

class DeviationInput(BaseModel):
    model_config=ConfigDict(extra="forbid")
    timestamp: datetime
    expected_energy_kwh: float=Field(ge=0,allow_inf_nan=False)
    actual_energy_kwh: float=Field(ge=0,allow_inf_nan=False)
    irradiance_w_m2: float|None=Field(default=None,ge=0)
    temperature_c: float|None=None
    rainfall_mm: float|None=Field(default=None,ge=0)
    weather_summary: str|None=None

@router.get("/household")
def get_household(user: dict=Depends(_active_user)):
    h=_household(user)
    tariff=_tariff_for(int(h["household_id"]))
    capacity=None
    sc=_cols("solar_systems")
    cap=_pick(sc,"rated_capacity_kw","capacity_kw","system_capacity_kw")
    if cap:
        rows=_rows(f"SELECT {_ident(cap)} AS capacity_kw FROM solar_systems WHERE household_id=%s ORDER BY solar_system_id DESC LIMIT 1",(h["household_id"],))
        if rows: capacity=rows[0]["capacity_kw"]
    city=h.get("city")
    state=h.get("state")
    location=h.get("location") or ", ".join(str(x) for x in (city,state) if x) or None
    return {"household_id":h["household_id"],"name":h.get("house_name") or h.get("name"),
            "city":city,"state":state,"location":location,"capacity_kw":capacity,
            "tariff_inr_kwh":tariff,"latitude":h.get("latitude"),"longitude":h.get("longitude")}


def _create_household_for_user(user: dict, payload: HouseholdInput):
    cols=_cols("households")
    namecol=_pick(cols,"house_name","name")
    if not namecol or "user_id" not in cols:
        raise HTTPException(503,"Households table is missing user ownership or household name columns.")
    citycol=_pick(cols,"city")
    statecol=_pick(cols,"state")
    locationcol=_pick(cols,"location")
    values={"user_id":int(user["user_id"]),namecol:(payload.name or user.get("name") or "My household")}
    if payload.city is not None and citycol: values[citycol]=payload.city.strip()
    if payload.state is not None and statecol: values[statecol]=payload.state.strip()
    if payload.location is not None:
        if locationcol: values[locationcol]=payload.location.strip()
        if citycol and payload.city is None:
            parts=[part.strip() for part in payload.location.split(",",1)]
            values[citycol]=parts[0]
            if len(parts)>1 and statecol and payload.state is None: values[statecol]=parts[1]
    if payload.latitude is not None and "latitude" in cols: values["latitude"]=payload.latitude
    if payload.longitude is not None and "longitude" in cols: values["longitude"]=payload.longitude
    required=[r for r in table_columns("households")
              if r["IS_NULLABLE"]=="NO" and r["COLUMN_DEFAULT"] is None
              and "auto_increment" not in str(r.get("EXTRA","")).lower()]
    missing=[r["COLUMN_NAME"] for r in required if r["COLUMN_NAME"] not in values]
    if missing:
        raise HTTPException(503,"Household creation needs additional required fields: "+", ".join(missing))
    household_id=_insert("households",values)
    if payload.capacity_kw is not None:
        sc=_cols("solar_systems")
        cap=_pick(sc,"rated_capacity_kw","capacity_kw","system_capacity_kw")
        if cap:
            _insert("solar_systems",{"household_id":household_id,cap:payload.capacity_kw})
    if payload.tariff_inr_kwh is not None:
        _insert("household_settings",{"household_id":household_id,"tariff_inr_kwh":payload.tariff_inr_kwh})
    return {"status":"created","household_id":household_id}


@router.post("/household",status_code=201)
def create_household(payload: HouseholdInput,user:dict=Depends(_active_user)):
    if payload.tariff_inr_kwh is not None:
        # Fail before inserting the household if the tariff migration is missing.
        _tariff_for(-1)
    existing=_rows("SELECT household_id FROM households WHERE user_id=%s ORDER BY household_id LIMIT 1",(int(user["user_id"]),))
    if existing:
        raise HTTPException(409,"This account already has a household. Update the existing profile instead.")
    if not payload.name and not user.get("name"):
        raise HTTPException(422,"Household name is required.")
    return _create_household_for_user(user,payload)


@router.put("/household")
def update_household(payload: HouseholdInput, user: dict=Depends(_active_user)):
    h=_household(user)
    if payload.tariff_inr_kwh is not None:
        _tariff_for(int(h["household_id"]))
    cols=_cols("households")
    fields=payload.model_fields_set
    assignments={}
    namecol=_pick(cols,"house_name","name")
    if "name" in fields and payload.name is not None and namecol:
        assignments[namecol]=payload.name.strip()
    if "city" in fields and payload.city is not None and "city" in cols:
        assignments["city"]=payload.city.strip()
    if "state" in fields and payload.state is not None and "state" in cols:
        assignments["state"]=payload.state.strip()
    if "location" in fields and payload.location is not None and "city" not in fields and "state" not in fields:
        parts=[part.strip() for part in payload.location.split(",",1)]
        if "city" in cols:
            assignments["city"]=parts[0]
            if len(parts)>1 and "state" in cols: assignments["state"]=parts[1]
        elif "location" in cols:
            assignments["location"]=payload.location.strip()
    for field in ("latitude","longitude"):
        if field in fields and field in cols and getattr(payload,field) is not None:
            assignments[field]=getattr(payload,field)
    if assignments:
        conn=get_connection()
        try:
            cur=conn.cursor()
            cur.execute("UPDATE households SET "+", ".join(_ident(k)+"=%s" for k in assignments)+" WHERE household_id=%s AND user_id=%s",tuple(assignments.values())+(h["household_id"],int(user["user_id"])))
            conn.commit(); cur.close()
        except Exception:
            conn.rollback(); raise
        finally: conn.close()
    if payload.capacity_kw is not None:
        sc=_cols("solar_systems"); cap=_pick(sc,"rated_capacity_kw","capacity_kw","system_capacity_kw")
        if cap:
            rows=_rows("SELECT solar_system_id FROM solar_systems WHERE household_id=%s ORDER BY solar_system_id DESC LIMIT 1",(h["household_id"],))
            if rows:
                conn=get_connection()
                try:
                    cur=conn.cursor()
                    cur.execute(f"UPDATE solar_systems SET {_ident(cap)}=%s WHERE solar_system_id=%s",(payload.capacity_kw,rows[0]["solar_system_id"]))
                    conn.commit(); cur.close()
                except Exception:
                    conn.rollback(); raise
                finally: conn.close()
            else:
                _insert("solar_systems",{"household_id":h["household_id"],cap:payload.capacity_kw})
    if payload.tariff_inr_kwh is not None:
        conn=get_connection()
        try:
            cur=conn.cursor()
            cur.execute("INSERT INTO household_settings (household_id, tariff_inr_kwh) VALUES (%s,%s) ON DUPLICATE KEY UPDATE tariff_inr_kwh=VALUES(tariff_inr_kwh)",(h["household_id"],payload.tariff_inr_kwh))
            conn.commit(); cur.close()
        except Exception:
            conn.rollback(); raise
        finally: conn.close()
    return {"status":"saved","household_id":h["household_id"]}


@router.post("/consumption",status_code=201)
def add_consumption(payload: ConsumptionInput,user:dict=Depends(_active_user)):
    h=_household(user); cols=_cols("household_consumption")
    datecol=_pick(cols,"consumption_date","recorded_at","timestamp")
    energycol=_pick(cols,"energy_consumed_kwh","energy_kwh","consumption_kwh")
    idcol=_pick(cols,"consumption_id","id")
    if not datecol or not energycol: raise HTTPException(503,"household_consumption schema does not expose a supported date and energy column.")
    dt=payload.timestamp
    stored_date=dt.date() if datecol=="consumption_date" else dt
    # The supplied TiDB schema stores daily consumption as DATE, not timestamp.
    # Treat a second save for the same household/day as an update, not a second
    # daily total. Existing duplicate rows are preserved; reads select the newest.
    if datecol=="consumption_date" and idcol:
        matches=_rows(
            f"SELECT {_ident(idcol)} AS row_id FROM household_consumption "
            f"WHERE household_id=%s AND {_ident(datecol)}=%s ORDER BY {_ident(idcol)} DESC LIMIT 1",
            (h["household_id"],stored_date))
        if matches:
            fields={energycol:payload.energy_kwh}
            if "entry_method" in cols: fields["entry_method"]=payload.source
            assignments=", ".join(_ident(k)+"=%s" for k in fields)
            conn=get_connection()
            try:
                cur=conn.cursor()
                cur.execute(f"UPDATE household_consumption SET {assignments} WHERE {_ident(idcol)}=%s AND household_id=%s",
                            tuple(fields.values())+(matches[0]["row_id"],h["household_id"]))
                conn.commit(); cur.close()
            except Exception:
                conn.rollback(); raise
            finally: conn.close()
            return {"status":"updated","consumption_id":matches[0]["row_id"],"timestamp":dt.isoformat(),
                    "energy_kwh":payload.energy_kwh,"storage_granularity":"date",
                    "note":"One daily value is retained per household/date; the existing daily record was updated."}
    values={"household_id":h["household_id"],datecol:stored_date,energycol:payload.energy_kwh,"entry_method":payload.source}
    row_id=_insert("household_consumption",values)
    return {"status":"saved","consumption_id":row_id,"timestamp":dt.isoformat(),"energy_kwh":payload.energy_kwh,"storage_granularity":"date" if datecol=="consumption_date" else "timestamp"}

@router.get("/consumption")
def list_consumption(start:date|None=None,end:date|None=None,limit:int=Query(500,ge=1,le=2000),user:dict=Depends(_active_user)):
    h=_household(user); cols=_cols("household_consumption")
    dt=_pick(cols,"consumption_date","recorded_at","timestamp"); en=_pick(cols,"energy_consumed_kwh","energy_kwh","consumption_kwh")
    idcol=_pick(cols,"consumption_id","id")
    if not dt or not en: raise HTTPException(503,"Consumption table schema is incompatible.")
    where=["household_id=%s"]; params=[h["household_id"]]
    if start: where.append(f"{_ident(dt)} >= %s"); params.append(start)
    if end: where.append(f"{_ident(dt)} <= %s"); params.append(end)
    if dt=="consumption_date" and idcol:
        sub_where=["household_id=%s"]; sub_params=[h["household_id"]]
        if start: sub_where.append(f"{_ident(dt)} >= %s"); sub_params.append(start)
        if end: sub_where.append(f"{_ident(dt)} <= %s"); sub_params.append(end)
        sql=(f"SELECT c.* FROM household_consumption c JOIN "
             f"(SELECT MAX({_ident(idcol)}) AS latest_id FROM household_consumption "
             f"WHERE {' AND '.join(sub_where)} GROUP BY {_ident(dt)}) latest "
             f"ON c.{_ident(idcol)}=latest.latest_id ORDER BY c.{_ident(dt)} DESC LIMIT %s")
        return _rows(sql,tuple(sub_params+[limit]))
    return _rows(f"SELECT * FROM household_consumption WHERE {' AND '.join(where)} ORDER BY {_ident(dt)} DESC LIMIT %s",tuple(params+[limit]))

@router.post("/billing/estimate",status_code=201)
def create_bill(payload:BillInput,user:dict=Depends(_active_user)):
    h=_household(user)
    configured_tariff=_tariff_for(int(h["household_id"]))
    if configured_tariff is None:
        raise HTTPException(409,"No household electricity tariff is configured. Save a tariff in Household Profile; no default tariff is assumed.")
    tariff=float(configured_tariff); amount=payload.consumption_kwh*tariff
    start=payload.billing_period_start or date.today().replace(day=1)
    end=payload.billing_period_end or date.today()
    if end<start: raise HTTPException(422,"Billing period end must be on or after its start.")
    cols=_cols("bill_estimates")
    values={"household_id":h["household_id"],"billing_period_start":start,"billing_period_end":end,"energy_consumed_kwh":payload.consumption_kwh,"estimated_bill_amount":amount,"estimated_bill_inr":amount,"currency":"INR"}
    bill_id=_insert("bill_estimates",values)
    return {"bill_id":bill_id,"status":"estimated","consumption_kwh":payload.consumption_kwh,"tariff_inr_kwh":tariff,"estimated_amount_inr":amount,"currency":"INR","is_official_bill":False}

@router.get("/billing")
def list_bills(user:dict=Depends(_active_user)):
    h=_household(user)
    return _rows("SELECT * FROM bill_estimates WHERE household_id=%s ORDER BY billing_period_end DESC LIMIT 200",(h["household_id"],))

@router.get("/billing/estimate")
def estimate_compat(consumption_kwh:float=Query(ge=0),user:dict=Depends(_active_user)):
    h=_household(user); tariff=_tariff_for(int(h["household_id"]))
    if tariff is None:
        return {"status":"withheld","reason":"No configured household tariff; no estimate has been fabricated."}
    amount=consumption_kwh*float(tariff)
    return {"status":"estimated","estimated_amount_inr":amount,"currency":"INR","is_official_bill":False}

@router.get("/energy/summary")
def energy_summary(user:dict=Depends(_active_user)):
    h=_household(user)
    cc=_cols("household_consumption"); ec=_pick(cc,"energy_consumed_kwh","energy_kwh","consumption_kwh")
    if not ec: raise HTTPException(503,"Consumption schema is incompatible.")
    consumption_date_col=_pick(cc,"consumption_date")
    consumption_id_col=_pick(cc,"consumption_id","id")
    if consumption_date_col and consumption_id_col:
        crows=_rows(
            f"SELECT SUM(c.{_ident(ec)}) AS total, COUNT(*) AS record_count "
            "FROM household_consumption c JOIN "
            f"(SELECT MAX({_ident(consumption_id_col)}) AS latest_id FROM household_consumption "
            f"WHERE household_id=%s GROUP BY {_ident(consumption_date_col)}) latest "
            f"ON c.{_ident(consumption_id_col)}=latest.latest_id",
            (h["household_id"],))
    else:
        crows=_rows(f"SELECT SUM({_ident(ec)}) AS total, COUNT(*) AS record_count FROM household_consumption WHERE household_id=%s",(h["household_id"],))
    pc=_cols("rooftop_predictions"); predcol=_pick(pc,"predicted_energy_kwh","predicted_generation_kwh")
    prediction_id_col=_pick(pc,"prediction_id","id")
    if predcol and prediction_id_col and "prediction_start" in pc:
        prows=_rows(
            f"SELECT SUM(p.{_ident(predcol)}) AS total, COUNT(*) AS record_count "
            "FROM rooftop_predictions p JOIN "
            f"(SELECT MAX({_ident(prediction_id_col)}) AS latest_id FROM rooftop_predictions "
            f"WHERE household_id=%s GROUP BY prediction_start) latest "
            f"ON p.{_ident(prediction_id_col)}=latest.latest_id",
            (h["household_id"],))
    else:
        prows=_rows(f"SELECT SUM({_ident(predcol)}) AS total, COUNT(*) AS record_count FROM rooftop_predictions WHERE household_id=%s",(h["household_id"],)) if predcol else []
    consumption_total = float(crows[0]["total"]) if crows and crows[0]["record_count"] else None
    estimate_total = float(prows[0]["total"]) if prows and prows[0]["record_count"] else None

    # Actual generation is a separate measurement stream and exists only after
    # additive migration 001 has been applied. Keep it NULL when unavailable.
    actual_generation_total = None
    generation_record_count = 0
    generation_available = False
    try:
        gc = _cols("solar_generation_readings")
        actual_col = _pick(gc, "actual_energy_kwh")
        if "household_id" in gc and actual_col:
            grows = _rows(
                f"SELECT SUM({_ident(actual_col)}) AS total, COUNT(*) AS record_count "
                "FROM solar_generation_readings WHERE household_id=%s",
                (h["household_id"],))
            generation_available = True
            generation_record_count = int(grows[0]["record_count"] or 0) if grows else 0
            actual_generation_total = float(grows[0]["total"]) if grows and generation_record_count else None
    except Exception:
        # The core consumption/prediction summary remains available when the
        # optional actual-generation migration has not yet been installed.
        generation_available = False

    return {
        "user_provided_consumption_kwh": consumption_total,
        "consumption_record_count": int(crows[0]["record_count"] or 0),
        "saved_model_estimates_kwh": estimate_total,
        "prediction_record_count": int(prows[0]["record_count"] or 0),
        "measured_solar_generation_kwh": actual_generation_total,
        "generation_record_count": generation_record_count,
        "generation_readings_available": generation_available,
        "measured_grid_export_kwh": None,
        "grid_export_available": False,
        "note": "Grid export is not represented in the supplied schema and remains unavailable. Actual generation readings and model estimates are separate. NULL means unavailable or no records, not zero."
    }

@router.post("/alerts",status_code=201)
def create_alert(payload:AlertInput,user:dict=Depends(_active_user)):
    h=_household(user); cols=_cols("alerts")
    values={"household_id":h["household_id"],"prediction_id":payload.prediction_id,"alert_type":payload.alert_type,"severity":payload.severity,"message":payload.message,"is_read":0}
    # Suppress duplicate unread alerts for same household/type/message.
    if {"household_id","alert_type","message","is_read"}.issubset(cols):
        existing=_rows("SELECT alert_id FROM alerts WHERE household_id=%s AND alert_type=%s AND message=%s AND is_read=0 LIMIT 1",(h["household_id"],payload.alert_type,payload.message))
        if existing: return {"status":"already_exists","alert_id":existing[0]["alert_id"]}
    aid=_insert("alerts",values)
    return {"status":"created","alert_id":aid}

@router.get("/alerts")
def list_alerts(user:dict=Depends(_active_user)):
    h=_household(user)
    return _rows("SELECT * FROM alerts WHERE household_id=%s ORDER BY created_at DESC LIMIT 200",(h["household_id"],))

@router.patch("/alerts/{alert_id}/read")
def mark_alert_read(alert_id:int,user:dict=Depends(_active_user)):
    h=_household(user); cols=_cols("alerts")
    if "is_read" not in cols: raise HTTPException(503,"alerts table has no is_read column.")
    conn=get_connection()
    try:
        cur=conn.cursor(); cur.execute("UPDATE alerts SET is_read=1 WHERE alert_id=%s AND household_id=%s",(alert_id,h["household_id"]))
        changed=cur.rowcount; conn.commit(); cur.close()
    except Exception: conn.rollback(); raise
    finally: conn.close()
    if not changed: raise HTTPException(404,"Alert not found.")
    return {"status":"read","alert_id":alert_id}

@router.post("/generation/readings",status_code=201)
def add_generation_reading(payload:GenerationInput,user:dict=Depends(_active_user)):
    h=_household(user)
    row_id=_insert("solar_generation_readings",{"household_id":h["household_id"],"measured_at":payload.timestamp,"actual_energy_kwh":payload.actual_energy_kwh,"source":payload.source})
    reconciliation=reconcile_deviations(user)
    return {"status":"saved","reading_id":row_id,"actual_energy_kwh":payload.actual_energy_kwh,"source":payload.source,"reconciliation":reconciliation}

def _create_deviation_alert_if_needed(household_id: int, expected: float, actual: float,
                                      metrics: dict, timestamp: datetime, prediction_id: int | None = None):
    """Persist an alert only for a measured, significant actual-vs-predicted deviation."""
    if not metrics.get("is_significant"):
        return None
    alert_type = "generation_deviation"
    pct = metrics.get("deviation_pct")
    severity = "high" if pct is not None and abs(float(pct)) >= 2 * float(os.getenv("SOLARIZZ_DEVIATION_THRESHOLD_PCT", "20")) else "medium"
    direction = "below" if actual < expected else "above"
    pct_text = "relative deviation unavailable" if pct is None else f"{abs(float(pct)):.1f}%"
    message = (
        f"Measured generation at {timestamp.isoformat()} was {pct_text} {direction} "
        f"the saved model estimate ({actual:.3f} kWh actual vs {expected:.3f} kWh predicted). "
        "This is an observed deviation, not proof of equipment fault."
    )
    cols = _cols("alerts")
    required = {"household_id", "alert_type", "severity", "message"}
    if not required.issubset(cols):
        return None
    if {"household_id", "alert_type", "message", "is_read"}.issubset(cols):
        existing = _rows(
            "SELECT alert_id FROM alerts WHERE household_id=%s AND alert_type=%s AND message=%s AND is_read=0 LIMIT 1",
            (household_id, alert_type, message))
        if existing:
            return existing[0]["alert_id"]
    values = {"household_id": household_id, "prediction_id": prediction_id,
              "alert_type": alert_type, "severity": severity, "message": message, "is_read": 0}
    return _insert("alerts", values)


@router.post("/deviations/analyze",status_code=201)
def analyze_deviation(payload:DeviationInput,user:dict=Depends(_active_user)):
    h=_household(user)
    threshold=float(os.getenv("SOLARIZZ_DEVIATION_THRESHOLD_PCT","20"))
    metrics=calculate_deviation(payload.actual_energy_kwh,payload.expected_energy_kwh,threshold)
    residual=metrics["residual_kwh"]; pct=metrics["deviation_pct"]; significant=metrics["is_significant"]
    explanations=[]
    if payload.irradiance_w_m2 is not None and payload.irradiance_w_m2<100: explanations.append("Low irradiance is temporally associated with reduced output; this is not proof of a fault.")
    if payload.rainfall_mm is not None and payload.rainfall_mm>0: explanations.append("Rainfall was recorded in the supplied interval; association does not establish causation.")
    if payload.weather_summary: explanations.append("Weather context: "+payload.weather_summary[:500])
    if not explanations: explanations.append("No weather explanation was supplied; investigate timestamp alignment, sensor quality and system context.")
    event_id=_insert("deviation_events",{"household_id":h["household_id"],"observed_at":payload.timestamp,"expected_energy_kwh":payload.expected_energy_kwh,"actual_energy_kwh":payload.actual_energy_kwh,"residual_kwh":residual,"deviation_pct":pct,"is_significant":int(significant),"threshold_pct":threshold,"investigation_notes":" ".join(explanations),"status":"observed"})
    alert_id = _create_deviation_alert_if_needed(int(h["household_id"]), payload.expected_energy_kwh,
                                                  payload.actual_energy_kwh, metrics, payload.timestamp)
    return {"event_id":event_id,"alert_id":alert_id,"timestamp":payload.timestamp.isoformat(),"expected_energy_kwh":payload.expected_energy_kwh,"actual_energy_kwh":payload.actual_energy_kwh,**metrics,"possible_associations":explanations}

@router.get("/deviations")
def list_deviations(start:date|None=None,end:date|None=None,user:dict=Depends(_active_user)):
    h=_household(user)
    sql="SELECT * FROM deviation_events WHERE household_id=%s"; params=[h["household_id"]]
    if start: sql+=" AND observed_at >= %s"; params.append(start)
    if end: sql+=" AND observed_at < %s"; params.append(end+timedelta(days=1))
    sql+=" ORDER BY observed_at DESC LIMIT 500"
    return _rows(sql,tuple(params))


class PredictionSaveInput(BaseModel):
    model_config=ConfigDict(extra="forbid")
    timestamp: datetime
    predicted_energy_kwh: float=Field(ge=0,allow_inf_nan=False)
    model_name: str="Tuned XGBoost"

@router.get("/rooftop/predictions")
def list_predictions(start:date|None=None,end:date|None=None,user:dict=Depends(_active_user)):
    h=_household(user); cols=_cols("rooftop_predictions")
    idcol=_pick(cols,"prediction_id","id")
    where=["p.household_id=%s"]; params=[h["household_id"]]
    if start: where.append("p.prediction_start >= %s"); params.append(start)
    if end: where.append("p.prediction_start < %s"); params.append(end+timedelta(days=1))
    if idcol and "prediction_start" in cols:
        sql=("SELECT p.* FROM rooftop_predictions p JOIN "
             f"(SELECT MAX({_ident(idcol)}) AS latest_id FROM rooftop_predictions "
             "WHERE household_id=%s GROUP BY prediction_start) latest "
             f"ON p.{_ident(idcol)}=latest.latest_id WHERE "+" AND ".join(where)+
             " ORDER BY p.prediction_start DESC LIMIT 500")
        return _rows(sql,tuple([h["household_id"]]+params))
    return _rows("SELECT * FROM rooftop_predictions WHERE household_id=%s ORDER BY prediction_start DESC LIMIT 500",(h["household_id"],))

@router.post("/rooftop/predictions",status_code=201)
def save_prediction(payload:PredictionSaveInput,user:dict=Depends(_active_user)):
    h=_household(user)
    systems=_rows("SELECT solar_system_id FROM solar_systems WHERE household_id=%s ORDER BY solar_system_id DESC LIMIT 1",(h["household_id"],))
    if not systems:
        raise HTTPException(409,"No solar system is registered for this household. Save its rated capacity first.")
    start=payload.timestamp.replace(tzinfo=None)
    existing=_rows(
        "SELECT prediction_id FROM rooftop_predictions WHERE household_id=%s AND prediction_start=%s ORDER BY prediction_id DESC LIMIT 1",
        (h["household_id"],start))
    if existing:
        conn=get_connection()
        try:
            cur=conn.cursor()
            cur.execute(
                "UPDATE rooftop_predictions SET predicted_energy_kwh=%s, prediction_end=%s, model_name=%s "
                "WHERE prediction_id=%s AND household_id=%s",
                (payload.predicted_energy_kwh,start+timedelta(hours=1),payload.model_name,existing[0]["prediction_id"],h["household_id"]))
            conn.commit(); cur.close()
        except Exception:
            conn.rollback(); raise
        finally: conn.close()
        return {"status":"updated","prediction_id":existing[0]["prediction_id"],"prediction_start":start.isoformat(),
                "note":"The saved estimate for this exact hour was updated rather than duplicated."}
    prediction_id=_insert("rooftop_predictions",{
        "household_id":h["household_id"],"solar_system_id":systems[0]["solar_system_id"],
        "prediction_start":start,"prediction_end":start+timedelta(hours=1),
        "predicted_energy_kwh":payload.predicted_energy_kwh,
        "prediction_type":"hourly","model_name":payload.model_name
    })
    return {"status":"saved","prediction_id":prediction_id,"prediction_start":start.isoformat()}

@router.post("/deviations/reconcile")
def reconcile_deviations(user:dict=Depends(_active_user)):
    """Compare only exact matching hourly timestamps; never nearest-neighbour match."""
    h=_household(user)
    pairs=_rows(
        "SELECT p.prediction_id,p.prediction_start,p.predicted_energy_kwh,g.reading_id,g.actual_energy_kwh "
        "FROM rooftop_predictions p JOIN "
        "(SELECT household_id,prediction_start,MAX(prediction_id) AS latest_id "
        "FROM rooftop_predictions WHERE household_id=%s GROUP BY household_id,prediction_start) latest "
        "ON p.prediction_id=latest.latest_id "
        "JOIN solar_generation_readings g "
        "ON g.household_id=p.household_id AND g.measured_at=p.prediction_start "
        "WHERE p.household_id=%s ORDER BY p.prediction_start DESC LIMIT 500",
        (h["household_id"],h["household_id"]))
    threshold=float(os.getenv("SOLARIZZ_DEVIATION_THRESHOLD_PCT","20"))
    created=[]
    for pair in pairs:
        expected=float(pair["predicted_energy_kwh"]); actual=float(pair["actual_energy_kwh"])
        metrics=calculate_deviation(actual,expected,threshold)
        residual=metrics["residual_kwh"]; pct=metrics["deviation_pct"]; significant=metrics["is_significant"]
        # Idempotency: one event per household and observation timestamp.
        existing=_rows("SELECT event_id FROM deviation_events WHERE household_id=%s AND observed_at=%s LIMIT 1",(h["household_id"],pair["prediction_start"]))
        if existing: continue
        event_id=_insert("deviation_events",{
            "household_id":h["household_id"],"observed_at":pair["prediction_start"],
            "expected_energy_kwh":expected,"actual_energy_kwh":actual,"residual_kwh":residual,
            "deviation_pct":pct,"is_significant":int(significant),"threshold_pct":threshold,
            "investigation_notes":"Exact hourly timestamp match. Weather and sensor evidence must be reviewed separately; deviation alone does not establish equipment fault.",
            "status":"observed"})
        alert_id = _create_deviation_alert_if_needed(int(h["household_id"]), expected, actual,
                                                       metrics, pair["prediction_start"], int(pair["prediction_id"]))
        created.append({"event_id":event_id,"alert_id":alert_id,"prediction_id":pair["prediction_id"],"timestamp":str(pair["prediction_start"]),"residual_kwh":residual,"deviation_pct":pct,"is_significant":significant})
    return {"matched_pairs":len(pairs),"new_events":created,"threshold_pct":threshold,"diagnosis":"Observed deviations only; no equipment fault is inferred."}

@router.get("/calendar")
def calendar_records(year:int=Query(ge=2000,le=2100),month:int=Query(ge=1,le=12),user:dict=Depends(_active_user)):
    h=_household(user); start=date(year,month,1); end=date(year+1,1,1) if month==12 else date(year,month+1,1)
    result={"year":year,"month":month,"predictions":[],"consumption":[],"bills":[],"alerts":[],"deviations":[],"generation":[]}
    tables=[("predictions","rooftop_predictions","prediction_start"),("consumption","household_consumption","consumption_date"),("bills","bill_estimates","billing_period_start"),("alerts","alerts","created_at"),("deviations","deviation_events","observed_at"),("generation","solar_generation_readings","measured_at")]
    for key,table,dtcol in tables:
        try:
            cols=_cols(table)
            if "household_id" not in cols or dtcol not in cols: continue
            if key=="predictions":
                idcol=_pick(cols,"prediction_id","id")
                if idcol:
                    result[key]=_rows(
                        "SELECT p.* FROM rooftop_predictions p JOIN "
                        f"(SELECT MAX({_ident(idcol)}) AS latest_id FROM rooftop_predictions "
                        "WHERE household_id=%s AND prediction_start >= %s AND prediction_start < %s "
                        f"GROUP BY {_ident(dtcol)}) latest ON p.{_ident(idcol)}=latest.latest_id "
                        "ORDER BY p.prediction_start",
                        (h["household_id"],start,end))
                else:
                    result[key]=_rows(f"SELECT * FROM {_ident(table)} WHERE household_id=%s AND {_ident(dtcol)} >= %s AND {_ident(dtcol)} < %s ORDER BY {_ident(dtcol)}",(h["household_id"],start,end))
            elif key=="consumption":
                idcol=_pick(cols,"consumption_id","id")
                if dtcol=="consumption_date" and idcol:
                    result[key]=_rows(
                        "SELECT c.* FROM household_consumption c JOIN "
                        f"(SELECT MAX({_ident(idcol)}) AS latest_id FROM household_consumption "
                        f"WHERE household_id=%s AND {_ident(dtcol)} >= %s AND {_ident(dtcol)} < %s "
                        f"GROUP BY {_ident(dtcol)}) latest ON c.{_ident(idcol)}=latest.latest_id "
                        f"ORDER BY c.{_ident(dtcol)}",
                        (h["household_id"],start,end))
                else:
                    result[key]=_rows(f"SELECT * FROM {_ident(table)} WHERE household_id=%s AND {_ident(dtcol)} >= %s AND {_ident(dtcol)} < %s ORDER BY {_ident(dtcol)}",(h["household_id"],start,end))
            else:
                result[key]=_rows(f"SELECT * FROM {_ident(table)} WHERE household_id=%s AND {_ident(dtcol)} >= %s AND {_ident(dtcol)} < %s ORDER BY {_ident(dtcol)}",(h["household_id"],start,end))
        except Exception:
            # Optional additive tables are absent until their migration is applied.
            if table in {"deviation_events","solar_generation_readings"}: continue
            raise
    return result
