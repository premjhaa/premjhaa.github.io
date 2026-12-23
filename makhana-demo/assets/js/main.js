/**
 * Makhana theme — motion and navigation.
 *
 * No libraries. Transform and opacity only: nothing here animates a layout
 * property, so the page keeps its scroll budget on a mid-range phone.
 *
 * Effects, in order:
 *   1. Mobile menu toggle.
 *   2. Scroll reveals (IntersectionObserver), staggered within each group.
 *   3. Parallax layers on desktop, driven from a cached layout position.
 *   4. Pointer tilt on desktop, CSS transforms only.
 *
 * Everything is off under prefers-reduced-motion, and the page is complete
 * without JavaScript (the hidden states are scoped to .js).
 */
(function () {
	'use strict';

	var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
	var wide = window.matchMedia('(min-width: 861px)');
	var fine = window.matchMedia('(hover: hover) and (pointer: fine)');

	/* 1 · Mobile menu -------------------------------------------------- */
	var toggle = document.querySelector('.nav-toggle');
	var nav = document.getElementById('primary-nav');

	if (toggle && nav) {
		toggle.addEventListener('click', function () {
			var open = nav.classList.toggle('is-open');
			toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
		});
	}

	/* 2 · Scroll reveals ----------------------------------------------- */
	var revealables = [].slice.call(document.querySelectorAll('[data-reveal], [data-reveal-mask], [data-reveal-num]'));

	revealables.forEach(function (el) {
		var parent = el.parentElement;
		if (!parent) { return; }
		var group = [].filter.call(parent.children, function (child) {
			return child.hasAttribute('data-reveal') ||
				child.hasAttribute('data-reveal-mask') ||
				child.hasAttribute('data-reveal-num');
		});
		var index = group.indexOf(el);
		if (index > 0) {
			el.style.setProperty('--d', Math.min(index, 8) * 70 + 'ms');
		}
	});

	if (reduce.matches || !('IntersectionObserver' in window)) {
		revealables.forEach(function (el) { el.classList.add('is-in'); });
	} else {
		var observer = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) {
				if (!entry.isIntersecting) { return; }
				// will-change only while the element is actually moving.
				entry.target.style.willChange = 'transform, opacity';
				entry.target.classList.add('is-in');
				observer.unobserve(entry.target);
				entry.target.addEventListener('transitionend', function () {
					entry.target.style.willChange = 'auto';
				}, { once: true });
			});
		}, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });

		revealables.forEach(function (el) { observer.observe(el); });
	}

	/* 3 · Parallax ------------------------------------------------------ */
	var layers = [].slice.call(document.querySelectorAll('[data-parallax]'));
	var parallaxOn = !reduce.matches && wide.matches && layers.length > 0;
	var ticking = false;

	function measure(el) {
		var current = parseFloat(el.style.getPropertyValue('--py')) || 0;
		var rect = el.getBoundingClientRect();
		el.makhanaTop = rect.top + window.pageYOffset - current;
		el.makhanaHeight = rect.height;
	}

	function measureAll() {
		layers.forEach(function (el) {
			el.style.setProperty('--py', '0px');
			measure(el);
		});
	}

	function paint() {
		ticking = false;
		if (!parallaxOn) { return; }
		var vh = window.innerHeight;
		var scroll = window.pageYOffset;

		layers.forEach(function (el) {
			var speed = parseFloat(el.getAttribute('data-parallax')) || 0.06;
			var center = el.makhanaTop + el.makhanaHeight / 2 - scroll;
			if (center < -vh * 0.75 || center > vh * 1.75) { return; }
			var offset = (center - vh / 2) * speed;
			el.style.setProperty('--py', offset.toFixed(1) + 'px');
		});
	}

	function requestPaint() {
		if (!parallaxOn || ticking) { return; }
		ticking = true;
		window.requestAnimationFrame(paint);
	}

	if (layers.length) {
		measureAll();
		paint();
		window.addEventListener('scroll', requestPaint, { passive: true });
		window.addEventListener('resize', function () {
			measureAll();
			requestPaint();
		});
		window.addEventListener('load', function () {
			measureAll();
			requestPaint();
		});

		var onModeChange = function () {
			parallaxOn = !reduce.matches && wide.matches;
			if (parallaxOn) {
				measureAll();
				paint();
			} else {
				layers.forEach(function (el) { el.style.setProperty('--py', '0px'); });
			}
		};

		if (wide.addEventListener) {
			wide.addEventListener('change', onModeChange);
			reduce.addEventListener('change', onModeChange);
		}
	}

	/* 4 · Pointer tilt -------------------------------------------------- */
	if (!reduce.matches && fine.matches) {
		[].forEach.call(document.querySelectorAll('[data-tilt]'), function (el) {
			var max = parseFloat(el.getAttribute('data-tilt-max')) || 8;
			var box = null;

			el.addEventListener('pointerenter', function () {
				box = el.getBoundingClientRect();
				el.classList.add('is-tilting');
			});

			el.addEventListener('pointermove', function (event) {
				if (!box) { return; }
				var x = (event.clientX - box.left) / box.width - 0.5;
				var y = (event.clientY - box.top) / box.height - 0.5;
				el.style.setProperty('--ry', (x * max).toFixed(2) + 'deg');
				el.style.setProperty('--rx', (-y * max).toFixed(2) + 'deg');
			});

			el.addEventListener('pointerleave', function () {
				box = null;
				el.classList.remove('is-tilting');
				el.style.setProperty('--ry', '0deg');
				el.style.setProperty('--rx', '0deg');
			});
		});
	}
})();
