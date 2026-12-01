"""Offline red/green controls for the durable R003F aggregate consumer."""
from copy import deepcopy
from hashlib import sha256
import json
import os
from pathlib import Path
from contextlib import redirect_stdout
from io import StringIO
import subprocess
import socket
import sys
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

from r003f_hidden_test_fixtures import encoded
import r003f_campaign_aggregate as A
import r003f_metrics as M


def record(kind, scene=None, *, arm='B0', tier='refined', engine='chromium',
           dpr=1, evidence=None, ident=None, **extra):
    job = dict(id=ident or f'{kind}-{tier}-{len(str(scene))}', kind=kind, engine=engine,
               dpr=dpr, tier=tier, scene=scene or {}, arms=[arm], rowIds=['F-NET'], **extra)
    return dict(job=job, attempt=job['id']+'--1', measurement=dict(rows=[], evidence=evidence or {}),
                admitted=True, complete=True, artifacts={}, root=Path('.'))


def measured(value=20, altitude=-20, phase=.5):
    return dict(status='MEASURED', phaseFraction=phase, waxing=True, altitudeDeg=altitude,
                litLstar=value, litMinusSky=value-5, discMedianLstar=value,
                skyLstar=5, physicalMinusCalendar=30-value,
                referenceGeometry=dict(x=220, y=10, width=100, height=100),
                captureSha256='a'*64, referenceSha256='b'*64, offsetSha256='c'*64,
                candidateTier='refined-terrain', referenceTier='refined-terrain',
                nativeD1=dict(verdict='PASS'), maskSha256='d'*64,
                litCoefficientOfVariation=.5, referenceLitCoefficientOfVariation=.5,
                darkLstarStandardDeviation=1, skyOnlyLitMinusSky=dict(withinOneLstar=True, Lstar=0))


def pair(count=0, maximum=0, *, disabled=False):
    return dict(first='a'*64, second='b'*64, sameContext=True,
                diff={key:dict(count=count if key=='buckle' else 0, max=maximum if key=='buckle' else 0)
                      for key in ('inner','disc','outside','strap','buckle')}, outside=[],
                raster=dict(requested='disabled' if disabled else 'default',
                            actualMode='software' if disabled else 'enabled-rasterization',
                            modeVerified=True,disabledVerified=disabled, enabledVerified=not disabled))


