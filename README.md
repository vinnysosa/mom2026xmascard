# 2026 With the Sosas — Holiday Card

Mobile-first animated holiday greeting card for GitHub Pages. Vanilla HTML, CSS, and JavaScript — no build step.

## Local preview

```bash
npx serve .
```

Open the URL printed in the terminal. With the default `config.js`, the gift slide shows the placeholder code in `gift.code` (no Apps Script URL configured).

## Customize slides and photos

1. Drop photos into `images/` (filenames must match `config.js`).
2. Edit `config.js` — slides, captions, and gift metadata (`title`, `redeemUrl`, `helperNote`).
3. Push to `main`; GitHub Pages updates automatically.

## Gift code via Google Sheet (recommended)

Do **not** commit the real Play gift code. Store it in a private Google Sheet and serve it with Google Apps Script:

1. Follow **[google-apps-script/README.md](google-apps-script/README.md)** — create the sheet, set Script Properties (`SPREADSHEET_ID`, `PASSCODE`, optional `SHARED_SECRET`), deploy the web app, copy the `/exec` URL.
2. In `config.js`, set `giftReveal.url` to that URL and keep `usePasscode: true`.
3. Leave `passcode: null` in `config.js` so the passcode lives only in Apps Script **PASSCODE** property; the card validates the gate against the server and stores the value in `sessionStorage` for the gift fetch.
4. Put the real code in sheet cell **A1** (optional title / redeem URL / helper note in **B1–D1**).

Optional: set `CARD_CONFIG.passcode` for a quick local-only gate while developing (still use Script **PASSCODE** for production).

## Security

- Never commit gift codes, `PASSCODE`, or `SHARED_SECRET`.
- The passcode is sent as a query parameter to Apps Script — enough for a family card, not a high-security vault.