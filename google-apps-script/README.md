# Gift email (Google Apps Script)

Emails the gift **link** to the recipient via Gmail when Mom taps **Open my gift** on the card. The link never appears in the browser or in API JSON — only in the email.

Do **not** commit the real gift URL, Mom’s email, or Script property values to git. Store the URL only in Apps Script **GIFT_URL** (or `GIFT_CODE` holding the same URL).

## Deploy with clasp (recommended)

This folder is wired to Vinny’s existing Apps Script project via `.clasp.json`. From the repo root:

```bash
npm install
npm run clasp:status   # must show logged in; if not, run `npm run clasp:login` once locally
npm run clasp:push
npm run clasp:deploy
```

Copy the **Web app** `/exec` URL from the deploy output (or **Deploy → Manage deployments** in the script editor) into root `config.js` → `giftReveal.url`.

**One-time Script properties** (editor: **Project settings → Script properties**). Do **not** commit Mom’s real email or the gift URL to git — use the placeholders below in docs only; paste the real values in the Apps Script UI:

| Property | Value |
|----------|--------|
| `SPREADSHEET_ID` | `1csr7ijCP4oBC-I8oo5D-YzP1JprBWISlqls91xj1zSA` |
| `SHEET_NAME` | `Gift` |
| `PASSCODE` | `1053` |
| `RECIPIENT_EMAIL` | `mom@example.com` → replace in the UI with Mom’s inbox |
| `GIFT_URL` | the gift link (preferred). Leave empty only if the URL is in `GIFT_CODE` or sheet **Gift!A1** |
| `GIFT_CODE` | optional fallback: same gift URL if `GIFT_URL` is unset |

Sheet **Gift!A1** may hold the gift URL when both `GIFT_URL` and `GIFT_CODE` are empty. Re-authorize Gmail send on first run after push.

If `clasp push` fails with “You must run `clasp login`”, authenticate on your machine once (`clasp login`), then push again. Cloud agents cannot complete OAuth for your Google account.

## 1. Gift URL storage (pick one)

**Option A — Script property (simplest)**

Set `GIFT_URL` in Script properties to the gift link. `GIFT_CODE` also works if it holds that URL.

**Option B — Google Sheet**

1. Create a Google Sheet (e.g. **Mom 2026 Gift**).
2. Add a tab named **Gift** (or set `SHEET_NAME`).
3. Put the gift URL in **A1**.
4. Optional **test inbox** in **B1** when `RECIPIENT_EMAIL` is unset (uses `SPREADSHEET_ID` + `SHEET_NAME`).
5. Copy the spreadsheet ID from the URL:  
   `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`

## 2. Create the script project

1. Go to [script.google.com](https://script.google.com) → **New project**.
2. Paste the contents of `gift-reveal.gs` into `Code.gs`.

## 3. Script properties

**Project Settings → Script properties**:

| Property | Required | Example / notes |
|----------|----------|------------------|
| `RECIPIENT_EMAIL` | Yes | `mom@example.com` — Mom's inbox for the gift email (**do not commit real addresses to git**) |
| `GIFT_URL` | Yes\* | Gift link emailed as the present (\*or `GIFT_CODE` / sheet **A1** holding the same URL) |
| `GIFT_CODE` | No | Fallback if `GIFT_URL` is empty; store the gift URL here if you already use this property |
| `PASSCODE` | Yes (recommended) | e.g. `1053` — gate passcode. Keep the same value in `config.js` while `/exec` redirects to Google sign-in. |
| `SPREADSHEET_ID` | No | If set, URL is read from sheet **A1** when `GIFT_URL` and `GIFT_CODE` are empty |
| `SHARED_SECRET` | No | If set, requests must include `?secret=…` (do **not** commit to git) |
| `SHEET_NAME` | No | Default `Gift` |
| `CELL` | No | Default `A1` |
| `EMAIL_SUBJECT` | No | Default: `Your gift: 5 Months of Gemini` |

**Passcode-only mode (recommended):** set `PASSCODE`, `RECIPIENT_EMAIL`, and `GIFT_URL`; leave `SHARED_SECRET` unset. The card sends `?passcode=…` from `sessionStorage` after the gate.

On first deploy, authorize **Gmail send** and spreadsheet access (if using a sheet).

## 4. Deploy as web app

1. **Deploy → New deployment → Web app**
2. **Execute as:** Me  
3. **Who has access:** Anyone with the link *(or “Anyone” per your Workspace policy)*  
4. Copy the **Web app URL** ending in `/exec`.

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
| `validate=1` | Returns `{ "ok": true }` after auth — used by the passcode gate |
| `send=1` | After auth, sends one email to `RECIPIENT_EMAIL` with the gift link; returns `{ "ok": true, "sent": true }` (**no URL in response**) |
| `callback` | JSONP if browser `fetch` hits CORS limits |

Errors: `{ "error": "unauthorized" }`, `{ "error": "rate_limited" }`, `{ "error": "send_failed" }`, etc.

Responses never include the gift URL.

Rate limit: at most one `send=1` per passcode per hour (Script cache).

Default email subject: `Your gift: 5 Months of Gemini`. The body is the gift link, not a redeem code.

## 6. CORS and the card

The card tries `fetch` first, then JSONP when `giftReveal.url` is set.

After deploy, open the gift slide, enter the passcode, tap **Open my gift**, and confirm the email arrives with the gift link.

## 7. Security notes

- Treat the passcode as a light lock (sent in the query string). Fine for a family card.
- Never commit the real gift URL, recipient emails, `PASSCODE`, or `SHARED_SECRET` to git.
- Rotate or replace `GIFT_URL` in Script properties if it leaks; redeploy is not required for property/sheet-only changes.
