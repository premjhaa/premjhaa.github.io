/* Makhana Co. — demo shop: cart, account, filters. Front-end only. */
(function () {
  'use strict';
  var CART_KEY = 'mk_cart_v1', USER_KEY = 'mk_user_v1';
  var money = function (n) { return '\u20B9' + Number(n).toLocaleString('en-IN'); };
  function read(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var cart = read(CART_KEY, []);
  function count() { return cart.reduce(function (n, i) { return n + i.qty; }, 0); }
  function total() { return cart.reduce(function (n, i) { return n + i.qty * i.price; }, 0); }

  function badges() {
    var n = count();
    document.querySelectorAll('.cart-count').forEach(function (el) { el.textContent = n; });
    document.querySelectorAll('[aria-label^="Cart"]').forEach(function (el) {
      el.setAttribute('aria-label', 'Cart, ' + n + (n === 1 ? ' item' : ' items'));
    });
  }

  function save() { write(CART_KEY, cart); badges(); render(); page(); }

  function add(data) {
    var f = cart.filter(function (i) { return i.id === data.id; })[0];
    if (f) { f.qty += data.qty; } else { cart.push(data); }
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
      return '<div class="cart-line" data-line="' + i.id + '">' +
        '<img src="' + i.img + '" alt="" width="72" height="72">' +
        '<div class="cart-line-body"><b>' + i.name + '</b><span>' + money(i.price) + '</span>' +
        '<div class="cart-qty"><button type="button" data-dec aria-label="One fewer">&minus;</button>' +
        '<span>' + i.qty + '</span><button type="button" data-inc aria-label="One more">+</button></div></div>' +
        '<button class="cart-remove" type="button" data-remove aria-label="Remove ' + i.name + '">&times;</button></div>';
    }).join('') : '<p class="cart-empty">Your cart is empty. The four-pack is where most people start.</p>';
    var sub = document.getElementById('cart-subtotal');
    if (sub) sub.textContent = money(total());
    var go = document.getElementById('cart-go');
    if (go) go.classList.toggle('is-off', !cart.length);
  }

  function page() {
    var host = document.getElementById('cart-page-items');
    if (!host) return;
    host.innerHTML = cart.length ? cart.map(function (i) {
      return '<div class="cart-row" data-line="' + i.id + '">' +
        '<img src="' + i.img + '" alt="" width="96" height="96">' +
        '<div class="cart-row-body"><b>' + i.name + '</b><span>' + money(i.price) + ' each</span></div>' +
        '<div class="cart-qty"><button type="button" data-dec aria-label="One fewer">&minus;</button><span>' + i.qty + '</span>' +
        '<button type="button" data-inc aria-label="One more">+</button></div>' +
        '<b class="cart-row-total">' + money(i.price * i.qty) + '</b>' +
        '<button class="cart-remove" type="button" data-remove aria-label="Remove ' + i.name + '">&times;</button></div>';
    }).join('') : '<div class="cart-page-empty"><p>Your cart is empty.</p><a class="btn" href="index.html#range">Shop the range</a></div>';
    var t = total(), ship = t === 0 || t >= 499 ? 0 : 49;
    var set = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
    set('cart-page-subtotal', money(t));
    set('cart-page-shipping', ship === 0 ? 'Free' : money(ship));
    set('cart-page-total', money(t + ship));
    set('cart-page-count', count());
    var f = document.getElementById('checkout-form');
    if (f) f.hidden = !cart.length;
    var e = document.getElementById('cart-empty-note');
    if (e) e.hidden = !!cart.length;
  }

  var drawer = document.getElementById('cart-drawer'), scrim = document.getElementById('scrim'),
      modal = document.getElementById('account-modal');
  function openCart() {
    if (!drawer) return;
    drawer.hidden = false; scrim.hidden = false; document.body.classList.add('is-locked');
    var b = drawer.querySelector('[data-close]'); if (b) b.focus();
  }
  function closeAll() {
    if (drawer) drawer.hidden = true;
    if (modal) modal.hidden = true;
    if (scrim) scrim.hidden = true;
    document.body.classList.remove('is-locked');
  }

  /* account */
  var user = read(USER_KEY, null);
  function paintUser() {
    var n = document.querySelector('[data-user-name]');
    if (n && user) n.textContent = user.name;
    var signed = document.querySelector('.acct-signed'),
        tabs = document.querySelector('.acct-tabs');
    if (signed) signed.hidden = !user;
    if (tabs) tabs.hidden = !!user;
    document.querySelectorAll('.acct-form').forEach(function (f) { f.hidden = !!user; });
    var chip = document.querySelector('#account-open');
    if (chip) chip.classList.toggle('is-in', !!user);
  }
  function openAccount() {
    if (!modal) return;
    modal.hidden = false; scrim.hidden = false; document.body.classList.add('is-locked');
    paintUser();
    var i = modal.querySelector('input'); if (i && !user) i.focus();
  }
  function err(el, msg) { if (el) { el.textContent = msg; el.hidden = false; } }

  if (modal) {
    modal.querySelectorAll('[data-tab]').forEach(function (tab) {
      tab.addEventListener('click', function () {
        var name = tab.getAttribute('data-tab');
        modal.querySelectorAll('[data-tab]').forEach(function (t) {
          var on = t === tab; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        modal.querySelectorAll('.acct-form').forEach(function (f) { f.hidden = f.getAttribute('data-form') !== name; });
      });
    });
    modal.querySelectorAll('.acct-form').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var box = form.querySelector('[data-error]'), d = new FormData(form);
        var email = (d.get('email') || '').trim(), pass = d.get('password') || '';
        if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return err(box, 'That email address does not look right.');
        if (pass.length < 8) return err(box, 'Use at least 8 characters for the password.');
        if (form.getAttribute('data-form') === 'create') {
          var nm = (d.get('name') || '').trim();
          if (nm.length < 2) return err(box, 'Tell us what to call you.');
          user = { name: nm, email: email };
        } else {
          user = { name: email.split('@')[0], email: email };
        }
        write(USER_KEY, user); if (box) box.hidden = true; paintUser();
      });
    });
    modal.querySelectorAll('[data-signout]').forEach(function (b) {
      b.addEventListener('click', function () { user = null; write(USER_KEY, null); paintUser(); });
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-add-to-cart]');
    if (btn) {
      var q = 1, out = document.querySelector('[data-qty] output');
      if (btn.closest('.hero-buy') && out) q = parseInt(out.textContent, 10) || 1;
      add({
        id: btn.getAttribute('data-id') || 'item',
        name: btn.getAttribute('data-name') || 'Makhana pack',
        price: parseInt(btn.getAttribute('data-price'), 10) || 0,
        img: btn.getAttribute('data-img') || 'assets/img/pack-1.jpg',
        qty: q
      });
      var label = btn.innerHTML;
      btn.innerHTML = 'Added \u2713'; btn.classList.add('is-added');
      setTimeout(function () { btn.innerHTML = label; btn.classList.remove('is-added'); }, 1200);
      return;
    }
    if (e.target.closest('#cart-open')) { openCart(); return; }
    if (e.target.closest('#account-open')) { openAccount(); return; }
    if (e.target.closest('[data-close]') || e.target === scrim) { closeAll(); return; }

    var line = e.target.closest('[data-line]');
    if (line) {
      var id = line.getAttribute('data-line');
      var item = cart.filter(function (i) { return i.id === id; })[0];
      if (!item) return;
      if (e.target.closest('[data-inc]')) setQty(id, item.qty + 1);
      else if (e.target.closest('[data-dec]')) setQty(id, item.qty - 1);
      else if (e.target.closest('[data-remove]')) setQty(id, 0);
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });

  /* filters + search */
  var chips = document.querySelectorAll('[data-filter]'),
      search = document.getElementById('range-search'),
      cards = [].slice.call(document.querySelectorAll('.rcard')),
      grid = document.querySelector('.rgrid'),
      empty = document.getElementById('range-empty');
  if (grid && !empty) {
    empty = document.createElement('p');
    empty.id = 'range-empty'; empty.className = 'range-empty'; empty.hidden = true;
    empty.textContent = 'No flavours match that. Try \u201Csalt\u201D or \u201Cperi\u201D.';
    grid.parentNode.insertBefore(empty, grid.nextSibling);
  }
  var active = 'all';
  function apply() {
    var q = (search && search.value || '').trim().toLowerCase(), shown = 0;
    cards.forEach(function (c) {
      var hay = ((c.querySelector('h3') || {}).textContent + ' ' + (c.querySelector('.note') || {}).textContent + ' ' + (c.getAttribute('data-cat') || '')).toLowerCase();
      var ok = (active === 'all' || hay.indexOf(active) > -1) && (!q || hay.indexOf(q) > -1);
      c.hidden = !ok; if (ok) shown++;
    });
    if (empty) empty.hidden = shown > 0;
  }
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      chips.forEach(function (c) { c.classList.toggle('is-on', c === chip); });
      active = chip.getAttribute('data-filter'); apply();
    });
  });
  if (search) search.addEventListener('input', apply);
  var hdrForm = document.querySelector('#hdr-search form');
  if (hdrForm) hdrForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (search) search.value = hdrForm.querySelector('input').value;
    apply();
    var r = document.getElementById('range'); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('search-toggle').setAttribute('aria-expanded', 'false');
    document.getElementById('hdr-search').classList.remove('is-open');
  });

  /* checkout */
  var co = document.getElementById('checkout-form');
  if (co) co.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!cart.length) { var er = co.querySelector('[data-error]'); if (er) er.hidden = false; return; }
    if (!co.checkValidity()) { co.reportValidity(); return; }
    var t = total() + (total() >= 499 ? 0 : 49);
    var ot = document.getElementById('order-total'); if (ot) ot.textContent = money(t);
    document.getElementById('checkout-wrap').hidden = true;
    document.getElementById('checkout-done').hidden = false;
    cart = []; write(CART_KEY, cart); badges();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  badges(); render(); page(); paintUser();
  window.__shopReady = true;
})();
