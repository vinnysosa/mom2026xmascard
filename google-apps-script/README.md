# Gift email (Google Apps Script)

Emails the Play gift **code** to the recipient via Gmail when Mom taps **Open my gift** on the card. The code never appears in the browser or in API JSON — only in the email.

## 1. Gift code storage (pick one)

**Option A — Script property (simplest)**

Set `GIFT_CODE` in Script properties to the real redeem code.

**Option B — Google Sheet**

1. Create a Google Sheet (e.g. **Mom 2026 Gift**).
2. Add a tab named **Gift** (or set `SHEET_NAME`).
3. Put the redeem code in **A1**.
4. Copy the spreadsheet ID from the URL:  
   `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`

## 2. Create the script project

1. Go to [script.google.com](https://script.google.com) → **New project**.
2. Paste the contents of `gift-reveal.gs` into `Code.gs`.

## 3. Script properties

**Project Settings → Script properties**:

| Property | Required | Example / notes |
|----------|----------|------------------|
| `RECIPIENT_EMAIL` | Yes | `mom@example.com` — Mom's inbox for the gift email (**do not commit real addresses to git**) |
| `GIFT_CODE` | Yes\* | Play redeem code (\*or use `SPREADSHEET_ID` + sheet **A1** instead) |
| `PASSCODE` | Yes (recommended) | e.g. `1053` — gate passcode; keep `passcode: null` in committed `config.js` |
| `SPREADSHEET_ID` | No | If set, code is read from sheet **A1** when `GIFT_CODE` is empty |
| `SHARED_SECRET` | No | If set, requests must include `?secret=…` (do **not** commit to git) |
| `SHEET_NAME` | No | Default `Gift` |
| `CELL` | No | Default `A1` |
| `EMAIL_SUBJECT` | No | Default: `Your gift: 6 months of Google Gemini Pro` |

**Passcode-only mode (recommended):** set `PASSCODE` and `RECIPIENT_EMAIL`; leave `SHARED_SECRET` unset. The card sends `?passcode=…` from `sessionStorage` after the gate.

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
| `send=1` | After auth, sends one email to `RECIPIENT_EMAIL` with the code; returns `{ "ok": true, "sent": true }` (**no code in response**) |
| `callback` | JSONP if browser `fetch` hits CORS limits |

Errors: `{ "error": "unauthorized" }`, `{ "error": "rate_limited" }`, `{ "error": "send_failed" }`, etc.

Responses never include the redeem code.

Rate limit: at most one `send=1` per passcode per hour (Script cache).

## 6. CORS and the card

The card tries `fetch` first, then JSONP when `giftReveal.url` is set.

After deploy, open the gift slide, enter the passcode, tap **Open my gift**, and confirm the email arrives.

## 7. Security notes

- Treat the passcode as a light lock (sent in the query string). Fine for a family card.
- Never commit real gift codes, recipient emails, `PASSCODE`, or `SHARED_SECRET` to git.
- Rotate the code in Script properties or the sheet if it leaks; redeploy is not required for property/sheet-only changes.