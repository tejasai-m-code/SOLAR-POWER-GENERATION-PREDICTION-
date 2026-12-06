/* Navigation */
const header = document.getElementById("site-header");
const menuButton = document.getElementById("menu-toggle");
const mobileMenu = document.getElementById("mobile-menu");

function updateHeader() {
  header.dataset.scrolled = "false";
  header.classList.toggle("over-light", window.scrollY > Math.max(0, document.querySelector(".hero").offsetHeight - 120));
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

/* Footer year */
document.getElementById("current-year").textContent = new Date().getFullYear();
