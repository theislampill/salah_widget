"""Behavioral verdict controls; these synthetic records are not native evidence."""
import importlib.util
from pathlib import Path
import unittest


def subject():
    file = Path(__file__).with_name('r003f_campaign_measure.py')
    if not file.exists():
        raise AssertionError('campaign measurement/adjudication is not implemented')
    spec = importlib.util.spec_from_file_location('campaign_measure', file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class CampaignMeasurement(unittest.TestCase):
    def baseline(self):
        return dict(status='MEASURED', phaseFraction=.5, altitudeDeg=-20, litMinusSky=5,
                    physicalMinusCalendar=12, litCoefficientOfVariation=.20,
                    referenceLitCoefficientOfVariation=.20,
                    darkLstarStandardDeviation=1.0, maskSha256='a'*64,
                    terminator=dict(verdict='PASS', meanShiftDevicePixels=0, maxShiftDevicePixels=0))

    def test_invalid_aperture_withholds_every_mask_reader(self):
        m = subject()
        row = self.baseline(); row['status'] = 'INCONCLUSIVE'
        verdicts = m.judge_metrics(row, self.baseline(), None)
        self.assertTrue(all(v['verdict'] == 'INCONCLUSIVE' for v in verdicts.values()))

    def test_floor_mutant_fails_literal_cv_even_with_good_legibility(self):
        m = subject(); row = self.baseline(); row['litCoefficientOfVariation'] = .10
        values = m.judge_metrics(row, self.baseline(), {'F_L':4,'F_U':None,'M_D':10,'receipt':'owner-receipt'})
        self.assertEqual(values['F-LEG']['verdict'], 'PASS')
        self.assertEqual(values['F-INV-4']['verdict'], 'FAIL')

    def test_unmatched_crossing_is_not_accepted_by_zero_mean(self):
        m = subject(); row = self.baseline(); row['terminator']['verdict'] = 'INCONCLUSIVE'
        values = m.judge_metrics(row, self.baseline(), None)
        self.assertEqual(values['F-INV-5']['verdict'], 'INCONCLUSIVE')

    def test_owner_values_without_receipt_remain_owner_input(self):
        m = subject(); values = m.judge_metrics(self.baseline(), self.baseline(), {'F_L':0,'M_D':0})
        self.assertEqual(values['F-LEG']['verdict'], 'OWNER')
        self.assertEqual(values['D2']['verdict'], 'OWNER')

    def test_same_rate_zero_events_has_no_fabricated_p_value(self):
        m = subject(); result = m.buckle_statistics([False]*20, [False]*20)
        self.assertEqual(result['verdict'], 'INCONCLUSIVE')
        self.assertIsNone(result['p'])

    def test_buckle_difference_and_missing_pair_block(self):
        m = subject()
        self.assertEqual(m.buckle_statistics([False]*20,[True]*20)['verdict'], 'FAIL')
        self.assertEqual(m.buckle_statistics([False]*19,[True]*20)['verdict'], 'INCONCLUSIVE')

    def test_shifted_consumed_blend_cannot_hide_behind_correct_nominal_altitude(self):
        m=subject()
        meta={'state':{'truth':{'moonAltitudeDeg':-1.95,'phaseFraction':.314,'lunarLight':{'eligible':True}},
                       'solar':{'nativeLunarElevation':-30},'up':0,'beam':'0.1'}}
        self.assertEqual(m.light_row(meta)['verdict'],'FAIL')
        meta['state']['up']=.05/6
        self.assertEqual(m.light_row(meta)['verdict'],'PASS')

    def test_fine_boundary_uses_consumed_altitude_instead_of_rounded_diagnostic(self):
        m=subject()
        meta={'altitudeDeg':-1.95,'phaseFraction':.314,
              'state':{'truth':{'moonAltitudeDeg':-2.0,'phaseFraction':.314,
                               'lastConsumed':{'observation':{'altitudeDeg':-1.95,'phaseFraction':.314}},
                               'lunarLight':{'eligible':True}},
                       'solar':{'nativeLunarElevation':-30},'up':.05/6,'beam':'0.1'}}
        self.assertEqual(m.light_row(meta)['verdict'],'PASS')
        meta['state']['up']=0
        self.assertEqual(m.light_row(meta)['verdict'],'FAIL')

    def test_b2_requires_both_d1_and_owner_bound_d2_failure(self):
        m=subject()
        self.assertEqual(m.control_verdict('B2',{'verdict':'FAIL'},{'verdict':'OWNER'})['verdict'],'OWNER')
        self.assertEqual(m.control_verdict('B2',{'verdict':'FAIL'},{'verdict':'PASS'})['verdict'],'FAIL')
        self.assertEqual(m.control_verdict('B2',{'verdict':'FAIL'},{'verdict':'FAIL'})['verdict'],'PASS')
        self.assertEqual(m.control_verdict('B2',{'verdict':'INCONCLUSIVE'},{'verdict':'FAIL'})['verdict'],'INCONCLUSIVE')

    def test_network_control_requires_actual_continuation_and_proxy_refusal(self):
        import json,tempfile
        m=subject(); job={'kind':'network-control','expectedFailure':True,'rowIds':['F-NET']}
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            proof={'seededControlCount':1,'actualAllowedOffLoopback':0,'ok':False,'proofComplete':True}
            (root/'network.json').write_text(json.dumps(proof))
            self.assertEqual(m.measure_job(job,root)['state'],'FAIL')
            proof.update(actualAllowedOffLoopback=1,routeContinuedOffLoopback=1,actualExternalResponses=0,refusedAtProxy=1,
                         controls=[{'kind':'exact-url-classify-continue','status':'DETECTED','observedContinues':1,
                                    'observedProxyRefusals':1,'actualExternalResponses':0,'classifierRestored':True,
                                    'mutationSha256':'a'*64}])
            (root/'network.json').write_text(json.dumps(proof))
            self.assertEqual(m.measure_job(job,root)['state'],'PASS')
            proof['controls'][0]['classifierRestored']=False
            (root/'network.json').write_text(json.dumps(proof))
            self.assertEqual(m.measure_job(job,root)['state'],'FAIL')

    def test_one_code_sky_mutation_fails_and_unaccepted_es_cannot_exempt_it(self):
        import numpy as np
        m=subject(); base=np.zeros((530,325,3),dtype=np.uint8)
        meta={'dpr':1,'state':{'disc':{'x':220,'y':10,'width':90,'height':90},'strap':{'x':200,'y':10,'width':60,'height':25},'buckle':{'x':145,'y':10,'width':35,'height':35}}}
        mutant=base.copy();mutant[200,100,0]=1
        self.assertEqual(m.outside_preservation(meta,base,base,base)['verdict'],'PASS')
        self.assertEqual(m.outside_preservation(meta,base,base,mutant)['verdict'],'FAIL')
        self.assertEqual(m.outside_preservation(meta,base,base,mutant,{'E_S':{'accepted':True}})['verdict'],'FAIL')
        accepted={'receipt':'owner','E_S':{'accepted':True,'rectangle':{'x':100,'y':200,'width':1,'height':1},'maxCode':1,'evidenceDigest':'a'*64}}
        self.assertEqual(m.outside_preservation(meta,base,base,mutant,accepted)['verdict'],'FAIL')

    def test_filed_es_authority_is_pending_until_exact_causal_scope_is_verified(self):
        import numpy as np
        m=subject();base=np.zeros((530,325,3),dtype=np.uint8)
        rect={'x':200,'y':10,'width':60,'height':25}
        meta={'dpr':1,'state':{'disc':{'x':220,'y':10,'width':90,'height':90},'strap':rect,'buckle':{'x':145,'y':10,'width':35,'height':35}}}
        candidate=base.copy();candidate[15,205,0]=1
        pending=m.outside_preservation(meta,base,base,candidate)
        self.assertEqual(pending['verdict'],'OWNER');self.assertTrue(pending['rawViolation'])
        self.assertEqual(pending['schemaVersion'],'r003f-es-pending-v1')
        self.assertEqual(pending['maximumCode'],1);self.assertEqual(pending['pixels'][0]['devicePixel'],[205,15])
        authority={'evidenceDigest':'a'*64,'rectangle':rect,'maxCode':1}
        owner={'receipt':'dated-owner-receipt','E_S':{'accepted':True,**authority}}
        self.assertEqual(m.outside_preservation(meta,base,base,candidate,owner)['verdict'],'INCONCLUSIVE')
        self.assertEqual(m.outside_preservation(meta,base,base,candidate,owner,es_authority=authority)['verdict'],'PASS')
        stale={**authority,'evidenceDigest':'b'*64}
        self.assertEqual(m.outside_preservation(meta,base,base,candidate,owner,es_authority=stale)['verdict'],'INCONCLUSIVE')
        reject={'receipt':'dated-owner-receipt','E_S':{'accepted':False,**authority}}
        self.assertEqual(m.outside_preservation(meta,base,base,candidate,reject)['verdict'],'FAIL')
        candidate[15,205,0]=2
        self.assertEqual(m.outside_preservation(meta,base,base,candidate,owner,es_authority=authority)['verdict'],'FAIL')

    def test_a_later_missing_capture_does_not_erase_an_observed_network_failure(self):
        import json,tempfile
        m=subject()
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            (root/'network.json').write_text(json.dumps({'ok':False,'allowedOffLoopback':1,'proofComplete':True}))
            (root/'captures.json').write_text(json.dumps({'status':'COMPLETE','cells':[]}))
            result=m.measure_job({'kind':'clear','rowIds':['F-NET','F-D'],'arms':['B0'],'scene':{'f':.5}},root)
            self.assertEqual(result['state'],'FAIL')
            self.assertEqual(next(r for r in result['rows'] if r['id']=='F-NET')['verdict'],'FAIL')



if __name__ == '__main__':
    unittest.main()
