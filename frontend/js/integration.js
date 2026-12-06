/* Rooftop prediction is API-backed. Household record persistence is intentionally pending the SQL adapter. */
(function () {
  const API = window.SOLARIZZ_API_BASE || "http://127.0.0.1:8000";

  async function postJson(path, body) {
    const response = await fetch(API + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const data = await response.json().catch(function () { return {}; });
    if (!response.ok) {
      const detail = Array.isArray(data.detail)
        ? data.detail.map(function (item) { return item.msg; }).join("; ")
        : data.detail || data.message;
      throw new Error(detail || "Request failed (" + response.status + ")");
    }
    return data;
  }

  const predictionForm = document.getElementById("rooftop-prediction-form");
  if (predictionForm) {
    predictionForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const feedback = document.getElementById("dashboard-form-feedback");
      const button = predictionForm.querySelector('[type="submit"]');
      const badge = document.getElementById("api-status-badge");
      const message = document.getElementById("result-status-message");
      const value = document.querySelector(".dashboard-result-value");

      if (!predictionForm.reportValidity()) return;

      const payload = {};
      new FormData(predictionForm).forEach(function (fieldValue, key) {
        payload[key] = Number(fieldValue);
      });

      button.disabled = true;
      button.textContent = "Generating…";
      feedback.textContent = "Sending the 11 rooftop features to FastAPI…";

      try {
        const result = await postJson("/api/rooftop/predict", payload);
        value.innerHTML = Number(result.predicted_energy_kwh).toFixed(2) + " <span>kWh</span>";
        message.textContent = "Hourly model estimate using same-hour observed weather. This is not measured generation or a future forecast.";
        badge.textContent = "API connected";
        badge.classList.remove("neutral");
        feedback.textContent = "Prediction received successfully.";
      } catch (error) {
        message.textContent = error.message;
        feedback.textContent = error.message;
        badge.textContent = "API / model unavailable";
        badge.classList.add("neutral");
      } finally {
        button.disabled = false;
        button.innerHTML = 'Generate estimate <span aria-hidden="true">↗</span>';
      }
    });
  }

  const pendingMessage = "SQL-backed storage is not included in this checkpoint. No record was saved.";
  [
    ["consumption-form", "consumption-feedback"],
    ["household-form", "household-feedback"],
    ["bill-form", "bill-feedback"]
  ].forEach(function (item) {
    const form = document.getElementById(item[0]);
    const output = document.getElementById(item[1]);
    if (!form || !output) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      output.textContent = pendingMessage;
    });
  });

  const summary = document.getElementById("energy-summary");
  if (summary) summary.textContent = "Energy summaries will appear when the SQL data layer is connected.";
  const alerts = document.getElementById("alerts-list");
  if (alerts) alerts.textContent = "Saved alerts require the SQL data layer.";
  const calendar = document.getElementById("calendar-note");
  if (calendar) calendar.textContent = "Calendar records require the SQL data layer. No sample values are displayed.";
  const badge = document.getElementById("api-status-badge");
  if (badge) {
    badge.textContent = "Checking API on first prediction";
    badge.classList.add("neutral");
  }
})();
