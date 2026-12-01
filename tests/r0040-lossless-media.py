"""Real FFV1 synthetic controls; no browser, native display or human claim."""
import hashlib
import json
import shutil
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
TOOL = ROOT / 'tools/qa/r0040/verify-native-media.py'
WIDTH, HEIGHT = 405, 550


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def write_json(path, value):
    path.write_text(json.dumps(value, separators=(',', ':')) + '\n', encoding='utf-8')


def ffmpeg(args):
    return subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-nostdin', '-y', *args],
                          capture_output=True, check=True, timeout=30)


def make_pack(folder, rate='60', identifiers=None, history_edit=None, time_filter=None, raw_only=False,
              encoder_time_base='demux', card_pixels=None):
    """Independent literals and pixels, deliberately not the production marker/scorer."""
    ids = list(range(182)) if identifiers is None else identifiers
    process = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
        '-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size', f'{WIDTH}x{HEIGHT}',
        '-framerate', rate, '-i', 'pipe:0', '-an',
        *(['-vf', time_filter] if time_filter else []),
        '-c:v', 'ffv1', '-level', '3', '-pix_fmt', 'bgra', '-fps_mode', 'passthrough',
        '-enc_time_base', encoder_time_base, '-threads', '1', '-f', 'nut', str(folder / 'window.nut')],
        stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        for identifier in ids:
            frame = bytearray(bytes((10, 20, 30, 255)) * (WIDTH * HEIGHT))
            frame[:4] = bytes((card_pixels or {}).get(identifier, (identifier % 256, 17, 91, 191)))
            stripe = bytes((228, 0, 154, 255)) * 8 + bytes((0, 220, 134, 255)) * 8
            stripe += b''.join(bytes((255, 255, 255, 255) if identifier & (1 << bit)
                                     else (0, 0, 0, 255)) * 4 for bit in range(16))
            for y in range(538, 546):
                start = (y * WIDTH + 5) * 4
                frame[start:start + 80 * 4] = stripe
            process.stdin.write(frame)
        process.stdin.close()
        error = process.stderr.read().decode()
        if process.wait(timeout=30):
            raise AssertionError(error)
    finally:
        if process.poll() is None:
            process.kill()
            process.wait()
        process.stderr.close()
    if raw_only:
        return
    raw = {'schema': 'salah-r0040-raw-seal/1', 'evidenceScope': 'synthetic-control',
           'raw': {'file': 'window.nut', 'sha256': digest(folder / 'window.nut'),
                   'bytes': (folder / 'window.nut').stat().st_size},
           'acquisition': {'method': 'synthetic-rgba-control', 'status': 'complete',
                           'exitCode': 0, 'requestedFps': rate}}
    write_json(folder / 'raw-seal.json', raw)
    ffmpeg(['-copyts', '-i', str(folder / 'window.nut'), '-map', '0:v:0', '-an',
            '-vf', 'crop=325:530:0:0:exact=1', '-c:v', 'ffv1', '-level', '3',
            '-pix_fmt', 'bgra', '-fps_mode', 'passthrough', '-enc_time_base', 'demux',
            '-avoid_negative_ts', 'disabled', '-threads', '1', '-f', 'nut', str(folder / 'card.nut')])
    history = [[i, i * 1000 / 60, 1700000000000 + i * 1000 / 60] for i in range(182)]
    if history_edit:
        history_edit(history)
    result = {'schema': 'salah-r0040-display-capture/1', 'evidenceScope': 'synthetic-control',
        'captureContainer': 'nut', 'durationMs': 3000,
        'displayCapture': {'geometry': {'card': [0, 0, 325, 530], 'marker': [5, 538, 80, 8],
                                       'dpr': 1, 'viewport': [405, 550]},
            'markerHistory': history,
            'pageClock': {'preRollMs': 10, 'armedAt': 0, 'targetStart': 10,
                          'start': 1000 / 60, 'deadline': 1000 / 60 + 3000,
                          'end': 181 * 1000 / 60}}}
    write_json(folder / 'result.json', result)
    return seal_manifest(folder)


