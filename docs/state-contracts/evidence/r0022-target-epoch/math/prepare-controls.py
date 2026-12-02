"""Extract pinned numerical controls without changing the checkout.

Run with the repository's existing local Git objects; no network or packages.
The default output is /tmp/salah-r0022-target-epoch-controls. Override it with
EVIDENCE_CONTROLS_ROOT for a separate run. Existing files are accepted only if
byte-identical to the pinned Git object; otherwise preparation stops.
"""
from pathlib import Path
import hashlib
import json
import os
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[4]
OUT = Path(os.environ.get('EVIDENCE_CONTROLS_ROOT',
    str(Path(tempfile.gettempdir()) / 'salah-r0022-target-epoch-controls')))
REFS = {
    'base8fb2': '8fb2ed0ed200161a5aedc33a7aa66d145c660c3f',
    'f090': 'f090bf9531487d3fe3fc31a8e3caee0dc9f9f9e1',
    'main': '004339e4741a4478c49dc963489f4ad50f3cf20d',
}


def git(*args):
    return subprocess.check_output(['git', *args], cwd=REPO)


manifest = {}
for name, ref in REFS.items():
    git('cat-file', '-e', ref + '^{commit}')
    paths = git('ls-tree', '-r', '--name-only', ref, 'real-sky').decode().splitlines()
    paths = [p for p in paths if p.endswith('.mjs')]
    paths += [
        'index.html', 'src/native/index.html', 'config.js',
        'tests/r001d-harness.cjs', 'tests/native-inline-runtime.cjs',
        'tests/native-script-contract.js', 'moon/moon-host.js',
        'moon/tests/r0033-recovery.test.cjs',
    ]
    if name == 'base8fb2':
        paths += [
            'moon/initial-compact-manifest.json', 'moon/initial-manifest.json',
            'moon/BUILD.json', 'moon/assets/initial-compact.bin',
            'vendor/real-sky/data/bright-stars.json',
            'vendor/real-sky/data/registered-starlight/runtime-manifest.json',
            'vendor/real-sky/data/registered-starlight/V-nside128.json',
        ]
        paths += ['moon/src/' + unit + '.mjs' for unit in (
            'asset-digest', 'surface_v5', 'moon-detail', 'moon-calendar',
            'moon-initial', 'moon-initial-compact', 'moon-precision',
            'moon-first-paint')]
    hashes = {}
    for relative in sorted(set(paths)):
        data = git('show', ref + ':' + relative)
        target = OUT / name / relative
        if target.exists() and target.read_bytes() != data:
            raise SystemExit('Existing control differs; left untouched: ' + str(target))
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists():
            target.write_bytes(data)
        hashes[relative] = hashlib.sha256(data).hexdigest()
    manifest[name] = {'commit': ref, 'files': hashes}
    print(name + ': ' + str(len(hashes)) + ' exact files')

OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'MANIFEST.json').write_text(json.dumps(manifest, indent=2) + '\n')
print('Controls ready at ' + str(OUT))
