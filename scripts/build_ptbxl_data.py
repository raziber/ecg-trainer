"""Build the PTB-XL data bundle consumed by the ECG trainer in real-data mode.

Downloads only the metadata CSVs and the specific records we end up selecting
(~80 MB total, not the full 3 GB), filters to reader-validated records,
maps SCP-ECG statements to the trainer's diagnosis list, samples up to N
records per diagnosis with a fixed seed, and writes:

    data/index.json
    data/records/<ecg_id>.bin   # 12 leads, 500 Hz, 10 s, int16 little-endian

Usage:
    python scripts/build_ptbxl_data.py [--cache ~/.cache/ptbxl]
                                       [--src /path/to/ptb-xl/1.0.3]
                                       [--out data]
                                       [--per-dx 40]
"""

from __future__ import annotations

import argparse
import ast
import json
import math
import random
import sys
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd
import wfdb
from scipy.signal import find_peaks

PTBXL_VERSION = "1.0.3"
DEFAULT_CACHE = Path.home() / ".cache" / "ptbxl"
PER_DX = 40
SEED = 0xECC0FFEE
PRIMARY_THRESHOLD = 80
SAMPLE_RATE = 500
SAMPLES_PER_RECORD = SAMPLE_RATE * 10
LEADS = ["I", "II", "III", "aVR", "aVL", "aVF", "V1", "V2", "V3", "V4", "V5", "V6"]
INT16_SCALE = 1000.0

DX_TO_SCP = {
    "normal_sinus":          ["NORM"],
    "atrial_fibrillation":   ["AFIB"],
    "atrial_flutter":        ["AFLT"],
    "sinus_tachycardia":     ["STACH"],
    "sinus_bradycardia":     ["SBRAD"],
    "first_degree_av_block": ["1AVB"],
    "high_grade_av_block":   ["2AVB", "3AVB"],
    "lbbb":                  ["CLBBB", "ILBBB"],
    "rbbb":                  ["CRBBB", "IRBBB"],
    "lvh":                   ["LVH"],
    "inferior_mi":           ["IMI", "ILMI", "IPMI", "IPLMI", "ILRMI"],
    "anterior_mi":           ["AMI", "ASMI", "ALMI"],
    "ischemia":              ["ISC_", "ISCAL", "ISCAN", "ISCAS",
                              "ISCIL", "ISCIN", "ISCLA",
                              "NST_", "STTC", "STD_", "STE_"],
}

LEVEL_DX = {
    1: ["normal_sinus", "atrial_fibrillation", "atrial_flutter",
        "sinus_tachycardia", "sinus_bradycardia"],
    2: ["first_degree_av_block", "high_grade_av_block", "lbbb", "rbbb", "lvh"],
    3: ["inferior_mi", "anterior_mi", "ischemia"],
}


def scp_to_dx_map() -> dict[str, str]:
    return {code: dx for dx, codes in DX_TO_SCP.items() for code in codes}


def dx_level(dx: str) -> int:
    for lvl, names in LEVEL_DX.items():
        if dx in names:
            return lvl
    raise KeyError(dx)


PTBXL_BASE_URL = f"https://physionet.org/files/ptb-xl/{PTBXL_VERSION}"


def _fetch(url: str, target: Path) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_suffix(target.suffix + ".part")
    with urllib.request.urlopen(url) as resp, open(tmp, "wb") as out:
        while True:
            chunk = resp.read(1 << 16)
            if not chunk:
                break
            out.write(chunk)
    tmp.replace(target)


def ensure_metadata(cache: Path) -> Path:
    target = cache / f"ptbxl-{PTBXL_VERSION}"
    target.mkdir(parents=True, exist_ok=True)
    needed = ["ptbxl_database.csv", "scp_statements.csv"]
    for name in needed:
        dst = target / name
        if dst.exists():
            continue
        url = f"{PTBXL_BASE_URL}/{name}"
        print(f"Downloading {name}...", flush=True)
        _fetch(url, dst)
    return target


def ensure_record_files(cache_root: Path, hr_path: str) -> Path:
    """Make sure {hr_path}.dat and .hea exist locally; return the .dat path
    (without extension, ready for wfdb.rdrecord)."""
    base = cache_root / hr_path
    for ext in (".dat", ".hea"):
        dst = Path(str(base) + ext)
        if dst.exists():
            continue
        url = f"{PTBXL_BASE_URL}/{hr_path}{ext}"
        _fetch(url, dst)
    return base


def parse_scp(raw: str) -> dict[str, float]:
    try:
        d = ast.literal_eval(raw)
    except (ValueError, SyntaxError):
        return {}
    out: dict[str, float] = {}
    for code, lik in d.items():
        if lik is None or (isinstance(lik, float) and math.isnan(lik)):
            lik = 100.0
        out[code] = float(lik)
    return out


def primary_dx_of_record(scp: dict[str, float],
                         code_to_dx: dict[str, str]) -> set[str]:
    dx: set[str] = set()
    for code, lik in scp.items():
        if lik < PRIMARY_THRESHOLD:
            continue
        mapped = code_to_dx.get(code)
        if mapped is not None:
            dx.add(mapped)
    return dx


