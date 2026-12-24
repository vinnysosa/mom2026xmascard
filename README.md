# 2026 With the Sosas — Holiday Card

Mobile-first animated holiday greeting card for GitHub Pages. Vanilla HTML, CSS, and JavaScript — no build step.

## Local preview

```bash
npx serve .
```

Open the URL printed in the terminal. On the gift slide, **Open my gift** shows the success screen locally (no email) until you configure Apps Script.

## Customize slides and photos

1. Drop photos into `images/` (filenames must match `config.js`).
2. Edit `config.js` — slides, captions, and gift success copy (`successTitle`, `successMessage`).
3. Push to `main`; GitHub Pages updates automatically.

## Gift via email (recommended)

Do **not** commit the real Play gift code or Mom's email. Apps Script sends the code by email when she taps **Open my gift**:

1. Follow **[google-apps-script/README.md](google-apps-script/README.md)** — `npm install`, `clasp login` (once), `npm run clasp:push` + `clasp:deploy`, set Script properties, copy the `/exec` URL into `config.js`.
2. In `config.js`, set `giftReveal.url` to that URL and keep `usePasscode: true`.
3. Leave `passcode: null` in `config.js` so the passcode lives only in Apps Script; the card validates the gate with `validate=1` and stores the value in `sessionStorage` for `send=1`.

The card never shows the redeem code on screen — only a success message to check email.

Optional: set `CARD_CONFIG.passcode` for a quick local-only gate while developing (still use Script **PASSCODE** for production).

## Security

- Never commit gift codes, recipient email addresses, `PASSCODE`, or `SHARED_SECRET`.
- The passcode is sent as a query parameter to Apps Script — enough for a family card, not a high-security vault.