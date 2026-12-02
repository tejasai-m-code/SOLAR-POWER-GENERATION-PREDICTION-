/* Navigation */
const header = document.getElementById("site-header");
const menuButton = document.getElementById("menu-toggle");
const mobileMenu = document.getElementById("mobile-menu");

function updateHeader() {
  header.dataset.scrolled = window.scrollY > 24 ? "true" : "false";
}
function closeMenu() {
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Open navigation");
  mobileMenu.hidden = true;
}
menuButton.addEventListener("click", function () {
  const isOpen = menuButton.getAttribute("aria-expanded") === "true";
  menuButton.setAttribute("aria-expanded", String(!isOpen));
  menuButton.setAttribute("aria-label", isOpen ? "Open navigation" : "Close navigation");
  mobileMenu.hidden = isOpen;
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
  if (!header.contains(event.target) && !mobileMenu.hidden) closeMenu();
});
window.addEventListener("scroll", updateHeader, { passive: true });
window.addEventListener("pageshow", updateHeader);
window.addEventListener("resize", function () {
  if (window.innerWidth > 900) closeMenu();
});
updateHeader();

/* Hero video */
const heroVideo = document.querySelector(".hero-video");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
function updateHeroVideo() {
  if (reducedMotion.matches) {
    heroVideo.pause();
  } else {
    heroVideo.play().catch(function () {
      heroVideo.style.display = "none";
      document.querySelector(".hero-static").style.display = "block";
    });
  }
}
reducedMotion.addEventListener("change", updateHeroVideo);
updateHeroVideo();

/* Frontend-only form validation: never fabricate a model result */
const predictionForm = document.getElementById("prediction-form");
const formFeedback = document.getElementById("form-feedback");
const integerFields = ["Hour", "Month", "DayOfYear"];
const fieldRanges = {
  ALLSKY_SFC_SW_DWN: [0, Infinity], RH2M: [0, 100], WS10M: [0, Infinity],
  Hour: [0, 23], Month: [1, 12], DayOfYear: [1, 366]
};
predictionForm.addEventListener("submit", function (event) {
  event.preventDefault();
  let invalidCount = 0;
  predictionForm.querySelectorAll("input").forEach(function (input) {
    const value = input.value.trim();
    const number = Number(value);
    const range = fieldRanges[input.name];
    const invalid = value === "" || !Number.isFinite(number) ||
      (range && (number < range[0] || number > range[1])) ||
      (integerFields.includes(input.name) && !Number.isInteger(number));
    input.classList.toggle("invalid", Boolean(invalid));
    input.setAttribute("aria-invalid", String(Boolean(invalid)));
    if (invalid) invalidCount++;
  });
  if (invalidCount) {
    formFeedback.textContent = `Please correct ${invalidCount} highlighted input${invalidCount > 1 ? "s" : ""}.`;
    formFeedback.classList.add("is-error");
  } else {
    formFeedback.textContent = "All eight inputs are valid. Live predictions will be available after FastAPI integration.";
    formFeedback.classList.remove("is-error");
  }
});

/* Footer year */
document.getElementById("current-year").textContent = new Date().getFullYear();
