#!/usr/bin/env python3
"""R0035 Moon-opacity proof from composited card screenshots (no browser, no network).

For each run directory (tools/qa/run_r0035_native.cjs output with N card screenshots and `discCircle`):
  - inside the calendar disc (radius - 1.5 px, excluding the anti-aliased limb), the per-pixel maximum deviation
    of each frame from the per-pixel median over all frames, and the count of pixels that ever deviate > 2 codes;
  - whether any producer-eligible star (its 11x11 patch) touches the disc.
A star shining through the disc would appear as a localized, time-varying excursion inside the disc. Main runs
of the same scene give the baseline (Moon texture/detail refresh, encoder noise).
Usage: python tools/qa/r0035_moon_proof.py <run dir> [<run dir> ...] > summary.json
"""
import json, os, sys, statistics
from PIL import Image

out = []
for d in sys.argv[1:]:
    R = json.load(open(os.path.join(d, 'result.json'), encoding='utf-8'))
    c = R.get('discCircle')
    if not c or not R['frames']:
        out.append({'run': os.path.basename(d), 'error': 'no disc or frames'}); continue
    frames = [Image.open(os.path.join(d, f['file'])).convert('RGB') for f in R['frames']]
    W, H = frames[0].size; r_in = c['r'] - 1.5
    pts = [(x, y) for y in range(max(0, int(c['cy'] - c['r'])), min(H, int(c['cy'] + c['r']) + 1))
           for x in range(max(0, int(c['cx'] - c['r'])), min(W, int(c['cx'] + c['r']) + 1))
           if (x + .5 - c['cx']) ** 2 + (y + .5 - c['cy']) ** 2 < r_in * r_in]
    px = [f.load() for f in frames]
    maxdev, ever = 0, 0
    for (x, y) in pts:
        vals = [p[x, y] for p in px]
        med = tuple(statistics.median(v[k] for v in vals) for k in range(3))
        dev = max(max(abs(v[k] - med[k]) for k in range(3)) for v in vals)
        maxdev = max(maxdev, dev); ever += dev > 2
    prod = (R.get('final') or {}).get('producer') or {}
    touching = [s['id'] for s in prod.get('eligibleStars') or []
                if ((s['x'] - c['cx']) ** 2 + (s['y'] - c['cy']) ** 2) ** .5 < c['r'] + 5 * 1.415]
    out.append({'run': os.path.basename(d), 'engine': R['engine'], 'scene': R['scene'], 'frames': len(frames),
                'disc': {k: round(v, 1) if isinstance(v, float) else v for k, v in c.items()}, 'insidePixels': len(pts),
                'maxDeviationCodes': maxdev, 'pixelsEverDeviatingOver2': ever,
                'producer': {'layer': prod.get('layer'), 'active': prod.get('active'), 'eligible': prod.get('eligible')},
                'eligibleStarsTouchingDisc': touching})
print(json.dumps(out, indent=1))
