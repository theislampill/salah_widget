"""Verify sealed first-generation FFV1 bytes, exact crop, frame IDs and clocks.

This instrument establishes media integrity only. Synthetic controls never prove
native appearance, a physical display, a human judgement, or owner acceptance.
"""
import argparse
from contextlib import contextmanager
from fractions import Fraction
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import threading


PIXEL_BYTES = 4
MAGENTA = bytes((228, 0, 154, 255))
GREEN = bytes((0, 220, 134, 255))
WHITE = bytes((255, 255, 255, 255))
BLACK = bytes((0, 0, 0, 255))
MARKER_PREFIX = MAGENTA * 8 + GREEN * 8
MAX_FRAMES = 65536
MAX_PIXELS = 16_777_216
MAX_JSON = 16 * 1024 * 1024
SHA256 = re.compile(r'^[0-9a-fA-F]{64}$')


class Refusal(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def require(condition, code, message):
    if not condition:
        raise Refusal(code, message)


def finite(value):
    return type(value) in (int, float) and math.isfinite(value)


def sha256(path):
    with path.open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest()


def regular(path):
    require(not path.is_symlink() and path.is_file(), 'MISSING_MEMBER',
            f'{path.name} must be an existing regular, non-symlink file')


def read_json(path):
    regular(path)
    require(0 < path.stat().st_size <= MAX_JSON, 'JSON_INPUT', 'JSON size is outside the instrument bound')

    def pairs(items):
        result = {}
        for key, value in items:
            require(key not in result, 'JSON_INPUT', f'duplicate JSON member: {key}')
            result[key] = value
        return result

    def constant(value):
        raise Refusal('JSON_INPUT', f'non-finite JSON number: {value}')

    try:
        return json.loads(path.read_bytes(), object_pairs_hook=pairs, parse_constant=constant)
    except (UnicodeError, json.JSONDecodeError) as error:
        raise Refusal('JSON_INPUT', f'{path.name}: {error}') from error


def run_tool(command, timeout):
    with tempfile.TemporaryFile() as output, tempfile.TemporaryFile() as errors:
        try:
            result = subprocess.run(command, stdin=subprocess.DEVNULL, stdout=output,
                                    stderr=errors, timeout=timeout, check=False)
        except subprocess.TimeoutExpired as error:
            raise Refusal('PROCESS_TIMEOUT', f'{Path(command[0]).name} exceeded its deadline') from error
        except OSError as error:
            raise Refusal('PROCESS_START', f'{Path(command[0]).name} could not start: {error}') from error
        output.seek(0, 2)
        require(output.tell() <= MAX_JSON, 'PROCESS_OUTPUT', 'tool output exceeded the instrument bound')
        errors.seek(0)
        detail = errors.read(4096).decode('utf-8', errors='replace')
        require(result.returncode == 0, 'PROCESS_EXIT',
                f'{Path(command[0]).name} exited {result.returncode}: {detail}')
        output.seek(0)
        return output.read()


def probe(path, ffprobe, timeout):
    info = json.loads(run_tool([
        ffprobe, '-v', 'error', '-show_streams', '-show_packets',
        '-show_entries', 'stream=codec_type,codec_name,pix_fmt,width,height,time_base:packet=pts,stream_index',
        '-of', 'json', str(path)
    ], timeout))
    streams = info.get('streams', [])
    require(len(streams) == 1 and streams[0].get('codec_type') == 'video'
            and streams[0].get('codec_name') == 'ffv1', 'LOSSLESS_CODEC',
            'exactly one lossless FFV1 video stream is required')
    stream = streams[0]
    require(stream.get('pix_fmt') in ('bgr0', 'bgra', 'rgb24', 'gbrp', 'gbrap'),
            'LOSSLESS_CODEC', 'the capture must preserve native RGB channels without chroma subsampling')
    width, height = stream.get('width'), stream.get('height')
    require(type(width) is int and type(height) is int and width > 0 and height > 0
            and width * height <= MAX_PIXELS, 'GEOMETRY', 'invalid or unbounded raster dimensions')
    try:
        time_base = Fraction(stream['time_base'])
    except (KeyError, ValueError, ZeroDivisionError) as error:
        raise Refusal('TIMESTAMPS', 'a positive rational native time base is required') from error
    require(time_base > 0, 'TIMESTAMPS', 'a positive native time base is required')
    packets = info.get('packets', [])
    pts = [packet.get('pts') for packet in packets]
    require(2 <= len(pts) <= MAX_FRAMES and all(type(value) is int for value in pts)
            and all(packet.get('stream_index') == 0 for packet in packets)
            and all(a < b for a, b in zip(pts, pts[1:])), 'TIMESTAMPS',
            'every native packet must have a strictly increasing integer PTS')
    return width, height, time_base, pts


@contextmanager
def pixels(path, ffmpeg, timeout):
    command = [ffmpeg, '-v', 'error', '-nostdin', '-threads', '1', '-i', str(path),
               '-map', '0:v:0', '-an', '-pix_fmt', 'rgba', '-fps_mode', 'passthrough',
               '-c:v', 'rawvideo', '-enc_time_base', 'demux', '-threads', '1', '-f', 'rawvideo', '-']
    with tempfile.TemporaryFile() as errors:
        try:
            decoder = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                       stderr=errors)
        except OSError as error:
            raise Refusal('PROCESS_START', f'could not start decoder: {error}') from error
        expired = threading.Event()

        def abort():
            expired.set()
            decoder.kill()

        timer = threading.Timer(timeout, abort)
        timer.daemon = True
        timer.start()

        class Reader:
            def read(self, count):
                value = decoder.stdout.read(count)
                require(not expired.is_set(), 'PROCESS_TIMEOUT', 'decoder exceeded its fixed deadline')
                return value

        try:
            yield Reader()
            status = decoder.wait()
            require(not expired.is_set(), 'PROCESS_TIMEOUT', 'decoder exceeded its fixed deadline')
            errors.seek(0)
            require(status == 0, 'PROCESS_EXIT',
                    f'decoder exited {status}: {errors.read(4096).decode("utf-8", errors="replace")}')
        finally:
            timer.cancel()
            if decoder.poll() is None:
                decoder.kill()
            decoder.stdout.close()
            decoder.wait()


