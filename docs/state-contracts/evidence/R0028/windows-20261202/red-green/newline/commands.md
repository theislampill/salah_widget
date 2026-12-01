# Exact local newline reproduction commands

These commands ran in `/workspace/scratch/0cd4750fea45/salah_widget` on Linux,
Python 3.12.14. They are transcribed here from the worker's executed tool calls;
this file was created during evidence packaging. The embedded Node fixtures,
native source admission, typed observations and mutation decisions ran as real
child processes. Only the Python HTML text-write newline default was forced to
CRLF. This is not a native Windows replay.

## Original four controls: RED

Executed before changing `tests/test_r0028_mutation_sites.py`. Exit 1,
four tests, four failures, zero errors, 6.538 seconds. The archive retains
`red/unittest.log`, `red/summary.json` and the four fixture directories.

```bash
python -B - <<'PY'
from pathlib import Path
from unittest.mock import patch
import json
import os
import platform
import sys
import unittest

root = Path.cwd()
output = root.parent / 'r28-mutation-newline-red'
output.mkdir(exist_ok=False)
os.environ['R0028_MUTATION_EVIDENCE_OUTPUT'] = str(output / 'fixtures')
sys.path.insert(0, str(root / 'tests'))
import test_r0028_mutation_sites as target
names = [
    'test_extra_runtime_event_does_not_pass_a_negative_harness_control',
    'test_real_mask_fault_cannot_credit_the_moon_ready_comparison',
    'test_real_projection_failure_retains_a_later_uncaught_exception',
    'test_real_stale_pending_fault_cannot_credit_the_commit_comparison',
]
original = Path.write_text

def windows_text_write(path, data, encoding=None, errors=None, newline=None):
    if path.suffix == '.html' and newline is None:
        newline = '\r\n'
    return original(path, data, encoding=encoding, errors=errors, newline=newline)

with (output / 'unittest.log').open('w', encoding='utf-8') as stream:
    with patch.object(Path, 'write_text', windows_text_write):
        result = unittest.TextTestRunner(stream=stream, verbosity=2).run(
            unittest.TestSuite(target.MutationAssertionSiteTests(name) for name in names))
summary = {'environment': platform.platform(), 'python': sys.version,
           'testNames': names, 'runs': result.testsRun, 'failures': len(result.failures),
           'errors': len(result.errors), 'simulatedBoundary': 'Path.write_text default newline for HTML copies is CRLF'}
(output / 'summary.json').write_text(json.dumps(summary, indent=2) + '\n', encoding='utf-8')
print(json.dumps(summary, indent=2))
print((output / 'unittest.log').read_text(encoding='utf-8'))
raise SystemExit(not result.wasSuccessful())
PY
```

## Added regression before the repair: RED

After adding the permanent regression and before repairing either writer, this
command exited 1: one test with two failing route subtests, 1.747 seconds. Both
specimen hashes differed from the supplied UTF-8 bytes. Its child artifacts are
retained under `red/fixtures/test_product_copies_preserve_bytes_under_windows_text_newlines/`.
The command's outer unittest output was observed in the tool result but was not
saved to a separate raw file; `red/unittest.log` belongs to the earlier four-test
command. No outer log is reconstructed here. The intermediate test-file digest
was not captured at launch.

```bash
PYTHONPATH=tests R0028_MUTATION_EVIDENCE_OUTPUT=/workspace/scratch/0cd4750fea45/r28-mutation-newline-red/fixtures python -B -m unittest test_r0028_mutation_sites.MutationAssertionSiteTests.test_product_copies_preserve_bytes_under_windows_text_newlines -v
```

## Original four controls and added regression: GREEN

Executed after the byte-preserving read/write repair. Exit 0, five tests,
zero failures/errors, 34.545 seconds. The archive retains `green/unittest.log`,
`green/summary.json` and all five fixture directories. The summary records the
test file's actual SHA-256 after this run. These source bytes were subsequently
published at `cf69ab4994e603fb7ccb8cd37d0fd508d5bd62c8`.

```bash
python -B - <<'PY'
from pathlib import Path
from unittest.mock import patch
import hashlib
import json
import os
import platform
import sys
import unittest

root = Path.cwd()
output = root.parent / 'r28-mutation-newline-green'
output.mkdir(exist_ok=False)
os.environ['R0028_MUTATION_EVIDENCE_OUTPUT'] = str(output / 'fixtures')
sys.path.insert(0, str(root / 'tests'))
import test_r0028_mutation_sites as target
names = [
    'test_extra_runtime_event_does_not_pass_a_negative_harness_control',
    'test_real_mask_fault_cannot_credit_the_moon_ready_comparison',
    'test_real_projection_failure_retains_a_later_uncaught_exception',
    'test_real_stale_pending_fault_cannot_credit_the_commit_comparison',
    'test_product_copies_preserve_bytes_under_windows_text_newlines',
]
original = Path.write_text

def windows_text_write(path, data, encoding=None, errors=None, newline=None):
    if path.suffix == '.html' and newline is None:
        newline = '\r\n'
    return original(path, data, encoding=encoding, errors=errors, newline=newline)

with (output / 'unittest.log').open('w', encoding='utf-8') as stream:
    with patch.object(Path, 'write_text', windows_text_write):
        result = unittest.TextTestRunner(stream=stream, verbosity=2).run(
            unittest.TestSuite(target.MutationAssertionSiteTests(name) for name in names))
summary = {'environment': platform.platform(), 'python': sys.version,
           'testNames': names, 'runs': result.testsRun, 'failures': len(result.failures),
           'errors': len(result.errors), 'simulatedBoundary': 'Path.write_text default newline for HTML copies is CRLF',
           'sourceSha256': hashlib.sha256(Path(target.__file__).read_bytes()).hexdigest()}
(output / 'summary.json').write_text(json.dumps(summary, indent=2) + '\n', encoding='utf-8')
print(json.dumps(summary, indent=2))
print((output / 'unittest.log').read_text(encoding='utf-8'))
raise SystemExit(not result.wasSuccessful())
PY
```
