"""Reduce the frozen R003F campaign without turning acquisition into acceptance.

Only journal-bound measurements and capture files enter numerical reducers.
Earlier failures remain visible across retries. The two explicit post-capture
inputs (owner decisions and causal mechanism reviews) bind the subject or the
complete causal input digest and never alter the retained measurements.
"""
from argparse import ArgumentParser
from collections import defaultdict
from contextlib import contextmanager
from copy import deepcopy
from datetime import date, datetime, timezone
from functools import lru_cache
from hashlib import sha256
import json
import math
import os
from pathlib import Path
import re
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile

import r003f_metrics as M
import r003f_campaign_spread as S

SCHEMA = 'r003f-campaign-aggregate-v1'
ARMS = ['B0','B1c','B4','B6','B0-T','B1c-T','B4-T','B6-T']
ALTITUDES = [-30,-6,-4,-3,-2.05,-2,-1.95,-1.5,-1,-.5,0,1,2,3,4,6,10]
TREATMENTS = ['shipped','wide','filter_off','moon_away','hour_left','hour_right']
ROWS = ['F-P0','F-NET','F-GAIN','F-KT',*[f'F-LEG-{n}' for n in range(1,5)],
        'F-D','F-DB',*[f'F-INV-{n}' for n in range(1,6)],*[f'F-OUT-{n}' for n in range(1,4)],
        'F-TR-1','F-TR-2','F-SURF','F-REG','F-OWN-1','F-OWN-2','F-REV','F-DEL']
SHA = re.compile(r'[0-9a-f]{64}\Z')


class IntegrityError(ValueError):
    pass


def finite(value):
    return type(value) in (int,float) and math.isfinite(value)


def canonical(value):
    # JS JSON.stringify emits integral doubles as integers. The registered
    # plan contains no nonintegral exponents outside Python's matching range.
    def normalized(item):
        if isinstance(item,dict):
            return {key:normalized(value) for key,value in item.items()}
        if isinstance(item,list):
            return [normalized(value) for value in item]
        if isinstance(item,float):
            if not math.isfinite(item):
                raise IntegrityError('nonfinite JSON number')
            if item.is_integer():
                return int(item)
        return item
    return json.dumps(normalized(value),sort_keys=True,separators=(',',':'),ensure_ascii=False,allow_nan=False)


def digest(value):
    return sha256(canonical(value).encode('utf8')).hexdigest()


def hash_file(path):
    value=sha256()
    with Path(path).open('rb') as stream:
        for block in iter(lambda:stream.read(1024*1024),b''):
            value.update(block)
    return value.hexdigest()


def parse_json(text):
    def pairs(values):
        result={}
        for key,value in values:
            if key in result:
                raise IntegrityError('duplicate JSON key: '+key)
            result[key]=value
        return result
    return json.loads(text,object_pairs_hook=pairs,
                      parse_constant=lambda value:(_ for _ in ()).throw(IntegrityError('nonfinite JSON: '+value)))


def read_json(path):
    return parse_json(Path(path).read_text(encoding='utf8'))


def under(root,relative):
    if not isinstance(relative,str) or not relative or '\\' in relative:
        raise IntegrityError('invalid artifact path')
    value=Path(relative)
    if value.is_absolute() or '..' in value.parts:
        raise IntegrityError('artifact path escapes the campaign')
    root=Path(root).resolve();target=root/value
    for part in [target,*target.parents]:
        if part==root:
            break
        if part.is_symlink():
            raise IntegrityError('symlink is not a retained artifact')
    if not target.resolve().is_relative_to(root):
        raise IntegrityError('artifact path escapes the campaign')
    return target


def row(verdict,reason=None,**values):
    return dict(verdict=verdict,**({'reason':reason} if reason else {}),**values)


def combine(values,empty='NOT_RUN'):
    statuses=[value for value in values if value not in ('NOT_APPLICABLE',None)]
    for status in ('FAIL','NOT_RUN','INCONCLUSIVE','OWNER'):
        if status in statuses:
            return status
    return 'PASS' if statuses and all(value=='PASS' for value in statuses) else empty


def failure_signals(value,allow_expected=False,location='root'):
    """Find ordinary failures, including ones hidden under a successful parent.

    expectedObservation is the one reserved namespace for rejected seeded
    control evidence. A normal candidate cannot use it to hide a failure.
    """
    if value=='FAIL':
        return [location]
    found=[]
    if isinstance(value,dict):
        alternatives=_valid_fout3_disjunction(value)
        for key,child in value.items():
            if key=='expectedObservation' and allow_expected:
                continue
            if key in ('reason','description','scope','limitations'):
                continue
            if alternatives and key in ('groups','mechanismReview','mechanismInput','branches'):
                continue
            if child=='FAIL':
                found.append(location+'.'+key)
            elif isinstance(child,(dict,list)):
                found.extend(failure_signals(child,allow_expected,location+'.'+key))
    elif isinstance(value,list):
        for index,child in enumerate(value):
            found.extend(failure_signals(child,allow_expected,f'{location}[{index}]'))
    return found


def unavailable_signals(value):
    if isinstance(value,dict):
        alternatives=_valid_fout3_disjunction(value)
        return (any(value.get(key) in ('NOT_RUN','INCONCLUSIVE') for key in ('verdict','state','status'))
                or any(unavailable_signals(child) for key,child in value.items()
                       if key!='expectedObservation' and not (alternatives and key in ('groups','mechanismReview','mechanismInput','branches'))))
    return isinstance(value,list) and any(unavailable_signals(child) for child in value)


def planned_scene_observation(scene,phase,waxing,altitude):
    for key,observed in (('f',phase),('wax',waxing),('alt',altitude)):
        wanted=scene.get(key)
        if wanted is None:
            continue
        if (key=='wax' and type(observed) is not bool) or (key!='wax' and not finite(observed)):
            return row('NOT_RUN','actual '+key+' observation is unavailable')
        if observed!=wanted:
            return row('FAIL','actual scene differs from the registered '+key,requested=wanted,observed=observed)
    return row('PASS')


def actual_scene(meta):
    if hasattr(M,'actual_scene'):
        return M.actual_scene(meta)
    truth=meta.get('state',{}).get('truth',{});observation=((truth.get('lastConsumed') or {}).get('observation') or {})
    return (observation.get('altitudeDeg',meta.get('altitudeDeg',truth.get('moonAltitudeDeg'))),
            observation.get('phaseFraction',meta.get('phaseFraction',truth.get('phaseFraction'))))


def evidence(record):
    if not record.get('admitted'):
        return {}
    source=record.get('measurement',{}).get('evidence',{})
    if record['job'].get('control') and isinstance(source.get('expectedObservation'),dict):
        return source['expectedObservation']
    return source


def _safe_network_control(job,measurement):
    if job.get('expectedFailure') is not True:
        return False
    for item in measurement.get('rows',[]):
        observation=item.get('expectedObservation',item.get('network',{}))
        count=observation.get('seededControlCount',0);controls=observation.get('controls',[])
        if (item.get('id')=='F-NET' and type(count) is int and count>0 and len(controls)==count
                and observation.get('actualAllowedOffLoopback')==count and observation.get('routeContinuedOffLoopback')==count
                and observation.get('actualExternalResponses')==0 and observation.get('refusedAtProxy',0)>=count
                and observation.get('ok') is False and observation.get('proofComplete') is True
                and all(control.get('kind')=='exact-url-classify-continue' and control.get('status')=='DETECTED'
                        and control.get('url')=='http://r003f-negative.invalid/control' and control.get('observedContinues')==1
                        and control.get('observedProxyRefusals',0)>=1 and control.get('actualExternalResponses')==0
                        and control.get('classifierRestored') is True and SHA.fullmatch(str(control.get('mutationSha256','')))
                        for control in controls)):
            return True
    return False


def capture_file(record,name,suffix):
    if not isinstance(name,str) or not re.fullmatch(r'[A-Za-z0-9_.-]+',name):
        raise IntegrityError('capture reference is not a basename')
    relative=name+suffix;file=under(record['root'],relative)
    declared=record.get('artifacts',{}).get(relative)
    if not declared or not SHA.fullmatch(declared):
        raise IntegrityError('capture is absent from journal inventory: '+relative)
    if not file.is_file() or hash_file(file)!=declared:
        raise IntegrityError('capture file digest differs: '+relative)
    return file


def capture_meta(record,name,expected_sha=None):
    meta=read_json(capture_file(record,name,'.json'))
    png=capture_file(record,name,'.png');actual=hash_file(png)
    if actual!=meta.get('sha256') or (expected_sha is not None and actual!=expected_sha):
        raise IntegrityError('PNG/metadata/reference digest differs: '+name)
    return meta


def _capture_completeness(record):
    job=record['job'];directory=record['root'];issues=[]
    network_rows=[item for item in record['measurement'].get('rows',[]) if item.get('id')=='F-NET']
    if 'network.json' not in record.get('artifacts',{}):
        return False,['durable network receipt missing']
    network=read_json(capture_file(record,'network','.json'))
    if not network_rows or any(item.get('expectedObservation',item.get('network'))!=network for item in network_rows):
        raise IntegrityError('F-NET measurement differs from the durable network receipt')
    if _safe_network_control(job,record['measurement']):
        return True,[]
    manifest=read_json(directory/'captures.json') if 'captures.json' in record['artifacts'] else {}
    if manifest.get('status')!='COMPLETE':
        issues.append('capture manifest is incomplete')
    cells_path=directory.parent/'cells.json'
    expected=read_json(cells_path) if cells_path.is_file() and record.get('cellsBound') else []
    actual=manifest.get('cells',[])
    if not expected or not isinstance(actual,list) or len({c.get('id') for c in actual})!=len(actual):
        return False,issues+['requested cell inventory is missing or duplicated']
    by_id={c['id']:c for c in actual if isinstance(c,dict) and 'id' in c}
    for cell in expected:
        name=cell.get('id');observed=by_id.get(name,{})
        if observed.get('status')!='CAPTURED':
            issues.append(str(name)+': requested capture not completed');continue
        try:
            if cell.get('motion'):
                meta=read_json(capture_file(record,name,'.json'))
                if meta.get('status')!='CAPTURED':
                    issues.append(name+': motion receipt incomplete')
                frames=read_json(capture_file(record,name,'.frames.json'))
                if frames!=evidence(record).get('frames'):
                    raise IntegrityError('measurement frames differ from durable raw sequence')
                for frame in frames:
                    capture_meta(record,frame.get('capture'),frame.get('sha256'))
                    for role in ('reference','g0'):
                        associated=frame.get(role)
                        if associated:
                            capture_meta(record,associated.get('capture'),associated.get('sha256'))
                clip=meta.get('clip',{})
                if not clip.get('file') or record['artifacts'].get(clip['file'])!=clip.get('sha256'):
                    issues.append(name+': hash-bound clip unavailable')
            else:
                meta=capture_meta(record,name,observed.get('sha256'))
                for key,want in (('engine',job['engine']),('dpr',job['dpr']),('arm',cell.get('arm','B0'))):
                    if meta.get(key)!=want:
                        raise IntegrityError('capture differs from planned '+key)
                if not meta.get('version') or meta.get('status')!='CAPTURED':
                    issues.append(name+': engine version or successful capture receipt missing')
                altitude,phase=actual_scene(meta)
                scene=planned_scene_observation(cell,phase,meta.get('state',{}).get('truth',{}).get('waxing'),altitude)
                if scene['verdict']=='FAIL':
                    raise IntegrityError(name+': '+scene['reason'])
                if scene['verdict']!='PASS':
                    issues.append(name+': '+scene['reason'])
                if meta.get('requestedTierObserved') is False:
                    issues.append(name+': requested tier was not observed')
        except FileNotFoundError:
            issues.append(str(name)+': capture file missing')
    if set(by_id)!={c.get('id') for c in expected}:
        issues.append('observed cell set differs from requested cell set')
    return not issues,issues


def _recipes_for_plan(plan):
    # One bounded local call, never one process per browser cell. This uses the
    # already hash-checked inert planner, not an executable from the evidence.
    script="const fs=require('node:fs'),m=require(process.argv[1]),p=JSON.parse(fs.readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(Object.fromEntries(p.jobs.map(j=>[j.id,m.recipes(j)]))))"
    result=subprocess.run(['node','-e',script,str(Path(__file__).with_name('r003f_campaign_plan.cjs'))],
                          input=canonical(plan),capture_output=True,text=True,timeout=30,check=False)
    if result.returncode:
        raise IntegrityError('registered acquisition recipes could not be re-derived')
    return parse_json(result.stdout)


def _campaign_header(output):
    """Admit immutable identity without promoting any current attempt evidence.

    Historical outcomes use this boundary even when a later attempt is
    malformed. Raw journal length/line count are only bounds; each reused
    outcome must still prove its exact saved prefix hash and event count.
    """
    output=Path(output).resolve()
    binding_bytes=(output/'binding.json').read_bytes();plan_bytes=(output/'plan.json').read_bytes()
    binding=parse_json(binding_bytes.decode('utf8'));plan=parse_json(plan_bytes.decode('utf8'))
    if binding.get('planSha256')!=digest(plan):
        raise IntegrityError('plan.json differs from the immutable binding')
    if binding.get('campaign')!=plan.get('campaign') or bool(binding.get('diagnose'))!=bool(plan.get('diagnose')):
        raise IntegrityError('campaign identity differs between binding and plan')
    if plan.get('schemaVersion')!='r003f-plan-v1' or not isinstance(plan.get('jobs'),list):
        raise IntegrityError('unsupported or missing plan')
    for name,want in binding.get('instruments',{}).items():
        if (not isinstance(name,str) or not re.fullmatch(r'[A-Za-z0-9_.-]+(?:/[A-Za-z0-9_.-]+)*',name)
                or Path(name).as_posix()!=name or any(part in ('.','..') for part in name.split('/'))
                or not SHA.fullmatch(str(want))):
            raise IntegrityError('invalid instrument identity')
        file=under(Path(__file__).parent,name)
        if not file.is_file() or hash_file(file)!=want:
            raise IntegrityError('loaded instrument differs from capture binding: '+name)
    jobs={job['id']:job for job in plan['jobs']}
    if len(jobs)!=len(plan['jobs']) or any(not re.fullmatch(r'[a-z0-9][a-z0-9_-]*',key) for key in jobs):
        raise IntegrityError('duplicate or invalid plan cell identity')
    journal=output/'attempts.jsonl'
    journal_bytes=journal.read_bytes() if journal.exists() else b''
    return dict(binding=binding,plan=plan,jobs=jobs,_journalBytes=journal_bytes,
                integrity=row('PASS',journalSha256=sha256(journal_bytes).hexdigest(),journalBytes=len(journal_bytes),
                              journalEvents=sum(bool(line.strip()) for line in journal_bytes.splitlines()),
                              bindingSha256=sha256(binding_bytes).hexdigest(),planSha256=sha256(plan_bytes).hexdigest()))


