# TiDB schema and migration notes

The source project uses these existing tables:
`users`, `households`, `solar_systems`, `household_consumption`, `rooftop_predictions`, `bill_estimates`, `alerts`.

The uploaded TiDB screenshots showed these important fields:
- `users`: `user_id`, `name`, `email`, `password_hash`, `created_at`.
- `households`: `household_id`, `user_id`, `house_name`, `city`, `state`, `electricity_provider`, `latitude`, `longitude`, `timezone`, `created_at`.
- `solar_systems`: `solar_system_id`, `household_id`, `rated_capacity_kw`, `panel_tilt`, `panel_azimuth`, `installation_date`, `created_at`.
- `household_consumption`: `consumption_id`, `household_id`, `consumption_date` (DATE), `energy_consumed_kwh`, `entry_method`, `created_at`.
- `rooftop_predictions`: `prediction_id`, `household_id`, `solar_system_id`, `prediction_start`, `prediction_end`, `predicted_energy_kwh`, `prediction_type`, `model_name`, `created_at`.
- `bill_estimates`: `bill_id`, `household_id`, `billing_period_start`, `billing_period_end`, `energy_consumed_kwh`, `solar_generated_kwh`, `estimated_bill_amount`, `currency`, `created_at`.
- `alerts`: `alert_id`, `household_id`, `prediction_id`, `alert_type`, `severity`, `message`, `is_read`, `created_at`.

The screenshots did not expose every column, index or constraint in full. The application inspects INFORMATION_SCHEMA for supported optional columns. Apply the additive migration at `backend/migrations/001_rooftop_owner_analytics.sql` to create:
- `household_settings`
- `solar_generation_readings`
- `deviation_events`

No original table is dropped or recreated. Back up the database and review the migration before applying. Live CRUD compatibility still requires running the API against the actual TiDB cluster.
