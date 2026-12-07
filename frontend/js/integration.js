/* SolaRizz dashboard API integration. All displayed measurements come from API records. */
(function () {
  "use strict";
  const API = window.SOLARIZZ_API_BASE || "http://127.0.0.1:8000";
  const $ = (id) => document.getElementById(id);
  const TOKEN_KEY = "solarizz_access_token";

  const auth = {
    setAccessToken(token) {
      if (!token) throw new Error("A non-empty access token is required.");
      sessionStorage.setItem(TOKEN_KEY, token);
    },
    async login(email, password) {
      const response = await fetch(API + "/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || `Login failed (${response.status})`);
      this.setAccessToken(data.access_token);
      return data.user;
    },
    clearAccessToken() { sessionStorage.removeItem(TOKEN_KEY); },
    hasAccessToken() { return Boolean(sessionStorage.getItem(TOKEN_KEY)); }
  };
  window.SolaRizzAuth = auth;

  async function api(path, options) {
    const opts = options || {};
    const headers = new Headers(opts.headers || {});
    const isPublic = path === "/health" || path === "/api/health/database" ||
      path.startsWith("/api/geocode") || path.startsWith("/api/weather") ||
      path.startsWith("/api/rooftop/weather-features") ||
      path.startsWith("/api/auth/");
    const token = !isPublic ? sessionStorage.getItem(TOKEN_KEY) : null;
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(API + path, { ...opts, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = data.detail || data.message || `Request failed (${response.status})`;
      if (response.status === 401 && token) auth.clearAccessToken();
      throw new Error(message);
    }
    return data;
  }
  const json = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const localIso = (date) => {
    const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return d.toISOString().slice(0, 19);
  };
  function say(id, message, error) {
    const node = $(id); if (!node) return;
    node.textContent = message;
    node.classList.toggle("is-error", !!error);
  }
  window.SolaRizzAPI = { request: api, json, baseUrl: API };

  async function checkStatus(path, badgeId, label) {
    const badge = $(badgeId);
    try {
      await api(path);
      if (badge) { badge.textContent = `${label} connected`; badge.classList.remove("neutral"); }
      return true;
    } catch (error) {
      if (badge) { badge.textContent = `${label} unavailable`; badge.classList.add("neutral"); }
      return false;
    }
  }

  async function loadEnergySummary() {
    const out = $("ha-energy-balance");
    try {
      const d = await api("/api/energy/summary");
      const consumptionText = d.user_provided_consumption_kwh == null
        ? "No consumption records"
        : `${Number(d.user_provided_consumption_kwh).toFixed(2)} kWh`;
      const estimateText = d.saved_model_estimates_kwh == null
        ? "No saved estimates"
        : `${Number(d.saved_model_estimates_kwh).toFixed(2)} kWh`;
      const actualText = d.measured_solar_generation_kwh == null
        ? (d.generation_readings_available ? "No measured generation records" : "Not available (generation table/migration missing)")
        : `${Number(d.measured_solar_generation_kwh).toFixed(2)} kWh`;
      const exportText = d.measured_grid_export_kwh == null
        ? "Not available in the supplied schema"
        : `${Number(d.measured_grid_export_kwh).toFixed(2)} kWh`;
      if ($("ha-est-gen-val")) $("ha-est-gen-val").textContent = estimateText;
      if ($("ha-latest-use-val")) $("ha-latest-use-val").textContent = consumptionText;
      if (out) {
        out.textContent =
          `Recorded household consumption: ${consumptionText} (${d.consumption_record_count || 0} record(s)). ` +
          `Saved model estimates: ${estimateText} (${d.prediction_record_count || 0} record(s)). ` +
          `Measured solar generation: ${actualText} (${d.generation_record_count || 0} reading(s)). ` +
          `Grid export: ${exportText}. ${d.note || ""}`;
      }
    } catch (e) {
      if (out) out.textContent = `Energy summary unavailable: ${e.message}`;
      if ($("ha-est-gen-val")) $("ha-est-gen-val").textContent = "Unavailable";
      if ($("ha-latest-use-val")) $("ha-latest-use-val").textContent = "Unavailable";
    }
  }
  async function loadAlerts() {
    const feed = $("ha-alerts-feed");
    try {
      const rows = await api("/api/alerts");
      const text = rows.length ? rows.map(a => `${String(a.severity || "info").toUpperCase()}: ${a.alert_type} — ${a.message}`).join(" · ") : "No saved alerts.";
      if (feed) {
        feed.replaceChildren();
        if (!rows.length) feed.textContent = "No saved alerts.";
        rows.forEach(a => {
          const item = document.createElement("div"); item.className = "ha-alert-item";
          item.textContent = `${String(a.severity || "info").toUpperCase()}: ${a.alert_type} — ${a.message}`;
          feed.appendChild(item);
        });
      }
    } catch (e) { if (feed) feed.textContent = e.message; }
  }
  async function loadBills() {
    const out = $("ha-bill-history"); if (!out) return;
    try {
      const rows = await api("/api/billing");
      out.textContent = rows.length ? rows.map(b => `${b.billing_period_start}: ₹${b.estimated_bill_amount ?? b.estimated_bill_inr} (${b.energy_consumed_kwh} kWh)`).join(" · ") : "No saved bill estimates.";
    } catch (e) { out.textContent = e.message; }
  }
  async function loadDeviations() {
    const out = $("deviation-history"); if (!out) return;
    try {
      const rows = await api("/api/deviations");
      out.textContent = rows.length ? rows.slice(0, 8).map(v => `${String(v.observed_at).slice(0,16)} · residual ${Number(v.residual_kwh).toFixed(2)} kWh (${v.deviation_pct == null ? "n/a" : Number(v.deviation_pct).toFixed(1)+"%"}) · observed deviation, not a fault`).join(" | ") : "No matched actual-versus-predicted events.";
    } catch (e) { out.textContent = e.message; }
  }
  async function loadPredictionHistory() {
    const out = $("prediction-history"); if (!out) return;
    try {
      const rows = await api("/api/rooftop/predictions");
      out.textContent = rows.length ? rows.slice(0, 10).map(p => `${String(p.prediction_start).slice(0,16)} · ${Number(p.predicted_energy_kwh).toFixed(2)} kWh estimate`).join(" | ") : "No saved prediction records.";
    } catch (e) { out.textContent = e.message; }
  }
  async function loadCalendar() {
    const root = document.querySelector("[data-forecast-calendar]");
    if (!root || !root.__pfc) return;
    const monthDate = root.__pfc.getMonth ? root.__pfc.getMonth() : new Date();
    try {
      const d = await api(`/api/calendar?year=${monthDate.getFullYear()}&month=${monthDate.getMonth()+1}`);
      const byDate = new Map();
      (d.predictions || []).forEach(p => {
        const key = String(p.prediction_start).slice(0,10);
        const item = byDate.get(key) || {
          date:key, kwh:0, tier:"normal", weather:"Not recorded",
          tip:"Daily total of saved hourly model estimates; not measured generation.",
          hourly:[]
        };
        const energy = Number(p.predicted_energy_kwh);
        if (Number.isFinite(energy)) {
          item.kwh += energy;
          const hourText = String(p.prediction_start).slice(11,16);
          item.hourly.push({ hour:hourText, kw:energy });
        }
        byDate.set(key,item);
      });
      (d.generation || []).forEach(g => {
        const key=String(g.measured_at).slice(0,10); const item=byDate.get(key)||{date:key,kwh:null,tier:"normal",tip:"Actual generation record; no saved prediction for this date."};
        item.actualKwh=(item.actualKwh||0)+Number(g.actual_energy_kwh); byDate.set(key,item);
      });
      (d.deviations || []).forEach(v => {
        const key=String(v.observed_at).slice(0,10); const item=byDate.get(key)||{date:key,kwh:null,tier:"normal"};
        item.deviationPct=v.deviation_pct; item.tip="Observed deviation only. It does not establish an equipment fault."; byDate.set(key,item);
      });
      root.__pfc.setForecasts(Array.from(byDate.values()));
      say("calendar-feedback", "");
    } catch (e) {
      root.__pfc.setForecasts([]);
      say("calendar-feedback", "Calendar records unavailable: " + e.message, true);
    }
  }

  const predictionForm = $("rooftop-prediction-form");
  if (predictionForm) predictionForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = $("btn-calculate-prediction") || predictionForm.querySelector('[type="submit"]');
    const rooftop = window.SolaRizzRooftop;
    const weather = rooftop?.getWeather();
    const feedback = $("dashboard-form-feedback");
    const keys = ["Irradiance_W_m2","Temperature_C","Relative_Humidity_pct","Wind_Speed_m_s","Sea_Level_Pressure_hPa","Visibility_km","Rainfall_mm","Hour","Month","DayOfYear","Rated_Capacity_kW"];
    const payload = {};
    for (const key of keys) {
      const field = predictionForm.elements.namedItem(key);
      if (!field || field.value.trim() === "" || !Number.isFinite(Number(field.value))) {
        say("dashboard-form-feedback", `Enter a valid ${key} value.`, true); field?.focus(); return;
      }
      payload[key] = Number(field.value);
    }
    if (!(payload.Rated_Capacity_kW > 0)) { say("dashboard-form-feedback","Rated capacity must be greater than zero.",true); return; }
    if (!weather) { say("dashboard-form-feedback","Choose a location and fetch live weather before estimating.",true); return; }

    const dateValue = $("prediction-date")?.value || weather.meta.local_time.slice(0,10);
    const dateParts = dateValue.split("-").map(Number);
    const selectedDate = new Date(dateParts[0], dateParts[1]-1, dateParts[2], payload.Hour, 0, 0);
    const selectedDayOfYear = Math.floor((new Date(dateParts[0], dateParts[1]-1, dateParts[2]) - new Date(dateParts[0],0,0))/86400000);
    if (dateParts.length !== 3 || selectedDate.getFullYear() !== dateParts[0] ||
        selectedDate.getMonth()+1 !== payload.Month || selectedDayOfYear !== payload.DayOfYear) {
      say("dashboard-form-feedback","Prediction date must match the Month and DayOfYear model inputs. Update the date or advanced values.",true); return;
    }
    button.disabled = true; button.textContent = "Estimating…";
    say("dashboard-form-feedback","Estimating output…");
    try {
      const result = await api("/api/rooftop/predict", json("POST", payload));
      const value = document.querySelector(".dashboard-result-value");
      if (value) value.innerHTML = `${Number(result.predicted_energy_kwh).toFixed(2)} <span>kWh</span>`;
      say("result-status-message","Current-hour estimate from the Tuned XGBoost model using same-hour observed weather. This is not measured generation.");
      const timestamp = localIso(selectedDate);
      try {
        await api("/api/rooftop/predictions", json("POST", {
          timestamp, predicted_energy_kwh: Number(result.predicted_energy_kwh), model_name: result.model
        }));
        say("dashboard-form-feedback","Estimate generated and saved to your household history.");
        await loadCalendar();
      } catch (saveError) {
        say("dashboard-form-feedback","Estimate generated, but could not be saved: " + saveError.message,true);
      }
      await Promise.all([loadEnergySummary(),loadPredictionHistory()]);
    } catch (e) {
      say("dashboard-form-feedback",e.message,true); say("result-status-message",e.message,true);
    } finally { button.disabled=false; button.textContent="Calculate prediction ↗"; }
  });

  const generationForm = $("generation-form");
  if (generationForm) generationForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const f = new FormData(generationForm);
    try {
      const timestamp = localIso(new Date(f.get("timestamp")));
      const result = await api("/api/generation/readings", json("POST", {
        timestamp, actual_energy_kwh: Number(f.get("actual_energy_kwh")), source: "user_entered"
      }));
      const count = result.reconciliation ? result.reconciliation.new_events.length : 0;
      say("generation-feedback", `User-entered actual generation saved. ${count} new exact-timestamp deviation event(s) created.`);
      generationForm.reset();
      await Promise.all([loadDeviations(),loadCalendar(),loadAlerts(),loadEnergySummary()]);
    } catch (e) { say("generation-feedback",e.message,true); }
  });

  async function init() {
    await Promise.all([
      checkStatus("/health","api-status-badge","API"),
      checkStatus("/api/health/database","db-status-badge","Database")
    ]);
    const apiOk = $("api-status-badge") && !$("api-status-badge").classList.contains("neutral");
    const dbOk = $("db-status-badge") && !$("db-status-badge").classList.contains("neutral");
    if ($("rpf-live-state")) $("rpf-live-state").textContent = `API ${apiOk?"online":"offline"} · DB ${dbOk?"online":"offline"}`;
    await Promise.all([loadEnergySummary(),loadAlerts(),loadBills(),loadDeviations(),loadPredictionHistory()]);
    await loadCalendar();
    const calendar = document.querySelector("[data-forecast-calendar]");
    if (calendar) calendar.addEventListener("pfc:select", loadCalendar);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",init);
  else init();
})();