def segment(frame, width, x, y, length):
    start = (y * width + x) * PIXEL_BYTES
    return frame[start:start + length * PIXEL_BYTES]


def locate(frame, width, height):
    matches = []
    for y in range(height - 7):
        line = segment(frame, width, 0, y, width)
        offset = line.find(MARKER_PREFIX)
        while offset >= 0:
            x = offset // PIXEL_BYTES
            if offset % PIXEL_BYTES == 0 and x + 80 <= width and all(
                    segment(frame, width, x, y + dy, 16) == MARKER_PREFIX for dy in range(8)):
                matches.append((x, y))
            offset = line.find(MARKER_PREFIX, offset + 1)
    require(len(matches) == 1, 'MARKER', 'one unique complete off-card native marker is required')
    return matches[0]


def marker(frame, width, x, y):
    first = segment(frame, width, x, y, 80)
    require(first[:len(MARKER_PREFIX)] == MARKER_PREFIX and all(
            segment(frame, width, x, y + dy, 80) == first for dy in range(1, 8)),
            'MARKER', 'the measured native marker changed position or is incomplete')
    result = 0
    for bit in range(16):
        start = len(MARKER_PREFIX) + bit * 4 * PIXEL_BYTES
        tile = first[start:start + 4 * PIXEL_BYTES]
        require(tile in (BLACK * 4, WHITE * 4), 'MARKER', 'a native marker contains a non-binary pixel')
        result |= int(tile == WHITE * 4) << bit
    return result


