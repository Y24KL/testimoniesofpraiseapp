"""Generate the ORIGINAL music bed and sound effects for the T.O.P. commercial.

Everything is synthesised here from sine/noise sources: no samples, no third-party
recordings, so the audio is original and free of licence restrictions.

Outputs (48 kHz, 16-bit stereo WAV) into public/audio/:
  music.wav  back-up bed (not used: the film uses the app song) (D major, 100 BPM, I-V-vi-IV)
  sfx.wav    whooshes, impacts, UI taps, chime and riser at the cue times in src/timeline.json

Run: python3 scripts/make_audio.py
"""
import json
import os

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
T = json.load(open(os.path.join(ROOT, "src", "timeline.json")))
DUR = T["durationInFrames"] / T["fps"]
N = int(SR * DUR)
rng = np.random.default_rng(7)


def t_axis(n):
    return np.arange(n) / SR


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def lp(x, hz, order=2):
    return sosfilt(butter(order, hz, "low", fs=SR, output="sos"), x)


def hp(x, hz, order=2):
    return sosfilt(butter(order, hz, "high", fs=SR, output="sos"), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], "band", fs=SR, output="sos"), x)


def reverb(x, seconds=3.2, mix=0.35, seed=1):
    r = np.random.default_rng(seed)
    n = int(SR * seconds)
    env = np.exp(-np.linspace(0, 7, n))
    out = []
    for ch in range(2):
        ir = r.standard_normal(n) * env
        ir = lp(ir, 6000)
        ir /= np.sqrt(np.sum(ir ** 2))
        out.append(fftconvolve(x[ch], ir)[: x.shape[1]])
    wet = np.array(out)
    return x * (1 - mix) + wet * mix


