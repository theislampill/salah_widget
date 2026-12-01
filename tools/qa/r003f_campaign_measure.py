"""Current campaign reducer and private viewing-sheet producer.

This consumes native, digest-bound captures through r003f_metrics. It never
promotes CAPTURED or process exit zero into acceptance, and never accepts an
owner threshold without a separately supplied receipt.
"""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import html
import json
import math
import sys

import numpy as np
import r003f_metrics as M

ARMS = ['B0', 'B1c', 'B4', 'B6', 'B0-T', 'B1c-T', 'B4-T', 'B6-T']


def row(verdict, reason=None, **evidence):
    return dict(verdict=verdict, **({'reason': reason} if reason else {}), **evidence)


def finite(value):
    return type(value) in (int, float) and math.isfinite(value)


def merge_verdict(values):
    values = list(values)
    for status in ('FAIL', 'NOT_RUN', 'INCONCLUSIVE', 'OWNER'):
        if status in values:
            return status
    return 'PASS' if values else 'INCONCLUSIVE'


def judge_metrics(value, baseline, owner):
    """Map the one canonical P1 verdict implementation into campaign row names."""
    ids = ['F-LEG', 'D2', 'F-INV-4', 'F-INV-5']
    if value.get('status') != 'MEASURED':
        return {key: row('INCONCLUSIVE', value.get('reason', 'P1 aperture/input not admitted')) for key in ids}
    phase = value.get('phaseFraction')
    if not finite(phase):
        return {key: row('INCONCLUSIVE', 'phase is missing') for key in ids}
    parts = M.p1_row_verdicts(value, owner if owner and owner.get('receipt') else None, baseline)
    groups = {'F-LEG':['F-LEG/F_L'], 'D2':['F-D/D2'], 'F-INV-4':['F-INV-4/lit','F-INV-4/dark'], 'F-INV-5':['F-INV-5']}
    result = {}
    for key, names in groups.items():
        entries = [p for p in parts if p['id'] in names]
        result[key] = row(merge_verdict(p['verdict'] for p in entries), contributions=entries)
    if phase <= .02:
        result['F-LEG'] = row('NOT_APPLICABLE', 'G.0 reports disc statistics only; F_L starts at .04')
        result['D2'] = row('NOT_APPLICABLE', 'G.0 D2 explicitly reported but not applied at f <= .02')
    if not .15 <= phase <= .85:
        result['F-INV-5'] = row('NOT_APPLICABLE', 'F-INV-5 applies to phases .15 through .85')
    return result


def buckle_statistics(same, changed):
    if len(same) < 20 or len(changed) < 20:
        return row('INCONCLUSIVE', 'F-OUT-3 requires >=20 admitted pairs per type', p=None,
                   samePairs=len(same), changedPairs=len(changed))
    if not all(type(x) is bool for x in same + changed):
        return row('INCONCLUSIVE', 'a required pair observation is unavailable', p=None)
    first, second = sum(same) / len(same), sum(changed) / len(changed)
    pooled = (sum(same) + sum(changed)) / (len(same) + len(changed))
    if pooled == 0 or pooled == 1:
        return row('INCONCLUSIVE', 'two-proportion denominator is degenerate; no p-value or mechanism invented', p=None)
    z = (first - second) / math.sqrt(pooled * (1 - pooled) * (1 / len(same) + 1 / len(changed)))
    p = math.erfc(abs(z) / math.sqrt(2))
    return row('PASS' if p > .05 else 'FAIL', p=p, sameRate=first, changedRate=second,
               samePairs=len(same), changedPairs=len(changed))


def light_row(meta, surface_unavailable=False):
    state = meta.get('state', {})
    truth = state.get('truth') or {}
    light = truth.get('lunarLight') or {}
    alt, phase = M.actual_scene(meta)
    sun = (state.get('solar') or {}).get('nativeLunarElevation')
    if not all(finite(x) for x in (alt, phase, sun)):
        return row('INCONCLUSIVE', 'actual altitude, phase or solar altitude missing')
    ineligible = surface_unavailable or alt <= -2 or phase <= .02 or sun >= -3
    if not ineligible:
        up = state.get('up')
        if not finite(up):
            return row('INCONCLUSIVE', 'consumed surface blend weight missing')
        expected = max(0, min(1, (alt + 2) / 6))
        return row('PASS' if light.get('eligible') is (up > 0) and abs(up-expected) < 1e-9 else 'FAIL',
                   up=up, expectedUp=expected, eligible=light.get('eligible'), cssBeam=state.get('beam'))
    fields = ['beam', 'localStarWash', 'localGlow', 'halo', 'corona', 'paraselenae']
    if any(key not in light for key in fields) or 'eligible' not in light or 'moonlightOpacity' not in truth:
        return row('INCONCLUSIVE', 'consumed lunar-light fields missing')
    beam = state.get('beam')
    try:
        beam = float(beam)
    except (TypeError, ValueError):
        return row('INCONCLUSIVE', 'CSS --moonbeam missing')
    okay = light['eligible'] is False and truth['moonlightOpacity'] == 0 and beam == 0 and all(light[key] == 0 for key in fields)
    return row('PASS' if okay else 'FAIL', ineligible=True, moonlightOpacity=truth['moonlightOpacity'],
               eligible=light['eligible'], cssBeam=beam, consumed={key: light[key] for key in fields})


def d1_row(meta):
    return M.native_d1(meta)


def control_verdict(control, observed, d2=None):
    """A control is qualified only when its complete filed assertion rejects it."""
    first = (observed or {}).get('verdict')
    if control == 'B2':
        second = (d2 or {}).get('verdict')
        status = ('PASS' if first == second == 'FAIL' else
                  'OWNER' if first == 'FAIL' and second == 'OWNER' else
                  'INCONCLUSIVE' if first not in ('PASS','FAIL') or second in (None,'NOT_RUN','INCONCLUSIVE') else 'FAIL')
        return row(status, detected=status=='PASS', D1Detected=first=='FAIL',
                   D2Detected=second=='FAIL', D2PendingOwner=second=='OWNER',
                   expectedObservation=dict(D1=observed,D2=d2))
    detected = first == 'FAIL'
    return row('PASS' if detected else 'INCONCLUSIVE' if first == 'INCONCLUSIVE' else 'FAIL', detected=detected)


