"""Offline, standard-library receiving of the published A2 SVG-image archive.

No peer module/program is imported or executed. No browser, process adapter,
network call, runtime-path inspection, or archive extraction is performed.
"""
from pathlib import Path, PurePosixPath
from collections import Counter
from datetime import datetime
import base64
import hashlib
import json
import math
import struct
import tarfile
import xml.etree.ElementTree as ET
import zlib

ROOT = Path(__file__).resolve().parent
ARCHIVE = 'svg-image-source-reviews-and-outcome.tar.gz'
ARCHIVE_SHA = '87dd4980536832aa4e2a1b8ab8b3ba9bdb404d9cfd4139fbdf912c9bd714e0c2'
SOURCE = 'svg-image-filter-proposal/v1/'
OUTCOME = 'svg-image-outcome-review/'
RUN = OUTCOME + 'run/'
CAP = RUN + 'capability/'
PAIRS = {
    'directVsProjectedScalar': ('direct-scalar', 'projected-scalar'),
    'directVsProjectedInline': ('direct-inline', 'projected-inline'),
    'inlineVsUnfiltered': ('projected-inline', 'projected-unfiltered'),
    'directInlineVsScalar': ('direct-inline', 'direct-scalar'),
    'projectedInlineVsScalar': ('projected-inline', 'projected-scalar'),
    'directScalarVsUnfiltered': ('direct-scalar', 'projected-unfiltered'),
    'projectedScalarVsUnfiltered': ('projected-scalar', 'projected-unfiltered'),
    'svg-roundtrip-vs-projected': ('svg-roundtrip', 'projected-unfiltered'),
    'svg-filtered-vs-projected': ('svg-filtered', 'projected-unfiltered'),
    'svg-filtered-vs-inline': ('svg-filtered', 'projected-inline'),
    'svg-filtered-vs-direct-inline': ('svg-filtered', 'direct-inline'),
    'svg-filtered-vs-scalar': ('svg-filtered', 'projected-scalar'),
    'svg-filtered-vs-direct-scalar': ('svg-filtered', 'direct-scalar'),
    'svg-filtered-vs-roundtrip': ('svg-filtered', 'svg-roundtrip'),
}
PREMULTIPLIED = 'Exact integer R*A, G*A, B*A products; divide totals by 255 for byte-scale premultiplied values. No rounding or tolerance.'
sha = lambda b: hashlib.sha256(b).hexdigest()
git_blob = lambda b: hashlib.sha1(f'blob {len(b)}\0'.encode() + b).hexdigest()


def decode_rgba_png(png):
    """Decode the received single-image 8-bit RGBA PNGs; check every CRC."""
    assert png[:8] == b'\x89PNG\r\n\x1a\n'
    offset = 8
    chunks = []
    compressed = []
    header = None
    ended = False
    data_ended = False
    while offset < len(png):
        assert offset + 12 <= len(png)
        size = struct.unpack_from('>I', png, offset)[0]
        kind = png[offset + 4:offset + 8]
        end = offset + 12 + size
        assert end <= len(png)
        body = png[offset + 8:offset + 8 + size]
        expected_crc = struct.unpack_from('>I', png, offset + 8 + size)[0]
        assert zlib.crc32(kind + body) & 0xffffffff == expected_crc
        chunks.append(kind.decode('ascii'))
        if header is None:
            assert kind == b'IHDR' and size == 13
            header = struct.unpack('>IIBBBBB', body)
            width, height, depth, colour, compression, filtering, interlace = header
            assert width > 0 and height > 0 and width * height <= 200000
            assert (depth, colour, compression, filtering, interlace) == (8, 6, 0, 0, 0)
        elif kind == b'IHDR':
            raise AssertionError('duplicate IHDR')
        elif kind == b'IDAT':
            assert not data_ended
            compressed.append(body)
        elif kind == b'IEND':
            assert size == 0 and compressed and end == len(png)
            ended = True
        else:
            assert kind not in (b'acTL', b'fcTL', b'fdAT')
            assert kind[0] & 32 or kind == b'PLTE', ('unknown critical chunk', kind)
            if compressed:
                data_ended = True
        offset = end
    assert ended and offset == len(png)
    stride = width * 4
    expected = height * (stride + 1)
    stream = zlib.decompressobj()
    filtered = stream.decompress(b''.join(compressed), expected + 1)
    assert len(filtered) == expected and stream.eof
    assert not stream.unused_data and not stream.unconsumed_tail
    raw = bytearray(width * height * 4)
    previous = bytearray(stride)
    filters = Counter()
    for y in range(height):
        start = y * (stride + 1)
        method = filtered[start]
        assert 0 <= method <= 4
        filters[method] += 1
        row = bytearray(filtered[start + 1:start + 1 + stride])
        for x in range(stride):
            left = row[x - 4] if x >= 4 else 0
            up = previous[x]
            corner = previous[x - 4] if x >= 4 else 0
            if method == 1:
                prediction = left
            elif method == 2:
                prediction = up
            elif method == 3:
                prediction = (left + up) // 2
            elif method == 4:
                estimate = left + up - corner
                distances = (abs(estimate - left), abs(estimate - up), abs(estimate - corner))
                prediction = (left, up, corner)[distances.index(min(distances))]
            else:
                prediction = 0
            row[x] = (row[x] + prediction) & 255
        raw[y * stride:(y + 1) * stride] = row
        previous = row
    return width, height, bytes(raw), {'chunks': chunks, 'checkedCrcCount': len(chunks), 'rowFilters': dict(filters)}