def load_campaign(output):
    output=Path(output).resolve();header=_campaign_header(output)
    binding,plan,jobs=header['binding'],header['plan'],header['jobs']
    journal=output/'attempts.jsonl';events=[];opened={};histories=defaultdict(list);failures=[];recipes=None
    journal_bytes=header['_journalBytes']
    if journal.exists():
        for line in journal_bytes.decode('utf8').splitlines():
            if line.strip():
                event=parse_json(line)
                if event.get('seq')!=len(events)+1 or event.get('kind') not in ('BEGIN','END') or event.get('id') not in jobs:
                    raise IntegrityError('invalid attempt journal sequence or cell identity')
                attempt=event.get('attempt')
                if not isinstance(attempt,str) or not re.fullmatch(re.escape(event['id'])+r'--[1-9][0-9]*',attempt):
                    raise IntegrityError('attempt identity differs from its cell')
                if event['kind']=='BEGIN':
                    if attempt in opened:
                        raise IntegrityError('attempt begins twice')
                    opened[attempt]=dict(event,terminal=False)
                else:
                    start=opened.get(attempt)
                    if not start or start['terminal'] or start['id']!=event['id']:
                        raise IntegrityError('attempt end has no unique matching begin')
                    start['terminal']=True;result=event.get('result',{});job=jobs[event['id']]
                    inventory={}
                    for artifact in result.get('artifacts',[]):
                        relative=artifact.get('path');want=artifact.get('sha256')
                        if not isinstance(relative,str) or not relative.startswith(attempt+'/') or relative in inventory:
                            raise IntegrityError('artifact is duplicated or belongs to another attempt')
                        file=under(output,relative)
                        if not SHA.fullmatch(str(want)) or not file.is_file() or hash_file(file)!=want:
                            raise IntegrityError('retained artifact digest differs: '+relative)
                        inventory[relative]=want
                    job_path=attempt+'/job.json';measurement_path=attempt+'/measurement.json'
                    admitted=job_path in inventory and measurement_path in inventory
                    if job_path in inventory and read_json(output/job_path)!=job:
                        raise IntegrityError('attempt job.json differs from the frozen plan')
                    if attempt+'/cells.json' in inventory:
                        if recipes is None:recipes=_recipes_for_plan(plan)
                        if read_json(output/attempt/'cells.json')!=recipes.get(job['id']):
                            raise IntegrityError('requested acquisition cells differ from the registered frozen-plan recipe')
                    measurement=read_json(output/measurement_path) if admitted else {}
                    if admitted:
                        for key in ('schemaVersion','rows','evidence'):
                            if measurement.get(key)!=result.get(key):
                                raise IntegrityError('journal differs from durable measurement: '+key)
                    allow_expected=bool(job.get('control')) or _safe_network_control(job,measurement or result)
                    for source,packet in (('journal',result),('measurement',measurement)):
                        for path in failure_signals(packet,allow_expected,source):
                            failures.append(dict(cell=job['id'],attempt=attempt,path=path))
                    prefix=attempt+'/captures/'
                    record=dict(job=job,attempt=attempt,measurement=measurement,result=result,admitted=admitted,
                                root=output/attempt/'captures',inventory=inventory,
                                artifacts={key[len(prefix):]:value for key,value in inventory.items() if key.startswith(prefix)},
                                cellsBound=attempt+'/cells.json' in inventory,complete=False)
                    record['complete'],record['missing']=_capture_completeness(record) if admitted else (False,['durable measurement or job receipt missing'])
                    histories[job['id']].append(record)
                events.append(event)
    records=[]
    for job in plan['jobs']:
        history=histories[job['id']]
        pending=[value for value in opened.values() if value['id']==job['id'] and not value['terminal']]
        if pending and (not history or pending[-1]['seq']>max(e['seq'] for e in events if e['kind']=='END' and e['id']==job['id'])):
            records.append(dict(job=job,attempt=pending[-1]['attempt'],measurement={},admitted=False,complete=False,
                                root=output/pending[-1]['attempt']/'captures',artifacts={},missing=['attempt interrupted before a durable end']))
        elif history:
            records.append(history[-1])
        else:
            records.append(dict(job=job,attempt=None,measurement={},admitted=False,complete=False,
                                root=output,artifacts={},missing=['cell was not executed']))
    return dict(binding=binding,plan=plan,records=records,histories=dict(histories),failures=failures,
                integrity=dict(header['integrity'],verifiedArtifacts=sum(len(r.get('inventory',{})) for h in histories.values() for r in h)))


@lru_cache(maxsize=4)
def _registered_plan(campaign,diagnose,source_sha):
    script="process.stdout.write(JSON.stringify(require(process.argv[1]).createPlan(process.argv[2],{diagnose:process.argv[3]==='true'})))"
    result=subprocess.run(['node','-e',script,str(Path(__file__).with_name('r003f_campaign_plan.cjs')),campaign,str(diagnose).lower()],
                          capture_output=True,text=True,timeout=30,check=False)
    if result.returncode:
        raise ValueError('registered planner did not return its population')
    return json.loads(result.stdout)


def population_binding(plan):
    try:
        source=Path(__file__).with_name('r003f_campaign_plan.cjs')
        required=_registered_plan(plan.get('campaign'),bool(plan.get('diagnose')),hash_file(source))
        actual={j['id']:j for j in plan['jobs']};expected={j['id']:j for j in required['jobs']}
        missing=sorted(set(expected)-set(actual));extra=sorted(set(actual)-set(expected))
        altered=sorted(key for key in set(actual)&set(expected) if actual[key]!=expected[key])
        okay=digest(plan)==digest(required)
        return row('PASS' if okay else 'NOT_RUN',None if okay else 'frozen plan is not the full registered population',
                   registeredPlanSha256=digest(required),frozenPlanSha256=digest(plan),registeredJobs=len(expected),
                   frozenJobs=len(actual),missingCount=len(missing),missingSample=missing[:20],extra=extra,altered=altered)
    except (OSError,ValueError,subprocess.TimeoutExpired) as error:
        return row('NOT_RUN','registered population could not be verified: '+str(error))


def admit_owner(owner,subject):
    if owner is None:
        return row('OWNER','dated owner threshold decisions have not been supplied',applied=False)
    try:
        packet=read_json(owner) if isinstance(owner,(str,Path)) else deepcopy(owner)
        if packet.get('schemaVersion')!='r003f-owner-decisions-v1' or packet.get('subject')!=subject:
            raise ValueError('owner receipt schema or exact subject differs')
        if not isinstance(packet.get('receipt'),str) or not packet['receipt'].strip():
            raise ValueError('owner receipt link or identity missing')
        if not re.fullmatch(r'\d{4}-\d{2}-\d{2}',str(packet.get('date'))):
            raise ValueError('owner receipt date must be YYYY-MM-DD')
        date.fromisoformat(packet['date'])
        if not all(finite(packet.get(key)) for key in ('F_L','M_D')) or 'F_U' not in packet or (packet['F_U'] is not None and not finite(packet['F_U'])):
            raise ValueError('F_L, explicit optional F_U disposition and M_D must be supplied')
        return row('PASS',applied=True,sha256=hash_file(owner) if isinstance(owner,(str,Path)) else digest(packet),decisions=packet)
    except (OSError,ValueError,TypeError) as error:
        return row('FAIL','owner decisions not admitted: '+str(error),applied=False)


def owner_rows(record,owner):
    source=evidence(record);groups=defaultdict(list)
    for arm,value in source.get('metrics',{}).items():
        if value.get('status')!='MEASURED':
            groups['F-LEG'].append(row('NOT_RUN','native metric missing',arm=arm));groups['F-D'].append(row('NOT_RUN',arm=arm));continue
        contributions=M.p1_row_verdicts(value,owner,source.get('baseline'))
        leg=[item for item in contributions if item['id'] in ('F-LEG/F_L','F-LEG/hidden-control')]
        if value.get('phaseFraction',1)<=.02:
            leg=[row('PASS','G.0 disc statistics retained; no sunlit threshold applies',applies=False)]
        groups['F-LEG'].extend(dict(arm=arm,**item) for item in leg)
        groups['F-D'].extend(dict(arm=arm,**item) for item in contributions if item['id'] in ('F-D/D1','F-D/D2'))
        groups['F-D'].append(dict(arm=arm,**source.get('light',{}).get(arm,row('NOT_RUN','consumed light observation missing'))))
    if record['job']['kind']=='weather':
        groups['F-LEG'].extend(source.get('cloud',{}).values())
    return {key:row(combine(v['verdict'] for v in values),contributions=values) for key,values in groups.items()}


def es_rows(record,owner=None,strap=None):
    """Re-evaluate E-S from retained pixels, never from an owner's bare rectangle."""
    from r003f_campaign_measure import outside_preservation
    source=evidence(record);values={};authority=None
    if (strap and strap.get('verdict')=='PASS' and strap.get('cohortComplete') is True
            and strap.get('fixtureWidthWithinOneCode') is True and strap.get('effectRectangleCSS') is not None
            and finite(strap.get('fixtureWidthMaximumCode')) and 0<=strap['fixtureWidthMaximumCode']<=1):
        authority=dict(evidenceDigest=strap['inputDigest'],rectangle=strap['effectRectangleCSS'],maxCode=strap['fixtureWidthMaximumCode'])
    try:
        for name in ('base','repeat'):capture_meta(record,name)
        base_meta,base=M.read_capture(record['root'],'base');repeat_meta,repeated=M.read_capture(record['root'],'repeat')
        for arm in record['job']['arms']:
            name='base' if arm=='B0' else arm.lower();meta=capture_meta(record,name)
            _,candidate=M.read_capture(record['root'],name)
            for key in ('engine','version','dpr','contextGroup','contextSerial'):
                if meta.get(key) is None or meta.get(key)!=base_meta.get(key) or repeat_meta.get(key)!=base_meta.get(key):
                    raise IntegrityError('E-S pixels are not the same bound session: '+key)
            raw=outside_preservation(meta,base,repeated,candidate)
            stored=source.get('comparisons',{}).get(arm,{}).get('preservation')
            if stored!=raw:
                raise IntegrityError('E-S stored observation differs from bound base/repeat/candidate pixels')
            decision=outside_preservation(meta,base,repeated,candidate,owner,es_authority=authority) if owner else deepcopy(raw)
            # A malformed or stale owner authority cannot be an accepted exception.
            if owner and owner.get('E_S') and raw.get('verdict')=='OWNER' and authority is None:
                decision=row('INCONCLUSIVE','E-S requires a complete PASS F-OUT-2 cohort with its exact rectangle and maximum code')
            values[arm]=dict(rawObservation=raw,ownerDecision=decision,verdict=decision['verdict'],
                             captureSha256=meta['sha256'],baselineSha256=base_meta['sha256'],repeatSha256=repeat_meta['sha256'])
        return row(combine(v['verdict'] for v in values.values()),cells=values,causalAuthority=authority,
                   measured=True,ownerReceiptDigest=digest(owner) if owner else None)
    except (OSError,ValueError,TypeError,KeyError) as error:
        return row('INCONCLUSIVE','E-S measurement/authority not admitted: '+str(error),cells=values,measured=False)


def scene_key(job,omit=()):
    scene={key:value for key,value in job.get('scene',{}).items() if key not in omit}
    return canonical(dict(engine=job.get('engine'),dpr=job.get('dpr'),kind=job.get('kind'),scene=scene))


def reduce_surface(records,controls=False):
    groups=defaultdict(dict);duplicates=[]
    kinds={'mutation-surface'} if controls else {'clear','owner','weather'}
    for record in records:
        job=record['job']
        if job['kind'] not in kinds or job.get('diagnostic'):
            continue
        for arm in job['arms']:
            key=scene_key(job)+'|'+arm
            if job['tier'] in groups[key]:
                duplicates.append(job['id'])
            groups[key][job['tier']]=(record,arm)
    results=[]
    for key,pair in sorted(groups.items()):
        identity=json.loads(key.rsplit('|',1)[0]);identity['arm']=key.rsplit('|',1)[1]
        if set(pair)!={'initial','refined'}:
            results.append(row('NOT_RUN','matched initial/refined cell missing',identity=identity));continue
        values={tier:evidence(record).get('metrics',{}).get(arm,{}) for tier,(record,arm) in pair.items()}
        if (any(not pair[tier][0].get('complete') or values[tier].get('status')!='MEASURED' for tier in pair)
                or values['initial'].get('candidateTier')!='initial-v5'
                or values['refined'].get('candidateTier')!='refined-terrain'):
            results.append(row('NOT_RUN','both requested actual tiers were not measured',identity=identity));continue
        initial,refined=values['initial'],values['refined']
        scene=planned_scene_observation(identity['scene'],initial.get('phaseFraction'),initial.get('waxing'),initial.get('altitudeDeg'))
        if scene['verdict']!='PASS':
            results.append(dict(identity=identity,**scene));continue
        if any(initial.get(name)!=refined.get(name) for name in ('phaseFraction','waxing','altitudeDeg','referenceGeometry')):
            results.append(row('INCONCLUSIVE','initial/refined scene or physical mask geometry differs',identity=identity));continue
        statistic='discMedianLstar' if initial.get('phaseFraction',1)<=.02 else 'litLstar'
        names=[statistic] if statistic=='discMedianLstar' else ['litLstar','litMinusSky']
        if any(not finite(value.get(name)) for value in values.values() for name in names):
            results.append(row('NOT_RUN','required tier brightness metric missing',identity=identity,statistic=statistic));continue
        signed={name:refined[name]-initial[name] for name in names}
        deltas={name:abs(value) for name,value in signed.items()};maximum=max(deltas.values())
        results.append(row('PASS' if maximum<=.5 else 'FAIL',identity=identity,statistic=statistic,deltasLstar=deltas,
                           signedRefinedMinusInitialLstar=signed,
                           maximumDeltaLstar=maximum,limitLstar=.5,
                           captures={tier:value.get('captureSha256') for tier,value in values.items()},
                           attempts={tier:pair[tier][0].get('attempt') for tier in pair}))
    return row('FAIL' if duplicates else combine(g['verdict'] for g in results),groups=results,
               duplicateCells=duplicates,cohortComplete=bool(results) and not duplicates and all(g['verdict'] in ('PASS','FAIL') for g in results),
               scope='native initial/refined brightness; initial.test byte-identity qualification is a separate offline receipt')


