# SolaRizz — Two-page frontend

Student-friendly solar analytics frontend built with plain HTML, CSS and JavaScript, with optional GSAP entrance animations. The supplied SolaRizz brand assets and existing visual system are retained.

## Current website structure

- `index.html` is the main informational landing page and remains the default page.
- `dashboard.html` is the single dedicated solar prediction dashboard.
- The landing-page header Dashboard button, hero prediction CTA and footer PREDICTION button all open `dashboard.html`.
- The dashboard header and footer link back to the appropriate landing-page sections.
- Prediction values and real-output charts are not shown on the informational landing page.

## Dashboard and model status

The dashboard's first section is the rooftop model input form. The dashboard-only introductory hero has been removed; the homepage hero is unchanged.

The rooftop prediction form contains the 11 feature names in `rooftop_ml/rooftop_artifacts/rooftop_feature_names.json` and sends them to the local FastAPI route `POST /api/rooftop/predict`. Keep this separate from the original Phase 1 eight-feature `POST /predict` contract.

The rooftop model uses same-hour observed weather and returns an hourly estimate. It has not been locally validated for Hyderabad and is not a validated 2–3 day generation forecast. The separate `GET /api/weather` route proxies current/hourly Open-Meteo weather; automatic dashboard weather autofill still needs to be wired.

## Solar calendar

The Solar Calendar section uses the supplied vanilla-JavaScript component:
- `css/forecast-calendar.css`
- `js/forecast-calendar.js`
- One mount in `dashboard.html`: `<div data-forecast-calendar></div>`

The calendar makes no network request by default. It opens in clearly labelled illustrative sample mode (`Illustrative sample data · Not model output`) so month navigation, date selection and the details drawer work without FastAPI or TiDB. It does not present sample entries as measured generation.

When real saved forecast records become available later, pass them to:
`document.querySelector('[data-forecast-calendar]').__pfc.setForecasts(records)`

In live mode, missing dates stay empty and the detail drawer shows an empty state. Do not reintroduce the old `/api/calendar` fetch or the SQLite reference endpoint. TiDB-backed calendar data remains a later integration task.

## Preview locally

From the extracted `SolaRizz-frontend` folder run:

```powershell
python -m http.server 5500
```

Open `http://localhost:5500/` for the landing page and `http://localhost:5500/dashboard.html` for the dashboard. No build step or npm installation is required. GSAP and ScrollTrigger load from a public CDN; the pages remain usable without those entrance animations. Internet access is required for the CDN animations.

## Next integration step

The local FastAPI rooftop prediction route is already present and called by `js/integration.js`; the original Phase 1 endpoint remains unchanged. Next, wire the Open-Meteo response into the weather inputs, complete the later TiDB CRUD integration, and connect real daily records to the calendar hook. Do not use SQLite as the active database. Vercel deployment is outside this local integration phase.

## Verification

The files and route targets were statically checked in this handover, but a live Windows Chrome interaction test has not been run here. Verify both pages, the header/footer routes, mobile menu, custom scroll indicator, form validation and browser back/refresh behaviour locally before treating this checkpoint as production-approved.

## Reference specifications

Source guidelines: `DESIGN.md`, `top_buttons.md`, `scroll.md`, `GSAP.zip`, and the Cofounder reference screenshot/archive. Only selected *visual conventions* were adapted. The centered sun scroll indicator was **not** deployed globally because it would overlap the functional forms; it remains a separately specifiable future component.

## Brand and licensing

The supplied custom images/videos are used as provided. Reference-site images, logos, and fonts were **not** copied into this frontend. System sans-serif fallbacks avoid distributing proprietary reference fonts.

## December 2 frontend refinement (V3)

The original page structure and frontend-only prediction form are preserved. Changes:

- Refined hero heading and description sizing to keep both CTAs visible on laptop and desktop.
- Permanent transparent full-width header. The text and individual controls change contrast on light sections; the whole header never becomes opaque.
- Departue Mono local wordmark font with a colored dot and no separate logo icon.
- Original hero solar artwork retained; an organic pixel alpha mask and independent transition image break the rigid lower edge.
- New **4-second MP4/WebM** using periodic sky, leaf, grass, sunlight and panel-highlight movement. The old video is kept as a backup.
- The previously isolated sun indicator is now mounted directly into `index.html` and responds to document scroll. The separate `scroll-demo.html` still works.

### Test locally on Windows PowerShell

```powershell
cd "C:\path\to\SolaRizz-frontend"
python -m http.server 5500
```

Open `http://localhost:5500/index.html` and verify the hero, scroll progress, header contrast, video movement, and form. Ctrl+C stops the server.

