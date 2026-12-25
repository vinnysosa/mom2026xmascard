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
3. Photos default to `object-fit: contain` on a snowy mount so the full picture stays visible. Overlay captions sit under the frame so they stay readable without covering people. Optional per-slide `objectPosition` (for example `"center top"`) if a later crop is needed.
4. Push to `main`; GitHub Pages updates automatically.

## Gift via email (recommended)

Do **not** commit the real gift URL or Mom's email. Apps Script sends the 5 months of Gemini gift link by email when she taps **Open my gift**:

1. Follow **[google-apps-script/README.md](google-apps-script/README.md)** — `npm install`, `clasp login` (once), `npm run clasp:push` + `clasp:deploy`, set Script properties (`GIFT_URL` holds the gift link), copy the `/exec` URL into `config.js`.
2. In `config.js`, set `giftReveal.url` to that URL and keep `usePasscode: true`.
3. Keep `passcode: "1053"` in `config.js` so the card opens on phones without calling Apps Script. The `/exec` URL currently redirects to Google sign-in, which blocks mobile login. The entered number is stored in `sessionStorage` and sent with `send=1` if email still works.
4. If gift send also hits Google sign-in, the gift slide shows a warm local success so the rest of the card still works.

The card never shows the gift link on screen.

When Apps Script is public again (`Who has access: Anyone`), you can set `passcode: null` so the gate validates with `validate=1` on the server.

## Security

- Never commit gift URLs, recipient email addresses, or `SHARED_SECRET`. The family card passcode is in `config.js` only so phones can open the card while Apps Script redirects to Google sign-in.
- The passcode is sent as a query parameter to Apps Script — enough for a family card, not a high-security vault.