def estimate_hr(signal: np.ndarray) -> int | None:
    """Heart rate from lead II R-peaks. signal shape: (n_samples, 12), mV."""
    lead_ii = signal[:, 1]
    # Crude but robust: peaks separated by ≥0.3 s and prominence ≥0.3 mV.
    peaks, _ = find_peaks(lead_ii, distance=int(0.3 * SAMPLE_RATE), prominence=0.3)
    if len(peaks) < 2:
        return None
    rr = np.diff(peaks) / SAMPLE_RATE
    rr = rr[(rr > 0.24) & (rr < 2.4)]
    if len(rr) < 1:
        return None
    hr = float(60.0 / np.median(rr))
    if hr < 25 or hr > 250:
        return None
    return int(round(hr))


def signal_to_int16(signal: np.ndarray) -> bytes:
    """(n_samples, 12) float mV → little-endian int16, lead-major."""
    scaled = np.clip(np.round(signal * INT16_SCALE), -32768, 32767).astype("<i2")
    return scaled.T.tobytes(order="C")


def write_record_bin(out_dir: Path, src_dir: Path, ecg_id: int,
                     hr_path: str) -> np.ndarray:
    full = src_dir / hr_path
    record = wfdb.rdrecord(str(full))
    signal = record.p_signal  # (5000, 12), mV
    if signal.shape != (SAMPLES_PER_RECORD, 12):
        raise RuntimeError(f"unexpected shape {signal.shape} for record {ecg_id}")
    (out_dir / f"{ecg_id}.bin").write_bytes(signal_to_int16(signal))
    return signal


def select_records(db: pd.DataFrame, code_to_dx: dict[str, str],
                   per_dx: int, seed: int) -> pd.DataFrame:
    rng = random.Random(seed)
    db = db.copy()
    db["primary_dx"] = db["scp_codes"].map(
        lambda raw: primary_dx_of_record(parse_scp(raw), code_to_dx))
    db = db[db["primary_dx"].map(len) > 0]
    selected: set[int] = set()
    for dx in DX_TO_SCP:
        bucket_ids = [int(i) for i, s in zip(db["ecg_id"], db["primary_dx"]) if dx in s]
        rng.shuffle(bucket_ids)
        chosen = bucket_ids[:per_dx]
        print(f"  {dx:25s} pool={len(bucket_ids):5d} picked={len(chosen)}",
              flush=True)
        selected.update(chosen)
    out = db.set_index("ecg_id").loc[sorted(selected)]
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cache", type=Path, default=DEFAULT_CACHE)
    ap.add_argument("--src", type=Path, default=None,
                    help="Existing PTB-XL root; skips download")
    ap.add_argument("--out", type=Path, default=Path("data"))
    ap.add_argument("--per-dx", type=int, default=PER_DX)
    args = ap.parse_args()

    if args.src is not None:
        src = args.src
        need_download = False
    else:
        src = ensure_metadata(args.cache)
        need_download = True
    print(f"Loading {src / 'ptbxl_database.csv'}", flush=True)
    db = pd.read_csv(src / "ptbxl_database.csv", index_col=False)
    if "validated_by_human" in db.columns:
        db = db[db["validated_by_human"].astype(bool)].copy()
    print(f"  reader-validated records: {len(db)}", flush=True)

    code_to_dx = scp_to_dx_map()
    print("Selecting records...", flush=True)
    selected = select_records(db, code_to_dx, args.per_dx, SEED)
    print(f"  unique selected: {len(selected)}", flush=True)

    out = args.out
    records_out = out / "records"
    records_out.mkdir(parents=True, exist_ok=True)

    index_records = []
    for n, (ecg_id, row) in enumerate(selected.iterrows(), start=1):
        scp = parse_scp(row["scp_codes"])
        findings = sorted(primary_dx_of_record(scp, code_to_dx))
        try:
            if need_download:
                ensure_record_files(src, row["filename_hr"])
            signal = write_record_bin(records_out, src, int(ecg_id),
                                      row["filename_hr"])
        except Exception as exc:
            print(f"  skip {ecg_id}: {exc}", flush=True)
            continue
        hr = estimate_hr(signal)
        age_raw = row.get("age")
        sex_raw = row.get("sex")
        report = row.get("report") or ""
        index_records.append({
            "id": int(ecg_id),
            "findings": findings,
            "max_level": max(dx_level(d) for d in findings),
            "n_findings": len(findings),
            "age": None if pd.isna(age_raw) else int(round(float(age_raw))),
            "sex": "F" if (not pd.isna(sex_raw) and int(sex_raw) == 1) else "M",
            "hr": hr,
            "report": report.strip(),
        })
        if n % 25 == 0:
            print(f"  wrote {n} / {len(selected)}", flush=True)

    index = {
        "version": 1,
        "sample_rate": SAMPLE_RATE,
        "n_samples": SAMPLES_PER_RECORD,
        "n_leads": 12,
        "lead_order": LEADS,
        "scale": INT16_SCALE,
        "diagnoses": list(DX_TO_SCP.keys()),
        "level_dx": LEVEL_DX,
        "records": index_records,
    }
    (out / "index.json").write_text(json.dumps(index, indent=2), encoding="utf-8")
    print(f"Wrote {out / 'index.json'} with {len(index_records)} records",
          flush=True)

    # Inline everything into data/data.js so the site works over file:// too.
    from bundle_to_js import bundle
    bundle(out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
