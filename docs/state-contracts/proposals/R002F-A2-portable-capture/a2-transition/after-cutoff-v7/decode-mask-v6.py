#!/usr/bin/env python3
"""Decode actual observed PNG resources; all mathematical comparisons are labelled.

No browser activity or image generation. Failure to decode, bind or validate is
NOT_OBTAINED. A passed comparison is an offline byte invariant, not S1 acceptance.
"""
import hashlib
import json
import sys
from pathlib import Path
from PIL import Image


def digest(data):
    return hashlib.sha256(data).hexdigest()


def main(manifest_path):
    path = Path(manifest_path)
    manifest = json.loads(path.read_text())
    for sample in manifest['samples']:
        if sample['status'] != 'COMMITTED_SAMPLE_BOUND':
            sample['decodedMask'] = {'status': 'NOT_OBTAINED', 'reason': 'committed capture binding absent'}
            continue
        files = sample['files']
        try:
            def read(key):
                descriptor = files[key]
                data = (path.parent / descriptor['file']).read_bytes()
                if len(data) != descriptor['bytes'] or digest(data) != descriptor['sha256']:
                    raise ValueError('artifact hash/length mismatch: ' + key)
                return data

            png = read('actualMaskPNG')
            with Image.open(path.parent / files['actualMaskPNG']['file']) as image:
                image.load()
                if image.format != 'PNG' or image.size != (325, 530):
                    raise ValueError('actual resource is not a 325 by 530 PNG')
                original_mode = image.mode
                alpha = image.convert('RGBA').getchannel('A').tobytes()
            rows = sample['preparation']['rows']
            effective = read('effectiveCloudRGBA')
            raw = read('rawCloudRGBA')
            written_mask = read('maskWriteRGBA')
            if not (len(effective) == len(raw) == len(written_mask) == 325 * rows * 4):
                raise ValueError('foreground artifact dimensions differ')
            # This is a comparison with the actual decoded alpha, never the
            # mechanism used to obtain or fabricate that alpha.
            inverse_mismatches = sum(alpha[p] != 255-effective[p*4+3] for p in range(325*rows))
            write_mismatches = sum(alpha[p] != written_mask[p*4+3] for p in range(325*rows))
            lower_mismatches = sum(code != 255 for code in alpha[325*rows:])
            columns = [max(effective[(y*325+x)*4+3] for y in range(rows)) for x in range(325)]
            product_columns = sample['state']['composition']['opticalCloud']
            column_check = ({'status': 'COMPARED', 'mismatches': sum(a != b for a, b in zip(columns, product_columns['columnAlpha'])),
                             'sameLength': len(product_columns['columnAlpha']) == 325}
                            if product_columns else {'status': 'ABSENT_IN_COMMITTED_PRODUCT_STATE'})
            name = 't%s-actual-solar-mask.alpha8' % sample['t']
            (path.parent / name).write_bytes(alpha)
            files['actualDecodedMaskAlpha'] = {'file': name, 'bytes': len(alpha), 'sha256': digest(alpha), 'width': 325, 'height': 530}
            sample['decodedMask'] = {'status': 'ACTUAL_RESOURCE_DECODED', 'resourcePNGMode': original_mode,
                'resourcePNGSha256': digest(png), 'alphaSha256': digest(alpha),
                'comparisons': {'inverseEffectiveCloudAlphaMismatchPixels': inverse_mismatches,
                    'actualMaskWriteAlphaMismatchPixels': write_mismatches,
                    'belowForegroundNonOpaquePixels': lower_mismatches,
                    'rawToEffectiveRGBMismatchBytes': sum(raw[i] != effective[i] for i in range(len(raw)) if i % 4 != 3),
                    'committedOpticalColumns': column_check},
                'derivedEffectiveColumnAlpha': columns,
                'scope': 'decoded resource bytes, not a browser compositor readback or visual acceptance'}
        except Exception as error:
            sample['decodedMask'] = {'status': 'NOT_OBTAINED', 'reason': str(error)}
        (path.parent / ('t%s.json' % sample['t'])).write_text(json.dumps(sample, indent=2)+'\n')
    manifest['status'] = ('TWO_COMMITTED_SAMPLES_AND_ACTUAL_MASK_ALPHA_OBTAINED'
        if len(manifest['samples']) == 2 and {s['t'] for s in manifest['samples']} == {7100, 7200}
        and all(s['status'] == 'COMMITTED_SAMPLE_BOUND' and s.get('decodedMask', {}).get('status') == 'ACTUAL_RESOURCE_DECODED'
                for s in manifest['samples']) else 'NOT_OBTAINED')
    path.write_text(json.dumps(manifest, indent=2)+'\n')
    print(json.dumps({'status': manifest['status'], 'samples': len(manifest['samples'])}))


if __name__ == '__main__':
    main(sys.argv[1])