def diff_pair(root, first, second):
    ma, a = M.read_capture(root, first)
    mb, b = M.read_capture(root, second)
    for key in ('engine', 'version', 'dpr', 'contextGroup', 'contextSerial'):
        if ma.get(key) is None or ma.get(key) != mb.get(key):
            raise ValueError('paired capture identity differs: ' + key)
    for key in ('disc', 'strap', 'header'):
        if ma['state'].get(key) != mb['state'].get(key):
            raise ValueError('paired capture geometry differs: ' + key)
    delta = b.astype(np.int16) - a.astype(np.int16)
    _, _, _, _, radius, r = M.grid(a, ma)
    outside = M.owned_outside_pixels(mb, delta, (delta != 0).any(axis=2), radius, r)
    return dict(first=ma['sha256'], second=mb['sha256'], diff=M.compare(ma, a, b), outside=outside,
                raster=mb.get('raster'), sameContext=True, geometry={k:mb['state'].get(k) for k in ('disc','strap','buckle','header')})


def outside_preservation(meta, base, repeat, candidate, owner=None, *, es_authority=None):
    """Literal F-INV-2 with the filed same-session repeat envelope and E-S receipt."""
    if base.shape != repeat.shape or base.shape != candidate.shape:
        return row('INCONCLUSIVE', 'repeat/candidate pixel dimensions differ')
    x, y, _, _, _, radius = M.grid(base, meta)
    envelope = np.abs(base.astype(np.int16)-repeat.astype(np.int16))
    delta = np.abs(base.astype(np.int16)-candidate.astype(np.int16))
    significant = (delta > envelope).any(axis=2) & (radius > 1.06)
    raw = (delta != 0).any(axis=2) & (radius > 1.06)
    observations=dict(differingOutside=int(raw.sum()),beyondEnvelope=int(significant.sum()),
                      outsideAcceptedES=int(significant.sum()),acceptedES=None,
                      baselineEnvelope=M.compare(meta, base, repeat)['outside'])
    if not np.any(significant):
        return row('PASS',**observations)
    # The filed exception is a later F-OUT-2/G-F1 decision. Only an ordinary
    # one-code strap-local observation is eligible to await that authority.
    # Sky changes, wider ordinary changes and rejected exceptions remain FAIL.
    strap=meta['state'].get('strap',{})
    valid_strap=all(finite(strap.get(k)) for k in ('x','y','width','height')) and min(strap.get('width',0),strap.get('height',0))>0
    possible=valid_strap and not np.any(significant & ~M.in_rect(x,y,strap)) and int(delta[significant].max())<=1
    if not possible:
        return row('FAIL','outside change is outside the filed provisional one-code strap authority route',**observations)
    yi,xi=np.nonzero(significant);dpr=meta['dpr'];signed=candidate.astype(np.int16)-base.astype(np.int16)
    observations.update(rawViolation=True,maximumCode=int(delta[significant].max()),
                        rectangle=dict(x=int(xi.min())/dpr,y=int(yi.min())/dpr,
                                       width=(int(xi.max())-int(xi.min())+1)/dpr,height=(int(yi.max())-int(yi.min())+1)/dpr),
                        pixels=[dict(devicePixel=[int(xx),int(yy)],deltaRGB=signed[yy,xx].tolist(),
                                     repeatEnvelopeRGB=envelope[yy,xx].tolist()) for yy,xx in zip(yi,xi)])
    exception = (owner or {}).get('E_S')
    if exception and exception.get('accepted') is False:
        return row('FAIL','owner rejected E-S; the outside change remains',**observations)
    if exception and exception.get('accepted') is True:
        bounds, limit = exception.get('rectangle'), exception.get('maxCode')
        if (not (owner or {}).get('receipt') or not exception.get('evidenceDigest')
                or not isinstance(bounds, dict) or not all(finite(bounds.get(k)) for k in ('x','y','width','height'))
                or min(bounds['width'], bounds['height']) <= 0 or not finite(limit) or not 0 <= limit <= 1
                or es_authority is None
                or any(exception.get(k)!=es_authority.get(k) for k in ('evidenceDigest','rectangle','maxCode'))):
            return row('INCONCLUSIVE','E-S requires the exact current verified causal authority, owner receipt, rectangle and <=1 fixture bound',**observations)
        accepted = M.in_rect(x,y,bounds) & (delta.max(axis=2)<=limit)
        remaining=significant & ~accepted
        observations.update(outsideAcceptedES=int(remaining.sum()),acceptedES=exception)
        return row('FAIL' if np.any(remaining) else 'PASS',**observations)
    return row('OWNER','raw outside violation retained; F-OUT-2 establishment and G-F1 authority are pending',
               schemaVersion='r003f-es-pending-v1',authority='F-OUT-2-and-G-F1',**observations)


def blend_convexity(root, name, calendar_name, measured):
    """DB1 applies one same-altitude physical mask unchanged to all three images."""
    alt = measured.get('altitudeDeg')
    if not finite(alt) or measured.get('status') != 'MEASURED':
        return row('INCONCLUSIVE', 'DB1 same-altitude P1 observation missing')
    if not -2 < alt < 4:
        return row('NOT_APPLICABLE', 'G.0 DB1 applies in the open blend interval')
    (meta, image), (ref_meta, reference), (off_meta, offset), (cal_meta, calendar) = [M.read_capture(root, n) for n in (name,'reference','offset',calendar_name)]
    for key in ('engine','version','dpr','contextGroup','contextSerial'):
        if meta.get(key) is None or any(m.get(key) != meta[key] for m in (ref_meta,off_meta,cal_meta)):
            return row('INCONCLUSIVE', 'DB1 same-session identity differs: '+key)
    if M.actual_scene(cal_meta) != (-2, measured['phaseFraction']) or cal_meta.get('waxing') != meta.get('waxing'):
        return row('INCONCLUSIVE', 'DB1 calendar bound has wrong altitude/phase/sense')
    lit, dark, aperture = M.reference_masks(meta, reference, measured['g0'], measured['maskSha256'])
    if np.any(lit & dark):
        return row('INCONCLUSIVE', 'DB1 lit/dark masks overlap')
    values = [float(M.lightness((M.LINEAR[pixels]@M.Y_WEIGHTS)[lit].mean())) for pixels in (calendar,image,reference)]
    low, candidate, high = values
    okay = min(low, high)-.5 <= candidate <= max(low, high)+.5
    return row('PASS' if okay else 'FAIL', calendarLstar=low,candidateLstar=candidate,referenceLstar=high,
               maskSha256=aperture['maskSha256'], calendarCaptureSha256=cal_meta['sha256'],
               referenceCaptureSha256=ref_meta['sha256'],candidateCaptureSha256=meta['sha256'],
               calendarGeometry=cal_meta['state']['disc'],referenceGeometry=ref_meta['state']['disc'],
               alignment='literal same-device-pixel mask; no resampling, alignment or aperture replacement')


