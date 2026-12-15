"""Assemble public/audio/voiceover.wav from the owner's ElevenLabs take (public/audio/voiceover.mp3).

Layout (film time, seconds):
  0.0 - 6.0   no narration yet: the new opener lines are not in the recording
              (see renders/voiceover-script.md for the lines to record)
  6.0         "Every testimony carries a story."            (take 0.00-1.95)
  8.30        "Welcome to Testimonies of Praise app."       (take 4.62-6.38)
  10.25 ->    the rest of the take from "Discover ..." (6.90 ->), with pauses
              longer than 0.45 s shortened to 0.35 s so the film still ends at 60 s.

Also writes src/vo-map.json: film times of every phrase, used to build the timeline.
Run: python3 scripts/build_voiceover.py
"""
import json
import os
import subprocess

import numpy as np
from scipy.io import wavfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
SRC = os.path.join(ROOT, "public", "audio", "voiceover.mp3")
raw = subprocess.run(["ffmpeg", "-v", "quiet", "-i", SRC, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
take = np.frombuffer(raw, dtype=np.float32).copy()

# pauses measured in the take (silencedetect -40 dB, 0.22 s)
SIL = [(1.918, 2.201), (3.861, 4.625), (6.384, 6.937), (9.504, 9.834), (11.330, 11.869), (14.756, 15.252),
       (19.822, 20.477), (22.009, 22.396), (25.743, 26.455), (30.542, 31.040), (33.336, 33.785), (36.616, 37.195),
       (38.586, 39.144), (39.738, 40.173), (40.866, 41.314), (41.784, 42.349), (46.922, 47.459), (50.689, 51.371),
       (53.616, 54.116), (55.233, 55.589)]
MAIN_FROM, MAIN_AT = 6.90, 10.25
KEEP, LIMIT = 0.35, 0.45

cuts = []  # (orig_start, orig_end) removed from the take
for a, b in SIL:
    if a > MAIN_FROM and b - a > LIMIT and b < 55.3:
        mid = (a + b) / 2
        cuts.append((mid - (b - a - KEEP) / 2, mid + (b - a - KEEP) / 2))


def film(t):
    """Film time of take time t (main part)."""
    return MAIN_AT + (t - MAIN_FROM) - sum(min(max(t - c0, 0), c1 - c0) for c0, c1 in cuts)


def seg(a, b):
    x = take[int(a * SR):int(b * SR)].copy()
    n = int(0.012 * SR)
    x[:n] *= np.linspace(0, 1, n)
    x[-n:] *= np.linspace(1, 0, n)
    return x


out = np.zeros(int(60 * SR), dtype=np.float32)


def put(x, at):
    i = int(at * SR)
    out[i:i + len(x)] += x[: len(out) - i]


OPEN1_AT = 6.0
OPEN2_AT = 8.30 - (4.62 - 4.55)
put(seg(0.0, 1.95), OPEN1_AT)
put(seg(4.55, 6.45), OPEN2_AT)
# main part, skipping the cut ranges
pos = MAIN_FROM
for c0, c1 in cuts + [(55.589, 55.589)]:
    put(seg(pos, c0), film(pos))
    pos = c1

wavfile.write(os.path.join(ROOT, "public", "audio", "voiceover.wav"), SR, (np.clip(out, -1, 1) * 32767).astype(np.int16))

PHRASES = {  # take times of phrase starts
    "discover": 6.94, "share": 9.83, "watch": 11.87, "takePart": 13.6, "listen": 15.25, "audio": 18.10,
    "meet": 20.48, "guide": 22.40, "save": 26.45, "download": 27.95, "offline": 29.4, "invite": 31.04,
    "earn": 33.79, "badges": 35.45, "topApp": 37.19, "wDiscover": 39.14, "wExperience": 40.17, "wShare": 41.31,
    "scan": 42.35, "toDownload": 44.05, "orVisit": 47.46, "dotCom": 51.37, "downloadEnd": 53.62,
    "thank": 54.12, "end": 55.23,
}
m = {k: round(film(v), 3) for k, v in PHRASES.items()}
m["open1"] = OPEN1_AT
m["open1End"] = OPEN1_AT + 1.92
m["welcome"] = 8.30
m["welcomeEnd"] = 8.30 + (6.384 - 4.62)
json.dump(m, open(os.path.join(ROOT, "src", "vo-map.json"), "w"), indent=1)
print(json.dumps(m))
print("cut", round(sum(b - a for a, b in cuts), 2), "s of pauses; narration ends", m["end"] + 1.1)
