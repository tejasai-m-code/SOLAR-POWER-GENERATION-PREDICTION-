# SolaRizz — Frontend Preview

Student-friendly frontend built with plain HTML, CSS, JavaScript and optional GSAP animations. It uses the **approved SolaRizz V2 hero and footer assets**, not the Cofounder media files.

## Preview

From the `SolaRizz-frontend` folder run:

```sh
python -m http.server 5500
```

Open `http://localhost:5500/`. This is a standalone frontend preview; no build step or npm installation is required. GSAP and ScrollTrigger currently load from a public CDN; the page remains usable without them. Internet access is required for those entrance animations unless you bundle approved local copies.

## Current scope

- Responsive transparent-to-solid glass navigation.
- Approved animated hero (WebM / MP4) with poster and reduced-motion fallback.
- Product features, process, insights, responsive sections, custom solar footer.
- Frontend-only input validation for the eight XGBoost features.
- Illustrative charts **clearly marked as illustrations**.
- **No FastAPI calls or real predictions yet.** The prediction workspace is intentionally labeled FRONTEND PREVIEW MODE.

## Future FastAPI integration

The existing backend exposes `POST /predict` with eight fields. During the next approved phase, replace the frontend-only submit handler with an API call. Do not assign a physical unit to `predicted_generation` until the source data's target unit is verified. For deviations, compare against actual measurements only when genuinely available; deviations are not automatically equipment faults.

## Reference specifications

Source guidelines: `DESIGN.md`, `top_buttons.md`, `scroll.md`, `GSAP.zip`, and the Cofounder reference screenshot/archive. Only selected *visual conventions* were adapted. The centered sun scroll indicator was **not** deployed globally because it would overlap the functional forms; it remains a separately specifiable future component.

## Brand and licensing

The supplied custom images/videos are used as provided. Reference-site images, logos, and fonts were **not** copied into this frontend. System sans-serif fallbacks avoid distributing proprietary reference fonts.
