"""R003F's narrow consumer of the exact R0040 raw PNG CLI.

No PNG parser, pixel decoder, colour conversion or native qualifier lives here.
The canonical owner CLI produces straight RGBA; this consumer checks its exact
source/receipt/raw transfer and the stricter R003F representation policy before
selecting RGB. An untagged file retains the original explicit sRGB assumption.

An explicit output_dir retains input, process streams, receipt and raw bytes in
a fresh directory, including failed reductions. The in-memory API uses temporary
scratch when no output directory is supplied; returned receipts are still bound
to the supplied PNG. The command-line raw diagnostic always requires retention.
"""
from hashlib import sha256
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

import numpy as np

from r003f_hidden_core import EvidenceError, need, strict_json


DECODER_SHA256 = '9d8209913ff7b4fdeb0aed737932391c0b215645017a693acb4222917036e567'
DECODER_PATH = Path(__file__).with_name('r0040') / 'png.cjs'
MAX_PNG_BYTES = 64 * 1024 * 1024
ALLOWED_CHUNKS = frozenset(('IHDR', 'IDAT', 'IEND', 'sRGB'))
RECEIPT_KEYS = frozenset(('schema', 'width', 'height', 'bitDepth', 'colorType',
    'alphaSource', 'allOpaque', 'color', 'physicalDimensions', 'chunks',
    'pngBytes', 'rgbaBytes', 'pngSha256', 'rgbaSha256', 'nativeQualified',
    'decoderSha256', 'nodeVersion', 'requireOpaque'))


def input_binding(data, expected_sha, dpr):
    need(type(data) is bytes and 0 < len(data) <= MAX_PNG_BYTES,
         'complete bounded PNG bytes required')
    need(isinstance(expected_sha, str) and re.fullmatch(r'[0-9a-f]{64}', expected_sha)
         and sha256(data).hexdigest() == expected_sha, 'PNG digest mismatch')
    need(type(dpr) is int and dpr in (1, 2), 'unregistered PNG DPR')


def validate_reduction(data, expected_sha, dpr, receipt, raw):
    """Validate a local reduction; this function does not authenticate a capture.

The production caller executes the pinned CLI itself before reaching this seam.
An independently supplied JSON object alone is never an acquisition authority.
"""
    input_binding(data, expected_sha, dpr)
    need(isinstance(receipt, dict) and receipt.keys() == RECEIPT_KEYS,
         'exact owner PNG receipt fields required')
    need(receipt['schema'] == 'r0040-png8-receipt/1', 'unknown PNG receipt schema')
    need(receipt['decoderSha256'] == DECODER_SHA256, 'owner decoder identity mismatch')
    need(isinstance(receipt['nodeVersion'], str)
         and re.fullmatch(r'v\d+\.\d+\.\d+', receipt['nodeVersion']),
         'actual decoder Node version missing')
    need(receipt['nativeQualified'] is False and receipt['requireOpaque'] is True
         and receipt['allOpaque'] is True, 'strict opaque diagnostic receipt required')
    for key in ('width', 'height', 'bitDepth', 'colorType', 'pngBytes', 'rgbaBytes'):
        need(type(receipt[key]) is int, 'integer PNG receipt field required: ' + key)
    width, height = 325*dpr, 530*dpr
    need((receipt['width'], receipt['height']) == (width, height),
         'PNG dimensions do not match DPR and card')
    colour = receipt['colorType']
    need(receipt['bitDepth'] == 8 and colour in (2, 6),
         'unsupported PNG representation: 8-bit truecolor RGB/RGBA required')
    need(receipt['alphaSource'] == ('rgba' if colour == 6 else 'rgb-implicit-opaque'),
         'PNG source alpha representation mismatch')
    need(receipt['pngBytes'] == len(data) and receipt['pngSha256'] == expected_sha,
         'PNG receipt does not match externally bound input')
    need(type(raw) is bytes and receipt['rgbaBytes'] == len(raw) == width*height*4,
         'RGBA raw population mismatch')
    need(receipt['rgbaSha256'] == sha256(raw).hexdigest(), 'RGBA raw digest mismatch')

    chunks = receipt['chunks']
    need(isinstance(chunks, list) and 3 <= len(chunks) <= 4096,
         'bounded PNG chunk receipt required')
    for entry in chunks:
        need(isinstance(entry, dict) and entry.keys() == {'type', 'length'}
             and isinstance(entry['type'], str) and entry['type'] in ALLOWED_CHUNKS
             and type(entry['length']) is int
             and 0 <= entry['length'] <= 0x7fffffff,
             'unsupported PNG chunk (colour/animation/other metadata)')
    types = [entry['type'] for entry in chunks]
    need(chunks[0] == {'type':'IHDR', 'length':13}
         and chunks[-1] == {'type':'IEND', 'length':0}
         and types.count('IHDR') == types.count('IEND') == 1
         and 'IDAT' in types and types.count('sRGB') <= 1,
         'invalid owner PNG chunk structure')
    middle = types[1:-1]
    need(middle == (['sRGB'] if 'sRGB' in middle else []) + ['IDAT']*middle.count('IDAT'),
         'invalid owner PNG chunk order')
    colour_record = receipt['color']
    need(isinstance(colour_record, dict) and colour_record.keys() == {
        'encoding', 'renderingIntent', 'gammaInteger', 'chromaticities'},
         'exact PNG colour receipt required')
    need(colour_record['gammaInteger'] is None and colour_record['chromaticities'] is None
         and receipt['physicalDimensions'] is None, 'unsupported PNG colour/physical metadata')
    intent = colour_record['renderingIntent']
    if 'sRGB' in types:
        need(colour_record['encoding'] == 'srgb-chunk' and type(intent) is int
             and intent in (0,1,2,3) and chunks[1]['length'] == 1,
             'invalid explicit sRGB receipt')
    else:
        need(colour_record['encoding'] == 'unlabelled' and intent is None,
             'untagged PNG cannot borrow a colour declaration')

    rgba = np.frombuffer(raw, dtype=np.uint8).reshape(height, width, 4)
    need(bool(np.all(rgba[..., 3] == 255)),
         'PNG alpha must be all-opaque; no RGB-only projection of transparency')
    channels = 4 if colour == 6 else 3
    representation = {'schema':'r003f-hidden-png-admission/1', 'width':width, 'height':height,
        'bitDepth':8, 'colourType':colour, 'channels':channels,
        'alpha':'all-255' if colour == 6 else 'absent',
        'staticImage':True, 'noninterlaced':True, 'completeContainer':True,
        'crcChecked':True, 'scanlinePopulationBytes':height*(1+width*channels),
        'srgbChunkIntent':intent,
        'transferInterpretation':('P1 sRGB; explicit sRGB chunk' if intent is not None
                                 else 'P1 sRGB; untagged assumption, native transfer unverified'),
        'comparisonScope':'decoded 8-bit RGB codes; not file bytes or native composition'}
    return rgba[..., :3].copy(), representation


