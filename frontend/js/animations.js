/* GSAP motion — simple timelines and ScrollTrigger, with a no-GSAP fallback. */
function initializeAnimations() {
  if (typeof gsap === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const heroTimeline = gsap.timeline({ defaults: { ease: "power3.out" } });
  heroTimeline.from(".hero-eyebrow", { y: 18, opacity: 0, duration: 0.6 })
    .from(".hero h1", { y: 45, opacity: 0, duration: 0.9 }, "-=0.35")
    .from(".hero-description", { y: 20, opacity: 0, duration: 0.7 }, "-=0.5")
    .from(".hero-actions", { y: 17, opacity: 0, duration: 0.6 }, "-=0.38");

  if (typeof ScrollTrigger === "undefined") return;
  gsap.registerPlugin(ScrollTrigger);
  document.querySelectorAll("[data-reveal]").forEach(function (element) {
    gsap.from(element, {
      y: 28, opacity: 0, duration: 0.75, ease: "power2.out",
      scrollTrigger: { trigger: element, start: "top 90%", once: true }
    });
  });
}
window.addEventListener("load", initializeAnimations);
