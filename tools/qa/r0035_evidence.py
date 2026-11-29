#!/usr/bin/env python3
"""R0035 evidence assembly from tools/qa/run_r0035_native.cjs outputs (no browser, no network).

For one engine/scene pair (candidate and main run directories) writes:
  <prefix>-series.png   centre-pixel luminance of each anchor star over the sampling window, candidate vs main
  <prefix>-zoom.gif     4x nearest-neighbour crops (33x33 px) around each anchor from the card screenshots,
                        candidate (top) above main (bottom), at the screenshot cadence
  <prefix>-sheet.png    contact sheet of 8 zoom frames
  <prefix>-card.gif     the full candidate card at the screenshot cadence (optional, --card)
  <prefix>-stats.json   per-anchor statistics (rms and peak-to-peak of the centre luminance, relative to mean)
Usage: python tools/qa/r0035_evidence.py --cand <dir> --main <dir> --prefix <out path prefix> [--card]
"""
import argparse, json, os, statistics
from PIL import Image, ImageDraw
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

ap = argparse.ArgumentParser(); ap.add_argument('--cand', required=True); ap.add_argument('--main'); ap.add_argument('--prefix', required=True); ap.add_argument('--card', action='store_true')
a = ap.parse_args()
def load(d): return json.load(open(os.path.join(d, 'result.json'), encoding='utf-8')) if d else None
C, M = load(a.cand), load(a.main)
lum = lambda r, g, b: .2126 * r + .7152 * g + .0722 * b
def series(R):
    t = [row['t'] / 1000 for row in R['samples']['series']]
    return t, [[lum(*row['a'][i][1:]) for row in R['samples']['series']] for i in range(len(R['samples']['anchors']))]
stats = {'engine': C['engine'], 'scene': C['scene'], 'anchors': []}
fig, axes = plt.subplots(len(C['samples']['anchors']) or 1, 1, figsize=(7, 1.9 * max(1, len(C['samples']['anchors']))), squeeze=False)
tc, yc = series(C); tm, ym = series(M) if M else ([], [])
for i, an in enumerate(C['samples']['anchors']):
    ax = axes[i][0]; ax.plot(tc, yc[i], lw=.9, color='#1f6fb5', label='candidate')
    rec = {'id': an['id'], 'vmag': an['vmag'], 'altDeg': round(an['altDeg'], 1)}
    for tag, y in (('candidate', yc[i]), ('main', ym[i] if M and i < len(ym) else None)):
        if not y: continue
        mu = statistics.fmean(y); sd = statistics.pstdev(y)
        rec[tag] = {'meanCentreLuma': round(mu, 1), 'rmsRel': round(sd / mu, 4) if mu else None, 'p2pRel': round((max(y) - min(y)) / mu, 4) if mu else None,
                    'meanAbsStepCodes': round(statistics.fmean(abs(y[k + 1] - y[k]) for k in range(len(y) - 1)), 2)}
    if M and i < len(ym): ax.plot(tm, ym[i], lw=.9, color='#999999', label='main')
    ax.set_ylabel('luma code', fontsize=7); ax.tick_params(labelsize=7)
    ax.set_title(f"{an['id']}  V={an['vmag']}  alt={an['altDeg']:.1f} deg", fontsize=8, loc='left')
    if i == 0: ax.legend(fontsize=7, loc='upper right')
    stats['anchors'].append(rec)
axes[-1][0].set_xlabel('seconds (in-page samples, ~20 Hz)', fontsize=7)
fig.suptitle(f"R0035 {C['engine']} {C['scene']}: anchor centre luminance", fontsize=9); fig.tight_layout(); fig.savefig(a.prefix + '-series.png', dpi=110); plt.close(fig)

