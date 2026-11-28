#!/usr/bin/env python3
"""R0035 byte-containment proof from in-page switch stills (tools/qa/run_r0035_native.cjs --switchStills with
--variant amp=switch,glass=switch): one page, one refined frame, one paused clock. Every variant still is compared
with the x1/a still on the SAME displayed refined frame; changed pixels are classified as inside a star patch
(11x11 around any star modulated in either still, +-6 px), inside frosted glass (prayer-row rectangles grown by the
3-sigma blur margin, 21 px), inside the Moon disc, or elsewhere. Writes a still grid (variant over |variant - x1| x8)
and a JSON summary. Usage: python tools/qa/r0035_containment.py <switch run dir> <out prefix>
"""
import json, os, sys
from PIL import Image, ImageChops, ImageDraw

d, prefix = sys.argv[1], sys.argv[2]
R = json.load(open(os.path.join(d, 'result.json'), encoding='utf-8')); ss = {s['name']: s for s in R['switchStills']}
rows = [(r[0] - 21, r[1] - 21, r[0] + r[2] + 21, r[1] + r[3] + 21) for r in R['rowRects']]; disc = R.get('discCircle')
ref = ss['x1a-t']; base = Image.open(os.path.join(d, ref['file'])).convert('RGB'); summary = {'scene': R['scene'], 'engine': R['engine'], 'reference': 'x1a-t', 'comparisons': []}
cells = []
for name in ['x1a-end', 'x2a', 'x3a', 'x4a', 'x1b', 'x1c', 'x3b', 'x3c']:
    s = ss[name]; im = Image.open(os.path.join(d, s['file'])).convert('RGB'); diff = ImageChops.difference(im, base); px = diff.load()
    stars = (s.get('eligibleStars') or []) + (ref.get('eligibleStars') or []); c = {'patch': 0, 'glass': 0, 'moon': 0, 'elsewhere': 0}; mx = {k: 0 for k in c}
    for y in range(diff.height):
        for x in range(diff.width):
            m = max(px[x, y])
            if not m: continue
            if any(abs(x - e['x']) <= 6 and abs(y - e['y']) <= 6 for e in stars): k = 'patch'
            elif disc and (x + .5 - disc['cx']) ** 2 + (y + .5 - disc['cy']) ** 2 < disc['r'] ** 2: k = 'moon'
            elif any(a <= x < b2 and b <= y < c2 for a, b, b2, c2 in rows): k = 'glass'
            else: k = 'elsewhere'
            c[k] += 1; mx[k] = max(mx[k], m)
    summary['comparisons'].append({'variant': name, 'sameRefinedFrame': s['displayedUtcMs'] == ref['displayedUtcMs'], 'changedPixels': c, 'maxCodes': mx, 'modulatedStars': s.get('eligible')})
    a = Image.new('RGB', (325, 544)); a.paste(im, (0, 14)); ImageDraw.Draw(a).text((3, 0), name, fill=(255, 230, 150))
    b = Image.new('RGB', (325, 544)); b.paste(diff.point(lambda v: min(255, v * 8)), (0, 14)); ImageDraw.Draw(b).text((3, 0), '|' + name + ' - x1a| x8', fill=(255, 230, 150))
    cells.append((a, b))
g = Image.new('RGB', (len(cells) * 329, 1088))
for i, (a, b) in enumerate(cells): g.paste(a, (i * 329, 0)); g.paste(b, (i * 329, 544))
g.save(prefix + '-containment.png'); json.dump(summary, open(prefix + '-containment.json', 'w'), indent=1)
for c in summary['comparisons']: print(c['variant'], c['sameRefinedFrame'], c['changedPixels'], c['maxCodes'])
