/* Makhana Co. — renders the range from MK_PRODUCTS.
 * Loaded before shop.js so the filter chips and the cart pick the cards up. */
(function () {
  'use strict';

  var P = window.MK_PRODUCTS || [];
  var money = function (n) { return '\u20B9' + Number(n).toLocaleString('en-IN'); };

  function pouch(p) {
    var puffs = '<i></i><i></i><i></i>';
    return '<div class="pack" style="--tint:' + p.tint + '">' +
      '<div class="pouch" aria-hidden="true">' +
        '<span class="pouch-brand">MAKHANA CO.</span>' +
        '<span class="pouch-sub">FOX NUT SNACKS</span>' +
        '<span class="pouch-window"><span class="pouch-puffs">' + puffs + '</span>' +
          '<span class="pouch-flavour">' + p.name + '</span></span>' +
        '<span class="pouch-foot">' + p.pack + '</span>' +
      '</div></div>';
  }

  function heat(n) {
    if (n === null || n === undefined) return '';
    var out = '<div class="heat"><span>Heat</span>';
    for (var i = 0; i < 5; i++) out += '<i' + (i < n ? ' class="on"' : '') + '></i>';
    return out + '</div>';
  }

  function card(p) {
    return '<li class="rcard" data-reveal data-cat="' + p.kind + '" data-id="' + p.id + '">' +
      '<div class="rcard-media"><a href="' + p.id + '.html" tabindex="-1" aria-hidden="true">' + (p.tag ? '<span class="rcard-tag">' + p.tag + '</span>' : '') + pouch(p) + '</a></div>' +
      '<h3><a href="' + p.id + '.html">' + p.name + '</a></h3>' +
      '<p class="note">' + p.note + '</p>' +
      heat(p.heat) +
      '<div class="rcard-foot"><span class="rcard-price">' + money(p.price) + '</span>' +
        '<button class="btn btn--sm" type="button" data-add-to-cart data-id="' + p.id + '" data-name="' + p.name +
        '" data-price="' + p.price + '" data-img="' + p.img + '">Add</button></div>' +
    '</li>';
  }

  // ?q= prefills the range search (the WebSite SearchAction points here)
  var q = new URLSearchParams(location.search).get('q');
  var searchInput = document.getElementById('range-search');
  if (q && searchInput) {
    searchInput.value = q;
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
  }

  var grid = document.getElementById('range-grid');
  if (grid) grid.innerHTML = P.map(card).join('');

  var chipHost = document.getElementById('range-chips');
  if (chipHost) {
    var kinds = [{ key: 'all', label: 'All ' + P.length }, { key: 'flavours', label: 'Flavours' },
                 { key: 'boxes', label: 'Boxes' }, { key: 'bulk', label: 'Bulk' }];
    var present = kinds.filter(function (k) {
      return k.key === 'all' || P.some(function (p) { return p.kind === k.key; });
    });
    chipHost.innerHTML = present.map(function (k, i) {
      return '<button class="chip' + (i === 0 ? ' is-on' : '') + '" type="button" data-filter="' + k.key + '">' + k.label + '</button>';
    }).join('');
  }

  // The taste guide table and the cart's "you may also like" both read the flavours only.
  var flavourHost = document.getElementById('taste-rows');
  if (flavourHost) {
    flavourHost.innerHTML = P.filter(function (p) { return p.kind === 'flavours'; }).map(function (p) {
      var dots = '';
      for (var i = 0; i < 5; i++) dots += '<i' + (i < p.heat ? ' class="on"' : '') + '></i>';
      return '<tr><td><span class="taste-fl"><span class="fdot" style="--tint:' + p.tint + '"><i></i></span>' + p.name + '</span></td>' +
        '<td><span class="heat heat--dark">' + dots + '</span></td>' +
        '<td class="taste-note">' + p.note + '</td>' +
        '<td class="taste-note">' + (p.best || 'Straight from the pack.') + '</td></tr>';
    }).join('');
  }
})();
