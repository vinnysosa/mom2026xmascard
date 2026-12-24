# Gift reveal (Google Apps Script)

Hosts the Play gift **code** in a private Google Sheet. The holiday card fetches it over HTTPS with a shared secret and/or passcode — nothing sensitive lives in the GitHub repo.

## 1. Create the sheet

1. Create a Google Sheet (e.g. **Mom 2026 Gift**).
2. Add a tab named **Gift** (or pick another name and set `SHEET_NAME` below).
3. Row 1 (optional metadata; defaults match `config.js` if cells are empty):

   | A1 (code) | B1 (title) | C1 (redeem URL) | D1 (helper note) |
   |-----------|------------|-----------------|------------------|
   | `XXXX-XXXX-XXXX-XXXX` | 3 Months of Gemini Pro | `https://play.google.com/redeem` | Redeem to your Google Play balance… |

4. Copy the spreadsheet ID from the URL:  
   `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`

## 2. Create the script project

1. Go to [script.google.com](https://script.google.com) → **New project**.
2. Paste the contents of `gift-reveal.gs` into `Code.gs`.
3. **Project Settings** (gear) → note the script is bound or standalone; either works.

## 3. Script properties

**Project Settings → Script properties** (or **File → Project properties → Script properties**):

| Property | Required | Example / notes |
|----------|----------|------------------|
| `SPREADSHEET_ID` | Yes | ID from the sheet URL |
| `PASSCODE` | Yes (recommended) | e.g. `1053` — same value users enter at the card gate; **remove `passcode` from committed `config.js`** and rely on server validation |
| `SHARED_SECRET` | No | Long random string; if set, requests must include `?secret=…` (do **not** commit this to git) |
| `SHEET_NAME` | No | Default `Gift` |
| `CELL` | No | Default `A1` (code cell) |

**Passcode-only mode (recommended for the static card):** set `PASSCODE` only; leave `SHARED_SECRET` unset. The card sends `?passcode=…` from `sessionStorage` after the gate.

**Secret + optional passcode:** set both; client would need the secret in config (avoid for public repos).

## 4. Deploy as web app

1. **Deploy → New deployment → Web app**
2. **Execute as:** Me  
3. **Who has access:** Anyone with the link *(or “Anyone” per your Workspace policy)*  
4. Authorize when prompted (reads the spreadsheet).
5. Copy the **Web app URL** ending in `/exec`.

Paste that URL into `config.js`:

```js
giftReveal: {
  url: "https://script.google.com/macros/s/…/exec",
  usePasscode: true,
},
```

## 5. API behavior

**GET** query parameters:

| Param | Purpose |
|-------|---------|
| `passcode` | Required in passcode-only mode; must match `PASSCODE` property |
| `secret` | Required when `SHARED_SECRET` is set |
| `validate=1` | Returns `{ "ok": true }` after auth — used by the card passcode gate without exposing the code |
| `callback` | JSONP: wraps JSON as `callbackName({...})` if browser `fetch` hits CORS limits |

Success body:

```json
{
  "code": "…",
  "title": "…",
  "redeemUrl": "…",
  "helperNote": "…"
}
```

Errors: `{ "error": "unauthorized" }` or `{ "error": "empty" }`, etc.

## 6. CORS and the card

Google Apps Script web apps do not always expose headers that allow `fetch` from `https://vinnysosa.github.io`. The card tries `fetch` first, then falls back to JSONP when `giftReveal.url` is set.

After deploy, open the gift slide on the live card once; if the code loads, you are done. If not, confirm the deployment URL and script properties.

## 7. Security notes

- Treat the passcode as a light lock (it is sent in the query string). It stops casual browsing; motivated users could still intercept it. For a family card this is usually enough.
- Never commit real gift codes, `PASSCODE`, or `SHARED_SECRET` to git.
- Rotate the code in the sheet if it leaks; redeploy is not required for sheet-only changes.