def _measure_job(job, root, owner, rows, evidence):
    def add(key, item):
        rows.append(dict(id=key, **item))
    network_file = root / 'network.json'
    network = json.loads(network_file.read_text()) if network_file.exists() else {}
    if job.get('expectedFailure'):
        count=network.get('seededControlCount',0); controls=network.get('controls',[])
        detected = (type(count) is int and count > 0 and len(controls)==count
                    and network.get('actualAllowedOffLoopback')==count and network.get('routeContinuedOffLoopback')==count
                    and network.get('actualExternalResponses')==0 and network.get('refusedAtProxy',0)>=count
                    and network.get('ok') is False and network.get('proofComplete') is True
                    and all(c.get('kind')=='exact-url-classify-continue' and c.get('status')=='DETECTED'
                            and c.get('observedContinues')==1 and c.get('observedProxyRefusals',0)>=1
                            and c.get('actualExternalResponses')==0 and c.get('classifierRestored') is True
                            and isinstance(c.get('mutationSha256'),str) and len(c['mutationSha256'])==64 for c in controls))
        add('F-NET', row('PASS' if detected else 'FAIL', control='actual exact-URL continuation through installed route; refusing loopback proxy', expectedObservation=network))
        return dict(schemaVersion='r003f-job-measurement-v1', state=merge_verdict(r['verdict'] for r in rows), rows=rows, evidence=evidence)
    add('F-NET', row('PASS' if network.get('ok') is True and network.get('allowedOffLoopback') == 0 and network.get('proofComplete') is True else 'FAIL' if network.get('allowedOffLoopback',0)>0 else 'INCONCLUSIVE', network=network))
    manifest_file = root / 'captures.json'
    manifest = json.loads(manifest_file.read_text()) if manifest_file.exists() else {}
    if manifest.get('status') != 'COMPLETE':
        statuses = [cell.get('status') for cell in manifest.get('cells', [])]
        status = 'FAIL' if 'FAIL' in statuses else 'NOT_RUN'
        for key in job['rowIds']:
            if key != 'F-NET':
                add(key, row(status, 'native acquisition incomplete; initial/partial captures remain separate', acquisition=manifest))
        return dict(schemaVersion='r003f-job-measurement-v1', state=merge_verdict(r['verdict'] for r in rows), rows=rows, evidence=evidence)
    kind = job['kind']
    if kind in ('strap', 'buckle'):
        if job.get('cohort'):
            same=diff_pair(root,'same-a','same-b') if kind=='buckle' else None
            per_arm={arm:([same,diff_pair(root,'same-a','changed-b-'+arm.lower())] if kind=='buckle' else
                         [diff_pair(root,'base','candidate-'+arm.lower())]) for arm in job['arms']}
            evidence['pairsByArm']=per_arm
            evidence['sharedBaseline']='same exact session and repeat; reused across arms only, never counted as extra repetitions'
            pairs=per_arm[job['arms'][0]]
        else:
            names = [('base', 'candidate')] if kind == 'strap' else [('same-a', 'same-b'), ('changed-a', 'changed-b')]
            pairs = [diff_pair(root, *nameset) for nameset in names]
        evidence['pairs'] = pairs
        for key in job['rowIds']:
            if key == 'F-NET':
                continue
            if key == 'F-OUT-1':
                add(key, row('PASS', census={arm:values[-1]['outside'] for arm,values in evidence.get('pairsByArm',{'comparison':pairs}).items()}))
            else:
                add(key, row('INCONCLUSIVE', 'one pair is not the complete causal/statistical population; aggregate all filed fixtures/repeats',
                             repeatIndex=job.get('repeatIndex'), requiredRepeats=job.get('repeatCount')))
        if kind == 'buckle':
            noop = root / 'same-a.header-noop.json'
            if noop.exists():
                try:
                    evidence['noop'] = diff_pair(root, 'same-a', 'same-a.header-noop')
                except ValueError as error:
                    evidence['noopError'] = str(error)
    elif kind in ('motion','mutation-motion','regression-motion'):
        file = root / 'motion.frames.json'
        frames = json.loads(file.read_text()) if file.exists() else []
        evidence['frames'] = frames
        failures = any(not f.get('sameConsumedMinute') for f in frames)
        gaps = any(f.get('gapFromPreviousMinute') not in (None, 1) for f in frames)
        if kind == 'regression-motion':
            changes = []
            for first, second in zip(frames, frames[1:]):
                _, a = M.read_capture(root, first['capture']); _, b = M.read_capture(root, second['capture'])
                delta = np.abs(a.astype(np.int16)-b.astype(np.int16))
                changes.append(dict(fromFrame=first['index'],toFrame=second['index'],changedPixels=int((delta!=0).any(axis=2).sum()),maxCode=int(delta.max())))
            evidence['frameDeltas'] = changes
            add('F-REG',row('OWNER','real rate-one clip and pixel deltas require separate physical/experiential D/E/I/J and prayer review',sampledFrames=len(frames)))
            return dict(schemaVersion='r003f-job-measurement-v1',state=merge_verdict(r['verdict'] for r in rows),rows=rows,evidence=evidence)
        for key in job['rowIds']:
            if key != 'F-NET':
                add(key, row('INCONCLUSIVE', 'DB3 requires the matched B0 and candidate sequences in aggregate; gaps are never removed',
                             frames=len(frames), mismatchedMinute=failures, gaps=gaps))
    elif kind in ('ineligible', 'regression'):
        readings = {}
        for arm in job['arms']:
            meta, _ = M.read_capture(root, arm.lower())
            readings[arm] = light_row(meta, job['scene'].get('surfaceUnavailable', False))
        evidence['light'] = readings
        if 'F-INV-1' in job['rowIds']:
            add('F-INV-1', row(merge_verdict(v['verdict'] for v in readings.values()), cells=readings))
        if 'F-REG' in job['rowIds']:
            add('F-REG', row('OWNER', 'native D/E/I/J crops/clips require physical, experiential and regression review; offline suite receipt is separate'))
    else:
        base_meta, base = M.read_capture(root, 'base')
        _, hidden = M.read_capture(root, 'hidden')
        baseline = M.metrics(root, ['base', 'reference', 'offset'], sky_only=hidden)
        evidence['baseline'] = baseline
        masks = [M.read_capture(root, name) for name in ('reference', 'offset')]
        arm_values, verdicts, lights, deltas, d1, opacity, db1, cloud = {}, {}, {}, {}, {}, {}, {}, {}
        evidence.update(metrics=arm_values,judgements=verdicts,comparisons=deltas,light=lights,d1=d1,opacity=opacity,db1=db1,cloud=cloud)
        _, repeated = M.read_capture(root,'repeat')
        for arm in job['arms']:
            name = 'mutant' if job.get('control') else 'base' if arm == 'B0' else arm.lower()
            meta, image = M.read_capture(root, name)
            values = M.metrics(root, [name, 'reference', 'offset'], reference_inputs=masks, sky_only=hidden,baseline_metrics=baseline,owner_inputs=owner if owner and owner.get('receipt') else None)
            arm_values[arm] = values
            verdicts[arm] = judge_metrics(values, baseline, owner)
            lights[arm] = light_row(meta)
            d1[arm] = d1_row(meta)
            deltas[arm] = diff_pair(root, 'base', name)
            deltas[arm]['preservation'] = outside_preservation(meta,base,repeated,image,owner)
            if kind in ('transition','mutation-transition'):
                db1[arm] = blend_convexity(root,name,'calendar-bound-'+arm.lower(),values)
            if kind == 'weather':
                ca, cb = base_meta.get('cloudOverDisc'), meta.get('cloudOverDisc')
                if not ca or not cb or not ca.get('sha256') or not cb.get('sha256'):
                    cloud[arm] = row('INCONCLUSIVE','native cloud RGBA over the disc is missing')
                else:
                    for obs in (ca,cb):
                        data=(root/obs['file']).read_bytes()
                        if sha256(data).hexdigest()!=obs['sha256']:
                            raise ValueError('cloud RGBA hash differs')
                    cloud[arm] = row('PASS' if ca['sha256']==cb['sha256'] else 'FAIL',baseline=ca,candidate=cb,
                                     obstruction='reported raw alpha; no unfiled cloud-obscuration threshold assumed')
            dark, ref_dark = values.get('darkSignal'), values.get('referenceDarkSignal')
            if not dark or not ref_dark or not all(finite(x) for x in (dark.get('maxToMedian'), ref_dark.get('maxToMedian'))):
                opacity[arm] = row('INCONCLUSIVE', 'required dark-mask/reference statistic unavailable')
            else:
                okay = dark['maxToMedian'] <= ref_dark['maxToMedian'] and dark.get('localPeaksAboveTripleMedian') == 0
                opacity[arm] = row('PASS' if okay else 'FAIL', candidate=dark, reference=ref_dark,
                                   hiddenLocations=values.get('peaksAtHiddenMoonLocations'))
        if job.get('control') and kind=='mutation':
            control=job['control']; arm=job['arms'][0]
            observed={'B2':d1[arm],'NOCAP':d1[arm],'per-pixel-floor':verdicts[arm]['F-INV-4'],
                      'terminator-gamma':verdicts[arm]['F-INV-5'],'shifted-blend':lights[arm],
                      'forced-light':lights[arm],'leaky-coverage':opacity[arm],
                      'sky-tint1':deltas[arm]['preservation']}.get(control)
            if control=='limb10':
                census=deltas[arm]['outside']
                observed=row('PASS' if all(p.get('owner') for p in census) else 'FAIL',changedOutside=len(census),census=census)
                detected=observed['verdict']=='PASS'
                detection=row('PASS' if detected else 'FAIL',detected=detected)
            else:
                detection=control_verdict(control,observed,verdicts[arm]['D2'])
                detected=detection['detected']
            state=detection['verdict']
            expected=dict(evidence); evidence.clear(); evidence['expectedObservation']=expected
            evidence['controlDetection']=dict(**detection,expectedDefect=True,detector=job['target'],
                                              observedVerdict=(observed or {}).get('verdict','INCONCLUSIVE'),control=control)
            add(job['target'],row(state,'seeded defect detected' if detected else 'seeded defect was not demonstrated by its filed assertion',expectedObservation=observed))
            return dict(schemaVersion='r003f-job-measurement-v1',state=merge_verdict(r['verdict'] for r in rows),rows=rows,evidence=evidence)
        hidden_control = baseline.get('skyOnlyLitMinusSky')
        for key in job['rowIds']:
            if key == 'F-NET':
                continue
            if key.startswith('F-LEG'):
                cells = {arm: values['F-LEG'] for arm, values in verdicts.items()}
                if hidden_control and hidden_control.get('withinOneLstar') is False:
                    add(key, row('FAIL', 'hidden-sky control exceeds +/-1 L*', hiddenControl=hidden_control, cells=cells))
                elif not hidden_control and job['scene'].get('f', 1) > .02:
                    add(key, row('INCONCLUSIVE', 'hidden-sky aperture control unavailable', cells=cells))
                elif key=='F-LEG-4' and cloud:
                    add(key,row(merge_verdict([*(v['verdict'] for v in cells.values()),*(v['verdict'] for v in cloud.values())]),cells=cells,cloud=cloud,hiddenControl=hidden_control))
                else:
                    add(key, row(merge_verdict(v['verdict'] for v in cells.values()), cells=cells, hiddenControl=hidden_control))
            elif key == 'F-D':
                cells = {arm: dict(D1=d1[arm], D2=verdicts[arm]['D2'], D3=lights[arm]) for arm in job['arms']}
                add(key, row(merge_verdict(v['verdict'] for values in cells.values() for v in values.values()), cells=cells))
            elif key == 'F-INV-1':
                add(key, row(merge_verdict(v['verdict'] for v in lights.values()), cells=lights))
            elif key == 'F-INV-2':
                changes = {arm: pair['preservation'] for arm, pair in deltas.items()}
                add(key,row(merge_verdict(v['verdict'] for v in changes.values()),cells=changes))
            elif key == 'F-INV-3':
                add(key, row(merge_verdict(v['verdict'] for v in opacity.values()), cells=opacity))
            elif key in ('F-INV-4', 'F-INV-5'):
                cells = {arm: values[key] for arm, values in verdicts.items()}
                add(key, row(merge_verdict(v['verdict'] for v in cells.values()), cells=cells))
            elif key == 'F-OUT-1':
                add(key, row('PASS', census={arm: pair['outside'] for arm, pair in deltas.items()}))
            elif key == 'F-SURF':
                add(key, row('INCONCLUSIVE', 'requires matched initial/refined measurements in aggregate; no tier is substituted'))
            elif key in ('F-DB', 'F-TR-1'):
                add(key, row('INCONCLUSIVE', 'requires complete altitude grid and B0 minute sequence; single altitude is not a transition verdict'))
        evidence['hashes'] = dict(base=base_meta['sha256'], reference=masks[0][0]['sha256'], offset=masks[1][0]['sha256'])
        if 'F-LEG-3' in job['rowIds']:
            physical_meta,_=M.read_capture(root,'physical')
            truth=physical_meta['state'].get('truth',{})
            okay=(M.actual_scene(physical_meta)[0]==20 and 'physical' in str(truth.get('displayMode','')).lower()
                  and finite(truth.get('moonlightOpacity')) and truth['moonlightOpacity']>0)
            add('F-LEG-3',row('PASS' if okay else 'FAIL','owner-scene altitude-only +20 positive control',
                              displayMode=truth.get('displayMode'),moonlightOpacity=truth.get('moonlightOpacity'),
                              phaseFraction=truth.get('phaseFraction'),captureSha256=physical_meta['sha256']))
        if not job.get('control'):
            chroma={}
            for arm in job['arms']:
                if not arm.endswith('-T'):
                    continue
                ordinary=arm[:-2];ma,a=M.read_capture(root,ordinary.lower() if ordinary!='B0' else 'base');mb,b=M.read_capture(root,arm.lower())
                _,_,_,_,_,rr=M.grid(a,ma);de=np.linalg.norm(M.lab(a)-M.lab(b),axis=2)
                regions={'innerDisc':rr<.95}
                value=arm_values[arm]
                if value.get('status')=='MEASURED' and value['phaseFraction']>.02:
                    lit,dark,_=M.reference_masks(mb,masks[0][1],value['g0'],value['maskSha256']);regions.update(lit=lit,dark=dark)
                chroma[arm]=dict(method='CIE76 DeltaE*ab, sRGB decode and D65 Lab; descriptive, no invented perceptual threshold',
                    untintedSha256=ma['sha256'],tintedSha256=mb['sha256'],maskSha256=value.get('maskSha256'),
                    regions={key:dict(samples=int(mask.sum()),mean=float(de[mask].mean()),median=float(np.median(de[mask])),maximum=float(de[mask].max()))
                             if np.any(mask) else dict(samples=0,status='INCONCLUSIVE') for key,mask in regions.items()})
            evidence['toneChroma']=chroma
        if kind in ('mutation-surface','mutation-transition'):
            expected=dict(evidence); evidence.clear();evidence['expectedObservation']=expected
            evidence['controlDetection']=dict(verdict='INCONCLUSIVE',expectedDefect=True,detector=job['target'],
                                               detected=False,control=job['control'],reason='paired population is adjudicated by the aggregate')
    present = {r['id'] for r in rows}
    for key in job['rowIds']:
        if key not in present:
            add(key, row('INCONCLUSIVE', 'required observation has no reducer result'))
    return dict(schemaVersion='r003f-job-measurement-v1', state=merge_verdict(r['verdict'] for r in rows), rows=rows, evidence=evidence)


