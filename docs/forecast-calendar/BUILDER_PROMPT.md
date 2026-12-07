# Task for the builder AI: replace the existing calendar ONLY

## Context
- This site is plain HTML + CSS + JavaScript (no React, no Next.js, no npm, no build step).
- I am attaching two ready-made, already-tested files. Use them exactly as they are:
  - `forecast-calendar.css`  -> save as `css/forecast-calendar.css`
  - `forecast-calendar.js`   -> save as `js/forecast-calendar.js`
- Do NOT use or convert the old `calender.md` / TSX version. Do NOT rewrite, restyle or "improve" the two files. The only edit allowed in them is a path fix if one is needed.

## The one change
Find the calendar that currently exists on the site and REPLACE it with the new one, in the same place, same section, same container.
1. Search the whole codebase (HTML, CSS, JS) for the existing calendar (try: calendar, calender, month, weekday, day grid).
2. Put `<div data-forecast-calendar></div>` exactly where the old calendar markup was. Keep the old calendar's wrapper, section heading, copy, spacing and any `data-reveal` attribute untouched.
3. Add `<link rel="stylesheet" href="css/forecast-calendar.css">` after the existing stylesheet links, and `<script defer src="js/forecast-calendar.js"></script>` with the existing scripts. The script mounts itself automatically.
4. Remove ONLY the old calendar's own markup, CSS rules and JS, and only if grep shows nothing else uses them. If you are unsure whether something is shared, leave it and tell me.
5. If you cannot find an existing calendar, STOP and tell me. Do not guess a location and do not add it anywhere.

## Do NOT touch (must be byte-identical before and after)
Hero and hero video, header/navigation, footer, scroll/sun indicator, GSAP and animation code, the prediction form and its validation, every other section, global CSS (`style.css`, `responsive.css`, `refinement.css`, `scrollbar.css`), fonts, colors, spacing, copy, and file structure. No new fonts, no CDN links, no new libraries. No global CSS selectors.

## Behaviour to keep
- The calendar shows a visible "Illustrative sample data · Not model output" line until real data is connected. Do not remove or hide it.
- Do not rename units or add real-looking numbers. The "kWh" unit is a placeholder until the model's output unit is verified.
- Keyboard handling is scoped to the card on purpose (arrow keys must not scroll-hijack the page). Do not move it to `window`.

## Later backend hook (do not build now, just don't break it)
`document.querySelector('[data-forecast-calendar]').__pfc.setForecasts(array)`
Each item: `{ date:'YYYY-MM-DD', kwh:number, tier?:'high'|'low'|'normal', weather?, cloudCover?, peakSunHours?, peakWindow?, tip?, hourly?:[{hour,kw}] }`.
After that call the sample label disappears and only real days are shown (no invented days).

## Verify and report
- No console errors. No horizontal scroll at 360px, 768px and 1280px.
- Clicking a date opens the detail drawer; the page grows in height and the scroll indicator still works.
- Only these files changed: the page that holds the calendar, plus the two new files (and the old calendar's removed code). List them in your reply with a short diff summary.
