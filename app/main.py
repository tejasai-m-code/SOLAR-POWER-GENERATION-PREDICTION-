from contextlib import asynccontextmanager
from pathlib import Path

import numpy as np
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from xgboost import Booster, DMatrix

ARTIFACT_DIR = Path(__file__).resolve().parents[1] / "phase1_artifacts"
FLOAT32_MAX = 3.4028234663852886e38


class PredictionInput(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", allow_inf_nan=False)

    ALLSKY_SFC_SW_DWN: float = Field(ge=0, le=FLOAT32_MAX, description="Reported solar irradiance")
    T2M: float = Field(ge=-FLOAT32_MAX, le=FLOAT32_MAX, description="Air temperature at 2 m")
    T2MDEW: float = Field(ge=-FLOAT32_MAX, le=FLOAT32_MAX, description="Dew point at 2 m")
    RH2M: float = Field(ge=0, le=100, description="Relative humidity at 2 m (%)")
    WS10M: float = Field(ge=0, le=FLOAT32_MAX, description="Wind speed at 10 m")
    Hour: int = Field(ge=0, le=23)
    Month: int = Field(ge=1, le=12)
    DayOfYear: int = Field(ge=1, le=366)


class PredictionOutput(BaseModel):
    predicted_generation: float = Field(description="Estimated generation in unverified dataset units")


# Rooftop workflow (11 inputs) is deliberately separate from the original Phase-1 /predict contract.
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
    model = Booster(params={"nthread": 1}, model_file=ARTIFACT_DIR / "solar_generation_model.ubj")
    features = model.feature_names
    if not features or len(features) != len(PredictionInput.model_fields) or set(features) != set(PredictionInput.model_fields):
        raise RuntimeError("Saved model feature names must match the API schema.")
    app.state.model = model
    app.state.features = features

    # Load the separate 11-feature rooftop model without changing Phase 1.
    rooftop_path = Path(__file__).resolve().parents[1] / "rooftop_ml" / "rooftop_artifacts" / "rooftop_generation_model.ubj"
    rooftop_model = Booster(params={"nthread": 1}, model_file=rooftop_path)
    rooftop_features = rooftop_model.feature_names
    if rooftop_features and rooftop_features != ROOFTOP_FEATURES:
        raise RuntimeError("Saved rooftop model feature names must match the 11-feature API schema.")
    if rooftop_model.num_features() != len(ROOFTOP_FEATURES):
        raise RuntimeError("Saved rooftop model must contain exactly 11 input features.")
    app.state.rooftop_model = rooftop_model
    yield


app = FastAPI(
    title="SolaRizz API",
    description="Solar Power Generation Prediction and Performance Deviation Analysis",
    lifespan=lifespan,
)

# Permit the separate local static frontend to call FastAPI during development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5500", "http://127.0.0.1:5500"],
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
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


@app.post("/predict", response_model=PredictionOutput)
def predict(payload: PredictionInput, request: Request):
    features = request.app.state.features
    values = payload.model_dump()
    row = np.array([[values[feature] for feature in features]], dtype=np.float32)
    data = DMatrix(row, feature_names=features, nthread=1)
    prediction = request.app.state.model.predict(data)[0]
    return PredictionOutput(predicted_generation=float(prediction))


@app.post("/api/rooftop/predict")
def rooftop_predict(payload: RooftopPredictionInput, request: Request):
    """Return an hourly estimate from same-hour observed weather; not a future forecast."""
    from xgboost import Booster, DMatrix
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


@app.get("/api/weather")
async def get_weather(latitude: float, longitude: float):
    """Fetch current/hourly weather from Open-Meteo; this does not invoke the prediction model."""
    import httpx
    if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
        raise HTTPException(status_code=422, detail="Invalid latitude or longitude.")
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,surface_pressure,visibility,shortwave_radiation",
        "hourly": "shortwave_radiation,temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,surface_pressure,visibility",
        "forecast_days": 3,
        "timezone": "auto",
    }
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.get("https://api.open-meteo.com/v1/forecast", params=params)
            response.raise_for_status()
        return response.json()
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Weather provider unavailable.") from exc
