/* ==========================================================================
   Safi — motion layer
   Progressive: everything here is an enhancement over plain HTML. If the
   browser lacks IntersectionObserver, or the visitor asked for reduced
   motion, the page is simply static and complete.
   ========================================================================== */
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var raf = window.requestAnimationFrame.bind(window);

  /* ---------- 1. reading progress ---------- */
  var revealables = [];

  var progress = document.getElementById("progress");
  function paintProgress() {
    var h = document.documentElement;
    var max = h.scrollHeight - window.innerHeight;
    var ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    if (progress) progress.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
  }

  /* ---------- 2. header: shrink, hide going down, link tracking ---------- */
  var header = document.getElementById("header");
  var lastY = window.scrollY;
  var links = [].slice.call(document.querySelectorAll(".nav-links a[href^='#']"));
  var targets = links
    .map(function (a) {
      return { link: a, section: document.querySelector(a.getAttribute("href")) };
    })
    .filter(function (item) { return item.section; });

  function paintHeader() {
    var y = window.scrollY;
    if (header) {
      header.classList.toggle("scrolled", y > 40);
      var goingDown = y > lastY + 4;
      var goingUp = y < lastY - 4;
      if (goingDown && y > 320) header.classList.add("hidden");
      else if (goingUp || y < 120) header.classList.remove("hidden");
    }
    lastY = y;

    /* which section is under the header line */
    var line = window.innerHeight * 0.32;
    var current = null;
    targets.forEach(function (item) {
      var box = item.section.getBoundingClientRect();
      if (box.top <= line && box.bottom > line) current = item;
    });
    targets.forEach(function (item) {
      item.link.classList.toggle("is-active", item === current);
    });
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    raf(function () {
      paintProgress();
      paintHeader();
      if (revealables.length) sweepReveals();
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  paintProgress();
  paintHeader();

  /* ---------- 3. reveals ---------- */
  revealables = [].slice.call(
    document.querySelectorAll(".reveal, [data-stagger], .sec-head")
  );
  if (reduce || !("IntersectionObserver" in window)) {
    revealables.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12 }
    );
    revealables.forEach(function (el) { io.observe(el); });
  }

  /* Safety net: anything that has reached the viewport but was skipped by a fast
     scroll (or a missed observer callback) is revealed anyway. Content must never
     stay invisible. */
  function sweepReveals() {
    if (reduce) return;
    for (var i = revealables.length - 1; i >= 0; i--) {
      var el = revealables[i];
      if (el.classList.contains("in")) { revealables.splice(i, 1); continue; }
      var box = el.getBoundingClientRect();
      if (box.height > 0 && box.top < window.innerHeight * 0.94) el.classList.add("in");
    }
  }
  sweepReveals();
  window.addEventListener("load", sweepReveals);

  /* ---------- 5. pointer spotlight on cards ---------- */
  if (finePointer && !reduce) {
    var spotCards = [].slice.call(
      document.querySelectorAll(".dl, .feature, .step-card, .proof-card, .demo-card, .donate")
    );
    spotCards.forEach(function (card) {
      card.addEventListener("pointermove", function (event) {
        var box = card.getBoundingClientRect();
        card.style.setProperty("--spot-pos-x", ((event.clientX - box.left) / box.width) * 100 + "%");
        card.style.setProperty("--spot-pos-y", ((event.clientY - box.top) / box.height) * 100 + "%");
      });
      card.addEventListener("pointerleave", function () {
        card.style.setProperty("--spot-pos-x", "50%");
        card.style.setProperty("--spot-pos-y", "0%");
      });
    });
  }

  /* ---------- 6. gentle 3D tilt on the hero screenshots ---------- */
  if (finePointer && !reduce) {
    var art = document.querySelector(".hero-art");
    var artShot = art && art.querySelector(".shot");
    if (art && artShot) {
      art.addEventListener("pointermove", function (event) {
        var box = art.getBoundingClientRect();
        var dx = (event.clientX - box.left) / box.width - 0.5;
        var dy = (event.clientY - box.top) / box.height - 0.5;
        artShot.style.transform =
          "perspective(1200px) rotateY(" + (dx * 7).toFixed(2) + "deg) rotateX(" +
          (-dy * 5).toFixed(2) + "deg) translateY(-2px)";
      });
      art.addEventListener("pointerleave", function () {
        artShot.style.transform = "";
      });
    }
  }

  /* ---------- 7. magnetic buttons ---------- */
  if (finePointer && !reduce) {
    [].slice.call(document.querySelectorAll(".btn, .nav-cta")).forEach(function (btn) {
      btn.addEventListener("pointermove", function (event) {
        var box = btn.getBoundingClientRect();
        var dx = (event.clientX - box.left - box.width / 2) / box.width;
        var dy = (event.clientY - box.top - box.height / 2) / box.height;
        btn.style.transform = "translate(" + (dx * 5).toFixed(2) + "px," + (dy * 4 - 2).toFixed(2) + "px)";
      });
      btn.addEventListener("pointerleave", function () {
        btn.style.transform = "";
      });
    });
  }

  /* ---------- 8. the trust strip: keep one copy of the items, animate it ---------- */
  var strip = document.querySelector(".strip-inner");
  function buildStrip() {
    if (!strip) return;
    var sourceCount = Number(strip.dataset.sourceCount || 0) || strip.children.length;
    strip.dataset.sourceCount = String(sourceCount);
    while (strip.children.length > sourceCount) strip.removeChild(strip.lastElementChild);
    if (!reduce) {
      for (var i = 0; i < sourceCount; i++) {
        var copy = strip.children[i].cloneNode(true);
        copy.setAttribute("aria-hidden", "true");
        strip.appendChild(copy);
      }
      strip.dataset.copy = "2";
    }
  }
  buildStrip();

  /* the copies are not in the i18n list, so rebuild them when the language changes */
  if (strip && "MutationObserver" in window) {
    new MutationObserver(buildStrip).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang", "dir"],
    });
  }

  /* ---------- 9. language switch as a view transition ---------- */
  var langBtn = document.getElementById("langBtn");
  if (langBtn && !reduce && typeof document.startViewTransition === "function") {
    var reentrant = false;
    document.addEventListener(
      "click",
      function (event) {
        var hit = event.target.closest && event.target.closest("#langBtn");
        /* the second pass is our own synthetic click: let it reach app.js untouched */
        if (!hit || reentrant) return;
        event.stopPropagation();
        event.preventDefault();
        document.startViewTransition(function () {
          reentrant = true;
          try { hit.click(); } finally { reentrant = false; }
        });
      },
      true
    );
  }
})();
