/* Makhana Co. — the business enquiry form: country and dial-code pickers,
 * a four-step flow with per-step validation, and one payload at the end.
 * No dependency, keyboard accessible, works without JavaScript for submit
 * (the fields are all in the DOM; steps are only a presentation layer). */
(function () {
  'use strict';

  var C = window.MM_COUNTRIES || [];

  function countryOptions(selected) {
    return '<option value="">Select a country</option>' + C.map(function (c) {
      return '<option value="' + c[1] + '"' + (c[1] === selected ? ' selected' : '') + '>' + c[1] + '</option>';
    }).join('');
  }

  function dialOptions(selected) {
    return C.map(function (c) {
      return '<option value="' + c[2] + '"' + (c[0] === selected ? ' selected' : '') + '>' + c[1] + ' ' + c[2] + '</option>';
    }).join('');
  }

  function initForm(form) {
    if (!form || form.dataset.stepsReady) return;
    form.dataset.stepsReady = '1';

    var country = form.querySelector('[data-country]');
    var dial = form.querySelector('[data-dial]');
    if (country) country.innerHTML = countryOptions('');
    if (dial) dial.innerHTML = dialOptions('');

    // country and dial code follow each other
    if (country && dial) {
      country.addEventListener('change', function () {
        var hit = C.filter(function (c) { return c[1] === country.value; })[0];
        if (hit) dial.value = hit[2];
      });
      dial.addEventListener('change', function () {
        var hit = C.filter(function (c) { return c[2] === dial.value; })[0];
        if (hit && !country.value) country.value = hit[1];
      });
    }

    var steps = [].slice.call(form.querySelectorAll('[data-step]'));
    if (!steps.length) return;
    var bar = form.querySelector('[data-progress]');
    var count = form.querySelector('[data-step-count]');
    var next = form.querySelector('[data-next]');
    var back = form.querySelector('[data-back]');
    var submit = form.querySelector('[data-submit]');
    var current = 0;

    function show(i) {
      current = Math.max(0, Math.min(steps.length - 1, i));
      steps.forEach(function (s, n) {
        s.hidden = n !== current;
        s.classList.toggle('is-active', n === current);
      });
      if (bar) bar.style.setProperty('--p', ((current + 1) / steps.length * 100) + '%');
      if (count) count.textContent = 'Step ' + (current + 1) + ' of ' + steps.length;
      if (back) back.hidden = current === 0;
      if (next) next.hidden = current === steps.length - 1;
      if (submit) submit.hidden = current !== steps.length - 1;
      var h = steps[current].querySelector('h4, legend, input, select, textarea');
      if (h) h.focus({ preventScroll: false });
    }

    function fieldError(el, msg) {
      var box = el.closest('label') && el.closest('label').querySelector('[data-err]');
      if (box) box.textContent = msg;
      el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    }

    function validStep(i) {
      var ok = true;
      [].slice.call(steps[i].querySelectorAll('input, select, textarea')).forEach(function (el) {
        if (el.type === 'hidden') return;
        var v = (el.value || '').trim();
        if (el.required && !v) { fieldError(el, 'This is needed.'); ok = false; return; }
        if (el.type === 'email' && v && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v)) { fieldError(el, 'A working email is needed.'); ok = false; return; }
        if (el.type === 'checkbox' && el.required && !el.checked) { fieldError(el, 'Please confirm.'); ok = false; return; }
        fieldError(el, '');
      });
      return ok;
    }

    if (next) next.addEventListener('click', function () { if (validStep(current)) show(current + 1); });
    if (back) back.addEventListener('click', function () { show(current - 1); });

    form.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && current < steps.length - 1) {
        e.preventDefault();
        if (validStep(current)) show(current + 1);
      }
    });

    form.addEventListener('submit', function (e) {
      for (var i = 0; i < steps.length; i++) {
        if (!validStep(i)) { e.preventDefault(); show(i); return; }
      }
    });

    var summary = form.querySelector('#step-summary');
    function paintSummary() {
      if (!summary) return;
      var val = function (n) { var el = form.elements[n]; return el && el.value ? el.value : '—'; };
      summary.innerHTML = [
        ['Name', val('name')], ['Email', val('email')], ['Phone', (form.querySelector('[data-dial]').value || '') + ' ' + val('phone')],
        ['Company', val('company')], ['Country', val('country')], ['Volume', val('volume')], ['Format', val('format')]
      ].map(function (r) { return '<li><b>' + r[0] + ':</b> ' + String(r[1]).replace(/[<>&]/g, '') + '</li>'; }).join('');
    }
    if (next) next.addEventListener('click', function () { if (current === steps.length - 2) paintSummary(); });

    show(0);
  }

  document.querySelectorAll('[data-multistep]').forEach(initForm);
})();
