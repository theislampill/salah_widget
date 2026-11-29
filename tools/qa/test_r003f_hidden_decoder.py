"""R003F consumer-boundary tests; the canonical decoder remains R0040-owned."""
from copy import deepcopy
from hashlib import sha256
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

from r003f_hidden_core import EvidenceError
from r003f_hidden_png import decode_admitted, validate_reduction, DECODER_SHA256
from r003f_hidden_test_fixtures import encoded


class DecoderReceiving(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rgb = np.full((530, 325, 3), [20, 30, 40], dtype=np.uint8)
        cls.png = encoded(cls.rgb)
        cls.digest = sha256(cls.png).hexdigest()
        cls.directory = tempfile.TemporaryDirectory()
        cls.output = Path(cls.directory.name) / 'reduction'
        cls.image, cls.representation, cls.receipt = decode_admitted(
            cls.png, cls.digest, 1, output_dir=cls.output)
        cls.raw = (cls.output / 'decoded/pixels.rgba').read_bytes()

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def test_actual_owner_cli_preserves_pixels_and_binds_receipt(self):
        np.testing.assert_array_equal(self.image, self.rgb)
        self.assertEqual(self.receipt['decoderSha256'], DECODER_SHA256)
        self.assertIs(self.receipt['requireOpaque'], True)
        self.assertIs(self.receipt['nativeQualified'], False)
        self.assertEqual(self.receipt['pngSha256'], self.digest)
        self.assertEqual(self.receipt['rgbaSha256'], sha256(self.raw).hexdigest())
        self.assertEqual(self.representation['alpha'], 'absent')
        self.assertIn('untagged assumption', self.representation['transferInterpretation'])

    def test_required_dimensions_are_not_boolean_or_generic_pixel_bounds(self):
        for dpr in (True, 0, 3, 1.0, '1'):
            with self.subTest(dpr=dpr), self.assertRaises(EvidenceError):
                validate_reduction(self.png, self.digest, dpr, self.receipt, self.raw)

    def test_reported_identity_does_not_replace_external_png_binding(self):
        for key, value in [('pngSha256', 'a'*64), ('decoderSha256', 'a'*64),
                           ('pngBytes', len(self.png)+1), ('rgbaBytes', len(self.raw)-1)]:
            receipt = deepcopy(self.receipt); receipt[key] = value
            with self.subTest(key=key), self.assertRaises(EvidenceError):
                validate_reduction(self.png, self.digest, 1, receipt, self.raw)
        with self.assertRaises(EvidenceError):
            validate_reduction(self.png+b'x', self.digest, 1, self.receipt, self.raw)

    def test_receipt_boolean_fields_cannot_be_truthy_strings_or_integers(self):
        for key, values in [('requireOpaque', [1, 'true', False]),
                            ('allOpaque', [1, 'true', False]),
                            ('nativeQualified', [0, 'false', True])]:
            for value in values:
                receipt = deepcopy(self.receipt); receipt[key] = value
                with self.subTest(key=key,value=value), self.assertRaises(EvidenceError):
                    validate_reduction(self.png, self.digest, 1, receipt, self.raw)

    def test_rehashed_transparent_raw_cannot_borrow_an_opaque_receipt(self):
        changed = bytearray(self.raw); changed[3] = 0; changed = bytes(changed)
        receipt = deepcopy(self.receipt); receipt['rgbaSha256'] = sha256(changed).hexdigest()
        with self.assertRaisesRegex(EvidenceError, 'opaque|alpha'):
            validate_reduction(self.png, self.digest, 1, receipt, changed)

    def test_raw_payload_corruption_and_short_population_fail(self):
        changed = bytearray(self.raw); changed[0] ^= 1
        for raw in (bytes(changed), self.raw[:-1], self.raw+b'\0'):
            with self.subTest(size=len(raw)), self.assertRaises(EvidenceError):
                validate_reduction(self.png, self.digest, 1, self.receipt, raw)

    def test_shared_decoder_metadata_never_widens_the_lane_subset(self):
        for kind in ('gAMA','cHRM','pHYs'):
            receipt = deepcopy(self.receipt)
            receipt['chunks'].insert(1, {'type':kind,'length':4})
            with self.subTest(kind=kind), self.assertRaisesRegex(EvidenceError, 'chunk'):
                validate_reduction(self.png, self.digest, 1, receipt, self.raw)

    def test_existing_output_is_rejected_without_overwrite(self):
        before = {str(p.relative_to(self.output)):p.read_bytes() for p in self.output.rglob('*') if p.is_file()}
        with self.assertRaises((EvidenceError, FileExistsError)):
            decode_admitted(self.png, self.digest, 1, output_dir=self.output)
        after = {str(p.relative_to(self.output)):p.read_bytes() for p in self.output.rglob('*') if p.is_file()}
        self.assertEqual(before, after)

    def test_decoder_failure_preserves_streams_but_emits_no_measurement(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)/'bad'
            data = b'not a PNG'
            with self.assertRaisesRegex(EvidenceError, 'decoder|PNG'):
                decode_admitted(data, sha256(data).hexdigest(), 1, output_dir=output)
            process = json.loads((output/'process.json').read_text())
            self.assertEqual(process['returncode'], 2)
            self.assertTrue((output/'stderr.txt').read_text())
            self.assertFalse((output/'decoded/receipt.json').exists())

    def test_actual_dpr2_opaque_rgba_preserves_every_pixel(self):
        rgba = np.full((1060, 650, 4), [219, 41, 87, 255], dtype=np.uint8)
        rgba[53, 23, :3] = [1, 254, 128]
        data = encoded(rgba)
        image, representation, receipt = decode_admitted(data, sha256(data).hexdigest(), 2)
        np.testing.assert_array_equal(image, rgba[..., :3])
        self.assertEqual(representation['alpha'], 'all-255')
        self.assertEqual(receipt['alphaSource'], 'rgba')
        self.assertEqual(receipt['rgbaBytes'], 2756000)

    def test_stdout_boolean_cannot_be_replaced_by_equal_integer(self):
        import subprocess
        actual_run = subprocess.run
        def altered_stdout(*args, **kwargs):
            result = actual_run(*args, **kwargs)
            self.assertEqual(result.returncode, 0)
            claim = json.loads(result.stdout)
            claim['allOpaque'] = 1  # File receipt still has literal true.
            result.stdout = (json.dumps(claim) + '\n').encode()
            return result
        with patch('r003f_hidden_png.subprocess.run', side_effect=altered_stdout):
            with self.assertRaisesRegex(EvidenceError, 'stdout/file receipt mismatch'):
                decode_admitted(self.png, self.digest, 1)

    def test_unbound_decoder_source_is_rejected_before_a_process(self):
        with tempfile.TemporaryDirectory() as directory:
            decoder = Path(directory)/'png.cjs'; decoder.write_text('changed')
            with patch('r003f_hidden_png.DECODER_PATH', decoder), patch(
                    'r003f_hidden_png.subprocess.run', side_effect=AssertionError('unbound process')):
                with self.assertRaisesRegex(EvidenceError, 'source identity'):
                    decode_admitted(self.png, self.digest, 1)


class NestedReferenceAdmission(unittest.TestCase):
    def test_malformed_containers_fail_with_evidence_error_before_decode(self):
        from r003f_hidden_raw import analyze_raw
        from test_r003f_hidden_raw import raw_fixture
        for key in ('accepted', 'scene', 'profile'):
            for value in (None, []):
                captures = raw_fixture()
                state = captures['reference']['meta']['state']
                target = state if key == 'accepted' else state['accepted'] if key == 'scene' else state['accepted']['scene']
                target[key] = value
                with self.subTest(key=key,value=value), patch('r003f_hidden_raw.decode_admitted',
                        side_effect=AssertionError('decode before structured admission')):
                    with self.assertRaisesRegex(EvidenceError, 'accepted scene/profile'):
                        analyze_raw(captures)


if __name__ == '__main__':
    unittest.main(verbosity=2)