def reduce_transitions(records,controls=False):
    groups=defaultdict(dict);duplicates=[]
    kind='mutation-transition' if controls else 'transition'
    for record in records:
        job=record['job']
        if job['kind']!=kind:
            continue
        for arm in job['arms']:
            key=scene_key(job,('alt',))+'|'+arm;alt=job.get('scene',{}).get('alt')
            if alt in groups[key]:
                duplicates.append(job['id'])
            groups[key][alt]=(record,arm)
    results=[];db1_all=[];db2_all=[]
    for key,grid in sorted(groups.items()):
        identity=json.loads(key.rsplit('|',1)[0]);identity['arm']=key.rsplit('|',1)[1]
        missing=[alt for alt in ALTITUDES if alt not in grid]
        extra=[alt for alt in grid if alt not in ALTITUDES]
        observations=[];db1=[];db2=[];unavailable=[]
        for alt in ALTITUDES:
            if alt not in grid:
                continue
            record,arm=grid[alt];source=evidence(record);metric=source.get('metrics',{}).get(arm,{})
            light=source.get('light',{}).get(arm,{})
            if not record.get('complete') or metric.get('status')!='MEASURED' or not finite(metric.get('litLstar')):
                unavailable.append(alt);continue
            scene=planned_scene_observation(record['job'].get('scene',{}),metric.get('phaseFraction'),metric.get('waxing'),metric.get('altitudeDeg'))
            if scene['verdict']!='PASS':
                unavailable.append(alt)
                db2.append(dict(altitudeDeg=alt,**scene));continue
            geometry=metric.get('referenceGeometry')
            if (metric.get('altitudeDeg')!=alt or not isinstance(geometry,dict)
                    or any(not finite(geometry.get(k)) for k in ('x','y','width','height'))
                    or min(geometry['width'],geometry['height'])<=0 or not finite(metric.get('skyLstar'))):
                unavailable.append(alt);continue
            beam=light.get('cssBeam')
            try: beam=float(beam)
            except (ValueError,TypeError): beam=None
            if not finite(beam):
                unavailable.append(alt);continue
            observations.append(dict(altitudeDeg=alt,litLstar=metric['litLstar'],skyLstar=metric['skyLstar'],
                                     discGeometry=geometry,radiusCSS=geometry['width']/2,
                                     centreCSS=[geometry['x']+geometry['width']/2,geometry['y']+geometry['height']/2],
                                     beam=beam,up=light.get('up'),captureSha256=metric.get('captureSha256')))
            if -2<alt<4:
                db1.append(dict(altitudeDeg=alt,**source.get('db1',{}).get(arm,row('NOT_RUN','DB1 bound missing'))))
            db2.append(dict(altitudeDeg=alt,**(light if light.get('verdict') else row('NOT_RUN','DB2 consumed weight/light observation missing'))))
        db1_all.extend(db1);db2_all.extend(db2)
        reversals=[dict(before=before['altitudeDeg'],after=after['altitudeDeg'],deltaLstar=after['litLstar']-before['litLstar'])
                   for before,after in zip(observations,observations[1:]) if after['litLstar']<before['litLstar']]
        lookup={v['altitudeDeg']:v for v in observations}
        step=lookup[-1]['litLstar']-lookup[-2]['litLstar'] if -1 in lookup and -2 in lookup else None
        status='FAIL' if reversals or any(item.get('verdict')=='FAIL' for item in db1+db2) else (
            'NOT_RUN' if missing or extra or unavailable else combine(item['verdict'] for item in db1+db2))
        results.append(row(status,identity=identity,requiredAltitudes=ALTITUDES,missingAltitudes=missing,
                           unexpectedAltitudes=extra,unavailableAltitudes=unavailable,observations=observations,
                           reversals=reversals,stepMinus2ToMinus1=step,db1=db1,db2=db2))
    return row('FAIL' if duplicates else combine(g['verdict'] for g in results),groups=results,duplicateCells=duplicates,
               cohortComplete=bool(results) and not duplicates and all(not(g['missingAltitudes'] or g['unexpectedAltitudes'] or g['unavailableAltitudes'])
                   and all(value.get('verdict') in ('PASS','FAIL','NOT_APPLICABLE') for value in g['db1']+g['db2']) for g in results),
               db1=row(combine(v['verdict'] for v in db1_all),observations=db1_all),
               db2=row(combine(v['verdict'] for v in db2_all),observations=db2_all))


def proportion_test(same,changed):
    counts=dict(samePairs=len(same),changedPairs=len(changed))
    if len(same)!=20 or len(changed)!=20 or any(type(value) is not bool for value in same+changed):
        return row('NOT_RUN','exactly twenty admitted pairs per type are required',p=None,**counts)
    a,b=sum(same)/20,sum(changed)/20;pooled=(sum(same)+sum(changed))/40
    if pooled in (0,1):
        return row('INCONCLUSIVE','two-proportion denominator is degenerate',p=None,sameRate=a,changedRate=b,**counts)
    z=(a-b)/math.sqrt(pooled*(1-pooled)*.1);p=math.erfc(abs(z)/math.sqrt(2))
    return row('PASS' if p>.05 else 'FAIL',p=p,sameRate=a,changedRate=b,**counts)


def pair_populations(record):
    source=evidence(record);values=source.get('pairsByArm')
    if isinstance(values,dict):
        return values
    # Compatibility with the earlier one-comparison job. This does not count
    # the shared B0 twice or silently manufacture a B0/B0 candidate trial.
    return {record['job']['arms'][-1]:source.get('pairs',[])} if source.get('pairs') else {}


def pair_roles(job):
    """Cohorts test each arm; a diagnostic has one comparison, with B0 as its reference."""
    if job.get('diagnostic') and not job.get('cohort'):
        return job['arms'][-1:]
    return job['arms']


def _pair_admitted(pair):
    if not isinstance(pair,dict) or pair.get('sameContext') is not True:
        return False
    if any(not SHA.fullmatch(str(pair.get(key,''))) for key in ('first','second')):
        return False
    for region in ('outside','buckle','strap'):
        item=pair.get('diff',{}).get(region,{})
        if type(item.get('count')) is not int or item['count']<0 or not finite(item.get('max')) or not 0<=item['max']<=255:
            return False
    outside=pair.get('outside')
    if not isinstance(outside,list) or len(outside)!=pair['diff']['outside']['count']:
        return False
    for item in outside:
        pixel=item.get('devicePixel');delta=item.get('deltaRGB')
        if (not isinstance(pixel,list) or len(pixel)!=2 or any(type(x) is not int or x<0 for x in pixel)
                or not item.get('owner') or not finite(item.get('distanceToLimbCSS'))
                or not isinstance(delta,list) or len(delta)!=3 or any(type(x) is not int or not -255<=x<=255 for x in delta)):
            return False
    return True


def outside_bounds(pairs,dpr):
    outside=[pixel for pair in pairs for pixel in pair.get('outside',[])];points=[p['devicePixel'] for p in outside]
    rectangle=None
    if points:
        xs,ys=zip(*points);rectangle=dict(x=min(xs)/dpr,y=min(ys)/dpr,width=(max(xs)-min(xs)+1)/dpr,height=(max(ys)-min(ys)+1)/dpr)
    return dict(changedPixelObservations=len(outside),uniqueDevicePixels=len({tuple(p) for p in points}),rectangleCSS=rectangle,
                maximumAbsoluteCode=max((abs(v) for p in outside for v in p['deltaRGB']),default=0),
                signedRGBRanges=[[min((p['deltaRGB'][c] for p in outside),default=0),max((p['deltaRGB'][c] for p in outside),default=0)] for c in range(3)],
                owners=sorted({p['owner'] for p in outside}),
                distanceToLimbCSS=[min((p['distanceToLimbCSS'] for p in outside),default=None),max((p['distanceToLimbCSS'] for p in outside),default=None)])


def causal_digest(records,binding,kind):
    inputs=[]
    for record in records:
        if record['job']['kind']!=kind or record['job'].get('diagnostic'):
            continue
        source=evidence(record)
        inputs.append(dict(job=record['job'],attempt=record.get('attempt'),complete=record.get('complete'),
                           inventory=record.get('inventory',record.get('artifacts',{})),
                           pairsByArm=pair_populations(record),noop=source.get('noop'),noopError=source.get('noopError')))
    return digest(dict(schemaVersion='r003f-causal-input-v1',binding=binding,kind=kind,inputs=sorted(inputs,key=lambda x:x['job']['id'])))


def admit_review(review,input_digest):
    if not review:
        return row('INCONCLUSIVE','hash-bound physical/experiential mechanism review has not been supplied')
    try:
        if review.get('inputDigest')!=input_digest:
            raise ValueError('review input digest differs from the complete current cohort')
        if not isinstance(review.get('receipt'),str) or not review['receipt'].strip():
            raise ValueError('review receipt missing')
        date.fromisoformat(review.get('date',''))
        if not isinstance(review.get('mechanism'),str) or not review['mechanism'].strip():
            raise ValueError('mechanism explanation missing')
        if review.get('coversAllRequiredGroups') is not True:
            raise ValueError('review does not cover every required causal group')
        statuses=[review.get(key) for key in ('verdict','physicalFidelity','experientialFidelity')]
        if any(status not in ('PASS','FAIL') for status in statuses):
            raise ValueError('separate physical and experiential review verdicts required')
        return row(combine(statuses),receipt=review['receipt'],date=review['date'],sha256=digest(review),inputDigest=input_digest)
    except (ValueError,TypeError) as error:
        return row('INCONCLUSIVE','mechanism review not admitted: '+str(error))


def reduce_strap(records,binding,review=None,buckle_report=None):
    groups=defaultdict(lambda:defaultdict(dict));duplicates=[]
    omit=('weatherText','noStrapFilter','style','moonAway','hour')
    for record in records:
        job=record['job']
        if job['kind']!='strap' or job.get('diagnostic'):
            continue
        for arm in dict.fromkeys(job['arms']):
            key=scene_key(job,omit)+'|'+arm;treatment=job.get('treatment');repeat=job.get('repeatIndex')
            if repeat in groups[key][treatment]:
                duplicates.append(job['id']+'|'+arm)
            groups[key][treatment][repeat]=(record,pair_populations(record).get(arm,[]))
    results=[];observed_pairs=[]
    for key,treatments in sorted(groups.items()):
        identity=json.loads(key.rsplit('|',1)[0]);identity['arm']=key.rsplit('|',1)[1]
        parts=[]
        for treatment in TREATMENTS:
            trials=treatments.get(treatment,{});pairs=[];missing=[]
            for index in range(10):
                record,values=trials.get(index,({},[]))
                if not record.get('complete') or len(values)!=1 or not _pair_admitted(values[0]):
                    missing.append(index);continue
                pairs.append(values[0])
            parts.append(row('NOT_RUN' if missing or set(trials)-set(range(10)) else 'PASS',treatment=treatment,
                             requiredPairs=10,admittedPairs=len(pairs),missingRepeatIndices=missing,
                             pairHashes=[[p['first'],p['second']] for p in pairs],
                             outside=outside_bounds(pairs,identity['dpr']),
                             strapMaximumCode=max((p['diff']['strap']['max'] for p in pairs),default=None)))
            observed_pairs.append((identity,treatment,pairs,parts[-1]))
        unexpected=sorted(set(treatments)-set(TREATMENTS))
        results.append(row('NOT_RUN' if unexpected else combine(p['verdict'] for p in parts),identity=identity,
                           treatments=parts,unexpectedTreatments=unexpected))
    complete=bool(results) and not duplicates and all(group['verdict']=='PASS' for group in results)
    input_digest=causal_digest(records,binding,'strap');reviewed=admit_review(review,input_digest)
    rectangle=(review or {}).get('effectRectangleCSS')
    valid_rectangle=(isinstance(rectangle,dict) and all(finite(rectangle.get(key)) for key in ('x','y','width','height'))
                     and min(rectangle['width'],rectangle['height'])>0 and rectangle['x']>=0 and rectangle['y']>=0
                     and rectangle['x']+rectangle['width']<=325 and rectangle['y']+rectangle['height']<=530)
    absent=(review or {}).get('conclusion') in ('effect-absent','effect-removed')
    unclassified=0;any_outside=False;selected_max=0;other_count=0
    def contains(pixel,rect,dpr):
        if not isinstance(rect,dict) or any(not finite(rect.get(key)) for key in ('x','y','width','height')):
            return False
        x,y=[(value+.5)/dpr for value in pixel['devicePixel']]
        return rect['x']<=x<rect['x']+rect['width'] and rect['y']<=y<rect['y']+rect['height']
    for identity,treatment,pairs,part in observed_pairs:
        selected=[];dpr=identity['dpr']
        for pair in pairs:
            points=[]
            for pixel in pair.get('outside',[]):
                any_outside=True
                if valid_rectangle and contains(pixel,rectangle,dpr):
                    points.append(pixel)
                elif (valid_rectangle or absent) and contains(pixel,pair.get('geometry',{}).get('buckle'),dpr):
                    other_count+=1
                else:unclassified+=1
            selected.append({'outside':points})
        part['reviewedEffectBounds']=outside_bounds(selected,dpr)
        if treatment=='shipped':selected_max=max(selected_max,part['reviewedEffectBounds']['maximumAbsoluteCode'])
    other_explained=(not other_count or (buckle_report is not None and buckle_report.get('verdict')=='PASS'
                     and (review or {}).get('otherOutsideEffectRow')=='F-OUT-3'
                     and (review or {}).get('buckleInputDigest')==buckle_report.get('inputDigest')))
    classification_complete=not unclassified and other_explained and (not any_outside or valid_rectangle or absent)
    bounded=classification_complete and selected_max<=1
    status='FAIL' if duplicates else 'NOT_RUN' if not complete else reviewed['verdict']
    if complete and reviewed['verdict']=='PASS':
        status='INCONCLUSIVE' if not classification_complete else 'FAIL' if not bounded else 'PASS'
    return row(status,groups=results,cohortComplete=complete,duplicateCells=duplicates,inputDigest=input_digest,
               mechanismReview=reviewed,fixtureWidthWithinOneCode=bounded,
               fixtureWidthMaximumCode=selected_max,
               effectRectangleCSS=rectangle if valid_rectangle else None,unclassifiedOutsidePixelObservations=unclassified,
               buckleOutsidePixelObservations=other_count,buckleClassificationBound=other_explained,
               ownerESAcceptance='NOT_INFERRED',
               reason='One mechanism must explain both required scenes and all six treatments; zero diffs alone do not establish it')