def geometry(capture, width, height, x, y):
    spec = capture.get('geometry', {})
    card, location, viewport = spec.get('card'), spec.get('marker'), spec.get('viewport')
    require(isinstance(card, list) and isinstance(location, list) and isinstance(viewport, list)
            and len(card) == 4 and len(location) == 4 and len(viewport) == 2
            and all(finite(value) for value in card + location + viewport),
            'GEOMETRY', 'finite card, marker and viewport geometry is required')
    require(spec.get('dpr') == 1 and card[2:] == [325, 530] and location[2:] == [80, 8],
            'GEOMETRY', 'this qualified path requires the native 325 x 530 DPR1 card and 80 x 8 marker')
    cx, cy, cw, ch = card
    mx, my, mw, mh = location
    require(cx >= 0 and cy >= 0 and mx >= 0 and my >= 0
            and cx + cw <= viewport[0] and cy + ch <= viewport[1]
            and mx + mw <= viewport[0] and my + mh <= viewport[1],
            'GEOMETRY', 'card and marker must fit the declared viewport')
    require(not (cx < mx + mw and cx + cw > mx and cy < my + mh and cy + ch > my),
            'GEOMETRY', 'the timing marker overlaps the delivered card')
    left, top = x - mx + cx, y - my + cy
    require(0 <= left <= width - cw and 0 <= top <= height - ch
            and left == int(left) and top == int(top), 'GEOMETRY',
            'the card does not map to an exact integral native crop')
    return int(left), int(top)


def validate_clock(result):
    require(isinstance(result, dict) and result.get('schema') == 'salah-r0040-display-capture/1',
            'SCHEMA', 'unsupported result schema')
    duration = result.get('durationMs')
    require(finite(duration) and 3000 <= duration <= 600000, 'COVERAGE',
            'the declared measured interval must be 3000..600000 ms')
    capture = result.get('displayCapture')
    require(isinstance(capture, dict), 'FRAME_LOG', 'displayCapture is required')
    history = capture.get('markerHistory')
    require(isinstance(history, list) and 2 <= len(history) <= MAX_FRAMES, 'FRAME_LOG',
            'a bounded dense original frame history is required')
    previous = None
    origin = None
    for expected, row in enumerate(history):
        require(isinstance(row, list) and len(row) == 3 and type(row[0]) is int
                and row[0] == expected and finite(row[1]) and finite(row[2])
                and (previous is None or row[1] > previous), 'FRAME_LOG',
                'original log IDs must start at zero and increase by one with increasing frame times')
        candidate = row[2] - row[1]
        if origin is None:
            origin = candidate
        # Epoch subtraction loses a few floating-point bits. This is a numerical
        # representation bound, never a timing-gap allowance.
        require(abs(candidate - origin) <= max(4 * math.ulp(row[2]), 0.000001),
                'CLOCK_LOG', 'frame epochs do not belong to one original application clock')
        previous = row[1]
    clock = capture.get('pageClock')
    keys = ('preRollMs', 'armedAt', 'targetStart', 'start', 'deadline', 'end')
    require(isinstance(clock, dict) and all(finite(clock.get(key)) for key in keys),
            'COVERAGE', 'the original armed/start/deadline/closing clock record is incomplete')
    pre, armed, target, start, deadline, end = (clock[key] for key in keys)
    numeric = max(math.ulp(max(abs(value) for value in (armed, target, start, deadline, end))), 1e-12) * 8
    require(pre > 0 and armed >= 0 and abs(target - armed - pre) <= numeric
            and abs(deadline - start - duration) <= numeric and start >= target
            and end >= deadline, 'COVERAGE', 'the declared original interval is inconsistent')
    first = next((row for row in history if row[1] >= target), None)
    closing = next((row for row in history if row[1] >= deadline), None)
    require(first is not None and closing is not None and first[1] == start and closing[1] == end,
            'COVERAGE', 'start and end must be the first observed original frames crossing their deadlines')
    selected = [row for row in history if start <= row[1] < deadline]
    require(len(selected) >= math.ceil(duration * 60 / 1000) and end - deadline <= 25,
            'COVERAGE', 'the complete measured interval and its closing frame are required')
    return capture, history, selected, closing, duration


