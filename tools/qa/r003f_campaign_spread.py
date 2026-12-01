"""G.0 reporting over admitted native measurements, with the frozen plan as census.

This report is descriptive. It adds no acceptance threshold and does not replace
F-SURF's absolute half-L* gate. The caller verifies the underlying capture bytes.
"""
from collections import defaultdict
from hashlib import sha256
import json
import math
import re

KINDS={'clear','owner','weather','transition','hidden'}
TIERS={'initial':'initial-v5','refined':'refined-terrain'}
SHA=re.compile(r'[0-9a-f]{64}\Z')


def finite(value):
    return type(value) in (int,float) and math.isfinite(value)


def canonical(value):
    return json.dumps(value,sort_keys=True,separators=(',',':'),allow_nan=False)


def _identity(job,arm):
    return dict(kind=job['kind'],scene=job.get('scene',{}),arm=arm,diagnostic=bool(job.get('diagnostic')))


def _metric(record,job,arm):
    if not record.get('admitted') or not record.get('complete'):
        return None,'capture or measurement incomplete'
    if record.get('job')!=job:
        return None,'record differs from the frozen plan cell'
    value=record.get('measurement',{}).get('evidence',{}).get('metrics',{}).get(arm,{})
    if value.get('status')!='MEASURED' or value.get('candidateTier')!=TIERS.get(job['tier']):
        return None,'requested actual tier was not measured'
    if not SHA.fullmatch(str(value.get('captureSha256'))):
        return None,'capture digest missing or malformed'
    if not all(finite(value.get(k)) for k in ('phaseFraction','altitudeDeg')) or type(value.get('waxing')) is not bool:
        return None,'consumed scene unavailable'
    for planned,observed in [('f','phaseFraction'),('wax','waxing'),('alt','altitudeDeg')]:
        if job.get('scene',{}).get(planned) is not None and value[observed]!=job['scene'][planned]:
            return None,'consumed scene differs from planned '+planned
    names=['discMedianLstar','skyLstar','skyLeftLstar','skyLowerLstar']
    names+=['physicalMinusCalendarDisc'] if value['phaseFraction']<=.02 else [
        'litLstar','referenceLstar','litMinusSky','physicalMinusCalendar']
    if not all(finite(value.get(k)) for k in names):
        return None,'required G.0 statistic missing or nonfinite'
    gradient=value.get('skyGradientLstar')
    if not isinstance(gradient,list) or len(gradient)!=2 or not all(finite(v) for v in gradient) or gradient[0]>gradient[1]:
        return None,'admitted-octant gradient spread unavailable'
    return dict(cell=job['id'],attempt=record.get('attempt'),engine=job['engine'],dpr=job['dpr'],tier=job['tier'],
                captureSha256=value['captureSha256'],scene={k:value[k] for k in ('phaseFraction','waxing','altitudeDeg')},
                statistics={k:value[k] for k in names},gradientSpreadLstar=gradient),None


def reduce_spreads(records,plan):
    groups=defaultdict(list);by_id=defaultdict(list)
    for record in records:by_id[record['job']['id']].append(record)
    for job in plan['jobs']:
        if job['kind'] in KINDS and not job.get('control'):
            for arm in job['arms']:groups[canonical(_identity(job,arm))].append(job)
    results=[]
    for key,jobs in sorted(groups.items()):
        identity=json.loads(key);cells=[];missing=[];invalid=[];duplicates=[]
        for job in jobs:
            found=by_id.get(job['id'],[])
            if len(found)>1:
                duplicates.append(job['id']);continue
            if not found or not found[0].get('complete'):
                missing.append(job['id']);continue
            value,reason=_metric(found[0],job,identity['arm'])
            if reason:invalid.append(dict(cell=job['id'],reason=reason))
            else:cells.append(value)
        # _metric has admitted finite numeric phase/altitude and a strict Boolean sense.
        # Compare those values exactly, not JSON spellings such as -20 versus -20.0.
        # Retain original values in cells and inputSha256; no evidence bytes are normalised.
        if cells and any(v['scene']!=cells[0]['scene'] for v in cells[1:]):
            invalid.append(dict(reason='consumed scenes differ across the matched engine/DPR/tier population'))
        tiers=sorted({j['tier'] for j in jobs});extrema={};gradients={};differences=[]
        for tier in tiers:
            values=[c for c in cells if c['tier']==tier]
            extrema[tier]={name:[min(v['statistics'][name] for v in values),max(v['statistics'][name] for v in values)]
                           for name in values[0]['statistics']} if values else {}
            gradients[tier]=[min(v['gradientSpreadLstar'][0] for v in values),max(v['gradientSpreadLstar'][1] for v in values)] if values else None
        paired=defaultdict(dict)
        for value in cells:paired[(value['engine'],value['dpr'])][value['tier']]=value
        for (engine,dpr),pair in sorted(paired.items()):
            if set(pair)=={'initial','refined'}:
                initial,refined=pair['initial'],pair['refined']
                if set(initial['statistics'])!=set(refined['statistics']):
                    invalid.append(dict(engine=engine,dpr=dpr,reason='tier statistic populations differ'));continue
                differences.append(dict(engine=engine,dpr=dpr,
                    deltasLstar={name:refined['statistics'][name]-initial['statistics'][name] for name in initial['statistics']},
                    gradientEndpointDeltasLstar=[refined['gradientSpreadLstar'][i]-initial['gradientSpreadLstar'][i] for i in (0,1)],
                    captures={tier:value['captureSha256'] for tier,value in pair.items()}))
        verdict='FAIL' if duplicates else 'INCONCLUSIVE' if invalid else 'NOT_RUN' if missing else 'PASS'
        results.append(dict(identity=identity,verdict=verdict,complete=verdict=='PASS',
            population=dict(engines=sorted({j['engine'] for j in jobs}),dprs=sorted({j['dpr'] for j in jobs}),tiers=tiers,
                            requiredCells=len(jobs),observedCells=len(cells),authority='exact frozen plan; row-specific DPR restrictions retained'),
            minMaxByTier=extrema,refinedMinusInitial=differences,gradientSpreadByTier=gradients,cells=cells,
            missingCells=missing,invalidCells=invalid,duplicateCells=duplicates,
            inputSha256=sha256(canonical(dict(required=jobs,cells=cells)).encode()).hexdigest()))
    states={r['verdict'] for r in results}
    verdict=next((v for v in ('FAIL','INCONCLUSIVE','NOT_RUN') if v in states),'PASS' if results else 'NOT_RUN')
    return dict(schemaVersion='r003f-g0-spread-v1',verdict=verdict,complete=bool(results) and verdict=='PASS',groups=results,
                scope='G.0 descriptive spreads over every planned non-control metric cell; signed refined minus initial; no added threshold')
