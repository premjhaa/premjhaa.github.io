#!/usr/bin/env python3
"""Build index.json for the MiniBreaks chat widget from the public site.

    python3 build-index.py --out index.json

Reads https://minibreaks.in/sitemap.xml (plus city pages missing from it),
extracts hotels, published 4/6/8-hour rates, deals, amenity add-ons and policy
text, and writes one JSON file. Standard library only. Polite by default:
sequential, 0.3 s between requests, pages cached in ./.mbcache.
"""
import argparse, html, json, os, re, sys, time, urllib.request

UA = 'Mozilla/5.0 (compatible; MiniBreaksBotIndex/1.0)'
BASE = 'https://minibreaks.in'
EXTRA_CITIES = ['gurgaon', 'new-delhi', 'manesar', 'indore']


def get(url, cache, delay=0.3):
    fn = os.path.join(cache, re.sub(r'[^A-Za-z0-9._-]+', '_', url.split('minibreaks.in', 1)[-1].strip('/') or 'home')[:120] + '.html')
    if os.path.exists(fn) and os.path.getsize(fn) > 2000:
        return open(fn, encoding='utf-8', errors='replace').read()
    try:
        req = urllib.request.Request(url, headers={'User-Agent': UA})
        body = urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'replace')
        open(fn, 'w').write(body)
        time.sleep(delay)
        return body
    except Exception as exc:
        print('  skip', url, exc, file=sys.stderr)
        return None


def txt(s):
    s = re.sub(r'(?is)<(script|style|noscript)[^>]*>.*?</\1>', ' ', s)
    s = re.sub(r'(?s)<!--.*?-->', ' ', s)
    s = re.sub(r'(?s)<[^>]+>', ' ', s)
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()


