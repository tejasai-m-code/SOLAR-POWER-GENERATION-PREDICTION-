from app.deviation_math import calculate_deviation
import pytest

def test_exact_match_has_zero_residual():
    result=calculate_deviation(12,12,20)
    assert result["residual_kwh"] == 0
    assert result["deviation_pct"] == 0
    assert result["is_significant"] is False

def test_shortfall_uses_actual_minus_expected():
    result=calculate_deviation(8,10,20)
    assert result["residual_kwh"] == -2
    assert result["deviation_pct"] == -20
    assert result["is_significant"] is True
    assert "fault" in result["diagnosis"]

def test_surplus_is_positive():
    result=calculate_deviation(12,10,20)
    assert result["residual_kwh"] == 2
    assert result["deviation_pct"] == 20
    assert result["is_significant"] is True

def test_zero_expected_has_no_relative_percentage():
    result=calculate_deviation(0,0,20)
    assert result["deviation_pct"] is None
    assert result["is_significant"] is False

def test_missing_or_invalid_values_rejected():
    with pytest.raises(ValueError):
        calculate_deviation(1,-1)