def measure_job(job, root, owner=None):
    rows, evidence = [], {}
    try:
        return _measure_job(job, root, owner, rows, evidence)
    except (ValueError, KeyError, FileNotFoundError, AssertionError, IndexError, TypeError) as error:
        # A later unavailable PNG never erases an earlier required observation.
        scope = {'F-D':['d1','light'], 'F-INV-1':['light'], 'F-INV-3':['opacity'], 'F-LEG-4':['cloud']}
        for key, fields in scope.items():
            if key in job['rowIds'] and any(v.get('verdict') == 'FAIL' for field in fields for v in evidence.get(field,{}).values()):
                rows.append(dict(id=key,**row('FAIL','required failure retained before a later input error')))
        for key in job['rowIds']:
            mapped = 'F-LEG' if key.startswith('F-LEG') else key
            if any(value.get(mapped,{}).get('verdict')=='FAIL' for value in evidence.get('judgements',{}).values()):
                rows.append(dict(id=key,**row('FAIL','required P1 failure retained before later input error')))
            if not any(value['id']==key for value in rows):
                rows.append(dict(id=key,**row('INCONCLUSIVE','required input not admitted')))
        return dict(schemaVersion='r003f-job-measurement-v1',state=merge_verdict(r['verdict'] for r in rows),
                    reason=str(error),rows=rows,evidence=evidence)


