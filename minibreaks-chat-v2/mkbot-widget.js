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
     data-label   launcher label (default "Ask MiniBreaks")
     data-preview "true" shows the refusal form even when CAPTURE_ENDPOINT is
                  empty, for the demo pages only. In that state the form does
                  not send anything: it says so when submitted. Never use it
                  on a page a guest can reach. */
(function () {
  'use strict';
  if (window.MiniBreaksChat && window.MiniBreaksChat.__loaded) return;

  /* ==========================================================================
     CONFIG. These two values are the only ones to edit. No phone number is
     written anywhere else: not in the HTML, not in the answer text, not in
     the messages.

     WHATSAPP_NUMBER
       The MiniBreaks business WhatsApp number that guest chats go to.
       Digits only, country code first, no "+" and no spaces.
       Leave it empty and the WhatsApp button is not shown.

     CAPTURE_ENDPOINT
       Where the "leave your number" form posts. One URL, POSTed with a JSON
       body {name, phone, question} and Content-Type: text/plain (text/plain
       keeps the request a simple CORS request, so the browser sends no
       preflight and the receiver needs only an Access-Control-Allow-Origin
       header to let the page read the reply). Any 2xx reply whose JSON has
       "ok": true counts as delivered.
       Leave it empty and the form is not shown, so a guest is never offered
       a form that cannot deliver. The reference receiver (Apps Script, which
       emails the details and can also append them to a sheet) is in
       apps-script/Capture.gs in this repo.
     ========================================================================== */
  var WHATSAPP_NUMBER = '919560578967';
  var CAPTURE_ENDPOINT = '';
  /* ========================================================================== */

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
  var PREVIEW = script && script.getAttribute('data-preview') === 'true';

  var ICON_CHAT = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.5 8.9 8.9 0 0 1-3.9-.9L3 21l1.9-5.1A8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  var ICON_SEND = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12 20 4l-8 16-2.2-6.2L4 12Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  var ICON_WA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 1.67c2.2 0 4.27.86 5.83 2.42a8.2 8.2 0 0 1 2.41 5.82c0 4.54-3.7 8.24-8.25 8.24-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24Zm-2.6 4.1c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.06 2.87 1.21 3.07.15.2 2.05 3.27 5.02 4.46 2.47.99 2.97.79 3.5.74.54-.05 1.73-.7 1.97-1.38.24-.68.24-1.26.17-1.38-.07-.12-.27-.2-.56-.35-.29-.15-1.73-.85-2-.95-.27-.1-.46-.15-.66.15-.2.3-.76.95-.93 1.15-.17.2-.34.22-.63.07-.29-.15-1.22-.45-2.32-1.43-.86-.77-1.44-1.71-1.6-2-.17-.3-.02-.46.13-.6.13-.13.29-.35.44-.52.15-.17.2-.3.29-.5.1-.2.05-.37-.02-.52-.07-.15-.65-1.58-.9-2.16-.23-.57-.47-.49-.65-.5h-.55Z"/></svg>';

  var bot = null, root, panel, log, input, send, chips, opened = false, greeted = false;
  var handoffRow = null;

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
    scrollToEnd();
    return row;
  }

  function scrollToEnd() {
    var toBottom = function () { log.scrollTop = log.scrollHeight; };
    toBottom();
    if (typeof requestAnimationFrame === 'function') { requestAnimationFrame(toBottom); setTimeout(toBottom, 120); }
  }

  /* ---- the handoff: shown whenever the bot refuses ---------------------- */

  function whatsappHref(question) {
    var num = String(WHATSAPP_NUMBER || '').replace(/\D/g, '');
    if (!num) return '';
    var q = String(question || '').trim();
    return 'https://wa.me/' + num + (q ? '?text=' + encodeURIComponent(q) : '');
  }

  function scrollRowToTop(row) {
    if (!row || !log) return;
    var top = row.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop - 6;
    log.scrollTop = Math.max(0, top);
  }

  function handoff(question, fromRow) {
    var waHref = whatsappHref(question);
    var canPost = !!CAPTURE_ENDPOINT;
    var showForm = canPost || PREVIEW;
    if (!waHref && !showForm) return null;

    // One live card at a time. A card the guest already used stays put, so the
    // confirmation they just got is not wiped by their next question.
    if (handoffRow && handoffRow.parentNode) {
      var prev = handoffRow.querySelector('.mkb-handoff');
      if (!prev || prev.getAttribute('data-state') !== 'sent') handoffRow.parentNode.removeChild(handoffRow);
    }

    var row = el('div', 'mkb-msg mkb-msg-handoff', { 'data-who': 'bot' });
    var card = el('div', 'mkb-handoff', { 'data-state': 'idle' });
    row.appendChild(card);

    var title = el('p', 'mkb-handoff-title');
    title.textContent = 'Get this answered by the team';
    card.appendChild(title);

    if (waHref) {
      var wa = el('a', 'mkb-wa', { href: waHref, target: '_blank', rel: 'noopener noreferrer' });
      wa.innerHTML = ICON_WA + '<span>Send this on WhatsApp</span>';
      card.appendChild(wa);
      var hint = el('p', 'mkb-handoff-hint');
      hint.textContent = 'Your question is already written in the message. Just press send.';
      card.appendChild(hint);
    }

    if (showForm) {
      if (waHref) {
        var or = el('p', 'mkb-handoff-or');
        or.textContent = 'or leave your number';
        card.appendChild(or);
      }
      card.appendChild(captureForm(question, card, waHref, canPost));
    }

    log.appendChild(row);
    handoffRow = row;
    // Show the refusal line the guest just read, with the card under it, rather
    // than jumping past it to the bottom of a card that is taller than the log.
    scrollRowToTop(fromRow || row);
    return row;
  }

  function field(labelText, inputEl, hintText) {
    var wrap = el('label', 'mkb-field');
    var span = el('span', 'mkb-field-label');
    span.textContent = labelText;
    if (hintText) {
      var em = el('em');
      em.textContent = ' ' + hintText;
      span.appendChild(em);
    }
    wrap.appendChild(span);
    wrap.appendChild(inputEl);
    return wrap;
  }

  function captureForm(question, card, waHref, canPost) {
    var form = el('form', 'mkb-capture', { novalidate: 'novalidate', 'aria-label': 'Leave your number and the team will reply' });

    var nameIn = el('input', 'mkb-capture-input', { type: 'text', name: 'name', autocomplete: 'name', maxlength: '60', placeholder: 'Your name' });
    var phoneIn = el('input', 'mkb-capture-input', { type: 'tel', name: 'phone', inputmode: 'tel', autocomplete: 'tel', maxlength: '20', placeholder: 'Phone number', required: 'required', 'aria-required': 'true' });
    var qIn = el('textarea', 'mkb-capture-input mkb-capture-q', { name: 'question', rows: '2', maxlength: '500' });
    qIn.value = question || '';

    var pair = el('div', 'mkb-capture-pair');
    pair.appendChild(field('Name', nameIn, '(optional)'));
    pair.appendChild(field('Phone', phoneIn));
    form.appendChild(pair);
    form.appendChild(field('Your question', qIn));

    var btn = el('button', 'mkb-capture-submit', { type: 'submit' });
    btn.textContent = 'Send to MiniBreaks';
    form.appendChild(btn);

    var status = el('p', 'mkb-capture-status', { role: 'status', 'aria-live': 'polite' });
    form.appendChild(status);

    var privacy = el('p', 'mkb-capture-privacy');
    privacy.textContent = 'Your number is used only to reply about this enquiry.';
    form.appendChild(privacy);

    function say(msg, bad) {
      status.textContent = msg || '';
      status.setAttribute('data-bad', bad ? 'true' : 'false');
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (card.getAttribute('data-state') === 'sending' || card.getAttribute('data-state') === 'sent') return;

      var name = nameIn.value.trim();
      var phone = phoneIn.value.trim();
      var q = qIn.value.trim() || question || '';
      var digits = phone.replace(/\D/g, '');

      if (digits.length < 10 || digits.length > 13) {
        card.setAttribute('data-state', 'invalid');
        say('Add a phone number we can reach you on.', true);
        phoneIn.focus();
        return;
      }

      if (!canPost) {
        card.setAttribute('data-state', 'preview');
        say('Preview only: this form is not connected to a mailbox yet.', true);
        return;
      }

      card.setAttribute('data-state', 'sending');
      btn.disabled = true;
      btn.textContent = 'Sending\u2026';
      say('', false);

      fetch(CAPTURE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ name: name, phone: phone, question: q })
      })
        .then(function (r) { return r.text(); })
        .then(function (body) {
          var ok = true;
          try { var j = JSON.parse(body); if (j && j.ok === false) ok = false; } catch (err) { /* not JSON: treat a 2xx as delivered */ }
          if (!ok) throw new Error('rejected');
          card.setAttribute('data-state', 'sent');
          form.parentNode.replaceChild(doneBlock(name, waHref), form);
          scrollToEnd();
        })
        .catch(function () {
          card.setAttribute('data-state', 'error');
          btn.disabled = false;
          btn.textContent = 'Try again';
          say('That did not go through.' + (waHref ? ' Use WhatsApp above, or try once more.' : ' Please try once more.'), true);
        });
    });

    return form;
  }

  function doneBlock(name, waHref) {
    var box = el('div', 'mkb-capture-done');
    var p = el('p');
    p.textContent = 'Sent.' + (name ? ' Thanks, ' + name.split(' ')[0] + '.' : '') + ' The team will reply about this enquiry.';
    box.appendChild(p);
    if (waHref) {
      var a = el('a', 'mkb-wa mkb-wa-small', { href: waHref, target: '_blank', rel: 'noopener noreferrer' });
      a.innerHTML = ICON_WA + '<span>Rather chat now? WhatsApp</span>';
      box.appendChild(a);
    }
    return box;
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
    var refusalRow = bubble(a.text, 'bot', { url: a.url, source: a.source, refused: a.refused });
    if (a.refused) handoff(text, refusalRow);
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
        bubble('The answer index could not load. You can reach the team on WhatsApp instead.', 'bot');
        handoff('');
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
