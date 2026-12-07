> **Historical snapshot:** this report describes an earlier calendar implementation. The active project now has a TiDB-backed `GET /api/calendar` route and `integration.js` loads saved monthly records. See `docs/API_CONTRACT_AND_LIMITATIONS.md` and the latest section of `IMPLEMENTATION_PROGRESS.md` for the current behavior.\n\n# Dashboard and Solar Calendar Fix Report

## 1. Dashboard introductory hero
- Removed the complete dashboard-only `dashboard-hero` section, including the sun/orbit illustration, label, heading, paragraph, button and status pill.
- Removed the dashboard hero's dedicated CSS declarations and responsive overrides.
- The original homepage hero and its MP4 are unchanged.
- The page now starts with `#dashboard-form` and the existing **Start with the right conditions** heading.
- The three model overview facts are preserved and moved below the input form so they do not appear before it.
- Dashboard navigation links now target `#dashboard-form`.

## 2. Solar Calendar
- The dashboard contains exactly one `<div data-forecast-calendar></div>` mount in the existing Solar Calendar section.
- The old `#solar-calendar-grid` / `#calendar-month` style implementation and old calendar fetch are not present in the current frontend package.
- No `/api/calendar` request is made by `integration.js` or `forecast-calendar.js`; no `Failed to fetch` calendar state is rendered.
- The supplied `forecast-calendar.js` and `forecast-calendar.css` files are byte-identical to the files in the supplied calendar ZIP and were not rewritten.
- The calendar begins in clearly labelled illustrative sample mode and does not claim sample values are real model output or saved household records.
- The future backend hook remains available: `document.querySelector('[data-forecast-calendar]').__pfc.setForecasts(records)`.
- When the hook receives a real records array, the component switches to live mode and does not synthesize missing dates. A selected missing date shows an empty state.
- Active FastAPI has no TiDB calendar endpoint yet. The old `/api/calendar` route exists only inside the `reference_only` SQLite source and is not called by the frontend.

## 3. Files changed
- `frontend/dashboard.html` — removed the dashboard-only hero, moved model facts beneath the form, updated navigation anchors and made calendar data copy accurate.
- `frontend/css/dashboard.css` — removed only the dashboard hero's exclusive rules and responsive overrides.
- `frontend/README.md` — corrected dashboard API/calendar integration status and documented the real-data hook.
- `docs/API_INVENTORY.md` — distinguished active routes from the reference-only legacy calendar route.
- `docs/IMPLEMENTATION_STATUS.md` — corrected SQLite/calendar status.
- `README_FIRST.md` — updated local run and handoff instructions.
- `AI_TIDB_INTEGRATION_BRIEF.md` — documented the calendar hook and explicitly prohibited reviving the old frontend calendar API request.
- `docs/forecast-calendar/BUILDER_PROMPT.md` — retained the supplied calendar implementation instructions.
- `docs/DASHBOARD_CALENDAR_FIX_REPORT.md` — this report.
- The supplied `frontend/js/forecast-calendar.js` and `frontend/css/forecast-calendar.css` were included unchanged.

## 4. Validation performed
- Confirmed exactly one calendar mount and exactly one calendar script/style reference.
- Confirmed the new calendar JS/CSS match the supplied calendar ZIP byte-for-byte.
- Confirmed no old calendar grid/month-picker IDs or `/api/calendar` fetch logic exist in the active frontend source.
- Confirmed the dashboard's first main section is `#dashboard-form`; no `dashboard-hero` markup or CSS remains.
- Confirmed the 11 input IDs/names and form ID were preserved.
- Checked local HTML asset references and JavaScript/Python source syntax.
- **Browser viewport testing was not completed:** Playwright/Chromium in this environment was blocked by an administrator policy when opening local HTTP/file URLs. No browser-test pass is claimed.

## 5. Remaining limitations
- The calendar currently shows clearly labelled illustrative sample content. Real saved records require the later TiDB-backed calendar API adapter.
- The current-date month is selected automatically by the supplied component; the supplied source does not define a separate visual "today" badge.
- The active FastAPI backend does not yet have TiDB CRUD routes.
- The two existing `.ubj` model binaries, TiDB CA certificate and real SQL DDL were not included in the previous handoff archive; see the corresponding backend notes.
