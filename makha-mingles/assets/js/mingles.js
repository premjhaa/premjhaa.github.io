/* Makha Mingles — site behaviour: cart, account, filters, forms. Front-end only. */
(function () {
  'use strict';
  var CART = 'mm_cart_v1', USER = 'mm_user_v1';
  var money = function (n) { return n > 0 ? '\u20B9' + Number(n).toLocaleString('en-IN') : 'Quoted per order'; };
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
    if (b) b.setAttribute('aria-label', 'Cart, ' + count() + (count() === 1 ? ' item' : ' items'));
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
    }).join('') : '<p class="small">Your cart is empty. Add a product to start an enquiry.</p>';
    var s = document.getElementById('cart-sub'); if (s) s.textContent = money(total());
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
    }).join('') : '<p class="small">Your cart is empty. <a class="link" href="products.html">Browse products</a></p>';
    var c = document.getElementById('cart-count-page'); if (c) c.textContent = count();
    var t = document.getElementById('cart-total-page'); if (t) t.textContent = money(total());
  }

  /* ------------------------------------------------------------ overlays */
  var drawer = document.getElementById('cart-drawer'), scrim = document.getElementById('scrim'),
      modal = document.getElementById('acct-modal');
  function openCart() { if (!drawer) return; drawer.hidden = false; scrim.hidden = false; document.body.style.overflow = 'hidden'; }
  function closeAll() {
    if (drawer) drawer.hidden = true;
    if (modal) modal.hidden = true;
    if (scrim) scrim.hidden = true;
    document.body.style.overflow = '';
  }

  /* ------------------------------------------------------------- account */
  var user = read(USER, null);
  function paintUser() {
    var u = document.querySelector('[data-user]'); if (u && user) u.textContent = user.name;
    var signed = document.querySelector('.signed'), tabs = document.querySelector('.tabs');
    if (signed) signed.hidden = !user;
    if (tabs) tabs.hidden = !!user;
    document.querySelectorAll('.stack[data-form]').forEach(function (f) { f.hidden = !!user; });
  }
  function openAcct() {
    if (!modal) return;
    modal.hidden = false; scrim.hidden = false; document.body.style.overflow = 'hidden';
    paintUser();
    var i = modal.querySelector('input'); if (i && !user) i.focus();
  }
  if (modal) {
    modal.querySelectorAll('[data-tab]').forEach(function (t) {
      t.addEventListener('click', function () {
        var name = t.getAttribute('data-tab');
        modal.querySelectorAll('[data-tab]').forEach(function (x) {
          var on = x === t; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        modal.querySelectorAll('.stack[data-form]').forEach(function (f) { f.hidden = f.getAttribute('data-form') !== name; });
      });
    });
    modal.querySelectorAll('.stack[data-form]').forEach(function (f) {
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var err = f.querySelector('[data-error]'), d = new FormData(f);
        var em = (d.get('email') || '').trim(), pw = d.get('password') || '';
        var fail = function (m) { if (err) { err.textContent = m; err.hidden = false; } };
        if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(em)) return fail('That email address does not look right.');
        if (pw.length < 8) return fail('Use at least 8 characters for the password.');
        if (f.getAttribute('data-form') === 'create') {
          var nm = (d.get('name') || '').trim();
          if (nm.length < 2) return fail('Tell us what to call you.');
          user = { name: nm, email: em };
        } else { user = { name: em.split('@')[0], email: em }; }
        write(USER, user); if (err) err.hidden = true; paintUser();
      });
    });
    modal.querySelectorAll('[data-signout]').forEach(function (b) {
      b.addEventListener('click', function () { user = null; write(USER, null); paintUser(); });
    });
  }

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
    if (e.target.closest('#acct-open')) { openAcct(); return; }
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
  document.querySelectorAll('form[data-enquiry]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = f.querySelector('[data-error]');
      if (!f.checkValidity()) {
        if (err) { err.textContent = 'Please complete the required fields so we can reply.'; err.hidden = false; }
        f.reportValidity(); return;
      }
      var ok = document.createElement('div');
      ok.className = 'form-ok';
      ok.setAttribute('role', 'status');
      ok.textContent = f.getAttribute('data-enquiry') === 'newsletter'
        ? 'Thank you. You are on the list.'
        : 'Thank you. Your enquiry has been noted and we will reply within two business days.';
      f.replaceWith(ok);
    });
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

  /* cart page enquiry form */
  var cf = document.getElementById('cart-form');
  if (cf) cf.addEventListener('submit', function (e) {
    e.preventDefault();
    var err = cf.querySelector('[data-error]');
    if (!cart.length) { if (err) err.hidden = false; return; }
    if (!cf.checkValidity()) { cf.reportValidity(); return; }
    document.getElementById('checkout-wrap').hidden = true;
    document.getElementById('cart-done').hidden = false;
    cart = []; write(CART, cart); badges();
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

  badges(); render(); page(); paintUser();
})();
