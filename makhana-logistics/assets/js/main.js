/* Makhana Logistics - front-end behaviour. No libraries. */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;

  /* ---------- sticky header ---------- */
  var head = document.querySelector('.site-head');
  if (head) {
    var lastState = false;
    var onScrollHead = function () {
      var stuck = window.scrollY > 60;
      if (stuck !== lastState) {
        head.classList.toggle('is-stuck', stuck);
        lastState = stuck;
      }
    };
    onScrollHead();
    window.addEventListener('scroll', onScrollHead, { passive: true });
  }

  /* ---------- mobile navigation ---------- */
  var burger = document.querySelector('.burger');
  var nav = document.getElementById('site-nav');
  if (burger && nav) {
    burger.addEventListener('click', function () {
      var open = burger.getAttribute('aria-expanded') === 'true';
      burger.setAttribute('aria-expanded', String(!open));
      nav.classList.toggle('is-open', !open);
      document.body.style.overflow = !open ? 'hidden' : '';
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        burger.setAttribute('aria-expanded', 'false');
        nav.classList.remove('is-open');
        document.body.style.overflow = '';
      }
    });
  }

  /* ---------- hero slider ---------- */
  var hero = document.querySelector('.hero');
  if (hero) {
    var slides = hero.querySelectorAll('.hero__slide');
    var dots = hero.querySelectorAll('.hero__dot');
    var copies = hero.querySelectorAll('.hero__content[data-slide]');
    var go = function (i) {
      slides.forEach(function (s, n) { s.classList.toggle('is-active', n === i); });
      copies.forEach(function (c, n) { c.hidden = n !== i; });
      dots.forEach(function (d, n) {
        d.classList.toggle('is-active', n === i);
        d.setAttribute('aria-current', n === i ? 'true' : 'false');
      });
    };
    dots.forEach(function (d, i) {
      d.addEventListener('click', function () { go(i); });
    });
    if (slides.length) go(0);
  }

  /* ---------- reveal on scroll ---------- */
  var revealables = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && !reduced) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    revealables.forEach(function (el) { io.observe(el); });
  } else {
    revealables.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- FAQ accordion ---------- */
  document.querySelectorAll('.faq__item').forEach(function (item) {
    var btn = item.querySelector('.faq__q');
    var panel = item.querySelector('.faq__a');
    if (!btn || !panel) return;
    var setOpen = function (open) {
      item.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
      panel.style.height = open ? panel.scrollHeight + 'px' : '0px';
    };
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') === 'true';
      if (!open) {
        document.querySelectorAll('.faq__item.is-open').forEach(function (other) {
          if (other !== item) {
            other.classList.remove('is-open');
            var ob = other.querySelector('.faq__q');
            var op = other.querySelector('.faq__a');
            if (ob) ob.setAttribute('aria-expanded', 'false');
            if (op) op.style.height = '0px';
          }
        });
      }
      setOpen(!open);
    });
    if (item.classList.contains('is-open')) setOpen(true);
  });
  window.addEventListener('resize', function () {
    document.querySelectorAll('.faq__item.is-open .faq__a').forEach(function (p) {
      p.style.height = p.scrollHeight + 'px';
    });
  });

  /* ---------- testimonial slider ---------- */
  document.querySelectorAll('.testimonial').forEach(function (block) {
    var slides = block.querySelectorAll('.testimonial__slide');
    var prev = block.querySelector('.testimonial__nav--prev');
    var next = block.querySelector('.testimonial__nav--next');
    if (slides.length < 2) return;
    var i = 0;
    var show = function (n) {
      i = (n + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.classList.toggle('is-active', k === i); });
    };
    if (prev) prev.addEventListener('click', function () { show(i - 1); });
    if (next) next.addEventListener('click', function () { show(i + 1); });
  });

  /* ---------- hero parallax with a frame-rate guard ---------- */
  var media = document.querySelectorAll('[data-parallax]');
  if (media.length && !reduced) {
    var slow = false;
    var frames = 0;
    var started = 0;
    var checkFps = function (t) {
      if (!started) started = t;
      frames++;
      if (frames === 45) {
        var fps = 1000 / ((t - started) / frames);
        if (fps < 45) {
          slow = true;
          root.classList.add('is-parallax-off');
        }
        return;
      }
      requestAnimationFrame(checkFps);
    };
    requestAnimationFrame(checkFps);

    var ticking = false;
    var strength = parseFloat(media[0].getAttribute('data-parallax')) || 0.12;
    var update = function () {
      ticking = false;
      if (slow || root.classList.contains('is-parallax-off')) return;
      var y = Math.min(window.scrollY, window.innerHeight);
      media.forEach(function (el) {
        el.style.setProperty('--py', (y * strength).toFixed(1) + 'px');
      });
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }
})();
