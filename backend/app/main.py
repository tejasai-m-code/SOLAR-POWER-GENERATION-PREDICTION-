from contextlib import asynccontextmanager
from pathlib import Path
import asyncio
from datetime import date, datetime, timedelta

import os
import numpy as np
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from xgboost import Booster, DMatrix

try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
except ImportError:
    pass

from .auth import router as auth_router
from .database import check_database, DatabaseConfigurationError
from .dashboard_api import router as dashboard_router

FLOAT32_MAX = 3.4028234663852886e38


# Active residential rooftop-owner workflow: the retained 11-feature XGBoost model.
ROOFTOP_FEATURES = [
    "Irradiance_W_m2", "Temperature_C", "Relative_Humidity_pct",
    "Wind_Speed_m_s", "Sea_Level_Pressure_hPa", "Visibility_km",
    "Rainfall_mm", "Hour", "Month", "DayOfYear", "Rated_Capacity_kW",
]


class RooftopPredictionInput(BaseModel):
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


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Missing model binaries must not prevent account/database functionality from starting.
    app.state.model = None
    app.state.features = None
    app.state.rooftop_model = None

    rooftop_path = Path(__file__).resolve().parents[1] / "rooftop_ml" / "rooftop_artifacts" / "rooftop_generation_model.ubj"
    if rooftop_path.is_file():
        try:
            rooftop_model = Booster(params={"nthread": 1}, model_file=rooftop_path)
            rooftop_features = rooftop_model.feature_names
            if rooftop_features and rooftop_features != ROOFTOP_FEATURES:
                raise RuntimeError("Saved rooftop model feature names must match the 11-feature API schema.")
            if rooftop_model.num_features() != len(ROOFTOP_FEATURES):
                raise RuntimeError("Saved rooftop model must contain exactly 11 input features.")
            app.state.rooftop_model = rooftop_model
        except Exception as exc:
            app.state.rooftop_model_error = str(exc)
    else:
        app.state.rooftop_model_error = "Rooftop model binary is not included in this project ZIP."
    yield


app = FastAPI(
    title="SolaRizz API",
    description="Residential rooftop solar generation prediction, energy analysis and performance deviation investigation.",
    lifespan=lifespan,
)

app.include_router(auth_router)
app.include_router(dashboard_router)