def seal_manifest(folder):
    members = ['raw-seal.json', 'result.json', 'window.nut', 'card.nut']
    value = {'schema': 'salah-r0040-lossless-manifest/1', 'evidenceScope': 'synthetic-control',
             'files': {name: {'sha256': digest(folder / name), 'bytes': (folder / name).stat().st_size}
                       for name in members}}
    write_json(folder / 'manifest.json', value)
    return digest(folder / 'manifest.json')


class LosslessMedia(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.original = tempfile.TemporaryDirectory(prefix='r0040-media-original-')
        cls.original_folder = Path(cls.original.name)
        make_pack(cls.original_folder)

    @classmethod
    def tearDownClass(cls):
        cls.original.cleanup()

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='r0040-media-case-')
        self.folder = Path(self.temporary.name)
        shutil.copytree(self.original_folder, self.folder, dirs_exist_ok=True)
        self.trusted = digest(self.folder / 'manifest.json')

    def tearDown(self):
        self.temporary.cleanup()

    def run_verifier(self, trusted=True):
        command = [sys.executable, str(TOOL), 'verify', str(self.folder)]
        if trusted:
            command += ['--manifest-sha256', self.trusted]
        return subprocess.run(command, capture_output=True, text=True, timeout=30)

    def reject(self, code, trusted=True):
        completed = self.run_verifier(trusted)
        self.assertNotEqual(completed.returncode, 0)
        try:
            result = json.loads(completed.stdout)
        except json.JSONDecodeError:
            result = {}
        self.assertEqual(result.get('error', {}).get('code'), code, completed.stdout + completed.stderr)

    def change_log(self, edit):
        value = json.loads((self.folder / 'result.json').read_bytes())
        edit(value)
        write_json(self.folder / 'result.json', value)
        self.trusted = seal_manifest(self.folder)

    def rebind_raw(self):
        raw = json.loads((self.folder / 'raw-seal.json').read_bytes())
        raw['raw']['sha256'] = digest(self.folder / 'window.nut')
        raw['raw']['bytes'] = (self.folder / 'window.nut').stat().st_size
        write_json(self.folder / 'raw-seal.json', raw)
        self.trusted = seal_manifest(self.folder)

    def test_literal_sixty_fps_synthetic_files_join_every_frame_without_native_claim(self):
        # Break caught: admitting schema alone or failing to decode/join actual FFV1 pixels.
        with tempfile.TemporaryDirectory(prefix='r0040-media-') as location:
            folder = Path(location)
            trusted = make_pack(folder)
            completed = subprocess.run([sys.executable, str(TOOL), 'verify', str(folder),
                '--manifest-sha256', trusted], capture_output=True, text=True, timeout=30)
            self.assertEqual(completed.returncode, 0, completed.stderr)
            result = json.loads(completed.stdout)
            self.assertEqual(result['verdict'], 'PASS_SYNTHETIC_CONTROL')
            self.assertFalse(result['nativeQualified'])
            self.assertFalse(result['humanQualified'])
            self.assertEqual(result['cadence']['evaluationMarkers'], list(range(1, 181)))
            self.assertEqual(result['cadence']['displayFps'], 60)
            self.assertEqual(result['frameCount'], 182)

    def test_reencoding_even_with_identical_pixels_breaks_trusted_hash(self):
        target = self.folder / 'reencoded.nut'
        ffmpeg(['-copyts', '-i', str(self.folder / 'window.nut'), '-map', '0:v:0', '-an',
                '-c:v', 'ffv1', '-level', '3', '-pix_fmt', 'bgra', '-fps_mode', 'passthrough',
                '-enc_time_base', 'demux', '-metadata', 'comment=not-original', '-f', 'nut', str(target)])
        target.replace(self.folder / 'window.nut')
        self.reject('MEMBER_DIGEST')

    def test_updated_manifest_cannot_replace_original_raw_seal(self):
        with (self.folder / 'window.nut').open('ab') as stream:
            stream.write(b'changed-after-acquisition')
        self.trusted = seal_manifest(self.folder)
        self.reject('RAW_SEAL_MISMATCH')

    def test_independent_manifest_digest_is_required(self):
        self.reject('MISSING_TRUST', trusted=False)

    def test_altered_manifest_is_not_its_own_trust(self):
        with (self.folder / 'manifest.json').open('ab') as stream:
            stream.write(b' ')
        self.reject('MANIFEST_DIGEST')

    def test_media_without_provenance_is_rejected(self):
        value = json.loads((self.folder / 'manifest.json').read_bytes())
        del value['files']['raw-seal.json']
        write_json(self.folder / 'manifest.json', value)
        self.trusted = digest(self.folder / 'manifest.json')
        self.reject('MISSING_PROVENANCE')

    def test_lossy_video_cannot_enter_even_when_its_file_digest_is_current(self):
        lossy = self.folder / 'lossy.nut'
        ffmpeg(['-i', str(self.folder / 'window.nut'), '-an', '-c:v', 'mpeg4', '-pix_fmt',
                'yuv420p', '-fps_mode', 'passthrough', '-f', 'nut', str(lossy)])
        lossy.replace(self.folder / 'window.nut')
        self.rebind_raw()
        self.reject('LOSSLESS_CODEC')

    def test_duplicate_log_id_is_not_silently_overwritten(self):
        self.change_log(lambda r: r['displayCapture']['markerHistory'].__setitem__(50,
            r['displayCapture']['markerHistory'][49].copy()))
        self.reject('FRAME_LOG')

    def test_missing_log_id_is_not_inferred(self):
        self.change_log(lambda r: r['displayCapture']['markerHistory'].pop(50))
        self.reject('FRAME_LOG')

    def test_reordered_log_is_rejected(self):
        def edit(record):
            rows = record['displayCapture']['markerHistory']
            rows[50], rows[51] = rows[51], rows[50]
        self.change_log(edit)
        self.reject('FRAME_LOG')

    def test_unmatched_log_frame_within_interval_is_rejected(self):
        self.change_log(lambda r: r['displayCapture']['pageClock'].update(
            deadline=r['displayCapture']['pageClock']['deadline'] + 1000 / 60,
            end=r['displayCapture']['pageClock']['end'] + 1000 / 60))
        self.reject('COVERAGE')

    def test_clock_interior_distortion_is_rejected_even_with_equal_endpoints(self):
        def edit(record):
            for i in range(40, 61):
                delta = (10 - abs(i - 50)) * 3
                record['displayCapture']['markerHistory'][i][1] += delta
                record['displayCapture']['markerHistory'][i][2] += delta
        self.change_log(edit)
        self.reject('CLOCK_ASSOCIATION')

    def test_original_epoch_discontinuity_is_not_relabelled_as_one_clock(self):
        self.change_log(lambda r: r['displayCapture']['markerHistory'][50].__setitem__(2,
            r['displayCapture']['markerHistory'][50][2] + 10))
        self.reject('CLOCK_LOG')

    def test_duplicate_native_marker_is_rejected(self):
        ids = list(range(182)); ids[50] = 49
        self.trusted = make_pack(self.folder, identifiers=ids)
        self.reject('FRAME_ORDER')

    def test_missing_native_marker_is_rejected(self):
        ids = list(range(182)); ids.pop(50)
        self.trusted = make_pack(self.folder, identifiers=ids)
        self.reject('FRAME_ORDER')

    def test_reordered_native_markers_are_rejected(self):
        ids = list(range(182)); ids[50], ids[51] = ids[51], ids[50]
        self.trusted = make_pack(self.folder, identifiers=ids)
        self.reject('FRAME_ORDER')

    def test_5994_fps_is_below_the_filed_sixty_fps_requirement(self):
        self.trusted = make_pack(self.folder, rate='60000/1001')
        self.reject('FRAME_RATE')

    def test_gap_over_twenty_five_ms_is_rejected(self):
        self.trusted = make_pack(self.folder, time_filter='setpts=PTS+if(gte(N\\,50)\\,1\\,0)')
        self.reject('FRAME_GAP')

    def test_fast_preroll_cannot_mask_below_sixty_in_the_measured_interval(self):
        # Whole-stream mean remains exactly 60. Native measured IDs 1..180 span
        # 2990 ms instead of 2983 1/3 ms; the 6 2/3 ms clock offset is <25 ms.
        self.trusted = make_pack(self.folder,
            time_filter='settb=1/60000,setpts=if(eq(N\\,1)\\,600\\,PTS)', encoder_time_base='filter')
        self.reject('FRAME_RATE')

    def test_crop_alpha_change_is_not_hidden_by_rgb_equality(self):
        replacement = self.folder / 'opaque.nut'
        ffmpeg(['-copyts', '-i', str(self.folder / 'card.nut'), '-an', '-c:v', 'ffv1',
                '-level', '3', '-pix_fmt', 'bgr0', '-fps_mode', 'passthrough',
                '-enc_time_base', 'demux', '-f', 'nut', str(replacement)])
        replacement.replace(self.folder / 'card.nut')
        self.trusted = seal_manifest(self.folder)
        self.reject('CROP_PIXELS')

    def test_duplicate_json_keys_are_not_an_alternative_interpretation(self):
        result = self.folder / 'result.json'
        value = result.read_text()
        result.write_text(value.replace('"durationMs":3000', '"durationMs":3000,"durationMs":3000'))
        self.trusted = seal_manifest(self.folder)
        self.reject('JSON_INPUT')

    def test_supported_equals_cli_syntax_and_uppercase_digest_remain_valid(self):
        completed = subprocess.run([sys.executable, str(TOOL), 'verify', str(self.folder),
            '--manifest-sha256=' + self.trusted.upper()], capture_output=True, text=True, timeout=30)
        self.assertEqual(completed.returncode, 0, completed.stdout + completed.stderr)
        self.assertEqual(json.loads(completed.stdout)['verdict'], 'PASS_SYNTHETIC_CONTROL')

    def test_reader_timeout_is_a_structured_refusal(self):
        completed = subprocess.run([sys.executable, str(TOOL), 'verify', str(self.folder),
            '--manifest-sha256', self.trusted, '--timeout-ms=1'], capture_output=True, text=True, timeout=5)
        self.assertNotEqual(completed.returncode, 0)
        self.assertEqual(json.loads(completed.stdout)['error']['code'], 'PROCESS_TIMEOUT')

    def test_wrong_top_level_log_shape_is_a_structured_refusal(self):
        write_json(self.folder / 'result.json', [])
        self.trusted = seal_manifest(self.folder)
        self.reject('SCHEMA')

    def test_uppercase_member_hex_is_the_same_hash_not_a_different_capture(self):
        value = json.loads((self.folder / 'manifest.json').read_bytes())
        for member in value['files'].values():
            member['sha256'] = member['sha256'].upper()
        write_json(self.folder / 'manifest.json', value)
        self.trusted = digest(self.folder / 'manifest.json')
        completed = self.run_verifier()
        self.assertEqual(completed.returncode, 0, completed.stdout + completed.stderr)


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == '--raw-control':
        make_pack(Path(sys.argv[2]), raw_only=True)
        print('frame=182\nprogress=continue', flush=True)
        require_stop = sys.stdin.readline()
        if require_stop.strip() != 'q':
            raise SystemExit(3)
    else:
        unittest.main()
