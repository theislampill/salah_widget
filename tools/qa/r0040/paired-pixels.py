"""Bounded paired-pixel diagnostics from independently verified original media.

The caller supplies a recorded held-pose intervention. Restoration equality and
all selected RGBA bytes are verified here; hidden-background identity between
samples remains a declared intervention, not independently observed ground truth.
"""
from fractions import Fraction
import hashlib
import importlib.util
import json
import math
from pathlib import Path
import sys

_spec = importlib.util.spec_from_file_location('r0040_lossless_media', Path(__file__).with_name('verify-native-media.py'))
media = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(media)


def request_json(literal):
    media.require(isinstance(literal, str) and len(literal.encode('utf-8')) <= 65536,
                  'PAIR_INPUT', 'a bounded JSON pair request is required')

    def pairs(items):
        result = {}
        for key, value in items:
            media.require(key not in result, 'PAIR_INPUT', f'duplicate pair-request member: {key}')
            result[key] = value
        return result

    def constant(value):
        raise media.Refusal('PAIR_INPUT', f'non-finite JSON number: {value}')

    try:
        result = json.loads(literal, object_pairs_hook=pairs, parse_constant=constant)
    except (ValueError, TypeError) as error:
        raise media.Refusal('PAIR_INPUT', f'invalid pair request: {error}') from error
    media.require(isinstance(result, dict) and result.get('schema') == 'salah-r0040-pixel-pairs/1',
                  'PAIR_INPUT', 'unsupported pair request schema')
    media.require(media.finite(result.get('pageTimeOriginMs')) and media.finite(result.get('expiryRafMs')),
                  'PAIR_CLOCK', 'the original page time origin and expiry rAF time are required')
    rows = result.get('pairs')
    media.require(isinstance(rows, list) and 1 <= len(rows) <= 64, 'PAIR_INPUT', '1..64 explicit frame pairs are required')
    seen = set()
    for row in rows:
        media.require(isinstance(row, dict) and isinstance(row.get('id'), str) and row['id']
                      and row['id'] not in seen and row.get('phase') in ('before-expiry', 'after-expiry'),
                      'PAIR_INPUT', 'each pair requires a unique ID and explicit expiry phase')
        seen.add(row['id'])
        frames = row.get('frames')
        media.require(isinstance(frames, dict) and set(frames) == {'present', 'hidden', 'restored'}
                      and all(type(identifier) is int and 0 <= identifier < media.MAX_FRAMES for identifier in frames.values()),
                      'PAIR_FRAME', 'three explicit original frame IDs are required')
        media.require(frames['present'] < frames['hidden'] < frames['restored'],
                      'PAIR_FRAME', 'pair IDs must be distinct and ordered present, hidden, restored')
        pose = row.get('pose')
        media.require(isinstance(pose, dict) and pose.get('method') == 'held-product-pose'
                      and pose.get('verified') is True and isinstance(pose.get('evidence'), str)
                      and 0 < len(pose['evidence']) <= 1024
                      and pose.get('geometry', [325, 530]) == [325, 530],
                      'PAIR_POSE', 'a recorded verified held-product-pose intervention at the native geometry is required')
    return result


def delta(a, b):
    channels = ('r', 'g', 'b', 'a')
    counts = {channel: 0 for channel in channels}
    maximum = {channel: 0 for channel in channels}
    changed = 0
    if a != b:
        for offset in range(0, len(a), 4):
            pixel_changed = False
            for index, channel in enumerate(channels):
                difference = abs(a[offset + index] - b[offset + index])
                if difference:
                    pixel_changed = True
                    counts[channel] += 1
                    maximum[channel] = max(maximum[channel], difference)
            changed += pixel_changed
    return {'changedPixels': changed, 'changedChannels': counts, 'maxAbsoluteDelta': maximum}