def _fout3_branches(value):
    """The filed row is a disjunction; a rejected route is not a rejected row."""
    groups=value['groups'];reviewed=value['mechanismReview'];review=value.get('mechanismInput') or {}
    statistical=combine(g[key]['verdict'] for g in groups for key in ('anyRimChange','coarse51PixelsMax16'))
    mechanism=reviewed['verdict']
    if mechanism=='PASS':
        if review.get('outsideChange') is not True:
            mechanism='FAIL' if review.get('outsideChange') is False else 'INCONCLUSIVE'
        elif review.get('hypothesis')=='H-B1' and not value['noOpCoarseSignatureReproducedInEveryGroup']:
            mechanism='FAIL'
    branches=dict(statistical=row(statistical),mechanism=row(mechanism))
    if value['duplicateCells']:
        status='FAIL'
    elif not value['cohortComplete']:
        status='NOT_RUN'
    elif not value['rasterVerified']:
        status='INCONCLUSIVE'
    elif 'PASS' in (statistical,mechanism):
        status='PASS'
    elif statistical==mechanism=='FAIL':
        status='FAIL'
    else:
        status='INCONCLUSIVE'
    return branches,status


def _valid_fout3_disjunction(value):
    """Only this re-derived OR shape may contain a nonterminal failed branch.

    Unknown nested failures, forged branch verdicts and mismatched review inputs
    retain the ordinary recursive scanner behavior.
    """
    if not isinstance(value,dict) or value.get('schemaVersion')!='r003f-fout3-disjunction-v1' or value.get('acceptanceRow')!='F-OUT-3':
        return False
    try:
        if value.get('operator')!='OR' or not isinstance(value.get('groups'),list):return False
        for group in value['groups']:
            for key in ('anyRimChange','coarse51PixelsMax16'):
                stat=group[key];counts=[stat.get('samePairs'),stat.get('changedPairs')]
                if any(type(n) is not int or not 0<=n<=20 for n in counts):return False
                if counts!=[20,20]:
                    if stat!=proportion_test(*[[False]*n for n in counts]):return False
                    continue
                hits=[stat.get('sameRate',-1)*20,stat.get('changedRate',-1)*20]
                if any(not finite(n) or not 0<=n<=20 or abs(n-round(n))>1e-10 for n in hits):return False
                expected=proportion_test(*[[True]*round(n)+[False]*(20-round(n)) for n in hits])
                if stat!=expected:return False
            if group.get('verdict')=='FAIL' and all(group[key]['verdict']!='FAIL' for key in ('anyRimChange','coarse51PixelsMax16')):return False
            rest={k:v for k,v in group.items() if k not in ('verdict','anyRimChange','coarse51PixelsMax16')}
            if failure_signals(rest):return False
        review=value.get('mechanismInput')
        if value['mechanismReview']!=admit_review(review,value['inputDigest']):return False
        if review and failure_signals({k:v for k,v in review.items() if k not in
                ('verdict','physicalFidelity','experientialFidelity','mechanism','reason','description')}):return False
        if not SHA.fullmatch(value['inputDigest']):return False
        if any(type(value.get(key)) is not bool for key in ('cohortComplete','rasterVerified','noOpCoarseSignatureReproducedInEveryGroup')):return False
        branches,status=_fout3_branches(value)
        return value.get('branches')==branches and value.get('verdict')==status
    except (KeyError,TypeError,ValueError,AttributeError):
        return False


def _raster_bound(record,pair,arm,side):
    observed=pair.get('raster') or {};requested=record['job'].get('raster');mode=observed.get('actualMode')
    if observed.get('requested')!=requested or observed.get('modeVerified') is not True:return False
    valid=(observed.get('disabledVerified') is True and mode=='software' if requested=='disabled'
           else (observed.get('enabledVerified') is True and mode=='enabled-rasterization')
             or (observed.get('disabledVerified') is True and mode=='software'))
    if not valid:return False
    if record['job'].get('engine')=='firefox':
        if (observed.get('captureSha256')!=pair['second'] or observed.get('attemptId')!=record.get('attempt')
                or not re.fullmatch(r'[0-9a-f]{48}',str(observed.get('sessionNonce','')))):
            return False
        try:
            name='same-b' if side==0 else 'changed-b-'+arm.lower()
            meta=capture_meta(record,name,pair['second'])
            if meta.get('sessionNonce')!=observed['sessionNonce'] or meta.get('raster')!=observed:return False
        except (OSError,ValueError,KeyError,TypeError):return False
    return True


def reduce_buckle(records,binding,review=None):
    groups=defaultdict(dict);duplicates=[]
    for record in records:
        job=record['job']
        if job['kind']!='buckle' or job.get('diagnostic'):
            continue
        for arm in dict.fromkeys(job['arms']):
            key=scene_key(job)+'|'+arm+'|'+str(job.get('raster'));repeat=job.get('repeatIndex')
            if repeat in groups[key]:
                duplicates.append(job['id']+'|'+arm)
            groups[key][repeat]=(record,pair_populations(record).get(arm,[]))
    results=[];modes=defaultdict(dict)
    for key,trials in sorted(groups.items()):
        identity_key,arm,raster=key.rsplit('|',2);identity=json.loads(identity_key);identity.update(arm=arm,raster=raster)
        same=[];changed=[];coarse_same=[];coarse_changed=[];missing=[];noops=[];raster_ok=True;pair_hashes=[]
        observed_modes=set()
        for index in range(20):
            record,pairs=trials.get(index,({},[]))
            if not record.get('complete') or len(pairs)!=2 or not all(_pair_admitted(p) for p in pairs):
                missing.append(index);continue
            for side,p in enumerate(pairs):
                region=p['diff']['buckle'];(same if side==0 else changed).append(region['count']>0)
                (coarse_same if side==0 else coarse_changed).append(region['count']==51 and region['max']==16)
                observed=p.get('raster') or {};mode=observed.get('actualMode');observed_modes.add(str(mode))
                raster_ok &= _raster_bound(record,p,arm,side)
            pair_hashes.append([[p['first'],p['second']] for p in pairs])
            noop=evidence(record).get('noop')
            if not _pair_admitted(noop):
                missing.append(index);continue
            region=noop['diff']['buckle'];noops.append(dict(repeatIndex=index,anyRimChange=region['count']>0,
                                                          coarse51PixelsMax16=region['count']==51 and region['max']==16,
                                                          first=noop['first'],second=noop['second']))
        any_stat=proportion_test(same,changed);coarse_stat=proportion_test(coarse_same,coarse_changed)
        status=combine([any_stat['verdict'],coarse_stat['verdict']])
        if missing or set(trials)-set(range(20)):
            status='FAIL' if status=='FAIL' else 'NOT_RUN'
        if not raster_ok and status!='FAIL':
            status='INCONCLUSIVE'
        modes[identity_key+'|'+arm][raster]=observed_modes
        results.append(row(status,identity=identity,anyRimChange=any_stat,coarse51PixelsMax16=coarse_stat,
                           exactHistoricalSignedSignature='UNOBSERVED_NO_RAW_BASELINE',missingRepeatIndices=sorted(set(missing)),
                           noop=noops,pairHashes=pair_hashes,rasterVerified=raster_ok,observedRasterModes=sorted(observed_modes)))
    paired_modes=bool(modes) and all(set(value)=={'default','disabled'} and bool(value['default'])
                                   and value['default']<={'enabled-rasterization','software'} and value['disabled']=={'software'} for value in modes.values())
    raster_verified=bool(results) and paired_modes and all(item['rasterVerified'] for item in results)
    complete=bool(results) and not duplicates and all(not g['missingRepeatIndices'] and g['anyRimChange']['samePairs']==20 and g['anyRimChange']['changedPairs']==20 for g in results)
    input_digest=causal_digest(records,binding,'buckle');reviewed=admit_review(review,input_digest)
    no_op_reproduced=bool(results) and all(any(n['coarse51PixelsMax16'] for n in g['noop']) for g in results)
    result=dict(schemaVersion='r003f-fout3-disjunction-v1',acceptanceRow='F-OUT-3',operator='OR',
               groups=results,cohortComplete=complete,rasterVerified=raster_verified,duplicateCells=duplicates,
               inputDigest=input_digest,mechanismReview=reviewed,mechanismInput=deepcopy(review),
               noOpCoarseSignatureReproducedInEveryGroup=no_op_reproduced,
               exactHistoricalSignedSignature='UNOBSERVED_NO_RAW_BASELINE',
               reason='Either a qualified statistical independence route or a verified outside-change mechanism route must pass; failed routes remain observations')
    result['branches'],result['verdict']=_fout3_branches(result)
    result['alternativeMechanismAdmitted']=result['branches']['mechanism']['verdict']=='PASS'
    return result