# Permit the separate local static frontend to call FastAPI during development.
_default_origins = ["http://localhost:5500", "http://127.0.0.1:5500"]
_configured_origins = os.getenv("SOLARIZZ_CORS_ORIGINS", "").strip()
_allowed_origins = (
    [origin.strip() for origin in _configured_origins.split(",") if origin.strip()]
    if _configured_origins else _default_origins
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_methods=["GET", "POST", "PUT", "PATCH", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.exception_handler(RequestValidationError)
async def invalid_request(_request: Request, exc: RequestValidationError):
    # Invalid input can include non-finite numbers that cannot be echoed in JSON.
    details = [
        {"loc": error["loc"], "msg": error["msg"], "type": error["type"]}
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": details})


@app.get("/")
def root():
    return {"name": app.title, "docs": "/docs"}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/health/database")
def database_health():
    """Perform a real TLS-verified TiDB query; never return connection credentials."""
    try:
        info = check_database()
        return {"status": "connected", **info}
    except DatabaseConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception:
        # Do not return raw driver exceptions, which may contain infrastructure details.
        raise HTTPException(status_code=503, detail="TiDB connection failed. Check local configuration, network allowlist and TLS certificate.")


@app.post("/api/rooftop/predict")
def rooftop_predict(payload: RooftopPredictionInput, request: Request):
    """Return an hourly estimate from same-hour observed weather; not a future forecast."""
    model = getattr(request.app.state, "rooftop_model", None)
    if model is None:
        raise HTTPException(status_code=503, detail="Rooftop model is not loaded.")
    values = payload.model_dump()
    row = np.array([[values[name] for name in ROOFTOP_FEATURES]], dtype=np.float32)
    if model.feature_names:
        data = DMatrix(row, feature_names=ROOFTOP_FEATURES, nthread=1)
    else:
        data = DMatrix(row, nthread=1)
    prediction = max(0.0, float(model.predict(data)[0]))
    return {
        "predicted_energy_kwh": prediction,
        "unit": "kWh per hour",
        "model": "Tuned XGBoost",
        "is_estimate": True,
        "uses_same_hour_observed_weather": True,
    }



@app.get("/api/geocode")
async def geocode(query: str | None = None, q: str | None = None):
    """Search Open-Meteo locations for the rooftop owner's location picker."""
    import httpx
    cleaned = (query if query is not None else q or "").strip()
    if len(cleaned) < 2:
        raise HTTPException(status_code=422, detail="Enter at least two characters to search for a location.")
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.get(
                "https://geocoding-api.open-meteo.com/v1/search",
                params={"name": cleaned, "count": 5, "language": "en", "format": "json"},
            )
            response.raise_for_status()
        payload = response.json()
        results = []
        for item in payload.get("results") or []:
            results.append({
                "name": item.get("name"),
                "admin1": item.get("admin1"),
                "country": item.get("country"),
                "latitude": item.get("latitude"),
                "longitude": item.get("longitude"),
                "timezone": item.get("timezone"),
            })
        return {"results": results}
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Location search provider unavailable.") from exc


@app.get("/api/weather")
async def get_weather(latitude: float, longitude: float):
    """Backwards-compatible Open-Meteo weather response; wind is explicitly m/s."""
    import httpx
    if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
        raise HTTPException(status_code=422, detail="Invalid latitude or longitude.")
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,surface_pressure,pressure_msl,visibility,shortwave_radiation,weather_code",
        "hourly": "shortwave_radiation,temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,surface_pressure,pressure_msl,visibility,weather_code",
        "wind_speed_unit": "ms",
        "forecast_days": 3,
        "timezone": "auto",
    }
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.get("https://api.open-meteo.com/v1/forecast", params=params)
            response.raise_for_status()
        data = response.json()
        data["wind_speed_unit"] = "ms"
        return data
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Weather provider unavailable.") from exc


@app.get("/api/rooftop/weather-features")
async def rooftop_weather_features(latitude: float, longitude: float):
    """Fetch current weather inputs and classify broad location insolation potential."""
    import httpx
    if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
        raise HTTPException(status_code=422, detail="Invalid latitude or longitude.")

    forecast_params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "shortwave_radiation,temperature_2m,relative_humidity_2m,wind_speed_10m,pressure_msl,visibility,precipitation,weather_code",
        "hourly": "shortwave_radiation,temperature_2m,relative_humidity_2m,wind_speed_10m,pressure_msl,visibility,precipitation,weather_code",
        "daily": "shortwave_radiation_sum",
        "wind_speed_unit": "ms",
        "forecast_days": 3,
        "timezone": "auto",
    }
    end_dt = date.today() - timedelta(days=5)
    start_dt = end_dt - timedelta(days=365)
    archive_params = {
        "latitude": latitude,
        "longitude": longitude,
        "start_date": start_dt.isoformat(),
        "end_date": end_dt.isoformat(),
        "daily": "shortwave_radiation_sum",
        "timezone": "auto",
    }

    async with httpx.AsyncClient(timeout=15) as client:
        forecast_task = client.get("https://api.open-meteo.com/v1/forecast", params=forecast_params)
        archive_task = client.get("https://archive-api.open-meteo.com/v1/archive", params=archive_params)
        forecast_result, archive_result = await asyncio.gather(
            forecast_task, archive_task, return_exceptions=True
        )

    if isinstance(forecast_result, Exception):
        raise HTTPException(status_code=502, detail="Weather provider unavailable.")
    try:
        forecast_result.raise_for_status()
        forecast = forecast_result.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(status_code=502, detail="Weather provider unavailable.") from exc

    current = forecast.get("current") or {}
    hourly = forecast.get("hourly") or {}
    if not current.get("time"):
        raise HTTPException(status_code=502, detail="Weather provider returned no current timestamp.")
    try:
        dt = datetime.fromisoformat(current["time"])
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=502, detail="Weather provider returned an invalid current timestamp.") from exc
    hour_key = dt.strftime("%Y-%m-%dT%H:00")
    hourly_times = hourly.get("time") or []
    hour_idx = hourly_times.index(hour_key) if hour_key in hourly_times else 0

    fallbacks_used = []
    def weather_value(provider_field, feature_name, default):
        value = current.get(provider_field)
        if value is None:
            values = hourly.get(provider_field) or []
            if hour_idx < len(values):
                value = values[hour_idx]
        if value is None:
            fallbacks_used.append(feature_name)
            return default
        return value

    irradiance = weather_value("shortwave_radiation", "Irradiance_W_m2", 0.0)
    temperature = weather_value("temperature_2m", "Temperature_C", 25.0)
    humidity = weather_value("relative_humidity_2m", "Relative_Humidity_pct", 50.0)
    wind = weather_value("wind_speed_10m", "Wind_Speed_m_s", 0.0)
    pressure = weather_value("pressure_msl", "Sea_Level_Pressure_hPa", 1013.25)
    visibility_raw = weather_value("visibility", "Visibility_km", None)
    if visibility_raw is None:
        visibility = 10.0
    else:
        visibility = float(visibility_raw) / 1000.0
    rainfall = weather_value("precipitation", "Rainfall_mm", 0.0)

    features = {
        "Irradiance_W_m2": float(irradiance),
        "Temperature_C": float(temperature),
        "Relative_Humidity_pct": float(humidity),
        "Wind_Speed_m_s": float(wind),
        "Sea_Level_Pressure_hPa": float(pressure),
        "Visibility_km": float(visibility),
        "Rainfall_mm": float(rainfall),
        "Hour": int(dt.hour),
        "Month": int(dt.month),
        "DayOfYear": int(dt.timetuple().tm_yday),
    }

    code = current.get("weather_code")
    if code is None:
        values = hourly.get("weather_code") or []
        code = values[hour_idx] if hour_idx < len(values) else None
    try:
        code = int(code) if code is not None else -1
    except (TypeError, ValueError):
        code = -1
    if code == 0:
        icon, condition = "sun", "Clear Sky"
    elif code == 1:
        icon, condition = "sun", "Mainly Clear"
    elif code == 2:
        icon, condition = "partly", "Partly Cloudy"
    elif code == 3:
        icon, condition = "cloud", "Overcast"
    elif code in (45, 48):
        icon, condition = "cloud", "Foggy"
    elif 51 <= code <= 67 or 80 <= code <= 82:
        icon, condition = "cloud", "Rain"
    elif 95 <= code <= 99:
        icon, condition = "cloud", "Thunderstorm"
    else:
        icon, condition = "partly", "Mixed Sky"

    basis = "1-year historical avg"
    solar_values = []
    if not isinstance(archive_result, Exception):
        try:
            archive_result.raise_for_status()
            archive = archive_result.json()
            solar_values = [
                float(v) for v in (archive.get("daily") or {}).get("shortwave_radiation_sum", [])
                if v is not None
            ]
        except (httpx.HTTPError, ValueError, TypeError):
            solar_values = []
    if not solar_values:
        basis = "3-day forecast"
        solar_values = [
            float(v) for v in (forecast.get("daily") or {}).get("shortwave_radiation_sum", [])
            if v is not None
        ]
    if not solar_values:
        raise HTTPException(status_code=502, detail="Solar insolation data is unavailable from the weather provider.")

    avg_kwh_m2_day = round((sum(solar_values) / len(solar_values)) / 3.6, 2)
    if avg_kwh_m2_day >= 4.5:
        tier, label = "high", "Profitable / Efficient"
        summary = f"High solar potential (~{avg_kwh_m2_day:.1f} kWh/m²/day avg) — strong power output for rooftop panels."
    elif avg_kwh_m2_day >= 3.0:
        tier, label = "normal", "Compatible"
        summary = f"Moderate solar potential (~{avg_kwh_m2_day:.1f} kWh/m²/day avg) — viable for rooftop solar panels."
    else:
        tier, label = "low", "Incompatible"
        summary = f"Low solar potential (~{avg_kwh_m2_day:.1f} kWh/m²/day avg) — limited sunlight for efficient rooftop generation."

    return {
        "features": features,
        "meta": {
            "local_time": current["time"],
            "timezone": forecast.get("timezone"),
            "weather_icon": icon,
            "condition_label": condition,
            "fallbacks_used": fallbacks_used,
        },
        "compatibility": {
            "tier": tier,
            "label": label,
            "avg_daily_insolation_kwh_m2": avg_kwh_m2_day,
            "basis": basis,
            "summary": summary,
        },
    }
