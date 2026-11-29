#!/usr/bin/env python3
"""R0035 owner comparison set from stepped runs of tools/qa/run_r0035_native.cjs (no browser, no network).

Input: one directory per run named `<tree>-<scene>-<tag>` (tags: main, v1a..v4a = amplitude x1..x4 with glass
treatment a; v1b/v1c/v3b/v3c = glass treatment b/c at x1/x3), each with `step-NNN.png` card frames taken at the
same simulated instants (clock paused at one absolute time, advanced 100 ms per step) and `result.json`.
Writes per scene: amplitude grid clip, glass grid clip, 3x crop clip, 5-star time-series plot, still diff grid,
and a JSON with per-variant statistics (rms model, cap engagement, peak-to-peak codes on the 10 brightest planned
stars, legibility contrast of every prayer row, changed-pixel containment).
Usage: python tools/qa/r0035_variants.py <runs dir> <out dir> <scene> [<scene> ...]
"""
import json, math, os, sys
from PIL import Image, ImageDraw, ImageChops
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

args = sys.argv[1:]; RT = None
if '--rt' in args: i = args.index('--rt'); RT = args[i + 1]; del args[i:i + 2]
runs, out = args[0], args[1]; os.makedirs(out, exist_ok=True)
AMP = ['main', 'v1a', 'v2a', 'v3a', 'v4a']; GLASS = ['v1a', 'v1b', 'v1c', 'v3a', 'v3b', 'v3c']
LABEL = {'main': 'main (no producer)', 'v1a': 'x1 glass a (built)', 'v2a': 'x2 glass a', 'v3a': 'x3 glass a', 'v4a': 'x4 glass a',
         'v1b': 'x1 glass b', 'v1c': 'x1 glass c', 'v3b': 'x3 glass b', 'v3c': 'x3 glass c'}
K = {'v1a': 1, 'v2a': 2, 'v3a': 3, 'v4a': 4, 'v1b': 1, 'v1c': 1, 'v3b': 3, 'v3c': 3, 'main': 0}
DEG = math.pi / 180
def airmass(h): return 1 / (math.sin(h * DEG) + .50572 * (h + 6.07995) ** -1.6364)
def rms1(h): return 0 if h <= 0 else .10 * math.tanh(.02 * airmass(min(90, h)) ** (7 / 6) / .10)
lum = lambda p: .2126 * p[0] + .7152 * p[1] + .0722 * p[2]
def srgb_lin(c):
    c = c / 255; return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
def rel_l(p): return .2126 * srgb_lin(p[0]) + .7152 * srgb_lin(p[1]) + .0722 * srgb_lin(p[2])

def load(scene, tag, rt=False):
    # rt=True: REAL-TIME card screenshots (frame-NNN.png, about 9-10 per second); else the stepped frames.
    tree = 'main' if tag == 'main' else 'cand'
    d = os.path.join(RT if rt else runs, f'{tree}-{scene}-{tag}')
    R = json.load(open(os.path.join(d, 'result.json'), encoding='utf-8'))
    frames = [os.path.join(d, f['file']) for f in R['frames']] if rt else [os.path.join(d, f'step-{k:03d}.png') for k in range(len(R['stepped']))]
    return R, frames

def label(im, text):
    d = ImageDraw.Draw(im); d.rectangle((0, 0, im.width, 12), fill=(0, 0, 0)); d.text((3, 0), text, fill=(255, 230, 150)); return im

