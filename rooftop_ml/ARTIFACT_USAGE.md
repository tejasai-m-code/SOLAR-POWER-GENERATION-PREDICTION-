# Rooftop ML artifact usage

- `rooftop_generation_model.ubj`: native XGBoost model file intended for FastAPI inference.
- `rooftop_generation_model.pkl`: original notebook export retained for research reproducibility only; do not use pickle loading for the deployed API.
- `rooftop_ml.ipynb`: 59-cell research and training notebook.

The feature-name JSON, model-metadata JSON and validation comparison CSV already exist in the repository. The raw source dataset and large test-prediction CSV are intentionally not included.