def validate_provenance(folder, trusted):
    require(isinstance(trusted, str) and SHA256.fullmatch(trusted), 'MISSING_TRUST',
            'an independently retained --manifest-sha256 is required; the folder cannot trust itself')
    manifest_path = folder / 'manifest.json'
    regular(manifest_path)
    require(sha256(manifest_path) == trusted.lower(), 'MANIFEST_DIGEST',
            'manifest bytes differ from the independently retained acquisition digest')
    manifest = read_json(manifest_path)
    require(isinstance(manifest, dict) and manifest.get('schema') == 'salah-r0040-lossless-manifest/1',
            'SCHEMA', 'unsupported sealed manifest')
    members = manifest.get('files')
    require(isinstance(members, dict) and 'raw-seal.json' in members, 'MISSING_PROVENANCE',
            'the first-generation raw seal is required')
    require('result.json' in members, 'MISSING_MEMBER', 'the manifest must bind the original frame log')
    containers = [kind for kind in ('nut', 'mkv') if set(members) ==
                  {'raw-seal.json', 'result.json', f'window.{kind}', f'card.{kind}'}]
    require(len(containers) == 1, 'MANIFEST_MEMBERS', 'manifest members must be exactly raw seal, log, raw and crop')
    kind = containers[0]
    for name, expected in members.items():
        path = folder / name
        regular(path)
        require(isinstance(expected, dict) and isinstance(expected.get('sha256'), str)
                and SHA256.fullmatch(expected['sha256']) and type(expected.get('bytes')) is int
                and expected['bytes'] > 0, 'MANIFEST_MEMBERS', 'each member requires an exact size and SHA-256')
        require(path.stat().st_size == expected['bytes'] and sha256(path) == expected['sha256'].lower(),
                'MEMBER_DIGEST', f'{name} is not the byte-identical sealed member')
    raw, result = read_json(folder / 'raw-seal.json'), read_json(folder / 'result.json')
    require(isinstance(raw, dict) and raw.get('schema') == 'salah-r0040-raw-seal/1',
            'MISSING_PROVENANCE', 'unsupported or missing first-generation raw seal')
    require(isinstance(result, dict), 'SCHEMA', 'the original frame log must be a JSON object')
    scope = manifest.get('evidenceScope')
    require(scope in ('synthetic-control', 'external-desktop-capture')
            and raw.get('evidenceScope') == scope and result.get('evidenceScope') == scope,
            'EVIDENCE_SCOPE', 'the raw acquisition, log and manifest must share one explicit evidence scope')
    require(result.get('captureContainer') == kind, 'SCHEMA', 'result container differs from sealed filenames')
    original = raw.get('raw', {})
    require(original.get('file') == f'window.{kind}' and isinstance(original.get('sha256'), str)
            and original['sha256'].lower() == members[f'window.{kind}']['sha256'].lower()
            and original.get('bytes') == members[f'window.{kind}']['bytes'], 'RAW_SEAL_MISMATCH',
            'raw bytes differ from the seal made before conversion')
    acquisition = raw.get('acquisition', {})
    methods = ('synthetic-rgba-control',) if scope == 'synthetic-control' else ('ffmpeg-gdigrab', 'ffmpeg-x11grab')
    require(acquisition.get('method') in methods and acquisition.get('status') == 'complete'
            and acquisition.get('exitCode') == 0, 'MISSING_PROVENANCE',
            'an uninterrupted, completed original acquisition is required')
    return manifest, result, kind, scope


