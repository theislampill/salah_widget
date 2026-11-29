#!/usr/bin/env python3
"""R0035 round 3: per-animation-frame display signal of the sky canvas (tools/qa/run_r0035_native.cjs --rafSeries).
MEASURED DISPLAY BEHAVIOUR (canvas bytes before the glass compositor), not human perception.

Per star (same ids across runs where they overlap): refined-publication steps (frames where presentationDraws
changed) versus steps between publications; distinct centre levels and range between publications (8-bit
quantisation); band power of the between-publication signal (<0.6, 0.6-4, >4 Hz); pairwise correlation (zero lag
and the maximum over +-1 s) as the synchronisation check; rAF interval statistics during the readback (overhead).
Usage: python tools/qa/r0035_series.py <out prefix> <run dir> [<run dir> ...]
"""
import json, math, os, statistics, sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

prefix = sys.argv[1]; runs = sys.argv[2:]; report = {'note': 'canvas-level display signal; not a perception measurement', 'runs': []}
fig, axes = plt.subplots(4, 1, figsize=(9, 10)); colours = ['#888888', '#1f6fb5', '#d62728', '#2ca02c', '#9467bd']
for ri, d in enumerate(runs):
    R = json.load(open(os.path.join(d, 'result.json'), encoding='utf-8')); S = R['rafSeries']; t = np.array(S['t']) / 1000; draws = S['draws']
    pub = [i for i in range(1, len(draws)) if draws[i] != draws[i - 1]]
    label = (R['root'] + ' ' + (R.get('variant') and f"amp={R['variant']['amp']} glass={R['variant']['glass']}" or '')).strip()
    dt = np.diff(t) * 1000; rr = {'run': os.path.basename(d), 'label': label, 'scene': R['scene'], 'frames': len(t), 'rafMs': {'p50': float(np.percentile(dt, 50)), 'p95': float(np.percentile(dt, 95))}, 'publications': len(pub), 'stars': []}
    seg_bounds = [0] + pub + [len(t)]; bandsum = np.zeros(3); detr = {}
    for si, s in enumerate(S['stars']):
        c = np.array(S['c'][si], dtype=float)
        pubsteps = [abs(c[i] - c[i - 1]) for i in pub]; other = [abs(c[i] - c[i - 1]) for i in range(1, len(c)) if i not in pub]
        x = c.copy()
        for a, b in zip(seg_bounds, seg_bounds[1:]): x[a:b] -= x[a:b].mean() if b > a else 0
        detr[s['id']] = x
        levels = max(len(set(c[a:b])) for a, b in zip(seg_bounds, seg_bounds[1:]) if b > a)
        # band power (uniform resampling at 60 Hz)
        tu = np.arange(t[0], t[-1], 1 / 60); xu = np.interp(tu, t, x); P = np.abs(np.fft.rfft(xu - xu.mean())) ** 2; f = np.fft.rfftfreq(len(xu), 1 / 60)
        tot = P[1:].sum() or 1; b = [P[(f > 0) & (f < .6)].sum() / tot, P[(f >= .6) & (f <= 4)].sum() / tot, P[f > 4].sum() / tot]
        if x.std() > 0: bandsum += np.array(b)
        rr['stars'].append({'id': s['id'], 'vmag': s['vmag'], 'altDeg': round(s['altDeg'], 1), 'maxPublicationStep': max(pubsteps, default=None), 'maxStepBetween': max(other, default=0),
                            'medianStepBetween': float(np.median(other)) if other else 0, 'rmsBetweenCodes': float(x.std()), 'distinctLevelsBetween': int(levels),
                            'bandPowerFraction': {'lt0.6Hz': round(b[0], 3), '0.6-4Hz': round(b[1], 3), 'gt4Hz': round(b[2], 3)}})
    ids = [k for k in detr if detr[k].std() > 0]; zero, best = [], []
    for i, a in enumerate(ids):
        for bb in ids[i + 1:]:
            u, v = detr[a], detr[bb]; zero.append(float(np.corrcoef(u, v)[0, 1]))
            m = max(abs(float(np.corrcoef(u[L:], v[:len(v) - L])[0, 1])) for L in range(0, 61, 3)) if len(u) > 70 else None
            if m is not None: best.append(m)
    rr['pairwiseCorrelation'] = {'starsWithSignal': len(ids), 'zeroLagMaxAbs': max((abs(z) for z in zero), default=None), 'zeroLagMeanAbs': statistics.fmean(abs(z) for z in zero) if zero else None, 'maxOverLag1s': max(best, default=None)}
    rr['meanBandPowerFraction'] = (bandsum / max(1, len(ids))).round(3).tolist()
    report['runs'].append(rr)
    for k, s in enumerate(S['stars'][:3]):
        axes[k].plot(t, S['c'][k], lw=.7, color=colours[ri % 5], label=label)
        for i in pub: axes[k].axvline(t[i], color=colours[ri % 5], lw=.3, ls=':')
        axes[k].set_title(f"{s['id']} V={s['vmag']} alt={s['altDeg']:.0f} deg (dotted: refined publications)", fontsize=8, loc='left')
    if ids:
        x = detr[ids[0]]; tu = np.arange(t[0], t[-1], 1 / 60); xu = np.interp(tu, t, x); P = np.abs(np.fft.rfft(xu - xu.mean())) ** 2; f = np.fft.rfftfreq(len(xu), 1 / 60)
        axes[3].semilogy(f[1:], P[1:] + 1e-9, lw=.6, color=colours[ri % 5], label=label)
for a in axes[:3]: a.legend(fontsize=6); a.set_ylabel('centre code', fontsize=7); a.tick_params(labelsize=7)
axes[3].set_xlabel('Hz (display signal of the first modulated star, between publications)', fontsize=7); axes[3].legend(fontsize=6); axes[3].set_xlim(0, 30)
fig.tight_layout(); fig.savefig(prefix + '.png', dpi=100); json.dump(report, open(prefix + '.json', 'w'), indent=1)
for r in report['runs']:
    st = r['stars']; med = lambda k: statistics.median([s[k] for s in st if s[k] is not None]) if st else None
    print(r['label'], 'pubs', r['publications'], 'raf', round(r['rafMs']['p50'], 1), round(r['rafMs']['p95'], 1), 'pubStep med', med('maxPublicationStep'), 'stepBetween max med', med('maxStepBetween'), 'rms', round(med('rmsBetweenCodes'), 2), 'levels med', med('distinctLevelsBetween'), 'bands', r['meanBandPowerFraction'], 'corr', r['pairwiseCorrelation'])
