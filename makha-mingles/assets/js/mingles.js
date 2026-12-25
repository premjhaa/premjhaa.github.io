/* Makha Mingles — site behaviour: enquiry list, filters, forms.
   Set MM_ENDPOINT below to the form backend (a Google Apps Script web app URL)
   to make the enquiry forms send. Until it is set, the forms compose the
   enquiry and offer it to copy, and say plainly that nothing was sent. */
(function () {
  'use strict';
  var CART = 'mm_enquiry_v1', USER = 'mm_user_v1';
  var MM_ENDPOINT = 'https://script.google.com/macros/s/AKfycbykwhsQ6F6dWj_Jmk1_qJm0573_OjH9XzB46MvD-6jMEyRJjwZYJnKckJ2kJn-ajt-A/exec';
  var MM_SECRET = 'mm-enq-7f3k9';   /* shared token the endpoint checks; public in page source by design */
  var money = function (n) { return n > 0 ? '\u20B9' + Number(n).toLocaleString('en-IN') : 'Quoted per enquiry'; };
  function read(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* ---------------------------------------------------------------- nav */
  var nav = document.getElementById('nav'), burger = document.getElementById('burger'),
      links = document.getElementById('navlinks'), st = document.getElementById('search-toggle'),
      sp = document.getElementById('nav-search');
  if (nav) window.addEventListener('scroll', function () { nav.classList.toggle('is-stuck', window.scrollY > 6); }, { passive: true });
  if (burger && links) burger.addEventListener('click', function () {
    var open = links.classList.toggle('open');
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  if (st && sp) st.addEventListener('click', function () {
    var open = sp.classList.toggle('on');
    st.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { var i = sp.querySelector('input'); if (i) i.focus(); }
  });

  /* ---------------------------------------------------------------- cart */
  var cart = read(CART, []);
  function count() { return cart.reduce(function (n, i) { return n + i.qty; }, 0); }
  function total() { return cart.reduce(function (n, i) { return n + i.qty * i.price; }, 0); }
  function badges() {
    document.querySelectorAll('.tool .count').forEach(function (e) { e.textContent = count(); });
    var b = document.getElementById('cart-open');
    if (b) b.setAttribute('aria-label', 'Enquiry list, ' + count() + (count() === 1 ? ' item' : ' items'));
  }
  function save() { write(CART, cart); badges(); render(); page(); }
  function add(item) {
    var f = cart.filter(function (i) { return i.id === item.id; })[0];
    if (f) f.qty += item.qty; else cart.push(item);
    save(); openCart();
  }
  function setQty(id, q) {
    cart = cart.map(function (i) { return i.id === id ? Object.assign({}, i, { qty: q }) : i; })
               .filter(function (i) { return i.qty > 0; });
    save();
  }
  function render() {
    var host = document.getElementById('cart-items');
    if (!host) return;
    host.innerHTML = cart.length ? cart.map(function (i) {
      return '<div class="line" data-line="' + i.id + '"><img src="' + i.img + '" alt="">' +
        '<div><b>' + i.name + '</b><span>' + money(i.price) + '</span>' +
        '<div class="qty"><button type="button" data-dec aria-label="One fewer">&minus;</button>' +
        '<span>' + i.qty + '</span><button type="button" data-inc aria-label="One more">+</button></div></div>' +
        '<button class="x" type="button" data-remove aria-label="Remove">&times;</button></div>';
    }).join('') : '<p class="small">Your enquiry list is empty. Add a product to start an enquiry.</p>';
    var s = document.getElementById('cart-sub'); if (s) s.textContent = count();
  }
  function page() {
    var host = document.getElementById('cart-page-items');
    if (!host) return;
    host.innerHTML = cart.length ? cart.map(function (i) {
      return '<div class="line" data-line="' + i.id + '"><img src="' + i.img + '" alt="">' +
        '<div><b>' + i.name + '</b><span>' + money(i.price) + ' &middot; indicative</span>' +
        '<div class="qty"><button type="button" data-dec aria-label="One fewer">&minus;</button>' +
        '<span>' + i.qty + '</span><button type="button" data-inc aria-label="One more">+</button></div></div>' +
        '<button class="x" type="button" data-remove aria-label="Remove">&times;</button></div>';
    }).join('') : '<p class="small">Your enquiry list is empty. <a class="link" href="products.html">Browse products</a></p>';
    var c = document.getElementById('cart-count-page'); if (c) c.textContent = count();
    var t = document.getElementById('cart-total-page'); if (t) t.textContent = money(total());
  }

  /* ------------------------------------------------------------ overlays */
  var drawer = document.getElementById('cart-drawer'), scrim = document.getElementById('scrim');
  function openCart() { if (!drawer) return; drawer.hidden = false; scrim.hidden = false; document.body.style.overflow = 'hidden'; }
  function closeAll() {
    if (drawer) drawer.hidden = true;
    if (scrim) scrim.hidden = true;
    document.body.style.overflow = '';
  }

  /* No accounts: an enquiry does not need a login, and a fake one would be a lie. */

  /* --------------------------------------------------------------- click */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-add]');
    if (a) {
      add({ id: a.getAttribute('data-id'), name: a.getAttribute('data-name'),
            price: parseInt(a.getAttribute('data-price'), 10) || 0,
            img: a.getAttribute('data-img'), qty: 1 });
      var lab = a.innerHTML; a.innerHTML = 'Added \u2713';
      setTimeout(function () { a.innerHTML = lab; }, 1200);
      return;
    }
    if (e.target.closest('#cart-open')) { openCart(); return; }
    if (e.target.closest('[data-close]') || e.target === scrim) { closeAll(); return; }
    var line = e.target.closest('[data-line]');
    if (line) {
      var id = line.getAttribute('data-line');
      var it = cart.filter(function (i) { return i.id === id; })[0];
      if (!it) return;
      if (e.target.closest('[data-inc]')) setQty(id, it.qty + 1);
      else if (e.target.closest('[data-dec]')) setQty(id, it.qty - 1);
      else if (e.target.closest('[data-remove]')) setQty(id, 0);
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });

  /* ------------------------------------------------------ filters + search */
  var chips = document.querySelectorAll('[data-filter]'),
      search = document.getElementById('product-search'),
      cards = [].slice.call(document.querySelectorAll('#product-grid .pcard')),
      empty = document.getElementById('product-empty');
  var active = 'all';
  function apply() {
    var q = (search && search.value || '').trim().toLowerCase(), shown = 0;
    cards.forEach(function (c) {
      var hay = (c.getAttribute('data-name') + ' ' + c.getAttribute('data-cat') + ' ' + c.textContent).toLowerCase();
      var ok = (active === 'all' || c.getAttribute('data-cat').indexOf(active) > -1 || hay.indexOf(active) > -1) && (!q || hay.indexOf(q) > -1);
      c.hidden = !ok; if (ok) shown++;
    });
    if (empty) empty.hidden = shown > 0;
  }
  chips.forEach(function (ch) {
    ch.addEventListener('click', function () {
      chips.forEach(function (x) { x.classList.toggle('on', x === ch); });
      active = ch.getAttribute('data-filter'); apply();
    });
  });
  if (search) search.addEventListener('input', apply);
  var qs = new URLSearchParams(location.search).get('q');
  if (qs && search) { search.value = qs; apply(); }

  /* --------------------------------------------------------------- forms */
  function enquiryText(p) {
    var lines = ['New Makha Mingles enquiry', ''];
    Object.keys(p).forEach(function (k) {
      if (k === 'sent_at' || k === 'page' || k === 'secret') return;
      var label = k.charAt(0).toUpperCase() + k.slice(1);
      lines.push(label + ': ' + p[k]);
    });
    lines.push('', 'From page: ' + p.page);
    return lines.join('\n');
  }
  function showComposed(f, p) {
    var box = document.createElement('div');
    box.className = 'form-card';
    box.setAttribute('role', 'status');
    var h = document.createElement('h2'); h.className = 'h3'; h.textContent = 'Your enquiry is ready to send';
    var note = document.createElement('p'); note.className = 'small'; note.style.marginTop = '8px';
    note.textContent = 'This form is not connected to an inbox yet, so nothing has been sent. Copy the enquiry below and send it to us directly.';
    var ta = document.createElement('textarea');
    ta.value = enquiryText(p); ta.rows = 13; ta.setAttribute('aria-label', 'Your enquiry');
    ta.style.cssText = 'width:100%;margin-top:14px;padding:12px;font:inherit;border:1px solid #d8d2c4;border-radius:10px;background:#fff';
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn'; btn.style.marginTop = '12px'; btn.textContent = 'Copy enquiry';
    btn.addEventListener('click', function () {
      var done = function () { btn.textContent = 'Copied'; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(done, function () { ta.select(); });
      } else { ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} }
    });
    box.appendChild(h); box.appendChild(note); box.appendChild(ta); box.appendChild(btn);
    f.replaceWith(box);
  }
  function sendEnquiry(f, items) {
    var err = f.querySelector('[data-error]');
    if (!f.checkValidity()) {
      if (err) { err.textContent = 'Please complete the required fields so we can reply.'; err.hidden = false; }
      f.reportValidity(); return;
    }
    var d = new FormData(f), p = {};
    d.forEach(function (v, k) { if (k !== 'website') p[k] = String(v).trim(); });
    p.secret = MM_SECRET;
    if (p.website) return; /* honeypot */
    p.page = location.pathname.split('/').pop() || 'index.html';
    p.sent_at = new Date().toISOString();
    if (items) p.items = items;
    if (!MM_ENDPOINT) { showComposed(f, p); return; }
    var btn = f.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
    fetch(MM_ENDPOINT, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(p)
    }).then(function () {
      var ok = document.createElement('div');
      ok.className = 'form-ok'; ok.setAttribute('role', 'status');
      ok.textContent = 'Thank you. Your enquiry has been sent and we will reply by email.';
      f.replaceWith(ok);
    }, function () {
      if (btn) { btn.disabled = false; btn.textContent = 'Send enquiry'; }
      showComposed(f, p);
    });
  }
  document.querySelectorAll('form[data-enquiry]').forEach(function (f) {
    f.addEventListener('submit', function (e) { e.preventDefault(); sendEnquiry(f, null); });
  });

  /* contact page presets */
  var sel = document.querySelector('form[data-enquiry] select');
  document.querySelectorAll('[data-preset]').forEach(function (a) {
    a.addEventListener('click', function () {
      var v = a.getAttribute('data-preset');
      if (sel) {
        [].forEach.call(sel.options, function (o) {
          if (o.text.toLowerCase().indexOf(v.split('-')[0]) > -1) sel.value = o.value || o.text;
        });
      }
      var host = document.getElementById('enquiry');
      if (host) host.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  var preset = new URLSearchParams(location.search).get('enquiry');
  if (preset && sel) {
    [].forEach.call(sel.options, function (o) {
      if (o.text.toLowerCase().indexOf(preset.split('-')[0]) > -1) sel.value = o.value || o.text;
    });
  }

  /* enquiry list page */
  var cf = document.getElementById('cart-form');
  if (cf) cf.addEventListener('submit', function (e) {
    e.preventDefault();
    var err = cf.querySelector('[data-error]');
    if (!cart.length) { if (err) err.hidden = false; return; }
    sendEnquiry(cf, cart.map(function (i) { return i.name + ' x' + i.qty; }).join('; '));
  });


  /* -------------------------------------------------------------- reveal */
  var items = [].slice.call(document.querySelectorAll('[data-reveal]'));
  function sweep() {
    var h = window.innerHeight;
    items.forEach(function (el) {
      if (!el.classList.contains('in') && el.getBoundingClientRect().top < h * 1.05) el.classList.add('in');
    });
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -5% 0px', threshold: 0.05 });
    items.forEach(function (el) { io.observe(el); });
  } else { items.forEach(function (el) { el.classList.add('in'); }); }
  window.addEventListener('load', function () { setTimeout(sweep, 300); });
  window.addEventListener('scroll', function () { requestAnimationFrame(sweep); }, { passive: true });

  badges(); render(); page();
})();
