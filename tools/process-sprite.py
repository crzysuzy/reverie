#!/usr/bin/env python
"""
Process a generated sprite from assets/art/raw/<name>.png:
  1. Strip background via rembg (AI bg removal).
  2. Crop transparent padding tight to the figure.
  3. Save to public/assets/art/raw/<name>.png (served by Vite).
  4. Save to assets/art/processed/<name>.png (the processed master).

Usage:
  python tools/process-sprite.py player
  python tools/process-sprite.py husk mote splinter   # multiple in one run
"""
import sys
import io
from pathlib import Path
from rembg import remove
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = PROJECT_ROOT / "assets" / "art" / "raw"
PROCESSED_DIR = PROJECT_ROOT / "assets" / "art" / "processed"
SERVED_DIR = PROJECT_ROOT / "public" / "assets" / "art" / "raw"


def process(name: str) -> bool:
    src = RAW_DIR / f"{name}.png"
    if not src.exists():
        print(f"  SKIP {name}: not found at {src}")
        return False

    inp = src.read_bytes()
    out = remove(inp)
    img = Image.open(io.BytesIO(out))
    bbox = img.getbbox()
    if bbox is None:
        print(f"  WARN {name}: image is fully transparent after bg removal")
        return False
    cropped = img.crop(bbox)

    SERVED_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    served_dst = SERVED_DIR / f"{name}.png"
    processed_dst = PROCESSED_DIR / f"{name}.png"
    cropped.save(served_dst)
    cropped.save(processed_dst)
    print(f"  OK {name}: {img.size} -> cropped {cropped.size}")
    return True


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 1
    names = sys.argv[1:]
    ok = 0
    for n in names:
        if process(n):
            ok += 1
    print(f"\nProcessed {ok}/{len(names)} sprites")
    return 0 if ok == len(names) else 1


if __name__ == "__main__":
    sys.exit(main())
