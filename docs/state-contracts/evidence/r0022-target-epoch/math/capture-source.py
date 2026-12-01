"""Record exact production inputs to the numerical evidence, without editing them."""
from pathlib import Path
import hashlib
import json
import os
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
REPO = Path(os.environ.get('EVIDENCE_CURRENT_ROOT', HERE.parents[4])).resolve()
if len(sys.argv) != 2:
    raise SystemExit('Usage: python capture-source.py NEW-OUTPUT.json')
out = Path(sys.argv[1])
if out.exists():
    raise SystemExit('Output exists; left untouched: ' + str(out))


def git(*args):
    return subprocess.check_output(['git', *args], cwd=REPO).decode().strip()


paths = [p for p in (REPO / 'real-sky').rglob('*.mjs') if p.is_file()]
paths += [REPO / p for p in (
    'index.html', 'src/native/index.html', 'config.js',
    'real-sky/native-host-hooks.js', 'moon/moon-host.js',
    'moon/initial-compact-manifest.json', 'moon/initial-manifest.json',
    'moon/BUILD.json', 'moon/assets/initial-compact.bin',
    'tests/r001d-harness.cjs', 'tests/native-inline-runtime.cjs',
    'tests/native-script-contract.js', 'moon/tests/r0033-recovery.test.cjs',
    'vendor/real-sky/data/bright-stars.json',
    'vendor/real-sky/data/registered-starlight/runtime-manifest.json',
    'vendor/real-sky/data/registered-starlight/V-nside128.json')]
paths += [REPO / ('moon/src/' + unit + '.mjs') for unit in (
    'asset-digest', 'surface_v5', 'moon-detail', 'moon-calendar',
    'moon-initial', 'moon-initial-compact', 'moon-precision', 'moon-first-paint')]
source = {str(p.relative_to(REPO)): hashlib.sha256(p.read_bytes()).hexdigest()
          for p in sorted(set(paths))}
controls = Path(os.environ.get('EVIDENCE_CONTROLS_ROOT',
    str(Path(tempfile.gettempdir()) / 'salah-r0022-target-epoch-controls')))
manifest = {'checkout': str(REPO), 'gitHead': git('rev-parse', 'HEAD'),
            'trackedChanges': git('status', '--porcelain', '--untracked-files=no').splitlines(),
            'productionInputsSha256': source,
            'controlsManifestSha256': hashlib.sha256((controls / 'MANIFEST.json').read_bytes()).hexdigest()}
out.write_text(json.dumps(manifest, indent=2) + '\n')
print(str(len(source)) + ' production inputs fingerprinted at ' + str(out))
