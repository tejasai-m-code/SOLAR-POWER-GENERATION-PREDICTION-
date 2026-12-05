# SolaRizz Rooftop ML

Separate rooftop-stakeholder regression workflow. It does not replace the original eight-feature NASA POWER model or its FastAPI input contract.

## Model contract
- Algorithm: Tuned XGBoost regression.
- Inputs: 11 weather, calendar, and rooftop-capacity values. Exact order is in `rooftop_artifacts/rooftop_feature_names.json`.
- Output: `Energy_kWh`, hourly energy in kWh (kWh per hour).
- Features use same-hour observed weather, not future weather forecasts.

## Dataset and preparation
- Source: HKUST rooftop PV and weather data, Hong Kong, 2021â€“2023.
- 27 site-level PV files were selected using matching metadata orientation (azimuth 0Â°, tilt 0Â°).
- Selected PV files contain 15-minute interval-energy readings; four complete intervals are summed to calculate hourly kWh.
- Weather measurements are aggregated hourly. Rainfall is summed and other measurements are averaged.
- Raw source archive (~296 MB) is not committed. Obtain `doi_10_5061_dryad_m37pvmd99__v20240908.zip` separately before rerunning the original notebook.

## Python
Use Python 3.12; the repository root includes `.python-version`.
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r rooftop_ml/requirements.txt
```

## Evaluation snapshot
XGBoost was selected by lowest validation MAE. Validation: MAE 2.8136 kWh, RMSE 7.1400 kWh, RÂ² 0.6721. Existing chronological holdout: MAE 1.5529 kWh, RMSE 4.3076 kWh, RÂ² 0.8795. This is the notebook's existing holdout, not a new independent deployment test.

## Limitations
This is Hong Kong demonstration data, not a locally validated Hyderabad model. Deviations are investigation signals, not proof of equipment faults. Keep the 11-feature rooftop schema separate from the original eight-feature model.

## Artifact status

The rooftop ML notebook and fitted model artifacts are included in this repository.

- `rooftop_ml.ipynb` contains the research and training workflow.
- `rooftop_artifacts/rooftop_generation_model.ubj` is the native XGBoost model intended for FastAPI inference.
- `rooftop_artifacts/rooftop_generation_model.pkl` is retained as the original research export.
- The feature schema, metadata and validation-comparison CSV are also included.

The original source dataset and large test-prediction CSV are intentionally not committed.
