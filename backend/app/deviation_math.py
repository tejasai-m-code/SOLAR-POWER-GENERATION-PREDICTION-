"""Pure deviation calculations. No database or equipment diagnosis is performed."""
def calculate_deviation(actual_energy_kwh: float, expected_energy_kwh: float, threshold_pct: float = 20.0) -> dict:
    actual=float(actual_energy_kwh); expected=float(expected_energy_kwh); threshold=float(threshold_pct)
    if actual < 0 or expected < 0 or threshold < 0:
        raise ValueError("Energy values and threshold must be non-negative.")
    residual=actual-expected
    pct=(residual/expected*100.0) if expected>0 else None
    significant=abs(pct)>=threshold if pct is not None else actual>0
    return {"residual_kwh":residual,"deviation_pct":pct,"is_significant":significant,"threshold_pct":threshold,
            "interpretation":"above estimate" if residual>0 else "below estimate" if residual<0 else "matches estimate",
            "diagnosis":"No equipment fault is inferred."}