def cadence(pts, time_base, series, history, selected, closing, duration):
    gaps = [(b - a) * time_base * 1000 for a, b in zip(pts, pts[1:])]
    require(max(gaps) <= 25, 'FRAME_GAP', 'a native inter-frame gap exceeds 25 ms')
    rate = Fraction(len(pts) - 1, 1) / ((pts[-1] - pts[0]) * time_base)
    require(rate >= 60, 'FRAME_RATE', 'measured native delivery is below 60.000 FPS')
    ids = [entry['marker'] for entry in series]
    require(all(b == a + 1 for a, b in zip(ids, ids[1:])), 'FRAME_ORDER',
            'native frames contain missing, duplicate or reordered original frame IDs')
    observed = set(ids)
    expected = [row[0] for row in selected]
    require(all(identifier in observed for identifier in expected) and closing[0] in observed,
            'COVERAGE', 'every measured log frame and the closing frame must appear in original media')
    by_id = dict(zip(ids, pts))
    measured_rate = Fraction(len(expected) - 1, 1) / (
        (by_id[expected[-1]] - by_id[expected[0]]) * time_base)
    closing_rate = Fraction(len(expected), 1) / (
        (by_id[closing[0]] - by_id[expected[0]]) * time_base)
    require(measured_rate >= 60 and closing_rate >= 60, 'FRAME_RATE',
            'the measured interval and closing coverage must each deliver at least 60.000 FPS')
    first_id = ids[0]
    native_origin = pts[0]
    page_origin = history[first_id][1]
    for tick, identifier in zip(pts, ids):
        delta = float((tick - native_origin) * time_base * 1000)
        require(abs(delta - (history[identifier][1] - page_origin)) <= 25,
                'CLOCK_ASSOCIATION', 'an interior native timestamp does not match its original logged frame clock')
    page_gaps = [b[1] - a[1] for a, b in zip(selected, selected[1:] + [closing])]
    require(max(page_gaps) <= 25, 'FRAME_GAP', 'the original application frame gap exceeds 25 ms')
    page_rate = (len(selected) - 1) * 1000 / (selected[-1][1] - selected[0][1])
    require(page_rate + 8 * math.ulp(60.0) >= 60, 'FRAME_RATE',
            'the measured original application cadence is below 60.000 FPS')
    return {'eligible': True, 'displayFps': float(measured_rate), 'wholeStreamFps': float(rate),
            'closingCoverageFps': float(closing_rate), 'applicationFps': page_rate,
            'maximumDisplayGapMs': float(max(gaps)), 'maximumApplicationGapMs': max(page_gaps),
            'durationMs': duration, 'evaluationMarkers': expected, 'closingMarker': closing[0]}


def verify(folder, trusted, ffmpeg='ffmpeg', ffprobe='ffprobe', timeout=30):
    manifest, result, container, scope = validate_provenance(folder, trusted)
    capture, history, selected, closing, duration = validate_clock(result)
    source, card = folder / f'window.{container}', folder / f'card.{container}'
    width, height, time_base, pts = probe(source, ffprobe, timeout)
    cw, ch, card_base, card_pts = probe(card, ffprobe, timeout)
    require((cw, ch) == (325, 530) and card_base == time_base and card_pts == pts,
            'CROP_TIMESTAMPS', 'the crop changed dimensions, packet count or native PTS')
    series = []
    with pixels(source, ffmpeg, timeout) as native, pixels(card, ffmpeg, timeout) as cropped:
        for index, stamp in enumerate(pts):
            full = native.read(width * height * PIXEL_BYTES)
            delivered = cropped.read(325 * 530 * PIXEL_BYTES)
            require(len(full) == width * height * PIXEL_BYTES and len(delivered) == 325 * 530 * PIXEL_BYTES,
                    'DECODE_FRAMES', 'decoded frame count differs from the native packet census')
            if index == 0:
                x, y = locate(full, width, height)
                left, top = geometry(capture, width, height, x, y)
            identifier = marker(full, width, x, y)
            require(identifier < len(history), 'FRAME_LOG', 'a native frame has no original logged frame')
            original_crop = b''.join(segment(full, width, left, top + line, 325) for line in range(530))
            require(original_crop == delivered, 'CROP_PIXELS', 'the delivered crop changed an original RGBA pixel')
            series.append({'ptsTicks': str(stamp), 'marker': identifier, 'pageRafMs': history[identifier][1],
                           'rgbaSha256': hashlib.sha256(delivered).hexdigest()})
        require(not native.read(1) and not cropped.read(1), 'DECODE_FRAMES',
                'decoded frames extend beyond the native packet census')
    measured = cadence(pts, time_base, series, history, selected, closing, duration)
    validate_provenance(folder, trusted)
    return {'schema': 'salah-r0040-lossless-verification/1',
            'verdict': 'PASS_SYNTHETIC_CONTROL' if scope == 'synthetic-control' else 'PASS_MEDIA_INTEGRITY',
            'nativeQualified': False, 'humanQualified': False, 'evidenceScope': scope,
            'manifestSha256': trusted.lower(), 'digests': {key: value['sha256'] for key, value in manifest['files'].items()},
            'frameCount': len(series), 'cadence': measured,
            'timing': {'timeBase': [str(time_base.numerator), str(time_base.denominator)],
                       'cardCrop': [left, top, 325, 530], 'timeSeries': series}}


