-- SolaRizz additive migration 001: rooftop owner settings, generation readings and deviations.
-- Safe to apply to the existing seven-table schema; does not drop or rewrite existing data.
USE solarizz_db;

CREATE TABLE IF NOT EXISTS household_settings (
  household_id BIGINT NOT NULL,
  tariff_inr_kwh DECIMAL(12,4) NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (household_id),
  CONSTRAINT fk_household_settings_household
    FOREIGN KEY (household_id) REFERENCES households(household_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS solar_generation_readings (
  reading_id BIGINT NOT NULL AUTO_INCREMENT,
  household_id BIGINT NOT NULL,
  measured_at DATETIME NOT NULL,
  actual_energy_kwh DECIMAL(14,4) NOT NULL,
  source VARCHAR(30) NOT NULL DEFAULT 'user_entered',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (reading_id),
  KEY idx_generation_household_time (household_id, measured_at),
  CONSTRAINT fk_generation_household
    FOREIGN KEY (household_id) REFERENCES households(household_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS deviation_events (
  event_id BIGINT NOT NULL AUTO_INCREMENT,
  household_id BIGINT NOT NULL,
  observed_at DATETIME NOT NULL,
  expected_energy_kwh DECIMAL(14,4) NOT NULL,
  actual_energy_kwh DECIMAL(14,4) NOT NULL,
  residual_kwh DECIMAL(14,4) NOT NULL,
  deviation_pct DECIMAL(10,4) NULL,
  is_significant TINYINT(1) NOT NULL DEFAULT 0,
  threshold_pct DECIMAL(8,4) NOT NULL,
  investigation_notes TEXT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'observed',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (event_id),
  KEY idx_deviation_household_time (household_id, observed_at),
  CONSTRAINT fk_deviation_household
    FOREIGN KEY (household_id) REFERENCES households(household_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
