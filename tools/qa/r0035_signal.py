#!/usr/bin/env python3
"""R0035 round 3: display-signal analysis from the lossless capture (decoded from the .mkv written by
tools/qa/r0035_encode.py; RGB lossless, so the decoded frames are the captured bytes). MEASURED DISPLAY BEHAVIOUR,
not human perception.

Refined publications are identified from the page itself: a transition where more than 150 pixels change OUTSIDE
every star patch (sky re-render), which twinkle cannot cause (its writes are confined to patches; containment proof).
Per modulated star: largest centre-pixel step at publications vs between them, the typical between-publication step,
distinct centre levels between publications (quantisation), and the pairwise correlation of between-publication
steps (synchronisation). Usage: python tools/qa/r0035_signal.py <run dir> <capture prefix>
"""
import json, math, os, shutil, statistics, subprocess, sys, tempfile
from PIL import Image, ImageChops

d, prefix = sys.argv[1], sys.argv[2]
R = json.load(open(os.path.join(d, 'result.json'), encoding='utf-8')); T = json.load(open(prefix + '.timing.json'))
tmp = tempfile.mkdtemp(prefix='r35sig')
try:
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', prefix + '.mkv', '-fps_mode', 'passthrough', os.path.join(tmp, 'f%05d.png')], check=True)
    files = sorted(os.listdir(tmp)); imgs = [Image.open(os.path.join(tmp, f)).convert('RGB') for f in files]
finally:
    pass
stars = ((R.get('final') or {}).get('producer') or {}).get('eligibleStars') or []
ref = os.environ.get('R35_STARS')  # main runs: use the candidate's star list from the same scene
if not stars and ref: stars = ((json.load(open(ref, encoding='utf-8')).get('final') or {}).get('producer') or {}).get('eligibleStars') or []
seen = set(); stars = [s for s in stars if not (s['id'] in seen or seen.add(s['id']))]
W, H = imgs[0].size; inpatch = lambda xx, yy: any(abs(xx - s['x']) <= 6 and abs(yy - s['y']) <= 6 for s in stars)
mask = Image.new('L', (W, H), 255); mp = mask.load()
for yy in range(H):
    for xx in range(W):
        if inpatch(xx, yy): mp[xx, yy] = 0
pub = []
for i in range(1, len(imgs)):
    dimg = ImageChops.difference(imgs[i], imgs[i - 1]).convert('L').point(lambda v: 255 if v else 0)
    out = ImageChops.multiply(dimg, mask); n = sum(1 for v in out.getdata() if v)
    if n > 150: pub.append(i)
px = [im.load() for im in imgs]
series = {s['id']: [max(p[int(s['x']), int(s['y'])]) for p in px] for s in stars if 0 <= int(s['x']) < W and 0 <= int(s['y']) < H}
ids = list(series); per = []
for k in ids:
    v = series[k]; st = [abs(v[i] - v[i - 1]) for i in range(1, len(v))]
    ps = [st[i - 1] for i in pub]; os_ = [st[i - 1] for i in range(1, len(v)) if i not in pub]
    segs, start = [], 0
    for i in pub + [len(v)]: segs.append(v[start:i]); start = i
    per.append({'id': k, 'maxPublicationStep': max(ps, default=None), 'maxStepBetween': max(os_, default=0), 'medianStepBetween': statistics.median(os_) if os_ else 0,
                'distinctLevelsBetween': max((len(set(sg)) for sg in segs if sg), default=0), 'rangeBetween': max((max(sg) - min(sg) for sg in segs if sg), default=0)})
def corr(a, b):
    ma, mb = statistics.fmean(a), statistics.fmean(b); va = sum((u - ma) ** 2 for u in a); vb = sum((u - mb) ** 2 for u in b)
    return sum((u - ma) * (t - mb) for u, t in zip(a, b)) / math.sqrt(va * vb) if va and vb else None
dif = {k: [series[k][i] - series[k][i - 1] for i in range(1, len(px)) if i not in pub] for k in ids}
cs = [c for c in (corr(dif[a], dif[b]) for i, a in enumerate(ids) for b in ids[i + 1:]) if c is not None]
agg = lambda key: statistics.median([p[key] for p in per if p[key] is not None]) if per else None
out = {'scene': R['scene'], 'variant': R.get('variant'), 'tree': R['root'], 'frames': len(imgs), 'publications': pub, 'stars': len(ids),
       'medianOverStars': {k: agg(k) for k in ('maxPublicationStep', 'maxStepBetween', 'medianStepBetween', 'distinctLevelsBetween', 'rangeBetween')},
       'pairwiseStepCorrelation': {'pairs': len(cs), 'maxAbs': max((abs(c) for c in cs), default=None), 'meanAbs': statistics.fmean(abs(c) for c in cs) if cs else None},
       'perStar': per, 'series': {k: series[k] for k in ids[:12]}, 'timestamps': [t for t in json.load(open(prefix + '.timing.json'))['intervalMs']]}
json.dump(out, open(prefix + '.signal.json', 'w'), indent=1); shutil.rmtree(tmp, ignore_errors=True)
print(os.path.basename(prefix), 'frames', len(imgs), 'pubs', len(pub), 'stars', len(ids), out['medianOverStars'], 'corr', out['pairwiseStepCorrelation']['maxAbs'])