def place(buf, sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= buf.shape[1]:
        return
    if sig.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        sig = np.array([sig * l * 1.414, sig * r * 1.414])
    j = min(buf.shape[1], i + sig.shape[1])
    buf[:, i:j] += sig[:, : j - i] * gain


# ---------------------------------------------------------------- music
BEAT = 60 / 100
BAR = BEAT * 4  # 2.4 s
# D  A  Bm  G  (I V vi IV), voiced around D4
CHORDS = [
    [50, 62, 66, 69, 74],  # D
    [45, 61, 64, 69, 73],  # A
    [47, 62, 66, 71, 74],  # Bm
    [43, 62, 67, 71, 74],  # G
]
music = np.zeros((2, N))


def section_gain(t):
    """Arrangement curve: sparse opening, builds through the features, lifts for the close."""
    return np.interp(t, [0, 4.7, 5, 54, 56.5, 56.7, 59.2, 60], [0.6, 0.7, 0.95, 1.0, 1.05, 1.0, 0.9, 0.0])


def pad_note(freq, dur):
    n = int(dur * SR)
    t = t_axis(n)
    sig = np.zeros(n)
    for h, a in [(1, 1.0), (2, 0.35), (3, 0.18), (4, 0.08)]:
        for det in (-0.12, 0.12):
            sig += a * np.sin(2 * np.pi * freq * h * (1 + det / 100) * t + rng.uniform(0, 6.28))
    env = np.minimum(1, t / 1.2) * np.minimum(1, (dur - t) / 1.0).clip(0)
    trem = 1 + 0.06 * np.sin(2 * np.pi * 0.25 * t)
    return sig * env * trem


def pluck(freq, dur=1.6):
    n = int(dur * SR)
    t = t_axis(n)
    sig = np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(2 * np.pi * freq * 2 * t) + 0.12 * np.sin(2 * np.pi * freq * 3 * t)
    env = np.exp(-t * 3.2) * np.minimum(1, t / 0.004)
    return sig * env


def bell(freq, dur=3.0):
    n = int(dur * SR)
    t = t_axis(n)
    sig = np.sin(2 * np.pi * freq * t) + 0.5 * np.sin(2 * np.pi * freq * 2.76 * t) * np.exp(-t * 2) + 0.25 * np.sin(2 * np.pi * freq * 5.4 * t) * np.exp(-t * 4)
    return sig * np.exp(-t * 1.4) * np.minimum(1, t / 0.003)


def kick(dur=0.5):
    n = int(dur * SR)
    t = t_axis(n)
    f = 45 + 70 * np.exp(-t * 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 7)


def clap():
    n = int(0.25 * SR)
    t = t_axis(n)
    return bp(rng.standard_normal(n), 900, 4000) * (np.exp(-t * 28) + 0.5 * np.exp(-np.maximum(t - 0.012, 0) * 30) * (t > 0.012))


def hat():
    n = int(0.08 * SR)
    t = t_axis(n)
    return hp(rng.standard_normal(n), 7000) * np.exp(-t * 70)


bars = int(np.ceil(DUR / BAR))
for b in range(bars):
    start = b * BAR
    ch = CHORDS[b % 4]
    # pad: whole song, chord tones above the bass
    for m in ch[1:]:
        place(music, pad_note(midi(m), BAR + 1.0), start, 0.05, pan=rng.uniform(-0.5, 0.5))
    # bass from 11 s
    if start >= 4.7 and start < 56.5:
        place(music, lp(pad_note(midi(ch[0] - 12 if ch[0] > 45 else ch[0]), BAR), 220), start, 0.22)
    # arpeggio from 5 s
    if start < 57:
        pattern = [ch[1], ch[3], ch[2] + 12, ch[3], ch[4] + 12, ch[3], ch[2] + 12, ch[3]]
        for k, m in enumerate(pattern):
            at = start + k * BEAT / 2
            place(music, pluck(midi(m)), at, 0.06 if start < 4.7 else 0.08, pan=0.35 if k % 2 else -0.35)
    # light pop groove 4.8 s - 56.6 s: kick on every beat, clap on 2 and 4, eighth-note hats
    if 4.7 <= start < 56.5:
        for k in range(4):
            place(music, kick(), start + k * BEAT, 0.34)
            if k in (1, 3):
                place(music, clap(), start + k * BEAT, 0.16)
        for k in range(8):
            place(music, hat(), start + k * BEAT / 2, 0.05 if k % 2 else 0.03, pan=0.3)

# opening swell + final ring
place(music, bell(midi(74)), 0.3, 0.08, pan=-0.3)
place(music, bell(midi(81)), 2.6, 0.06, pan=0.3)
for m in [50, 57, 62, 66, 69, 74, 78]:
    place(music, pad_note(midi(m), 4.0), 56.6, 0.045, pan=rng.uniform(-0.6, 0.6))
    place(music, bell(midi(m + 12), 3.5), 56.7, 0.02, pan=rng.uniform(-0.6, 0.6))

music = reverb(music, 3.5, 0.32)
music *= section_gain(t_axis(N))
fade = np.ones(N)
fade[: int(0.05 * SR)] = np.linspace(0, 1, int(0.05 * SR))
fade[-int(0.8 * SR):] *= np.linspace(1, 0.05, int(0.8 * SR))
music *= fade

# ---------------------------------------------------------------- sfx
sfx = np.zeros((2, N))


def whoosh(dur=0.9):
    n = int(dur * SR)
    t = t_axis(n)
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    # sweep a band-pass up then down using short blocks
    blk = 1024
    for i in range(0, n, blk):
        p = i / n
        c = 300 + 3500 * np.sin(np.pi * p)
        seg = noise[i:i + blk]
        out[i:i + blk] = bp(seg, max(60, c * 0.6), min(SR / 2 - 100, c * 1.4), 1)[: len(seg)]
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    return lp(out * env, 7000)


def impact():
    n = int(2.5 * SR)
    t = t_axis(n)
    boom = np.sin(2 * np.pi * (38 + 40 * np.exp(-t * 12)) * t) * np.exp(-t * 2.4)
    air = hp(rng.standard_normal(n), 2500) * np.exp(-t * 5) * 0.15
    return boom + air


def tap():
    n = int(0.12 * SR)
    t = t_axis(n)
    return (np.sin(2 * np.pi * 1900 * t) * 0.5 + np.sin(2 * np.pi * 950 * t)) * np.exp(-t * 60)


def chime():
    return sum(bell(midi(m), 2.5) * g for m, g in [(86, 1), (90, 0.7), (93, 0.6)])


def riser(dur):
    n = int(dur * SR)
    t = t_axis(n)
    noise = hp(rng.standard_normal(n), 800)
    tone = np.sin(2 * np.pi * (200 * t + 300 * t ** 2 / dur))
    env = (t / dur) ** 2.2
    return (noise * 0.4 + tone * 0.3) * env


cues = T["sfx"]
for i, at in enumerate(cues["whoosh"]):
    w = whoosh()
    place(sfx, w, at - 0.2, 0.18, pan=-0.4 if i % 2 else 0.4)
for at in cues["impact"]:
    place(sfx, impact(), at, 0.5)
for i, at in enumerate(cues.get("tap", [])):
    place(sfx, tap(), at, 0.12, pan=0.2)
for at in cues["chime"]:
    place(sfx, chime(), at, 0.06)
for a, b in cues["riser"]:
    place(sfx, riser(b - a), a, 0.18)


def key():
    """Short keyboard click: a filtered noise tick plus a low body."""
    n = int(0.06 * SR)
    t = t_axis(n)
    tick = bp(rng.standard_normal(n), 2000, 7000, 2) * np.exp(-t * 180)
    body = np.sin(2 * np.pi * rng.uniform(180, 260) * t) * np.exp(-t * 90) * 0.5
    return tick + body


def enter_key():
    """Heavier key press for Enter: click plus a low thump."""
    n = int(0.12 * SR)
    t = t_axis(n)
    thump = np.sin(2 * np.pi * 110 * t) * np.exp(-t * 40) * 0.6
    k = key()
    thump[: len(k)] += k * 1.5
    return thump


def mouse_click():
    n = int(0.05 * SR)
    t = t_axis(n)
    return hp(rng.standard_normal(n), 3000) * np.exp(-t * 250) + np.sin(2 * np.pi * 1400 * t) * np.exp(-t * 200) * 0.4


def pop():
    n = int(0.25 * SR)
    t = t_axis(n)
    return np.sin(2 * np.pi * (300 + 500 * np.exp(-t * 30)) * t) * np.exp(-t * 18)


def scan_beep():
    n = int(0.35 * SR)
    t = t_axis(n)
    tone = np.sin(2 * np.pi * 1760 * t) + 0.5 * np.sin(2 * np.pi * 2640 * t)
    env = np.minimum(1, t / 0.005) * np.exp(-t * 9)
    return tone * env


ty = T["typing"]
for a, b, t0, t1 in ty["parts"]:
    for j in range(a + 1, b + 1):
        at = t0 + (j - a - 1) / (b - a) * (t1 - t0)
        place(sfx, key(), at, rng.uniform(0.08, 0.12), pan=rng.uniform(-0.2, 0.2))
place(sfx, enter_key(), ty["enter"], 0.2)
for at in (ty["click"], ty["resultClick"]):
    place(sfx, mouse_click(), at, 0.2, pan=0.15)
for at in cues["pop"]:
    place(sfx, pop(), at, 0.14)
for at in cues["scan"]:
    place(sfx, scan_beep(), at, 0.06)
# ---------------------------------------------------------------- cinematic opener sound design
OPN = T["opener"]
R0 = OPN["reveal"]


def drone(dur):
    """Sub-bass and dark pad that swells out of silence and stops at the reveal."""
    n = int(dur * SR)
    t = t_axis(n)
    sub = np.sin(2 * np.pi * 41.2 * t) + 0.5 * np.sin(2 * np.pi * 61.7 * t + 0.3)
    air = lp(rng.standard_normal(n), 380) * 0.6
    pad = sum(np.sin(2 * np.pi * fr * t + k) for k, fr in enumerate([123.5, 185.0, 246.9])) * 0.12
    env = np.clip(t / 2.2, 0, 1) ** 1.6 * (0.6 + 0.4 * np.clip((t - 2.2) / (dur - 2.2), 0, 1))
    env[-int(0.08 * SR):] *= np.linspace(1, 0, int(0.08 * SR))
    return (sub * 0.7 + air + pad) * env


def string_riser(dur):
    """Orchestral-style swell: detuned saw-like voices gliding up a fifth, plus noise."""
    n = int(dur * SR)
    t = t_axis(n)
    out = np.zeros(n)
    for base in (146.8, 220.0, 293.7):
        for det in (-0.4, 0.0, 0.5):
            fr = (base + det) * (1 + 0.5 * (t / dur) ** 2)
            ph = 2 * np.pi * np.cumsum(fr) / SR
            out += sum(np.sin(ph * h) / h for h in range(1, 6))
    out = lp(out, 3500) * 0.05 + hp(rng.standard_normal(n), 1500) * 0.15 * (t / dur) ** 3
    return out * (t / dur) ** 2.4


def shimmer_ping(fr):
    n = int(1.2 * SR)
    t = t_axis(n)
    return (np.sin(2 * np.pi * fr * t) + 0.3 * np.sin(2 * np.pi * fr * 2.01 * t)) * np.exp(-t * 4.5)


def reveal_hit():
    """Deep impact plus a bright cymbal-like bloom and a low brass-ish chord."""
    n = int(3.5 * SR)
    t = t_axis(n)
    boom = np.sin(2 * np.pi * (32 + 60 * np.exp(-t * 10)) * t) * np.exp(-t * 1.6)
    crash = hp(rng.standard_normal(n), 4000) * np.exp(-t * 2.2) * 0.22
    chord = sum(np.sin(2 * np.pi * fr * t) for fr in (73.4, 110.0, 146.8, 220.0)) * np.exp(-t * 1.1) * 0.12
    return boom + crash + chord


def light_sweep(dur=1.2):
    n = int(dur * SR)
    t = t_axis(n)
    tone = np.sin(2 * np.pi * np.cumsum(900 + 2600 * (t / dur) ** 2) / SR) * 0.15
    return (whoosh(dur) * 0.9 + tone) * np.sin(np.pi * t / dur)


place(sfx, drone(R0), 0.0, 0.55)
place(sfx, string_riser(R0 - 2.6), 2.6, 0.5)
for k in range(26):
    at = 0.6 + rng.uniform(0, R0 - 0.8)
    place(sfx, shimmer_ping(rng.choice([1760, 2093, 2349, 2637, 3136])), at, rng.uniform(0.01, 0.025), pan=rng.uniform(-0.7, 0.7))
place(sfx, reveal_hit(), R0, 0.85)
place(sfx, chime(), R0 + 0.02, 0.05)
place(sfx, light_sweep(1.2), OPN["sweep"] - 0.35, 0.3)

sfx = reverb(sfx, 1.8, 0.2, seed=3)


def write(name, x, peak_db=-1.0):
    peak = np.max(np.abs(x))
    x = x / peak * (10 ** (peak_db / 20))
    from scipy.io import wavfile

    wavfile.write(os.path.join(ROOT, "public", "audio", name), SR, (x.T * 32767).astype(np.int16))


# Normalise each stem to a fixed peak; the composition sets their relative levels.
write("music.wav", music, -1.0)
write("sfx.wav", sfx, -1.0)
print("wrote music.wav, sfx.wav")
