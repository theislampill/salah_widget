"""Behavioural controls for the filed G.0 cross-environment report; no native claim."""
import copy
import math
import unittest

import r003f_campaign_spread as S


def fixture(kind='clear',dprs=(1,2)):
    jobs=[];records=[]
    for ei,engine in enumerate(('chromium','firefox','webkit')):
        for dpr in dprs:
            for tier in ('initial','refined'):
                job=dict(id=f'{engine}-{dpr}-{tier}',kind=kind,engine=engine,dpr=dpr,tier=tier,
                         scene=dict(f=.5,wax=True,alt=-20),arms=['B0'])
                value=20+ei*2+dpr-(.4 if tier=='refined' else 0)
                metric=dict(status='MEASURED',phaseFraction=.5,waxing=True,altitudeDeg=-20,
                            candidateTier='initial-v5' if tier=='initial' else 'refined-terrain',
                            captureSha256=('a' if tier=='initial' else 'b')*64,litLstar=value,
                            litMinusSky=value-10,physicalMinusCalendar=50-value,referenceLstar=50,
                            skyLstar=10,skyLeftLstar=9,skyLowerLstar=11,discMedianLstar=value,
                            skyGradientLstar=[8+ei,12+ei])
                jobs.append(job)
                records.append(dict(job=job,attempt=job['id']+'--1',admitted=True,complete=True,
                                    measurement=dict(evidence=dict(metrics={'B0':metric}))))
    return dict(jobs=jobs),records


class SpreadTests(unittest.TestCase):
    def test_three_engine_two_dpr_extrema_signed_tiers_and_gradient_are_reported(self):
        plan,records=fixture();result=S.reduce_spreads(records,plan)
        self.assertEqual(result['verdict'],'PASS');self.assertTrue(result['complete'])
        group=result['groups'][0]
        self.assertEqual(group['minMaxByTier']['refined']['litLstar'],[20.6,25.6])
        self.assertEqual(group['minMaxByTier']['initial']['litLstar'],[21,26])
        self.assertEqual(group['gradientSpreadByTier']['refined'],[8,14])
        self.assertEqual(len(group['refinedMinusInitial']),6)
        for pair in group['refinedMinusInitial']:
            self.assertAlmostEqual(pair['deltasLstar']['litLstar'],-.4)
            self.assertAlmostEqual(pair['deltasLstar']['physicalMinusCalendar'],.4)
        self.assertEqual(len(group['cells']),12)
        self.assertEqual(len(group['inputSha256']),64)

    def test_missing_engine_dpr_or_tier_withholds_complete_spread(self):
        for removed in (0,7,11):
            with self.subTest(removed=removed):
                plan,records=fixture();del records[removed]
                result=S.reduce_spreads(records,plan)
                self.assertFalse(result['complete']);self.assertEqual(result['verdict'],'NOT_RUN')
                self.assertEqual(len(result['groups'][0]['missingCells']),1)

    def test_dpr_one_filed_weather_population_does_not_demand_unfiled_dpr_two(self):
        plan,records=fixture('weather',(1,))
        result=S.reduce_spreads(records,plan)
        self.assertTrue(result['complete']);self.assertEqual(result['groups'][0]['population']['dprs'],[1])
        self.assertEqual(len(result['groups'][0]['refinedMinusInitial']),3)

    def test_equivalent_numeric_scene_representations_keep_the_same_complete_population(self):
        for observed,planned,original,equivalent in (
                ('altitudeDeg','alt',-20,-20.0),
                ('altitudeDeg','alt',0,-0.0),
                ('phaseFraction','f',1,1.0)):
            with self.subTest(observed=observed,original=original):
                plan,records=fixture()
                for job in plan['jobs']:job['scene'][planned]=original
                for record in records:
                    record['measurement']['evidence']['metrics']['B0'][observed]=original
                before=S.reduce_spreads(records,plan)['groups'][0]
                records[0]['measurement']['evidence']['metrics']['B0'][observed]=equivalent
                result=S.reduce_spreads(records,plan)
                self.assertEqual(result['verdict'],'PASS');self.assertTrue(result['complete'])
                self.assertEqual(len(result['groups']),1)
                after=result['groups'][0]
                self.assertEqual(after['population']['observedCells'],12)
                for key in ('minMaxByTier','refinedMinusInitial','gradientSpreadByTier'):
                    self.assertEqual(after[key],before[key])
                # Scene equality does not normalise the evidence digest or its retained values.
                self.assertNotEqual(after['inputSha256'],before['inputSha256'])
                self.assertIs(type(after['cells'][0]['scene'][observed]),float)

    def test_semantic_comparison_has_no_tolerance_and_does_not_accept_booleans_as_numbers(self):
        for key,value in (
                ('altitudeDeg',math.nextafter(-20,math.inf)),
                ('phaseFraction',math.nextafter(.5,math.inf)),
                ('altitudeDeg',True),('phaseFraction',True),('waxing',1)):
            with self.subTest(key=key,value=value):
                plan,records=fixture('owner')
                # Real owner scenes have no planned Moon overrides; cross-cell equality still holds.
                for job in plan['jobs']:job['scene']={}
                records[0]['measurement']['evidence']['metrics']['B0'][key]=value
                result=S.reduce_spreads(records,plan)
                self.assertEqual(result['verdict'],'INCONCLUSIVE');self.assertFalse(result['complete'])

    def test_wrong_scene_wrong_tier_bad_hash_and_missing_gradient_are_not_admitted(self):
        for key,value in [('phaseFraction',.85),('candidateTier','refined-terrain'),
                          ('captureSha256','not-a-hash'),('skyGradientLstar',None),('litLstar',float('nan'))]:
            with self.subTest(key=key):
                plan,records=fixture();records[0]['measurement']['evidence']['metrics']['B0'][key]=value
                result=S.reduce_spreads(records,plan)
                self.assertFalse(result['complete']);self.assertEqual(result['verdict'],'INCONCLUSIVE')

    def test_duplicate_record_and_changed_raw_metric_change_admission_or_input_digest(self):
        plan,records=fixture();before=S.reduce_spreads(records,plan)['groups'][0]['inputSha256']
        records[0]['measurement']['evidence']['metrics']['B0']['litLstar']+=.1
        after=S.reduce_spreads(records,plan)['groups'][0]['inputSha256']
        self.assertNotEqual(before,after)
        records.append(copy.deepcopy(records[0]))
        result=S.reduce_spreads(records,plan)
        self.assertFalse(result['complete']);self.assertEqual(result['verdict'],'FAIL')

    def test_near_new_reports_disc_and_physical_disc_delta_without_fabricating_lit_aperture(self):
        plan,records=fixture()
        for job in plan['jobs']:job['scene']['f']=.01
        for record in records:
            value=record['measurement']['evidence']['metrics']['B0'];value['phaseFraction']=.01
            value['physicalMinusCalendarDisc']=.2
            for key in ('litLstar','litMinusSky','physicalMinusCalendar','referenceLstar'):value.pop(key)
        result=S.reduce_spreads(records,plan)
        self.assertTrue(result['complete'])
        spread=result['groups'][0]['minMaxByTier']['refined']
        self.assertIn('discMedianLstar',spread);self.assertNotIn('litLstar',spread)


if __name__=='__main__':unittest.main()
