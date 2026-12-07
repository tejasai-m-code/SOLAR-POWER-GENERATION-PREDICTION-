/* SolaRizz V5: reliable right-edge pixel-sun scrollbar, no extra libraries. */
(function () {
  const indicator = document.getElementById("scroll-indicator");
  const track = document.getElementById("sun-track");
  const sun = document.getElementById("sun-sprite");
  const hitArea = indicator ? indicator.querySelector(".sun-track-hit") : null;
  if (!indicator || !track || !sun) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let dots = [];
  let startY = 0;
  let trackLength = 1;
  let currentY = 0;
  let targetY = 0;
  let frameId = null;
  let dragging = false;
  let pointerId = null;
  let grabOffset = 0;
  let resizeFrame = null;

  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function root() { return document.scrollingElement || document.documentElement; }
  function maxScroll() { return Math.max(0, root().scrollHeight - root().clientHeight); }
  function progress() { return maxScroll() ? clamp(root().scrollTop / maxScroll(), 0, 1) : 0; }

  function setAccessibleValue(value) {
    const percent = Math.round(value * 100);
    sun.setAttribute("aria-valuenow", String(percent));
    sun.setAttribute("aria-valuetext", `${percent} percent scrolled`);
  }

  function render() {
    indicator.style.setProperty("--sun-y", `${currentY}px`);
    for (const dot of dots) {
      const distance = Math.abs(dot.y - currentY);
      const inner = 16;
      const outer = 43;
      let light = 0;
      if (distance <= inner) light = 1;
      else if (distance < outer) {
        const t = (distance - inner) / (outer - inner);
        light = 1 - t * t * (3 - 2 * t);
      }
      const r = Math.round(75 + 180 * light);
      const g = Math.round(82 + 169 * light);
      const b = Math.round(96 + 138 * light);
      dot.element.style.backgroundColor = `rgba(${r},${g},${b},${(0.36 + 0.57 * light).toFixed(2)})`;
    }
  }

  function stopFrame() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
  }

  function animate() {
    frameId = null;
    currentY += (targetY - currentY) * 0.28;
    if (Math.abs(targetY - currentY) < 0.3) currentY = targetY;
    render();
    if (currentY !== targetY) frameId = requestAnimationFrame(animate);
  }

  function updateFromDocument() {
    const hasScroll = maxScroll() > 0;
    indicator.classList.toggle("is-hidden", !hasScroll);
    sun.tabIndex = hasScroll ? 0 : -1;
    if (!hasScroll) { stopFrame(); return; }
    const fraction = progress();
    setAccessibleValue(fraction);
    targetY = startY + fraction * trackLength;
    if (dragging || reducedMotion.matches) {
      stopFrame();
      currentY = targetY;
      render();
    } else if (frameId === null && Math.abs(targetY - currentY) > 0.3) {
      frameId = requestAnimationFrame(animate);
    }
  }

  function scrollToY(position) {
    const fraction = clamp((position - startY) / trackLength, 0, 1);
    stopFrame();
    currentY = targetY = startY + fraction * trackLength;
    render();
    setAccessibleValue(fraction);
    // Disable CSS smooth scrolling while dragging so the page follows the pointer.
    const page = root();
    const previous = page.style.scrollBehavior;
    page.style.scrollBehavior = "auto";
    window.scrollTo(0, fraction * maxScroll());
    page.style.scrollBehavior = previous;
  }

  function beginDrag(event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (maxScroll() === 0) return;
    dragging = true;
    pointerId = event.pointerId;
    grabOffset = event.clientY - currentY;
    stopFrame();
    indicator.classList.add("is-dragging");
    sun.setPointerCapture(pointerId);
    event.preventDefault();
  }
  function moveDrag(event) {
    if (!dragging || event.pointerId !== pointerId) return;
    scrollToY(event.clientY - grabOffset);
    event.preventDefault();
  }
  function finishDrag(event) {
    if (!dragging || event.pointerId !== pointerId) return;
    dragging = false;
    pointerId = null;
    indicator.classList.remove("is-dragging");
    if (sun.hasPointerCapture(event.pointerId)) sun.releasePointerCapture(event.pointerId);
    updateFromDocument();
  }
  function onKeyboard(event) {
    const max = maxScroll();
    if (!max) return;
    let y = root().scrollTop;
    if (event.key === "ArrowDown") y += 60;
    else if (event.key === "ArrowUp") y -= 60;
    else if (event.key === "PageDown") y += innerHeight;
    else if (event.key === "PageUp") y -= innerHeight;
    else if (event.key === "Home") y = 0;
    else if (event.key === "End") y = max;
    else return;
    event.preventDefault();
    scrollToY(startY + clamp(y / max, 0, 1) * trackLength);
  }

  function rebuild() {
    stopFrame();
    const viewportHeight = innerHeight;
    const sunSize = parseFloat(getComputedStyle(sun).width) || 38;
    startY = Math.max(sunSize / 2 + 8, viewportHeight * 0.095);
    trackLength = Math.max(1, viewportHeight - 2 * startY);
    const count = Math.max(2, Math.round(trackLength / 9) + 1);
    const fragment = document.createDocumentFragment();
    dots = [];
    for (let i = 0; i < count; i++) {
      const element = document.createElement("span");
      element.className = "sun-dot";
      const y = startY + i * trackLength / (count - 1);
      element.style.top = `${y}px`;
      fragment.appendChild(element);
      dots.push({ element, y });
    }
    track.replaceChildren(fragment);
    currentY = targetY = startY + progress() * trackLength;
    render();
    updateFromDocument();
  }

  function scheduleRebuild() {
    if (resizeFrame !== null) cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(function () { resizeFrame = null; rebuild(); });
  }

  sun.addEventListener("pointerdown", beginDrag);
  sun.addEventListener("pointermove", moveDrag);
  sun.addEventListener("pointerup", finishDrag);
  sun.addEventListener("pointercancel", finishDrag);
  sun.addEventListener("lostpointercapture", function () {
    dragging = false;
    pointerId = null;
    indicator.classList.remove("is-dragging");
    updateFromDocument();
  });
  sun.addEventListener("keydown", onKeyboard);
  if (hitArea) hitArea.addEventListener("pointerdown", function (event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    scrollToY(event.clientY);
  });
  window.addEventListener("scroll", updateFromDocument, { passive: true });
  window.addEventListener("resize", scheduleRebuild, { passive: true });
  window.addEventListener("pageshow", scheduleRebuild);
  window.addEventListener("load", scheduleRebuild);
  reducedMotion.addEventListener("change", updateFromDocument);
  if ("ResizeObserver" in window) new ResizeObserver(updateFromDocument).observe(document.body);
  rebuild();
})();