def _motion_entries(record,expected_frames,require_clip):
    frames=evidence(record).get('frames',[])
    if not record.get('complete') or len(frames)!=expected_frames:
        raise ValueError('complete unfiltered frame population is unavailable')
    if [frame.get('index') for frame in frames]!=list(range(expected_frames)):
        raise ValueError('frame indices are missing, duplicated or reordered')
    minutes=[frame.get('geometryMinuteAfter') for frame in frames]
    if any(type(minute) is not int for minute in minutes) or minutes!=list(range(minutes[0],minutes[0]+expected_frames)):
        raise ValueError('geometry-minute sequence has a gap, duplicate or reorder; no frame was removed')
    anchor=record['job'].get('scene',{}).get('instant')
    if anchor:
        first_minute=int(datetime.fromisoformat(anchor.replace('Z','+00:00')).timestamp()//60)
        if minutes[0]!=first_minute:
            raise IntegrityError('motion sequence begins at a different registered native-clock anchor')
    elif require_clip:
        raise ValueError('registered native-clock anchor is unavailable')
    if any(frame.get('geometryMinuteBefore')!=minute or frame.get('sameConsumedMinute') is not True
           or (index and frame.get('gapFromPreviousMinute')!=1) for index,(frame,minute) in enumerate(zip(frames,minutes))):
        raise ValueError('a capture crossed its geometry minute or has a retained gap')
    wall=[frame.get('wallMs') for frame in frames]
    if (any(not finite(value) for value in wall) or any(a>=b for a,b in zip(wall,wall[1:]))
            or any(frame.get('scheduledWallMs')!=index*1000 for index,frame in enumerate(frames))):
        raise ValueError('actual wall timings or real one-fps schedule are missing')
    clip=None
    if require_clip:
        main=read_json(capture_file(record,'motion','.json'));timing=main.get('motionTiming',{})
        if timing.get('mockedClock') is not False or timing.get('samplePeriodMs')!=1000 or timing.get('expectedFrames')!=expected_frames:
            raise ValueError('unmocked native one-fps timing receipt is unavailable')
        clip=main.get('clip',{})
        if not clip.get('file') or record['artifacts'].get(clip['file'])!=clip.get('sha256'):
            raise ValueError('native clip is unavailable or not journal-bound')
        clip_file=under(record['root'],clip['file'])
        if not clip_file.is_file() or hash_file(clip_file)!=clip['sha256']:
            raise IntegrityError('native clip bytes differ')
    entries=[];tiers=set();identities=[]
    for frame,minute in zip(frames,minutes):
        meta=capture_meta(record,frame.get('capture'),frame.get('sha256'));tiers.add(meta.get('state',{}).get('tier'))
        altitude,phase=actual_scene(meta)
        scene=planned_scene_observation(record['job'].get('scene',{}),phase,meta.get('state',{}).get('truth',{}).get('waxing'),altitude)
        if scene['verdict']=='FAIL':raise IntegrityError(scene['reason'])
        if scene['verdict']!='PASS':raise ValueError(scene['reason'])
        if frame.get('state') is not None and frame['state']!=meta.get('state'):
            raise IntegrityError('raw frame state differs from capture metadata')
        entry=dict(geometryMinute=minute,card=frame['capture'])
        links={}
        for role,key in (('reference','reference'),('g0','offset')):
            associated=frame.get(role)
            if not isinstance(associated,dict) or associated.get('geometryMinute')!=minute or not associated.get('sha256'):
                raise ValueError('per-minute '+role+' observation is missing; no substitute was chosen')
            linked=capture_meta(record,associated.get('capture'),associated['sha256'])
            for identity in ('engine','version','dpr','contextGroup','contextSerial'):
                if meta.get(identity) is None or linked.get(identity)!=meta[identity]:
                    raise IntegrityError('motion '+role+' is outside the captured frame context: '+identity)
            entry[key]=associated['capture'];links[role]=dict(capture=associated['capture'],sha256=associated['sha256'],
                                                            actualTier=linked.get('state',{}).get('tier'))
        entries.append(entry)
        identities.append(dict(geometryMinute=minute,capture=frame['capture'],sha256=frame['sha256'],
                               actualTier=meta.get('state',{}).get('tier'),reference=links['reference'],g0=links['g0'],
                               context={key:meta.get(key) for key in ('engine','version','dpr','contextGroup','contextSerial')}))
    return entries,dict(minutes=minutes,actualTiers=sorted(str(tier) for tier in tiers),bindings=identities,clip=clip,
                        actualWallMs=wall,frameIntervalsMs=[b-a for a,b in zip(wall,wall[1:])])


def motion_comparison(candidate,baseline,expected_frames=50,require_clip=True):
    """Give measure_db3 real PNG/JSON triplets from both retained attempts.

    A temporary hardlink/copy view satisfies its basename interface. Metadata,
    context identities, tiers and each reference/G0 digest stay unchanged.
    """
    details={}
    try:
        packets={}
        for role,record in (('candidate',candidate),('baseline',baseline)):
            packets[role],details[role]=_motion_entries(record,expected_frames,require_clip)
        if details['candidate']['minutes']!=details['baseline']['minutes']:
            raise ValueError('B0 and candidate geometry-minute sequences differ; no intersection was taken')
        if require_clip and any(value['actualTiers']!=['refined-terrain'] for value in details.values()):
            return row('INCONCLUSIVE','filed refined motion sequence contains actual initial or mixed tiers',timing=details,
                       nativePixelMeasurement=False,actualTierMismatch=True)
        packet=dict(schemaVersion='r003f-db3-input-v1',kind='native-captures',expectedMinutes=details['candidate']['minutes'])
        with tempfile.TemporaryDirectory(prefix='r003f-db3-linked-') as temporary:
            view=Path(temporary);linked={}
            for role,record in (('candidate',candidate),('baseline',baseline)):
                packet[role]=[]
                for entry in packets[role]:
                    current={'geometryMinute':entry['geometryMinute']}
                    for field in ('card','reference','offset'):
                        name=entry[field];source=record['root']/name
                        unique=digest(str(source.resolve()))[:20]+'-'+name
                        for suffix in ('.json','.png'):
                            original=capture_file(record,name,suffix)
                            if unique+suffix not in linked:
                                try:os.link(original,view/(unique+suffix))
                                except OSError:shutil.copyfile(original,view/(unique+suffix))
                                linked[unique+suffix]=True
                        current[field]=unique
                    packet[role].append(current)
            result=M.measure_db3(packet,view)
        result['timing']=details
        result['sourceAttempts']={role:record.get('attempt') for role,record in (('candidate',candidate),('baseline',baseline))}
        return result
    except IntegrityError as error:
        return row('FAIL',str(error),nativePixelMeasurement=False,timing=details)
    except (OSError,ValueError,TypeError,KeyError) as error:
        return row('NOT_RUN',str(error),nativePixelMeasurement=False,timing=details)


def _motion_light(record):
    # Use the same consumed-light rule as the static campaign consumer.
    from r003f_campaign_measure import light_row
    readings=[]
    for frame in evidence(record).get('frames',[]):
        try:
            meta=capture_meta(record,frame.get('capture'),frame.get('sha256'))
            readings.append(dict(geometryMinute=frame.get('geometryMinuteAfter'),**light_row(meta)))
        except (OSError,ValueError,KeyError,TypeError) as error:
            readings.append(row('NOT_RUN',str(error),geometryMinute=frame.get('geometryMinuteAfter')))
    return row(combine(v['verdict'] for v in readings),observations=readings)


def reduce_motion(records,expected_frames=50,controls=False):
    native=[r for r in records if r['job']['kind']=='motion'];lookup={};duplicates=[]
    def key(record,arm=None):
        job=record['job'];scene=job.get('scene',{})
        return (job.get('engine'),job.get('dpr'),scene.get('f'),bool(scene.get('reducedMotion')),arm or job['arms'][0])
    for record in native:
        identity=key(record)
        if identity in lookup:duplicates.append(record['job']['id'])
        lookup[identity]=record
    subjects=[r for r in records if r['job']['kind']=='mutation-motion'] if controls else native
    results=[];db2=[]
    for record in subjects:
        identity=key(record);base=lookup.get(key(record,'B0'))
        result=motion_comparison(record,base,expected_frames) if base else row('NOT_RUN','same engine/phase/RM B0 sequence missing')
        result['identity']=dict(engine=identity[0],dpr=identity[1],phase=identity[2],reducedMotion=identity[3],arm=identity[4])
        result['cell']=record['job']['id'];results.append(result)
        db2.append(dict(cell=record['job']['id'],**_motion_light(record)))
    rm=[]
    if not controls:
        for engine,dpr,phase,arm in sorted({(k[0],k[1],k[2],k[4]) for k in lookup}):
            first,second=lookup.get((engine,dpr,phase,False,arm)),lookup.get((engine,dpr,phase,True,arm))
            if not first or not second or not first.get('complete') or not second.get('complete'):
                rm.append(row('NOT_RUN','both OS reduced-motion populations are required',engine=engine,dpr=dpr,phase=phase,arm=arm));continue
            observations=[]
            for item in (first,second):
                observations.append([dict(geometryMinute=f.get('geometryMinuteAfter'),phase=f.get('phaseFraction'),
                                          waxing=f.get('waxing'),altitudeDeg=f.get('altitudeDeg'),
                                          geometry=(f.get('state') or {}).get('disc')) for f in evidence(item).get('frames',[])])
            complete=all(len(values)==expected_frames for values in observations)
            rm.append(row('NOT_RUN' if not complete else 'PASS' if observations[0]==observations[1] else 'FAIL',
                          engine=engine,dpr=dpr,phase=phase,arm=arm,
                          offMinutes=[f['geometryMinute'] for f in observations[0]],onMinutes=[f['geometryMinute'] for f in observations[1]],
                          sameGeometrySequence=observations[0]==observations[1]))
    db3_status='FAIL' if duplicates else combine(item['verdict'] for item in results)
    complete=(bool(results) and not duplicates
              and all(item.get('nativePixelMeasurement') is True and item['verdict'] in ('PASS','FAIL') for item in results)
              and all(item['verdict'] in ('PASS','FAIL') and not unavailable_signals(item) for item in db2)
              and (controls or all(item['verdict'] in ('PASS','FAIL') for item in rm)))
    return row(db3_status,groups=results,cohortComplete=complete,duplicateCells=duplicates,
               db2=row(combine(v['verdict'] for v in db2),groups=db2),
               reducedMotion=row(combine(v['verdict'] for v in rm) if not controls else 'NOT_APPLICABLE',groups=rm),
               visualPanel=row('OWNER','separate physical and experiential clip viewing verdicts are not inferred'))


def controls_report(records,surface,transition,motion,owner=None):
    controls=[]
    for record in records:
        job=record['job'];source=record.get('measurement',{}).get('evidence',{})
        if job['kind']=='mutation':
            detection=source.get('controlDetection',{})
            status=detection.get('verdict','NOT_RUN') if record.get('complete') else 'NOT_RUN'
            if job.get('control')=='B2' and record.get('complete'):
                measured=evidence(record).get('metrics',{}).get('B0',{})
                d1=evidence(record).get('d1',{}).get('B0',measured.get('nativeD1',{}))
                if measured.get('status')=='MEASURED':
                    d2=next((r for r in M.p1_row_verdicts(measured,owner,evidence(record).get('baseline')) if r['id']=='F-D/D2'),row('NOT_RUN','B2 D2 observation missing'))
                else:d2=row('NOT_RUN','native B2 photometric observation missing')
                d1_detected=d1.get('verdict')=='FAIL'
                status=('PASS' if d1_detected and d2['verdict']=='FAIL' else 'OWNER' if d1_detected and d2['verdict']=='OWNER'
                        else 'NOT_RUN' if d1.get('verdict') not in ('PASS','FAIL') or d2['verdict'] in ('NOT_RUN','INCONCLUSIVE') else 'FAIL')
                detection=dict(verdict=status,expectedDefect=True,detected=status=='PASS',detector='F-D/D1 and F-D/D2',
                               D1Detected=d1_detected,D2Detected=d2['verdict']=='FAIL',D2PendingOwner=d2['verdict']=='OWNER',
                               measuredPhysicalMinusCalendar=measured.get('physicalMinusCalendar'),
                               expectedObservation=dict(D1=d1,D2=d2))
            if status=='PASS' and (detection.get('detected') is not True or detection.get('expectedDefect') is not True):
                status='FAIL'
            controls.append(row(status,cell=job['id'],control=job.get('control'),target=job.get('target'),detection=detection))
        elif job['kind']=='network-control':
            observed=next((r for r in record.get('measurement',{}).get('rows',[]) if r.get('id')=='F-NET'),{})
            safe=_safe_network_control(job,record.get('measurement',{}))
            status=observed.get('verdict','NOT_RUN') if record.get('admitted') else 'NOT_RUN'
            if status=='PASS' and not safe:status='FAIL'
            controls.append(row(status,
                                cell=job['id'],control='scoped-external-continue-route',target='F-NET',
                                safeProofComplete=safe))
    for name,target,report in (('B4-worker-only','F-SURF',surface),('reverse-blend','F-TR-1',transition),('step-blend','F-DB',motion)):
        observations=report.get('groups',[])
        if not observations:
            controls.append(row('NOT_RUN','native mutation population unavailable',control=name,target=target));continue
        for observed in observations:
            verdict=observed.get('verdict')
            status='PASS' if verdict=='FAIL' else 'FAIL' if verdict=='PASS' else verdict
            controls.append(row(status,'seeded native defect must be detected by the filed assertion',control=name,target=target,
                                identity=observed.get('identity'),expectedObservation=observed,
                                detectorObservedVerdict=verdict))
    return row(combine(value['verdict'] for value in controls),controls=controls,
               scope='Native seeded controls; registered offline instrument controls remain a separate receipt')


def pre_owner_controls(controls):
    """Phase 1 uses the decisive causal detectors without inventing M_D early."""
    gates=[]
    for value in controls.get('controls',[]):
        if value.get('control')=='B2':
            detected=value.get('detection',{}).get('D1Detected')
            gates.append(row('PASS' if detected is True else 'FAIL' if detected is False else 'NOT_RUN',
                             cell=value.get('cell'),control='B2',scope='native D1 only before G-F1; measured D2 remains owner-pending'))
        elif value.get('target') in ('F-NET','F-OUT-1'):
            gates.append(value)
    required={'B2','limb10','scoped-external-continue-route'}
    present={value.get('control') for value in gates}
    for missing in sorted(required-present):
        gates.append(row('NOT_RUN','required pre-owner detector missing',control=missing))
    return row(combine(value['verdict'] for value in gates),controls=gates)


def hidden_controls(records):
    results=[]
    for record in records:
        job=record['job']
        if job['kind'] not in ('hidden','clear','owner','weather','transition'):
            continue
        baseline=evidence(record).get('baseline',{});phase=baseline.get('phaseFraction',job.get('scene',{}).get('f'))
        if finite(phase) and phase<=.02:
            continue
        observed=baseline.get('skyOnlyLitMinusSky',{})
        value=observed.get('Lstar')
        status='NOT_RUN' if not record.get('complete') or not finite(value) else 'PASS' if abs(value)<=1 else 'FAIL'
        results.append(row(status,cell=job['id'],observation=observed,literalLimitLstar=1))
    return row(combine(value['verdict'] for value in results),cells=results)


def census_report(records):
    results=[]
    for record in records:
        job=record['job']
        if 'F-OUT-1' not in job['rowIds'] or job.get('control'):
            continue
        source=evidence(record)
        if job['kind'] in ('strap','buckle'):
            values=pair_populations(record);pairs=[p for group in values.values() for p in group]
            arms_present=all(arm in values for arm in pair_roles(job))
        else:
            values=source.get('comparisons',{});pairs=list(values.values())
            arms_present=all(arm in values for arm in job['arms'])
        admitted=record.get('complete') and arms_present and bool(pairs) and all(_pair_admitted(p) for p in pairs)
        results.append(row('PASS' if admitted else 'NOT_RUN',cell=job['id'],pairs=len(pairs),
                           changedPixelObservations=sum(len(p.get('outside',[])) for p in pairs),
                           reason=None if admitted else 'complete current-DOM attribution and paired pixels are required'))
    return row(combine(item['verdict'] for item in results),cells=results)


def _measured_owner_d1(record,arm,value):
    """B0-T has numerical D1 evidence but no filed tone acceptance decision."""
    if arm!='B0-T' or value.get('nativeD1',{}).get('verdict')!='OWNER':
        return False
    try:
        meta=capture_meta(record,'b0-t',value.get('captureSha256'))
        observed=M.native_d1(meta);audit=observed.get('observation',{})
        return (observed==value['nativeD1'] and observed.get('verdict')=='OWNER'
                and audit.get('arm')=='B0-T' and audit.get('cap') is None and audit.get('failures')==[]
                and audit.get('protectedToken') is False
                and all(audit.get(key) is True for key in ('finite','coverageUnchanged','notBelowB0','raisedWithinCap'))
                and finite(audit.get('maxLuminanceDeviation')) and 0<=audit['maxLuminanceDeviation']<=1e-7)
    except (OSError,ValueError,TypeError,KeyError):
        return False


def native_observation_complete(record):
    if not record.get('complete'):
        return False
    job=record['job'];source=evidence(record);kind=job['kind']
    observations=record.get('measurement',{}).get('rows',[])
    if not job.get('control'):
        for required in job.get('rowIds',[]):
            if _family_row(record,required):
                continue
            relevant=[item for item in observations if item.get('id')==required]
            if not relevant or any(unavailable_signals(item) for item in relevant):
                return False
    if kind in ('strap','buckle'):
        values=pair_populations(record)
        return all(arm in values and len(values[arm])==(2 if kind=='buckle' else 1)
                   and all(_pair_admitted(pair) for pair in values[arm]) for arm in pair_roles(job))
    if kind in ('motion','mutation-motion','regression-motion'):
        return bool(source.get('frames'))
    if kind=='network-control':
        return _safe_network_control(job,record.get('measurement',{}))
    if kind in ('ineligible','regression'):
        return all(source.get('light',{}).get(arm,{}).get('verdict') in ('PASS','FAIL') for arm in job['arms'])
    if (not job.get('control') and 'F-INV-2' in job.get('rowIds',[])
            and any(p.get('preservation',{}).get('verdict')=='OWNER' for p in source.get('comparisons',{}).values())
            and not es_rows(record).get('measured')):
        return False
    for arm in job['arms']:
        value=source.get('metrics',{}).get(arm,{})
        if value.get('status')!='MEASURED':
            return False
        if value.get('nativeD1',{}).get('verdict') not in ('PASS','FAIL') and not _measured_owner_d1(record,arm,value):
            return False
        for key in ('captureSha256','referenceSha256','offsetSha256'):
            if not SHA.fullmatch(str(value.get(key,''))):
                return False
        if value.get('phaseFraction',1)>.02:
            if any(not finite(value.get(key)) for key in ('litLstar','litMinusSky','physicalMinusCalendar')):
                return False
        elif not finite(value.get('discMedianLstar')):
            return False
    return True


def viewing_sheets(output,binding,inventory,campaign_records=()):
    file=Path(output)/'viewing'/'manifest.json'
    if not file.exists():
        return row('NOT_RUN','private native one-times/three-times sheets have not been generated',complete=False)
    try:
        manifest=read_json(file)
        if (manifest.get('schemaVersion')!='r003f-private-viewing-v2' or manifest.get('subject')!=binding.get('subject')
                or manifest.get('bindingSha256')!=hash_file(Path(output)/'binding.json')):
            raise IntegrityError('viewing sheet manifest has a different campaign binding')
        records=manifest.get('records',[]);scales=defaultdict(set);sheets={};clips=set()
        required={record['job']['id']:record for record in campaign_records
                  if record['job']['kind'] in ('clear','owner','weather','transition')}
        required_clips={record['job']['id']:record for record in campaign_records if record['job']['kind']=='motion'}
        for item in records:
            target=under(output,item.get('path'))
            if not target.is_file() or hash_file(target)!=item.get('sha256'):
                raise IntegrityError('viewing artifact digest differs')
            if item.get('kind')=='native-crop-sheet':
                if item.get('resampling')!='nearest-neighbour' or item.get('scale') not in (1,3):
                    raise IntegrityError('native sheets were resampled or their scale is unreported')
                scales[(item.get('cell'),item.get('crop'))].add(item['scale'])
                key=(item.get('cell'),item.get('crop'),item['scale'])
                if key in sheets:
                    raise IntegrityError('duplicate viewing sheet cell/crop/scale')
                sheets[key]=item
                sources=item.get('sources',[])
                if not sources:
                    raise IntegrityError('viewing sheet has no native source columns')
                for source in sources:
                    if inventory.get(source.get('path'))!=source.get('sha256'):
                        raise IntegrityError('viewing sheet source is not a retained native capture')
                    if source.get('metadata') not in inventory:
                        raise IntegrityError('viewing sheet source metadata is not retained')
                expected_record=required.get(item.get('cell'))
                if expected_record:
                    job=expected_record['job'];columns=[*job['arms'],'reference','physical +20']
                    if [source.get('column') for source in sources]!=columns:
                        raise IntegrityError('viewing sheet omits, reorders or substitutes a required arm/reference/physical column')
                    prefix=str(expected_record.get('attempt'))+'/captures/'
                    for column,source in zip(columns,sources):
                        name='base' if column=='B0' else 'physical' if column=='physical +20' else column.lower()
                        if source.get('path')!=prefix+name+'.png' or source.get('metadata')!=prefix+name+'.json':
                            raise IntegrityError('viewing source is not the exact current cell/arm capture')
            elif item.get('kind')=='clip' and item.get('cell') in required_clips:
                expected=required_clips[item['cell']]
                if item.get('path')!=str(expected.get('attempt'))+'/captures/motion.webm' or inventory.get(item['path'])!=item.get('sha256'):
                    raise IntegrityError('viewing clip is not the exact retained motion cell')
                clips.add(item['cell'])
        crops=('full','moon','context','header','strap','buckle')
        missing_sheets=[dict(cell=cell,crop=crop,scale=scale) for cell in required for crop in crops for scale in (1,3)
                        if (cell,crop,scale) not in sheets]
        missing_clips=sorted(set(required_clips)-clips)
        complete=(bool(required) and not missing_sheets and not missing_clips
                  and all(values=={1,3} for values in scales.values()) and not manifest.get('missing')
                  and manifest.get('status')=='PREPARED_NOT_VIEWED')
        return row('OWNER' if complete else 'NOT_RUN',
                   'private sheets prepared; no viewing verdict inferred' if complete else 'private sheet population is incomplete',
                   complete=complete,manifestSha256=hash_file(file),records=len(records),missing=manifest.get('missing',[]),
                   requiredCells=len(required),missingSheetCount=len(missing_sheets),missingSheetSample=missing_sheets[:20],missingClips=missing_clips,
                   physicalFidelity='NOT_OBSERVED',experientialFidelity='NOT_OBSERVED')
    except (OSError,ValueError,TypeError,KeyError) as error:
        return row('FAIL',str(error),complete=False)


def read_mechanism_reviews(output,snapshot=None):
    file=Path(output)/'mechanism-reviews.json'
    snapshot=snapshot if snapshot is not None else _snapshot_file(file)
    if not snapshot['present']:
        return {},row('NOT_RUN','private causal review receipts not supplied')
    try:
        value=parse_json(snapshot['utf8'])
        if value.get('schemaVersion')!='r003f-mechanism-reviews-v1' or not isinstance(value.get('reviews'),dict):
            raise ValueError('unsupported mechanism review schema')
        return value['reviews'],row('PASS',sha256=snapshot['sha256'],scope='admission of each review is checked against its current input digest')
    except (OSError,ValueError,TypeError) as error:
        return {},row('INCONCLUSIVE','mechanism review file could not be admitted: '+str(error))


def _family_row(record,row_id):
    kind=record['job']['kind']
    return ((row_id=='F-SURF' and kind in ('clear','owner','weather'))
            or (row_id in ('F-TR-1','F-DB') and kind=='transition')
            or (row_id in ('F-TR-2','F-DB') and kind=='motion')
            or (row_id=='F-OUT-2' and kind=='strap') or (row_id=='F-OUT-3' and kind=='buckle'))


def _base_result(binding=None):
    binding=binding or {}
    return dict(schemaVersion=SCHEMA,generatedAt=datetime.now(timezone.utc).isoformat(),
                subject=binding.get('subject'),instruments=binding.get('instruments',{}),campaign=binding.get('campaign'),
                phase1Ready=False,ownerDecisionReady=False,
                limitations=['No native browser or visual judgment is performed by this reducer.',
                             'A measured failing candidate remains part of the evidence population.',
                             'WebKit is not a Safari qualification.',
                             'Offline tests, independent visual review and delivery are not inferred from capture completion.'])


def _aggregate_current(output,owner=None,loaded=None,inputs=None):
    """Return the complete census, preserving incompleteness and all real FAILs."""
    output=Path(output).resolve()
    try:
        loaded=load_campaign(output) if loaded is None else loaded
    except (OSError,ValueError,TypeError,KeyError) as error:
        try:binding=read_json(output/'binding.json')
        except (OSError,ValueError):binding={}
        result=_base_result(binding)
        result.update(state='FAIL',integrity=row('FAIL',str(error)),
                      rows=[dict(id=key,**row('NOT_RUN','native inputs not admitted because campaign integrity failed')) for key in ROWS],
                      retainedFailures=[dict(at='integrity',reason=str(error))],
                      evidenceCompleteness=dict(nativeComplete=False,reason='campaign binding or artifact integrity failed'),
                      GF0=row('NOT_RUN','full P1 evidence is not established'))
        return result
    binding,plan,records=loaded['binding'],loaded['plan'],loaded['records'];result=_base_result(binding)
    inputs=inputs if inputs is not None else _snapshot_inputs(output,owner)
    try:owner_packet=parse_json(inputs['owner']['utf8']) if inputs['owner']['present'] else None
    except (ValueError,TypeError):owner_packet={}
    population=population_binding(plan);owner_receipt=admit_owner(owner_packet,binding.get('subject'))
    if inputs['owner']['present']:owner_receipt['sha256']=inputs['owner']['sha256']
    decisions=owner_receipt.get('decisions') if owner_receipt.get('applied') else None
    reviews,review_file=read_mechanism_reviews(output,inputs['mechanism'])
    surface=reduce_surface(records);transition=reduce_transitions(records)
    frames=plan.get('fixed',{}).get('motionFrames',50)
    motion=reduce_motion(records,frames)
    buckle=reduce_buckle(records,binding,reviews.get('F-OUT-3'));strap=reduce_strap(records,binding,reviews.get('F-OUT-2'),buckle)
    seeded_surface=reduce_surface(records,True);seeded_transition=reduce_transitions(records,True);seeded_motion=reduce_motion(records,frames,True)
    controls=controls_report(records,seeded_surface,seeded_transition,seeded_motion,decisions)
    critical_controls=pre_owner_controls(controls)
    hidden=hidden_controls(records);census=census_report(records);spreads=S.reduce_spreads(records,plan)
    inventory={path:sha for history in loaded['histories'].values() for record in history for path,sha in record.get('inventory',{}).items()}
    sheets=viewing_sheets(output,binding,inventory,records)
    contributions=defaultdict(list)
    for record in records:
        job=record['job'];observations=record.get('measurement',{}).get('rows',[])
        expected=set(job.get('rowIds',[]));present={item.get('id') for item in observations}
        reevaluated=owner_rows(record,decisions) if decisions and not job.get('control') else {}
        if not job.get('control') and 'F-INV-2' in expected and evidence(record).get('comparisons'):
            reevaluated['F-INV-2']=es_rows(record,decisions,strap)
        for item in observations:
            item=deepcopy(item)
            key=item.get('id')
            if key not in ROWS:
                continue
            if job.get('control') and key!='F-NET':
                continue
            if _family_row(record,key) and item.get('verdict')!='FAIL':
                continue
            evaluation=reevaluated.get('F-LEG' if key.startswith('F-LEG') and 'cells' in item else key)
            if evaluation:
                if failure_signals(item):item['currentReevaluation']=evaluation
                else:item=dict(id=key,**evaluation,rawMeasurement=item)
            contributions[key].append(dict(cell=job['id'],attempt=record.get('attempt'),**item))
        for key in expected-present:
            if key in ROWS and not (job.get('control') and key!='F-NET') and not _family_row(record,key):
                contributions[key].append(row('NOT_RUN','required cell observation missing',cell=job['id']))
        if not record.get('complete'):
            for key in expected:
                if key in ROWS and not (job.get('control') and key!='F-NET'):
                    contributions[key].append(row('NOT_RUN','capture/measurement is incomplete',cell=job['id'],missing=record.get('missing',[])))
    # Preserve earlier per-row failures even when the latest attempt is complete.
    for history in loaded['histories'].values():
        for record in history:
            allow_expected=bool(record['job'].get('control')) or _safe_network_control(record['job'],record['measurement'])
            for item in record['measurement'].get('rows',[]):
                key=item.get('id')
                if key in ROWS and failure_signals(item,allow_expected):
                    contributions[key].append(row('FAIL','earlier or nested required failure retained',cell=record['job']['id'],attempt=record['attempt']))
            if record['job'].get('control')=='B2':
                raw=evidence(record);d1=raw.get('d1',{}).get('B0',raw.get('metrics',{}).get('B0',{}).get('nativeD1',{}))
                if d1.get('verdict')=='PASS':
                    critical_controls['controls'].append(row('FAIL','earlier native B2 D1 detector failure retained',
                                                             cell=record['job']['id'],attempt=record['attempt'],control='B2'))
    critical_controls['verdict']=combine(value['verdict'] for value in critical_controls['controls'])
    family={'F-SURF':surface,'F-TR-1':transition,'F-OUT-1':census,'F-OUT-2':strap,'F-OUT-3':buckle,
            'F-DB':row(combine([transition['db1']['verdict'],transition['db2']['verdict'],motion['verdict']]),
                       DB1=transition['db1'],DB2=transition['db2'],DB3=motion),
            'F-TR-2':row(combine([motion['verdict'],motion['db2']['verdict'],motion['reducedMotion']['verdict'],'OWNER']),
                         DB3=motion,DB2=motion['db2'],reducedMotion=motion['reducedMotion'],visualPanel=motion['visualPanel'])}
    for key,value in family.items():
        contributions[key].append(dict(source='complete-population-reducer',**value))
    for control in controls['controls']:
        if control.get('target') in ROWS:
            contributions[control['target']].append(dict(source='seeded-detector',**control))
    unprovided={'F-P0':'base-anchor and deliberately stale-anchor offline receipts were not supplied',
                'F-GAIN':'actual-kernel gain table and offline failing-control receipts were not supplied',
                'F-KT':'selected-rule kernel amendment is reserved for the recorded owner choice',
                'F-REV':'sequential physical/experiential panel and regression-judge receipts were not supplied',
                'F-DEL':'merged/deployed served-byte equality receipt was not supplied'}
    for key,reason in unprovided.items():
        contributions[key].append(row('NOT_RUN',reason))
    contributions['F-OWN-1'].append(sheets)
    contributions['F-OWN-2'].append(row('FAIL' if owner_receipt['verdict']=='FAIL' else 'OWNER',
                                        'owner threshold receipt evaluated; choice and G-F1/G-F2/G-F3 authority are not inferred',
                                        thresholdReceipt=owner_receipt))
    rows=[]
    for key in ROWS:
        values=contributions[key]
        rows.append(dict(id=key,verdict=combine(value.get('verdict') for value in values),contributions=values))
    failure_list=list(loaded['failures'])
    for key,value in family.items():
        # Seeded rejected observations are reported by controls, never ordinary acceptance.
        if value['verdict']=='FAIL':failure_list.append(dict(at=key,reason='aggregate required observation failed'))
    if controls['verdict']=='FAIL':failure_list.append(dict(at='controls',reason='native seeded defect was not detected'))
    if owner_receipt['verdict']=='FAIL':failure_list.append(dict(at='owner',reason='owner receipt was not admitted'))
    if sheets['verdict']=='FAIL':failure_list.append(dict(at='F-OWN-1',reason='viewing artifact integrity failed'))
    if strap['mechanismReview']['verdict']=='FAIL':failure_list.append(dict(at='F-OUT-2',reason='bound mechanism reviewer reported a failure'))
    missing=[dict(cell=r['job']['id'],kind=r['job']['kind'],attempt=r.get('attempt'),reason=r.get('missing',[]) or ['required native observation unavailable'])
             for r in records if not native_observation_complete(r)]
    family_complete=all(value.get('cohortComplete') is True for value in (surface,transition,motion,strap,buckle))
    native_complete=population['verdict']=='PASS' and not plan.get('diagnose') and not missing and family_complete and spreads['complete']
    causal_complete=(strap.get('cohortComplete') is True and strap['verdict'] in ('PASS','FAIL')
                     and buckle.get('cohortComplete') is True and buckle.get('rasterVerified') is True
                     and strap['mechanismReview']['verdict'] in ('PASS','FAIL') and buckle['verdict'] in ('PASS','FAIL'))
    row_status={value['id']:value['verdict'] for value in rows}
    required_fail=bool(failure_list) or any(value['verdict']=='FAIL' for value in rows)
    phase1_ready=(native_complete and causal_complete and critical_controls['verdict']=='PASS' and hidden['verdict']=='PASS'
                  and all(row_status[key]=='PASS' for key in ('F-NET','F-OUT-1','F-OUT-2','F-OUT-3')))
    gf0_complete=plan.get('campaign')=='p1' and native_complete and causal_complete and sheets.get('complete') is True
    result.update(state='FAIL' if required_fail else combine(value['verdict'] for value in rows),
                  integrity=loaded['integrity'],population=population,rows=rows,retainedFailures=failure_list,
                  phase1Ready=phase1_ready,ownerDecisionReady=gf0_complete,
                  phase1Decision='READY_FOR_EQUAL_EVIDENCE_COLLECTION_WITH_RETAINED_FAILURES' if phase1_ready and required_fail else 'READY_FOR_EQUAL_EVIDENCE_COLLECTION' if phase1_ready else 'REQUIRED_FAILURE_NEEDS_DISPOSITION' if required_fail else 'MISSING_EVIDENCE_OR_CAUSAL_REVIEW',
                  phase1Scope='Body phase-one exit permits equal-evidence collection after decisive causal gates; it is not merge clearance or final acceptance',
                  evidenceCompleteness=dict(nativeComplete=native_complete,rawCapturesComplete=all(r.get('complete') for r in records),
                                            measuredCells=len(records)-len(missing),requiredCells=len(records),missing=missing,
                                            familyComplete=family_complete,causalComplete=causal_complete,
                                            observedFailingCandidatesRetained=required_fail,
                                            distinction='Evidence completeness does not require every measured candidate to pass; readiness retains required FAILs'),
                  GF0=row('PASS' if gf0_complete else 'NOT_RUN',
                          'procedural completeness only; no candidate acceptance or owner choice inferred' if gf0_complete else 'full eight-arm P1 evidence and private sheets are not complete',
                          complete=gf0_complete,nativeMeasurements=native_complete,causalMeasurements=causal_complete,sheets=sheets.get('complete',False)),
                  controls=controls,preOwnerCriticalControls=critical_controls,hiddenControl=hidden,ownerEvaluation=owner_receipt,mechanismReviews=review_file,
                  g0Spreads=spreads,
                  causalInputDigests={'F-OUT-2':strap['inputDigest'],'F-OUT-3':buckle['inputDigest']},
                  families=dict(surface=surface,transition=transition,motion=motion,strap=strap,buckle=buckle),
                  cells=[dict(id=r['job']['id'],attempt=r.get('attempt'),captureComplete=r.get('complete'),
                              observationComplete=native_observation_complete(r),state=r.get('result',{}).get('state','NOT_RUN')) for r in records])
    return result


OUTCOME_SCHEMA='r003f-aggregate-outcome-v1'
CRITICAL_ROWS={'F-NET','F-OUT-1','F-OUT-2','F-OUT-3'}
CRITICAL_GATES=('hiddenControl','preOwnerCriticalControls')


class HistoryError(IntegrityError):
    def __init__(self,message,verified=()):
        super().__init__(message);self.verified=list(verified)


def _snapshot_file(file):
    if not Path(file).exists():return dict(present=False)
    raw=Path(file).read_bytes()
    return dict(present=True,sha256=sha256(raw).hexdigest(),bytes=len(raw),utf8=raw.decode('utf8'))


def _snapshot_inputs(output,owner):
    if isinstance(owner,dict):
        raw=canonical(owner).encode('utf8');owned=dict(present=True,sha256=sha256(raw).hexdigest(),bytes=len(raw),utf8=raw.decode('utf8'))
    elif owner is None:owned=dict(present=False)
    else:
        if not Path(owner).is_file():raise IntegrityError('supplied owner receipt is unavailable')
        owned=_snapshot_file(owner)
    return dict(owner=owned,mechanism=_snapshot_file(Path(output)/'mechanism-reviews.json'),
                viewing=_snapshot_file(Path(output)/'viewing'/'manifest.json'))


def _outcome_identity(loaded):
    binding=loaded['binding'];integrity=loaded['integrity']
    return dict(schemaVersion='r003f-outcome-identity-v1',bindingSha256=integrity['bindingSha256'],
                bindingDigest=digest(binding),planFileSha256=integrity['planSha256'],planSha256=binding['planSha256'],
                subject=binding.get('subject'),instruments=binding.get('instruments',{}),
                campaign=binding.get('campaign'),diagnose=bool(binding.get('diagnose')))


def _acquisition_input(loaded):
    value=loaded['integrity']
    return dict(sha256=value['journalSha256'],bytes=value['journalBytes'],events=value['journalEvents'])


def _required_outcomes(result):
    rows=[];gates=[]
    for item in result.get('rows',[]):
        paths=failure_signals(item,True)
        if paths:rows.append(dict(id=item['id'],paths=paths))
    for key in CRITICAL_GATES:
        paths=failure_signals(result.get(key,{}),True)
        if paths:gates.append(dict(id=key,paths=paths))
    # Failures outside a named row still remain global required failures. No
    # ordinary evidence is dropped merely because an upstream row missed it.
    global_failure=bool(result.get('retainedFailures')) or bool(failure_signals(
        {key:value for key,value in result.items() if key not in ('rows','outcomeRecord')},True))
    return dict(rows=rows,gates=gates,globalFailure=global_failure)


def _fold_outcomes(result,history):
    required=_required_outcomes(result);row_map={item['id']:item for item in result['rows']}
    latched=defaultdict(list);gates=defaultdict(list);global_fail=False
    for item in history:
        outcomes=item['outcomes'];source=dict(sequence=item['sequence'],sha256=item['sha256'],report=item['publication'])
        for failed in outcomes['rows']:
            latched[failed['id']].append(dict(**source,signalCount=len(failed['paths']),signalSample=failed['paths'][:20]))
        for failed in outcomes['gates']:
            gates[failed['id']].append(dict(**source,signalCount=len(failed['paths']),signalSample=failed['paths'][:20]))
        global_fail|=outcomes['globalFailure']
    for failed in required['rows']:
        row_map[failed['id']]['verdict']='FAIL'
    for key,sources in latched.items():
        target=row_map[key];target['currentVerdict']=target['verdict'];target['verdict']='FAIL'
        target.setdefault('contributions',[]).append(row('FAIL','required aggregate outcome retained across retries',
                                                       source='durable-outcome-history',outcomes=sources))
    for key,sources in gates.items():
        target=result.setdefault(key,{})
        target['currentVerdict']=target.get('verdict');target['verdict']='FAIL';target['historicalFailures']=sources
    if latched or gates or global_fail:
        result.setdefault('retainedFailures',[]).append(dict(at='durable-outcome-history',rows=sorted(latched),
                                                           criticalGates=sorted(gates),globalFailure=global_fail))
    critical=(bool(CRITICAL_ROWS & set(latched)) or bool(gates)
              or any(row_map[key]['verdict']=='FAIL' for key in CRITICAL_ROWS)
              or any(failure_signals(result.get(key,{}),True) for key in CRITICAL_GATES))
    if critical:
        result['phase1Ready']=False;result['phase1Decision']='REQUIRED_CAUSAL_FAILURE_RETAINED'
    elif (any(row_map[key]['verdict']!='PASS' for key in CRITICAL_ROWS)
          or any(result.get(key,{}).get('verdict')!='PASS' for key in CRITICAL_GATES)):
        result['phase1Ready']=False
    if latched or gates or global_fail or required['rows'] or required['gates'] or required['globalFailure']:
        result['state']='FAIL'
    return result


def _sync_directory(directory):
    # Windows lacks POSIX directory fsync. File data is flushed before each
    # atomic publication there; the kernel lock and readback checks still hold.
    if os.name=='nt':return
    descriptor=os.open(directory,os.O_RDONLY)
    try:os.fsync(descriptor)
    finally:os.close(descriptor)


def _atomic_file(file,raw,replace=False):
    file=Path(file);file.parent.mkdir(parents=True,exist_ok=True)
    descriptor,name=tempfile.mkstemp(prefix='.pending-',dir=file.parent)
    temporary=Path(name)
    try:
        with os.fdopen(descriptor,'wb') as stream:
            stream.write(raw);stream.flush();os.fsync(stream.fileno())
        if replace:os.replace(temporary,file)
        else:os.link(temporary,file)  # exclusive publication: never replace a retained report
        _sync_directory(file.parent)
    finally:
        temporary.unlink(missing_ok=True)


def _json_bytes(value):
    return (json.dumps(value,indent=2,ensure_ascii=False,allow_nan=False)+'\n').encode('utf8')


@contextmanager
def _outcome_lock(output):
    """Persistent inode, kernel lock: a dead writer cannot leave a stale PID lock."""
    file=under(output,'aggregate-outcomes.lock')
    with file.open('a+b') as stream:
        if os.name=='nt':
            import msvcrt
            if file.stat().st_size==0:stream.write(b'0');stream.flush()
            stream.seek(0)
            try:msvcrt.locking(stream.fileno(),msvcrt.LK_NBLCK,1)
            except OSError as error:raise HistoryError('another aggregate writer holds the outcome boundary') from error
            try:yield
            finally:stream.seek(0);msvcrt.locking(stream.fileno(),msvcrt.LK_UNLCK,1)
        else:
            import fcntl
            try:fcntl.flock(stream.fileno(),fcntl.LOCK_EX|fcntl.LOCK_NB)
            except OSError as error:raise HistoryError('another aggregate writer holds the outcome boundary') from error
            try:yield
            finally:fcntl.flock(stream.fileno(),fcntl.LOCK_UN)


@contextmanager
def _producer_lease(output,token=None):
    """Share the controller's exclusive producer lease during admission.

    A supplied token delegates the live parent controller's lease. A direct
    verifier obtains its own exclusive marker and never recovers a stale one.
    """
    file=under(output,'campaign.lock');owned=token is None
    if owned:
        owner=dict(pid=os.getpid(),hostname=socket.gethostname(),nonce=secrets.token_hex(16))
        try:descriptor=os.open(file,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600)
        except FileExistsError as error:raise IntegrityError('campaign producer lease already exists; reconcile it through the controller') from error
        with os.fdopen(descriptor,'wb') as stream:
            stream.write(_json_bytes(owner));stream.flush();os.fsync(stream.fileno())
    else:
        if not isinstance(token,str) or not re.fullmatch(r'[0-9a-f]{32}',token):raise IntegrityError('invalid producer lease token')
        owner=dict(pid=os.getppid(),hostname=socket.gethostname(),nonce=token)
        if not file.is_file() or read_json(file)!=owner:raise IntegrityError('producer lease is not held by the live parent controller')
    try:
        yield
    finally:
        if not file.is_file() or read_json(file)!=owner:raise IntegrityError('producer lease changed during receipt verification')
        if owned:file.unlink()


def _publication(output,relative):
    if not isinstance(relative,str) or not re.fullmatch(r'aggregate-[A-Za-z0-9_-]+\.json',relative):
        raise IntegrityError('aggregate publication must be a fresh aggregate-<identity>.json in the campaign directory')
    return under(output,relative)


def _validate_snapshots(inputs):
    if not isinstance(inputs,dict) or set(inputs)!={'owner','mechanism','viewing'}:
        raise IntegrityError('outcome post-capture input population differs')
    for snapshot in inputs.values():
        if snapshot=={'present':False}:continue
        if (set(snapshot)!={'present','sha256','bytes','utf8'} or snapshot['present'] is not True
                or not isinstance(snapshot['utf8'],str)):
            raise IntegrityError('outcome input snapshot is malformed')
        raw=snapshot['utf8'].encode('utf8')
        if len(raw)!=snapshot['bytes'] or sha256(raw).hexdigest()!=snapshot['sha256']:
            raise IntegrityError('outcome input snapshot hash differs')


def _validate_acquisition_prefix(output,snapshot,current):
    if (not isinstance(snapshot,dict) or set(snapshot)!={'sha256','bytes','events'}
            or type(snapshot['bytes']) is not int or not 0<=snapshot['bytes']<=current['bytes']
            or type(snapshot['events']) is not int or not 0<=snapshot['events']<=current['events']
            or not SHA.fullmatch(str(snapshot['sha256']))):
        raise IntegrityError('outcome acquisition input is not a prefix of the current journal')
    journal=Path(output)/'attempts.jsonl';raw=journal.read_bytes()[:snapshot['bytes']] if journal.exists() else b''
    if sha256(raw).hexdigest()!=snapshot['sha256'] or len([line for line in raw.decode('utf8').splitlines() if line.strip()])!=snapshot['events']:
        raise IntegrityError('outcome acquisition-journal prefix differs')


def _read_history(output,loaded,recover=False):
    """SHA-named objects are commits. Head, timestamp and alias are projections.

    A crash after the exclusive object link commits the outcome even if no
    projection was written. Scanning every object makes that orphan observable;
    recovery may only reproduce its already hashed exact bytes.
    """
    output=Path(output);store=under(output,'aggregate-outcomes');objects=under(output,'aggregate-outcomes/objects')
    identity=_outcome_identity(loaded);expected_anchor=dict(schemaVersion=OUTCOME_SCHEMA,identity=identity)
    anchor=under(output,'aggregate-outcomes/identity.json');head_file=under(output,'aggregate-outcomes/head.json')
    reports=[];pending=[];known={};previous=None
    try:
        if store.exists() and not anchor.is_file():raise IntegrityError('outcome store has no immutable identity anchor')
        if anchor.exists() and read_json(anchor)!=expected_anchor:raise IntegrityError('outcome history belongs to a different exact binding or instrument population')
        if objects.exists():
            for file in sorted(objects.iterdir()):
                if file.name.startswith('.pending-'):continue
                match=re.fullmatch(r'([0-9]{8})-([0-9a-f]{64})\.json',file.name)
                if not match or file.is_symlink() or not file.is_file():raise IntegrityError('unknown outcome object: '+file.name)
                sequence=int(match[1]);want=match[2];raw=file.read_bytes()
                if sha256(raw).hexdigest()!=want:raise IntegrityError('committed outcome object hash differs: '+file.name)
                report=parse_json(raw.decode('utf8'));record=report.get('outcomeRecord',{})
                if (sequence!=len(reports)+1 or record.get('schemaVersion')!=OUTCOME_SCHEMA
                        or record.get('sequence')!=sequence or record.get('parentSha256')!=previous
                        or record.get('identity')!=identity or record.get('identityDigest')!=digest(identity)
                        or report.get('schemaVersion')!=SCHEMA or report.get('subject')!=identity['subject']
                        or report.get('instruments')!=identity['instruments']):
                    raise IntegrityError('outcome chain sequence, parent or exact identity differs')
                rows=report.get('rows',[])
                if len(rows)!=len(ROWS) or {r.get('id') for r in rows}!=set(ROWS):raise IntegrityError('outcome required-row census differs')
                _validate_snapshots(record.get('inputSnapshots'))
                _validate_acquisition_prefix(output,record.get('acquisitionInput'),_acquisition_input(loaded))
                outcomes=_required_outcomes(report)
                if record.get('requiredOutcomes')!=outcomes:raise IntegrityError('outcome required-failure census differs from retained report')
                target=_publication(output,record.get('publication'))
                if target.name in known:raise IntegrityError('outcome publication path was reused')
                item=dict(sequence=sequence,sha256=want,publication=target.name,outcomes=outcomes,record=record,
                          phase1Ready=report.get('phase1Ready') is True)
                reports.append(item);known[target.name]=want;previous=want
                if target.exists():
                    if hash_file(target)!=want:raise IntegrityError('immutable timestamp report hash differs: '+target.name)
                elif recover:_atomic_file(target,raw)
                else:pending.append('timestamp projection missing: '+target.name)
        for file in output.glob('aggregate-*.json'):
            if file.name not in known:raise IntegrityError('unindexed aggregate report must be reconciled, not ignored: '+file.name)
        alias=under(output,'aggregate.json')
        if alias.exists() and hash_file(alias) not in {item['sha256'] for item in reports}:
            raise IntegrityError('aggregate alias is not an exact retained committed report')
        expected_head=dict(schemaVersion=OUTCOME_SCHEMA,identityDigest=digest(identity),sequence=len(reports),sha256=previous)
        if head_file.exists():
            head=read_json(head_file)
            valid_heads=[dict(schemaVersion=OUTCOME_SCHEMA,identityDigest=digest(identity),sequence=0,sha256=None)]
            valid_heads.extend(dict(schemaVersion=OUTCOME_SCHEMA,identityDigest=digest(identity),sequence=r['sequence'],sha256=r['sha256']) for r in reports)
            if head not in valid_heads:raise IntegrityError('outcome head points outside the verified contiguous chain')
            if head!=expected_head:
                if recover:_atomic_file(head_file,_json_bytes(expected_head),True)
                else:pending.append('head projection is behind the committed object chain')
        elif reports:
            if recover:_atomic_file(head_file,_json_bytes(expected_head))
            else:pending.append('head projection is missing')
        if recover and not anchor.exists():
            store.mkdir(parents=True,exist_ok=True);_atomic_file(anchor,_json_bytes(expected_anchor));objects.mkdir(exist_ok=True)
        return dict(reports=reports,identity=identity,head=previous,sequence=len(reports),pending=pending)
    except (OSError,ValueError,TypeError,KeyError) as error:
        raise HistoryError(str(error),reports) from error


def _history_withheld(result,error):
    _fold_outcomes(result,error.verified if isinstance(error,HistoryError) else [])
    result.update(phase1Ready=False,ownerDecisionReady=False,phase1Decision='OUTCOME_HISTORY_INTEGRITY_WITHHELD',
                  outcomeHistory=row('INCONCLUSIVE',str(error),verifiedPrefix=len(getattr(error,'verified',[]))),
                  GF0=row('NOT_RUN','outcome history must be reconciled before any readiness receipt'))
    if result['state']!='FAIL':result['state']='INCONCLUSIVE'
    return result


def aggregate(output,owner=None):
    """Read-only reduction; history is authoritative even after repaired captures."""
    output=Path(output).resolve()
    try:
        with _outcome_lock(output):
            loaded=load_campaign(output);inputs=_snapshot_inputs(output,owner)
            result=_aggregate_current(output,owner,loaded,inputs)
            try:history=_read_history(output,loaded)
            except HistoryError as error:return _history_withheld(result,error)
            _fold_outcomes(result,history['reports'])
            result['outcomeHistory']=row('PASS' if not history['pending'] else 'INCONCLUSIVE',
                                         committedReports=history['sequence'],headSha256=history['head'],pending=history['pending'])
            if history['pending']:return _history_withheld(result,HistoryError('; '.join(history['pending']),history['reports']))
            return result
    except (OSError,ValueError,TypeError,KeyError) as error:
        try:result=_aggregate_current(output,owner)
        except (OSError,ValueError,TypeError,KeyError):
            try:binding=read_json(output/'binding.json')
            except (OSError,ValueError):binding={}
            result=_base_result(binding)
            result.update(state='INCONCLUSIVE',integrity=row('INCONCLUSIVE',str(error)),retainedFailures=[],
                          rows=[dict(id=key,**row('NOT_RUN','aggregate inputs unavailable')) for key in ROWS],
                          GF0=row('NOT_RUN','aggregate inputs unavailable'))
        # History knowledge is independent of admission of later attempts. This
        # never treats a malformed suffix or corrupt new artifact as evidence.
        try:
            with _outcome_lock(output):
                history=_read_history(output,_campaign_header(output))
                error=HistoryError(str(error),history['reports'])
        except HistoryError as history_error:error=history_error
        except (OSError,ValueError,TypeError,KeyError):pass
        return _history_withheld(result,error)


def publish_aggregate(output,destination,owner=None):
    """Commit exactly once before producing a user-facing timestamp report."""
    output=Path(output).resolve();destination=Path(destination).absolute()
    if destination.parent.resolve()!=output:raise HistoryError('aggregate publication must remain in its campaign directory')
    target=_publication(output,destination.name)
    with _outcome_lock(output):
        loaded=load_campaign(output);inputs=_snapshot_inputs(output,owner)
        history=_read_history(output,loaded,recover=True)
        if target.exists():raise HistoryError('immutable aggregate publication already exists; use a fresh name',history['reports'])
        result=_aggregate_current(output,owner,loaded,inputs);_fold_outcomes(result,history['reports'])
        # The reducer consumed one snapshot. A concurrent acquisition or changed
        # review cannot be silently hashed as though this result had read it.
        fresh=load_campaign(output)
        if (_outcome_identity(fresh)!=history['identity'] or _acquisition_input(fresh)!=_acquisition_input(loaded)
                or _snapshot_inputs(output,owner)!=inputs):
            raise HistoryError('campaign inputs changed while the aggregate was being reduced',history['reports'])
        sequence=history['sequence']+1
        result['outcomeHistory']=row('PASS',committedReports=sequence,previousSha256=history['head'],commitAuthority='immutable SHA-named outcome object')
        result['outcomeRecord']=dict(schemaVersion=OUTCOME_SCHEMA,sequence=sequence,parentSha256=history['head'],
                                    identity=history['identity'],identityDigest=digest(history['identity']),publication=target.name,
                                    acquisitionInput=_acquisition_input(loaded),inputSnapshots=inputs,requiredOutcomes=_required_outcomes(result))
        raw=_json_bytes(result);want=sha256(raw).hexdigest()
        object_file=under(output,f'aggregate-outcomes/objects/{sequence:08d}-{want}.json')
        _atomic_file(object_file,raw)  # the sole commit point; recovery scans it even if the next line never runs
        try:
            _atomic_file(target,raw)
            head=dict(schemaVersion=OUTCOME_SCHEMA,identityDigest=digest(history['identity']),sequence=sequence,sha256=want)
            _atomic_file(under(output,'aggregate-outcomes/head.json'),_json_bytes(head),True)
        except OSError as error:
            committed=dict(sequence=sequence,sha256=want,publication=target.name,outcomes=result['outcomeRecord']['requiredOutcomes'])
            raise HistoryError('committed outcome retained; publication recovery required: '+str(error),[*history['reports'],committed]) from error
        return result


def verify_phase1_receipt(output,file,producer_lease=None):
    output=Path(output).resolve();file=Path(file).resolve()
    try:
        if file.parent!=output:raise IntegrityError('phase-one receipt is outside its campaign directory')
        with _producer_lease(output,producer_lease),_outcome_lock(output):
            loaded=load_campaign(output);history=_read_history(output,loaded)
            if history['pending'] or not history['reports']:raise IntegrityError('outcome publication recovery is required')
            last=history['reports'][-1];raw=file.read_bytes();actual=sha256(raw).hexdigest()
            if actual!=last['sha256']:raise IntegrityError('phase-one receipt is not the current committed outcome')
            if last['record']['acquisitionInput']!=_acquisition_input(loaded):
                raise IntegrityError('phase-one receipt predates the current acquisition journal')
            current=_snapshot_inputs(output,None)
            if any(current[key]!=last['record']['inputSnapshots'][key] for key in ('mechanism','viewing')):
                raise IntegrityError('phase-one receipt predates current causal/viewing input')
            result=parse_json(raw.decode('utf8'));_fold_outcomes(result,history['reports'])
            if result.get('phase1Ready') is not True:raise IntegrityError('current committed outcome does not establish phase-one readiness')
            # Fence post-capture input reads with identity/journal snapshots.
            # This catches an acquisition append or review edit during the
            # verification itself, rather than only on the next invocation.
            before=_campaign_header(output);post=_snapshot_inputs(output,None);after=_campaign_header(output)
            if (any(_outcome_identity(value)!=history['identity'] or _acquisition_input(value)!=_acquisition_input(loaded)
                    for value in (before,after))
                    or any(post[key]!=last['record']['inputSnapshots'][key] for key in ('mechanism','viewing'))):
                raise IntegrityError('campaign binding, acquisition journal or post-capture inputs changed during receipt verification')
            return row('PASS',sha256=actual,sequence=last['sequence'],subject=loaded['binding'].get('subject'),
                       instruments=loaded['binding'].get('instruments',{}),acquisitionInput=_acquisition_input(loaded))
    except (OSError,ValueError,TypeError,KeyError) as error:
        return row('INCONCLUSIVE','phase-one receipt not admitted: '+str(error))


def main(argv=None):
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--out',type=Path)
    parser.add_argument('--owner',type=Path)
    parser.add_argument('--verify-phase1-receipt',type=Path)
    parser.add_argument('--producer-lease')
    args=parser.parse_args(argv)
    if args.verify_phase1_receipt:
        if args.out or args.owner:parser.error('receipt verification is read-only; --out and --owner are not accepted')
        verified=verify_phase1_receipt(args.output,args.verify_phase1_receipt,args.producer_lease);print(json.dumps(verified))
        return 0 if verified['verdict']=='PASS' else 2
    if args.producer_lease:parser.error('--producer-lease only applies to receipt verification')
    if not args.out:parser.error('--out is required for a new aggregate publication')
    try:result=publish_aggregate(args.output,args.out,args.owner)
    except (OSError,ValueError,TypeError,KeyError) as error:
        # Do not replace an earlier receipt or append to an invalid history.
        verified=getattr(error,'verified',[])
        if not verified:
            try:
                with _outcome_lock(args.output):
                    verified=_read_history(args.output,_campaign_header(args.output))['reports']
            except HistoryError as history_error:verified=history_error.verified
            except (OSError,ValueError,TypeError,KeyError):pass
        failed=[dict(sequence=item['sequence'],sha256=item['sha256'],report=item['publication'],
                     rows=[value['id'] for value in item['outcomes']['rows']],
                     criticalGates=[value['id'] for value in item['outcomes']['gates']],globalFailure=item['outcomes']['globalFailure'])
                for item in verified if any(item['outcomes'].values())]
        print(json.dumps(dict(state='FAIL' if failed else 'INCONCLUSIVE',phase1Ready=False,error=str(error),published=False,
                              outcomeHistory='INCONCLUSIVE',verifiedPrefix=len(verified),retainedFailures=failed)))
        return 4 if failed else 2
    print(json.dumps(dict(state=result['state'],phase1Ready=result['phase1Ready'],GF0=result['GF0']['verdict'],rows=len(result['rows']))))
    return {'PASS':0,'FAIL':4,'OWNER':3,'NOT_RUN':2,'INCONCLUSIVE':2}.get(result['state'],2)


if __name__=='__main__':
    sys.exit(main())
