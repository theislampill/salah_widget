"""Private sheet pixel/custody control; requires the declared Pillow dependency.

Run on the acquisition host before owner-sheet generation. No browser is started.
"""
from pathlib import Path
import unittest
from test_r003f_campaign_measure import subject


class PrivateViewing(unittest.TestCase):
    def test_crossing_plot_keeps_every_crossing_ambiguous_interval_and_excluded_row(self):
        import numpy as np
        from xml.etree import ElementTree as ET
        m=subject();line=np.array([0.,1.,0.,1.,0.,1.,0.]);candidate=np.vstack([line,line]);reference=candidate.copy()
        side={'darkMedianY':0.,'litMedianY':1.,'status':'MEASURED',
              'crossings':[{'position':i+.5,'direction':1 if i%2==0 else -1} for i in range(6)],'ambiguousIntervals':[]}
        other={**side,'status':'AMBIGUOUS','ambiguousIntervals':[[2,3]]}
        report={'rows':[{'row':0,'status':'INCONCLUSIVE','candidate':side,'reference':other}],
                'excludedRows':[{'row':1,'reason':'row has no lit aperture'}]}
        svg=m.terminator_svg(report,candidate,reference,np.ones(candidate.shape,dtype=bool))
        ET.fromstring(svg)
        self.assertEqual(svg.count('class="crossing"'),12)
        self.assertEqual(svg.count('class="ambiguous"'),1)
        self.assertIn('excluded row 1: row has no lit aperture',svg)
        self.assertIn('normalised separately',svg)

    def test_private_pack_retains_native_pixels_hashes_all_crops_and_unfilled_verdicts(self):
        from PIL import Image
        import json,tempfile,numpy as np
        from hashlib import sha256
        from r003f_hidden_test_fixtures import encoded
        m=subject()
        with tempfile.TemporaryDirectory() as folder:
            output=Path(folder);source=output/'cell--1'/'captures';source.mkdir(parents=True)
            job=dict(id='cell',kind='clear',engine='chromium',dpr=1,tier='initial',scene={'f':.01,'wax':True,'alt':-20},arms=['B0'],rowIds=['F-LEG-2'])
            plan={'campaign':'phase1','jobs':[job]};canonical=json.dumps(plan,sort_keys=True,separators=(',',':'))
            binding={'subject':{'commit':'a'*40,'tree':'b'*40},'planSha256':sha256(canonical.encode()).hexdigest()}
            (output/'binding.json').write_text(json.dumps(binding));(output/'plan.json').write_text(json.dumps(plan))
            pixels=np.zeros((530,325,3),dtype=np.uint8);pixels[:,:,0]=37;pixels[:,:,1]=83
            artifacts=[]
            for name in ('base','reference','physical'):
                png=encoded(pixels);file=source/(name+'.png');file.write_bytes(png)
                meta={'sha256':sha256(png).hexdigest(),'dpr':1,'tier':'initial-v5','state':{'disc':{'x':220,'y':10,'width':90,'height':90},'truth':{'phaseFraction':.01}}}
                (source/(name+'.json')).write_text(json.dumps(meta))
            for file in source.iterdir():
                artifacts.append({'path':file.relative_to(output).as_posix(),'sha256':sha256(file.read_bytes()).hexdigest()})
            event={'kind':'END','id':'cell','attempt':'cell--1','result':{'state':'FAIL','artifacts':artifacts}}
            (output/'attempts.jsonl').write_text(json.dumps(event)+'\n')
            result=m.private_sheets(output)
            self.assertEqual(result['status'],'PREPARED_NOT_VIEWED')
            self.assertEqual({r['crop'] for r in result['records'] if 'crop' in r},{'full','moon','context','header','strap','buckle'})
            self.assertTrue(all(r['state']=='FAIL' for r in result['records']))
            with Image.open(output/'viewing'/'cell-full-1x.png') as image:
                self.assertEqual(image.getpixel((10,24+10)),(37,83,0))
            with Image.open(output/'viewing'/'cell-full-3x.png') as image:
                self.assertEqual(image.getpixel((30,3*(24+10))),(37,83,0))
            template=json.loads((output/'viewing'/'viewing-verdicts-proposed.json').read_text())
            self.assertTrue(all(r['verdict']=='NOT_OBSERVED' and r['physicalFidelity'] is None for r in template['sequentialReviewers']))
            (source/'base.png').write_bytes(b'corrupted')
            with self.assertRaisesRegex(ValueError,'altered'):
                m.private_sheets(output)


if __name__ == "__main__":
    unittest.main()