def compare(folder, trusted, literal, ffmpeg='ffmpeg', ffprobe='ffprobe', timeout=30):
    request = request_json(literal)
    # Always recompute integrity; a caller-supplied earlier verification JSON is
    # not authority for a changed file or an unobserved frame.
    verification = media.verify(folder, trusted, ffmpeg, ffprobe, timeout)
    log = media.read_json(folder / 'result.json')
    history = log['displayCapture']['markerHistory']
    origin = history[0][2] - history[0][1]
    media.require(abs(origin - request['pageTimeOriginMs']) <= max(4 * math.ulp(history[0][2]), 0.000001),
                  'PAIR_CLOCK', 'the pair request belongs to a different original page clock')
    timing = verification['timing']['timeSeries']
    by_id = {entry['marker']: entry for entry in timing}
    native_base = Fraction(*map(int, verification['timing']['timeBase']))
    selected = set()
    brackets = {}
    for row in request['pairs']:
        identifiers = list(row['frames'].values())
        media.require(all(identifier in by_id for identifier in identifiers), 'PAIR_FRAME',
                      'a requested pair frame is absent from the sealed original media')
        first, last = row['frames']['present'], row['frames']['restored']
        page_bracket = history[last][1] - history[first][1]
        native_bracket = (int(by_id[last]['ptsTicks']) - int(by_id[first]['ptsTicks'])) * native_base * 1000
        media.require(page_bracket <= 50 + 8 * math.ulp(50.0) and native_bracket <= 50,
                      'PAIR_BRACKET', 'the present/hidden/restored bracket exceeds 50 ms on an original clock')
        times = [history[identifier][1] for identifier in identifiers]
        media.require((max(times) < request['expiryRafMs'] if row['phase'] == 'before-expiry'
                       else min(times) >= request['expiryRafMs']),
                      'PAIR_CLOCK', 'pair frames do not all lie on the declared side of the original expiry')
        brackets[row['id']] = {'pageMs': page_bracket, 'nativeMs': float(native_bracket)}
        selected.update(identifiers)
    buffers = {}
    card = folder / f"card.{log['captureContainer']}"
    with media.pixels(card, ffmpeg, timeout) as reader:
        for entry in timing:
            pixels = reader.read(325 * 530 * 4)
            media.require(len(pixels) == 325 * 530 * 4, 'DECODE_FRAMES', 'paired readback lost an original card frame')
            if entry['marker'] in selected:
                media.require(hashlib.sha256(pixels).hexdigest() == entry['rgbaSha256'],
                              'PAIR_PIXEL_HASH', 'paired RGBA bytes differ from the independently verified frame hash')
                buffers[entry['marker']] = pixels
        media.require(not reader.read(1), 'DECODE_FRAMES', 'paired decode contains an extra original frame')
    rows = []
    for row in request['pairs']:
        ids = row['frames']
        a, b, restored = (buffers[ids[name]] for name in ('present', 'hidden', 'restored'))
        media.require(a == restored, 'PAIR_RESTORATION', 'restored card pixels are not byte-identical to the unmodified sample')
        metrics = delta(a, b)
        passed = metrics['changedPixels'] > 0 if row['phase'] == 'before-expiry' else metrics['changedPixels'] == 0
        rows.append({'id': row['id'], 'phase': row['phase'], 'frames': {name: by_id[identifier] for name, identifier in ids.items()},
                     'bracket': brackets[row['id']], 'geometry': [325, 530],
                     'poseEvidence': row['pose']['evidence'],
                     'nonRainPoseBasis': 'caller-declared held-pose intervention; restoration RGBA equality verified',
                     'restorationByteIdentical': True, 'assertionPassed': passed, **metrics})
    media.validate_provenance(folder, trusted)
    passed = all(row['assertionPassed'] for row in rows)
    scope = verification['evidenceScope']
    verdict = ('PASS_SYNTHETIC_PIXEL_CONTROL' if scope == 'synthetic-control' else 'PASS_DIAGNOSTIC_PIXEL_SAMPLE') if passed else 'FAIL_PIXEL_ASSERTION'
    return {'schema': 'salah-r0040-paired-pixel-readback/1', 'verdict': verdict,
            'evidenceScope': scope, 'nativeQualified': False, 'humanQualified': False,
            'sampledOnly': True, 'fullClipAppearanceReviewed': False, 'pixelAssertionsPass': passed,
            'manifestSha256': trusted.lower(), 'requestSha256': hashlib.sha256(literal.encode('utf-8')).hexdigest(),
            'pageTimeOriginMs': request['pageTimeOriginMs'], 'expiryRafMs': request['expiryRafMs'],
            'timeBase': verification['timing']['timeBase'], 'pairs': rows}


def main(argv=None):
    parser = media.Parser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--manifest-sha256')
    request = parser.add_mutually_exclusive_group(required=True)
    request.add_argument('--request-json')
    request.add_argument('--request-file', type=Path)
    parser.add_argument('--ffmpeg', default='ffmpeg')
    parser.add_argument('--ffprobe', default='ffprobe')
    parser.add_argument('--timeout-ms', type=int, default=30000)
    try:
        args = parser.parse_args(argv)
        media.require(1 <= args.timeout_ms <= 600000, 'CLI_INPUT', 'timeout must be 1..600000 ms')
        literal = args.request_json
        if args.request_file is not None:
            media.regular(args.request_file)
            media.require(args.request_file.stat().st_size <= 65536, 'PAIR_INPUT', 'pair request exceeds 64 KiB')
            literal = args.request_file.read_text(encoding='utf-8')
        result = compare(args.folder.resolve(strict=True), args.manifest_sha256, literal,
                         args.ffmpeg, args.ffprobe, args.timeout_ms / 1000)
        print(json.dumps(result, allow_nan=False, separators=(',', ':')))
        return 0 if result['pixelAssertionsPass'] else 1
    except media.Refusal as error:
        code, message = error.code, str(error)
    except (ValueError, TypeError, KeyError, OSError) as error:
        code, message = 'INVALID_INPUT', str(error)
    print(json.dumps({'schema': 'salah-r0040-paired-pixel-readback/1', 'verdict': 'FAIL',
                      'nativeQualified': False, 'humanQualified': False,
                      'error': {'code': code, 'message': message}}, separators=(',', ':')))
    return 1


if __name__ == '__main__':
    raise SystemExit(main())
