"""Write SRT and WebVTT subtitles from src/timeline.json into renders/."""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
t = json.load(open(os.path.join(ROOT, 'src', 'timeline.json')))
caps = [c for s in t['scenes'] for c in s['captions']]

def ts(x, sep):
    ms = int(round(x * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02}{sep}{ms:03}"

srt = "\n".join(f"{i}\n{ts(c['from'], ',')} --> {ts(c['to'], ',')}\n{c['text']}\n" for i, c in enumerate(caps, 1))
vtt = "WEBVTT\n\n" + "\n".join(f"{ts(c['from'], '.')} --> {ts(c['to'], '.')}\n{c['text']}\n" for c in caps)
out = os.path.join(ROOT, 'renders')
for name in ['TOP-Commercial-16x9', 'TOP-Commercial-9x16', 'TOP-Commercial-1x1']:
    open(os.path.join(out, name + '.srt'), 'w').write(srt)
    open(os.path.join(out, name + '.vtt'), 'w').write(vtt)
print(len(caps), 'captions')
