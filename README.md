# Lyme Plumbing & Heating

Static site for Callum Broadfoot, sole trader, based in High Lane (SK6). Phone 07846 729203. WhatsApp is a separate chat: https://wa.me/447359838866.

The public site is [https://lymeplumbing.co.uk](https://lymeplumbing.co.uk). Page addresses have no `.html`. Canonical links, Open Graph URLs, the sitemap and the business schema all use that domain.

## Cloudflare Workers

Host this as a Worker with static assets, using Workers Builds (Git-connected). A Pages project cannot use the `send_email` binding.

In the Cloudflare dashboard: **Workers & Pages** > **Create** > **Worker** > **Import a repository**.

| Setting | Value |
| --- | --- |
| Repository | this repository |
| Production branch | `main` |
| Build command | None |
| Deploy command | `npx wrangler deploy` |
| Root directory | `/` |

Do not set a Pages build output directory. `wrangler.toml` serves `public/` as static assets. `README.md`, `wrangler.toml`, `src/` and `functions/` stay outside that folder, so they are not published.

Add the custom domains on the Worker: `lymeplumbing.co.uk` and `www.lymeplumbing.co.uk`. Add `lymeplumbing.uk` and `www.lymeplumbing.uk` the same way if those hostnames should open the site. This repository does not change DNS, MX or Email Routing records.

`www.lymeplumbing.co.uk` stays attached to the Worker. The Worker answers it with one 301 to the same path on `https://lymeplumbing.co.uk`, and the query string is kept. A path without a trailing slash, such as `/services`, is a 301 to the slashed path. When both apply, that is one hop to the slashed apex address. `lymeplumbing.uk` is unchanged.

`public/_redirects` is the Workers static-asset redirect file (same line format as Pages). `public/_headers` sets browser caching for fonts (a year) and images (a week); give a replaced image a new file name.

### Email binding

The quote form sends mail with Cloudflare Email Sending (`send_email`). The destination is already a verified Email Routing destination on `lymeplumbing.co.uk`.

`wrangler.toml` sets the binding. Workers Builds applies it when the deploy command runs. Pull request builds use `npx wrangler preview`, which needs the `previews` block in that file. The email binding stays on production. Preview hostnames are refused by the quote form, so the binding is not copied into `previews`.

| Type | Variable name | Destination |
| --- | --- | --- |
| Send Email (`send_email`) | `EMAIL` | `lymeplumbingandheating@gmail.com` |

`src/worker.js` runs for every request. It handles `POST /api/quote` and `POST /api/guide-signup`, and reads `env.EMAIL` for both. `GET` and `POST /api/chat` are handled there too. `/api/*` is not redirected, so the quote form POST still posts. Any other request is fetched from the assets binding, then a `www.lymeplumbing.co.uk` host or a temporary trailing-slash redirect is answered with one 301. `public/_redirects` and the 404 page still come from that asset response. The From address is `quotes@lymeplumbing.co.uk`. That sender has to be allowed on the zone that already has Email Routing. Adding the binding is a Worker setting, not a DNS change.

### Quote form

`public/contact/index.html` posts to `/api/quote` as `multipart/form-data`.

Fields: name, phone, email (optional), postcode, job, heat pump make and model (optional), message, best time to call, consent tick box, photos (optional), and a honeypot named `hp` that people should leave blank. The field is off screen so a person does not fill it. If it has a value, the handler pretends the form succeeded and does not send an email.

Limits: up to 4 photos, 3MB each, 8MB together. JPG, PNG, WEBP, GIF or HEIC.

- Success: `303` redirect to `/thanks/`
- Something wrong with the form: an HTML page that says what to fix, with the phone number
- Honeypot filled: redirect to `/thanks/` and no email is sent
- The email binding missing, or the send failing: an HTML page asking the customer to call or text

The posted Origin must be `https://lymeplumbing.co.uk`, `https://www.lymeplumbing.co.uk`, `https://lymeplumbing.uk` or `https://www.lymeplumbing.uk` (or localhost on port 8787 or 8788 while trying the Worker). Other hostnames, including a `*.workers.dev` preview, are refused until that hostname is added in `functions/_lib/quote-mail.js`.

### Monthly guide signup

`public/guides/index.html` and each guide page post to `/api/guide-signup` as form data. The fields are email (required), first name (optional), a honeypot named `hp`, and the page path. The consent line sits above the button and links to `/privacy/`.

Nobody on the list is emailed. There is no KV, D1 or other store on this Worker, so each signup is an email to the same inbox as the quote form: `lymeplumbingandheating@gmail.com`, from `quotes@lymeplumbing.co.uk`. The subject is `New guide signup`. Callum checks that inbox and searches for that subject. No new binding, secret or env var is required. The existing `EMAIL` binding in `wrangler.toml` is the whole setup.

- Success in the browser: the form is replaced by "You're on the list. I'll send one short guide a month, and nothing else."
- Success without JavaScript: the same sentence on an HTML page
- A bad email, or a missing one: the form stays up and says what to fix
- Honeypot filled: the thank-you is shown and no email is sent
- The email binding missing, or the send failing: the form says it did not send
- A preview hostname is refused, same as the quote form, so a pull request preview does not deliver signups

## Ask Lyme

A floating chat button on every page. The script and stylesheet load after the page is idle. The assistant answers from what is published on this site. The system prompt stays on the server, in `lib/business.ts`.

It can repeat the call-out rates published on the site, and it will not invent a price for a job. Callum quotes a larger job after he has seen it. Booked weekday and Saturday morning visits: Payment on completion. Card payments accepted. For emergency and same-day call-outs, the first hour is paid before he sets off, and the rest when the job's done. Card payments accepted. On a quoted job, a deposit equal to the materials is taken to book, and the balance is due on completion. Small same-day jobs have no materials deposit. The chat can say that. It does not say every job is paid only on completion. It does not give the deposit as a pound amount. It does not name a card machine, and it does not add cash or a bank transfer. It will not do boiler, gas or refrigerant work. If water is leaking, it tells the visitor to turn the water off at the stop tap, keep it away from electrics, and ring 07846 729203. The heat pump servicing page says the work on a heat pump service or repair has a 12 month workmanship guarantee. The site does not describe a handover pack, so the chat will not invent one.

The home page trust strip and the heat pump page wording live in `lib/qualifications.ts` (`homeTrustStrip` and `heatPumpLine`). The home strip is "City & Guilds qualified plumber · BPEC Level 3 heat pump qualified · Local to High Lane". The heat pump page says he installs air source heat pumps, and services, repairs and maintains them, whoever fitted them, on the plumbing side, and that he is BPEC Level 3 heat pump qualified. The About page lists "City & Guilds qualified plumber" and "BPEC Level 3 heat pump qualified", and nothing else. The chat names those and no others. It does not say accredited, certified, approved installer, MCS, grant or BUS, and it does not claim F-gas, Gas Safe, G3, Benchmark, NICEIC or insurance. It does not name a qualification for unvented cylinders.

Reviews are on. `SHOW_REVIEWS` at the top of `public/assets/site.js` is true, so the nav, menu and footer link to `/reviews/`, and the home page has a Reviews section. The published reviews are Louise K., Richard N., Katherine C. and D M. on Google, word for word. Set the flag to false, and take the reviews address out of `public/sitemap.xml`, to hide it again.

The widget shows three suggestion chips, and only before the first message. On a phone, the panel follows the visible viewport, so the close button and the input stay on screen when the keyboard is open. Replies do not contain a web address. Buttons under a reply are Get a quote, Call and, when the reply mentions it, WhatsApp. The chat panel also has a WhatsApp button. That opens https://wa.me/447359838866. It is not the call or text number. The call and text number stays 07846 729203.

### How a reply is written

The chat route is `GET` and `POST /api/chat`, handled by `src/worker.js`. `GET` returns the button wording. `POST` answers.

Cloudflare Workers AI does the open questions. `wrangler.toml` sets the binding `AI`. There is no model API key and no secret to add for the chat. The model id lives in `lib/business.ts` (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`). Set the var `AI_MODEL` only if you want a different Workers AI model. `remote = false` on the binding applies to local `wrangler dev` only.

If the `AI` binding is missing, `GET /api/chat` returns `{ "enabled": false }` and the button is not added to the page. A fixed safety reply (a leak, a boiler, a price, a quote) does not need the model. Anything else, when the model cannot answer, tells the visitor to ring or use Get a quote.

A server-side check removes prices, em dashes, en dashes, and raw addresses before the visitor sees them.

### Where chat leads go

The form inside the chat posts to `POST /api/quote` as `multipart/form-data`, the same route as the contact page. It asks for the same fields, including the consent tick. The quote handler still checks the Origin. A preview hostname is still refused, so a chat lead from a `*.workers.dev` URL does not email anyone. On the real site, the email goes to `lymeplumbingandheating@gmail.com`, from `quotes@lymeplumbing.co.uk`, the same as the contact form. The message starts with "From the site chat." so you can tell them apart.

The email binding stays on production only. It is not copied into `[previews]`. The Workers AI binding is copied there, so a pull request preview can still answer. It does not send mail.

## Measurement

Plausible is cookieless, so the site still sets no cookies and shows no consent banner. The site-specific script address is set once in `public/assets/measure.js`. It has no `data-domain`; the script file is issued for `lymeplumbing.co.uk`. Search Console's HTML verification token is `GSC_VERIFICATION` in that same file. Leave it as an empty string until Google gives you one. An empty value does not write a meta tag. Paste only the token, then run `npm run measure`. That rewrites the measure block on every page. Do not invent a token, and do not change DNS for this.

Page views load from that script in the `<head>`. Custom events use `window.plausible('Event Name')`:

| Event | When it is sent | Props |
| --- | --- | --- |
| Phone Call | A `tel:` link is clicked | `page`, `location` (header, menu, call bar, banner, and so on), `button` |
| Email Click | A `mailto:` link is clicked | same |
| Text Click | An `sms:` link is clicked | same |
| WhatsApp Click | A `wa.me` link is clicked | same |
| Quote Request | The contact form is accepted and the thanks page opens, or the chat quote form gets a thanks response | `page`, `location` (`quote form` or `chat`) |

A click on Call, Email or Text does not wait for Plausible. A quote is counted only after a real success, not when the button is pressed and not when the form is rejected. The script may also record outbound links and file downloads on its own.

## Preview

Paths to CSS, scripts and other pages are relative. Serve the `public/` folder for a root-domain preview of the pages. The quote form itself only works through `npx wrangler dev` or the deployed Worker, because `POST /api/quote` is handled by `src/worker.js`.

## Photo frame

`/photo-frame/` is a private page for stamping job photos on Callum's phone before a Facebook or Instagram post. It is not in the menu, not in the sitemap, and disallowed in `robots.txt`. The page is `noindex`. Photos are framed in the browser. Nothing is uploaded, and the framed copy does not keep the camera location. Share and Save stay off until he ticks that the photos show no house numbers, car number plates or faces. The town line is optional and is town only.

## Fonts

Archivo and Geist are in `public/assets/fonts/`. The site does not call Google Fonts.
