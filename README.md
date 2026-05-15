# ECG Diagnostic Trainer

Static GitHub Pages-compatible ECG interpretation game.

## Features

- Synthetic ECG generation in the browser
- Single-lead and 12-lead display modes
- Multiple-choice mode
- Free-text mode
- Optional OpenAI API judging for free-text answers
- Mobile-friendly layout

## GitHub Pages deployment

1. Upload these files to a GitHub repository:
   - `index.html`
   - `styles.css`
   - `app.js`
2. In GitHub, go to **Settings → Pages**.
3. Set **Deploy from branch**.
4. Choose your branch, usually `main`, and root folder `/`.
5. Open the GitHub Pages URL after deployment finishes.

## OpenAI free-text judging

Free-text mode can use the OpenAI API directly from the browser if the user enters an API key.

Important: for a public website, putting an API key into a browser app is not secure. For real deployment, use a small backend/proxy so the key is not exposed to users.

Without an API key, the app falls back to simple local alias matching.

## Disclaimer

The ECGs are synthetic educational simulations only. This is not a medical device and must not be used for patient care.