def grid(tags, scene, n, cols, name, rt=False):
    data = {t: load(scene, t, rt) for t in tags}; n = min(n, *(len(v[1]) for v in data.values())); W, H = 325, 530; rows = math.ceil(len(tags) / cols); clip = []
    for k in range(n):
        im = Image.new('RGB', (cols * (W + 4), rows * (H + 14)), (0, 0, 0))
        for i, t in enumerate(tags):
            f = Image.open(data[t][1][k]).convert('RGB'); cell = Image.new('RGB', (W, H + 14), (0, 0, 0)); cell.paste(f, (0, 14)); label(cell, LABEL[t])
            im.paste(cell, ((i % cols) * (W + 4), (i // cols) * (H + 14)))
        clip.append(im.quantize(colors=255, method=Image.MEDIANCUT, dither=Image.NONE))
    clip[0].save(os.path.join(out, name), save_all=True, append_images=clip[1:], duration=100, loop=0)

def stats_for(scene):
    S = {'scene': scene, 'variants': {}}
    base_R, base_f = load(scene, 'v1a')
    # The 10 brightest planned stars (glass c plans every bright star, so its list is the complete in-card set).
    allstars = sorted((load(scene, 'v1c')[0]['final']['producer'] or {}).get('eligibleStars') or [], key=lambda s: s['vmag'])[:10]
    glass_rects = [tuple(r) for r in base_R.get('rowRects') or []]
    for tag in AMP + ['v1b', 'v1c', 'v3b', 'v3c']:
        R, fr = load(scene, tag); imgs = [Image.open(p).convert('RGB') for p in fr]
        k = K[tag]; v = {'label': LABEL[tag]}
        if k:
            v['rmsZenith'] = round(k * rms1(90), 4); v['rmsAt10deg'] = round(k * rms1(10), 4); v['rmsHorizon(1deg)'] = round(k * rms1(1), 4)
            v['peakFactorBound'] = round(k * .10 * 2 * math.sqrt(2), 4)
            cap_alt = next((h / 2 for h in range(180, 0, -1) if k * rms1(h / 2) * 2 * math.sqrt(2) > .3), None)
            v['capEngagesBelowAltDeg'] = cap_alt
        p2p = []
        for s in allstars:
            x, y = int(s['x']), int(s['y'])
            vals = [max(im.getpixel((x, y))) for im in imgs]
            p2p.append({'id': s['id'], 'vmag': s['vmag'], 'altDeg': round(s['altDeg'], 1), 'underGlassRow': any(r[0] <= s['x'] < r[0] + r[2] and r[1] <= s['y'] < r[1] + r[3] for r in glass_rects),
                        'p2pCodes': max(vals) - min(vals)})
        v['brightest10'] = p2p
        import numpy as np
        lin = lambda a: np.where(a <= 10.31475, a / 255 / 12.92, ((a / 255 + .055) / 1.055) ** 2.4)
        arrs = [np.asarray(im, dtype=np.float64) for im in imgs]; rows = []
        for r in glass_rects:
            x0, y0, x1, y1 = (int(round(c)) for c in (r[0] + 4, r[1] + 3, r[0] + r[2] - 4, r[1] + r[3] - 3)); cr = []
            for a in arrs:
                L = (.2126 * lin(a[y0:y1, x0:x1, 0]) + .7152 * lin(a[y0:y1, x0:x1, 1]) + .0722 * lin(a[y0:y1, x0:x1, 2])).ravel()
                lo, hi = np.percentile(L, 5), np.percentile(L, 98); cr.append((hi + .05) / (lo + .05))
            rows.append({'row': [round(c) for c in r], 'contrastMin': round(min(cr), 3), 'contrastMax': round(max(cr), 3)})
        v['prayerRowContrast'] = rows
        # Byte containment is proven separately from settled in-page switch stills (same page, frame and clock).
        S['variants'][tag] = v
    return S, allstars

for scene in args[2:]:
    grid(AMP, scene, 60, 5, f'r0035-{scene}-stepped-amplitude-grid.gif')
    grid(GLASS, scene, 60, 3, f'r0035-{scene}-stepped-glass-grid.gif')
    if RT:
        grid(AMP, scene, 80, 5, f'r0035-{scene}-realtime-amplitude-grid.gif', True)
        grid(GLASS, scene, 80, 3, f'r0035-{scene}-realtime-glass-grid.gif', True)
    # 3x crop of the densest region of planned stars (same box for every variant).
    R1, _ = load(scene, 'v1c'); el = (R1['final']['producer'] or {}).get('eligibleStars') or []
    bx = max(((x, y) for x in range(0, 326 - 100, 5) for y in range(0, 531 - 100, 5)), key=lambda p: sum(1 for s in el if p[0] <= s['x'] < p[0] + 100 and p[1] <= s['y'] < p[1] + 100))
    box = (bx[0], bx[1], bx[0] + 100, bx[1] + 100); tags = AMP + ['v1c']; data = {t: load(scene, t)[1] for t in tags}; clip = []
    for k in range(60):
        im = Image.new('RGB', (len(tags) * 304, 314), (0, 0, 0))
        for i, t in enumerate(tags):
            c = Image.open(data[t][k]).convert('RGB').crop(box).resize((300, 300), Image.NEAREST); cell = Image.new('RGB', (300, 314)); cell.paste(c, (0, 14)); label(cell, LABEL[t] + ' 3x'); im.paste(cell, (i * 304, 0))
        clip.append(im.quantize(colors=255, method=Image.MEDIANCUT, dither=Image.NONE))
    clip[0].save(os.path.join(out, f'r0035-{scene}-stepped-crop3x.gif'), save_all=True, append_images=clip[1:], duration=100, loop=0)
    if RT:
        data = {t: load(scene, t, True)[1] for t in tags}; n = min(80, *(len(v) for v in data.values())); clip = []
        for k in range(n):
            im = Image.new('RGB', (len(tags) * 304, 314), (0, 0, 0))
            for i, t in enumerate(tags):
                c = Image.open(data[t][k]).convert('RGB').crop(box).resize((300, 300), Image.NEAREST); cell = Image.new('RGB', (300, 314)); cell.paste(c, (0, 14)); label(cell, LABEL[t] + ' 3x'); im.paste(cell, (i * 304, 0))
            clip.append(im.quantize(colors=255, method=Image.MEDIANCUT, dither=Image.NONE))
        clip[0].save(os.path.join(out, f'r0035-{scene}-realtime-crop3x.gif'), save_all=True, append_images=clip[1:], duration=100, loop=0)
    S, allstars = stats_for(scene); S['crop3xBox'] = box
    # 5-star time series (centre pixel luminance from the in-canvas stepped samples).
    Rm = load(scene, 'main')[0]; anchors = Rm['samples']['anchors']
    fig, axes = plt.subplots(len(anchors), 1, figsize=(8, 1.7 * len(anchors)), squeeze=False)
    for i, a in enumerate(anchors):
        ax = axes[i][0]
        for t, col in zip(['main', 'v1a', 'v2a', 'v3a', 'v4a', 'v1c'], ['#888888', '#1f6fb5', '#2ca02c', '#ff7f0e', '#d62728', '#9467bd']):
            R = load(scene, t)[0]; idx = [s['id'] for s in R['samples']['anchors']].index(a['id']) if a['id'] in [s['id'] for s in R['samples']['anchors']] else None
            if idx is None: continue
            ax.plot([k / 10 for k in range(len(R['stepped']))], [lum(r['a'][idx][:3]) for r in R['stepped']], lw=.8, color=col, label=LABEL[t])
        ax.set_title(f"{a['id']}  V={a['vmag']}  alt={a['altDeg']:.1f} deg", fontsize=8, loc='left'); ax.tick_params(labelsize=7)
        if i == 0: ax.legend(fontsize=6, ncol=3, loc='upper right')
    axes[-1][0].set_xlabel('simulated seconds (clock paused at one instant, 100 ms steps; identical for every variant)', fontsize=7)
    fig.tight_layout(); fig.savefig(os.path.join(out, f'r0035-{scene}-series.png'), dpi=100); plt.close(fig)
    # Still diff grid: frame 30 of each variant and |variant - x1| amplified x8.
    base = Image.open(load(scene, 'v1a')[1][30]).convert('RGB'); tags2 = ['v2a', 'v3a', 'v4a', 'v1b', 'v1c']; im = Image.new('RGB', (len(tags2) * 329, 2 * 544), (0, 0, 0))
    for i, t in enumerate(tags2):
        f = Image.open(load(scene, t)[1][30]).convert('RGB'); d = ImageChops.difference(f, base).point(lambda v: min(255, v * 8))
        c1 = Image.new('RGB', (325, 544)); c1.paste(f, (0, 14)); label(c1, LABEL[t]); c2 = Image.new('RGB', (325, 544)); c2.paste(d, (0, 14)); label(c2, '|' + t + ' - x1| x8')
        im.paste(c1, (i * 329, 0)); im.paste(c2, (i * 329, 544))
    im.save(os.path.join(out, f'r0035-{scene}-diff-still.png'))
    json.dump(S, open(os.path.join(out, f'r0035-{scene}-variants.json'), 'w'), indent=1)
    print(scene, 'done')
