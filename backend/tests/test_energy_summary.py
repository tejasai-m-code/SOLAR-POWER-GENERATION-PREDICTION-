"""Energy summary must keep consumption, estimates and measured generation distinct."""
from app import dashboard_api as api


def test_energy_summary_reports_separate_streams(monkeypatch):
    monkeypatch.setattr(api, "_household", lambda _user: {"household_id": 17})
    monkeypatch.setattr(api, "_cols", lambda table: {
        "household_consumption": {"household_id", "energy_consumed_kwh"},
        "rooftop_predictions": {"household_id", "predicted_energy_kwh"},
        "solar_generation_readings": {"household_id", "actual_energy_kwh"},
    }[table])
    def rows(sql, params=()):
        if "household_consumption" in sql:
            return [{"total": 12.4, "record_count": 2}]
        if "rooftop_predictions" in sql:
            return [{"total": 18.6, "record_count": 3}]
        if "solar_generation_readings" in sql:
            return [{"total": 14.2, "record_count": 2}]
        raise AssertionError(sql)
    monkeypatch.setattr(api, "_rows", rows)

    result = api.energy_summary({"user_id": 4})

    assert result["user_provided_consumption_kwh"] == 12.4
    assert result["saved_model_estimates_kwh"] == 18.6
    assert result["measured_solar_generation_kwh"] == 14.2
    assert result["consumption_record_count"] == 2
    assert result["prediction_record_count"] == 3
    assert result["generation_record_count"] == 2
    assert result["measured_grid_export_kwh"] is None


def test_energy_summary_keeps_empty_streams_null(monkeypatch):
    monkeypatch.setattr(api, "_household", lambda _user: {"household_id": 17})
    monkeypatch.setattr(api, "_cols", lambda table: {
        "household_consumption": {"household_id", "energy_consumed_kwh"},
        "rooftop_predictions": {"household_id", "predicted_energy_kwh"},
        "solar_generation_readings": {"household_id", "actual_energy_kwh"},
    }[table])
    monkeypatch.setattr(api, "_rows", lambda *_args, **_kwargs: [{"total": None, "record_count": 0}])
    result = api.energy_summary({"user_id": 4})
    assert result["user_provided_consumption_kwh"] is None
    assert result["saved_model_estimates_kwh"] is None
    assert result["measured_solar_generation_kwh"] is None
