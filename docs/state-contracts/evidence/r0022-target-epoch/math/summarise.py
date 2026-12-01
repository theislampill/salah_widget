"""Validate completed cadence receipts and reconstruct all seven scoped rows.

Reads synchronous full-run JSONL receipts in this directory. No partial line,
missing completion record, duplicate UTC or missing predecessor is accepted.
Overlapping historical windows are derived from shared contiguous runs.
"""
from datetime import datetime
import json
import os
from pathlib import Path

HERE = Path(os.environ.get('EVIDENCE_RESULTS_ROOT', Path(__file__).resolve().parent))
RUNS = {
    'sep-preview21-all.jsonl': (104, 21, '2026-09-02T10:00:00.000Z', 1, 'preview'),
    'april-preview21-all.jsonl': (51, 21, '2026-04-24T00:28:00.000Z', 1, 'preview'),
    'april-exit21.jsonl': (66, 21, '2026-04-24T00:56:00.000Z', 1, 'preview'),
    'sep-refined4.jsonl': (91, 4, '2026-09-02T10:28:00.000Z', 2, 'refined'),
    'april-refined4.jsonl': (31, 4, '2026-04-24T00:36:00.000Z', 2, 'refined'),
}
WINDOWS = (
    ('sep-preview21', 'sep-preview21-all.jsonl', 0, 46),
    ('sep-focus21', 'sep-preview21-all.jsonl', 45, 59),
    ('april-preview21', 'april-preview21-all.jsonl', 0, 46),
    ('april-focus21', 'april-preview21-all.jsonl', 25, 26),
    ('april-exit21', 'april-exit21.jsonl', 0, 66),
    ('sep-refined4', 'sep-refined4.jsonl', 0, 91),
    ('april-refined4', 'april-refined4.jsonl', 0, 31),
)


def read(name):
    return [json.loads(line) for line in (HERE / name).read_text().splitlines()]


def epoch(iso):
    return datetime.fromisoformat(iso.replace('Z', '+00:00')).timestamp()


runs = {}
for name, (count, sec, start, dpr, tier) in RUNS.items():
    records = read(name)
    assert records[-1].get('kind') == 'summary', (name, 'completion missing')
    frames = [r for r in records if 'n' in r]
    assert len(frames) == count, (name, len(frames), count)
    assert len(records) == count + 1, (name, 'extra records')
    assert frames[0]['t'] == start, (name, frames[0]['t'])
    for i, r in enumerate(frames):
        assert r['n'] == i and r['sec'] == sec and r['dpr'] == dpr and r['tier'] == tier, (name, i)
        assert epoch(r['t']) == epoch(start) + i * sec, (name, 'UTC', i)
        if i:
            assert r['from'] == frames[i - 1]['t'], (name, 'predecessor', i)
            assert r['beforeFactor'] == frames[i - 1]['factor'], (name, 'factor predecessor', i)
            assert 'current' in r and 'main' in r and 'stepExcess' in r, (name, 'pair missing', i)
    runs[name] = frames

windows = []
for label, name, begin, count in WINDOWS:
    frames = runs[name][begin:begin + count]
    assert len(frames) == count
    pairs = frames[1:]
    result = {'window': label, 'file': name, 'sourceFirstIndex': begin,
              'frames': count, 'pairs': len(pairs), 'start': frames[0]['t'],
              'end': frames[-1]['t'], 'sec': frames[0]['sec'],
              'dpr': frames[0]['dpr'], 'tier': frames[0]['tier'],
              'outsideRadius': frames[0]['outsideRadius'],
              'nominalOutsideRadius': frames[0]['nominalOutsideRadius']}
    for who in ('current', 'main'):
        result[who] = {}
        for region, field, key, witness in (
            ('covered', 'inside', 'max', 'witness'),
            ('interior', 'inside', 'interiorMax', 'interiorWitness'),
            ('outside', 'outside', 'max', 'witness'),
            ('outsideNominal', 'outsideNominal', 'max', 'witness')):
            r = max(pairs, key=lambda r: r[who][field][key])
            result[who][region] = {'max': r[who][field][key], 'from': r['from'],
                                   'to': r['t'], 'witness': r[who][field][witness]}
    result['stepExcess'] = {}
    for region in ('covered', 'interior', 'outside', 'outsideNominal'):
        def value(r):
            return r['stepExcess'][region] if region in ('outside', 'outsideNominal') else r['stepExcess']['inside'][region]
        pixel = max(pairs, key=lambda r: value(r)['maxPixelExcess'])
        channel = max(pairs, key=lambda r: value(r)['maxChannelExcess'])
        result['stepExcess'][region] = {
            'maxPixelExcess': value(pixel)['maxPixelExcess'], 'from': pixel['from'], 'to': pixel['t'],
            'pixelWitness': value(pixel)['pixelWitness'],
            'maxChannelExcess': value(channel)['maxChannelExcess'],
            'channelFrom': channel['from'], 'channelTo': channel['t'],
            'channelWitness': value(channel)['channelWitness']}
    windows.append(result)

fixed = read('fixed-identity.jsonl')
assert fixed[-1] == {'kind': 'summary', 'cases': 24, 'failed': 0}
assert len(fixed) == 25
for r in fixed[:-1]:
    assert r['difference']['channels'] == 0 and r['difference']['nonfinite'] == 0
    assert (r.get('moonPatch') or {}).get('channels', 0) == 0
    assert r.get('geometryIdentical', True)

startup_refresh = None
if (HERE / 'fixed-startup-final-refresh.jsonl').exists():
    startup_refresh = read('fixed-startup-final-refresh.jsonl')
    assert startup_refresh[-1] == {'kind': 'summary', 'cases': 6, 'failed': 0}
    assert startup_refresh[:-1] == [r for r in fixed[:-1] if r['tier'] == 'actual-startup']

geometry = read('geometry-final.jsonl')
assert len(geometry) == 4 and all(r['rule'] == 'implemented' for r in geometry)
for r in geometry:
    if r['explicitClockReset']:
        assert r['targetEpochs'][0] != r['targetEpochs'][1]
        assert r['f090Fresh']['afterHeldDifference']['max'] == 0
    else:
        assert r['factorStep'] == 0
        assert r['heldIncomingV5']['max'] == 0 and r['allSky']['max'] == 0

summary = {'comparisonCommits': {'accepted': 'f090bf9531487d3fe3fc31a8e3caee0dc9f9f9e1',
                                'main': '004339e4741a4478c49dc963489f4ad50f3cf20d'},
           'uniqueCadenceFrames': sum(len(rows) for rows in runs.values()),
           'uniqueCadencePairs': sum(len(rows) - 1 for rows in runs.values()),
           'fixedIdentityCases': 24, 'fixedIdentityFailures': 0,
           'finalGeometryBoundaries': 4,
           'finalStartupRefreshCases': 6 if startup_refresh else 0, 'windows': windows}
(HERE / 'cadence-summary.json').write_text(json.dumps(summary, indent=2) + '\n')
for result in windows:
    print(json.dumps({'window': result['window'], 'frames': result['frames'],
        'pairs': result['pairs'], 'current': {k: v['max'] for k, v in result['current'].items()},
        'main': {k: v['max'] for k, v in result['main'].items()},
        'excess': {k: v['maxPixelExcess'] for k, v in result['stepExcess'].items()}}))
