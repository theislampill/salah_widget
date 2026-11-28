#!/usr/bin/env python3
"""R0035 round 3: encode Chromium screencast captures losslessly with their real timestamps and analyse the
DISPLAY SIGNAL (measured display behaviour, not human perception).

For each run directory (tools/qa/run_r0035_native.cjs --screencast) this writes, next to `<out prefix>`:
  .mkv            lossless (libx264rgb, crf 0) variable-frame-rate video; each frame is held exactly until the next
                  compositor frame timestamp (no interpolation, no duplicated or dropped frames by the encoder)
  .timing.json    every frame timestamp (s), inter-frame intervals, an interval histogram, achieved rate, and the
                  page's rAF intervals with and without capture (capture overhead)
  .signal.json    per modulated star: centre-pixel series (max channel) over the capture, the number of distinct
                  centre levels outside publication steps (quantisation), the largest step at refined publications
                  vs the largest/typical step between them (same stars), and pairwise correlation of the de-meaned
                  series (synchronisation check)
Frames are deleted after encoding unless --keep. Usage: python tools/qa/r0035_encode.py <run dir> <out prefix> [--keep]
"""
import json, os, shutil, statistics, subprocess, sys
from PIL import Image

d, prefix = sys.argv[1], sys.argv[2]; keep = '--keep' in sys.argv
R = json.load(open(os.path.join(d, 'result.json'), encoding='utf-8')); S = R['screencast']; ts = S['timestamps']
x, y, w, h = [int(round(v)) for v in S['cardRect']]; sc = os.path.join(d, 'sc')
frames = [os.path.join(sc, f'f{i:05d}.png') for i in range(len(ts))]
crop = os.path.join(d, 'crop'); os.makedirs(crop, exist_ok=True)
imgs = []
for i, f in enumerate(frames):
    im = Image.open(f).convert('RGB').crop((x, y, x + w, y + h)); p = os.path.join(crop, f'c{i:05d}.png'); im.save(p); imgs.append(im)
dts = [ts[i + 1] - ts[i] for i in range(len(ts) - 1)]
with open(os.path.join(d, 'list.txt'), 'w') as fl:
    for i, p in enumerate(sorted(os.listdir(crop))):
        fl.write(f"file '{os.path.join(crop, p).replace(chr(92), '/')}'\n"); fl.write(f"duration {dts[i] if i < len(dts) else (statistics.median(dts) if dts else 0.066):.6f}\n")
    fl.write(f"file '{os.path.join(crop, sorted(os.listdir(crop))[-1]).replace(chr(92), '/')}'\n")
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', os.path.join(d, 'list.txt'), '-fps_mode', 'vfr', '-c:v', 'libx264rgb', '-crf', '0', '-preset', 'veryslow', prefix + '.mkv'], check=True)
hist = {}
for v in dts: k = f'{round(v * 1000 / 16.667)}x16.7ms'; hist[k] = hist.get(k, 0) + 1
q = lambda a, f: sorted(a)[min(len(a) - 1, int(len(a) * f))] if a else None
timing = {'engine': R['engine'], 'scene': R['scene'], 'variant': R.get('variant'), 'tree': R['root'], 'sunEl': R['info']['sunEl'], 'moonAlt': R['info']['moonAlt'],
          'frames': len(ts), 'seconds': ts[-1] - ts[0], 'achievedFps': (len(ts) - 1) / (ts[-1] - ts[0]), 'intervalMs': [round(v * 1000, 2) for v in dts], 'intervalHistogram': hist,
          'note': 'Chromium CDP screencast emits a frame only when the composited page changes; intervals are compositor timestamps, not resampled.',
          'rafDuringCaptureMs': {'p50': q(S['rafDuringCapture'], .5), 'p95': q(S['rafDuringCapture'], .95)},
          'rafWithoutCaptureMs': {'p50': q(S.get('rafWithoutCapture') or [], .5), 'p95': q(S.get('rafWithoutCapture') or [], .95)}}
json.dump(timing, open(prefix + '.timing.json', 'w'), indent=1)
# Display-signal analysis on the modulated stars of the candidate (or, for main, the candidate-equivalent bright stars).
prod = (R.get('final') or {}).get('producer') or {}; stars = prod.get('eligibleStars') or []
if not stars:
    stars = [s for s in (R.get('samples') or {}).get('anchors') or []]
px = [im.load() for im in imgs]
series = {s['id']: [max(p[int(s['x']), int(s['y'])]) for p in px] for s in stars if 0 <= int(s['x']) < w and 0 <= int(s['y']) < h}
ids = list(series)
# A refined publication moves every star at once: a transition where more than half the stars change by >= 3 codes.
pub = [i for i in range(1, len(px)) if ids and sum(1 for k in ids if abs(series[k][i] - series[k][i - 1]) >= 3) > len(ids) / 2]
sig = {'stars': len(ids), 'publicationTransitions': pub, 'perStar': []}
for k in ids:
    v = series[k]; steps = [abs(v[i] - v[i - 1]) for i in range(1, len(v))]
    pubSteps = [steps[i - 1] for i in pub]; other = [steps[i - 1] for i in range(1, len(v)) if i not in pub]
    segs = []; start = 0
    for i in pub + [len(v)]: segs.append(v[start:i]); start = i
    levels = max((len(set(sg)) for sg in segs if sg), default=0)
    sig['perStar'].append({'id': k, 'maxPublicationStep': max(pubSteps, default=0), 'maxOtherStep': max(other, default=0), 'medianOtherStep': statistics.median(other) if other else 0,
                           'distinctCentreLevelsBetweenPublications': levels, 'rangeBetweenPublications': max((max(sg) - min(sg) for sg in segs if sg), default=0)})
# synchronisation: correlation of first differences outside publications
import math
def corr(a, b):
    ma, mb = statistics.fmean(a), statistics.fmean(b); va = sum((u - ma) ** 2 for u in a); vb = sum((u - mb) ** 2 for u in b)
    return sum((u - ma) * (t - mb) for u, t in zip(a, b)) / math.sqrt(va * vb) if va and vb else None
dif = {k: [series[k][i] - series[k][i - 1] for i in range(1, len(px)) if i not in pub] for k in ids}
cs = [corr(dif[a], dif[b]) for i, a in enumerate(ids) for b in ids[i + 1:]]
cs = [c for c in cs if c is not None]
sig['pairwiseStepCorrelation'] = {'pairs': len(cs), 'maxAbs': max((abs(c) for c in cs), default=None), 'meanAbs': statistics.fmean(abs(c) for c in cs) if cs else None}
sig['series'] = {k: series[k] for k in ids[:12]}; sig['timestamps'] = ts
json.dump(sig, open(prefix + '.signal.json', 'w'), indent=1)
if not keep: shutil.rmtree(sc, ignore_errors=True); shutil.rmtree(crop, ignore_errors=True)
print(os.path.basename(prefix), timing['frames'], round(timing['achievedFps'], 1), 'stars', len(ids), 'pubs', len(pub))
