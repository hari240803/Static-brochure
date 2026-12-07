# Brightpath Studio -- APP-01 static brochure

A static brochure site for a **fictional** design studio, built only to test software
(test app APP-01). Plain HTML and CSS, about 60 lines of JavaScript, no framework,
no build step. The contact form posts to a small Cloudflare Worker that logs each submission,
so tests can check on the server side whether a form was really sent.

## Layout

```
docs/                 the website (GitHub Pages publishes this folder)
  index, services, pricing, about, contact, thanks, 404 .html
  css/site.css  js/config.js  js/site.js  img/map.svg  .nojekyll
worker/               contact endpoint (Cloudflare Worker + KV)
  src/index.js  wrangler.toml
e2e/                  Playwright tests (real Google Chrome)
playwright.config.ts
```

## Run the tests locally

```
npm install
npx playwright install ffmpeg      # once, for failure videos
npm test                           # starts the site on :8080 and the Worker on :8787, runs Chrome
npm run report                     # open the HTML report
```

No Cloudflare login is needed locally: `wrangler dev` simulates the Worker and its KV store.

## Deploy

1. **Cloudflare login (once, interactive):** `npx wrangler login` -- approve in the browser.
2. **Create the KV store:** `npx wrangler kv namespace create SUBMISSIONS` and put the returned
   id into `worker/wrangler.toml`.
3. **Set the log key:** `npx wrangler secret put LOG_KEY --config worker/wrangler.toml`
   (any long random string; keep it out of the repo).
4. **Deploy the Worker:** `npm run worker:deploy`. Note the URL it prints
   (`https://brightpath-contact.<subdomain>.workers.dev`) and put it in `docs/js/config.js`.
5. **Push** to `main`, then on GitHub: Settings > Pages > Build and deployment > Deploy from a
   branch > `main` / `/docs`. The site appears at `https://hari240803.github.io/Static-brochure/`.
6. **Run the tests against the live site:**

   ```
   $env:BASE_URL="https://hari240803.github.io/Static-brochure/"
   $env:WORKER_URL="https://brightpath-contact.<subdomain>.workers.dev"
   $env:LOG_KEY="<the key from step 3>"
   npm run test:live
   ```

## Endpoints (Worker)

| Method | Path | What it does |
|---|---|---|
| POST | `/contact` | Validates and stores a form post; 303 to `thanks.html`. Invalid: 400. Not a form: 415 |
| GET | `/log?key=LOG_KEY` | JSON list of stored submissions, newest first |
| GET | `/health` | `ok` |
