"""Fast local smoke tests that do not require TiDB credentials."""
from fastapi.testclient import TestClient
from app.main import app


def test_health_and_rooftop_model():
    payload = {
        "Irradiance_W_m2": 420.0,
        "Temperature_C": 27.0,
        "Relative_Humidity_pct": 58.0,
        "Wind_Speed_m_s": 2.1,
        "Sea_Level_Pressure_hPa": 1012.0,
        "Visibility_km": 10.0,
        "Rainfall_mm": 0.0,
        "Hour": 12,
        "Month": 5,
        "DayOfYear": 120,
        "Rated_Capacity_kW": 5.0,
    }
    with TestClient(app) as client:
        assert client.get("/health").status_code == 200
        response = client.post("/api/rooftop/predict", json=payload)
        assert response.status_code == 200
        result = response.json()
        assert result["predicted_energy_kwh"] >= 0
        assert result["unit"] == "kWh per hour"
        assert result["uses_same_hour_observed_weather"] is True


def test_rooftop_schema_rejects_missing_feature():
    payload = {
        "Irradiance_W_m2": 420.0,
        "Temperature_C": 27.0,
        "Relative_Humidity_pct": 58.0,
        "Wind_Speed_m_s": 2.1,
        "Sea_Level_Pressure_hPa": 1012.0,
        "Visibility_km": 10.0,
        "Hour": 12,
        "Month": 5,
        "DayOfYear": 120,
        "Rated_Capacity_kW": 5.0,
    }
    with TestClient(app) as client:
        assert client.post("/api/rooftop/predict", json=payload).status_code == 422


