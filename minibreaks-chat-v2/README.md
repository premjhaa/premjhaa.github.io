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
| `apps-script/Capture.gs` | The receiver for the refusal form: a Google Apps Script web app that emails the enquiry to operations2@ and can also append it to a sheet. One file, free, editable at script.google.com. |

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

### The two settings

Both sit at the top of `mkbot-widget.js`, marked `CONFIG`. They are the only place either value is written: no phone number appears in the HTML, the answer text or any message.

```js
var WHATSAPP_NUMBER  = '919560578967';  // digits only, country code first, no + or spaces
var CAPTURE_ENDPOINT = '';              // the form posts here; empty hides the form
```

- `WHATSAPP_NUMBER` is the MiniBreaks business line the guest's WhatsApp opens to. Empty means the WhatsApp button is not shown at all.
- `CAPTURE_ENDPOINT` is the URL the form posts to. Empty means the form is not shown, so a guest is never offered a form that cannot deliver. See `apps-script/Capture.gs` for the receiver, or use any endpoint that accepts the same request (below).

`data-preview="true"` on the script tag shows the form even with `CAPTURE_ENDPOINT` empty. It is for `demo.html` and `index.html` only: it never sends anything, and says "Preview only" when submitted. Do not put it on a page a guest can reach.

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

## When the bot refuses: the handoff

A refusal used to be a dead end. Now every refusal puts three things under the refusal line, inside the chat:

1. **WhatsApp.** One button, `wa.me/<WHATSAPP_NUMBER>?text=<the guest's question>`. The question is already written in the message, so the guest only presses send.
2. **A short form.** Name (optional), phone (required), and the question carried over from the chat and still editable. Submit posts it and the form is replaced by a confirmation.
3. **One line under the form:** "Your number is used only to reply about this enquiry." No pre-ticked box, no marketing opt-in, nothing else collected.

The refusal line itself is now one short sentence, and the citation link to the page it came from stays. The old text apologised twice and repeated the support number; that number now lives in the config, not in the message.

### What the form sends

```
POST <CAPTURE_ENDPOINT>
Content-Type: text/plain;charset=utf-8
{"name":"...","phone":"...","question":"..."}
```

`text/plain` keeps it a simple CORS request, so the browser sends no preflight. Any 2xx reply whose JSON has `"ok": true` counts as delivered; `"ok": false` or a network error shows "That did not go through", keeps the details in the form and points back at WhatsApp. The receiver should:

- validate the phone again (10 to 13 digits) — a browser check is not a guarantee;
- return `Access-Control-Allow-Origin` for the page's origin (Apps Script's `ContentService` does this already);
- do something durable with the row before it replies.

### Receiving it, three ways

| | What it needs | Cost | Where the data lives |
| --- | --- | --- | --- |
| **Email only** | An Apps Script web app in a Google account MiniBreaks controls, `SHEET_ID` left empty in `Capture.gs`. Mail goes out from that account, not from operations2@. | free | nowhere but the mailbox — if the mail is missed or filtered, the enquiry is gone |
| **Sheet plus email** | The same script with `SHEET_ID` set to a sheet in that account. Share the sheet with whoever needs to work the list. | free | that Google account |
| **PHP on minibreaks.in** | One file on their server (say `/chat/capture.php`) that reads the JSON body, writes it to their database or a log, and mails operations2@ with their existing mail setup. Plus `Access-Control-Allow-Origin` for the demo and live origins, and a honeypot or rate limit, since the URL is public. | free | their own server |

The widget does not care which one it is: it is one URL in `CAPTURE_ENDPOINT`.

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

Asking a question sends nothing anywhere: the only request the widget makes is for `index.json`, from the site's own server, and every answer is worked out in the browser.

The one exception is the refusal form, and only when the guest presses submit. It posts their name (if they gave one), their phone number and their question to `CAPTURE_ENDPOINT`, which is the MiniBreaks receiver. The line under the form says what the number is for: replying about that enquiry. Nothing else is collected, nothing is pre-ticked, and there are no cookies or analytics. The WhatsApp button is a plain link: nothing is sent until the guest presses send in WhatsApp.
