from fastapi.testclient import TestClient
from app.main import app


def test_geocode_rejects_short_query():
    with TestClient(app) as client:
        response = client.get("/api/geocode", params={"query": " "})
        assert response.status_code == 422


def test_weather_features_rejects_invalid_coordinates():
    with TestClient(app) as client:
        response = client.get("/api/rooftop/weather-features", params={"latitude": 91, "longitude": 0})
        assert response.status_code == 422


def test_legacy_weather_rejects_invalid_coordinates():
    with TestClient(app) as client:
        response = client.get("/api/weather", params={"latitude": 0, "longitude": 181})
        assert response.status_code == 422