def _reduce(data, expected_sha, dpr, directory):
    # Bind the canonical owner bytes before and after the actual CLI call. No
    # caller-selected expected hash, fallback decoder or dependency installer.
    input_binding(data, expected_sha, dpr)
    need(sha256(DECODER_PATH.read_bytes()).hexdigest() == DECODER_SHA256,
         'owner decoder source identity mismatch')
    node = shutil.which('node')
    need(node is not None, 'Node executable required for canonical PNG decoder')
    directory.mkdir()  # Exclusive: never overwrite an earlier role reduction.
    input_path = directory/'input.png'
    input_path.write_bytes(data)
    command = [node, str(DECODER_PATH), '--input', str(input_path),
               '--out', str(directory/'decoded'), '--require-opaque']
    try:
        process = subprocess.run(command, capture_output=True, timeout=30, check=False)
    except subprocess.TimeoutExpired as error:
        (directory/'stdout.txt').write_bytes(error.stdout or b'')
        (directory/'stderr.txt').write_bytes(error.stderr or b'')
        (directory/'process.json').write_text(json.dumps({
            'argv':command, 'returncode':None, 'timeoutSeconds':30,
            'status':'DECODER_TIMEOUT_NO_MEASUREMENT', 'nativeQualified':False}, indent=2)+'\n')
        raise EvidenceError('canonical PNG decoder exceeded local reduction deadline') from error
    (directory/'stdout.txt').write_bytes(process.stdout)
    (directory/'stderr.txt').write_bytes(process.stderr)
    (directory/'process.json').write_text(json.dumps({
        'argv':command, 'returncode':process.returncode, 'nativeQualified':False}, indent=2)+'\n')
    need(sha256(DECODER_PATH.read_bytes()).hexdigest() == DECODER_SHA256,
         'owner decoder source changed during reduction')
    need(process.returncode == 0,
         'canonical PNG decoder rejected input: ' + process.stderr.decode('utf-8', errors='replace').strip())
    need(not process.stderr, 'unexpected PNG decoder stderr on successful reduction')
    receipt = strict_json((directory/'decoded/receipt.json').read_bytes())
    # Python object equality conflates true with 1 (and false with 0). Preserve
    # JSON value types when comparing the two independently parsed receipts.
    need(json.dumps(strict_json(process.stdout), sort_keys=True, allow_nan=False)
         == json.dumps(receipt, sort_keys=True, allow_nan=False),
         'PNG stdout/file receipt mismatch')
    need(input_path.read_bytes() == data, 'local PNG input changed during reduction')
    raw = (directory/'decoded/pixels.rgba').read_bytes()
    rgb, representation = validate_reduction(data, expected_sha, dpr, receipt, raw)
    return rgb, representation, receipt


def decode_admitted(data, expected_sha, dpr, *, output_dir=None):
    """Run the canonical owner CLI once, then apply the narrower lane policy."""
    if output_dir is not None:
        return _reduce(data, expected_sha, dpr, Path(output_dir))
    with tempfile.TemporaryDirectory(prefix='r003f-hidden-png-') as scratch:
        return _reduce(data, expected_sha, dpr, Path(scratch)/'reduction')


def decode_png(data, expected_sha, dpr):
    """Compatibility entry for array comparisons; applies strict admission."""
    return decode_admitted(data, expected_sha, dpr)[0]


def admit_png(data, expected_sha, dpr):
    """Representation-only entry; raw analysis uses decode_admitted just once."""
    return decode_admitted(data, expected_sha, dpr)[1]
