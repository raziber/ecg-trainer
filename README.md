# ECG Diagnostic Trainer

Static GitHub Pages-compatible ECG interpretation game.

## Modes

- **Real ECG (default)** — uses the [PTB-XL dataset](https://physionet.org/content/ptb-xl/1.0.3/) (Wagner et al., 2020; CC BY 4.0). Real 12-lead resting ECGs with reader-validated labels. Built offline via a Python script (see below) — once built, the site is fully static.
- **Synthetic** — in-browser generated waveforms for rhythms PTB-XL can't teach in volume (VT, hyperkalemia, SVT, complete heart block).

## Features

- 13 diagnoses (Real mode): NSR, AFib, AFlut, sinus tachy, sinus brady, 1° AV block, high-grade AV block, LBBB, RBBB, LVH, inferior MI, anterior MI, ischemia/ST-T changes.
- 8 diagnoses (Synthetic mode): NSR, AFib, AFlut, SVT, VT, complete heart block, inferior STEMI, hyperkalemia.
- 3 progressive **levels**: rhythm basics → conduction & hypertrophy → ischemia/infarction (real mode); rhythms → conduction → emergencies (synthetic).
- Multi-label cases — at L2/L3 a single ECG may show several findings and you must identify all.
- Single-lead and 12-lead display.
- Multiple-choice (multi-select) and free-text modes.
- Bilingual English/Hebrew free-text grading with concept matching + optional Transformers.js fallback for missing findings.
- Light/dark theme.

## Building the PTB-XL data bundle

This step is required before Real ECG mode works. It downloads ~3 GB from PhysioNet, samples records, and writes a curated bundle into `data/`.

```bash
python -m venv .venv
source .venv/bin/activate          # or `.venv\Scripts\activate` on Windows
pip install -r scripts/requirements.txt
python scripts/build_ptbxl_data.py
```

The script:

1. Downloads PTB-XL v1.0.3 from PhysioNet (resumable; cached under `~/.cache/ptbxl`).
2. Keeps only records validated by a human reader.
3. Maps SCP-ECG statements to the 13 trainer diagnoses.
4. Samples up to 40 records per diagnosis with a fixed seed (reproducible).
5. Writes `data/index.json` and one `data/records/<ecg_id>.bin` per case (12 leads, 500 Hz, int16, ~117 KB each).

If you already have PTB-XL extracted locally, skip the download:

```bash
python scripts/build_ptbxl_data.py --src /path/to/ptb-xl-1.0.3
```

Other flags: `--per-dx N` (default 40), `--out DIR` (default `data`), `--cache DIR`.

## GitHub Pages deployment

1. Run the build script so `data/` is populated.
2. Commit `index.html`, `styles.css`, `app.js`, and the `data/` folder.
3. In GitHub, go to **Settings → Pages**, set **Deploy from branch**, choose your branch and root folder `/`.
4. Open the GitHub Pages URL once deployment finishes.

## Free-text judging

Free-text grading is fully static — no API keys, no server.

Each finding on the current ECG is checked independently against the user's text using a normalized alias map with a small bilingual English/Hebrew ECG glossary. For findings missed by the deterministic pass, a Transformers.js zero-shot model loaded from a CDN is tried as a second chance.

Grading is all-or-nothing for multi-label cases: every finding must be claimed and no spurious finding may be claimed.

## Attribution

Real-data mode uses the **PTB-XL** dataset:

> Wagner, P., Strodthoff, N., Bousseljot, R., Kreiseler, D., Lunze, F.I., Samek, W., Schaeffter, T. (2020). PTB-XL, a large publicly available electrocardiography dataset. *Scientific Data*, 7(1):154. https://doi.org/10.1038/s41597-020-0495-6

Licensed CC BY 4.0. The trainer ships a curated subset of waveforms in compressed int16 form together with the original German clinical reports.

## Disclaimer

Educational use only. Not a medical device and not for patient care.
