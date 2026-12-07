/* Household Analytics: API-backed records and profile; no sample values are rendered. */
document.addEventListener("DOMContentLoaded", () => {
  const api = window.SolaRizzAPI?.request;
  const json = window.SolaRizzAPI?.json;
  if (!api || !json) return;
  const $ = (id) => document.getElementById(id);
  const say = (id, message, error) => {
    const node = $(id); if (!node) return;
    node.textContent = message;
    node.classList.toggle("is-error", !!error);
  };
  const localInputValue = (date) => {
    const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return d.toISOString().slice(0,16);
  };
  const dt = $("ha-record-dt");
  if (dt && !dt.value) dt.value = localInputValue(new Date());

  let householdExists = false;
  let savedTariff = null;

  async function loadProfile() {
    try {
      const h = await api("/api/household");
      householdExists = true;
      if ($("ha-house-name")) $("ha-house-name").value = h.name || "";
      if ($("ha-house-city")) $("ha-house-city").value = h.city || "";
      if ($("ha-house-state")) $("ha-house-state").value = h.state || "";
      if ($("ha-house-cap")) $("ha-house-cap").value = h.capacity_kw ?? "";
      if ($("ha-house-tariff")) $("ha-house-tariff").value = h.tariff_inr_kwh ?? "";
      savedTariff = h.tariff_inr_kwh == null ? null : Number(h.tariff_inr_kwh);
      return h;
    } catch (error) {
      householdExists = false;
      if (!error.message.includes("No household is associated")) say("ha-profile-msg", error.message, true);
      else say("ha-profile-msg", "No household exists for this account yet. Complete and save this profile to create it.", false);
      return null;
    }
  }

  async function loadConsumption() {
    const list = $("ha-consumption-list");
    if (!list) return;
    list.textContent = "Loading consumption records…";
    try {
      const rows = await api("/api/consumption?limit=30");
      list.replaceChildren();
      if (!Array.isArray(rows) || !rows.length) {
        list.textContent = "No consumption records saved yet.";
        return;
      }
      rows.forEach((row) => {
        const item = document.createElement("div"); item.className = "ha-record-item";
        const dateValue = row.consumption_date || row.recorded_at || row.timestamp || "Date unavailable";
        const energy = row.energy_consumed_kwh ?? row.energy_kwh ?? row.consumption_kwh;
        item.textContent = `${String(dateValue).slice(0,16)} · ${energy == null ? "Energy unavailable" : Number(energy).toFixed(2)+" kWh"}`;
        list.appendChild(item);
      });
    } catch (error) { list.textContent = `Records unavailable: ${error.message}`; }
  }

  $("ha-consumption-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = $("ha-consumption-form");
    const kwh = Number($("ha-record-kwh").value);
    const rawDate = $("ha-record-dt").value;
    if (!rawDate || !Number.isFinite(kwh) || kwh < 0) { say("ha-consumption-msg","Enter a valid date/time and non-negative kWh value.",true); return; }
    const button = form.querySelector('[type="submit"]');
    button.disabled = true; say("ha-consumption-msg","Saving…");
    try {
      const timestamp = new Date(rawDate);
      if (Number.isNaN(timestamp.getTime())) throw new Error("Invalid date/time.");
      const payload = { timestamp: timestamp.toISOString(), energy_kwh: kwh, source: "user" };
      const result = await api("/api/consumption",json("POST",payload));
      say("ha-consumption-msg",result.storage_granularity === "date" ? "Saved. Existing TiDB schema stores consumption by date (not time)." : "Consumption record saved.");
      $("ha-record-kwh").value = "";
      await loadConsumption();
    } catch (error) { say("ha-consumption-msg",error.message,true); }
    finally { button.disabled = false; }
  });

  $("ha-profile-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const payload = {
      name: $("ha-house-name").value.trim(),
      city: $("ha-house-city").value.trim() || null,
      state: $("ha-house-state").value.trim() || null,
      capacity_kw: $("ha-house-cap").value ? Number($("ha-house-cap").value) : null,
      tariff_inr_kwh: $("ha-house-tariff").value !== "" ? Number($("ha-house-tariff").value) : null
    };
    if (!payload.name) { say("ha-profile-msg","Household name is required.",true); return; }
    if (payload.capacity_kw !== null && (!Number.isFinite(payload.capacity_kw) || payload.capacity_kw <= 0)) { say("ha-profile-msg","Solar capacity must be greater than zero.",true); return; }
    if (payload.tariff_inr_kwh !== null && (!Number.isFinite(payload.tariff_inr_kwh) || payload.tariff_inr_kwh < 0)) { say("ha-profile-msg","Enter a valid non-negative tariff.",true); return; }
    const button = $("ha-profile-form").querySelector('[type="submit"]');
    button.disabled = true; say("ha-profile-msg",householdExists ? "Saving profile…" : "Creating household…");
    try {
      const result = await api("/api/household",json(householdExists ? "PUT" : "POST",payload));
      householdExists = true; savedTariff = payload.tariff_inr_kwh;
      say("ha-profile-msg",result.status === "created" ? "Household created and profile saved." : "Household profile saved.");
    } catch (error) { say("ha-profile-msg",error.message,true); }
    finally { button.disabled = false; }
  });

  $("ha-bill-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const kwh = Number($("ha-bill-kwh").value);
    const out = $("ha-bill-output");
    if (!Number.isFinite(kwh) || kwh < 0) { out.textContent = "Enter a valid non-negative consumption value."; return; }
    if (savedTariff === null || !Number.isFinite(savedTariff)) { out.textContent = "Save your electricity tariff in Household Profile before calculating. No default tariff is assumed."; return; }
    out.textContent = "Calculating and saving estimate…";
    const button = $("ha-bill-form").querySelector('[type="submit"]'); button.disabled = true;
    try {
      const result = await api("/api/billing/estimate",json("POST",{consumption_kwh:kwh}));
      out.textContent = `Estimated bill: ₹${Number(result.estimated_amount_inr).toFixed(2)} (${Number(result.consumption_kwh).toFixed(2)} kWh × ₹${Number(result.tariff_inr_kwh).toFixed(2)}/kWh). This is an estimate, not an official utility bill.`;
    } catch (error) { out.textContent = `Estimate unavailable: ${error.message}`; }
    finally { button.disabled = false; }
  });

  Promise.all([loadProfile(),loadConsumption()]);
});