class Algorithms(unittest.TestCase):
    def test_nested_failure_is_not_erased_by_parent_success_or_retry(self):
        self.assertTrue(A.failure_signals(dict(state='PASS', evidence={'deep':[dict(verdict='FAIL')]})))
        self.assertFalse(A.failure_signals(dict(state='PASS', expectedObservation=dict(verdict='FAIL')), True))
        self.assertTrue(A.failure_signals(dict(expectedObservation=dict(verdict='FAIL')), False))
        self.assertTrue(A.failure_signals(dict(state='PASS',evidence={'DB1':'FAIL'})))

    def test_wrong_observed_phase_or_sense_cannot_become_a_matching_surface_or_transition(self):
        first=record('clear',dict(f=.5,wax=False),tier='initial',evidence={'metrics':{'B0':measured(20,phase=.99)}})
        second=record('clear',dict(f=.5,wax=False),evidence={'metrics':{'B0':measured(20,phase=.99)}})
        first['measurement']['evidence']['metrics']['B0']['candidateTier']='initial-v5'
        self.assertEqual(A.reduce_surface([first,second])['verdict'],'FAIL')
        data=self.transitions()
        for item in data:
            item['measurement']['evidence']['metrics']['B0'].update(phaseFraction=.314,waxing=False)
        self.assertEqual(A.reduce_transitions(data)['verdict'],'FAIL')

    def test_measured_status_does_not_hide_a_missing_required_terrain_or_cloud_observation(self):
        item=record('weather',dict(f=.5),evidence={'metrics':{'B0':measured()}})
        item['job']['rowIds']=['F-INV-4','F-LEG-4']
        item['measurement']['rows']=[dict(id='F-INV-4',verdict='INCONCLUSIVE'),dict(id='F-LEG-4',verdict='OWNER',cloud={'B0':{'verdict':'INCONCLUSIVE'}})]
        self.assertFalse(A.native_observation_complete(item))
        item['measurement']['rows']=[dict(id='F-INV-4',verdict='FAIL'),dict(id='F-LEG-4',verdict='OWNER')]
        self.assertTrue(A.native_observation_complete(item),'an observed failing candidate remains measured evidence')

    def test_B2_full_detector_waits_for_M_D_but_preowner_D1_is_separate(self):
        values=measured(20,phase=.08);values['nativeD1']={'verdict':'FAIL'}
        item=record('mutation',dict(f=.08),control='B2',target='F-D',evidence={
            'expectedObservation':{'metrics':{'B0':values},'d1':{'B0':{'verdict':'FAIL'}},'baseline':measured()},
            'controlDetection':{'verdict':'OWNER','expectedDefect':True}})
        empty={'groups':[]}
        pending=A.controls_report([item],empty,empty,empty)['controls'][0]
        self.assertEqual(pending['verdict'],'OWNER')
        self.assertTrue(pending['detection']['D1Detected'])
        detected=A.controls_report([item],empty,empty,empty,{'F_L':0,'F_U':None,'M_D':11})['controls'][0]
        self.assertEqual(detected['verdict'],'PASS')
        not_detected=A.controls_report([item],empty,empty,empty,{'F_L':0,'F_U':None,'M_D':10})['controls'][0]
        self.assertEqual(not_detected['verdict'],'FAIL')

    def test_surface_requires_both_actual_tiers_and_accepts_the_literal_boundary(self):
        initial=record('clear',dict(f=.5,wax=True),tier='initial',evidence={'metrics':{'B0':measured(20)}})
        refined=record('clear',dict(f=.5,wax=True),evidence={'metrics':{'B0':measured(20.6)}})
        initial['measurement']['evidence']['metrics']['B0']['candidateTier']='initial-v5'
        self.assertEqual(A.reduce_surface([initial,refined])['verdict'],'FAIL')
        refined['measurement']['evidence']['metrics']['B0']=measured(20.5)
        accepted=A.reduce_surface([initial,refined])
        self.assertEqual(accepted['verdict'],'PASS')
        self.assertEqual(accepted['groups'][0]['signedRefinedMinusInitialLstar']['litLstar'],.5)
        refined['measurement']['evidence']['metrics']['B0']=measured(19.5)
        self.assertEqual(A.reduce_surface([initial,refined])['groups'][0]['signedRefinedMinusInitialLstar']['litLstar'],-.5)
        self.assertEqual(A.reduce_surface([initial])['verdict'],'NOT_RUN')
        refined['measurement']['evidence']['metrics']['B0']['candidateTier']='initial-v5'
        self.assertEqual(A.reduce_surface([initial,refined])['verdict'],'NOT_RUN')

    def test_surface_near_new_reports_disc_metric_without_inventing_a_lit_aperture(self):
        records=[]
        for tier,value in [('initial',10),('refined',10.4)]:
            metric=measured(value,phase=.01)
            metric.update(litLstar=None,litMinusSky=None,candidateTier='initial-v5' if tier=='initial' else 'refined-terrain')
            records.append(record('clear',dict(f=.01),tier=tier,evidence={'metrics':{'B0':metric}}))
        result=A.reduce_surface(records)
        self.assertEqual(result['verdict'],'PASS',result)
        self.assertEqual(result['groups'][0]['statistic'],'discMedianLstar')

    def transitions(self):
        values=[]
        for index,alt in enumerate(A.ALTITUDES):
            metric=measured(15+index,altitude=alt,phase=.99)
            ev={'metrics':{'B0':metric},'light':{'B0':dict(verdict='PASS',cssBeam=0,up=max(0,min(1,(alt+2)/6)))},
                'db1':{'B0':dict(verdict='PASS' if -2<alt<4 else 'NOT_APPLICABLE')}}
            values.append(record('transition',dict(f=.99,wax=True,alt=alt),evidence=ev,ident=f'a{index}'))
        return values

    def test_transition_does_not_sort_away_a_reversal_or_omit_a_grid_cell(self):
        data=self.transitions()
        result=A.reduce_transitions(data)
        self.assertEqual(result['verdict'],'PASS',result)
        self.assertEqual(len(result['groups'][0]['observations']),17)
        self.assertEqual(result['groups'][0]['stepMinus2ToMinus1'],3)
        data[9]['measurement']['evidence']['metrics']['B0']['litLstar']=1
        self.assertEqual(A.reduce_transitions(data)['verdict'],'FAIL')
        self.assertEqual(A.reduce_transitions(self.transitions()[:-1])['verdict'],'NOT_RUN')

    def test_db1_failure_is_not_hidden_by_monotonic_transition(self):
        data=self.transitions()
        data[6]['measurement']['evidence']['db1']['B0']['verdict']='FAIL'
        result=A.reduce_transitions(data)
        self.assertEqual(result['verdict'],'FAIL')
        self.assertEqual(result['db1']['verdict'],'FAIL')

    def test_two_proportion_literal_count_and_degeneracy(self):
        self.assertEqual(A.proportion_test([False]*20,[True]*20)['verdict'],'FAIL')
        self.assertEqual(A.proportion_test([False,True]*10,[False,True]*10)['verdict'],'PASS')
        self.assertEqual(A.proportion_test([False]*20,[False]*20)['verdict'],'INCONCLUSIVE')
        self.assertEqual(A.proportion_test([True]*19,[True]*20)['verdict'],'NOT_RUN')

    def strap(self):
        records=[]
        for treatment in A.TREATMENTS:
            for repeat in range(10):
                records.append(record('strap',dict(f=.85,wax=False,weather={'code':2,'cover':50}),
                                      ident=f'{treatment}-{repeat}',armsOverride=['B0','B1c'],treatment=treatment,
                                      repeatIndex=repeat,repeatCount=10,
                                      evidence={'pairsByArm':{'B0':[pair()],'B1c':[pair()]}}))
                records[-1]['job']['arms']=['B0','B1c']
        return records

    def review(self,digest,**extra):
        return dict(inputDigest=digest,verdict='PASS',receipt='private-review',date='2026-12-01',
                    mechanism='bounded observed compositor effect',physicalFidelity='PASS',experientialFidelity='PASS',
                    coversAllRequiredGroups=True,**extra)

    def test_zero_outside_changes_do_not_invent_a_causal_mechanism(self):
        data=self.strap()
        result=A.reduce_strap(data,{})
        self.assertTrue(result['cohortComplete'])
        self.assertEqual(result['verdict'],'INCONCLUSIVE')
        reviewed=A.reduce_strap(data,{},self.review(result['inputDigest'],conclusion='effect-absent'))
        self.assertEqual(reviewed['verdict'],'PASS',reviewed)
        data[0]['measurement']['evidence']['pairsByArm']['B1c'][0]['second']='e'*64
        self.assertEqual(A.reduce_strap(data,{},self.review(result['inputDigest']))['verdict'],'INCONCLUSIVE')

    def test_effect_rectangle_does_not_silently_hide_buckle_or_unclassified_pixels(self):
        data=self.strap();changed=data[0]['measurement']['evidence']['pairsByArm']['B1c'][0]
        changed['outside']=[dict(devicePixel=[200,25],owner='span.wt',distanceToLimbCSS=5,deltaRGB=[1,0,0]),
                            dict(devicePixel=[160,25],owner='div.buckle',distanceToLimbCSS=50,deltaRGB=[16,0,0])]
        changed['diff']['outside']=dict(count=2,max=16);changed['diff']['strap']=dict(count=1,max=1)
        changed['geometry']={'buckle':dict(x=150,y=10,width=30,height=35)}
        current=A.reduce_strap(data,{})
        review=self.review(current['inputDigest'],effectRectangleCSS=dict(x=190,y=20,width=30,height=20),
                           otherOutsideEffectRow='F-OUT-3',buckleInputDigest='f'*64)
        self.assertEqual(A.reduce_strap(data,{},review)['verdict'],'INCONCLUSIVE')
        buckle=dict(verdict='PASS',inputDigest='f'*64)
        self.assertEqual(A.reduce_strap(data,{},review,buckle)['verdict'],'PASS')
        changed['outside'][0]['deltaRGB'][0]=2;changed['diff']['strap']['max']=2
        review['inputDigest']=A.reduce_strap(data,{})['inputDigest']
        self.assertEqual(A.reduce_strap(data,{},review,buckle)['verdict'],'FAIL')

    def buckle(self,coarse=False):
        values=[]
        for raster in ('default','disabled'):
            for repeat in range(20):
                hit=repeat%2==0
                code,count=(16,51) if coarse else (1,2)
                ps=[pair(count if hit else 0,code if hit else 0,disabled=raster=='disabled') for _ in range(2)]
                ev=dict(pairsByArm={'B0':deepcopy(ps),'B1c':ps},noop=pair(51,16,disabled=raster=='disabled'))
                item=record('buckle',dict(f=.85,wax=False),ident=f'{raster}-{repeat}',raster=raster,
                            repeatIndex=repeat,repeatCount=20,evidence=ev)
                item['job']['arms']=['B0','B1c'];values.append(item)
        return values

    def test_cohort_sharing_keeps_twenty_trials_per_arm_and_reports_both_rates(self):
        result=A.reduce_buckle(self.buckle(True),{})
        self.assertEqual(result['verdict'],'PASS',result)
        self.assertEqual(len(result['groups']),4)
        for group in result['groups']:
            self.assertEqual(group['anyRimChange']['samePairs'],20)
            self.assertEqual(group['coarse51PixelsMax16']['p'],1)
            self.assertEqual(group['exactHistoricalSignedSignature'],'UNOBSERVED_NO_RAW_BASELINE')

    def test_coarse_degeneracy_requires_bound_review_even_when_any_rim_test_passes(self):
        data=self.buckle(False)
        result=A.reduce_buckle(data,{})
        self.assertEqual(result['verdict'],'INCONCLUSIVE')
        review=self.review(result['inputDigest'],outsideChange=True,conclusion='different-artifact')
        self.assertEqual(A.reduce_buckle(data,{},review)['verdict'],'PASS')
        review.update(hypothesis='H-B1')
        for item in data:
            item['measurement']['evidence']['noop']=pair()
        changed=A.reduce_buckle(data,{})
        review['inputDigest']=changed['inputDigest']
        rejected=A.reduce_buckle(data,{},review)
        self.assertEqual(rejected['branches']['mechanism']['verdict'],'FAIL')
        self.assertEqual(rejected['verdict'],'INCONCLUSIVE','a rejected mechanism with a degenerate statistical route is unresolved')

    def test_raster_request_without_observation_cannot_pass(self):
        data=self.buckle(True)
        for item in data:
            if item['job']['raster']=='disabled':
                for ps in item['measurement']['evidence']['pairsByArm'].values():
                    for p in ps:p['raster']['disabledVerified']=False
        result=A.reduce_buckle(data,{})
        self.assertEqual(result['verdict'],'INCONCLUSIVE')
        self.assertFalse(result['rasterVerified'])

    def test_filed_fout3_alternative_preserves_branch_failure_without_premature_row_failure(self):
        data=self.buckle(True)
        for item in data:
            item['measurement']['evidence']['pairsByArm']['B1c']=[pair(disabled=item['job']['raster']=='disabled'),pair(51,16,disabled=item['job']['raster']=='disabled')]
        result=A.reduce_buckle(data,{})
        self.assertEqual(result['branches']['statistical']['verdict'],'FAIL')
        self.assertEqual(result['verdict'],'INCONCLUSIVE')
        self.assertFalse(A.failure_signals(result))
        review=self.review(result['inputDigest'],outsideChange=True)
        accepted=A.reduce_buckle(data,{},review)
        self.assertEqual(accepted['verdict'],'PASS')
        self.assertFalse(A.failure_signals(accepted))
        self.assertFalse(A.unavailable_signals(accepted))
        review['outsideChange']=False
        rejected=A.reduce_buckle(data,{},review)
        self.assertEqual(rejected['verdict'],'FAIL')
        self.assertTrue(A.failure_signals(rejected))
        accepted['branches']['statistical']['verdict']='PASS'
        self.assertTrue(A.failure_signals(accepted),'forged OR shape cannot suppress the raw failed branch')

    def test_statistical_route_can_pass_with_a_rejected_mechanism_and_default_observed_software(self):
        data=self.buckle(True)
        for item in data:
            if item['job']['raster']=='default':
                for values in item['measurement']['evidence']['pairsByArm'].values():
                    for value in values:value['raster'].update(actualMode='software',disabledVerified=True,enabledVerified=False)
        first=A.reduce_buckle(data,{})
        review=dict(self.review(first['inputDigest'],outsideChange=False),verdict='FAIL')
        result=A.reduce_buckle(data,{},review)
        self.assertEqual(result['verdict'],'PASS',result)
        self.assertEqual(result['branches']['mechanism']['verdict'],'FAIL')
        self.assertFalse(A.failure_signals(result))

    def test_actual_registered_diagnostic_pair_roles_do_not_invent_B0_trials(self):
        plan=A._registered_plan('phase1',False,A.hash_file(Path(A.__file__).with_name('r003f_campaign_plan.cjs')))
        jobs=[j for j in plan['jobs'] if j.get('diagnostic') and j['kind'] in ('strap','buckle')]
        self.assertEqual(len(jobs),6)
        for job in jobs:
            ps=[pair()]*(2 if job['kind']=='buckle' else 1)
            item=record(job['kind'],evidence={'pairs':ps});item['job']=job
            item['measurement']['rows']=[dict(id=key,verdict='PASS' if key in ('F-NET','F-OUT-1') else 'INCONCLUSIVE') for key in job['rowIds']]
            self.assertTrue(A.native_observation_complete(item),job['id'])
            if 'F-OUT-1' in job['rowIds']:self.assertEqual(A.census_report([item])['verdict'],'PASS')
            self.assertEqual(set(A.pair_populations(item)),{'B1c'})

    def test_canonical_B0_T_audit_is_complete_measurement_while_owner_acceptance_stays_pending(self):
        qa=Path(A.__file__).parent
        script="const fs=require('node:fs'),vm=require('node:vm'),m={require,module:{exports:{}}};vm.runInNewContext(fs.readFileSync(process.argv[1],'utf8')+'\\nglobalThis.observe=observeCalendar;',m);const c=new Float32Array([1,1,1]),a=new Float32Array([1]),v=new Float32Array([.4,.4,.4]),g=.020/(.2126*v[0]+.7152*v[1]+.0722*v[2]),o=new Float32Array(Array.from(v,x=>x*g));process.stdout.write(JSON.stringify(m.observe(c,a,v,o,g,'B0-T',null,a.slice())))"
        audit=json.loads(subprocess.check_output(['node','-e',script,str(qa/'r003f_variants.cjs')],text=True))
        self.assertEqual(audit['verdict'],'OWNER')
        with tempfile.TemporaryDirectory(prefix='r003f-owner-d1-') as temporary:
            root=Path(temporary);png=root/'b0-t.png';png.write_bytes(encoded(np.zeros((1,1,3),dtype=np.uint8)))
            audit.update(source='result',physicalIdentity='physical',profileIdentity='profile',scene={'size':160})
            meta=dict(arm='B0-T',sha256=A.hash_file(png),servedIndexSha256='1'*64,
                      state={'tier':'refined-terrain','accepted':{'identity':'physical','profile':'profile','scene':{'size':160}}},
                      calendarAudit=audit,calendarAuditBinding={'status':'BOUND','servedIndexSha256':'1'*64,
                      'acceptedIdentity':'physical','acceptedProfile':'profile','workerMessageIdentityMatched':True})
            observed=M.native_d1(meta);self.assertEqual(observed['verdict'],'OWNER')
            metric=measured();metric.update(captureSha256=meta['sha256'],nativeD1=observed)
            item=record('clear',arm='B0-T',evidence={'metrics':{'B0-T':metric}})
            item['job']['rowIds']=['F-D'];item['measurement']['rows']=[dict(id='F-D',verdict='OWNER')]
            item['root']=root
            def save():
                (root/'b0-t.json').write_text(json.dumps(meta));item['artifacts']={p.name:A.hash_file(p) for p in root.iterdir()}
                metric['nativeD1']=M.native_d1(meta)
            save()
            self.assertTrue(A.native_observation_complete(item))
            self.assertEqual(item['measurement']['rows'][0]['verdict'],'OWNER')
            meta['calendarAudit']['maxLuminanceDeviation']=1;save()
            self.assertFalse(A.native_observation_complete(item),'OWNER cannot hide missing or failed numerical invariants')
            meta['calendarAudit']['maxLuminanceDeviation']=0;meta['calendarAuditBinding']['acceptedIdentity']='stale';save()
            self.assertFalse(A.native_observation_complete(item))
            metric['nativeD1']={'verdict':'OWNER'}
            self.assertFalse(A.native_observation_complete(item),'an arbitrary OWNER placeholder is not measured evidence')


