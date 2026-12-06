/* Dashboard navigation and local input feedback. API requests live in integration.js. */
(function () {
  const header = document.getElementById("site-header");
  const menuButton = document.getElementById("menu-toggle");
  const mobileMenu = document.getElementById("mobile-menu");
  const form = document.getElementById("rooftop-prediction-form");
  const feedback = document.getElementById("dashboard-form-feedback");
  const year = document.getElementById("current-year");

  function closeMenu() {
    if (!menuButton || !mobileMenu) return;
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation");
    mobileMenu.hidden = true;
  }

  if (header) {
    function updateHeader() {
      header.dataset.scrolled = window.scrollY > 12 ? "true" : "false";
      header.classList.add("over-light");
    }
    window.addEventListener("scroll", updateHeader, { passive: true });
    window.addEventListener("pageshow", updateHeader);
    updateHeader();
  }

  if (menuButton && mobileMenu) {
    menuButton.addEventListener("click", function () {
      const open = menuButton.getAttribute("aria-expanded") === "true";
      menuButton.setAttribute("aria-expanded", String(!open));
      menuButton.setAttribute("aria-label", open ? "Open navigation" : "Close navigation");
      mobileMenu.hidden = open;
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
      if (header && !header.contains(event.target) && !mobileMenu.hidden) closeMenu();
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 900) closeMenu();
    });
  }

  if (form && feedback) {
    const integerFields = new Set(["Hour", "Month", "DayOfYear"]);
    const inputs = Array.from(form.querySelectorAll("input"));

    function validateInput(input) {
      const raw = input.value.trim();
      const number = input.valueAsNumber;
      let invalid = raw === "" || !Number.isFinite(number) || !input.validity.valid;
      if (integerFields.has(input.name) && !Number.isInteger(number)) invalid = true;
      input.classList.toggle("invalid", invalid);
      input.setAttribute("aria-invalid", String(invalid));
      return !invalid;
    }

    inputs.forEach(function (input) {
      input.addEventListener("input", function () {
        if (input.value.trim() !== "") {
          validateInput(input);
          feedback.textContent = "";
          feedback.classList.remove("is-error", "is-pending");
        }
      });
    });

    form.addEventListener("reset", function () {
      window.setTimeout(function () {
        inputs.forEach(function (input) {
          input.classList.remove("invalid");
          input.setAttribute("aria-invalid", "false");
        });
        feedback.textContent = "";
        feedback.classList.remove("is-error", "is-pending");
        const resultMessage = document.getElementById("result-status-message");
        if (resultMessage) {
          resultMessage.textContent = "Enter all 11 fields to request an hourly estimate from the rooftop model.";
        }
      }, 0);
    });
  }

  if (year) year.textContent = new Date().getFullYear();
})();
