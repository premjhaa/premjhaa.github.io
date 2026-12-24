/* MiniBreaks chat widget. Loads mkbot.js (engine) and index.json (site index).
   Usage:
     <script src=".../mkbot.js"></script>
     <script src=".../mkbot-widget.js" data-index=".../index.json"></script>
   Options (data attributes on the widget script tag):
     data-index   path to index.json (default: next to this file)
     data-position "right" (default) or "left"
     data-inline  "true" to render the panel in the page instead of a floating bubble
     data-mount   CSS selector for the inline container
     data-open    "true" to open on load
     data-label   launcher label (default "Ask MiniBreaks") */
(function () {
  'use strict';
  if (window.MiniBreaksChat && window.MiniBreaksChat.__loaded) return;

  var script = document.currentScript || (function () {
    var s = document.getElementsByTagName('script');
    return s[s.length - 1];
  })();
  var BASE = (script && script.src ? script.src : location.href).replace(/mkbot-widget\.js(\?.*)?$/, '');
  var INDEX_URL = (script && script.getAttribute('data-index')) || (BASE + 'index.json');
  var POSITION = (script && script.getAttribute('data-position')) || 'right';
  var INLINE = script && script.getAttribute('data-inline') === 'true';
  var MOUNT = (script && script.getAttribute('data-mount')) || '';
  var OPEN_ON_LOAD = script && script.getAttribute('data-open') === 'true';
  var LABEL = (script && script.getAttribute('data-label')) || 'Ask MiniBreaks';

  var ICON_CHAT = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.5 8.9 8.9 0 0 1-3.9-.9L3 21l1.9-5.1A8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  var ICON_SEND = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12 20 4l-8 16-2.2-6.2L4 12Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';

  var bot = null, root, panel, log, input, send, chips, opened = false, greeted = false;

  function el(tag, cls, attrs) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  function build() {
    root = el('div', 'mkb-root' + (INLINE ? ' mkb-inline' : ''));
    root.setAttribute('data-position', POSITION);
    root.setAttribute('data-inline', INLINE ? 'true' : 'false');

    var launcher = el('button', 'mkb-launcher', { type: 'button', 'aria-label': 'Open the MiniBreaks assistant', 'aria-expanded': 'false', 'aria-controls': 'mkb-panel' });
    launcher.innerHTML = ICON_CHAT + '<span>' + LABEL + '</span>';

    panel = el('div', 'mkb-panel', { id: 'mkb-panel', role: 'dialog', 'aria-label': 'MiniBreaks assistant', 'aria-modal': 'false' });
    var head = el('div', 'mkb-head');
    head.innerHTML = '<span class="mkb-dot" aria-hidden="true"></span>' +
      '<div><h2>MiniBreaks assistant</h2><p>Answers from minibreaks.in pages</p></div>';
    var close = el('button', 'mkb-close', { type: 'button', 'aria-label': 'Close assistant' });
    close.innerHTML = '&times;';
    head.appendChild(close);

    log = el('div', 'mkb-log', { role: 'log', 'aria-live': 'polite', 'aria-relevant': 'additions text', tabindex: '0' });
    chips = el('div', 'mkb-chips', { role: 'group', 'aria-label': 'Suggested questions' });
    var form = el('form', 'mkb-form');
    input = el('input', 'mkb-input', { type: 'text', placeholder: 'Ask about hotels, cities or booking', 'aria-label': 'Your question', autocomplete: 'off' });
    send = el('button', 'mkb-send', { type: 'submit', 'aria-label': 'Send question' });
    send.innerHTML = ICON_SEND;
    form.appendChild(input); form.appendChild(send);
    var foot = el('div', 'mkb-foot');
    foot.innerHTML = 'Answers come from public MiniBreaks pages. Prices are the published day-stay rates, checked 24 Dec 2026.';

    panel.appendChild(head); panel.appendChild(log); panel.appendChild(chips); panel.appendChild(form); panel.appendChild(foot);
    root.appendChild(launcher); root.appendChild(panel);

    if (INLINE) {
      var host = MOUNT ? document.querySelector(MOUNT) : null;
      (host || document.body).appendChild(root);
      root.classList.add('mkb-root-inline');
    } else {
      document.body.appendChild(root);
    }

    launcher.addEventListener('click', open);
    close.addEventListener('click', function () { closePanel(true); });
    form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && panel.getAttribute('data-open') === 'true') closePanel(true);
    });
  }

  function open() {
    panel.setAttribute('data-open', 'true');
    var l = root.querySelector('.mkb-launcher');
    if (l) { l.setAttribute('aria-expanded', 'true'); l.style.display = 'none'; }
    if (!greeted) greet();
    setTimeout(function () { input.focus(); }, 30);
  }
  function closePanel(returnFocus) {
    panel.setAttribute('data-open', 'false');
    var l = root.querySelector('.mkb-launcher');
    if (l) { l.setAttribute('aria-expanded', 'false'); l.style.display = ''; if (returnFocus) l.focus(); }
  }

  function bubble(text, who, opts) {
    opts = opts || {};
    var row = el('div', 'mkb-msg', { 'data-who': who });
    if (opts.refused) row.setAttribute('data-refused', 'true');
    var b = el('div', 'mkb-bubble');
    b.textContent = text;
    if (opts.url && opts.source) {
      var s = el('span', 'mkb-src');
      var a = el('a', '', { href: opts.url, target: '_blank', rel: 'noopener noreferrer' });
      a.textContent = opts.source + ' \u2197';
      s.appendChild(a);
      b.appendChild(s);
    }
    row.appendChild(b);
    log.appendChild(row);
    var toBottom = function () { log.scrollTop = log.scrollHeight; };
    toBottom();
    if (typeof requestAnimationFrame === 'function') { requestAnimationFrame(toBottom); setTimeout(toBottom, 120); }
    return row;
  }

  function setChips(list) {
    chips.innerHTML = '';
    var w = (typeof window !== 'undefined' && window.innerWidth) || 1024;
    var max = w < 360 ? 3 : (w < 420 ? 4 : 99);
    (list || []).slice(0, max).forEach(function (q) {
      var c = el('button', 'mkb-chip', { type: 'button' });
      c.textContent = q;
      c.addEventListener('click', function () { ask(q); });
      chips.appendChild(c);
    });
  }

  function greet() {
    greeted = true;
    bubble('Hi. Ask me about day-stay hotels, cities, timings, ID proof or how booking works. I answer only from MiniBreaks pages, and I won\u2019t quote a price for a date I haven\u2019t checked.', 'bot');
    setChips(bot ? bot.chips : []);
  }

  function ask(text) {
    text = (text || '').trim();
    if (!text) return;
    input.value = '';
    chips.style.display = 'none';
    chips.setAttribute('aria-hidden', 'true');
    bubble(text, 'you');
    if (!bot) { bubble('The answer index is still loading. One moment.', 'bot'); return; }
    var a = bot.answer(text);
    bubble(a.text, 'bot', { url: a.url, source: a.source, refused: a.refused });
  }

  function load() {
    fetch(INDEX_URL, { credentials: 'omit', cache: 'force-cache' })
      .then(function (r) { if (!r.ok) throw new Error('index ' + r.status); return r.json(); })
      .then(function (index) {
        bot = window.MKBot.create(index);
        if (greeted) setChips(bot.chips);
        if (opened || OPEN_ON_LOAD || INLINE) { if (!greeted) greet(); }
      })
      .catch(function () {
        bot = null;
        bubble('The answer index could not load. You can reach the team on +91 9560578967.', 'bot');
      });
  }

  build();
  if (OPEN_ON_LOAD || INLINE) { opened = true; open(); }
  load();

  window.MiniBreaksChat = {
    __loaded: true,
    open: function () { opened = true; open(); },
    close: function () { closePanel(false); },
    ask: function (q) { if (panel.getAttribute('data-open') !== 'true') open(); ask(q); },
    ready: function () { return !!bot; }
  };
})();
