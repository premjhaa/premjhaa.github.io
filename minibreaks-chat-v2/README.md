# MiniBreaks chat assistant — handover

A chat widget that answers visitor questions from the public pages of minibreaks.in. No AI model, no API key, no third-party service, no monthly cost. It runs entirely in the browser from a JSON index built out of the site's own text.

Live demo:
- Widget on a mock homepage: `/demo.html`
- Standalone chat page: `/index.html`

## Files

| File | What it is |
| --- | --- |
| `mkbot.js` | The answer engine. Intent matching, synonym handling, BM25 retrieval over the index, confidence threshold, refusals. |
| `mkbot-widget.js` | The floating bubble and chat panel. Builds its own DOM, loads the index, renders answers and citations. |
| `mkbot.css` | Widget styles. Brand pink `#F5576C`, system font stack, no external fonts or images. |
| `index.json` | The index: 231 hotels, 20 cities, 18 deals, 21 amenity add-ons, 60 policy and FAQ passages. Built 24 Dec 2026. |
| `index.html` | Standalone chat page (panel rendered inline). |
| `demo.html` | Mock MiniBreaks homepage with the bubble, so the placement can be judged. |
| `build-index.py` | Rebuilds `index.json` from the live site. Run it when prices or hotels change. |

## Embedding it

Two lines before the closing `</body>` tag of the layout that every page uses. In this CodeIgniter app that is the main layout view; there is no admin screen that can insert it, and there is no Google Tag Manager container on the site, so it is either a file edit on the server or a custom-code/header-script field in whatever admin panel is available.

```html
<script src="/chat/mkbot.js"></script>
<script src="/chat/mkbot-widget.js" data-index="/chat/index.json"></script>
```

Options, all optional, as attributes on the second tag:

- `data-position="left"` — puts the bubble bottom-left. Use this if the Noupe bubble stays bottom-right; two bubbles stacked in the same corner look broken.
- `data-index="..."` — where `index.json` lives, if it is not next to `mkbot-widget.js`.
- `data-label="Ask us"` — the launcher text.
- `data-inline="true"` plus `data-mount="#some-div"` — renders the panel inside the page instead of as a floating bubble (this is how `index.html` does it).

Nothing else is needed. The widget makes exactly one network request: the index file.

## What it answers

From the site's own pages: which cities have day-stay hotels and how many, hotels in a city with their published 4/6/8-hour rates, a named hotel's address, star rating and day-stay window, how booking works, durations and the 12 PM to 6 PM day-stay window, check-in and check-out times, accepted ID proof, payment methods and fees, spa/dining/bar add-ons with prices, group and corporate bookings, the support number, and the site's FAQ and policy text.

Every answer carries a link to the page it came from.

**A city named in the question is a hard filter.** If the question says Chandigarh, only Chandigarh hotels can come back; a landmark or area word (railway station, airport, temple, sector, market) never pulls in a hotel from another city. When the city is named but has no hotels, the bot says so and lists the cities that do have them, instead of substituting a hotel from somewhere else. Naming two cities returns both. A landmark with no city gets a "which city?" reply.

Fixed 27 Dec 2026: the question "Do you have hotel near Chandigarh railway station" was answered with a New Delhi hotel because the hotel-name matcher ran before the city filter and "railway station" was enough to match "Bloomrooms @ New Delhi Railway Station". Hotel matching is now restricted to the named city. Two smaller fixes in the same pass: the bot's own "Do you take couples?" chip was refused as off-topic (the rule only matched the singular), and "cancellation" was answered with a raw dump of the Terms page instead of the cancellation refusal.

## What it refuses, by design

- **A price for a specific date.** It holds published rates, not live ones. It quotes a rate only with the date it was checked and a link to the hotel page.
- **Availability, a slot, or a hold.** Never confirmed.
- **Cancellation and refund terms.** The site's own pages contradict each other: the Terms say bookings are non-refundable unless stated otherwise in writing, a hotel page says a refund applies if cancelled 24 hours before check-in, and the About page mentions "cancel-anytime". Until someone settles that, the bot says so and hands off to the phone number rather than picking one.
- **Commission and partner terms.** Not published anywhere on the site, so it will not guess a figure.
- **Anything off-topic.** It says what it can help with and gives the support number.

## Rebuilding the index

```bash
python3 build-index.py --out index.json
```

It reads `https://minibreaks.in/sitemap.xml`, plus the city pages that are missing from the sitemap (gurgaon, new-delhi, manesar, indore), and re-extracts hotels, prices, deals and policy text. Run it weekly, or whenever prices change. The build is polite: about 500 pages, sequential, 0.3 s apart.

Two things to keep current by hand after a rebuild:
- `meta.priceChecked` in the JSON (the date shown next to every price).
- The phone number in `mkbot.js` if it ever changes.

## Limits worth knowing

- The site claims "100+ cities" and "500+ hotels"; the sitemap and city pages carry 20 cities and 231 hotels. The bot answers from the index, so it will say 20 cities. Fix the site copy or the index, not the bot.
- Three FAQ answers on the site are copy-paste errors (the "Is it safe to book" and "Can I book amenities" answers both return the taxes-and-meals text). The index contains them as published, so the bot can repeat them if asked directly. Correcting the FAQ page fixes the bot on the next rebuild.
- Prices are read from the city listing pages. A hotel that is not on any city page has no price in the index and the bot says so.
- Eight hotels in the index had an empty name and city because their pages on minibreaks.in render no hotel name, no address and no title ("Overview — " with nothing after it). They were filled on 27 Dec 2026 from the site's own pages: the live page where it has data, otherwise an archived copy of the same page (title, overview text, address), otherwise the page's own URL slug. The site should fill those eight records in its CMS; until it does, the pages themselves are broken.
- Seven more hotels had a name but no city and were filled the same way on 27 Dec 2026 from the live city pages and the live hotel pages: Bloomrooms @ Link Road, Zone Connect Saket, Pride Plaza Hotel Aerocity and Radisson Blue Plaza Delhi Airport (New Delhi), Hotel Dharohar and Hotel Janki International (Varanasi), Treehouse Hotel Club & SPA Bhiwadi (Bhiwadi). Three are deliberately left without a city: Corbett Panorama Resort and Himalayas Stamps by Eight Continents, which are outside the 20 cities the site lists hotels for, and "Testing Hotel", which is a test record someone left in the site's CMS.
- The site lists five hotels under two different URLs each (Bloomrooms @ Link Road, Hotel Dharohar, Hotel Janki International, Treehouse Hotel Club & SPA Bhiwadi, Zone Connect Saket). The engine merges each pair at load and keeps the richer record, so 239 index records show as 234 hotels and no city list repeats a name.
- No conversation logging, no cookies, no analytics, nothing stored. If the team wants transcripts, that is a separate decision.

## Privacy

The widget sends nothing anywhere. The only request it makes is for `index.json`, from the site's own server. Visitor questions never leave the browser.
