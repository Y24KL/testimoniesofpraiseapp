"""List which licensed stock clips are present, for src/opener/footage-available.json.

The opener shows a clearly labelled placeholder for any clip whose file is missing.
Run automatically by scripts/render.sh; run by hand after adding footage.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
base = os.path.join(ROOT, "public", "assets", "stock-footage")
found = sorted(
    os.path.relpath(os.path.join(d, f), os.path.join(ROOT, "public")).replace(os.sep, "/")
    for d, _, fs in os.walk(base)
    for f in fs
    if f.lower().endswith((".mp4", ".mov", ".webm"))
)
json.dump(found, open(os.path.join(ROOT, "src", "opener", "footage-available.json"), "w"), indent=1)
print(len(found), "clip(s) found")
