/* ──────────────────────────────────────────────────────────────────
   Home page motion layer. Everything here is progressive: without
   this file (or with reduced motion) the page is complete and static.

     1. Inertial smooth scrolling (Lenis, loaded from the CDN)
     2. Scroll reveals + press-style split headlines
   ────────────────────────────────────────────────────────────────── */

(function () {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ── 1. Smooth scrolling ──────────────────────────────────────────
  let lenis = null;
  if (!reduceMotion && window.Lenis) {
    lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9, anchors: { offset: -64 } });
    (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
  }

  // ── 2. Reveals ───────────────────────────────────────────────────
  // Wrap each headline line's content so it can slide up inside its mask.
  document.querySelectorAll("[data-split] .line").forEach((line) => {
    const idx = Array.prototype.indexOf.call(line.parentElement.children, line);
    line.innerHTML = `<span style="--i:${idx}">${line.innerHTML}</span>`;
  });

  // Stagger siblings that reveal together.
  document.querySelectorAll(".record, .about-story").forEach((group) => {
    group.querySelectorAll(":scope > [data-reveal]").forEach((el, i) => {
      el.style.setProperty("--d", `${0.12 + i * 0.08}s`);
    });
  });

  const reveal = (el) => el.classList.add("is-in");
  let io = null;
  if ("IntersectionObserver" in window && !reduceMotion) {
    io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  }
  function observeAll() {
    document.querySelectorAll("[data-reveal]:not(.is-in), [data-split]:not(.is-in)").forEach((el) => {
      io ? io.observe(el) : reveal(el);
    });
  }
  observeAll();
  document.addEventListener("gallery:rendered", observeAll);
})();
