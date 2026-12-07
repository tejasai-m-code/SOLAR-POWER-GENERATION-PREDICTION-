-- Run in the TiDB SQL Editor after applying 001_rooftop_owner_analytics.sql.
USE solarizz_db;

SHOW TABLES;

-- Confirm the original seven tables remain present.
SHOW CREATE TABLE users;
SHOW CREATE TABLE households;
SHOW CREATE TABLE solar_systems;
SHOW CREATE TABLE household_consumption;
SHOW CREATE TABLE rooftop_predictions;
SHOW CREATE TABLE bill_estimates;
SHOW CREATE TABLE alerts;

-- Confirm all three additive analytics tables and their exact definitions.
SHOW CREATE TABLE household_settings;
SHOW CREATE TABLE solar_generation_readings;
SHOW CREATE TABLE deviation_events;

-- Compact table-presence check (each expected table should appear once).
SELECT TABLE_NAME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'users', 'households', 'solar_systems', 'household_consumption',
    'rooftop_predictions', 'bill_estimates', 'alerts',
    'household_settings', 'solar_generation_readings', 'deviation_events'
  )
ORDER BY TABLE_NAME;

-- Confirm columns, nullability, defaults, primary/secondary indexes.
SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_KEY, COLUMN_DEFAULT, EXTRA
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('household_settings', 'solar_generation_readings', 'deviation_events')
ORDER BY TABLE_NAME, ORDINAL_POSITION;

SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, COLUMN_NAME, SEQ_IN_INDEX
FROM INFORMATION_SCHEMA.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('household_settings', 'solar_generation_readings', 'deviation_events')
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;