def verified_private_inputs(output):
    binding = json.loads((output / 'binding.json').read_text())
    events = [json.loads(line) for line in (output / 'attempts.jsonl').read_text().splitlines() if line]
    for event in events:
        if event['kind'] != 'END':
            continue
        for item in event['result'].get('artifacts', []):
            file = (output / item['path']).resolve()
            if not file.is_relative_to(output.resolve()) or sha256(file.read_bytes()).hexdigest() != item['sha256']:
                raise ValueError('private artifact is missing, outside the run or altered')
    return binding, events


def terminator_svg(report, candidate, reference, inside):
    """Derived plot of every retained scanline; it never supplies a verdict."""
    rows=report.get('rows',[]); excluded=report.get('excludedRows',[])
    width=1000; height=65+len(rows)*135+len(excluded)*16
    parts=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">',
           '<rect width="100%" height="100%" fill="#0b1020"/>',
           '<g font-family="sans-serif" font-size="12" fill="white">',
           '<text x="12" y="20">DERIVED DIAGNOSTIC — candidate (cyan) and physical reference (orange); normalised separately.</text>',
           '<text x="12" y="40">Device x coordinates; 0.5 threshold dashed; every crossing and ambiguous interval retained. No smoothing.</text>']
    for ordinal,item in enumerate(rows):
        index=item['row'];top=65+ordinal*135;xs=np.flatnonzero(inside[index]);curves=[]
        parts.append(f'<text x="12" y="{top}">row {index}: {html.escape(item["status"])}</text>')
        for role,image,color in (('candidate',candidate,'#69ddff'),('reference',reference,'#ffbe7b')):
            side=item[role];low=side['darkMedianY'];high=side['litMedianY']
            curve=(image[index,xs]-low)/(high-low) if high>low and len(xs) else np.array([])
            curves.append((role,color,side,curve))
        finite_values=[v for _,_,_,curve in curves for v in curve if np.isfinite(v)]
        lo=min([0.,*finite_values]);hi=max([1.,*finite_values]);left=int(xs[0]) if len(xs) else 0;right=int(xs[-1]) if len(xs) else 1
        px=lambda value:70+900*(float(value)-left)/max(1,right-left)
        py=lambda value:top+105-85*(float(value)-lo)/(hi-lo)
        parts.append(f'<path d="M70 {py(.5):.4f} H970" fill="none" stroke="#788293" stroke-dasharray="4 4"/>')
        for role,color,side,curve in curves:
            if len(curve) and np.isfinite(curve).all():
                points=' '.join(f'{px(x):.4f},{py(v):.4f}' for x,v in zip(xs,curve))
                parts.append(f'<polyline data-role="{role}" points="{points}" fill="none" stroke="{color}"/>')
            else:
                parts.append(f'<text x="70" y="{top+20 if role=="candidate" else top+35}">{role}: unavailable normalisation</text>')
            for number,crossing in enumerate(side.get('crossings',[])):
                parts.append(f'<circle class="crossing" id="r{index}-{role}-{number}" cx="{px(crossing["position"]):.4f}" cy="{py(.5):.4f}" r="3" fill="{color}"><title>x={crossing["position"]}; direction={crossing["direction"]}</title></circle>')
            for first,last in side.get('ambiguousIntervals',[]):
                parts.append(f'<rect class="ambiguous" x="{px(first):.4f}" y="{top+15}" width="{max(.1,px(last)-px(first)):.4f}" height="90" fill="{color}" fill-opacity="0.2"><title>{role}: ambiguous interval {first}–{last}</title></rect>')
        parts.append(f'<text x="70" y="{top+122}">x={left}…{right}; plotted normalised range={lo:.6g}…{hi:.6g}; candidate={html.escape(item["candidate"]["status"])}; reference={html.escape(item["reference"]["status"])}</text>')
    for index,item in enumerate(excluded):
        parts.append(f'<text x="12" y="{65+len(rows)*135+index*16}">excluded row {item["row"]}: {html.escape(item["reason"])}</text>')
    parts.append('</g></svg>')
    return ''.join(parts)


