from datetime import datetime
from app import dashboard_api as api


class FakeCursor:
    def __init__(self):
        self.statements = []
    def execute(self, sql, params=()):
        self.statements.append((sql, params))
    def close(self):
        pass


class FakeConnection:
    def __init__(self):
        self.cur = FakeCursor()
        self.committed = False
    def cursor(self, *args, **kwargs):
        return self.cur
    def commit(self):
        self.committed = True
    def rollback(self):
        pass
    def close(self):
        pass


def test_daily_consumption_updates_existing_date_instead_of_adding_duplicate(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(api, "_household", lambda _user: {"household_id": 12})
    monkeypatch.setattr(api, "_cols", lambda _table: {
        "household_id", "consumption_id", "consumption_date",
        "energy_consumed_kwh", "entry_method"
    })
    monkeypatch.setattr(api, "_rows", lambda *_args, **_kwargs: [{"row_id": 77}])
    monkeypatch.setattr(api, "get_connection", lambda: connection)

    result = api.add_consumption(
        api.ConsumptionInput(timestamp=datetime(2026, 12, 7, 20, 0), energy_kwh=18.5),
        {"user_id": 12},
    )

    assert result["status"] == "updated"
    assert result["consumption_id"] == 77
    assert result["storage_granularity"] == "date"
    assert connection.committed
    assert len(connection.cur.statements) == 1
    sql, params = connection.cur.statements[0]
    assert sql.startswith("UPDATE household_consumption SET")
    assert params[0] == 18.5
