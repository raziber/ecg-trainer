"""Bundle data/index.json + data/records/*.bin into a single data/data.js
that defines window.PTBXL_DATA so the site works over file:// without a server.

Run after build_ptbxl_data.py, or standalone if data/records/ already exists.
"""

from __future__ import annotations

import argparse
import base64
import json
from pathlib import Path


def bundle(data_dir: Path) -> Path:
    index_path = data_dir / "index.json"
    records_dir = data_dir / "records"
    if not index_path.exists():
        raise SystemExit(f"missing {index_path}; run build_ptbxl_data.py first")
    index = json.loads(index_path.read_text(encoding="utf-8"))

    bundled_records = []
    for n, rec in enumerate(index["records"], start=1):
        bin_path = records_dir / f"{rec['id']}.bin"
        if not bin_path.exists():
            print(f"  skip {rec['id']}: missing {bin_path}")
            continue
        blob = bin_path.read_bytes()
        bundled_records.append({
            "id": rec["id"],
            "findings": rec["findings"],
            "max_level": rec["max_level"],
            "n_findings": rec["n_findings"],
            "age": rec["age"],
            "sex": rec["sex"],
            "hr": rec["hr"],
            "report": rec["report"],
            "data": base64.b64encode(blob).decode("ascii"),
        })
        if n % 50 == 0:
            print(f"  bundled {n} / {len(index['records'])}")

    out = {
        "version": index["version"],
        "sample_rate": index["sample_rate"],
        "n_samples": index["n_samples"],
        "n_leads": index["n_leads"],
        "lead_order": index["lead_order"],
        "scale": index["scale"],
        "records": bundled_records,
    }
    out_path = data_dir / "data.js"
    payload = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    out_path.write_text(f"window.PTBXL_DATA = {payload};\n", encoding="utf-8")
    size_mb = out_path.stat().st_size / (1024 * 1024)
    print(f"Wrote {out_path} ({size_mb:.1f} MB, {len(bundled_records)} records)")
    return out_path


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--data", type=Path, default=Path("data"))
    args = ap.parse_args()
    bundle(args.data)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