The frontend **does not make real predictions**. Form validation only is implemented. API integration must happen separately.

### Notes

- Original reference artwork and newly produced artwork are not interchangeable; only supplied SolaRizz assets are used in production.
- Local fonts are included with their applicable license files.
- The centered sun track is decorative (`pointer-events:none`) and may visually cross content; review its appearance at all breakpoints before production deployment.
- Automated Chromium navigation in the build environment was blocked by administrator policy, so browser-level tests still need to be performed locally.
- GitHub was **not** updated automatically by generating this archive. This ZIP is the handover package for the next Git checkpoint.


## V4 — Right-side draggable pixel sun

The pixel-sun indicator is fixed on the right edge. It follows normal document scrolling and can be dragged with the mouse or touch. When the sun is focused, Arrow Up/Down, Page Up/Down, Home, and End scroll the document. Clicking the narrow right-side track also jumps to the clicked document position. Native browser scrolling is preserved. The indicator is smaller on phones and honors reduced-motion preferences.

Changed only `index.html`, `scroll-demo.html`, `css/scrollbar.css`, and `js/scrollbar.js`. The hero, video, navigation, and backend are unchanged.

Local preview: run `python -m http.server 5500` from this folder, then open `http://localhost:5500/index.html`.

Browser automation in the preparation environment was blocked by its administrator, so complete a manual Chrome interaction check on Windows before treating this checkpoint as visually approved.

## V5 scrollbar visibility fix

The right-hand scrollbar is now intentionally compact and translucent: a 38px pixel sun (32px on mobile), 3px translucent dots, and a narrow frosted-glass backing. It stays on the far right of the viewport and updates during ordinary scrolling. The sun can be dragged to scroll the document; clicking the track and using the arrow/Page Up/Page Down/Home/End keys also work. Normal browser scrolling remains available.

If you previously extracted V4, **extract this complete V5 archive into a new folder** rather than mixing old and new CSS/JS files. Start `python -m http.server 5500` from the folder containing `index.html`, visit `http://localhost:5500/index.html`, and force refresh with Ctrl+Shift+R to avoid browser caching old files.

The scrollbar code lives in `css/scrollbar.css` and `js/scrollbar.js`. No backend or ML files were changed. Browser-level drag/visual QA must be confirmed on your Windows browser.

## Hero transparency and motion correction (V6)

The hero video now uses `solarizz-hero-forward.mp4` / `.webm`, built from the *approved custom SolaRizz* artwork. Cloud details drift in a single forward direction; no reverse playback or ping-pong filter is used.

`solarizz-hero-pixel-mask.png` is now **RGBA**, with the original pixel-dispersion pattern in its alpha channel. The previous grayscale PNG lacked an alpha channel, so a browser's default CSS image masking could treat the entire image as opaque. The media itself (video, poster, and overlay) is masked, rather than having a second image overlaid on a rectangular video. The masked scene extends 48px below the hero section on desktop (36px on mobile) and has a higher stacking order than the next white section.

No hero copy, header, scrollbar, other page sections, or API files were intentionally changed.

To verify in Chrome, serve this directory with `python -m http.server 5500`, visit `http://localhost:5500/index.html`, and use Ctrl+Shift+R to refresh. Scroll to the boundary between the hero and the white section. Check for white openings through the landscape, detached colored squares below it, correct motion direction, and no rectangular seam at desktop and mobile widths. Browser rendering was not testable in the automated workspace because navigation was blocked by an administrator.

This archive is a local deliverable; it has **not** been pushed to GitHub.

## V7 — Opaque blue/grey transition cleanup

The current V6 alpha mask was inspected: its PNG really has transparent holes, and those holes match the original transparent hero PNG. The remaining likely visual defect came from two compositing mismatches: the masked media was sized with `object-fit: cover` while its mask was stretched using `mask-size: 100% 100%`, and the overlay included a semitransparent *blue bottom gradient* through the pixel-dissolve region. V7 aligns the mask with the media by using `mask-size: cover` and removes the lower dark-blue tint by fading overlay shading completely before the pixel-dissolve region. Both the hero background and next section are pure white. The original mask, video and colored pixels were preserved.

Verification: inspect the live HTML in Chrome (preferably at 1440px and mobile widths), particularly the bottom 100px; all transparent pixels should reveal pure white. Use Ctrl+Shift+R when replacing V6. The package includes `previews/hero-alpha-white-composite.png` for a deterministic alpha-on-white reference, but this image does **not** constitute a browser rendering test. Do not mark the visual fix as approved until reviewed in Chrome.
