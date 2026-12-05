# Rooftop dataset notes

- Source: HKUST, Sai Kung District, Hong Kong, 2021–2023.
- Selected 27 site-level PV CSVs with metadata azimuth 0° and tilt 0°. The metadata defines true south as azimuth 0°.
- The selected site files contain 15-minute `generation(kWh)` interval-energy records. Four complete records are summed into hourly `Energy_kWh`; incomplete hours are excluded.
- `power(W)` is instantaneous power and is not the prediction target.
- Weather comes from one shared campus station. Hourly rainfall is summed; other weather features are averaged.
- The source data is not local Hyderabad data and the timestamps' timezone convention should be confirmed before transfer to another site.
- Raw archive (~296 MB) is not committed and must be obtained separately to rerun data preparation.
