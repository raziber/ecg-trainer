# ECG Diagnostic Trainer

Static GitHub Pages-compatible ECG interpretation game.

## Features

- Synthetic ECG generation in the browser
- Single-lead and 12-lead display modes
- Multiple-choice mode
- Free-text mode
- Fast local free-text judging with bilingual English/Hebrew concept matching
- In-browser Transformers.js assisted judging for free-text answers
- Mobile-friendly layout

## GitHub Pages deployment

1. Upload these files to a GitHub repository:
   - `index.html`
   - `styles.css`
   - `app.js`
2. In GitHub, go to **Settings -> Pages**.
3. Set **Deploy from branch**.
4. Choose your branch, usually `main`, and root folder `/`.
5. Open the GitHub Pages URL after deployment finishes.

## Free-text judging

Free-text mode is fully static and does not use secrets, API keys, or a server.

The default checker classifies the free-text answer against every available diagnosis using exact terms, fuzzy similarity, token overlap, and a small bilingual English/Hebrew ECG glossary. It handles common Hebrew terms and plain-language normal answers like "all good" or "הכל תקין".

The browser-assisted checker downloads a small Transformers.js zero-shot model to the browser. Trusted local concept matching runs first and is also used as the fallback if the model cannot load or returns an inconclusive score.

## Disclaimer

The ECGs are synthetic educational simulations only. This is not a medical device and must not be used for patient care.