def frames(R, d): return [Image.open(os.path.join(d, f['file'])).convert('RGB') for f in R['frames']]
fc = frames(C, a.cand); fm = frames(M, a.main) if M else []
anchors = C['samples']['anchors']; S, Z = 33, 4
def strip(img):
    out = Image.new('RGB', (len(anchors) * (S * Z + 6), S * Z), (24, 24, 24))
    for i, an in enumerate(anchors):
        x, y = round(an['x']), round(an['y']); crop = img.crop((x - S // 2, y - S // 2, x + S // 2 + 1, y + S // 2 + 1)).resize((S * Z, S * Z), Image.NEAREST)
        out.paste(crop, (i * (S * Z + 6), 0))
    return out
zoom = []
for k in range(min(len(fc), len(fm) if fm else len(fc))):
    top = strip(fc[k]); h = top.height * (2 if fm else 1) + (16 if fm else 8)
    im = Image.new('RGB', (top.width, h), (12, 12, 12)); im.paste(top, (0, 8)); dr = ImageDraw.Draw(im); dr.text((2, -2), 'candidate', fill=(150, 200, 255))
    if fm: im.paste(strip(fm[k]), (0, top.height + 16)); dr.text((2, top.height + 6), 'main', fill=(200, 200, 200))
    zoom.append(im)
if zoom:
    ms = max(50, int((C['frames'][-1]['at'] - C['frames'][0]['at']) / max(1, len(C['frames']) - 1)))
    zoom[0].save(a.prefix + '-zoom.gif', save_all=True, append_images=zoom[1:], duration=ms, loop=0)
    sheet = Image.new('RGB', (zoom[0].width * 2 + 6, zoom[0].height * 4 + 18), (0, 0, 0))
    for j, k in enumerate([round(i * (len(zoom) - 1) / 7) for i in range(8)]): sheet.paste(zoom[k], ((j % 2) * (zoom[0].width + 6), (j // 2) * (zoom[0].height + 6)))
    sheet.save(a.prefix + '-sheet.png'); stats['zoomFrames'] = len(zoom); stats['frameMs'] = ms
if a.card and fc:
    q = [f.quantize(colors=255, method=Image.MEDIANCUT, dither=Image.NONE) for f in fc]
    q[0].save(a.prefix + '-card.gif', save_all=True, append_images=q[1:], duration=stats.get('frameMs', 250), loop=0)
json.dump(stats, open(a.prefix + '-stats.json', 'w'), indent=1)
print(json.dumps(stats))

# ---- owner clips: native-size side by side (candidate | main) and a 2x crop of the densest eligible region ----
if M and fc and fm:
    n = min(len(fc), len(fm)); ms = stats.get('frameMs', 100)
    side = []
    for k in range(n):
        im = Image.new('RGB', (fc[0].width * 2 + 6, fc[0].height), (0, 0, 0)); im.paste(fc[k], (0, 0)); im.paste(fm[k], (fc[0].width + 6, 0))
        d = ImageDraw.Draw(im); d.text((4, fc[0].height - 12), 'R0035 candidate', fill=(255, 220, 120)); d.text((fc[0].width + 10, fc[0].height - 12), 'main', fill=(200, 200, 200)); side.append(im)
    q = [f.quantize(colors=255, method=Image.MEDIANCUT, dither=Image.NONE) for f in side]
    q[0].save(a.prefix + '-side.gif', save_all=True, append_images=q[1:], duration=ms, loop=0)
    elig = ((C.get('final') or {}).get('producer') or {}).get('eligibleStars') or []
    best = max(((x, y) for x in range(0, 326 - 140, 10) for y in range(0, 531 - 140, 10)),
               key=lambda p: sum(1 for s in elig if p[0] <= s['x'] < p[0] + 140 and p[1] <= s['y'] < p[1] + 140), default=(0, 0))
    box = (best[0], best[1], best[0] + 140, best[1] + 140); crop = []
    for k in range(n):
        im = Image.new('RGB', (280 * 2 + 6, 280), (0, 0, 0)); im.paste(fc[k].crop(box).resize((280, 280), Image.NEAREST), (0, 0)); im.paste(fm[k].crop(box).resize((280, 280), Image.NEAREST), (286, 0))
        d = ImageDraw.Draw(im); d.text((4, 2), 'candidate 2x', fill=(255, 220, 120)); d.text((290, 2), 'main 2x', fill=(200, 200, 200)); crop.append(im)
    q = [f.quantize(colors=255, method=Image.MEDIANCUT, dither=Image.NONE) for f in crop]
    q[0].save(a.prefix + '-crop2x.gif', save_all=True, append_images=q[1:], duration=ms, loop=0)
    stats['clip'] = {'frames': n, 'frameMs': ms, 'crop2xBox': box, 'eligibleInCrop': sum(1 for s in elig if box[0] <= s['x'] < box[2] and box[1] <= s['y'] < box[3])}
    json.dump(stats, open(a.prefix + '-stats.json', 'w'), indent=1)
