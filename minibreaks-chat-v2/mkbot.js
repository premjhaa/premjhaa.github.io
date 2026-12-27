/* MiniBreaks answer engine. Retrieval only: no model, no network calls, no storage.
   Built from the public pages of minibreaks.in. Prices are the published day-stay
   rates read on 2026-12-24 and are always quoted with that date and a link. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MKBot = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PHONE = '+91 9560578967';
  var SITE = 'https://minibreaks.in/';

  var STOP = ('a an the is are am was were be been being do does did doing have has had having ' +
    'i me my we our you your he she it they them this that these those of in on at to for with ' +
    'about from by as and or but if then than so such can could will would shall should may might ' +
    'please tell give show want need like any some there here what which who whom how when where why ' +
    'it its ok okay hi hello hey thanks thank').split(' ');

  var SYN = [
    [/\b(hrs?|hourly|hours?)\b/g, 'hours'],
    [/\bday[\s-]?(use|stay|pass|cation)\b/g, 'dayuse'],
    [/\b(couple|unmarried)\b/g, 'couple'],
    [/\b(refund|refundable|money\s?back|reimburs)/g, 'refund'],
    [/\b(cancel|cancellation|cancelling|canceled|cancelled)/g, 'cancel'],
    [/\b(aadhaar|aadhar|pan\s?card|passport|voter|licen[cs]e|identity|id\s?proof|id\s?card)\b/g, 'idproof'],
    [/\bcheck[\s-]?in\b/g, 'checkin'],
    [/\bcheck[\s-]?out\b/g, 'checkout'],
    [/\b(price|prices|pricing|cost|costs|rate|rates|tariff|charges|charge|amount|kitna|kitne|cheap|cheapest|lowest|budget|affordable)\b/g, 'price'],
    [/\b(commission|payout|partner|partnership|onboard\w*|tie[\s-]?up|list\s+my\s+hotel|franchise)\b/g, 'partner'],
    [/\b(book|booking|reserve|reservation|booked)\b/g, 'book'],
    [/\b(pay|payment|payments|upi|netbanking|net\s?banking|wallet|card|ccavenue|cc\s?avenue)\b/g, 'pay'],
    [/\b(phone|call|contact|support|helpline|number|email|reach)\b/g, 'contact'],
    [/\b(wifi|wi[\s-]?fi|internet)\b/g, 'wifi'],
    [/\b(spa|massage|wellness)\b/g, 'spa'],
    [/\b(buffet|lunch|dinner|dining|restaurant|dine|brunch|food)\b/g, 'dining'],
    [/\b(bar|drinks|pub|brewery)\b/g, 'bar'],
    [/\b(gst|tax|taxes|convenience|service\s?fee|extra\s?charges)\b/g, 'fees'],
    [/\b(available|availability|vacancy|vacant)\b/g, 'availability'],
    [/\b(bangalore|bengaluru)\b/g, 'bangalore'],
    [/\b(gurgaon|gurugram)\b/g, 'gurgaon'],
    [/\b(new\s?delhi|delhi\s?ncr|ncr)\b/g, 'delhi'],
    [/\b(bombay)\b/g, 'mumbai'],
    [/\b(calcutta)\b/g, 'kolkata'],
    [/\b(madras)\b/g, 'chennai'],
    [/\b(benaras|banaras|kashi)\b/g, 'varanasi']
  ];

  function norm(s) {
    var t = String(s || '').toLowerCase();
    t = t.replace(/[\u2018\u2019\u201c\u201d]/g, "'").replace(/[\u2013\u2014]/g, '-');
    for (var i = 0; i < SYN.length; i++) t = t.replace(SYN[i][0], SYN[i][1]);
    t = t.replace(/[^a-z0-9'\- ]+/g, ' ').replace(/\s+/g, ' ').trim();
    return t;
  }

  function stem(w) {
    if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + 'y';
    if (w.length > 4 && /(ses|xes|ches|shes)$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1);
    return w;
  }

  function tokens(s) {
    var out = [], parts = norm(s).split(' ');
    for (var i = 0; i < parts.length; i++) {
      var w = parts[i];
      if (!w || w.length < 2) continue;
      if (STOP.indexOf(w) !== -1) continue;
      out.push(stem(w));
    }
    return out;
  }

  function money(n) { return '\u20b9' + Number(n).toLocaleString('en-IN'); }

  function fmtDate(iso) {
    var d = new Date(iso + 'T00:00:00');
    var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return d.getDate() + ' ' + m[d.getMonth()] + ' ' + d.getFullYear();
  }

  function create(index) {
    var meta = index.meta || {};
    var checked = fmtDate(meta.priceChecked || meta.builtAt);
    var hotels = index.hotels || [];
    /* the site lists a few hotels under two URLs; keep the richer record of each pair */
    (function () {
      var seen = {}, merged = [], score = function (x) {
        return Object.keys(x.prices || {}).length * 10 + (x.address ? 3 : 0) + (x.addons ? 1 : 0) + (x.about ? 1 : 0);
      };
      hotels.forEach(function (h) {
        if (!(h.name || '').trim()) { merged.push(h); return; }
        var key = norm(h.name).replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim() + '|' + (h.cities || []).join(',');
        if (seen[key] === undefined) { seen[key] = merged.length; merged.push(h); return; }
        if (score(h) > score(merged[seen[key]])) merged[seen[key]] = h;
      });
      hotels = merged;
    })();
    var cities = index.cities || [];
    var deals = index.deals || [];
    var chunks = index.chunks || [];
    var collections = index.collections || [];
    var amenities = [];
    hotels.forEach(function (h) { (h.addons || []).forEach(function (a) { amenities.push({ h: h, a: a }); }); });

    /* ---------- retrieval index (BM25) ---------- */
    var docs = [], df = {}, N = 0, avgdl = 0;
    function addDoc(d) {
      var toks = tokens(d.text);
      d.toks = toks; d.tf = {}; d.len = toks.length;
      for (var i = 0; i < toks.length; i++) d.tf[toks[i]] = (d.tf[toks[i]] || 0) + 1;
      for (var k in d.tf) df[k] = (df[k] || 0) + 1;
      avgdl += d.len; docs.push(d); N++;
    }
    chunks.forEach(function (c, i) {
      addDoc({ id: 'c' + i, type: 'chunk', ref: c, text: c.title + ' ' + c.text });
    });
    hotels.forEach(function (h, i) {
      var t = [h.name, (h.cities || []).join(' '), h.address || '', h.about || '',
        (h.inclusions || []).join(' '), (h.addons || []).map(function (a) { return a.name; }).join(' '),
        h.dayWindow || '', (h.stars ? h.stars + ' star' : '')].join(' ');
      addDoc({ id: 'h' + i, type: 'hotel', ref: h, text: t });
    });
    cities.forEach(function (c, i) {
      addDoc({ id: 't' + i, type: 'city', ref: c, text: c.name + ' hotels hourly stays day use ' + c.slug });
    });
    deals.forEach(function (d, i) {
      addDoc({ id: 'd' + i, type: 'deal', ref: d, text: d.name + ' ' + d.kind + ' ' + (d.city || '') });
    });
    avgdl = N ? avgdl / N : 1;

    function bm25(qtoks) {
      var scores = [];
      for (var i = 0; i < docs.length; i++) {
        var d = docs[i], s = 0;
        for (var j = 0; j < qtoks.length; j++) {
          var t = qtoks[j]; if (!d.tf[t]) continue;
          var idf = Math.log(1 + (N - df[t] + 0.5) / (df[t] + 0.5));
          var f = d.tf[t], denom = f + 1.4 * (1 - 0.75 + 0.75 * d.len / avgdl);
          s += idf * (f * 2.4) / denom;
        }
        if (s > 0) scores.push({ d: d, s: s / Math.sqrt(qtoks.length) });
      }
      scores.sort(function (a, b) { return b.s - a.s; });
      return scores;
    }

    /* ---------- lookups ---------- */
    var cityBySlug = {};
    cities.forEach(function (c) { cityBySlug[c.slug.toLowerCase()] = c; });

    var CITY_ALIAS = { 'delhi': 'new-delhi', 'new delhi': 'new-delhi', 'gurugram': 'gurgaon', 'bengaluru': 'bangalore' };
    /* Every city the question names, in the order it names them. A named city is a hard
       filter on retrieval, never a ranking hint. */
    function findCities(q) {
      var n = ' ' + norm(q) + ' ';
      var hits = [];
      function push(c, at) {
        if (!c) return;
        for (var k = 0; k < hits.length; k++) if (hits[k].c.slug === c.slug) return;
        hits.push({ c: c, at: at });
      }
      for (var alias in CITY_ALIAS) {
        var at = n.indexOf(' ' + alias + ' ');
        if (at !== -1) push(cityBySlug[CITY_ALIAS[alias]], at);
      }
      for (var i = 0; i < cities.length; i++) {
        var c = cities[i];
        var a = n.indexOf(' ' + c.slug.toLowerCase().replace(/-/g, ' ') + ' ');
        var b = n.indexOf(' ' + c.name.toLowerCase() + ' ');
        if (a !== -1) push(c, a);
        else if (b !== -1) push(c, b);
      }
      hits.sort(function (x, y) { return x.at - y.at; });
      return hits.map(function (h) { return h.c; });
    }
    function findCity(q) { return findCities(q)[0] || null; }
    function findHotel(q, citySlug) {
      var n = norm(q), best = null, bestScore = 0;
      var cityWords = {};
      cities.forEach(function (c) { c.name.toLowerCase().split(/\s+/).forEach(function (w) { cityWords[w] = 1; }); });
      ['pune','gurgaon','delhi','mumbai','goa','agra','indore','manesar','gurugram'].forEach(function (w) { cityWords[w] = 1; });
      for (var i = 0; i < hotels.length; i++) {
        var h = hotels[i];
        if (citySlug && (h.cities || []).indexOf(citySlug) === -1) continue;
        var name = norm(h.name).replace(/\b(day stay room only at|hourly stay at|at)\b/g, ' ').replace(/\s+/g, ' ').trim();
        if (name.length < 5) continue;
        var words = name.split(' ');
        var distinctive = words.filter(function (w) { return w.length > 2 && !cityWords[w] && STOP.indexOf(w) === -1 && w !== 'hotel'; });
        if (!distinctive.length) continue;
        var score = 0;
        if (n.indexOf(name) !== -1) score = 1000 + name.length;
        else {
          var got = 0, brand = 0;
          distinctive.forEach(function (w) {
            if (n.indexOf(w) === -1) return;
            got++;
            if (w.length >= 8) brand = 1;
          });
          if (got >= 2 && got / distinctive.length >= 0.5) score = 100 * (got / distinctive.length) + got * 5;
          else if (distinctive.length === 1 && got === 1 && distinctive[0].length >= 5) score = 50 + distinctive[0].length;
          else if (got === 1 && brand) score = 40 + distinctive.join(' ').length / 100;
        }
        if (score > bestScore) { best = h; bestScore = score; }
      }
      return best;
    }
    function priceLine(h) {
      var p = h.prices || {}, bits = [];
      ['h4', 'h6', 'h8'].forEach(function (k) {
        var lbl = k.replace('h', '') + ' hours';
        if (p[k]) bits.push(lbl + ' ' + money(p[k]));
        else if ((h.soldout || []).indexOf(k) !== -1) bits.push(lbl + ' sold out');
      });
      if (!bits.length) return null;
      return bits.join(', ') + ' (published rates, checked ' + checked + ')';
    }
    function hotelSummary(h) {
      var where = (h.cities || []).length ? (h.cities[0].replace(/-/g, ' ').replace(/\b\w/g, function (m) { return m.toUpperCase(); })) : '';
      var s = h.name + (where ? ' in ' + where : '');
      var facts = [];
      if (h.stars) facts.push(h.stars + '-star');
      if (h.address) facts.push(h.address);
      if (facts.length) s += ' (' + facts.join(', ') + ')';
      var pl = priceLine(h);
      s += '. ' + (pl ? 'Day-stay rates: ' + pl + '.' : 'Rates are not shown on the city page; the hotel page carries them.');
      return s;
    }
    function topHotels(city, k) {
      return hotels.filter(function (h) { return (h.cities || []).indexOf(city.slug) !== -1; }).slice(0, k || 5);
    }
    function cheapest(city, dur) {
      var list = hotels.filter(function (h) { return (h.cities || []).indexOf(city.slug) !== -1 && h.prices && h.prices[dur]; });
      list.sort(function (a, b) { return a.prices[dur] - b.prices[dur]; });
      return list[0] || null;
    }

    /* ---------- answers ---------- */
    function A(text, opts) {
      opts = opts || {};
      return { text: text, url: opts.url || '', source: opts.source || '', chips: opts.chips || [], intent: opts.intent || '', refused: !!opts.refused, score: opts.score || 0 };
    }
    var CHIPS = ['Which cities do you cover?', 'Hotels in Pune for 4 hours', 'What are the timings?',
      'ID proof at check-in', 'How do I book?', 'Do you take couples?'];

    function refuse(kind, q) {
      if (kind === 'cancel') return A('I can\'t give you a cancellation or refund answer for a booking. The terms differ by hotel, and the pages that describe them don\'t agree with each other, so I won\'t guess. Your hotel page and your voucher carry the terms for your booking, and support can confirm them on ' + PHONE + '.', { intent: 'cancel', refused: true, source: 'Terms and Conditions', url: 'https://minibreaks.in/terms-condition' });
      if (kind === 'partner') return A('Commission, payout and partner terms aren\'t published anywhere on the site and I don\'t hold them, so I won\'t quote a figure. The team can give you the written terms on ' + PHONE + '.', { intent: 'partner', refused: true, url: 'https://minibreaks.in/contact-us', source: 'Contact' });
      if (kind === 'availability') return A('I can\'t confirm availability, hold a room or promise a time slot. The hotel page shows the live slots for your date, and that is the only place a slot is real.', { intent: 'availability', refused: true, source: 'Booking search', url: 'https://minibreaks.in/' });
      if (kind === 'dateprice') return A('I only hold the published day-stay rates, checked ' + checked + '. I can\'t price a specific date or slot: the live price is calculated on the hotel page when you pick your date.', { intent: 'dateprice', refused: true, url: 'https://minibreaks.in/' });
      return A('That one is outside what I can answer. I can help with cities, hotels, day-stay timings, check-in, payment and how booking works. For anything else, the team is on ' + PHONE + '.', { intent: 'offtopic', refused: true, url: SITE });
    }

    function answer(q) {
      var n = norm(q), qt = tokens(q);
      var cityList = findCities(q);
      var city = cityList[0] || null;
      var hotel = findHotel(q, city ? city.slug : '');
      var hotelNamed = false;
      if (hotel) {
        var hname = norm(hotel.name).replace(/\b(day stay room only at|hourly stay at|at)\b/g, ' ').replace(/\s+/g, ' ').trim();
        hotelNamed = n.indexOf(hname) !== -1 || hname.split(' ').some(function (w) { return w.length >= 8 && n.indexOf(w) !== -1; });
      }
      var MONTHS = 'january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec';
      var dateish = new RegExp('\\b(today|tomorrow|tonight|day after|this weekend|next week|next month|' +
        '\\d{1,2}(st|nd|rd|th)?\\s+(' + MONTHS + ')|(' + MONTHS + ')\\s+\\d{1,2}|\\d{1,2}[/-]\\d{1,2})\\b');

      if (/^(hi|hello|hey|namaste|good (morning|evening|afternoon))\b/.test(n))
        return A('Hello. Ask me about day-stay hotels, cities, timings or booking.', { intent: 'greet', chips: CHIPS });
      if (/\b(what|who)\b[^.]{0,30}\b(minibreaks|mini breaks|this site|this company)\b/.test(n) || /\babout (minibreaks|you|the (site|company|platform))\b/.test(n) || /\bwho are you\b/.test(n))
        return A('MiniBreaks is a hotel booking platform for short stays: rooms by the hour in 4, 6 or 8-hour blocks, day-use rooms, and hotel experiences like spa, dining and bar deals. Hotels are listed in ' + cities.length + ' cities, and you book online with instant confirmation.',
          { intent: 'about', source: 'About MiniBreaks', url: 'https://minibreaks.in/About-Us' });

      if (!qt.length) return A('Ask me about cities, hotels, day-stay timings or how booking works.', { intent: 'empty', chips: CHIPS });
      if (/\b(thanks|thank you|thx)\b/.test(n)) return A('Anytime.', { intent: 'thanks', chips: CHIPS });

      /* hard rules: these four never get a guess */
      if (/\bpartner\b/.test(n) || /\bcommission\b/.test(n) || /\bpayout\b/.test(n) ||
        /\b(list|add|onboard|register)\b.*\b(hotel|property|propert)\b/.test(n))
        return refuse('partner', q);
      if (/\bcancel/.test(n) || /\brefund/.test(n) || /\bamend/.test(n) || /\breschedul/.test(n))
        return refuse('cancel', q);
      if (/\bidproof\b/.test(n))
        return A('Every guest over 18 needs photo ID at check-in. Accepted: passport, driving licence, voter ID or ration card. A PAN card is not accepted. Without valid ID the hotel can refuse check-in, and that is not refundable.',
          { intent: 'idproof', source: 'Terms and Conditions', url: 'https://minibreaks.in/terms-condition' });
      var asksAvailability = /\bavailability\b/.test(n) || /\bavailable\b/.test(n) || /\bvacan/.test(n) ||
        /\bslot\b/.test(n) && (dateish.test(n) || /\bfor (me|us|today|tomorrow)\b/.test(n) || /\bany\b/.test(n)) ||
        /\bbook (it |this )?(now|today|tonight)\b/.test(n) || (/\bcan i (get|book) (a )?(room|slot)\b/.test(n) && dateish.test(n));
      if (asksAvailability) return refuse('availability', q);
      if (/\bprice\b/.test(n) && dateish.test(n)) return refuse('dateprice', q);

      if (/\bfees\b/.test(n) && !/\bpay\b/.test(n))
        return A('Listed prices include applicable taxes. A convenience or service fee may be added, and it is shown before you pay. Anything you take at the hotel itself, like an upgrade, minibar or a meal not in the package, is paid there.',
          { intent: 'fees', source: 'FAQ', url: 'https://minibreaks.in/our-page/faqs' });

      if (/\bcheckin\b/.test(n) && !/\bidproof\b/.test(n) || /\bcheckout\b/.test(n) && !/\bidproof\b/.test(n))
        return A('Standard check-in is 12:00 PM and check-out is 11:00 AM unless the hotel says otherwise. Day-stay rooms are booked in 4, 6 or 8-hour blocks, and many hotels run them between 12 PM and 6 PM. Early check-in and late check-out are at the hotel\'s discretion and may be charged.',
          { intent: 'checkin', source: 'Terms and Conditions', url: 'https://minibreaks.in/terms-condition', chips: CHIPS });

      if (/\bhow many hours?\b/.test(n) || /\bhow long\b/.test(n) || /\bduration\b/.test(n))
        return A('Day stays are booked in 4, 6 or 8-hour blocks. Most hotels run them inside a 12 PM to 6 PM window, and the exact slots for a date are shown on the hotel page when you pick your date.',
          { intent: 'duration', source: 'Booking search', url: 'https://minibreaks.in/' });

      if (/\bslots?\b/.test(n) || /\btiming/.test(n) || /\btime window\b/.test(n))
        return A('Day-stay rooms come in 4, 6 and 8-hour blocks, and most hotels run them between 12 PM and 6 PM. The slot times offered for a specific date are on the hotel page once you pick the date.',
          { intent: 'slots', source: 'Booking search', url: 'https://minibreaks.in/' });

      if (/\bpay\b/.test(n))
        return A('You pay at the time of booking, through the CC Avenue gateway: credit or debit card, netbanking or wallets. Listed prices include taxes; a convenience fee may be added and is shown before you pay. Your voucher arrives by email or WhatsApp once payment succeeds.',
          { intent: 'pay', source: 'FAQ', url: 'https://minibreaks.in/our-page/faqs' });

      if (/\bcouples?\b/.test(n)) {
        var cf = collections.filter(function (c) { return /couple/i.test(c.name); });
        var key = city ? city.name.toLowerCase().split(' ').pop() : '';
        var cfHere = city ? cf.filter(function (c) { return c.name.toLowerCase().indexOf(key) !== -1; }) : cf;
        var cfTail = cfHere.length ? 'These collections list the properties that do accept couples: ' + cfHere.map(function (c) { return c.name; }).join(', ') + '.' :
          'There is no couple-friendly collection listed for ' + (city ? city.name : 'that city') + ', so check the hotel page before booking.';
        return A('Some hotels accept unmarried couples and some don\'t, and a hotel can decline local residents under its own policy. A refusal at check-in is not refundable. ' + cfTail,
          { intent: 'couple', source: cfHere.length ? cfHere[0].name : 'Hourly stays', url: cfHere.length ? cfHere[0].url : (city ? city.url : 'https://minibreaks.in/hourly-stays/'), chips: CHIPS });
      }

      if (/\b(how|process|steps)\b/.test(n) && /\bbook\b/.test(n) || /\bbook\b/.test(n) && /\bwork/.test(n))
        return A('Pick a city, a check-in date, a duration (4, 6 or 8 hours), a time slot and the number of guests, then search. Choose a hotel and package, add any spa or dining add-on, and pay. The voucher comes by email or WhatsApp.',
          { intent: 'howbook', source: 'How booking works', url: 'https://minibreaks.in/' });

      if (/\b(voucher|confirmation|ticket)\b/.test(n))
        return A('Your voucher is sent by email or WhatsApp once payment succeeds, usually instantly. If the hotel has to confirm first it can take a few hours. It is also under purchases in your account.',
          { intent: 'voucher', source: 'FAQ', url: 'https://minibreaks.in/our-page/faqs' });

      if (/\bgroup\b/.test(n) || /\bcorporate\b/.test(n) || /\bcompany\b/.test(n) && /\bbook/.test(n))
        return A('Group and corporate bookings are handled directly rather than through the online checkout. Call ' + PHONE + ' or use the contact form for a quote.',
          { intent: 'group', source: 'Contact', url: 'https://minibreaks.in/contact-us' });

      if (/\bcontact\b/.test(n) || /\bphone\b/.test(n) || /\bsupport\b/.test(n) || /\bhelpline\b/.test(n))
        return A('Support is on ' + PHONE + ', and there is a contact form at minibreaks.in/contact-us.',
          { intent: 'contact', source: 'Contact', url: 'https://minibreaks.in/contact-us' });

      if (/\b(which|what|list|how many)\b/.test(n) && /\bcit(y|ies)\b/.test(n) || /\bwhere\b.*\b(operate|live|available|have)\b/.test(n)) {
        return A('Day-stay hotels are listed in ' + cities.length + ' cities: ' + cities.map(function (c) { return c.name; }).join(', ') + '. Each city page lists its hotels with published rates.',
          { intent: 'cities', source: 'City pages', url: 'https://minibreaks.in/hourly-stays/' });
      }

      if (hotel && hotelNamed) {
        return A(hotelSummary(hotel) + ' Day-stay access: ' + (hotel.dayWindow || '4, 6 or 8-hour blocks') + '.',
          { intent: 'hotel', source: hotel.name, url: hotel.url });
      }

      if (/\bspa\b/.test(n) || /\bdining\b/.test(n) || /\bbar\b/.test(n) || /\bdayuse\b/.test(n) && /\b(deal|offer|package|experience)/.test(n)) {
        var kindWord = /\bspa\b/.test(n) ? 'Spa' : /\bbar\b/.test(n) ? 'Bar' : /\bdining\b/.test(n) ? 'Restaurant' : '';
        var citySlug = city ? city.slug : '';
        var am = amenities.filter(function (x) {
          if (kindWord && x.a.kind !== kindWord) return false;
          if (citySlug && (x.h.cities || []).indexOf(citySlug) === -1) return false;
          return true;
        }).slice(0, 3);
        if (am.length) {
          var lines = am.map(function (x) { return x.a.name + ' at ' + x.h.name + ', ' + money(x.a.price) + (x.a.when ? ' (' + x.a.when + ')' : ''); });
          return A((kindWord === 'Restaurant' ? 'Dining' : kindWord || 'Amenity') + ' experiences you can add' + (city ? ' in ' + city.name : '') + ': ' + lines.join('; ') + '. Add-ons are booked with the room or on their own page, and each has its own timings.',
            { intent: 'deals', source: am[0].h.name, url: am[0].h.url });
        }
        var pool = deals.filter(function (d) { return (!kindWord || d.kind.indexOf(kindWord === 'Restaurant' ? 'Dining' : kindWord) === 0) && (!city || d.city === city.name); });
        if (pool.length) {
          var ex = pool.slice(0, 3).map(function (d) { return d.name + (d.price ? ' (' + money(d.price) + ')' : ''); });
          return A((kindWord === 'Restaurant' ? 'Dining' : kindWord || 'Amenity') + ' experiences' + (city ? ' in ' + city.name : '') + ': ' + ex.join('; ') + '. Each has its own page with timings and inclusions.',
            { intent: 'deals', source: 'Deals', url: pool[0].url });
        }
        var hub = kindWord === 'Spa' ? 'https://minibreaks.in/spacation/' : kindWord === 'Bar' ? 'https://minibreaks.in/bar-o-deals/' : 'https://minibreaks.in/dine-in-deals';
        return A('Spa, dining, bar and day-pass experiences sit alongside the hotels, each with its own page for timings and inclusions. I don\'t hold a matching ' + (kindWord ? kindWord.toLowerCase() + ' ' : '') + 'experience for that city in the index, so the listing page is the place to look.',
          { intent: 'deals', source: 'Experiences', url: hub });
      }

      if (/\b(wifi|wi-fi|parking|pool|gym|breakfast|airport pickup|pet|smoking)\b/.test(n)) {
        return A('I don\'t hold amenity details for individual hotels, so I won\'t guess. Each hotel page lists what it includes and what can be added, and the city page lists the hotels that are bookable.',
          { intent: 'amenity', source: 'Hotel pages', url: city ? city.url : 'https://minibreaks.in/hourly-stays/' });
      }

      /* ---------- a named city is a hard filter ---------- */
      var LANDMARK = /\b(railway|station|airport|bus (stand|stop|terminal)|temple|mandir|gurudwara|church|mosque|metro|sector|market|mall|beach|fort|tech ?park|it ?park|cyber ?city|city cent(er|re)|hospital|university|college|stadium|highway|expressway|landmark)\b/;
      var landmark = LANDMARK.test(n);
      var byCity = {};
      cityList.forEach(function (c) {
        byCity[c.slug] = hotels.filter(function (h) { return (h.cities || []).indexOf(c.slug) !== -1; });
      });
      var stocked = cities.filter(function (c) {
        return hotels.some(function (h) { return (h.cities || []).indexOf(c.slug) !== -1; });
      });
      var stockedNames = stocked.map(function (c) { return c.name; });
      var landmarkNote = ' I can\'t filter by a landmark or area: the city page gives each hotel\'s address, so you can see which are closest.';

      if (cityList.length > 1) {
        var per = cityList.map(function (c) {
          var l = byCity[c.slug] || [];
          if (!l.length) return c.name + ': no day-stay hotels listed';
          return c.name + ': ' + l.length + ' hotel' + (l.length === 1 ? '' : 's') + ', including ' + l.slice(0, 3).map(function (h) { return h.name; }).join(', ');
        });
        return A('Those are different cities, so here is each one. ' + per.join('. ') + '. Each city page lists its hotels with published 4, 6 and 8-hour rates.',
          { intent: 'city', source: cityList[0].name + ' hotels', url: cityList[0].url });
      }

      if (city) {
        var inCity = byCity[city.slug] || [];
        if (!inCity.length) {
          return A('I don\'t have any day-stay hotels listed in ' + city.name + ' right now, so I can\'t offer one there. The cities that do have hotels are ' + stockedNames.join(', ') + '.',
            { intent: 'cityempty', source: city.name, url: city.url });
        }
        if (hotel) {
          return A(hotelSummary(hotel) + ' Day-stay access: ' + (hotel.dayWindow || '4, 6 or 8-hour blocks') + '.',
            { intent: 'hotel', source: hotel.name, url: hotel.url });
        }
        var hs = inCity;
        var sm = n.match(/\b([345])[\s-]?star\b/);
        if (sm) hs = hs.filter(function (h) { return h.stars === parseInt(sm[1], 10); });
        if (!hs.length) {
          return A('I don\'t have a ' + sm[1] + '-star hotel indexed in ' + city.name + '. The city page shows everything listed there today.',
            { intent: 'cityempty', source: city.name, url: city.url });
        }
        if (/\bprice\b/.test(n)) {
          var dur = /8\s*hour/.test(n) ? 'h8' : /6\s*hour/.test(n) ? 'h6' : 'h4';
          var pool2 = hs.filter(function (h) { return h.prices && h.prices[dur]; }).sort(function (a, b) { return a.prices[dur] - b.prices[dur]; });
          if (pool2.length) {
            var ch = pool2[0];
            return A('The lowest published ' + dur.replace('h', '') + '-hour rate in ' + city.name + ' is ' + money(ch.prices[dur]) + ' at ' + ch.name + ', checked ' + checked + '. That is a published rate, not a quote for a particular date; the live price is on the hotel page.',
              { intent: 'cityprice', source: ch.name, url: ch.url });
          }
        }
        var names = hs.slice(0, 5).map(function (h) { return h.name; });
        return A(city.name + ' has ' + hs.length + ' hotel' + (hs.length === 1 ? '' : 's') + ' listed for day stays, including ' + names.join(', ') + '. The city page lists all of them with published 4, 6 and 8-hour rates.' + (landmark ? landmarkNote : ''),
          { intent: 'city', source: city.name + ' hotels', url: city.url });
      }

      if (landmark && /\b(hotel|stay|room|property|propert|book)/.test(n)) {
        var before = n.split(LANDMARK)[0].replace(/[^a-z\s-]/g, ' ').replace(/\s+/g, ' ').trim();
        var words = before.split(' ').filter(function (w) { return w && STOP.indexOf(w) === -1 && ['in', 'at', 'near', 'around', 'close', 'to', 'have', 'do', 'you', 'any', 'hotel', 'hotels', 'stay', 'stays', 'room', 'rooms', 'property'].indexOf(w) === -1; });
        var guess = words.slice(-2).join(' ');
        if (guess && guess.length > 2) {
          return A('I don\'t have day-stay hotels indexed for ' + guess.replace(/\b\w/g, function (c) { return c.toUpperCase(); }) + '. The cities I hold listings for are ' + stockedNames.join(', ') + '.',
            { intent: 'noplace', source: 'Hourly stays', url: 'https://minibreaks.in/hourly-stays/' });
        }
        return A('Which city? I look hotels up by city, not by a landmark on its own. The cities with day-stay hotels are ' + stockedNames.join(', ') + '.',
          { intent: 'noplace', source: 'Hourly stays', url: 'https://minibreaks.in/hourly-stays/' });
      }

      if (hotel) {
        return A(hotelSummary(hotel) + ' Day-stay access: ' + (hotel.dayWindow || '4, 6 or 8-hour blocks') + '.',
          { intent: 'hotel', source: hotel.name, url: hotel.url });
      }

      var m2 = n.match(/\b(?:in|at|near)\s+([a-z][a-z\s-]{2,20})$/);
      if (m2 && /\b(hotel|stay|room|property|propert)/.test(n)) {
        var place = m2[1].trim().replace(/\s+/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
        return A('I don\'t have day-stay hotels indexed for ' + place + '. The cities I hold listings for are ' + stockedNames.join(', ') + ', and the search on the homepage covers the rest.',
          { intent: 'noplace', source: 'Hourly stays', url: 'https://minibreaks.in/hourly-stays/' });
      }

      var scored = qt.length >= 2 ? bm25(qt) : [];
      if (scored.length && scored[0].s >= 3.0) {
        var top = scored[0].d;
        if (top.type === 'chunk') {
          var c = top.ref;
          return A(c.text.length > 700 ? c.text.slice(0, 700).replace(/\s+\S*$/, '') + '\u2026' : c.text,
            { intent: 'retrieval', source: c.title, url: c.url, score: top.s });
        }
        if (top.type === 'hotel') return A(hotelSummary(top.ref), { intent: 'retrieval', source: top.ref.name, url: top.ref.url, score: top.s });
      }
      return refuse('offtopic', q);
    }

    return {
      answer: answer,
      meta: { checked: checked, hotels: hotels.length, cities: cities.length, deals: deals.length, chunks: chunks.length, phone: PHONE },
      chips: CHIPS
    };
  }

  return { create: create, norm: norm, tokens: tokens };
});