def statistics(rgba, width, height):
    assert len(rgba) == width * height * 4
    total = nonzero = x_sum = y_sum = xx_sum = yy_sum = 0
    for index, alpha in enumerate(rgba[3::4]):
        x, y = index % width, index // width
        total += alpha
        nonzero += alpha != 0
        x_sum += alpha * x
        y_sum += alpha * y
        xx_sum += alpha * x * x
        yy_sum += alpha * y * y
    cx = x_sum / total if total else None
    cy = y_sum / total if total else None
    return {'alphaSum': total, 'nonzeroAlpha': nonzero, 'centroidX': cx, 'centroidY': cy,
            'varianceX': xx_sum / total - cx * cx if total else None,
            'varianceY': yy_sum / total - cy * cy if total else None}


def difference(a, b):
    assert len(a) == len(b) and len(a) % 4 == 0
    result = {'bytes': len(a), 'exact': a == b, 'changedBytes': 0, 'changedPixels': 0,
              'maxAbsoluteByteDifference': 0, 'totalAbsoluteByteDifference': 0,
              'alphaChangedBytes': 0, 'alphaAbsoluteDifference': 0,
              'premultipliedChangedChannels': 0, 'premultipliedProductAbsoluteDifference': 0,
              'premultipliedRepresentation': PREMULTIPLIED}
    if a == b:
        return result
    for i in range(0, len(a), 4):
        deltas = [abs(a[i + channel] - b[i + channel]) for channel in range(4)]
        result['changedBytes'] += sum(delta != 0 for delta in deltas)
        result['changedPixels'] += any(deltas)
        result['maxAbsoluteByteDifference'] = max(result['maxAbsoluteByteDifference'], *deltas)
        result['totalAbsoluteByteDifference'] += sum(deltas)
        result['alphaChangedBytes'] += deltas[3] != 0
        result['alphaAbsoluteDifference'] += deltas[3]
        products = [abs(a[i + channel] * a[i + 3] - b[i + channel] * b[i + 3]) for channel in range(3)]
        result['premultipliedChangedChannels'] += sum(delta != 0 for delta in products)
        result['premultipliedProductAbsoluteDifference'] += sum(products)
    return result


