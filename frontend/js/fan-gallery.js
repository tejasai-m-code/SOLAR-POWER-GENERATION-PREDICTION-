/*
 * Pixelated Fan Gallery — vanilla JavaScript adaptation of the supplied
 * fan-gallery.tsx / fan-layout.ts / fan-motion.ts / fan-playback.ts /
 * viewport-playback.ts reference implementation.
 *
 * CARD CONTENT EDITING:
 * Change only FAN_GALLERY_ITEMS below. Each item supports:
 *   title, stat, badge, artBg, alt, art, src, href
 * - `art` selects one of the neutral placeholder illustrations below.
 * - Set `src` to an image path when final artwork is ready.
 * - Set `href` when a card should navigate somewhere.
 */
(function () {
  "use strict";

  const FAN_GALLERY_ITEMS = [
    {
      title: "Solar prediction",
      stat: "Estimate rooftop generation from weather and system conditions",
      alt: "Pixel-art rooftop solar panels beneath a bright sun",
      artBg: "#FCE9A8",
      src: "assets/cards/feature-solar-prediction.svg",
      href: "dashboard.html#dashboard-form"
    },
    {
      title: "Performance insights",
      stat: "Compare expected and observed generation to investigate deviations",
      alt: "Pixel-art performance chart comparing two solar generation lines",
      artBg: "#DDECE7",
      src: "assets/cards/feature-performance-insights.svg",
      href: "dashboard.html#analysis-title"
    },
    {
      title: "Energy consumption",
      stat: "Review household electricity use and consumption history",
      alt: "Pixel-art home with an electricity meter and energy bolt",
      artBg: "#E5ECF7",
      src: "assets/cards/feature-energy-consumption.svg",
      href: "dashboard.html#ha-consumption-form"
    },
    {
      title: "Bill estimator",
      stat: "Estimate household electricity costs using available tariff information",
      alt: "Pixel-art electricity bill and calculator",
      artBg: "#F7E9C9",
      src: "assets/cards/feature-bill-estimator.svg",
      href: "dashboard.html#ha-bill-form"
    },
    {
      title: "Solar calendar",
      stat: "Explore saved solar predictions, generation and energy activity by date",
      alt: "Pixel-art calendar with a sun marking a selected date",
      artBg: "#DDE8F5",
      src: "assets/cards/feature-solar-calendar.svg",
      href: "dashboard.html#solar-calendar"
    }
  ];

  const PLACEHOLDER_ART = {
    sun: '<svg viewBox="0 0 180 180" aria-hidden="true" shape-rendering="crispEdges"><g fill="#EFB83F"><rect x="82" y="48" width="16" height="84"/><rect x="48" y="82" width="84" height="16"/><rect x="58" y="58" width="16" height="16"/><rect x="106" y="58" width="16" height="16"/><rect x="58" y="106" width="16" height="16"/><rect x="106" y="106" width="16" height="16"/></g><g fill="#65AEDD"><rect x="18" y="128" width="22" height="38"/><rect x="48" y="112" width="22" height="54"/><rect x="110" y="118" width="22" height="48"/><rect x="140" y="96" width="22" height="70"/></g></svg>',
    grid: '<svg viewBox="0 0 180 180" aria-hidden="true" shape-rendering="crispEdges"><g fill="#79AFCB"><rect x="24" y="26" width="46" height="46"/><rect x="78" y="26" width="30" height="46"/><rect x="116" y="26" width="40" height="46"/><rect x="24" y="80" width="30" height="46"/><rect x="62" y="80" width="46" height="46"/><rect x="116" y="80" width="40" height="46"/></g><g fill="#F0BE53"><rect x="78" y="134" width="30" height="22"/><rect x="116" y="134" width="40" height="22"/><rect x="24" y="134" width="46" height="22"/></g></svg>',
    steps: '<svg viewBox="0 0 180 180" aria-hidden="true" shape-rendering="crispEdges"><g fill="#69A6A0"><rect x="24" y="112" width="28" height="42"/><rect x="56" y="88" width="28" height="66"/><rect x="88" y="64" width="28" height="90"/><rect x="120" y="40" width="28" height="114"/></g><g fill="#F0BD4D"><rect x="24" y="96" width="28" height="10"/><rect x="56" y="72" width="28" height="10"/><rect x="88" y="48" width="28" height="10"/><rect x="120" y="24" width="28" height="10"/></g></svg>',
    bars: '<svg viewBox="0 0 180 180" aria-hidden="true" shape-rendering="crispEdges"><path d="M24 146H156" stroke="#648B7E" stroke-width="6"/><g fill="#72A9A1"><rect x="30" y="102" width="22" height="44"/><rect x="64" y="78" width="22" height="68"/><rect x="98" y="92" width="22" height="54"/><rect x="132" y="48" width="22" height="98"/></g><g fill="#F0BD4D"><rect x="30" y="90" width="22" height="8"/><rect x="64" y="66" width="22" height="8"/><rect x="98" y="80" width="22" height="8"/><rect x="132" y="36" width="22" height="8"/></g></svg>',
    pixels: '<svg viewBox="0 0 180 180" aria-hidden="true" shape-rendering="crispEdges"><g fill="#5699C9"><rect x="26" y="42" width="28" height="28"/><rect x="60" y="42" width="28" height="28"/><rect x="94" y="42" width="28" height="28"/><rect x="128" y="42" width="28" height="28"/><rect x="43" y="76" width="28" height="28"/><rect x="77" y="76" width="28" height="28"/><rect x="111" y="76" width="28" height="28"/><rect x="60" y="110" width="28" height="28"/><rect x="94" y="110" width="28" height="28"/></g><g fill="#F0BD4D"><rect x="77" y="8" width="28" height="22"/><rect x="77" y="144" width="28" height="22"/></g></svg>'
  };

  const DEFAULTS = {
    cardWidth: 200,
    aspectRatio: 0.78,
    spacing: 0.84,
    curve: 0.14,
    tilt: 13.5,
    lift: 38,
    spread: 0.18,
    stackFrom: "left",
    pixelStep: 3,
    speed: 0.7,
    stagger: 0.09,
    bounce: 0.35,
    hoverSpeed: 0.28
  };

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const radians = Math.PI / 180;

  function createElement(tag, className, parent) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (parent) parent.appendChild(element);
    return element;
  }

  function createCard(item, index) {
    const card = item.href ? createElement("a", "fan-gallery-card") : createElement("button", "fan-gallery-card");
    if (item.href) {
      card.href = item.href;
    } else {
      card.type = "button";
    }

    const accessibleName = item.alt || item.title || ("Feature " + (index + 1));
    card.setAttribute("aria-label", accessibleName);
    card.dataset.cardIndex = String(index);

    const shell = createElement("div", "fan-card-shell", card);
    const surface = createElement("div", "fan-card-surface", shell);
    const hasMeta = Boolean(item.title || item.stat || item.badge);
    const media = createElement("div", "fan-card-media " + (hasMeta ? "has-meta" : "is-full"), surface);
    if (item.artBg) media.style.backgroundColor = item.artBg;

    if (item.src) {
      const image = createElement("img", "", media);
      image.src = item.src;
      image.alt = item.alt || "";
      image.draggable = false;
      image.loading = "lazy";
      image.decoding = "async";
    } else {
      media.innerHTML = PLACEHOLDER_ART[item.art] || PLACEHOLDER_ART.pixels;
    }

    if (hasMeta) {
      const meta = createElement("div", "fan-card-meta", surface);
      if (item.title) {
        const title = createElement("h3", "fan-card-title", meta);
        title.textContent = item.title;
      }
      if (item.badge) {
        const badge = createElement("span", "fan-card-badge", meta);
        badge.textContent = item.badge;
      } else if (item.stat) {
        const stat = createElement("p", "fan-card-stat", meta);
        stat.textContent = item.stat;
      }
    }
    return card;
  }

  function restPose(index, count, options) {
    const width = options.cardWidth;
    const height = width / options.aspectRatio;
    const middle = (count - 1) / 2;
    const offset = index - middle;
    const share = offset / Math.max(1, middle);
    return {
      x: offset * Math.max(0, options.spacing) * width,
      y: Math.max(0, options.curve) * height * share * share,
      rotation: options.tilt * share
    };
  }

  function extents(rotation, width, height) {
    const cosine = Math.abs(Math.cos(rotation * radians));
    const sine = Math.abs(Math.sin(rotation * radians));
    return {
      x: (cosine * width + sine * height) / 2,
      y: (sine * width + cosine * height) / 2
    };
  }

  function fanLayout(availableWidth, count, input) {
    const width = Math.max(40, input.cardWidth);
    const aspectRatio = clamp(input.aspectRatio, 0.3, 3);
    const height = width / aspectRatio;
    const padding = 16;
    const available = Math.max(1, availableWidth - padding * 2);
    const middle = (count - 1) / 2;
    const requested = Math.max(0, input.spacing);
    let spacing = requested;

    for (let index = 0; index < count; index++) {
      const offset = Math.abs(index - middle);
      if (!offset) continue;
      const edge = extents(input.tilt * ((index - middle) / Math.max(1, middle)), width, height).x;
      spacing = Math.min(spacing, (available / 2 - edge) / (offset * width));
    }
    spacing = clamp(spacing, requested * 0.4, requested);

    const options = Object.assign({}, input, { cardWidth: width, aspectRatio, spacing });
    let half = 1;
    let top = 0;
    let restTop = Infinity;
    let bottom = 0;

    for (let index = 0; index < count; index++) {
      const pose = restPose(index, count, options);
      const extent = extents(pose.rotation, width, height);
      half = Math.max(half, Math.abs(pose.x) + extent.x);
      restTop = Math.min(restTop, pose.y - extent.y);
      top = Math.min(top, pose.y - extent.y, pose.y - options.lift - height / 2);
      bottom = Math.max(bottom, pose.y + extent.y);
    }
    if (!count) restTop = 0;
    const fit = Math.min(1, available / (half * 2));
    return {
      fit,
      width: width * fit,
      height: height * fit,
      originX: availableWidth / 2,
      originY: -top * fit + padding,
      stageHeight: (bottom - top) * fit + padding * 2,
      bandTop: padding + (restTop - top) * fit,
      bandBottom: padding + (bottom - top) * fit,
      spacing,
      options
    };
  }

  function fanSettleTime(speed, bounce) {
    const zeta = 1 - 0.68 * clamp(bounce, 0, 1);
    const omega = 6.6 / Math.max(0.05, speed);
    const tolerance = 1e-3;
    if (zeta >= 0.999) {
      let time = Math.log(1 / tolerance) / omega;
      for (let index = 0; index < 8; index++) {
        time = (Math.log(1 + omega * time) + Math.log(1 / tolerance)) / omega;
      }
      return time;
    }
    return Math.log(1 / (tolerance * Math.sqrt(1 - zeta * zeta))) / (zeta * omega);
  }

  function fanSpring(time, speed, bounce) {
    if (time <= 0) return 0;
    const zeta = 1 - 0.68 * clamp(bounce, 0, 1);
    const omega = 6.6 / Math.max(0.05, speed);
    if (zeta >= 0.999) {
      return 1 - (1 + omega * time) * Math.exp(-omega * time);
    }
    const damped = omega * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * omega * time) *
      (Math.cos(damped * time) + ((zeta * omega) / damped) * Math.sin(damped * time));
  }

  function follow(state, target, omega, dt) {
    const decay = Math.exp(-omega * dt);
    const change = state.x - target;
    const lag = (state.v + omega * change) * dt;
    state.x = target + (change + lag) * decay;
    state.v = (state.v - omega * lag) * decay;
  }

  function initialiseGallery(root) {
    const stage = root.querySelector(".fan-gallery-stage");
    if (!stage) return;

    const items = FAN_GALLERY_ITEMS;
    const cards = items.map(createCard);
    stage.replaceChildren.apply(stage, cards);
    if (!cards.length) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const options = Object.assign({}, DEFAULTS, {
      entrance: root.dataset.entrance || "stack",
      trigger: root.dataset.trigger || "scroll",
      viewportStart: Number(root.dataset.viewportStart || 75),
      once: root.dataset.once !== "false",
      stackFrom: root.dataset.stackFrom === "right" ? "right" : "left"
    });

    const count = cards.length;
    const cardOffsets = cards.map(() => ({
      x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, r: { x: 0, v: 0 },
      tx: 0, ty: 0, tr: 0
    }));
    let layout = null;
    let active = -1;
    let state = "idle";
    let played = false;
    let animationFrame = 0;
    let lastFrame = 0;
    let startTime = 0;
    let hoverFrame = 0;
    let hoverLast = 0;
    let resizeObserver = null;
    let intersectionObserver = null;

    const setState = next => {
      state = next;
      root.dataset.state = next;
    };

    function retarget() {
      for (let index = 0; index < count; index++) {
        const rest = restPose(index, count, layout.options);
        const target = Object.assign({}, rest);
        if (active >= 0) {
          const shift = (layout.options.spread + (1 - layout.options.spacing) * 0.5) * layout.options.cardWidth;
          if (index === active) {
            target.y -= layout.options.lift;
            target.rotation = 0;
          } else {
            target.x += index > active ? shift : -shift;
          }
        }
        const offset = cardOffsets[index];
        offset.tx = (target.x - rest.x) * layout.fit;
        offset.ty = (target.y - rest.y) * layout.fit;
        offset.tr = target.rotation - rest.rotation;
      }
    }

    function snapOffsets() {
      cardOffsets.forEach(offset => {
        offset.x.x = offset.tx;
        offset.y.x = offset.ty;
        offset.r.x = offset.tr;
        offset.x.v = offset.y.v = offset.r.v = 0;
      });
    }

    function measure() {
      /* Responsive card sizing keeps the five-card fan legible on tablet/mobile. */
      if (stage.clientWidth <= 650) {
        Object.assign(options, { cardWidth: 148, spacing: 0.42, tilt: 7, lift: 26 });
      } else if (stage.clientWidth <= 900) {
        Object.assign(options, { cardWidth: 176, spacing: 0.58, tilt: 10, lift: 32 });
      } else {
        Object.assign(options, { cardWidth: DEFAULTS.cardWidth, spacing: DEFAULTS.spacing, tilt: DEFAULTS.tilt, lift: DEFAULTS.lift });
      }
      layout = fanLayout(stage.clientWidth, count, options);
      stage.style.height = layout.stageHeight + "px";
      root.style.setProperty("--px", Math.max(2, Math.round(options.pixelStep * layout.fit)) + "px");
      cards.forEach(card => {
        card.style.width = layout.width + "px";
        card.style.height = layout.height + "px";
      });
      retarget();
      if (reduced.matches || state === "finished") snapOffsets();
      if (state === "finished") renderSettled();
      else renderEntranceProgress(0);
      root.dataset.ready = "true";
    }

    function polar(x, y) {
      const pivot = layout.height * 3.2;
      return {
        angle: Math.atan2(x, pivot - y) / radians,
        reach: Math.hypot(x, pivot - y)
      };
    }

    function fromPolar(angle, reach) {
      const pivot = layout.height * 3.2;
      return {
        x: Math.sin(angle * radians) * reach,
        y: pivot - Math.cos(angle * radians) * reach
      };
    }

    function entrancePose(index, progress, carried) {
      const rest = restPose(index, count, layout.options);
      const fit = layout.fit;
      let x = rest.x * fit;
      let y = rest.y * fit;
      let rotation = rest.rotation;
      let rotateY = 0;
      let opacity = 1;
      const p = progress;
      const height = layout.height;
      const side = options.stackFrom === "right" ? 1 : -1;

      if (options.entrance === "stack") {
        const end = polar(x, y);
        const position = fromPolar(end.angle * p, end.reach);
        x = position.x;
        y = position.y;
        rotation *= p;
      } else if (options.entrance === "deal") {
        const startX = side * (layout.originX + layout.width * 1.2);
        const startY = layout.stageHeight - layout.originY + height * 0.4;
        const controlX = (startX + x) / 2;
        const controlY = Math.min(startY, y) - height * 0.9;
        const inverse = 1 - p;
        x = inverse * inverse * startX + 2 * inverse * p * controlX + p * p * x;
        y = inverse * inverse * startY + 2 * inverse * p * controlY + p * p * y;
        rotation = side * -75 + (rotation - side * -75) * p;
      } else if (options.entrance === "circular" || options.entrance === "deck") {
        const start = side * 100;
        const end = polar(x, y);
        let angle;
        if (options.entrance === "circular") {
          angle = start + (end.angle - start) * p;
        } else {
          const lead = options.stackFrom === "right" ? count - 1 : 0;
          const leadPose = restPose(lead, count, layout.options);
          const leadAngle = polar(leadPose.x * fit, leadPose.y * fit).angle;
          const open = clamp((p - 0.55) / 0.45, 0, 1);
          const unfold = open * open * (3 - 2 * open);
          angle = start + (leadAngle - start) * carried + (end.angle - leadAngle) * unfold;
        }
        const position = fromPolar(angle, end.reach);
        x = position.x;
        y = position.y;
        rotation += angle - end.angle;
      } else if (options.entrance === "rise") {
        const startY = layout.stageHeight - layout.originY + height * 0.9;
        const wobble = ((index * 37) % 11) - 5;
        y = startY + (y - startY) * p;
        rotation += wobble * 4 * (1 - p);
      } else if (options.entrance === "flip") {
        rotateY = 90 * (1 - p);
        opacity = clamp(p * 3, 0, 1);
      }

      const offset = cardOffsets[index];
      return {
        x: x + offset.x.x,
        y: y + offset.y.x,
        rotation: rotation + offset.r.x,
        rotateY,
        opacity
      };
    }

    function writeCard(index, pose) {
      const card = cards[index];
      const left = layout.originX + pose.x - layout.width / 2;
      const top = layout.originY + pose.y - layout.height / 2;
      const transform =
        "translate(" + left.toFixed(2) + "px," + top.toFixed(2) + "px) rotate(" + pose.rotation.toFixed(3) + "deg)" +
        (pose.rotateY ? " perspective(1400px) rotateY(" + pose.rotateY.toFixed(2) + "deg)" : "");
      card.style.transform = transform;
      card.style.zIndex = String(1 + (options.stackFrom === "right" ? index : count - 1 - index) + (index === active ? count : 0));
      card.style.opacity = String(clamp(pose.opacity, 0, 1));
    }

    function renderEntranceProgress(elapsed) {
      const carried = fanSpring(elapsed, options.speed, options.bounce);
      cards.forEach((card, index) => {
        const delay = index * options.stagger;
        const progress = fanSpring(elapsed - delay, options.speed, options.bounce);
        writeCard(index, entrancePose(index, progress, carried));
      });
    }

    function renderSettled() {
      cards.forEach((card, index) => {
        const rest = restPose(index, count, layout.options);
        const offset = cardOffsets[index];
        writeCard(index, {
          x: rest.x * layout.fit + offset.x.x,
          y: rest.y * layout.fit + offset.y.x,
          rotation: rest.rotation + offset.r.x,
          rotateY: 0,
          opacity: 1
        });
      });
    }

    function finish() {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      lastFrame = 0;
      setState("finished");
      root.classList.remove("is-animating");
      stage.classList.remove("is-moving");
      retarget();
      if (reduced.matches) snapOffsets();
      renderSettled();
    }

    function play() {
      if (played && options.once) return;
      played = true;
      if (!layout) measure();
      if (reduced.matches) {
        active = -1;
        retarget();
        snapOffsets();
        finish();
        return;
      }
      if (animationFrame) cancelAnimationFrame(animationFrame);
      setState("playing");
      startTime = performance.now();
      lastFrame = 0;
      root.classList.add("is-animating");
      stage.classList.add("is-moving");

      const duration = (count - 1) * options.stagger + fanSettleTime(options.speed, options.bounce);
      function tick(now) {
        animationFrame = 0;
        const elapsed = (now - startTime) / 1000;
        renderEntranceProgress(elapsed);
        if (elapsed >= duration) {
          finish();
          return;
        }
        lastFrame = now;
        animationFrame = requestAnimationFrame(tick);
      }
      animationFrame = requestAnimationFrame(tick);
    }

    function reset() {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      active = -1;
      cards.forEach(card => card.removeAttribute("aria-current"));
      root.classList.remove("is-active", "is-animating");
      stage.classList.remove("is-moving");
      setState("idle");
      retarget();
      snapOffsets();
      renderEntranceProgress(0);
    }

    function setActive(index) {
      if (state !== "finished") return;
      index = index < 0 ? -1 : clamp(Math.round(index), 0, count - 1);
      if (index === active) return;
      active = index;
      cards.forEach((card, cardIndex) => {
        if (cardIndex === active) card.setAttribute("aria-current", "true");
        else card.removeAttribute("aria-current");
      });
      root.classList.toggle("is-active", active >= 0);
      retarget();
      if (reduced.matches) {
        snapOffsets();
        renderSettled();
        return;
      }
      if (!hoverFrame) hoverFrame = requestAnimationFrame(hoverTick);
    }

    function hoverTick(now) {
      hoverFrame = 0;
      const dt = hoverLast ? Math.min(0.05, (now - hoverLast) / 1000) : 1 / 60;
      hoverLast = now;
      const omega = 6.6 / Math.max(0.05, options.hoverSpeed);
      let moving = false;

      cardOffsets.forEach(offset => {
        follow(offset.x, offset.tx, omega, dt);
        follow(offset.y, offset.ty, omega, dt);
        follow(offset.r, offset.tr, omega, dt);
        if (Math.abs(offset.x.x - offset.tx) > 0.02 || Math.abs(offset.x.v) > 0.05 ||
            Math.abs(offset.y.x - offset.ty) > 0.02 || Math.abs(offset.y.v) > 0.05 ||
            Math.abs(offset.r.x - offset.tr) > 0.02 || Math.abs(offset.r.v) > 0.05) {
          moving = true;
        } else {
          offset.x.x = offset.tx; offset.x.v = 0;
          offset.y.x = offset.ty; offset.y.v = 0;
          offset.r.x = offset.tr; offset.r.v = 0;
        }
      });

      renderSettled();
      if (moving) hoverFrame = requestAnimationFrame(hoverTick);
      else hoverLast = 0;
    }

    function focusPoint(clientX, clientY) {
      if (state !== "finished" || !layout) return;
      const bounds = stage.getBoundingClientRect();
      const y = clientY - bounds.top;
      const lift = active >= 0 ? options.lift * layout.fit : 0;
      if (y < layout.bandTop - lift - 8 || y > layout.bandBottom + 8) {
        setActive(-1);
        return;
      }
      let nearest = 0;
      let nearestDistance = Infinity;
      cards.forEach((card, index) => {
        const rect = card.getBoundingClientRect();
        const dx = clientX - (rect.left + rect.width / 2);
        const dy = (clientY - (rect.top + rect.height / 2)) * 0.7;
        const distance = Math.hypot(dx, dy);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearest = index;
        }
      });
      setActive(nearest);
    }

    function onKeyDown(event, index) {
      let next = -1;
      if (event.key === "ArrowRight") next = (index + 1) % count;
      else if (event.key === "ArrowLeft") next = (index - 1 + count) % count;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = count - 1;

      if (next >= 0) {
        event.preventDefault();
        cards[next].focus({ preventScroll: true });
      } else if (event.key === "Escape") {
        event.preventDefault();
        setActive(-1);
        event.currentTarget.blur();
      }
    }

    let lastTouchPoint = null;
    cards.forEach((card, index) => {
      card.addEventListener("focus", () => {
        if (lastTouchPoint) focusPoint(lastTouchPoint.x, lastTouchPoint.y);
        else setActive(index);
      });
      card.addEventListener("keydown", event => onKeyDown(event, index));
    });

    stage.addEventListener("pointerdown", event => {
      if (event.pointerType !== "touch") return;
      lastTouchPoint = { x: event.clientX, y: event.clientY };
      focusPoint(event.clientX, event.clientY);
    });
    stage.addEventListener("click", event => {
      if (!lastTouchPoint) return;
      focusPoint(lastTouchPoint.x, lastTouchPoint.y);
      lastTouchPoint = null;
    });
    stage.addEventListener("pointermove", event => {
      if (event.pointerType === "touch") return;
      focusPoint(event.clientX, event.clientY);
    });
    stage.addEventListener("pointerleave", () => {
      const focused = cards.findIndex(card => card === document.activeElement);
      setActive(focused);
    });
    root.addEventListener("focusout", event => {
      if (!root.contains(event.relatedTarget)) setActive(-1);
    });

    /* Measure before activating a trigger (manual/auto may finish immediately). */
    if (!layout) measure();
    else {
      renderEntranceProgress(0);
      root.dataset.ready = "true";
    }

    const trigger = options.trigger;
    if (trigger === "auto") {
      play();
    } else if (trigger === "hover") {
      root.addEventListener("pointerenter", play);
      root.addEventListener("focusin", play);
    } else if (trigger === "scroll") {
      if ("IntersectionObserver" in window) {
        const viewportStart = clamp(options.viewportStart, 1, 100);
        const observer = new IntersectionObserver(entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              play();
              if (options.once) observer.disconnect();
            } else if (!options.once && state === "finished") {
              reset();
            }
          });
        }, { rootMargin: "0px 0px -" + (100 - viewportStart) + "% 0px", threshold: 0 });
        observer.observe(root);
        intersectionObserver = observer;
      } else {
        play();
      }
    } else if (trigger === "manual") {
      finish();
    }

    if ("ResizeObserver" in window) {
      resizeObserver = new ResizeObserver(() => {
        const wasFinished = state === "finished";
        measure();
        if (wasFinished) finish();
      });
      resizeObserver.observe(stage);
    } else {
      window.addEventListener("resize", measure, { passive: true });
    }

    reduced.addEventListener("change", () => {
      if (reduced.matches) {
        active = -1;
        retarget();
        snapOffsets();
        finish();
      }
    });
  }

  document.querySelectorAll(".fan-gallery").forEach(initialiseGallery);
})();
