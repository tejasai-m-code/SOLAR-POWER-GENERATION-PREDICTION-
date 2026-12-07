"""Unit tests for evidence-based generation deviation alerts."""
from app import dashboard_api as api


def test_significant_deviation_creates_persisted_alert(monkeypatch):
    inserted = {}
    monkeypatch.setattr(api, "_cols", lambda _table: {
        "household_id", "alert_type", "severity", "message", "is_read", "prediction_id"
    })
    monkeypatch.setattr(api, "_rows", lambda *_args, **_kwargs: [])
    def fake_insert(table, values):
        inserted.update({"table": table, "values": values})
        return 42
    monkeypatch.setattr(api, "_insert", fake_insert)

    result = api._create_deviation_alert_if_needed(
        7, 10.0, 7.0,
        {"is_significant": True, "deviation_pct": -30.0},
        __import__("datetime").datetime(2026, 12, 7, 10, 0),
        99,
    )

    assert result == 42
    assert inserted["table"] == "alerts"
    assert inserted["values"]["household_id"] == 7
    assert inserted["values"]["prediction_id"] == 99
    assert inserted["values"]["severity"] == "medium"
    assert "not proof of equipment fault" in inserted["values"]["message"]


def test_non_significant_deviation_does_not_create_alert(monkeypatch):
    def unexpected(*_args, **_kwargs):
        raise AssertionError("No alert persistence should be attempted")
    monkeypatch.setattr(api, "_cols", unexpected)
    assert api._create_deviation_alert_if_needed(
        7, 10.0, 9.5,
        {"is_significant": False, "deviation_pct": -5.0},
        __import__("datetime").datetime(2026, 12, 7, 10, 0),
    ) is None