def run():
    archive_bytes = (ROOT / ARCHIVE).read_bytes()
    assert len(archive_bytes) == 5040751 and sha(archive_bytes) == ARCHIVE_SHA
    assert git_blob(archive_bytes) == 'd9d2e593925c35ef32b44c03a0355165ce43931e'
    publication = json.loads((ROOT / 'public/PUBLICATION-MANIFEST.json').read_text())
    contents = {}
    with tarfile.open(ROOT / ARCHIVE, 'r:gz') as archive:
        members = archive.getmembers()
        assert len(members) == 331 and sum(member.size for member in members) == 19980462
        for member in members:
            name = PurePosixPath(member.name)
            assert member.isfile() and not name.is_absolute() and '..' not in name.parts
            assert member.name not in contents
            contents[member.name] = archive.extractfile(member).read()
    assert set(contents) == {row['path'] for row in publication['files']}
    for row in publication['files']:
        body = contents[row['path']]
        assert len(body) == row['bytes'] and sha(body) == row['sha256'] and git_blob(body) == row['gitBlob']

    def obj(name):
        return json.loads(contents[name])

    def pin(row, prefix):
        name = prefix + row['path']
        body = contents[name]
        assert len(body) == row['bytes'] and sha(body) == row['sha256'], name
        return body

    manifest_checks = []
    for prefix, count in [(SOURCE, 88), ('svg-instrument-review-v1/', 109), (OUTCOME, 128)]:
        manifest = obj(prefix + 'MANIFEST.json')
        assert len(manifest['files']) == manifest['fileCount'] == count
        for row in manifest['files']:
            pin(row, prefix)
        expected_names = {prefix + row['path'] for row in manifest['files']} | {prefix + 'MANIFEST.json', prefix + 'SEAL.json'}
        assert {name for name in contents if name.startswith(prefix)} == expected_names
        assert sum(row['bytes'] for row in manifest['files']) == manifest['totalBytes']
        manifest_checks.append({'path': prefix + 'MANIFEST.json', 'sha256': sha(contents[prefix + 'MANIFEST.json']), 'members': count, 'exactCensus': True})
    run_names = {name for name in contents if name.startswith(RUN)}
    assert len(run_names) == 86 and sum(len(contents[name]) for name in run_names) == 17570486
    artifact = obj(RUN + 'artifact-manifest.json')
    assert len(artifact['files']) == 85
    for row in artifact['files']:
        pin(row, RUN)
    assert {RUN + row['path'] for row in artifact['files']} | {RUN + 'artifact-manifest.json'} == run_names
    output_inventory = obj(OUTCOME + 'operator/output-inventory.json')
    assert len(output_inventory['files']) == output_inventory['fileCount'] == 86
    assert output_inventory['bytes'] == 17570486
    assert {RUN + row['path'] for row in output_inventory['files']} == run_names
    for row in output_inventory['files']:
        pin(row, RUN)

    inputs = obj(SOURCE + 'INPUTS.json')
    for relative, row in inputs['files'].items():
        pin({'path': relative, **row}, SOURCE)
    research = obj(CAP + 'svg-image-filter-research.json')
    assert sha(contents[CAP + 'svg-image-filter-research.json']) == '7a117de191898a7854713e5dcdcc49a67b04f3030bd1576b7c8b662cbd91c4d4'
    assert research['inputSha256'] == sha(contents[SOURCE + 'INPUTS.json'])
    assert research['source'] == inputs['frozenSource']
    assert research['source']['originalEpochEnded'] is True and research['source']['currentlyPublishable'] is False
    assert research['source']['liveLeaseRenewals'] == 0 and research['qualification'] is False
    assert research['originalProductLeaseExercised'] is False and research['status'] == 'RESEARCH_OBSERVED'
    assert research['logicalPlan'] == obj(SOURCE + 'LOGICAL-PLAN.json')['metadata']['logicalPlan']
    assert research['logicalPlan']['sigmaX'] != research['logicalPlan']['sigmaY']
    assert [case['spec'] for case in research['cases']] == inputs['cases']
    assert [case['spec']['id'] for case in research['cases']] == ['impulse-4x1', 'cloud-default', 'cloud-diagnostic-4x4']
    source_raw = contents[SOURCE + 'source/cloud-original.rgba']
    assert sha(source_raw) == '6e357c2da74f64c1b39a38be731583056320b41a1452f2e0914ad9bc210ecc6c'
    assert statistics(source_raw, 144, 232) == research['sourceStatistics']
    for row in research['outputFiles']:
        pin(row, CAP)
    assert len(research['outputFiles']) == 68 and sum(row['bytes'] for row in research['outputFiles']) == research['outputBytesBeforeReceipt']
    svg_outputs = obj(CAP + 'svg-image-output-manifest.json')
    assert len(svg_outputs['files']) == 69
    for row in svg_outputs['files']:
        pin(row, CAP)
    assert {row['path'] for row in svg_outputs['files']} == {row['path'] for row in research['outputFiles']} | {'svg-image-filter-research.json'}
    assert sum(row['bytes'] for row in svg_outputs['files']) == svg_outputs['totalBytes']

    png_cache = {}
    stats_cache = {}
    differences = {}
    frame_results = []
    comparison_results = []
    resources = []
    inline_definitions = []
    loaded_records = []
    case_arrays = {}

    def compare(a, b):
        key = tuple(sorted((sha(a), sha(b))))
        if key not in differences:
            differences[key] = difference(a, b)
        return differences[key]

    def decode_pair(png, raw, width, height):
        key = sha(png)
        if key not in png_cache:
            png_cache[key] = decode_rgba_png(png)
        w, h, decoded, detail = png_cache[key]
        assert (w, h) == (width, height) and decoded == raw
        return detail

    for case in research['cases']:
        spec = case['spec']
        case_id = spec['id']
        arrays = {}
        assert case['cleanupErrors'] == [] and case['nodeComparisonRecomputed'] is True
        for name, frame in case['frames'].items():
            raw, png = pin(frame['rgba'], CAP), pin(frame['pngFile'], CAP)
            width, height = frame['width'], frame['height']
            assert len(raw) == width * height * 4
            assert frame['rgba']['path'] == f'{case_id}-{name}.rgba'
            assert frame['pngFile']['path'] == f'{case_id}-{name}.png'
            detail = decode_pair(png, raw, width, height)
            stats_key = (sha(raw), width, height)
            if stats_key not in stats_cache:
                stats_cache[stats_key] = statistics(raw, width, height)
            assert stats_cache[stats_key] == frame['statistics'], (case_id, name, 'statistics')
            assert frame['pngRgbaExact'] is True and frame['persisted'] is True
            arrays[name] = raw
            frame_results.append({'case': case_id, 'frame': name, 'width': width, 'height': height, 'rgba': frame['rgba'], 'png': frame['pngFile'], 'statistics': stats_cache[stats_key], 'decode': detail})
        source = source_raw
        if case_id == 'impulse-4x1':
            source_buffer = bytearray(64 * 64 * 4)
            for y in (31, 32):
                for x in (31, 32):
                    source_buffer[(y * 64 + x) * 4:(y * 64 + x + 1) * 4] = b'\xff' * 4
            source = bytes(source_buffer)
        pairs = dict(PAIRS)
        if spec['mask']:
            pairs.update({name + '-masked': tuple(frame + '-masked' for frame in frames) for name, frames in PAIRS.items()})
        assert set(case['comparisons']) == {'sourceUpload'} | set(pairs)
        calculated = compare(source, arrays['original-upload'])
        assert calculated == case['comparisons']['sourceUpload']
        comparison_results.append({'case': case_id, 'comparison': 'sourceUpload', 'left': 'frozen-input' if case_id != 'impulse-4x1' else 'independent-2x2-white-impulse', 'right': 'original-upload', **calculated})
        for name, (left, right) in pairs.items():
            calculated = compare(arrays[left], arrays[right])
            assert calculated == case['comparisons'][name], (case_id, name)
            comparison_results.append({'case': case_id, 'comparison': name, 'left': left, 'right': right, **calculated})
        assert case['observations']['qualification'] is False
        for variant, image in case['images'].items():
            assert variant in ('roundtrip', 'filtered')
            assert image['measurement'] == 'COMPLETE'
            load = image['load']
            assert load['status'] == 'LOADED' and load['event'] == 'load'
            assert math.isfinite(load['elapsedMs']) and 0 <= load['elapsedMs'] < load['boundMs'] == 1500
            assert image['intrinsic'] == {'width': spec['width'], 'height': spec['height'], 'complete': True}
            resource = image['resource']
            svg = pin(resource['svgFile'], CAP)
            embedded = pin(resource['embeddedPng'], CAP)
            assert embedded == contents[CAP + case['frames']['projected-unfiltered']['pngFile']['path']]
            assert b'<!DOCTYPE' not in svg.upper() and b'<!ENTITY' not in svg.upper()
            xml = ET.fromstring(svg)
            local = lambda element: element.tag.rsplit('}', 1)[-1]
            assert all(local(element) in {'svg', 'defs', 'filter', 'feGaussianBlur', 'image'} for element in xml.iter())
            assert xml.attrib == {'width': str(spec['width']), 'height': str(spec['height']), 'viewBox': f"0 0 {spec['width']} {spec['height']}"}
            images = [element for element in xml.iter() if local(element) == 'image']
            assert len(images) == 1
            href = images[0].attrib['href']
            assert href.startswith('data:image/png;base64,')
            assert base64.b64decode(href.split(',', 1)[1], validate=True) == embedded
            filters = [element for element in xml.iter() if local(element) == 'filter']
            gaussians = [element for element in xml.iter() if local(element) == 'feGaussianBlur']
            if variant == 'filtered':
                assert len(filters) == len(gaussians) == 1
                assert filters[0].attrib['id'] == 'a2-svg-image-filter'
                assert filters[0].attrib['color-interpolation-filters'] == 'sRGB'
                assert gaussians[0].attrib == {'in': 'SourceGraphic', 'stdDeviation': f"{spec['sigmaX']} {spec['sigmaY']}", 'edgeMode': 'none'}
                assert images[0].attrib['filter'] == 'url(#a2-svg-image-filter)'
            else:
                assert not filters and not gaussians and 'filter' not in images[0].attrib
            resources.append({'case': case_id, 'variant': variant, 'svg': resource['svgFile'], 'embeddedPng': resource['embeddedPng'], 'selfContainedBytesVerified': True})
            loaded_records.append({'case': case_id, 'image': variant, **load})
        inline = ET.fromstring(case['inlineFilterXml'])
        inline_gaussians = [element for element in inline.iter() if element.tag.rsplit('}', 1)[-1] == 'feGaussianBlur']
        assert len(inline_gaussians) == 1
        assert inline_gaussians[0].attrib == {'in': 'SourceGraphic', 'stdDeviation': f"{spec['sigmaX']} {spec['sigmaY']}", 'edgeMode': 'none'}
        inline_definitions.append({'case': case_id, 'xmlSha256': sha(case['inlineFilterXml'].encode()), 'deviations': [spec['sigmaX'], spec['sigmaY']]})
        case_arrays[case_id] = arrays
    assert len(frame_results) == research['frameCount'] == research['persistedFrameCount'] == 31
    assert sum(row['rgba']['bytes'] for row in frame_results) == research['rawRgbaBytes'] == research['persistedRgbaBytes'] == 14867336
    assert len(comparison_results) == 59
    assert loaded_records == research['events'] and len(resources) == research['imageLoadAttempts'] == 6
    assert research['dpr'] == 1 and research['inputBytesUnchanged'] is True
    for field in ('consoleErrors', 'pageErrors', 'transportErrors', 'requests', 'requestFailures', 'cleanupErrors'):
        assert research[field] == []
    for field in ('ownedImagesRemaining', 'ownedCanvasesRemaining', 'inlineDefinitionsRemaining'):
        assert research[field] == 0
    assert research['unexpectedExternalRequests'] is False

    cap = obj(CAP + 'capability-receipt.json')
    canvas = cap['canvas']
    cap_raw, cap_png = contents[CAP + 'capability-canvas.rgba'], contents[CAP + 'capability-canvas.png']
    assert sha(cap_raw) == canvas['rgbaSha256'] and sha(cap_png) == canvas['pngSha256']
    cap_decode = decode_pair(cap_png, cap_raw, canvas['width'], canvas['height'])
    cap_stats = statistics(cap_raw, canvas['width'], canvas['height'])
    assert cap_stats['nonzeroAlpha'] == canvas['nonzeroAlphaPixels'] == 64
    assert cap_stats['alphaSum'] == canvas['alphaByteSum'] == 2048
    assert len([name for name in contents if name.startswith(CAP) and name.endswith('.png')]) == 32
    assert len([name for name in contents if name.startswith(CAP) and name.endswith('.rgba')]) == 32
    pin(cap['svgImageResearch']['receipt'], CAP)

    # Join recorded process identities and source/argv/lock receipts, without
    # opening the original runtime paths or probing current processes/locks.
    operator = obj(OUTCOME + 'operator/operator-receipt.json')
    wrapper = obj(RUN + 'wrapper-receipt.json')
    supervision = obj(RUN + 'supervision/supervision.json')
    lease = obj(CAP + 'lease.json')
    acquisition, terminal = obj(RUN + 'lock-acquisition.json'), obj(RUN + 'lock-terminal.json')
    invocation = obj(RUN + 'invocation.json')
    events = [json.loads(line) for line in contents[RUN + 'supervision/ownership-events.jsonl'].splitlines()]
    assert len(events) == 11 and [event['monotonic'] for event in events] == sorted(event['monotonic'] for event in events)
    observed = [event['identity'] for event in events if event['event'] == 'owned-process-observed']
    owned = {row['pid']: row for row in supervision['ownedProcesses']}
    assert len(observed) == len(owned) == 8 and set(owned) == {31, 43, 45, 46, 69, 71, 101, 114}
    def identity(row):
        return {key: int(row[key]) if key == 'startTicks' else row[key] for key in ('pid', 'ppid', 'pgid', 'sid', 'startTicks', 'bootId', 'executable')}
    known_parents = {supervision['supervisorPid']}
    for row in observed:
        assert identity(row) == identity(owned[row['pid']])
        assert row['ppid'] in known_parents and row['bootId'] == supervision['bootId']
        known_parents.add(row['pid'])
    bound = [event for event in events if event['event'] == 'browser-lease-bound']
    reaped = [event for event in events if event['event'] == 'adopted-child-reaped']
    assert len(bound) == 1 and len(reaped) == 2
    for row in reaped:
        assert row['pid'] in (45, 46) and row['startTicks'] == owned[row['pid']]['startTicks'] and row['waitStatus'] == 0
    browser_identity = identity(lease['browserProcessIdentity'])
    assert browser_identity == identity(cap['browserProcessIdentity']) == identity(supervision['browserLeaseIdentity']) == identity(owned[43]) == identity(bound[0]['identity'])
    assert identity(wrapper['driverProcessIdentity']) == identity(owned[31])
    assert operator['wrapperPid'] == invocation['supervisorPid'] == supervision['supervisorPid'] == lease['supervisorPid'] == cap['supervisorPid'] == 30
    assert wrapper['driverPid'] == supervision['driverPid'] == 31
    assert cap['browserPid'] == lease['browserPid'] == supervision['leaseBrowserPid'] == 43
    owner_hashes = [record['ownerSha256'] for record in (cap, lease, acquisition, terminal)]
    assert len(set(owner_hashes)) == 1
    assert acquisition['path'] == terminal['path'] == inputs['commonLock']
    assert acquisition['ownerFile'] == terminal['ownerFile'] == cap['ownerFile']
    assert acquisition['released'] is False and terminal['released'] is True and lease['released'] is True
    assert wrapper['lockReleased'] is True and operator['commonLockAbsentAfterTerminal'] is True
    assert supervision['remainingOwnedProcesses'] == supervision['remainingLiveOwnedProcesses'] == []
    assert supervision['failures'] == supervision['signalsReceived'] == wrapper['failures'] == []
    assert supervision['deadlineExceeded'] is False and supervision['cleanupIntervention'] is False
    assert supervision['allObservedOwnedProcessesAbsent'] is True and terminal['allObservedOwnedProcessesAbsent'] is True
    assert supervision['cleanTerminal'] is True and supervision['leaseParseError'] is None
    assert operator['wrapperExitCode'] == wrapper['driverReturnCode'] == supervision['driverReturnCode'] == lease['childExitCode'] == cap['childExitCode'] == 0
    assert cap['childExited'] is True and cap['childSignal'] is lease['childSignal'] is None
    assert operator['browserInvocationsByOperator'] == 1 and operator['retryCount'] == 0 and operator['postCheckError'] is None
    assert operator['qualification'] is False
    assert sha(contents[OUTCOME + 'operator-source.py']) == operator['operatorSourceSha256'] == '42b884dbe3e03875dbf05e42b9d261e4411a967dba711fcd2ec87f793adb1dfc'
    assert sha(contents[SOURCE + 'svg-image-filter-research.cjs']) == cap['scriptSha256'] == 'be31d1abb8682e93ae3ddcb82e4825855e5b12a6bbaf6919f3c1eaba01c3c855'
    assert sha(contents[SOURCE + 'canonical/run-capability.py']) == wrapper['wrapperSha256'] == 'c9f03370dc67a17bf55be0bb29f94152fda950b2ddebda200fb1052ecfad6aec'
    assert sha(contents[SOURCE + 'canonical/pidfd-supervisor.py']) == invocation['reviewedSupervisorSha256'] == '68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d'
    def flag(argv, name):
        assert argv.count(name) == 1
        return argv[argv.index(name) + 1]
    assert flag(operator['argv'], '--expected-supervisor-sha256') == invocation['reviewedSupervisorSha256']
    assert flag(operator['argv'], '--expected-capability-sha256') == cap['scriptSha256']
    assert flag(operator['argv'], '--expected-executable-sha256') == flag(invocation['argv'], '--expected-executable-sha256') == cap['executableSha256'] == inputs['runtime']['browser']['sha256']
    assert flag(operator['argv'], '--capability-script') == invocation['argv'][1]
    assert flag(operator['argv'], '--node') == invocation['argv'][0] == cap['nodeExecutable']
    assert flag(operator['argv'], '--playwright-root') == flag(invocation['argv'], '--playwright-root') == cap['playwrightRoot']
    assert float(flag(operator['argv'], '--deadline-seconds')) == invocation['deadlineSeconds'] == supervision['instrumentDeadlineSeconds'] == 60
    assert cap['playwrightPackageSha256'] == inputs['runtime']['playwrightPackage']['sha256']
    assert obj(RUN + 'inputs-before.json') == obj(RUN + 'inputs-after.json')
    for row in operator['postChecks']:
        if 'path' in row and 'sha256' in row and '/svg-image-filter-proposal/v1/' in row['path']:
            local = SOURCE + row['path'].split('/svg-image-filter-proposal/v1/', 1)[1]
            assert sha(contents[local]) == row['sha256']
        elif 'path' in row and 'sha256' in row and '/svg-instrument-review-v1/' in row['path']:
            local = 'svg-instrument-review-v1/' + row['path'].split('/svg-instrument-review-v1/', 1)[1]
            assert sha(contents[local]) == row['sha256']
    assert sha(contents[OUTCOME + 'operator/wrapper.stdout']) == operator['stdoutSha256']
    assert sha(contents[OUTCOME + 'operator/wrapper.stderr']) == operator['stderrSha256']
    times = [operator['startedUtc'], acquisition['acquiredUtc'], wrapper['startedUtc'], supervision['startedUtc'], cap['startedUtc'], lease['acquiredUtc'], lease['releasedUtc'], supervision['finishedUtc'], terminal['releasedUtc'], wrapper['finishedUtc'], operator['finishedUtc']]
    parsed = [datetime.fromisoformat(value.replace('Z', '+00:00')) for value in times]
    assert parsed == sorted(parsed)
    limitation = obj(OUTCOME + 'peer-limitation.json')
    assert limitation['actualBrowserIncidentClaimed'] is False and limitation['qualification'] is False
    assert limitation['source']['reviewerFetchedComment'] is False

    default = case_arrays['cloud-default']
    modes = ['projected-unfiltered', 'direct-scalar', 'projected-scalar', 'direct-inline', 'projected-inline', 'svg-roundtrip', 'svg-filtered']
    unmasked = {name: sha(default[name]) for name in modes}
    masked = {name: sha(default[name + '-masked']) for name in modes}
    assert set(unmasked.values()) == {'c09a5440f902025009fe27fc8decdae6b0c41c0917811f76a39b0eba967dd4b6'}
    assert set(masked.values()) == {'e266e6b9808f05b2f9bb10a0515397cfcb580a705e625e61be33d76c1ce7d8f3'}
    mask_change = compare(default['projected-unfiltered'], default['projected-unfiltered-masked'])
    assert mask_change['changedPixels'] == 16803
    impulse = case_arrays['impulse-4x1']
    diagnostic = case_arrays['cloud-diagnostic-4x4']
    assert impulse['svg-filtered'] == impulse['direct-inline'] == impulse['projected-inline']
    assert impulse['svg-filtered'] != impulse['direct-scalar'] == impulse['projected-scalar']
    assert compare(impulse['svg-filtered'], impulse['projected-unfiltered'])['changedPixels'] == 124
    assert compare(impulse['svg-filtered'], impulse['direct-scalar'])['changedPixels'] == 332
    assert diagnostic['svg-filtered'] == diagnostic['direct-inline'] == diagnostic['projected-inline'] == diagnostic['direct-scalar'] == diagnostic['projected-scalar']
    diagnostic_change = compare(diagnostic['svg-filtered'], diagnostic['projected-unfiltered'])
    assert diagnostic_change['changedPixels'] == 52168 and diagnostic_change['alphaChangedBytes'] == 34660
    assert diagnostic_change['premultipliedProductAbsoluteDifference'] > 0
    assert compare(impulse['svg-filtered'], impulse['projected-unfiltered'])['premultipliedProductAbsoluteDifference'] > 0
    result = {
        'schema': 'r0040-independent-a2-svg-receiving/1',
        'scope': 'Independent retained-byte/source and recorded-process-chain receiving; no peer execution or new runtime observation',
        'reducerSha256': sha(Path(__file__).read_bytes()),
        'commit': 'edcbfec0b6d077f376367290a044f257f2688871',
        'tree': '76f8374ebe80ce3fd62574f9104215ba03fa6c1a',
        'parent': 'bb13ad870ae2a8d2fee38d94620783f265171e99',
        'archive': {'path': ARCHIVE, 'bytes': len(archive_bytes), 'sha256': ARCHIVE_SHA, 'gitBlob': git_blob(archive_bytes), 'members': len(contents), 'memberBytes': sum(map(len, contents.values())), 'allPublicationMemberBindingsVerified': True},
        'manifestChecks': manifest_checks,
        'actualRun': {'files': len(run_names), 'bytes': sum(len(contents[name]) for name in run_names), 'artifactManifestMembers': 85, 'operatorInventoryMembers': 86},
        'source': research['source'], 'sourceStatistics': research['sourceStatistics'], 'logicalPlan': research['logicalPlan'],
        'researchReceiptSha256': sha(contents[CAP + 'svg-image-filter-research.json']),
        'decodedActualPairs': 32, 'researchFrames': len(frame_results), 'researchRgbaBytes': sum(row['rgba']['bytes'] for row in frame_results),
        'frameResults': frame_results,
        'capabilityPair': {'width': canvas['width'], 'height': canvas['height'], 'rgbaBytes': len(cap_raw), 'rgbaSha256': sha(cap_raw), 'pngSha256': sha(cap_png), 'statistics': cap_stats, 'decode': cap_decode},
        'recomputedComparisonCount': len(comparison_results), 'comparisons': comparison_results,
        'svgResources': resources, 'inlineDefinitions': inline_definitions, 'retainedLoadRecords': loaded_records,
        'defaultNegative': {'unmasked': unmasked, 'masked': masked, 'filterEffectObserved': False, 'extraMaskComparison': mask_change, 'maskComparisonIsAdditionalTo59': True},
        'impulse': {'filteredSha256': sha(impulse['svg-filtered']), 'filteredVsUnfiltered': compare(impulse['svg-filtered'], impulse['projected-unfiltered']), 'filteredVsScalar': compare(impulse['svg-filtered'], impulse['direct-scalar'])},
        'diagnostic': {'filteredSha256': sha(diagnostic['svg-filtered']), 'filteredVsUnfiltered': diagnostic_change, 'isProductStyle': False},
        'recordedProcessChain': {'authority': 'Retained records only; no current /proc, descriptors, runtime binaries or lock probe', 'operatorSourceSha256': operator['operatorSourceSha256'], 'operatorReceiptSha256': sha(contents[OUTCOME + 'operator/operator-receipt.json']), 'callerSha256': cap['scriptSha256'], 'wrapperSha256': wrapper['wrapperSha256'], 'supervisorSha256': invocation['reviewedSupervisorSha256'], 'browserBinarySha256RecordedOnly': cap['executableSha256'], 'wrapperPid': 30, 'driverPid': 31, 'browserPid': 43, 'ownedPids': sorted(owned), 'journalEvents': len(events), 'observedIdentities': len(observed), 'leaseBindings': len(bound), 'adoptedReaps': len(reaped), 'ownerSha256': owner_hashes[0], 'originalOwnerBytesReceived': False, 'emptyRecordedTerminalCensus': True, 'recordedWrapperDriverBrowserExitCodes': [0, 0, 0], 'recordedDeadlineExceeded': False, 'recordedCleanupIntervention': False, 'recordedRetryCount': 0, 'recordedBrowserInvocations': 1, 'recordedCommonLockReleased': True, 'operatorStartedUtc': operator['startedUtc'], 'operatorFinishedUtc': operator['finishedUtc'], 'operatorElapsedSecondsRecorded': operator['elapsedSeconds'], 'elapsedIsNotAnInitialDeadlineWitness': True, 'originalInheritedEnvironmentSnapshotReceived': False},
        'peerDescriptorLimitation': limitation,
        'boundaries': {'qualification': False, 'originalEpochExpired': True, 'sourceLeaseRenewals': 0, 'peerProgramExecutions': 0, 'browserExecutionsByThisReceiver': 0, 'currentRuntimeAdmitted': False, 'nativePhysicalHumanAcceptance': False, 'parentAdoptionClaimed': False, 'mathematicalKernelEquivalenceClaimed': False, 'epsilonOrToleranceUsed': False},
    }
    output = ROOT / 'independent-reduction.json'
    output.write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps({'receipt': output.name, 'receiptSha256': sha(output.read_bytes()), 'archiveMembers': len(contents), 'actualPairs': 32, 'researchFrames': len(frame_results), 'comparisons': len(comparison_results), 'svgClosures': len(resources), 'recordedProcesses': len(owned), 'recordedEvents': len(events), 'defaultEffectObserved': False, 'qualification': False}, indent=2))


if __name__ == '__main__':
    run()