def money(s):
    m = re.search(r'[\d,]+', s.replace('\u20b9', ''))
    try:
        return int(m.group(0).replace(',', '')) if m else None
    except ValueError:
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='index.json')
    ap.add_argument('--cache', default='./.mbcache')
    ap.add_argument('--checked', default=time.strftime('%Y-%m-%d'))
    args = ap.parse_args()
    os.makedirs(args.cache, exist_ok=True)

    sitemap = get(BASE + '/sitemap.xml', args.cache)
    urls = [u for u in re.findall(r'<loc>([^<]+)</loc>', sitemap or '') if 'minibreaks.in' in u and '/users/' not in u]
    for slug in EXTRA_CITIES:
        u = BASE + '/hourly-stays/' + slug
        if u not in urls:
            urls.append(u)
    print('pages:', len(urls))

    hotels, cities, collections, deals, chunks = {}, [], [], [], []

    # city listing pages carry the published 4/6/8-hour rates
    for u in urls:
        m = re.match(r'https://minibreaks\.in/hourly-stays/([a-z\-]+)$', u)
        if not m:
            continue
        page = get(u, args.cache)
        if not page:
            continue
        slug = m.group(1)
        cards = re.findall(r'<a href="(//minibreaks\.in/hourly-stays/[^"]+/\d+)"\s*>\s*<div class="boxc card2 cardsort[^"]*"([^>]*)>(.*?)</a>', page, re.S)
        for href, attrs, body in cards:
            a = dict(re.findall(r'data-([a-z0-9]+)="([^"]*)"', attrs))
            h3 = re.search(r'<h3>(.*?)</h3>', body, re.S)
            name = txt(h3.group(1)) if h3 else ''
            if not name:
                continue
            name = re.sub(r'^Day Stay Room Only at\s+', '', name)
            url = 'https:' + href
            rec = hotels.setdefault(url, {'url': url, 'name': name, 'cities': [], 'prices': {}, 'soldout': []})
            rec['name'] = name
            if slug not in rec['cities']:
                rec['cities'].append(slug)
            for key, label in (('4', 'h4'), ('6', 'h6'), ('8', 'h8')):
                v = a.get(key, '')
                if v and 'old' in v.lower():
                    if label not in rec['soldout']:
                        rec['soldout'].append(label)
                elif v and money(v):
                    rec['prices'][label] = money(v)
            if a.get('star', '').isdigit():
                rec['stars'] = int(a['star'])
        cities.append({'name': slug.replace('-', ' ').title(), 'slug': slug, 'url': u})

    # hotel detail pages carry address, star rating, description and add-ons
    for u in urls:
        if not re.match(r'https://minibreaks\.in/hourly-stays/[^/]+/\d+$', u):
            continue
        page = get(u, args.cache)
        if not page:
            continue
        rec = hotels.setdefault(u, {'url': u, 'name': '', 'cities': [], 'prices': {}, 'soldout': []})
        if not rec.get('name'):
            m = re.search(r'Overview\s*[\u2014-]\s*(.*?)</h3>', page, re.S)
            rec['name'] = txt(m.group(1)) if m else txt((re.search(r'<title>(.*?)</title>', page, re.S) or [None, ''])[1])
        m = re.search(r'background-color:#000;">\s*<small class="text-white">(\d)</small>', page)
        if m and not rec.get('stars'):
            rec['stars'] = int(m.group(1))
        m = re.search(r'<p class="text-muted mb-0">(.*?)</p>', page, re.S)
        if m:
            rec['address'] = txt(m.group(1))[:110]
        m = re.search(r'id="contentBox">(.*?)</div>\s*<button', page, re.S)
        if m:
            rec['about'] = txt(m.group(1))[:180]
        win = re.search(r'(\d)\s*hours?\s*between\s*([\d:]+\s*[AP]M)\s*-\s*([\d:]+\s*[AP]M)', page, re.I)
        if win:
            rec['dayWindow'] = win.group(1) + ' hours between ' + win.group(2) + ' and ' + win.group(3)
        addons = []
        for blk in page.split('class="amb-addon-card"')[1:]:
            blk = blk[:6000]
            tn = re.search(r'class="amb-card-title">(.*?)</div>', blk, re.S)
            pr = re.search(r'class="amb-data-price">[^0-9]*(\d[\d,]*)', blk)
            va = re.search(r'class="amb-data-validity">(.*?)</div>', blk, re.S)
            tg = re.search(r'class="amb-card-tag">(.*?)</span>', blk, re.S)
            if tn and pr:
                addons.append({'name': txt(tn.group(1))[:110], 'price': int(pr.group(1).replace(',', '')),
                               'when': txt(va.group(1))[:40] if va else '', 'kind': txt(tg.group(1))[:20] if tg else ''})
        if addons:
            rec['addons'] = addons[:8]

    # deals and collections
    for u in urls:
        if re.match(r'https://minibreaks\.in/Hourly-Hotels/([A-Za-z\-]+)$', u):
            collections.append({'name': u.rsplit('/', 1)[1].replace('-', ' '), 'url': u})
        if ('/dine-in-deals/' in u or '/bar-o-deals/' in u or '/spacation/' in u) and re.search(r'/\d+$', u):
            page = get(u, args.cache)
            if not page:
                continue
            body = txt(page)
            name = txt((re.search(r'<title>(.*?)</title>', page, re.S) or [None, ''])[1])
            prices = [p for p in (money(x) for x in re.findall(r'\u20b9\s?[\d,]{3,}', body)[:4]) if p]
            city = ''
            head = name + ' ' + body[:300]
            for c in ['Delhi', 'Gurgaon', 'Gurugram', 'Noida', 'Mumbai', 'Pune', 'Bangalore', 'Kolkata', 'Hyderabad',
                      'Chandigarh', 'Jaipur', 'Chennai', 'Faridabad', 'Ghaziabad', 'Agra', 'Varanasi', 'Amritsar',
                      'Lucknow', 'Haridwar', 'Goa', 'Ahmedabad', 'Bhiwadi', 'Neemrana', 'Manesar', 'Indore']:
                if re.search(r'\b' + c + r'\b', head):
                    city = c
                    break
            kind = 'Dining deal' if '/dine-in-deals/' in u else ('Bar deal' if '/bar-o-deals/' in u else 'Spa deal')
            deals.append({'name': name, 'url': u, 'kind': kind, 'city': city, 'price': min(prices) if prices else None})

    # policy and FAQ prose
    def add_chunk(title, url, text):
        text = re.sub(r'\s+', ' ', text).strip()
        if len(text) < 40:
            return
        buf = ''
        for s in re.split(r'(?<=[.!?])\s+', text):
            if len(buf) + len(s) > 700 and buf:
                chunks.append({'title': title, 'url': url, 'text': buf.strip()})
                buf = s
            else:
                buf += ' ' + s
        if buf.strip():
            chunks.append({'title': title, 'url': url, 'text': buf.strip()})

    faq_url = BASE + '/our-page/faqs'
    page = get(faq_url, args.cache)
    if page:
        seen_answers = {}
        for q, a in re.findall(r'accordion-button[^>]*>(.*?)</button>.*?accordion-body[^>]*>(.*?)</div>', page, re.S):
            q, a = re.sub(r'^FAQs\s+', '', txt(q)), txt(a)
            if not q or not a or len(q) < 9:
                continue
            # copy-paste check: an answer reused under a different question is a defect, not content
            key = a[:120].lower()
            if key in seen_answers:
                print('  drop duplicate FAQ answer:', q[:60], file=sys.stderr)
                continue
            seen_answers[key] = q
            chunks.append({'title': 'FAQ: ' + q[:90], 'url': faq_url, 'text': 'Question: ' + q + ' Answer: ' + a})

    for path, label in [('/terms-condition', 'Terms and Conditions'), ('/our-policy', 'Policies'),
                        ('/privacy-policy', 'Privacy Policy'), ('/About-Us', 'About MiniBreaks'), ('/contact-us', 'Contact')]:
        page = get(BASE + path, args.cache)
        if not page:
            continue
        t = txt(page)
        for junk in ['Popular Links', 'Hourly Hotels in', 'About Minibreak', 'Login and Sign Up', 'We accept',
                     'Payment Security', '\u00a9 2026']:
            i = t.find(junk)
            if i > 500:
                t = t[:i]
        add_chunk(label, BASE + path, t)

    chunks.append({'title': 'How booking works', 'url': BASE + '/', 'text':
                   'To book on MiniBreaks: choose a city, a check-in date, a stay duration (4, 6 or 8 hours), a '
                   'check-in time slot and the number of guests, then search. Pick a hotel, choose the room package '
                   'and any add-on amenity, and pay. Payment is taken at the time of booking and a voucher is sent by '
                   'email or WhatsApp. Day-stay rooms are booked for a set number of hours rather than overnight.'})

    seen = {}
    for c in cities:
        k = c['slug'].lower()
        if k not in seen:
            seen[k] = c
    for c in seen.values():
        c['hotelCount'] = len([h for h in hotels.values() if c['slug'] in (h.get('cities') or [])])
    live = [c for c in seen.values() if c['hotelCount'] > 0]

    index = {
        'meta': {'site': 'MiniBreaks', 'siteUrl': BASE + '/', 'builtAt': args.checked, 'priceChecked': args.checked,
                 'hotelCount': len(hotels), 'cityCount': len(live), 'dealCount': len(deals), 'chunkCount': len(chunks),
                 'note': 'Prices are the published 4/6/8-hour day-stay rates read from the city listing pages on '
                         + args.checked + '. They are indicative: the live price for a date and slot is set on the '
                         'hotel page at checkout.'},
        'cities': sorted(live, key=lambda c: -c['hotelCount']),
        'hotels': sorted(hotels.values(), key=lambda h: h['name']),
        'deals': deals,
        'collections': collections,
        'chunks': chunks,
    }
    json.dump(index, open(args.out, 'w'), ensure_ascii=False, separators=(',', ':'))
    print('wrote %s: %d hotels, %d cities, %d deals, %d chunks, %d KB' % (
        args.out, len(hotels), len(live), len(deals), len(chunks), os.path.getsize(args.out) // 1024))


if __name__ == '__main__':
    main()
