"""Download the Global Human Day dataset (PNAS 2023, Zenodo 8040631) into data/raw/.

Skips files that already exist unless --force is given. Writes data/raw/_manifest.json
with the URLs, sizes, and fetch time.
"""

import json
import sys
import time
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
UA = {"User-Agent": "Mozilla/5.0 (VizCon2026 research pipeline)"}

ZENODO = "https://zenodo.org/api/records/8040631/files/{name}/content"
FILES = {
    "GlobalHumanDay.zip": ZENODO.format(name="GlobalHumanDay.zip"),
    "README.txt": ZENODO.format(name="README.txt"),
}
EXTRACT_DIR = RAW / "GlobalHumanDay"


def get(url, timeout=180, tries=4):
    last = None
    for i in range(tries):
        try:
            return requests.get(url, headers=UA, timeout=timeout, stream=True)
        except Exception as e:
            last = e
            time.sleep(3 * (i + 1))
    raise last


def download(url, dest: Path, force: bool):
    if dest.exists() and not force:
        return dest.stat().st_size, "cached"
    r = get(url)
    r.raise_for_status()
    tmp = dest.with_suffix(dest.suffix + ".part")
    with tmp.open("wb") as f:
        for chunk in r.iter_content(1 << 16):
            f.write(chunk)
    r.close()
    tmp.replace(dest)
    return dest.stat().st_size, "downloaded"


def main():
    force = "--force" in sys.argv
    RAW.mkdir(parents=True, exist_ok=True)
    manifest = {"fetched_at": datetime.now(timezone.utc).isoformat(),
                "source": "Zenodo 8040631 - The Global Human Day (PNAS 2023)",
                "doi": "10.5281/zenodo.8040631", "files": {}}

    for name, url in FILES.items():
        size, how = download(url, RAW / name, force)
        manifest["files"][name] = {"url": url, "bytes": size, "status": how}
        print(f"[{how}] {name}  ({size:,} bytes)")

    # extract the zip
    if force or not EXTRACT_DIR.exists():
        with zipfile.ZipFile(RAW / "GlobalHumanDay.zip") as z:
            z.extractall(EXTRACT_DIR)
        print(f"[extracted] {EXTRACT_DIR}")
    else:
        print(f"[cached] {EXTRACT_DIR} (already extracted)")

    # record the extracted output files for provenance
    outputs = sorted(str(p.relative_to(EXTRACT_DIR)) for p in EXTRACT_DIR.rglob("*")
                     if p.is_file() and "outputData" in str(p))
    manifest["extracted_outputData"] = outputs

    (RAW / "_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"\nManifest written to {RAW / '_manifest.json'}")


if __name__ == "__main__":
    main()
