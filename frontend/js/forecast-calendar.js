/*
 * SolaRizz Power Generation Forecast Calendar (vanilla JS, no build step)
 * Port of the approved React/TSX design. Styles: css/forecast-calendar.css (all scoped to .power-forecast-card).
 *
 * Mount:   <div data-forecast-calendar></div>      (auto-mounted on DOMContentLoaded)
 * Backend: document.querySelector('[data-forecast-calendar]').__pfc.setForecasts(arrayOfDailyForecasts)
 *          -> switches from SAMPLE mode (illustrative data + label) to LIVE mode (real data only, no synthesized days).
 * Event:   the element dispatches a bubbling "pfc:select" CustomEvent { detail: { date, forecast } }.
 */
(function () {
  'use strict';

  var MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var WEEKDAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isoKey(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function seedOf(d) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function parseIso(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }

  function buildMondayGrid(year, month) {
    var offset = (new Date(year, month, 1).getDay() + 6) % 7;
    var days = new Date(year, month + 1, 0).getDate();
    var total = Math.ceil((offset + days) / 7) * 7, cells = [];
    for (var i = 0; i < total; i++) {
      var d = new Date(year, month, 1 - offset + i);
      cells.push({ date: d, inMonth: d.getMonth() === month });
    }
    return cells;
  }

  function rects(list) {
    return list.map(function (r) { return '<rect x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="' + r[3] + '" fill="' + r[4] + '"/>'; }).join('');
  }
  var EMBLEM = '<svg viewBox="0 0 28 24" class="pfc-solar-emblem" shape-rendering="crispEdges" aria-hidden="true">' + rects([
    [5, 1, 1, 1, '#F4BA36'], [2, 4, 1, 1, '#F4BA36'], [8, 4, 1, 1, '#F4BA36'], [5, 7, 1, 1, '#F4BA36'],
    [3, 2, 1, 1, '#FCE28B'], [7, 2, 1, 1, '#FCE28B'], [3, 6, 1, 1, '#FCE28B'],
    [4, 3, 3, 3, '#F4BA36'], [5, 4, 1, 1, '#FFF7CC'],
    [13, 19, 7, 1, '#3B4859'], [15, 17, 3, 2, '#475569'],
    [12, 11, 11, 1, '#1E3A8A'], [11, 12, 12, 1, '#2563EB'], [10, 13, 12, 1, '#2563EB'], [9, 14, 12, 1, '#2563EB'],
    [8, 15, 12, 1, '#1D4ED8'], [8, 16, 11, 1, '#1E3A8A'],
    [11, 13, 10, 1, '#60A5FA'], [15, 11, 1, 5, '#60A5FA'], [19, 11, 1, 5, '#60A5FA']
  ]) + '</svg>';
  function chevron(dir) {
    var l = [[5, 0, 2, 2], [3, 2, 2, 2], [1, 4, 2, 3], [3, 7, 2, 2], [5, 9, 2, 2]];
    var r = [[0, 0, 2, 2], [2, 2, 2, 2], [4, 4, 2, 3], [2, 7, 2, 2], [0, 9, 2, 2]];
    return '<svg viewBox="0 0 7 11" class="pfc-chevron-svg" shape-rendering="crispEdges" aria-hidden="true">' +
      (dir === 'left' ? l : r).map(function (a) { return '<rect x="' + a[0] + '" y="' + a[1] + '" width="' + a[2] + '" height="' + a[3] + '" fill="currentColor"/>'; }).join('') + '</svg>';
  }
  var CLOSE_X = '<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true">' +
    [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [7, 1], [6, 2], [5, 3], [3, 5], [2, 6], [1, 7]]
      .map(function (a) { return '<rect x="' + a[0] + '" y="' + a[1] + '" width="1" height="1" fill="currentColor"/>'; }).join('') + '</svg>';

  function Calendar(root, options) {
    var o = Object.assign({
      title: 'Power generation forecast',
      subtitle: 'Predicted solar output · Next 30 days',
      unit: 'kWh',
      highThreshold: 40, lowThreshold: 25, pixelStep: 3,
      initialDate: null, minDate: null, maxDate: null, sevenDayYieldKwh: null,
      forecasts: null, onSelectDate: null
    }, options || {});

    var today = new Date();
    var live = true;
    var records = Array.isArray(o.forecasts) ? o.forecasts : [];
    var map = {};
    var cursor, selected = null, hoveredHour = null, focusKey = null;
    var init = o.initialDate || today;
    cursor = new Date(init.getFullYear(), init.getMonth(), 1);

    /* Navigation bounds: previous months stay open (as in the approved design); forward navigation stops at the
       month containing today+30 days ("Next 30 days"). Override with minDate / maxDate options. */
    var maxM = o.maxDate || new Date(today.getFullYear(), today.getMonth(), today.getDate() + 30);
    var minIdx = o.minDate ? o.minDate.getFullYear() * 12 + o.minDate.getMonth() : -Infinity;
    var maxIdx = maxM.getFullYear() * 12 + maxM.getMonth();
    function monthIdx(d) { return d.getFullYear() * 12 + d.getMonth(); }

    function indexRecords() {
      map = {};
      records.forEach(function (r) {
        var tier = r.tier || (r.kwh >= o.highThreshold ? 'high' : r.kwh <= o.lowThreshold ? 'low' : 'normal');
        map[r.date] = Object.assign({}, r, { tier: tier });
      });
    }
    indexRecords();

    function entryFor(date) {
      var e = map[isoKey(date)];
      if (!e) return null;
      var t = e.tier;
      return Object.assign({}, e, {
        weather: e.weather != null ? e.weather : 'Not recorded',
        cloudCover: e.cloudCover != null ? e.cloudCover : null,
        peakSunHours: e.peakSunHours != null ? e.peakSunHours : null,
        peakWindow: e.peakWindow || 'Not recorded',
        tip: e.tip != null ? e.tip : 'Stored prediction record. No weather interpretation is available for this date.',
        hourly: Array.isArray(e.hourly) ? e.hourly : []
      });
    }

    function sevenDay() {
      if (typeof o.sevenDayYieldKwh === 'number') return String(o.sevenDayYieldKwh);
      var a = selected || new Date(today.getFullYear(), today.getMonth(), today.getDate()), total = 0;
      for (var i = 0; i < 7; i++) {
        var e = entryFor(new Date(a.getFullYear(), a.getMonth(), a.getDate() + i));
        if (!e || e.kwh == null) return '—'; /* never turn missing generation into zero */
        total += e.kwh;
      }
      return String(Math.round(total));
    }

    function cellHtml(c) {
      var key = isoKey(c.date), n = c.date.getDate();
      if (!c.inMonth) {
        return '<div class="pfc-cell-slot is-outside" aria-hidden="true"><span class="pfc-day-wrap"><span class="pfc-day-num">' + n + '</span></span></div>';
      }
      var ex = map[key], tier = ex ? ex.tier : 'normal';
      var isSel = selected && isoKey(selected) === key;
      var e = entryFor(c.date);
      var label = MONTHS_SHORT[c.date.getMonth()] + ' ' + n + ': ' + (e && e.kwh != null ? e.kwh.toFixed(1) + ' ' + o.unit + ' (' + (e.tier || 'normal') + ')' : e ? 'saved energy event' : 'no saved records');
      var num = '<span class="pfc-day-wrap"><span class="pfc-day-num">' + n + '</span>' +
        ((tier === 'high' || tier === 'low') ? '<span class="pfc-tier-dot" aria-hidden="true"></span>' : '') + '</span>';
      var inner = isSel ? '<span class="pfc-selected-shell"><span class="pfc-selected-inner">' + num + '</span></span>' : '<span class="pfc-cell-hover">' + num + '</span>';
      return '<div class="pfc-cell-slot"><button type="button" data-date="' + key + '" title="' + esc(label) + '" aria-label="' +
        esc(WEEKDAYS_FULL[c.date.getDay()] + ', ' + MONTHS_SHORT[c.date.getMonth()] + ' ' + n + (e && e.kwh != null ? ', ' + e.kwh.toFixed(1) + ' ' + o.unit + ', ' + (e.tier || 'normal') + ' output' : e ? ', saved energy event' : ', no saved records')) +
        '" aria-pressed="' + (!!isSel) + '" class="pfc-cell-btn' + (tier === 'high' ? ' is-high' : '') + (tier === 'low' ? ' is-low' : '') + (isSel ? ' is-selected' : '') + '">' + inner + '</button></div>';
    }

    function drawerHtml() {
      if (!selected) return '';
      var e = entryFor(selected);
      var head = function (tierLabel, tier) {
        return '<div class="pfc-drawer-header"><div class="pfc-drawer-heading-group"><h3 class="pfc-drawer-title">' +
          WEEKDAYS_FULL[selected.getDay()] + ', ' + MONTHS_SHORT[selected.getMonth()] + ' ' + selected.getDate() + '</h3>' +
          (tierLabel ? '<span class="pfc-drawer-sep" aria-hidden="true">·</span><span class="pfc-drawer-status is-' + tier + '"><span class="pfc-drawer-status-dot"></span><span>' + tierLabel + '</span></span>' : '') +
          '</div><button type="button" class="pfc-drawer-close" data-close aria-label="Close day forecast details">' + CLOSE_X + '</button></div>';
      };
      if (!e) {
        return '<section class="pfc-drawer" aria-label="Selected day solar generation details">' + head('', 'normal') + '<p class="pfc-empty">No forecast is available for this day yet.</p></section>';
      }
      var tier = e.tier || 'normal';
      var tierLabel = tier === 'high' ? 'Peak output' : tier === 'low' ? 'Reduced output' : 'Baseline output';
      var maxKw = Math.max.apply(null, e.hourly.map(function (h) { return h.kw; }).concat([0.1]));
      var bars = e.hourly.map(function (s, i) {
        var h = Math.max(14, Math.round((s.kw / maxKw) * 100));
        return '<div class="pfc-bar-col" data-hour="' + i + '" tabindex="0" role="img" aria-label="' + esc(s.hour + ': ' + s.kw.toFixed(2) + ' kW') + '"><div class="pfc-bar-track"><div style="height:' + h + '%" class="pfc-bar-fill is-' + tier + '"></div></div><span class="pfc-bar-hour">' + esc(s.hour) + '</span></div>';
      }).join('');
      return '<section class="pfc-drawer" aria-label="Selected day solar generation details">' + head(tierLabel, tier) +
        '<div class="pfc-metrics-grid">' +
        '<div class="pfc-metric-cell"><div class="pfc-metric-label">Predicted yield</div><div class="pfc-metric-value is-' + tier + '">' + (e.kwh == null ? '—' : e.kwh.toFixed(1) + ' <span class="pfc-metric-unit">' + esc(o.unit) + '</span>') + '</div></div>' +
        '<div class="pfc-metric-cell"><div class="pfc-metric-label">Peak sun</div><div class="pfc-metric-value">' + (e.peakSunHours == null ? '—' : esc(e.peakSunHours) + ' <span class="pfc-metric-unit">hrs</span>') + '</div></div>' +
        '<div class="pfc-metric-cell"><div class="pfc-metric-label">Weather</div><div class="pfc-metric-value">' + esc(e.weather) + '</div></div>' +
        (e.actualKwh == null ? '' : '<div class="pfc-metric-cell"><div class="pfc-metric-label">Actual generation</div><div class="pfc-metric-value">' + Number(e.actualKwh).toFixed(1) + ' <span class="pfc-metric-unit">' + esc(o.unit) + '</span></div></div>') +
        (e.deviationPct == null ? '' : '<div class="pfc-metric-cell"><div class="pfc-metric-label">Deviation</div><div class="pfc-metric-value">' + Number(e.deviationPct).toFixed(1) + '%</div></div>') + '</div>' +
        (e.hourly.length ? '<div class="pfc-curve-section"><div class="pfc-curve-header"><span>Stored hourly breakdown</span><span class="pfc-curve-readout" data-readout>Observed record</span></div><div class="pfc-curve-box">' + bars + '</div></div>' : '<p class="pfc-empty">No hourly breakdown is stored for this date.</p>') +
        (e.tip ? '<p class="pfc-drawer-tip">' + esc(e.tip) + '</p>' : '') + '</section>';
    }

    function render() {
      var y = cursor.getFullYear(), m = cursor.getMonth();
      var canPrev = monthIdx(cursor) - 1 >= minIdx, canNext = monthIdx(cursor) + 1 <= maxIdx;
      root.classList.add('power-forecast-card');
      root.style.setProperty('--px', Math.max(2, o.pixelStep) + 'px');
      root.innerHTML =
        '<div class="pfc-card-shadow"><div class="pfc-frame-outer"><div class="pfc-frame-inner">' +
        '<header class="pfc-header"><div><h2 class="pfc-title">' + esc(o.title) + '</h2><p class="pfc-subtitle">' + esc(o.subtitle) + '</p></div>' + EMBLEM + '</header>' +
        '<div class="pfc-body"><div class="pfc-nav">' +
        '<button type="button" class="pfc-nav-btn" data-nav="-1" aria-label="Previous month"' + (canPrev ? '' : ' disabled') + '>' + chevron('left') + '</button>' +
        '<span class="pfc-month-label" aria-live="polite">' + MONTHS[m] + ' ' + y + '</span>' +
        '<button type="button" class="pfc-nav-btn" data-nav="1" aria-label="Next month"' + (canNext ? '' : ' disabled') + '>' + chevron('right') + '</button></div>' +
        '<div class="pfc-weekdays" aria-hidden="true">' + WEEKDAYS_SHORT.map(function (d) { return '<div class="pfc-weekday">' + d + '</div>'; }).join('') + '</div>' +
        '<div class="pfc-grid" role="group" aria-label="' + MONTHS[m] + ' ' + y + ' forecast days">' + buildMondayGrid(y, m).map(cellHtml).join('') + '</div></div>' +
        '<footer class="pfc-footer"><div class="pfc-legend" aria-label="Generation level legend">' +
        '<span class="pfc-legend-item"><span class="pfc-legend-dot is-high"></span><span>High</span></span>' +
        '<span class="pfc-legend-item"><span class="pfc-legend-dot is-low"></span><span>Low</span></span></div>' +
        '<div class="pfc-yield-pill">Est. 7-Day Yield: <strong>' + sevenDay() + (sevenDay() === '—' ? '' : ' ' + esc(o.unit)) + '</strong></div></footer>' +
        (live && !Object.keys(map).length ? '<p class="pfc-note">No saved records for this month yet.</p>' : '') +
        drawerHtml() + '</div></div></div></div>';
      if (focusKey) {
        var b = root.querySelector('[data-date="' + focusKey + '"]');
        if (b) b.focus({ preventScroll: true });
        focusKey = null;
      }
    }

    function emit(date) {
      var f = date ? entryFor(date) : undefined;
      if (typeof o.onSelectDate === 'function') o.onSelectDate(date, f || undefined);
      root.dispatchEvent(new CustomEvent('pfc:select', { bubbles: true, detail: { date: date, forecast: f || null } }));
    }
    function select(date, keepFocus) {
      var same = selected && date && isoKey(selected) === isoKey(date);
      selected = same ? null : date;
      hoveredHour = null;
      if (keepFocus && date) focusKey = isoKey(date);
      render(); emit(selected);
    }
    function closeDrawer() { var k = selected && isoKey(selected); selected = null; focusKey = k; render(); emit(null); }

    root.addEventListener('click', function (e) {
      var nav = e.target.closest('[data-nav]');
      if (nav && !nav.disabled) {
        cursor = new Date(cursor.getFullYear(), cursor.getMonth() + (+nav.getAttribute('data-nav')), 1);
        selected = null; render(); emit(null); return;
      }
      if (e.target.closest('[data-close]')) { closeDrawer(); return; }
      var cell = e.target.closest('[data-date]');
      if (cell) { select(parseIso(cell.getAttribute('data-date')), true); return; }
      var bar = e.target.closest('[data-hour]');
      if (bar) showHour(+bar.getAttribute('data-hour'));
    });
    function showHour(i) {
      var e = selected && entryFor(selected); if (!e) return;
      hoveredHour = i;
      var ro = root.querySelector('[data-readout]');
      if (ro) ro.textContent = e.hourly[i].hour + ' · ' + e.hourly[i].kw.toFixed(2) + ' kW';
      [].forEach.call(root.querySelectorAll('.pfc-bar-col'), function (c) { c.classList.toggle('is-hovered', +c.getAttribute('data-hour') === i); });
    }
    function clearHour() {
      var e = selected && entryFor(selected); if (!e) return;
      hoveredHour = null;
      var ro = root.querySelector('[data-readout]'); if (ro) ro.textContent = 'Peak window ' + e.peakWindow;
      [].forEach.call(root.querySelectorAll('.pfc-bar-col'), function (c) { c.classList.remove('is-hovered'); });
    }
    root.addEventListener('mouseover', function (e) { var b = e.target.closest('[data-hour]'); if (b) showHour(+b.getAttribute('data-hour')); });
    root.addEventListener('mouseout', function (e) { if (e.target.closest('.pfc-curve-box') && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.pfc-curve-box'))) clearHour(); });
    root.addEventListener('focusin', function (e) { var b = e.target.closest && e.target.closest('[data-hour]'); if (b) showHour(+b.getAttribute('data-hour')); });
    root.addEventListener('focusout', function (e) { if (e.target.closest && e.target.closest('[data-hour]')) clearHour(); });

    /* Keyboard handling is scoped to the card (NOT window), so page scrolling elsewhere is never hijacked. */
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && selected) { e.preventDefault(); closeDrawer(); return; }
      if (!selected || e.target.closest('[data-hour]')) return;
      var d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key];
      if (!d) return;
      e.preventDefault();
      var next = new Date(selected.getFullYear(), selected.getMonth(), selected.getDate() + d);
      if (monthIdx(next) < minIdx || monthIdx(next) > maxIdx) return;
      selected = next; hoveredHour = null; focusKey = isoKey(next);
      cursor = new Date(next.getFullYear(), next.getMonth(), 1);
      render(); emit(next);
    });

    render();
    return {
      /* Replace the calendar records with backend-sourced data. */
      setForecasts: function (list) { records = Array.isArray(list) ? list : []; live = true; indexRecords(); render(); },
      setMonth: function (d) { cursor = new Date(d.getFullYear(), d.getMonth(), 1); selected = null; render(); },
      getMonth: function () { return new Date(cursor.getFullYear(), cursor.getMonth(), 1); },
      destroy: function () { root.innerHTML = ''; }
    };
  }

  function mountAll() {
    [].forEach.call(document.querySelectorAll('[data-forecast-calendar]'), function (el) {
      if (!el.__pfc) el.__pfc = Calendar(el, {});
    });
  }
  window.SolaRizzForecast = { mount: function (el, opts) { el.__pfc = Calendar(el, opts); return el.__pfc; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll); else mountAll();
})();
