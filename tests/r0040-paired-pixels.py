"""Independent literal pixel pairs decoded from real sealed FFV1 media."""
import hashlib
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
TOOL = ROOT / 'tools/qa/r0040/paired-pixels.py'
spec = importlib.util.spec_from_file_location('independent_media_fixture', Path(__file__).with_name('r0040-lossless-media.py'))
fixture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixture)


def request():
    return {'schema': 'salah-r0040-pixel-pairs/1', 'pageTimeOriginMs': 1700000000000,
            'expiryRafMs': 100, 'pairs': [
                {'id': 'before', 'phase': 'before-expiry', 'frames': {'present': 1, 'hidden': 2, 'restored': 3},
                 'pose': {'method': 'held-product-pose', 'verified': True, 'evidence': 'synthetic-pose-control'}},
                {'id': 'after', 'phase': 'after-expiry', 'frames': {'present': 10, 'hidden': 11, 'restored': 12},
                 'pose': {'method': 'held-product-pose', 'verified': True, 'evidence': 'synthetic-pose-control'}}]}


class PairedPixels(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.original = tempfile.TemporaryDirectory(prefix='r0040-pair-original-')
        cls.original_folder = Path(cls.original.name)
        fixture.make_pack(cls.original_folder, card_pixels={
            1: (40, 17, 91, 191), 2: (10, 17, 91, 191), 3: (40, 17, 91, 191),
            10: (10, 17, 91, 191), 11: (10, 17, 91, 191), 12: (10, 17, 91, 191)})

    @classmethod
    def tearDownClass(cls):
        cls.original.cleanup()

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='r0040-pair-case-')
        self.folder = Path(self.temporary.name)
        shutil.copytree(self.original_folder, self.folder, dirs_exist_ok=True)
        self.trusted = fixture.digest(self.folder / 'manifest.json')
        self.request = request()

    def tearDown(self):
        self.temporary.cleanup()

    def run_pair(self):
        completed = subprocess.run([sys.executable, str(TOOL), str(self.folder),
            '--manifest-sha256', self.trusted, '--request-json', json.dumps(self.request)],
            capture_output=True, text=True, timeout=30)
        try:
            value = json.loads(completed.stdout)
        except json.JSONDecodeError:
            value = {}
        return completed, value

    def reject(self, code):
        completed, value = self.run_pair()
        self.assertNotEqual(completed.returncode, 0)
        self.assertEqual(value.get('error', {}).get('code'), code, completed.stdout + completed.stderr)

    def test_literal_positive_before_and_empty_after_pair_pixels(self):
        completed, value = self.run_pair()
        self.assertEqual(completed.returncode, 0, completed.stdout + completed.stderr)
        self.assertEqual(value['verdict'], 'PASS_SYNTHETIC_PIXEL_CONTROL')
        self.assertTrue(value['pixelAssertionsPass'])
        self.assertFalse(value['nativeQualified'])
        self.assertFalse(value['humanQualified'])
        before, after = value['pairs']
        self.assertEqual(before['changedPixels'], 1)
        self.assertEqual(before['changedChannels'], {'r': 1, 'g': 0, 'b': 0, 'a': 0})
        self.assertEqual(before['maxAbsoluteDelta'], {'r': 30, 'g': 0, 'b': 0, 'a': 0})
        self.assertEqual(after['changedPixels'], 0)
        self.assertTrue(before['restorationByteIdentical'])
        self.assertEqual(before['frames']['present']['marker'], 1)
        self.assertEqual(len(before['frames']['present']['rgbaSha256']), 64)

    def test_request_file_with_spaces_preserves_large_valid_metadata_without_command_line_json(self):
        self.request['operatorNote'] = 'x' * 40000
        request_path = self.folder / 'pair request.json'
        literal = json.dumps(self.request)
        request_path.write_text(literal, encoding='utf-8')
        completed = subprocess.run([sys.executable, str(TOOL), str(self.folder),
            '--manifest-sha256', self.trusted, '--request-file', str(request_path)],
            capture_output=True, text=True, timeout=30)
        self.assertEqual(completed.returncode, 0, completed.stdout + completed.stderr)
        value = json.loads(completed.stdout)
        self.assertEqual(value['requestSha256'], hashlib.sha256(literal.encode()).hexdigest())
        self.assertTrue(value['pixelAssertionsPass'])

    def test_missing_pair_is_rejected(self):
        self.request['pairs'] = []
        self.reject('PAIR_INPUT')

    def test_unmatched_frame_id_is_rejected(self):
        self.request['pairs'][0]['frames']['hidden'] = 999
        self.reject('PAIR_FRAME')

    def test_reordered_pair_ids_are_rejected(self):
        self.request['pairs'][0]['frames']['hidden'] = 0
        self.reject('PAIR_FRAME')

    def test_unverified_background_pose_cannot_claim_a_rain_mask(self):
        self.request['pairs'][0]['pose']['verified'] = False
        self.reject('PAIR_POSE')

    def test_unrelated_application_clock_is_rejected(self):
        self.request['pageTimeOriginMs'] += 1000
        self.reject('PAIR_CLOCK')

    def test_wrong_side_of_expiry_is_not_relabelled(self):
        self.request['pairs'][0]['phase'] = 'after-expiry'
        self.reject('PAIR_CLOCK')

    def test_bracket_longer_than_fifty_ms_is_rejected(self):
        self.request['pairs'][0]['frames']['restored'] = 5
        self.reject('PAIR_BRACKET')

    def test_changed_restored_pixels_are_not_accepted_as_the_same_pose(self):
        self.request['pairs'][0]['frames']['restored'] = 4
        self.reject('PAIR_RESTORATION')

    def test_empty_before_pair_is_not_a_positive_control(self):
        self.request['expiryRafMs'] = 500
        self.request['pairs'] = [self.request['pairs'][1]]
        self.request['pairs'][0]['phase'] = 'before-expiry'
        completed, value = self.run_pair()
        self.assertNotEqual(completed.returncode, 0)
        self.assertEqual(value.get('verdict'), 'FAIL_PIXEL_ASSERTION')
        self.assertEqual(value['pairs'][0]['changedPixels'], 0)
        self.assertFalse(value['pixelAssertionsPass'])

    def test_actual_positive_pixels_after_expiry_kill_the_continuing_rain_mutant(self):
        self.request['expiryRafMs'] = 0
        self.request['pairs'] = [self.request['pairs'][0]]
        self.request['pairs'][0]['phase'] = 'after-expiry'
        completed, value = self.run_pair()
        self.assertNotEqual(completed.returncode, 0)
        self.assertEqual(value.get('verdict'), 'FAIL_PIXEL_ASSERTION')
        self.assertEqual(value['pairs'][0]['changedPixels'], 1)
        self.assertFalse(value['pixelAssertionsPass'])

    def test_stale_video_bytes_cannot_enter_a_pair(self):
        with (self.folder / 'card.nut').open('ab') as output:
            output.write(b'stale')
        self.reject('MEMBER_DIGEST')

    def test_malformed_decode_is_not_a_pair(self):
        (self.folder / 'card.nut').write_bytes(b'not a video')
        self.trusted = fixture.seal_manifest(self.folder)
        self.reject('PROCESS_EXIT')


if __name__ == '__main__':
    unittest.main()
