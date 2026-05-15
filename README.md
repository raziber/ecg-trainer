# ECG Diagnostic Trainer

Static GitHub Pages-compatible ECG interpretation game.

## Features

- Synthetic ECG generation in the browser
- Single-lead and 12-lead display modes
- Multiple-choice mode
- Free-text mode
- Fast local free-text judging with exact, fuzzy, and token-overlap matching
- Optional in-browser Transformers.js semantic judging for free-text answers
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

The default checker uses exact alias matching, token overlap, and Levenshtein similarity. The optional semantic checker downloads a small Transformers.js model to the browser and falls back to local fuzzy matching if the model cannot load or returns an inconclusive score.

## Disclaimer

The ECGs are synthetic educational simulations only. This is not a medical device and must not be used for patient care.
