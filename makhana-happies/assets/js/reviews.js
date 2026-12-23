/* Makhana Co. — Google reviews.
 *
 * Configuration (leave both empty and nothing renders at all):
 *   window.MM_GOOGLE = { placeId: 'ChIJ...', apiKey: 'AIza...' };
 *
 * The block is filled from the Google Places API (New) at runtime. No review is
 * ever hard-coded: if the request fails, the block stays empty rather than
 * showing anything invented. Each review links to its own Google page so a
 * reader can check it.
 */
(function () {
  'use strict';

  var cfg = window.MM_GOOGLE || {};
  var host = document.getElementById('mm-reviews');
  if (!host) return;

  function clear() { host.innerHTML = ''; host.hidden = true; }

  if (!cfg.placeId || !cfg.apiKey) { clear(); return; }

  var url = 'https://places.googleapis.com/v1/places/' + encodeURIComponent(cfg.placeId) +
    '?fields=displayName,rating,userRatingCount,googleMapsUri,reviews&key=' + encodeURIComponent(cfg.apiKey);

  function stars(n) {
    var out = '';
    for (var i = 1; i <= 5; i++) out += '<i class="' + (i <= Math.round(n) ? 'on' : '') + '"></i>';
    return '<span class="rev-stars" aria-label="' + n + ' out of 5">' + out + '</span>';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  fetch(url, { headers: { 'Accept': 'application/json' } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data || !data.reviews || !data.reviews.length) { clear(); return; }
      var rating = data.rating || 0;
      var count = data.userRatingCount || data.reviews.length;
      var place = data.googleMapsUri || '';

      var head = '<div class="rev-head">' +
        '<div class="rev-score"><b>' + rating.toFixed(1) + '</b>' + stars(rating) +
        '<span>' + count + ' Google reviews</span></div>' +
        (place ? '<a class="link-arrow" href="' + esc(place) + '" target="_blank" rel="noopener">See them on Google</a>' : '') +
        '</div>';

      var list = data.reviews.slice(0, 6).map(function (r) {
        var name = (r.authorAttribution && r.authorAttribution.displayName) || 'Google reviewer';
        var link = (r.authorAttribution && r.authorAttribution.uri) || r.googleMapsUri || place;
        var when = r.relativePublishTimeDescription || '';
        var text = (r.text && r.text.text) || '';
        return '<li class="rev-card">' +
          '<div class="rev-top">' + stars(r.rating || 0) + '<span class="rev-when">' + esc(when) + '</span></div>' +
          '<p class="rev-text">' + esc(text) + '</p>' +
          '<div class="rev-who">' + esc(name) +
          (link ? ' · <a href="' + esc(link) + '" target="_blank" rel="noopener nofollow">view on Google</a>' : '') +
          '</div></li>';
      }).join('');

      host.innerHTML = head + '<ul class="rev-grid">' + list + '</ul>';
      host.hidden = false;
      var section = document.getElementById('mm-reviews-section');
      if (section) section.hidden = false;
    })
    .catch(clear);
})();
