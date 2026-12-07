/* Dashboard navigation and local input validation. API submission lives in integration.js. */
(function () {
  const header = document.getElementById("site-header");
  const menuButton = document.getElementById("menu-toggle");
  const mobileMenu = document.getElementById("mobile-menu");
  const form = document.getElementById("rooftop-prediction-form");
  const feedback = document.getElementById("dashboard-form-feedback");
  const year = document.getElementById("current-year");

  function closeMenu() {
    if (!menuButton || !mobileMenu) return;
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation");
    mobileMenu.hidden = true;
  }

  if (header) {
    function updateHeader() {
      header.dataset.scrolled = window.scrollY > 12 ? "true" : "false";
      header.classList.add("over-light");
    }
    window.addEventListener("scroll", updateHeader, { passive: true });
    window.addEventListener("pageshow", updateHeader);
    updateHeader();
  }

  if (menuButton && mobileMenu) {
    menuButton.addEventListener("click", function () {
      const open = menuButton.getAttribute("aria-expanded") === "true";
      menuButton.setAttribute("aria-expanded", String(!open));
      menuButton.setAttribute("aria-label", open ? "Open navigation" : "Close navigation");
      mobileMenu.hidden = open;
    });
    mobileMenu.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", closeMenu);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !mobileMenu.hidden) {
        closeMenu();
        menuButton.focus();
      }
    });
    document.addEventListener("click", function (event) {
      if (header && !header.contains(event.target) && !mobileMenu.hidden) closeMenu();
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 900) closeMenu();
    });
  }

  // Prediction submission and API validation are handled by integration.js.

  // Rooftop owner location + live weather workflow. Prediction requests remain in integration.js.
  const rooftopForm = document.getElementById("rooftop-prediction-form");
  if (rooftopForm) {
    const API = window.SOLARIZZ_API_BASE || "http://127.0.0.1:8000";
    const $ = (id) => document.getElementById(id);
    const capacity = $("Rated_Capacity_kW");
    const searchInput = $("location-search");
    const dropdown = $("geocode-dropdown");
    const cityWrap = $("city-search-wrapper");
    const coordsWrap = $("manual-coords-wrapper");
    const latInput = $("input-latitude");
    const lonInput = $("input-longitude");
    const locationStatus = $("location-status");
    const weatherStrip = $("rpf-weather-strip");
    const CAPACITY_KEY = "solar_rated_capacity_kw";
    let debounce = null;
    let results = [];
    let selectedIndex = -1;
    let weatherData = null;
    let currentCoords = null;
    let locationLabel = "";

    const sprites = {
      sun: `<svg class="rpf-scene-svg" viewBox="0 0 20 20" width="48" height="48" shape-rendering="crispEdges" aria-hidden="true"><rect x="9" y="1" width="2" height="2" fill="#D9A136"/><rect x="9" y="17" width="2" height="2" fill="#D9A136"/><rect x="1" y="9" width="2" height="2" fill="#D9A136"/><rect x="17" y="9" width="2" height="2" fill="#D9A136"/><rect x="3" y="3" width="2" height="2" fill="#E8B94E"/><rect x="15" y="3" width="2" height="2" fill="#E8B94E"/><rect x="3" y="15" width="2" height="2" fill="#E8B94E"/><rect x="15" y="15" width="2" height="2" fill="#E8B94E"/><rect x="7" y="5" width="6" height="1" fill="#C89223"/><rect x="6" y="6" width="8" height="1" fill="#F4BA36"/><rect x="5" y="7" width="10" height="6" fill="#F4BA36"/><rect x="6" y="13" width="8" height="1" fill="#E0A428"/><rect x="7" y="14" width="6" height="1" fill="#C89223"/><rect x="7" y="7" width="3" height="2" fill="#FCE28B"/><rect x="7" y="9" width="1" height="1" fill="#FFFDF0"/></svg>`,
      partly: `<svg class="rpf-scene-svg" viewBox="0 0 20 20" width="48" height="48" shape-rendering="crispEdges" aria-hidden="true"><rect x="6" y="1" width="1" height="2" fill="#D9A136"/><rect x="1" y="6" width="2" height="1" fill="#D9A136"/><rect x="3" y="3" width="1" height="1" fill="#E8B94E"/><rect x="10" y="3" width="1" height="1" fill="#E8B94E"/><rect x="5" y="4" width="4" height="1" fill="#F4BA36"/><rect x="4" y="5" width="6" height="4" fill="#F4BA36"/><rect x="5" y="5" width="2" height="2" fill="#FFF5C0"/><rect x="9" y="8" width="4" height="1" fill="#64748B"/><rect x="7" y="9" width="2" height="1" fill="#64748B"/><rect x="13" y="9" width="2" height="1" fill="#64748B"/><rect x="5" y="10" width="2" height="1" fill="#64748B"/><rect x="15" y="10" width="2" height="1" fill="#64748B"/><rect x="4" y="11" width="1" height="3" fill="#64748B"/><rect x="17" y="11" width="1" height="3" fill="#64748B"/><rect x="5" y="14" width="12" height="1" fill="#64748B"/><rect x="9" y="9" width="4" height="1" fill="#FFFFFF"/><rect x="7" y="10" width="8" height="1" fill="#FFFFFF"/><rect x="5" y="11" width="12" height="2" fill="#FFFFFF"/><rect x="5" y="13" width="12" height="1" fill="#CBD5E1"/></svg>`,
      cloud: `<svg class="rpf-scene-svg" viewBox="0 0 20 20" width="48" height="48" shape-rendering="crispEdges" aria-hidden="true"><rect x="10" y="3" width="4" height="1" fill="#64748B"/><rect x="8" y="4" width="2" height="1" fill="#64748B"/><rect x="14" y="4" width="2" height="1" fill="#64748B"/><rect x="16" y="5" width="2" height="3" fill="#64748B"/><rect x="10" y="4" width="4" height="1" fill="#CBD5E1"/><rect x="9" y="5" width="7" height="3" fill="#CBD5E1"/><rect x="6" y="7" width="5" height="1" fill="#475569"/><rect x="4" y="8" width="2" height="1" fill="#475569"/><rect x="11" y="8" width="3" height="1" fill="#475569"/><rect x="3" y="9" width="1" height="1" fill="#475569"/><rect x="14" y="9" width="2" height="1" fill="#475569"/><rect x="2" y="10" width="1" height="4" fill="#475569"/><rect x="16" y="10" width="1" height="4" fill="#475569"/><rect x="3" y="14" width="13" height="1" fill="#475569"/><rect x="6" y="8" width="5" height="1" fill="#F1F5F9"/><rect x="4" y="9" width="10" height="1" fill="#F1F5F9"/><rect x="3" y="10" width="13" height="2" fill="#E2E8F0"/><rect x="3" y="12" width="13" height="2" fill="#94A3B8"/></svg>`
    };

    if (capacity) {
      const saved = localStorage.getItem(CAPACITY_KEY);
      if (saved && Number(saved) > 0) capacity.value = saved;
      capacity.addEventListener("input", () => {
        if (Number(capacity.value) > 0) localStorage.setItem(CAPACITY_KEY, capacity.value);
      });
    }

    function setStatus(message, isError) {
      if (!locationStatus) return;
      locationStatus.textContent = message;
      locationStatus.classList.toggle("is-error", !!isError);
    }
    function renderSprite(kind) {
      const slot = $("weather-sprite-slot");
      const output = $("result-weather-sprite");
      if (slot) slot.innerHTML = sprites[kind] || sprites.partly;
      if (output) output.innerHTML = sprites[kind] || sprites.partly;
    }
    function renderCompatibility(compat) {
      const box = $("rpf-compatibility");
      if (!box || !compat) return;
      box.classList.remove("is-high", "is-normal", "is-low");
      box.classList.add(`is-${compat.tier}`);
      $("rpf-compat-label").textContent = compat.label || "Compatibility unavailable";
      const basis = compat.basis === "1-year historical avg" ? "1-year avg" : "3-day forecast";
      $("rpf-insolation").textContent = compat.avg_daily_insolation_kwh_m2 == null ? "" : `~${Number(compat.avg_daily_insolation_kwh_m2).toFixed(1)} kWh/m²/day · ${basis}`;
      $("rpf-compat-summary").textContent = compat.summary || "";
      box.hidden = false;
    }
    async function fetchWeather(lat, lon, label) {
      const latitude = Number(lat), longitude = Number(lon);
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        setStatus("Enter valid latitude and longitude.", true); return false;
      }
      currentCoords = { latitude, longitude };
      locationLabel = label || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
      setStatus("Fetching live weather and solar potential…");
      try {
        const response = await fetch(`${API}/api/rooftop/weather-features?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}`);
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.detail || `Weather request failed (${response.status})`);
        if (!data.features || !data.meta) throw new Error("Weather provider returned an incomplete response.");
        weatherData = data;
        Object.entries(data.features).forEach(([key, value]) => {
          const input = rooftopForm.elements.namedItem(key);
          if (input && !input.dataset.userEdited) input.value = value;
        });
        const localTime = String(data.meta.local_time || "");
        if ($("prediction-date") && /^\d{4}-\d{2}-\d{2}/.test(localTime)) $("prediction-date").value = localTime.slice(0,10);
        renderSprite(data.meta.weather_icon);
        $("weather-primary-line").textContent = `${locationLabel} · ${data.features.Temperature_C.toFixed(1)}°C · ${data.meta.condition_label}`;
        $("weather-irradiance-line").textContent = `Irradiance: ${data.features.Irradiance_W_m2.toFixed(0)} W/m²`;
        $("weather-local-time").textContent = `${localTime} · ${data.meta.timezone || "local time"}`;
        weatherStrip.hidden = false;
        renderCompatibility(data.compatibility);
        setStatus(data.meta.fallbacks_used?.length ? `Weather loaded; defaults used for: ${data.meta.fallbacks_used.join(", ")}.` : "Live weather and model inputs loaded.");
        return true;
      } catch (error) {
        invalidateWeather();
        setStatus(error.message || "Weather is unavailable.", true);
        return false;
      }
    }
    function formatPlace(item) {
      return [item.name, item.admin1, item.country].filter(Boolean).join(", ");
    }
    function renderSuggestions(items) {
      if (!dropdown) return;
      results = items || []; selectedIndex = -1;
      dropdown.replaceChildren();
      results.forEach((item, index) => {
        const button = document.createElement("button");
        button.type = "button"; button.role = "option"; button.textContent = formatPlace(item);
        button.addEventListener("click", () => {
          searchInput.value = formatPlace(item);
          dropdown.hidden = true;
          latInput.value = item.latitude; lonInput.value = item.longitude;
          fetchWeather(item.latitude, item.longitude, formatPlace(item));
        });
        dropdown.appendChild(button);
      });
      dropdown.hidden = results.length === 0;
    }
    async function geocode(query) {
      try {
        const response = await fetch(`${API}/api/geocode?query=${encodeURIComponent(query)}`);
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.detail || "Location search unavailable.");
        renderSuggestions(data.results || []);
      } catch (error) {
        renderSuggestions([]);
        setStatus(error.message, true);
      }
    }
    function invalidateWeather() {
      weatherData = null;
      if (weatherStrip) weatherStrip.hidden = true;
      if ($("rpf-compatibility")) $("rpf-compatibility").hidden = true;
    }
    searchInput?.addEventListener("input", () => {
      invalidateWeather();
      clearTimeout(debounce);
      const query = searchInput.value.trim();
      if (query.length < 2) { dropdown.hidden = true; return; }
      debounce = setTimeout(() => geocode(query), 300);
    });
    searchInput?.addEventListener("keydown", (event) => {
      if (dropdown.hidden || !results.length) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        selectedIndex = (selectedIndex + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
        Array.from(dropdown.children).forEach((node, index) => node.classList.toggle("is-selected", index === selectedIndex));
      } else if (event.key === "Enter" && selectedIndex >= 0) {
        event.preventDefault(); dropdown.children[selectedIndex]?.click();
      } else if (event.key === "Escape") dropdown.hidden = true;
    });
    $("rpf-search-mode")?.addEventListener("click", () => {
      cityWrap.hidden = false; coordsWrap.hidden = true;
      $("rpf-search-mode").classList.add("is-active"); $("rpf-coords-mode").classList.remove("is-active");
      $("rpf-search-mode").setAttribute("aria-pressed","true"); $("rpf-coords-mode").setAttribute("aria-pressed","false");
    });
    $("rpf-coords-mode")?.addEventListener("click", () => {
      cityWrap.hidden = true; coordsWrap.hidden = false; dropdown.hidden = true;
      $("rpf-coords-mode").classList.add("is-active"); $("rpf-search-mode").classList.remove("is-active");
      $("rpf-coords-mode").setAttribute("aria-pressed","true"); $("rpf-search-mode").setAttribute("aria-pressed","false");
    });
    latInput?.addEventListener("input", invalidateWeather);
    lonInput?.addEventListener("input", invalidateWeather);
    $("rpf-fetch-coords")?.addEventListener("click", () => fetchWeather(latInput.value, lonInput.value));
    $("btn-use-geolocation")?.addEventListener("click", () => {
      if (!navigator.geolocation) { setStatus("Browser geolocation is not supported.", true); return; }
      setStatus("Requesting your location…");
      navigator.geolocation.getCurrentPosition((position) => {
        const lat = position.coords.latitude, lon = position.coords.longitude;
        latInput.value = lat; lonInput.value = lon;
        cityWrap.hidden = true; coordsWrap.hidden = false;
        $("rpf-coords-mode")?.classList.add("is-active"); $("rpf-search-mode")?.classList.remove("is-active");
        fetchWeather(lat, lon, `Current location (${lat.toFixed(3)}, ${lon.toFixed(3)})`);
      }, (error) => setStatus(error.code === 1 ? "Location permission was denied." : "Unable to determine your location.", true), { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
    });
    $("rpf-reset")?.addEventListener("click", () => {
      setTimeout(() => {
        weatherData = null; currentCoords = null; weatherStrip.hidden = true;
        $("rpf-compatibility").hidden = true;
        if (capacity) capacity.value = localStorage.getItem(CAPACITY_KEY) || "";
        setStatus("Choose a location to load live weather.");
      }, 0);
    });
    window.SolaRizzRooftop = {
      getWeather: () => weatherData,
      getCoords: () => currentCoords,
      getLocationLabel: () => locationLabel,
      fetchWeather
    };
  }

  if (year) year.textContent = new Date().getFullYear();
})();
