/* Makhana Happies — motion + UI. No libraries. */
(function () {
  'use strict';

  var root = document.documentElement;
  var body = document.body;
  var cfg = window.MH_MOTION || {};
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canReveal = cfg.reveal !== 0 && !reduced;
  var canParallax = cfg.parallax !== 0 && !reduced;
  var canTilt = cfg.tilt !== 0 && !reduced;
  var stagger = typeof cfg.stagger === 'number' ? cfg.stagger : 70;
  var slowMs = typeof cfg.slowMs === 'number' ? cfg.slowMs : 26;
  var slow = false;

  /* ---------------------------------------------------------------- header */
  var hdr = document.getElementById('hdr');
  var burger = document.getElementById('burger');
  var nav = document.getElementById('nav');
  var searchToggle = document.getElementById('search-toggle');
  var searchPanel = document.getElementById('hdr-search');

  function onScrollChrome() {
    if (hdr) hdr.classList.toggle('is-stuck', window.scrollY > 6);
  }
  window.addEventListener('scroll', onScrollChrome, { passive: true });
  onScrollChrome();

  if (burger && nav) {
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        nav.classList.remove('is-open');
        burger.setAttribute('aria-expanded', 'false');
      }
    });
  }

  if (searchToggle && searchPanel) {
    searchToggle.addEventListener('click', function () {
      var open = searchPanel.classList.toggle('is-open');
      searchToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        var input = searchPanel.querySelector('input');
        if (input) input.focus();
      }
    });
  }

  /* ---------------------------------------------------------------- reveal */
  var revealItems = [].slice.call(document.querySelectorAll('[data-reveal]'));

  if (canReveal && 'IntersectionObserver' in window) {
    revealItems.forEach(function (el) {
      var parent = el.parentElement;
      var sibs = parent ? [].slice.call(parent.children).filter(function (n) {
        return n.hasAttribute && n.hasAttribute('data-reveal');
      }) : [];
      var i = sibs.indexOf(el);
      if (i > 0) el.style.setProperty('--d', Math.min(i, 6) * stagger + 'ms');
    });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });

    revealItems.forEach(function (el) { io.observe(el); });
  } else {
    revealItems.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* safety net: reveal anything already scrolled past so a fast scroll or a
     full-page capture never leaves a gap */
  function sweep() {
    var vh2 = window.innerHeight;
    revealItems.forEach(function (el) {
      if (el.classList.contains('is-in')) return;
      if (el.getBoundingClientRect().top < vh2 * 1.1) el.classList.add('is-in');
    });
  }
  window.addEventListener('load', function () { window.setTimeout(sweep, 400); });
  window.addEventListener('scroll', function () { window.requestAnimationFrame(sweep); }, { passive: true });

  /* -------------------------------------------------------------- parallax */
  var layers = [].slice.call(document.querySelectorAll('[data-parallax]'));
  var vh = window.innerHeight;
  var ticking = false;

  function paintParallax() {
    for (var i = 0; i < layers.length; i++) {
      var el = layers[i];
      var speed = parseFloat(el.getAttribute('data-parallax')) || 0.04;
      var r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue;
      var centre = r.top + r.height / 2;
      var offset = (vh / 2 - centre) * speed;
      el.style.transform = 'translate3d(0,' + offset.toFixed(2) + 'px,0)';
    }
    ticking = false;
  }

  function onScrollParallax() {
    if (!canParallax || slow || ticking) return;
    ticking = true;
    window.requestAnimationFrame(paintParallax);
  }

  if (canParallax && layers.length) {
    window.addEventListener('scroll', onScrollParallax, { passive: true });
    window.addEventListener('resize', function () {
      vh = window.innerHeight;
      onScrollParallax();
    }, { passive: true });
    paintParallax();
  }

  /* ------------------------------------------------------------------ tilt */
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function bindTilt() {
    if (!canTilt || !finePointer) return;
    var els = [].slice.call(document.querySelectorAll('[data-tilt]'));
    els.forEach(function (el) {
      var max = parseFloat(el.getAttribute('data-tilt-max')) || 6;
      var raf = 0;

      function move(e) {
        if (slow) return;
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        if (raf) return;
        raf = window.requestAnimationFrame(function () {
          el.style.transform = 'perspective(900px) rotateX(' + (-py * max).toFixed(2) +
            'deg) rotateY(' + (px * max).toFixed(2) + 'deg) translateZ(0)';
          raf = 0;
        });
      }
      function leave() {
        if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
        el.style.transform = '';
      }
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerleave', leave);
    });
  }

  /* ------------------------------------------------------- frame-rate guard */
  function guard() {
    var frames = 0, start = 0, worst = 0;
    function tick(ts) {
      if (!start) start = ts;
      var d = ts - start;
      frames++;
      if (frames > 4) worst = Math.max(worst, d / (frames - 4));
      if (d < 1200) {
        window.requestAnimationFrame(tick);
      } else if (worst > slowMs) {
        slow = true;
        body.classList.add('is-slow');
      }
    }
    window.requestAnimationFrame(tick);
  }

  if (canParallax || canTilt) {
    window.addEventListener('load', function () {
      bindTilt();
      guard();
    });
  } else {
    body.classList.add('is-slow');
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { ticking = false; }
  });
})();

/* ---------------------------------------------------- shop interactions */
(function () {
  'use strict';

  /* quantity stepper in the hero */
  var qty = document.querySelector('[data-qty]');
  if (qty) {
    var out = qty.querySelector('output');
    var n = parseInt(out.textContent, 10) || 1;
    var paint = function () { out.textContent = n; };
    qty.querySelector('[data-qty-plus]').addEventListener('click', function () { n = Math.min(n + 1, 20); paint(); });
    qty.querySelector('[data-qty-minus]').addEventListener('click', function () { n = Math.max(n - 1, 1); paint(); });
  }

  /* forms: validate, then show a confirmation state in place */
  document.querySelectorAll('[data-enquiry]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var field = form.querySelector('input');
      if (field && !field.checkValidity()) { field.reportValidity(); return; }
      var ok = document.createElement('p');
      ok.className = 'form-ok';
      ok.setAttribute('role', 'status');
      ok.textContent = 'Thank you. You are on the list.';
      form.replaceWith(ok);
    });
  });
})();