class DurableEvidence(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(prefix='r003f-aggregate-');self.root=Path(self.temp.name)
        self.job=dict(id='one',kind='hidden',engine='chromium',dpr=1,tier='initial',scene={'f':.85},arms=['B0'],rowIds=['F-NET','F-LEG-1'])
        self.plan=dict(schemaVersion='r003f-plan-v1',campaign='phase1',diagnose=False,jobs=[self.job])
        self.binding=dict(schemaVersion=1,campaign='phase1',diagnose=False,subject={'commit':'1'*40,'tree':'2'*40},
                          planSha256=A.digest(self.plan),instruments={})
        self.write('plan.json',self.plan);self.write('binding.json',self.binding)
        (self.root/'attempts.jsonl').write_text('')

    def tearDown(self):self.temp.cleanup()

    def write(self,path,value):
        target=self.root/path;target.parent.mkdir(parents=True,exist_ok=True)
        target.write_text(json.dumps(value),encoding='utf8');return target

    def attempt(self,n,measurement):
        name=f'one--{n}';self.write(name+'/job.json',self.job);self.write(name+'/measurement.json',measurement)
        artifacts=[dict(path=f.relative_to(self.root).as_posix(),sha256=sha256(f.read_bytes()).hexdigest())
                   for f in (self.root/name).rglob('*') if f.is_file()]
        events=[dict(seq=2*n-1,kind='BEGIN',attempt=name,id='one'),
                dict(seq=2*n,kind='END',attempt=name,id='one',result=dict(**measurement,artifacts=artifacts))]
        with (self.root/'attempts.jsonl').open('a') as stream:
            for event in events:stream.write(json.dumps(event)+'\n')

    def test_missing_cell_returns_twenty_six_rows_and_never_readiness(self):
        result=A.aggregate(self.root)
        self.assertEqual(len(result['rows']),26)
        self.assertFalse(result['phase1Ready'])
        self.assertFalse(result['evidenceCompleteness']['nativeComplete'])
        self.assertEqual(result['subject'],self.binding['subject'])

    def test_earlier_nested_failure_survives_later_parent_pass(self):
        self.attempt(1,dict(schemaVersion='r003f-job-measurement-v1',state='PASS',rows=[dict(id='F-LEG-1',verdict='PASS')],evidence={'nested':{'verdict':'FAIL'}}))
        self.attempt(2,dict(schemaVersion='r003f-job-measurement-v1',state='PASS',rows=[dict(id='F-LEG-1',verdict='PASS')],evidence={}))
        result=A.aggregate(self.root)
        self.assertEqual(result['state'],'FAIL')
        self.assertTrue(result['retainedFailures'])

    def test_earlier_critical_detector_failure_latches_its_row_after_retry(self):
        self.job.update(kind='mutation',control='limb10',target='F-OUT-1',rowIds=['F-NET','F-OUT-1'])
        self.binding['planSha256']=A.digest(self.plan);self.write('plan.json',self.plan);self.write('binding.json',self.binding)
        for number,status in ((1,'FAIL'),(2,'PASS')):
            self.attempt(number,dict(schemaVersion='r003f-job-measurement-v1',state=status,
                                    rows=[dict(id='F-OUT-1',verdict=status)],evidence={'controlDetection':{'verdict':status}}))
        result=A.aggregate(self.root)
        self.assertEqual(next(item for item in result['rows'] if item['id']=='F-OUT-1')['verdict'],'FAIL')

    def test_earlier_B2_D1_detector_failure_remains_a_preowner_gate(self):
        self.job.update(kind='mutation',control='B2',target='F-D',rowIds=['F-NET','F-D'])
        self.binding['planSha256']=A.digest(self.plan);self.write('plan.json',self.plan);self.write('binding.json',self.binding)
        for number,observed,status in ((1,'PASS','FAIL'),(2,'FAIL','OWNER')):
            self.attempt(number,dict(schemaVersion='r003f-job-measurement-v1',state=status,
                                    rows=[dict(id='F-D',verdict=status)],evidence={'expectedObservation':{'d1':{'B0':{'verdict':observed}}}}))
        result=A.aggregate(self.root)
        self.assertEqual(result['preOwnerCriticalControls']['verdict'],'FAIL')
        self.assertTrue(any('earlier' in value.get('reason','') for value in result['preOwnerCriticalControls']['controls']))

    def test_declared_artifact_tampering_fails_and_cannot_leave_positive_evidence(self):
        self.attempt(1,dict(schemaVersion='r003f-job-measurement-v1',state='PASS',rows=[dict(id='F-NET',verdict='PASS')],evidence={}))
        self.write('one--1/measurement.json',dict(state='PASS',rows=[]))
        result=A.aggregate(self.root)
        self.assertEqual(result['state'],'FAIL')
        self.assertEqual(result['integrity']['verdict'],'FAIL')

    def test_bound_plan_and_job_must_match_exactly(self):
        self.attempt(1,dict(state='PASS',rows=[],evidence={}))
        self.plan['jobs'][0]['dpr']=2;self.write('plan.json',self.plan)
        self.assertEqual(A.aggregate(self.root)['integrity']['verdict'],'FAIL')

    def test_duplicate_journal_keys_are_rejected_instead_of_overwriting_failure(self):
        (self.root/'attempts.jsonl').write_text('{"seq":1,"kind":"BEGIN","id":"one","attempt":"one--1","id":"other"}\n')
        self.assertEqual(A.aggregate(self.root)['integrity']['verdict'],'FAIL')

    def test_hash_bound_but_wrong_requested_recipe_cannot_match_the_plan(self):
        self.write('one--1/cells.json',[dict(id='wrong-phase',f=.99)])
        self.attempt(1,dict(schemaVersion='r003f-job-measurement-v1',state='PASS',rows=[],evidence={}))
        result=A.aggregate(self.root)
        self.assertEqual(result['integrity']['verdict'],'FAIL')
        self.assertIn('recipe',result['integrity']['reason'])

    def test_seeded_network_payload_requires_real_route_and_proxy_proof(self):
        job=dict(expectedFailure=True)
        control=dict(kind='exact-url-classify-continue',status='DETECTED',url='http://r003f-negative.invalid/control',
                     observedContinues=1,observedProxyRefusals=1,actualExternalResponses=0,classifierRestored=True,mutationSha256='a'*64)
        network=dict(seededControlCount=1,actualAllowedOffLoopback=1,routeContinuedOffLoopback=1,actualExternalResponses=0,
                     refusedAtProxy=1,ok=False,proofComplete=True,controls=[control])
        measurement=dict(rows=[dict(id='F-NET',verdict='PASS',expectedObservation=network)])
        self.assertTrue(A._safe_network_control(job,measurement))
        network['actualAllowedOffLoopback']=0
        self.assertFalse(A._safe_network_control(job,measurement),'old synthetic-ledger evidence is not the real route control')

    def test_sheet_census_requires_every_crop_scale_and_native_column(self):
        item=record('clear',dict(f=.5),ident='clear')
        item['attempt']='clear--1';item['job']['arms']=['B0','B1c']
        inventory={};sources=[]
        for column,name in [('B0','base'),('B1c','b1c'),('reference','reference'),('physical +20','physical')]:
            png=self.root/'clear--1'/'captures'/(name+'.png');png.parent.mkdir(parents=True,exist_ok=True)
            png.write_bytes(encoded(np.zeros((1,1,3),dtype=np.uint8)))
            meta=self.write('clear--1/captures/'+name+'.json',{})
            for path in (png,meta):inventory[path.relative_to(self.root).as_posix()]=sha256(path.read_bytes()).hexdigest()
            sources.append(dict(column=column,path=png.relative_to(self.root).as_posix(),sha256=inventory[png.relative_to(self.root).as_posix()],metadata=meta.relative_to(self.root).as_posix()))
        records=[]
        for crop in ('full','moon','context','header','strap','buckle'):
            for scale in (1,3):
                target=self.root/'viewing'/f'{crop}-{scale}.png';target.parent.mkdir(exist_ok=True)
                target.write_bytes(encoded(np.zeros((scale,scale,3),dtype=np.uint8)))
                records.append(dict(kind='native-crop-sheet',cell='clear',crop=crop,scale=scale,resampling='nearest-neighbour',
                                    path=target.relative_to(self.root).as_posix(),sha256=sha256(target.read_bytes()).hexdigest(),sources=deepcopy(sources)))
        manifest=dict(schemaVersion='r003f-private-viewing-v2',subject=self.binding['subject'],
                      bindingSha256=sha256((self.root/'binding.json').read_bytes()).hexdigest(),status='PREPARED_NOT_VIEWED',missing=[],records=records)
        self.write('viewing/manifest.json',manifest)
        self.assertTrue(A.viewing_sheets(self.root,self.binding,inventory,[item])['complete'])
        removed=manifest['records'].pop();self.write('viewing/manifest.json',manifest)
        self.assertFalse(A.viewing_sheets(self.root,self.binding,inventory,[item])['complete'])
        manifest['records'].append(removed);manifest['records'][0]['sources'].pop(1);self.write('viewing/manifest.json',manifest)
        self.assertEqual(A.viewing_sheets(self.root,self.binding,inventory,[item])['verdict'],'FAIL')

    def test_owner_receipt_requires_exact_subject_date_and_explicit_upper_disposition(self):
        owner=dict(schemaVersion='r003f-owner-decisions-v1',subject=self.binding['subject'],receipt='owner-link',date='2026-12-01',F_L=5,F_U=None,M_D=10)
        self.assertEqual(A.admit_owner(owner,self.binding['subject'])['verdict'],'PASS')
        owner['subject']={'commit':'9'*40}
        self.assertEqual(A.admit_owner(owner,self.binding['subject'])['verdict'],'FAIL')
        owner['subject']=self.binding['subject'];del owner['F_U']
        self.assertEqual(A.admit_owner(owner,self.binding['subject'])['verdict'],'FAIL')

    def test_owner_reassessment_applies_canonical_thresholds_without_mutating_source(self):
        value=measured(20);base=measured(20)
        ev={'metrics':{'B0':value},'baseline':base,'d1':{'B0':dict(verdict='PASS')},'light':{'B0':dict(verdict='PASS')}}
        source=record('clear',dict(f=.5),evidence=ev);old=deepcopy(source['measurement'])
        result=A.owner_rows(source,dict(F_L=16,F_U=None,M_D=10,receipt='owner'))
        self.assertEqual(result['F-LEG']['verdict'],'FAIL')
        result=A.owner_rows(source,dict(F_L=15,F_U=None,M_D=10,receipt='owner'))
        self.assertEqual(result['F-LEG']['verdict'],'PASS')
        self.assertEqual(source['measurement'],old)

    def test_es_owner_decision_recomputes_bound_pixels_and_exact_causal_authority(self):
        from r003f_campaign_measure import outside_preservation
        root=self.root/'es';root.mkdir();base=np.zeros((530,325,3),dtype=np.uint8)
        rectangle=dict(x=200,y=10,width=60,height=25);candidate=base.copy();candidate[15,205,0]=1
        item=record('clear',dict(f=.85),arm='B1c');item['root']=root
        for name,image in [('base',base),('repeat',base),('b1c',candidate)]:
            file=root/(name+'.png');file.write_bytes(encoded(image))
            meta=dict(sha256=A.hash_file(file),dpr=1,engine='chromium',version='fixture',contextGroup='one',contextSerial=1,
                      state={'disc':dict(x=220,y=10,width=90,height=90),'strap':rectangle,'buckle':dict(x=145,y=10,width=35,height=35)})
            (root/(name+'.json')).write_text(json.dumps(meta))
        item['artifacts']={p.name:A.hash_file(p) for p in root.iterdir()}
        raw=outside_preservation(meta,base,base,candidate);self.assertEqual(raw['verdict'],'OWNER')
        item['measurement']['evidence']={'comparisons':{'B1c':{'preservation':raw}}}
        before=deepcopy(item['measurement'])
        algorithms=Algorithms();data=algorithms.strap();p=data[0]['measurement']['evidence']['pairsByArm']['B1c'][0]
        p['outside']=[dict(devicePixel=[205,15],owner='span.wt.wt',distanceToLimbCSS=10,deltaRGB=[1,0,0])]
        p['diff']['outside']=dict(count=1,max=1);p['diff']['strap']=dict(count=1,max=1)
        pending=A.reduce_strap(data,{})
        causal=A.reduce_strap(data,{},algorithms.review(pending['inputDigest'],effectRectangleCSS=rectangle))
        self.assertEqual(causal['verdict'],'PASS')
        owner=dict(schemaVersion='r003f-owner-decisions-v1',subject=self.binding['subject'],receipt='owner',date='2026-12-01',F_L=5,F_U=None,M_D=10,
                   E_S=dict(accepted=True,evidenceDigest=causal['inputDigest'],rectangle=rectangle,maxCode=1))
        receipt=A.admit_owner(owner,self.binding['subject']);self.assertEqual(receipt['verdict'],'PASS')
        decision=A.es_rows(item,receipt['decisions'],causal)
        self.assertEqual(decision['verdict'],'PASS',decision)
        self.assertEqual(decision['cells']['B1c']['rawObservation']['verdict'],'OWNER')
        self.assertEqual(item['measurement'],before)
        for key,value in [('evidenceDigest','b'*64),('maxCode',0),('rectangle',dict(rectangle,x=199))]:
            stale=deepcopy(owner);stale['E_S'][key]=value
            self.assertEqual(A.es_rows(item,stale,causal)['verdict'],'INCONCLUSIVE')
        self.assertEqual(A.es_rows(item,owner,pending)['verdict'],'INCONCLUSIVE')
        rejected=deepcopy(owner);rejected['E_S']['accepted']=False
        self.assertEqual(A.es_rows(item,rejected,causal)['verdict'],'FAIL')


class NativeDb3(unittest.TestCase):
    def setUp(self):self.temp=tempfile.TemporaryDirectory(prefix='r003f-aggregate-db3-');self.root=Path(self.temp.name)
    def tearDown(self):self.temp.cleanup()

    def image(self,code):
        rgb=np.full((530,325,3),20,dtype=np.uint8);y,x=np.indices(rgb.shape[:2])
        rgb[(np.hypot(x+.5-270,y+.5-60)<50)&(x+.5>=270)]=code
        return rgb

    def capture(self,folder,name,code,minute,alt,arm,reference=False):
        folder.mkdir(exist_ok=True)
        rgb=self.image(code);phase=.01 if name.startswith('offset') else .314
        state=dict(disc=dict(x=220,y=10,width=100,height=100),header=[],current=True,composed=True,moonReady=True,
                   tier='refined-terrain',quality='empirical-adaptive',
                   truth=dict(phaseFraction=phase,moonAltitudeDeg=alt,waxing=False,lastConsumed={'observation':{'produced':{'epochMinute':minute},'fresh':True}}))
        meta=dict(id=name,dpr=1,arm=arm,tier='refined',engine='chromium',version='fixture',
                  contextGroup='one',contextSerial=1,reference=reference,wax=False,state=state,indexSha='1'*64)
        x,y,_,_,_,r=M.grid(rgb,meta)
        meta['skyIndices']=np.flatnonzero((r>=1.08)&(r<=1.6)&(x>=8)&(x<317)&(y>=8)&(y<522)).tolist()
        (folder/(name+'.png')).write_bytes(encoded(rgb));meta['sha256']=sha256((folder/(name+'.png')).read_bytes()).hexdigest()
        (folder/(name+'.json')).write_text(json.dumps(meta));return meta['sha256']

    def records(self):
        records=[]
        for side,arm,codes in [('base','B0',[45,60,75,90]),('candidate','B6',[45,50,55,60])]:
            folder=self.root/side;frames=[]
            for index,(minute,alt,code) in enumerate(zip(range(100,104),[-2,0,2,4],codes)):
                name=f'frame-{index}';ref=f'ref-{minute}';off=f'offset-{minute}'
                cardsha=self.capture(folder,name,code,minute,alt,arm)
                refsha=self.capture(folder,ref,100,minute,alt,'B0',True)
                offsha=self.capture(folder,off,20,minute,alt,'B0')
                frames.append(dict(index=index,capture=name,sha256=cardsha,geometryMinuteBefore=minute,geometryMinuteAfter=minute,
                                   sameConsumedMinute=True,gapFromPreviousMinute=1 if index else None,
                                   wallMs=index*1000,scheduledWallMs=index*1000,phaseFraction=.314,waxing=False,altitudeDeg=alt,
                                   reference=dict(capture=ref,sha256=refsha,geometryMinute=minute),g0=dict(capture=off,sha256=offsha,geometryMinute=minute)))
            item=record('motion',dict(f=.314,wax=False,reducedMotion=False),arm=arm,ident=side,evidence={'frames':frames})
            item['root']=folder;item['artifacts']={p.name:sha256(p.read_bytes()).hexdigest() for p in folder.iterdir()}
            records.append(item)
        return records

    def test_db3_reads_real_png_triplets_across_attempt_directories(self):
        base,candidate=self.records()
        result=A.motion_comparison(candidate,base,expected_frames=4,require_clip=False)
        self.assertEqual(result['verdict'],'PASS',result)
        self.assertTrue(result['nativePixelMeasurement'])
        self.assertEqual(result['expectedMinutes'],[100,101,102,103])
        self.assertLess(result['candidateMaximumRisePerMinute'],result['baselineMaximumRisePerMinute'])

    def test_db3_keeps_gaps_and_bad_reference_bindings_as_missing_evidence(self):
        base,candidate=self.records();candidate['measurement']['evidence']['frames'].pop(1)
        result=A.motion_comparison(candidate,base,expected_frames=4,require_clip=False)
        self.assertEqual(result['verdict'],'NOT_RUN')
        base,candidate=self.records();candidate['measurement']['evidence']['frames'][1]['reference']['sha256']='f'*64
        result=A.motion_comparison(candidate,base,expected_frames=4,require_clip=False)
        self.assertEqual(result['verdict'],'FAIL')

    def test_db3_does_not_admit_a_different_planned_phase_or_clock_anchor(self):
        base,candidate=self.records();candidate['job']['scene']['f']=.99
        self.assertEqual(A.motion_comparison(candidate,base,expected_frames=4,require_clip=False)['verdict'],'FAIL')
        candidate['job']['scene']['f']=.314;candidate['job']['scene']['instant']='2026-11-03T05:42:00Z'
        self.assertEqual(A.motion_comparison(candidate,base,expected_frames=4,require_clip=False)['verdict'],'FAIL')


class OutcomeHistory(unittest.TestCase):
    """Real file/PNG reducer outputs, followed by same-binding capture retries."""
    image=NativeDb3.image

    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(prefix='r003f-outcome-history-');self.root=Path(self.temp.name)
        self.jobs=[dict(id='surface-'+tier,kind='clear',engine='chromium',dpr=1,tier=tier,
                        scene={'f':.314,'wax':False,'alt':-20,'instant':'2026-11-15T09:42:00Z'},arms=['B0'],
                        rowIds=['F-NET','F-SURF'],timeoutMs=150000) for tier in ('initial','refined')]
        self.plan=dict(schemaVersion='r003f-plan-v1',campaign='phase1',diagnose=False,jobs=self.jobs)
        self.binding=dict(schemaVersion=1,campaign='phase1',diagnose=False,subject={'commit':'1'*40,'tree':'2'*40},
                          planSha256=A.digest(self.plan),instruments={})
        self.write(self.root/'plan.json',self.plan);self.write(self.root/'binding.json',self.binding)
        (self.root/'attempts.jsonl').write_text('');self.seq=0
        self.recipes=A._recipes_for_plan(self.plan)

    def tearDown(self):self.temp.cleanup()

    def write(self,file,value):
        file.parent.mkdir(parents=True,exist_ok=True);file.write_text(json.dumps(value),encoding='utf8')

    def attempt(self,tier,number,code):
        job=next(job for job in self.jobs if job['tier']==tier);name=job['id']+'--'+str(number)
        directory=self.root/name;captures=directory/'captures';captures.mkdir(parents=True)
        cells=self.recipes[job['id']];observed=[]
        for cell in cells:
            label=cell['id'];reference=cell.get('reference',False)
            shade=100 if reference or label=='physical' else 20 if label in ('offset','hidden') else code
            NativeDb3.capture(self,captures,label,shade,100,cell.get('alt',-20),cell['arm'],reference)
            meta=A.read_json(captures/(label+'.json'))
            actual_tier='refined' if reference else tier
            meta.update(status='CAPTURED',requestedTierObserved=True,arm=cell['arm'],tier=actual_tier,contextGroup=cell.get('contextGroup'))
            meta['state']['tier']='refined-terrain' if actual_tier=='refined' else 'initial-v5'
            meta['state']['quality']='empirical-adaptive' if actual_tier=='refined' else 'initial-v5'
            meta['state']['truth'].update(phaseFraction=cell.get('f',.314),moonAltitudeDeg=cell.get('alt',-20),waxing=False)
            self.write(captures/(label+'.json'),meta)
            observed.append(dict(id=label,status='CAPTURED',sha256=meta['sha256']))
        network=dict(ok=True,allowedOffLoopback=0,actualAllowedOffLoopback=0,actualExternalResponses=0,proofComplete=True,status='PASS')
        self.write(captures/'network.json',network);self.write(captures/'captures.json',dict(status='COMPLETE',cells=observed))
        values=M.metrics(captures,['base','reference','offset'])
        self.assertEqual(values['status'],'MEASURED',values)
        measurement=dict(schemaVersion='r003f-job-measurement-v1',state='INCONCLUSIVE',
                         rows=[dict(id='F-NET',verdict='PASS',network=network),dict(id='F-SURF',verdict='INCONCLUSIVE',reason='awaiting matched tiers')],
                         evidence={'metrics':{'B0':values},'baseline':values})
        self.write(directory/'job.json',job);self.write(directory/'cells.json',cells);self.write(directory/'measurement.json',measurement)
        artifacts=[dict(path=file.relative_to(self.root).as_posix(),sha256=A.hash_file(file)) for file in sorted(directory.rglob('*')) if file.is_file()]
        with (self.root/'attempts.jsonl').open('a',encoding='utf8') as stream:
            for kind,extra in [('BEGIN',{}),('END',{'result':dict(**measurement,artifacts=artifacts)})]:
                self.seq+=1;stream.write(json.dumps(dict(seq=self.seq,kind=kind,id=job['id'],attempt=name,**extra))+'\n')

    def publish(self,number):
        file=self.root/f'aggregate-{number:04}.json'
        with redirect_stdout(StringIO()):A.main(['--output',str(self.root),'--out',str(file)])
        return A.read_json(file)

    def test_real_paired_failure_cannot_clear_after_same_binding_capture_replacement(self):
        self.attempt('initial',1,40);self.attempt('refined',1,80)
        first=self.publish(1)
        self.assertEqual(first['families']['surface']['verdict'],'FAIL')
        self.attempt('refined',2,40)
        second=self.publish(2)
        self.assertEqual(second['families']['surface']['verdict'],'PASS','new tier pair is numerically repaired')
        self.assertEqual(next(row for row in second['rows'] if row['id']=='F-SURF')['verdict'],'FAIL',
                         'the earlier actual paired aggregate failure must remain a required row failure')
        self.assertEqual(second['state'],'FAIL')

    def test_missing_and_owner_outcomes_may_advance_but_expected_seed_failures_do_not_latch(self):
        self.attempt('initial',1,40);first=self.publish(1)
        self.assertEqual(first['families']['surface']['verdict'],'NOT_RUN')
        self.attempt('refined',1,40);second=self.publish(2)
        self.assertEqual(second['families']['surface']['verdict'],'PASS')
        self.assertNotEqual(next(r for r in second['rows'] if r['id']=='F-SURF')['verdict'],'FAIL')
        packet=deepcopy(second);packet['state']='OWNER';packet['retainedFailures']=[]
        packet['rows']=[dict(id=key,verdict='OWNER',contributions=[]) for key in A.ROWS]
        packet['rows'][0]=dict(id=A.ROWS[0],verdict='PASS',expectedObservation={'verdict':'FAIL'})
        self.assertEqual(A._required_outcomes(packet)['rows'],[])
        advanced=deepcopy(packet)
        for item in advanced['rows']:item['verdict']='PASS'
        A._fold_outcomes(advanced,[dict(sequence=1,sha256='a'*64,publication='aggregate-a.json',outcomes=A._required_outcomes(packet))])
        self.assertTrue(all(item['verdict']=='PASS' for item in advanced['rows']))

    def test_interrupted_committed_report_is_recovered_and_failure_retained(self):
        self.attempt('initial',1,40);self.attempt('refined',1,80)
        original=A._atomic_file
        def interrupted(file,raw,replace=False):
            if Path(file).name=='aggregate-0001.json':raise OSError('simulated process loss after object commit')
            return original(file,raw,replace)
        captured=StringIO()
        with patch.object(A,'_atomic_file',side_effect=interrupted),redirect_stdout(captured):
            code=A.main(['--output',str(self.root),'--out',str(self.root/'aggregate-0001.json')])
        self.assertEqual(code,4)
        self.assertEqual(json.loads(captured.getvalue())['state'],'FAIL')
        self.assertFalse((self.root/'aggregate-0001.json').exists())
        held=A.aggregate(self.root);self.assertEqual(held['outcomeHistory']['verdict'],'INCONCLUSIVE')
        self.assertEqual(next(r for r in held['rows'] if r['id']=='F-SURF')['verdict'],'FAIL')
        self.attempt('refined',2,40);recovered=self.publish(2)
        self.assertTrue((self.root/'aggregate-0001.json').is_file())
        self.assertEqual(recovered['families']['surface']['verdict'],'PASS')
        self.assertEqual(next(r for r in recovered['rows'] if r['id']=='F-SURF')['verdict'],'FAIL')
        self.assertEqual(recovered['outcomeRecord']['sequence'],2)

    def test_corrupt_second_object_retains_verified_first_failure_and_cannot_publish(self):
        self.attempt('initial',1,40);self.attempt('refined',1,80);self.publish(1)
        self.attempt('refined',2,40);self.publish(2)
        objects=sorted((self.root/'aggregate-outcomes/objects').glob('*.json'))
        objects[1].write_bytes(objects[1].read_bytes()+b' ')
        result=A.aggregate(self.root)
        self.assertEqual(result['outcomeHistory']['verdict'],'INCONCLUSIVE')
        self.assertEqual(result['state'],'FAIL');self.assertFalse(result['phase1Ready'])
        self.assertEqual(next(r for r in result['rows'] if r['id']=='F-SURF')['verdict'],'FAIL')
        captured=StringIO()
        with redirect_stdout(captured):code=A.main(['--output',str(self.root),'--out',str(self.root/'aggregate-0003.json')])
        self.assertEqual(code,4);self.assertFalse((self.root/'aggregate-0003.json').exists())
        self.assertEqual(json.loads(captured.getvalue())['verifiedPrefix'],1)

    def test_prior_failure_survives_inadmissible_new_journal_or_artifact(self):
        self.attempt('initial',1,40);self.attempt('refined',1,80);self.publish(1)
        journal=self.root/'attempts.jsonl';prior=journal.read_bytes()
        journal.write_bytes(prior+b'{"seq":5,"kind":"BEGIN",')
        held=A.aggregate(self.root)
        self.assertEqual(held['integrity']['verdict'],'FAIL')
        self.assertEqual(held['outcomeHistory']['verifiedPrefix'],1)
        self.assertEqual(next(r for r in held['rows'] if r['id']=='F-SURF')['verdict'],'FAIL')
        self.assertFalse(held['phase1Ready']);self.assertFalse(held['ownerDecisionReady'])
        captured=StringIO()
        with redirect_stdout(captured):code=A.main(['--output',str(self.root),'--out',str(self.root/'aggregate-0002.json')])
        self.assertEqual(code,4);self.assertEqual(json.loads(captured.getvalue())['verifiedPrefix'],1)
        self.assertFalse((self.root/'aggregate-0002.json').exists())
        journal.write_bytes(prior);self.attempt('refined',2,40)
        broken=self.root/'surface-refined--2/measurement.json';broken.write_bytes(broken.read_bytes()+b' ')
        held=A.aggregate(self.root)
        self.assertEqual(held['integrity']['verdict'],'FAIL')
        self.assertEqual(held['outcomeHistory']['verifiedPrefix'],1)
        self.assertEqual(next(r for r in held['rows'] if r['id']=='F-SURF')['verdict'],'FAIL')
        self.assertFalse(held['phase1Ready'])

    def test_other_binding_stale_projection_and_unindexed_report_are_withheld(self):
        first=self.publish(1);original=(self.root/'binding.json').read_bytes()
        self.binding['subject']['commit']='9'*40;self.write(self.root/'binding.json',self.binding)
        mismatch=A.aggregate(self.root)
        self.assertEqual(mismatch['outcomeHistory']['verdict'],'INCONCLUSIVE')
        self.assertEqual(mismatch['outcomeHistory']['verifiedPrefix'],0)
        (self.root/'binding.json').write_bytes(original)
        (self.root/'aggregate-unindexed.json').write_bytes((self.root/'aggregate-0001.json').read_bytes())
        self.assertIn('unindexed',A.aggregate(self.root)['outcomeHistory']['reason'])
        (self.root/'aggregate-unindexed.json').unlink()
        (self.root/'aggregate-0001.json').write_text(json.dumps(first)+' ')
        self.assertIn('timestamp',A.aggregate(self.root)['outcomeHistory']['reason'])

    def test_no_overwrite_and_kernel_lock_release_after_process_death(self):
        first=self.publish(1);raw=(self.root/'aggregate-0001.json').read_bytes()
        with self.assertRaises(A.HistoryError):A.publish_aggregate(self.root,self.root/'aggregate-0001.json')
        self.assertEqual((self.root/'aggregate-0001.json').read_bytes(),raw)
        script='import sys;from pathlib import Path;import r003f_campaign_aggregate as a\nwith a._outcome_lock(Path(sys.argv[1])):\n print("LOCKED",flush=True)\n sys.stdin.read()'
        process=subprocess.Popen([sys.executable,'-c',script,str(self.root)],cwd=Path(A.__file__).parent,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
        try:
            self.assertEqual(process.stdout.readline().strip(),'LOCKED')
            with self.assertRaises(A.HistoryError):A.publish_aggregate(self.root,self.root/'aggregate-0002.json')
        finally:
            process.kill();process.communicate(timeout=10)
        self.assertEqual(self.publish(2)['outcomeRecord']['sequence'],2)

    def test_ready_receipt_requires_current_head_and_exact_current_attempt_journal(self):
        # Boundary-only fixture: readiness is injected, never claimed as native
        # qualification. The actual persisted journal/report/verification paths run.
        template=A._aggregate_current(self.root)
        template.update(phase1Ready=True,state='OWNER',retainedFailures=[],hiddenControl={'verdict':'PASS'},preOwnerCriticalControls={'verdict':'PASS'})
        template['rows']=[dict(id=key,verdict='PASS',contributions=[]) for key in A.ROWS]
        with patch.object(A,'_aggregate_current',side_effect=lambda *a,**kw:deepcopy(template)):
            self.publish(1);self.publish(2)
        self.assertEqual(A.verify_phase1_receipt(self.root,self.root/'aggregate-0002.json')['verdict'],'PASS')
        self.assertIn('current committed',A.verify_phase1_receipt(self.root,self.root/'aggregate-0001.json')['reason'])
        with (self.root/'attempts.jsonl').open('a') as stream:
            stream.write(json.dumps(dict(seq=1,kind='BEGIN',id=self.jobs[0]['id'],attempt=self.jobs[0]['id']+'--1'))+'\n')
        stale=A.verify_phase1_receipt(self.root,self.root/'aggregate-0002.json')
        self.assertEqual(stale['verdict'],'INCONCLUSIVE');self.assertIn('acquisition journal',stale['reason'])

    def ready_boundary_fixture(self):
        template=A._aggregate_current(self.root)
        template.update(phase1Ready=True,state='OWNER',retainedFailures=[],hiddenControl={'verdict':'PASS'},preOwnerCriticalControls={'verdict':'PASS'})
        template['rows']=[dict(id=key,verdict='PASS',contributions=[]) for key in A.ROWS]
        with patch.object(A,'_aggregate_current',side_effect=lambda *a,**kw:deepcopy(template)):self.publish(1)
        return self.root/'aggregate-0001.json'

    def test_append_during_receipt_verification_is_detected_before_return(self):
        receipt=self.ready_boundary_fixture();original=A._snapshot_inputs;appended=False
        def append_after_snapshot(*args,**kwargs):
            nonlocal appended
            result=original(*args,**kwargs)
            if not appended:
                appended=True
                with (self.root/'attempts.jsonl').open('a') as stream:
                    stream.write(json.dumps(dict(seq=1,kind='BEGIN',id=self.jobs[0]['id'],attempt=self.jobs[0]['id']+'--1'))+'\n')
            return result
        with patch.object(A,'_snapshot_inputs',side_effect=append_after_snapshot):result=A.verify_phase1_receipt(self.root,receipt)
        self.assertEqual(result['verdict'],'INCONCLUSIVE');self.assertIn('changed during',result['reason'])
        self.assertFalse((self.root/'campaign.lock').exists())

    def test_direct_verification_uses_producer_lease_and_cli_accepts_only_the_live_parent_token(self):
        receipt=self.ready_boundary_fixture();marker=self.root/'campaign.lock';token='a'*32
        owner=dict(pid=os.getpid(),hostname=socket.gethostname(),nonce=token)
        marker.write_text(json.dumps(owner))
        direct=A.verify_phase1_receipt(self.root,receipt)
        self.assertEqual(direct['verdict'],'INCONCLUSIVE');self.assertIn('producer lease',direct['reason'])
        command=[sys.executable,A.__file__,'--output',str(self.root),'--verify-phase1-receipt',str(receipt),'--producer-lease']
        accepted=subprocess.run([*command,token],text=True,capture_output=True,check=False)
        self.assertEqual(accepted.returncode,0,accepted.stdout+accepted.stderr)
        self.assertEqual(json.loads(accepted.stdout)['verdict'],'PASS')
        self.assertEqual(A.read_json(marker),owner)
        rejected=subprocess.run([*command,'b'*32],text=True,capture_output=True,check=False)
        self.assertEqual(rejected.returncode,2);self.assertEqual(A.read_json(marker),owner)
        marker.unlink()
        self.assertEqual(A.verify_phase1_receipt(self.root,receipt)['verdict'],'PASS')
        self.assertFalse(marker.exists())

    def test_common_boundary_latches_terminal_causal_failure_but_not_failed_or_branch(self):
        algorithm=Algorithms();data=algorithm.buckle(True)
        for item in data:
            disabled=item['job']['raster']=='disabled'
            item['measurement']['evidence']['pairsByArm']['B1c']=[pair(disabled=disabled),pair(51,16,disabled=disabled)]
        unresolved=A.reduce_buckle(data,{})
        self.assertEqual(unresolved['verdict'],'INCONCLUSIVE')
        review=algorithm.review(unresolved['inputDigest'],outsideChange=True)
        accepted=A.reduce_buckle(data,{},review)
        rejected=A.reduce_buckle(data,{},dict(review,outsideChange=False))
        self.assertEqual(rejected['verdict'],'FAIL');self.assertEqual(accepted['verdict'],'PASS')
        template=A._aggregate_current(self.root)
        template.update(state='OWNER',phase1Ready=True,retainedFailures=[],hiddenControl={'verdict':'PASS'},preOwnerCriticalControls={'verdict':'PASS'})
        template['rows']=[dict(id=key,verdict='PASS',contributions=[]) for key in A.ROWS]
        def outcome(causal):
            value=deepcopy(template);target=next(r for r in value['rows'] if r['id']=='F-OUT-3')
            target.update(verdict=causal['verdict'],contributions=[deepcopy(causal)])
            value['families']['buckle']=deepcopy(causal);return value
        with patch.object(A,'_aggregate_current',return_value=outcome(unresolved)):self.publish(1)
        with patch.object(A,'_aggregate_current',return_value=outcome(accepted)):advanced=self.publish(2)
        self.assertEqual(next(r for r in advanced['rows'] if r['id']=='F-OUT-3')['verdict'],'PASS')
        with patch.object(A,'_aggregate_current',return_value=outcome(rejected)):self.publish(3)
        with patch.object(A,'_aggregate_current',return_value=outcome(accepted)):latched=self.publish(4)
        self.assertEqual(next(r for r in latched['rows'] if r['id']=='F-OUT-3')['verdict'],'FAIL')
        self.assertFalse(latched['phase1Ready'])

    def test_driver_instrument_subpaths_are_admitted_but_traversal_is_not(self):
        qa=Path(A.__file__).parent
        script='process.stdout.write(JSON.stringify(require(process.argv[1]).INSTRUMENT_FILES))'
        names=json.loads(subprocess.check_output(['node','-e',script,str(qa/'r003f_campaign.cjs')],text=True))
        self.assertIn('r0040/png.cjs',names);self.assertIn('r003f/original-page-functions.cjs',names)
        fixture=self.root/'instrument-repository';archive=fixture/'tools/qa'
        for name in names:
            target=archive/name;target.parent.mkdir(parents=True,exist_ok=True)
            target.write_bytes((qa/name).read_bytes())
        subprocess.run(['git','init','-q',str(fixture)],check=True)
        subprocess.run(['git','-C',str(fixture),'add','tools/qa'],check=True)
        tree=subprocess.check_output(['git','-C',str(fixture),'write-tree'],text=True).strip()
        commit=subprocess.check_output(['git','-C',str(fixture),'-c','user.name=Offline Fixture','-c','user.email=fixture@example.invalid',
                                        'commit-tree',tree,'-m','ephemeral instrument integration fixture'],text=True).strip()
        script='const m=require(process.argv[1]),p=require(process.argv[2]);process.stdout.write(JSON.stringify({keys:Object.keys(m.bindInstruments(process.argv[3],process.argv[5],process.argv[4])),plan:p.createPlan("phase1",{diagnose:true})}))'
        value=json.loads(subprocess.check_output(['node','-e',script,str(qa/'r003f_campaign.cjs'),str(qa/'r003f_campaign_plan.cjs'),str(fixture),str(archive),commit],text=True))
        self.assertEqual(set(value['keys']),set(names))
        self.plan=value['plan'];self.binding.update(diagnose=True,planSha256=A.digest(self.plan),
            instruments={name:A.hash_file(qa/name) for name in value['keys']})
        self.write(self.root/'plan.json',self.plan);self.write(self.root/'binding.json',self.binding)
        self.assertEqual(A.load_campaign(self.root)['integrity']['verdict'],'PASS')
        self.binding['instruments']['../AGENTS.md']='1'*64;self.write(self.root/'binding.json',self.binding)
        with self.assertRaises(A.IntegrityError):A.load_campaign(self.root)
        self.binding['instruments']={'linked/outside.cjs':A.hash_file(qa/'r003f_variants.cjs')}
        self.write(self.root/'binding.json',self.binding)
        outsider=self.root/'outside';outsider.mkdir();(outsider/'outside.cjs').write_bytes((qa/'r003f_variants.cjs').read_bytes())
        (archive/'linked').symlink_to(outsider,target_is_directory=True)
        with patch.object(A,'__file__',str(archive/'r003f_campaign_aggregate.py')):
            with self.assertRaises(A.IntegrityError):A.load_campaign(self.root)


if __name__=='__main__':unittest.main()