def private_sheets(output):
    try:
        from PIL import Image, ImageDraw
    except ImportError as error:
        raise ValueError('Private sheet rendering requires Pillow; no native row or panel verdict is inferred') from error
    binding, events = verified_private_inputs(output)
    plan = json.loads((output / 'plan.json').read_text())
    canonical = json.dumps(plan, sort_keys=True, separators=(',', ':'), ensure_ascii=False)
    if sha256(canonical.encode()).hexdigest() != binding['planSha256']:
        raise ValueError('private viewing plan differs from the captured population')
    directory = output / 'viewing'
    directory.mkdir(exist_ok=True)
    latest = {event['id']: event for event in events if event['kind'] == 'END'}
    records, links, missing, raw_pairs = [], [], [], []
    def write_image(name, image, record):
        image.save(directory/name)
        data = (directory/name).read_bytes()
        records.append(dict(path='viewing/'+name, sha256=sha256(data).hexdigest(), bytes=len(data), **record))
        links.append(f'<a href="{html.escape(name)}"><img loading="lazy" src="{html.escape(name)}" alt="{html.escape(name)}"></a>')
    def view_key(job):
        group={'hidden':0,'strap':1,'buckle':2,'clear':3,'owner':4,'weather':5,'ineligible':5,'transition':6,'motion':7,'regression':8,'regression-motion':8}
        return (group.get(job['kind'],9), job['scene'].get('f',0), not job['scene'].get('wax',True),
                ['chromium','firefox','webkit'].index(job['engine']),job['dpr'],job['tier']=='refined',job['scene'].get('alt',0) or 0,job['id'])
    all_artifacts = {item['path']:item for event in events if event['kind']=='END' for item in event['result'].get('artifacts',[])}
    for job in sorted(plan['jobs'],key=view_key):
        event = latest.get(job['id'])
        source = output / event['attempt'] / 'captures' if event else None
        provenance = dict(cell=job['id'],attempt=event['attempt'] if event else None,rowIds=job['rowIds'],
                          state=event['result']['state'] if event else 'NOT_RUN',fixture=job['scene'],engine=job['engine'],dpr=job['dpr'],requestedTier=job['tier'])
        if job['kind'] in ('strap','buckle'):
            paired = [item for item in all_artifacts.values() if event and item['path'].startswith(event['attempt']+'/captures/')]
            raw_pairs.append(dict(**provenance,artifacts=paired))
            if job.get('repeatIndex',0)>0:
                continue
        links.append('<h2>'+html.escape(job['id'])+' — '+provenance['state']+'</h2>')
        if job['kind'] in ('motion','mutation-motion','regression-motion'):
            file = source / 'motion.webm' if source else None
            if file and file.exists():
                relative=file.relative_to(output).as_posix()
                links.append(f'<video controls preload="metadata" src="../{html.escape(relative)}"></video>')
                records.append(dict(**provenance,kind='clip',path=relative,sha256=sha256(file.read_bytes()).hexdigest(),bytes=file.stat().st_size))
                for name in ('motion.frames.json','motion.json'):
                    retained=source/name
                    if retained.exists():
                        links.append(f'<p><a href="../{html.escape(retained.relative_to(output).as_posix())}">{html.escape(name)}: exact timing, gaps and minute identities</a></p>')
            else:
                missing.append(dict(**provenance,kind='clip',reason='NOT_RUN'))
                links.append('<p class="missing">NOT_RUN — clip unavailable</p>')
            continue
        columns = [(arm,'base' if arm=='B0' else arm.lower()) for arm in (ARMS if plan['campaign']=='p1' else ['B0'])]+[('reference','reference'),('physical +20','physical')]
        if job['kind']=='strap' and job.get('cohort'):
            columns=[('B0 baseline','base')]+[(arm,'candidate-'+arm.lower()) for arm in job['arms']]
        elif job['kind']=='strap':
            columns=[('B0','base'),(job['arms'][1],'candidate')]
        elif job['kind']=='buckle' and job.get('cohort'):
            columns=[('B0 A','same-a'),('B0 B','same-b')]+[(arm,'changed-b-'+arm.lower()) for arm in job['arms']]+[('Header no-op CONTROL','same-a.header-noop')]
        elif job['kind']=='buckle':
            columns=[('B0 A','same-a'),('B0 B','same-b'),('B0 paired','changed-a'),(job['arms'][1],'changed-b'),('Header no-op CONTROL','same-a.header-noop')]
        elif job['kind']=='hidden':
            columns=[('B0','base'),('repeat','repeat'),('reference','reference'),('G0','offset'),('hidden CONTROL','hidden')]
        elif job.get('control'):
            columns=[('B0','base'),(job['control']+' CONTROL','mutant'),('reference','reference'),('G0','offset'),('hidden','hidden')]
        elif job['kind'] in ('ineligible','regression','network-control'):
            columns=[(arm,arm.lower()) for arm in job['arms']] if job['kind']!='network-control' else [('F-NET CONTROL','network-control')]
        loaded=[]
        for label,name in columns:
            try:
                if source is None:
                    raise ValueError('no retained attempt')
                meta,pixels=M.read_capture(source,name)
                relative=(source/(name+'.png')).relative_to(output).as_posix()
                if relative not in all_artifacts:
                    raise ValueError('capture absent from the durable artifact inventory')
                loaded.append((label,name,meta,Image.fromarray(pixels)))
            except (ValueError,FileNotFoundError,KeyError,AssertionError) as error:
                loaded.append((label,name,None,None))
                missing.append(dict(**provenance,column=label,reason=str(error)))
        base_meta=next((meta for _,_,meta,_ in loaded if meta),None)
        disc=base_meta['state']['disc'] if base_meta else dict(x=220,y=6,width=100,height=100)
        cx,cy,r=disc['x']+disc['width']/2,disc['y']+disc['height']/2,disc['width']/2
        crops={'full':[0,0,325,530], 'moon':[max(0,cx-1.35*r),max(0,cy-1.35*r),min(325,cx+1.35*r),min(530,cy+1.35*r)],
               'context':[150,0,325,175], 'header':[0,10,325,47], 'strap':[160,14,303,43], 'buckle':[145,11,180,45]}
        # Every outside component is retained, including components beyond the
        # filed header crops. This is derived diagnostic evidence only.
        measurement=source.parent/'measurement.json' if source else None
        measured=json.loads(measurement.read_text()) if measurement and measurement.exists() else {}
        evidence=measured.get('evidence',{})
        evidence=evidence.get('expectedObservation',evidence)
        outside=[]
        pair_list=list(evidence.get('comparisons',{}).values())+evidence.get('pairs',[])
        pair_list += [pair for pairs in evidence.get('pairsByArm',{}).values() for pair in pairs]
        for pair in pair_list:
            outside.extend(pair.get('outside',[]))
        points={tuple(pixel['devicePixel']) for pixel in outside}
        component=0
        while points:
            component+=1; seed=points.pop();todo=[seed]; found=[seed]
            while todo:
                x,y=todo.pop()
                for neighbor in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
                    if neighbor in points:
                        points.remove(neighbor);todo.append(neighbor);found.append(neighbor)
            xs,ys=zip(*found);dpr=job['dpr']
            crops['outside-'+str(component)]=[max(0,min(xs)/dpr-2),max(0,min(ys)/dpr-2),min(325,(max(xs)+1)/dpr+2),min(530,(max(ys)+1)/dpr+2)]
        for crop_name,css in crops.items():
            dpr=job['dpr'];bounds=[math.floor(css[0]*dpr),math.floor(css[1]*dpr),math.ceil(css[2]*dpr),math.ceil(css[3]*dpr)]
            width,height=bounds[2]-bounds[0],bounds[3]-bounds[1]
            if min(width,height)<=0:
                raise ValueError('invalid derived crop bounds')
            sheet=Image.new('RGB',(len(columns)*width,height+24),'#0b1020');draw=ImageDraw.Draw(sheet);sources=[]
            for index,(label,name,meta,image) in enumerate(loaded):
                draw.text((index*width+3,3),label,fill='white')
                if image:
                    sheet.paste(image.crop(bounds),(index*width,24))
                    sources.append(dict(column=label,path=(source/(name+'.png')).relative_to(output).as_posix(),sha256=meta['sha256'],
                                        metadata=(source/(name+'.json')).relative_to(output).as_posix(),cropDevice=bounds,cropCSS=css,
                                        observedTier=meta.get('tier'),servedIndexSha256=meta.get('servedIndexSha256'),version=meta.get('version')))
                else:
                    draw.text((index*width+3,30),'NOT_RUN / INCONCLUSIVE',fill='#ff9d9d')
            for scale in (1,3):
                name=job['id']+'-'+crop_name+'-'+str(scale)+'x.png'
                rendered=sheet if scale==1 else sheet.resize((sheet.width*3,sheet.height*3),Image.Resampling.NEAREST)
                write_image(name,rendered,dict(**provenance,kind='native-crop-sheet',crop=crop_name,scale=scale,resampling='nearest-neighbour',sources=sources))
        if measurement and measurement.exists():
            links.append(f'<p><a href="../{html.escape(measurement.relative_to(output).as_posix())}">Raw measurements, every terminator crossing and excluded row, cloud mask, pixel owners and verdicts</a></p>')
            for arm,value in evidence.get('metrics',{}).items():
                if 'terminator' not in value:
                    continue
                try:
                    name='mutant' if job.get('control') else 'base' if arm=='B0' else arm.lower()
                    mc,card=M.read_capture(source,name);mr,ref=M.read_capture(source,'reference')
                    _,_,_,_,_,radius=M.grid(card,mc)
                    svg=terminator_svg(value['terminator'],M.LINEAR[card]@M.Y_WEIGHTS,M.LINEAR[ref]@M.Y_WEIGHTS,radius<.95)
                    filename=job['id']+'-'+arm.lower()+'-crossings.svg';file=directory/filename;file.write_text(svg)
                    records.append(dict(**provenance,kind='derived-crossing-plots',path='viewing/'+filename,
                                        sha256=sha256(file.read_bytes()).hexdigest(),bytes=file.stat().st_size,arm=arm,
                                        sourceHashes=[mc['sha256'],mr['sha256']],maskSha256=value.get('maskSha256'),
                                        measurementSha256=sha256(measurement.read_bytes()).hexdigest(),
                                        measuredRows=len(value['terminator']['rows']),excludedRows=len(value['terminator']['excludedRows'])))
                    links.append(f'<p><a href="{html.escape(filename)}">{html.escape(arm)}: every measured scanline, crossing and excluded row (derived)</a></p>')
                except (ValueError,KeyError,FileNotFoundError,AssertionError) as error:
                    missing.append(dict(**provenance,kind='derived-crossing-plots',arm=arm,reason=str(error)))
        if source:
            for item in all_artifacts.values():
                if item['path'].startswith(event['attempt']+'/captures/') and '.initial.' in item['path']:
                    records.append(dict(**provenance,kind='initial-only-retained',**item))
        # Protocol overlay uses the exact reference mask, never a new aperture.
        try:
            if base_meta and base_meta['state']['truth']['phaseFraction']>.02 and source and any(name=='reference' and image for _,name,_,image in loaded):
                mref,ref=M.read_capture(source,'reference'); moff,off=M.read_capture(source,'offset')
                _,_,_,_,_,rr=M.grid(off,moff);g0=float(np.median((M.LINEAR[off]@M.Y_WEIGHTS)[rr<.9]))
                lit,dark,ap=M.reference_masks(mref,ref,g0)
                diagnostic=Image.fromarray(ref).convert('RGBA'); layer=np.zeros((*lit.shape,4),dtype=np.uint8)
                layer[lit]=[0,255,0,70];layer[dark]=[60,100,255,70]
                diagnostic=Image.alpha_composite(diagnostic,Image.fromarray(layer)).convert('RGB')
                write_image(job['id']+'-mask-diagnostic.png',diagnostic,dict(**provenance,kind='derived-mask-diagnostic',maskSha256=ap['maskSha256'],sources=[mref['sha256'],moff['sha256']],label='NOT A NATIVE CAPTURE'))
        except (ValueError,KeyError,FileNotFoundError,AssertionError) as error:
            missing.append(dict(**provenance,kind='mask-diagnostic',reason=str(error)))
    manifest=dict(schemaVersion='r003f-private-viewing-v2',subject=binding['subject'],bindingSha256=sha256((output/'binding.json').read_bytes()).hexdigest(),
                  status='INCOMPLETE' if missing else 'PREPARED_NOT_VIEWED',records=records,missing=missing,rawPairs=raw_pairs,
                  artifacts=list(all_artifacts.values()),reviewerVerdicts='NOT_OBSERVED',ownerDecisions='NOT_OBSERVED')
    (directory/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    manifest_hash=sha256((directory/'manifest.json').read_bytes()).hexdigest()
    verdict_template=dict(status='PROPOSED',manifestSha256=manifest_hash,subject=binding['subject'],
        sequentialReviewers=[dict(role=role,reviewer=None,date=None,physicalFidelity=None,experientialFidelity=None,viewedCaptureIDs=[],omittedCells=[],residuals=[],verdict='NOT_OBSERVED')
          for role in ['physical','visual-1','visual-2','visual-3','visual-4','visual-5','regression','owner']],displayScale=None)
    (directory/'viewing-verdicts-proposed.json').write_text(json.dumps(verdict_template,indent=2)+'\n')
    raw_links=''.join('<p><a href="../'+html.escape(item['path'])+'">'+html.escape(item['path'])+'</a></p>' for pair in raw_pairs for item in pair['artifacts'] if item['path'].endswith(('.png','.json')))
    (directory/'all-causal-pairs.html').write_text('<!doctype html><meta charset="utf-8"><title>All causal pairs</title>'+raw_links)
    (directory/'index.html').write_text('<!doctype html><meta charset="utf-8"><title>R003F private viewing</title><style>body{background:#0b1020;color:white;font:14px sans-serif}img{max-width:none}video{max-width:100%}.missing{color:#ff9d9d}a{color:#91caff;display:block;margin:8px 0}</style><h1>R003F — private, unaccepted evidence</h1><p>Native rasters at one device pixel per display pixel, plus 3× nearest-neighbour copies. Record display scaling. Separate physical and experiential verdicts; no threshold or choice inferred.</p><p><a href="manifest.json">Hash-bound manifest</a><a href="all-causal-pairs.html">Every causal repeat and no-op control</a><a href="viewing-verdicts-proposed.json">Uncompleted sequential review forms</a></p>'+''.join(links))
    return manifest


def main():
    parser = ArgumentParser()
    parser.add_argument('--job', type=Path)
    parser.add_argument('--captures', type=Path)
    parser.add_argument('--out', type=Path)
    parser.add_argument('--owner', type=Path)
    parser.add_argument('--sheets', type=Path)
    args = parser.parse_args()
    if args.sheets:
        result = private_sheets(args.sheets)
        print(json.dumps(dict(status=result['status'], records=len(result['records']), missing=len(result['missing']))))
        return 0 if not result['missing'] else 2
    parser.error('--job --captures --out are required') if not all((args.job, args.captures, args.out)) else None
    job = json.loads(args.job.read_text()); owner = json.loads(args.owner.read_text()) if args.owner else None
    try:
        result = measure_job(job, args.captures, owner)
    except (ValueError, KeyError, FileNotFoundError, AssertionError, IndexError) as error:
        result = dict(schemaVersion='r003f-job-measurement-v1', state='INCONCLUSIVE', reason=str(error),
                      rows=[dict(id=key, verdict='INCONCLUSIVE', reason='required input not admitted') for key in job['rowIds']])
    args.out.write_text(json.dumps(result, indent=2, allow_nan=False)+'\n')
    print(json.dumps(dict(state=result['state'], rows=len(result['rows']))))
    return {'PASS':0,'FAIL':4,'INCONCLUSIVE':2,'NOT_RUN':2,'OWNER':3}[result['state']]


if __name__ == '__main__':
    sys.exit(main())
