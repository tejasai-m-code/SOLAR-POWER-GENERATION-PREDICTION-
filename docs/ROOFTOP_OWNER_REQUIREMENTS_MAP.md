# Residential rooftop-owner requirements mapping

Source: `docs/requirements/Solar_Analytics_Stakeholder_Requirements_All_Six.docx`, section 5, “Rooftop and Commercial Solar Owners”. Only this stakeholder is in product scope.

| Source requirement | Implementation in this package | Frontend / API / TiDB | Status |
|---|---|---|---|
| Simple status banner: Good / Lower because of weather / Please check your system | No calibrated status classification implemented; avoid unsupported status claims | No complete banner logic | Not implemented |
| Today's energy | Existing dashboard cards are not yet backed by a complete generation-reading aggregation | Generation readings API and `solar_generation_readings` migration | Partially implemented |
| This month's energy | Calendar can show stored prediction/actual/deviation dates; dedicated monthly actual aggregation not yet complete | `/api/calendar`, `/api/energy/summary` | Partially implemented |
| Estimated savings | Billing estimate uses a household-entered tariff; no actual utility bill or solar self-consumption savings model | `/api/billing/estimate`, `/api/billing`, `household_settings`, `bill_estimates` | Implemented, local/live DB verification pending |
| Today vs a normal day for this weather | Model uses same-hour observed weather; a weather-normalized daily comparison pipeline is not implemented | `/api/rooftop/predict` | Not implemented |
| Last-7-days chart | No complete live seven-day chart binding was verified | Consumption and energy APIs | Partially implemented |
| Plain-language “Why was today low?” | Deviation notes can record supplied weather context; automatic sunshine-ratio explanation is not implemented | `/api/deviations/analyze`, `deviation_events` | Partially implemented |
| Downloadable monthly summary | Not implemented | — | Not implemented |
| At most one simple alert per day | Duplicate unread alert suppression is implemented for identical household/type/message; one-per-day policy is not enforced | `/api/alerts`, `alerts` | Partially implemented |
| Three KPI cards only | Existing dashboard visual structure was preserved; not reworked to exactly three owner KPIs | `frontend/dashboard.html` | Not verified |
| Sunshine ratio for weather explanation | Not implemented; no typical-sunshine baseline supplied | — | Not implemented |
| Today vs expected chart | Prediction and actual data can be persisted separately; chart rendering and complete paired data path need browser/DB verification | `/api/rooftop/predictions`, `/api/generation/readings`, `/api/deviations/reconcile` | Partially implemented |
| Last-7-days bars | Not fully implemented | — | Not implemented |
| Weather strip (sunshine and temperature) | Weather retrieval and summary are wired when household coordinates exist; chart/strip not complete | `/api/weather` | Partially implemented |
| Plain-language alert examples | Alert persistence accepts owner-readable messages; automated daily rule engine is not implemented | `/api/alerts` | Partially implemented |
| Monthly report: total, best/lowest day, expected comparison, weather notes, savings | Not implemented as a complete downloadable report | — | Not implemented |
| Owners see only their own site | Household APIs derive owner from JWT or server-configured default user; no client-supplied household ID is trusted | `users`, `households`; server-side `SOLARIZZ_DEFAULT_USER_ID` | Implemented in code; live access-control test pending |
| Mobile-first, one column, large text, no jargon | Existing visual design retained; not fully re-audited against every breakpoint | Existing dashboard CSS | Not fully verified |
| No panel maps, battery/EV flows, advanced analytics jargon | No new such features added | — | Complete for current scope |

## College problem statement alignment

| Core technical requirement | Evidence | Status |
|---|---|---|
| Solar generation regression prediction | Bundled 11-feature XGBoost model and `/api/rooftop/predict`; model smoke test passes | Implemented and locally tested |
| Actual-versus-predicted deviation identification | Additive generation-reading and deviation tables, signed residual calculation and exact timestamp reconciliation | Implemented in code; TiDB/browser tests pending |
| Investigate weather, time and unusual readings | Deviation endpoint accepts timestamp and selected weather context; automatic full event investigation and sensor-quality pipeline are not implemented | Partially implemented |
| Evaluate on unseen time periods | Existing model metadata reports validation and holdout metrics; original chronological split cannot be independently rerun from the artifacts alone | Inherited evidence; not revalidated here |
| Avoid unsupported equipment-fault claims | API responses explicitly state no equipment fault is inferred from a deviation | Implemented |

This mapping intentionally does not claim that the other five stakeholders are product targets or that their requirements are fulfilled.