def crop(folder, trusted, ffmpeg='ffmpeg', ffprobe='ffprobe', timeout=30):
    require(isinstance(trusted, str) and SHA256.fullmatch(trusted), 'MISSING_TRUST',
            'the pre-conversion raw-seal digest is required')
    seal_path, source, destination = folder / 'raw-seal.json', folder / 'window.nut', folder / 'card.nut'
    regular(seal_path)
    require(sha256(seal_path) == trusted.lower(), 'RAW_SEAL_MISMATCH', 'the pre-conversion seal changed')
    seal = read_json(seal_path)
    regular(source)
    require(seal.get('schema') == 'salah-r0040-raw-seal/1' and seal.get('raw', {}).get('file') == 'window.nut'
            and seal['raw'].get('sha256') == sha256(source) and seal['raw'].get('bytes') == source.stat().st_size,
            'RAW_SEAL_MISMATCH', 'raw bytes differ from the pre-conversion acquisition seal')
    require(not destination.exists(), 'OUTPUT_EXISTS', 'the card crop must be a new output')
    result = read_json(folder / 'result.json')
    capture, _, _, _, _ = validate_clock(result)
    width, height, _, _ = probe(source, ffprobe, timeout)
    with pixels(source, ffmpeg, timeout) as decoded:
        first = decoded.read(width * height * PIXEL_BYTES)
        require(len(first) == width * height * PIXEL_BYTES, 'DECODE_FRAMES', 'the raw first frame is incomplete')
        x, y = locate(first, width, height)
        left, top = geometry(capture, width, height, x, y)
        while decoded.read(1024 * 1024):
            pass
    run_tool([ffmpeg, '-hide_banner', '-loglevel', 'error', '-nostdin', '-n', '-copyts', '-i', str(source),
              '-map', '0:v:0', '-an', '-vf', f'crop=325:530:{left}:{top}:exact=1',
              '-c:v', 'ffv1', '-level', '3', '-pix_fmt', 'bgra', '-fps_mode', 'passthrough',
              '-enc_time_base', 'demux', '-avoid_negative_ts', 'disabled', '-threads', '1',
              '-f', 'nut', str(destination)], timeout)
    require(sha256(source) == seal['raw']['sha256'] and sha256(seal_path) == trusted.lower(),
            'RAW_SEAL_MISMATCH', 'raw acquisition changed while making the declared exact crop')
    return {'schema': 'salah-r0040-exact-crop/1', 'cardCrop': [left, top, 325, 530],
            'rawSealSha256': trusted.lower(), 'nativeQualified': False, 'humanQualified': False}


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise Refusal('CLI_INPUT', message)


def main(argv=None):
    parser = Parser(description=__doc__)
    parser.add_argument('action', choices=('verify', 'crop'))
    parser.add_argument('folder', type=Path)
    parser.add_argument('--manifest-sha256')
    parser.add_argument('--raw-seal-sha256')
    parser.add_argument('--ffmpeg', default='ffmpeg')
    parser.add_argument('--ffprobe', default='ffprobe')
    parser.add_argument('--timeout-ms', type=int, default=30000)
    try:
        args = parser.parse_args(argv)
        require(1 <= args.timeout_ms <= 600000, 'CLI_INPUT', 'timeout must be 1..600000 ms')
        folder = args.folder.resolve(strict=True)
        value = (verify(folder, args.manifest_sha256, args.ffmpeg, args.ffprobe, args.timeout_ms / 1000)
                 if args.action == 'verify' else
                 crop(folder, args.raw_seal_sha256, args.ffmpeg, args.ffprobe, args.timeout_ms / 1000))
        print(json.dumps(value, allow_nan=False, separators=(',', ':')))
        return 0
    except Refusal as error:
        code, message = error.code, str(error)
    except (ValueError, TypeError, KeyError, OSError) as error:
        code, message = 'INVALID_INPUT', str(error)
    print(json.dumps({'schema': 'salah-r0040-lossless-verification/1', 'verdict': 'FAIL',
                      'nativeQualified': False, 'humanQualified': False,
                      'error': {'code': code, 'message': message}}, separators=(',', ':')))
    return 1


if __name__ == '__main__':
    raise SystemExit(main())
