# R0028 exact-candidate qualification and G-17

Refs #89. Run the **whole** registered population on the reviewed candidate.
The selected six-controller Windows workflow is additional platform evidence;
it cannot replace full-population evidence. The commission requires both Linux
and Windows evidence, plus full local and hosted gates; it does not require every
OS/location combination. A complete owner-Windows local run with G-17 and the
complete hosted-Linux run on the same final candidate can supply that route.
An unsuccessful Linux-local attempt remains retained as such. This runbook makes
no execution claim.
Keep raw receipts outside the checkout. Local file names and paths can occur in
logs and OS-temp listings; keep those private and publish only portable findings,
hashes and deliberately reviewed evidence.

## Preconditions and source

Use the complete reviewed Git subject, including main's aureole diagnostic and
the four R0028 controller commands: 92 commands, 74 native-glob members at this
candidate. Provision the Python/Node and numerical dependencies before the run.
Record exact versions, OS, architecture, capability probe, commit and tree. The
hosted gate uses Python 3.11 and Node 24.14.0; an additional runtime is separately
identified, never silently substituted. The scientific oracle remains immutable.

The intended result is `PASS_WITH_DECLARED_FAILURES (10)`, exit 3, on a symlink-
capable host; the three conditional declarations produce `(13)` when symlinks
cannot be created. These are expectations, not results. Match each declaration
to its case and evidence, retain executed failure/nonexecution counts separately,
and do not accept a changed count merely because the process exited 3. Policy P2
remains proposed. Any unexpected pass, failure, setup error, changed source or
missing receipt blocks the qualification claim.

Allow roughly 25–45 minutes for a full population on a provisioned desktop;
machine load and storage matter. Reserve at least 4 GiB of free scratch space,
including room for temporary copies. An observed storage refusal is an incomplete
attempt; preserve it and retry in a new directory after correcting capacity.

### Sparse checkouts and inherited Node configuration

A sparse checkout must materialize the tracked JSON inputs consumed by the tests,
including `docs/state-contracts/evidence/R002B/`, the R0007 delivery request template,
the R0037 configuration payload receipt, and the retained Moon quality references
under `docs/real-sky/evidence/r0021-terminal-20261018/r114/`: `RESULT.json`,
`reference16384-projection0.bin.gz` and `reference16384-projection1.bin.gz`.
The latter three are explicit inputs of the existing `moon-tests-cjs` command.
Excluding retained images/videos does
not authorize omitting those test inputs. Restore their exact Git bytes; never
replace missing receipts with synthetic content.

Make these inclusions persistent in the sparse-checkout configuration. A checkout
or reset can remove a manually restored excluded input: that occurred locally for
the three Moon references after switching to the published candidate, and the
attempt was interrupted without qualification credit. Verify exact tracked bytes
and repeat the whole preflight after the final checkout/reset, before execution.

Before the long run, check the **whole** declared input population, including the
accepted historical objects. A shallow/partial clone may have the current tree
but lack one of those objects. Fetch the required history and tags during
provisioning and materialize the exact reported Git locators; the runner refuses
lazy network fetches during qualification. This portable command reads the same
plan, census and setup checks as the runner and must exit zero before continuing:

```text
python -B -c "from pathlib import Path; import json; from tools.cp9 import run_native_regressions as r; root=Path.cwd(); manifest,errors=r.load_population(root); plan=r.build_plan(root,manifest=manifest); errors+=r.census(root,plan,manifest); missing=[dict(command=s[0],setup=r.check_setup(root,s)) for s in plan if r.check_setup(root,s)['status']!='READY']; print(json.dumps(dict(commands=len(plan),errors=errors,missing=missing),indent=2)); raise SystemExit(bool(errors or missing))"
```

This is an input preflight, not a qualification result or a replacement selection.
The recorded Linux attempt that first exposed unavailable historical objects
finished FAIL overall, with four setup-INCOMPLETE commands and seven FAIL
commands. A newly provisioned clone requires a fresh full invocation.

The Linux executor's inherited `NODE_USE_ENV_PROXY=1` made the loopback-only V1I-03
control fail; the identical control passed with `NODE_USE_ENV_PROXY=0`. Its retry
therefore records that setting. Two test-file processes initially received SIGKILL;
those suites separately passed 22/22 and 21/21 with
`NODE_OPTIONS=--max-old-space-size=512`. The original signal cause is not proved.
Those were diagnostic process settings, not changes to assertions, debt predicates
or timeout budgets. Later runs still produced SIGKILL outcomes, so the heap cap is
not established as a general remedy. The final-candidate recipe uses the gate's
Node 24.14.0, leaves Node heap settings at their standard defaults, and records the
actual Python/Node versions and storage choice. Windows runs record their own
actual environment and do not silently copy this host's diagnosis.

Also record whether the chosen temporary filesystem is backed by RAM. Retained
Git caches and previous-run copies on such a filesystem consume memory alongside
the running processes. The later Linux attempt still had multiple SIGKILL
outcomes; their cause remains unproved. Before another invocation, the executor
repacked its required Git objects onto disk and moved prior-run transient copies
to a byte-verified archive, retaining all logs and receipts. Do not delete unknown
processes or another work order's files to obtain a green run.

### Canonical checkout bytes on Windows

A Git-clean CRLF checkout can still differ from the committed raw bytes. For the
full Windows worktree route, provision a fresh complete checkout using
`git -c core.autocrlf=false -c core.eol=lf worktree add --detach NEW_DIRECTORY REVIEWED_SHA`.
Use the actual reviewed SHA and a new directory, then run the recipe there. Do not
normalize an old receipt or change a source pin to accept checkout conversion.

Run the recipe in a fresh dedicated PowerShell session and close that session
when finished. It supplies a private per-run Git global configuration to child
processes and restores the original environment when the population finishes.
It does not edit the owner's global Git config. Fixture-local overrides remain
possible so the required CRLF negative controls can still exercise their defect.
Before importing the byte-check helper it compares that helper's raw Git blob;
then the existing read-only helper scans all tracked regular files before and
after execution. This full-worktree check requires those files to be materialized;
a sparse input-only checkout does not establish that particular raw-tree claim.
The helper's hosted-only privilege-changing entry point is never invoked here.

## Windows PowerShell: full run with before/after OS-temp listings

The OS-temp snapshot is taken **before** rebinding temporary variables. The
runner's children then receive their own confined directories. Run other
scratch-producing work later so G-17 is attributable. This listing covers the
OS-temp root entries, exactly the filed gate; it does not prove the absence of
every possible write elsewhere on the machine.

```powershell
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$reviewed = Read-Host 'Full reviewed candidate SHA'
if ((git rev-parse HEAD).Trim() -ne $reviewed) { throw 'Wrong checkout' }
if (git status --porcelain) { throw 'Use a clean candidate checkout' }
$parent = Read-Host 'Qualification evidence parent outside the checkout'
$run = Join-Path $parent ('r0028-full-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $run | Out-Null
$gitNames = @('GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM', 'GIT_CONFIG_COUNT', 'GIT_CONFIG_PARAMETERS')
$savedGit = @{}
foreach ($name in $gitNames) { $savedGit[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
$gitPolicy = Join-Path $run 'qualification.gitconfig'
@('[core]', 'autocrlf = false', 'eol = lf') | Set-Content -Encoding ascii $gitPolicy
$env:GIT_CONFIG_GLOBAL = $gitPolicy
$env:GIT_CONFIG_NOSYSTEM = '1'
$env:GIT_CONFIG_COUNT = '0'
[Environment]::SetEnvironmentVariable('GIT_CONFIG_PARAMETERS', $null, 'Process')
if ((git config --get core.autocrlf).Trim() -ne 'false' -or
    (git config --get core.eol).Trim() -ne 'lf') {
  throw 'The dedicated checkout has a conflicting local Git policy; re-provision it'
}
$helper = 'tools/cp9/windows_qualification.py'
$expectedHelper = (git rev-parse ("{0}:{1}" -f $reviewed, $helper)).Trim()
if ($LASTEXITCODE -ne 0) { throw 'Missing committed byte-check helper' }
$actualHelper = (git hash-object --no-filters -- $helper).Trim()
if ($LASTEXITCODE -ne 0 -or $actualHelper -ne $expectedHelper) {
  throw 'Byte-check helper does not match the reviewed commit'
}
$byteScan = @'
import json, sys
from pathlib import Path
from tools.cp9.windows_qualification import verify_worktree_bytes
r = verify_worktree_bytes(Path.cwd(), revision=sys.argv[1], phase=sys.argv[2])
Path(sys.argv[3]).write_bytes((json.dumps(r, indent=2) + '\n').encode('utf-8'))
raise SystemExit(0 if r['status'] == 'verified' else 1)
'@
python -B -c $byteScan $reviewed 'before-run' (Join-Path $run 'source-bytes-before.json')
if ($LASTEXITCODE -ne 0) { throw 'Canonical source bytes not established; no population credit' }
$systemTemp = [IO.Path]::GetTempPath()
function Save-TempSnapshot($destination) {
  @(Get-ChildItem -Force -LiteralPath $systemTemp |
    Sort-Object Name | Select-Object Name, Mode, Length, LastWriteTimeUtc) |
    ConvertTo-Json -Depth 3 | Set-Content -Encoding utf8 $destination
}
Save-TempSnapshot (Join-Path $run 'os-temp-before.json')
$before = @(Get-ChildItem -Force -LiteralPath $systemTemp | ForEach-Object Name)
$saved = @{TMP=$env:TMP; TEMP=$env:TEMP; TMPDIR=$env:TMPDIR}
$driverTemp = Join-Path $run 'driver-temp'
New-Item -ItemType Directory $driverTemp | Out-Null
$env:TMP=$driverTemp; $env:TEMP=$driverTemp; $env:TMPDIR=$driverTemp
$env:PYTHONUTF8='1'; $env:PYTHONDONTWRITEBYTECODE='1'
git rev-parse HEAD 'HEAD^{tree}' | Set-Content (Join-Path $run 'source.txt')
python --version
node --version
$runnerExit = $null
$byteScanExit = $null
try {
  python tools/cp9/run_native_regressions.py --output (Join-Path $run 'full') 2>&1 |
    Tee-Object -FilePath (Join-Path $run 'console.log')
  $runnerExit = $LASTEXITCODE
} finally {
  python -B -c $byteScan $reviewed 'after-run' (Join-Path $run 'source-bytes-after.json')
  $byteScanExit = $LASTEXITCODE
  Save-TempSnapshot (Join-Path $run 'os-temp-after.json')
  $after = @(Get-ChildItem -Force -LiteralPath $systemTemp | ForEach-Object Name)
  Compare-Object $before $after | ConvertTo-Json -Depth 3 |
    Set-Content -Encoding utf8 (Join-Path $run 'os-temp-delta.json')
  $env:TMP=$saved.TMP; $env:TEMP=$saved.TEMP; $env:TMPDIR=$saved.TMPDIR
  git status --porcelain | Set-Content (Join-Path $run 'status-after.txt')
  foreach ($name in $gitNames) { [Environment]::SetEnvironmentVariable($name, $savedGit[$name], 'Process') }
}
"Runner exit: $runnerExit"
$receipt = Join-Path $run 'full/results.json'
if (!(Test-Path $receipt)) { throw 'Incomplete attempt: no receipt' }
$r = Get-Content -Raw $receipt | ConvertFrom-Json
"VERDICT $($r.verdict); commands=$($r.commands.Count); sourceUnchanged=$($r.sourceUnchanged)"
Get-FileHash -Algorithm SHA256 $receipt,
  (Join-Path $run 'console.log'), (Join-Path $run 'os-temp-before.json'),
  (Join-Path $run 'os-temp-after.json'), (Join-Path $run 'os-temp-delta.json')
if ($runnerExit -notin @(0,3) -or $r.commands.Count -ne 92 -or
    $r.setupErrors.Count -ne 0 -or !$r.sourceUnchanged -or $byteScanExit -ne 0) {
  throw 'Full qualification not established; inspect the retained evidence'
}
```

Inspect each addition/removal in the delta, preserving its attribution. **No new
OS-temp entries** is the accepting observation. Do not turn unrelated activity,
an unreadable listing or a failed final snapshot into that observation. If the
machine was not quiescent and attribution is unclear, repeat G-17 with the full
run in a fresh parent. Never delete an unknown entry to make the comparison pass.

## Linux equivalent

The following Bash/Python recipe captures the original OS-temp root before setting
the temporary variables. It retains all root entries, including dot entries,
and preserves the runner exit independently of the logging step. Use Node 24.14.0
on PATH and choose a disk-backed evidence parent when RAM-backed storage is a
constraint. It retains the demonstrated loopback-proxy correction and removes
inherited Node options. Record those choices; keep the same population and
acceptance rules.

```bash
read -r -p 'Evidence parent outside the checkout: ' r0028_parent
r0028_run=$(mktemp -d --tmpdir="$r0028_parent" r0028-full.XXXXXXXX)
R0028_OUT_PARENT="$r0028_run" python -B - <<'PY'
import hashlib, json, os, subprocess, sys, tempfile
from pathlib import Path
out = Path(os.environ['R0028_OUT_PARENT']).resolve()
system_temp = Path(tempfile.gettempdir()).resolve()
def git(*args):
    return subprocess.check_output(['git', *args], text=True).strip()
if git('status', '--porcelain'):
    raise SystemExit('Use a clean reviewed candidate checkout')
def snapshot(name):
    rows = [{'name': p.name, 'size': p.lstat().st_size,
             'mtimeNs': p.lstat().st_mtime_ns} for p in sorted(system_temp.iterdir())]
    (out / name).write_text(json.dumps(rows, indent=2) + '\n')
    return {r['name'] for r in rows}
before = snapshot('os-temp-before.json')
source = {'head': git('rev-parse', 'HEAD'), 'tree': git('rev-parse', 'HEAD^{tree}')}
(out / 'source.json').write_text(json.dumps(source, indent=2) + '\n')
tmp = out / 'driver-temp'
tmp.mkdir()
env = dict(os.environ, TMP=str(tmp), TEMP=str(tmp), TMPDIR=str(tmp),
           PYTHONUTF8='1', PYTHONDONTWRITEBYTECODE='1', NODE_USE_ENV_PROXY='0')
env.pop('NODE_OPTIONS', None)
code = None
try:
    with (out / 'console.log').open('wb') as log:
        result = subprocess.run([sys.executable, 'tools/cp9/run_native_regressions.py',
                                 '--output', str(out / 'full')], env=env,
                                stdout=log, stderr=subprocess.STDOUT)
        code = result.returncode
finally:
    after = snapshot('os-temp-after.json')
    (out / 'os-temp-delta.json').write_text(json.dumps({
        'added': sorted(after-before), 'removed': sorted(before-after)}, indent=2) + '\n')
    (out / 'status-after.txt').write_text(git('status', '--porcelain') + '\n')
receipt = out / 'full/results.json'
if not receipt.exists():
    raise SystemExit('Incomplete attempt: no receipt')
r = json.loads(receipt.read_text())
print('VERDICT', r.get('verdict'), 'exit', code, 'commands', len(r.get('commands', [])))
print('sourceUnchanged', r.get('sourceUnchanged'), 'setupErrors', r.get('setupErrors'))
for f in [receipt, out/'console.log', out/'os-temp-before.json', out/'os-temp-after.json']:
    print(f.name, hashlib.sha256(f.read_bytes()).hexdigest())
if code not in (0, 3) or len(r.get('commands', [])) != 92 or r.get('setupErrors') or not r.get('sourceUnchanged'):
    raise SystemExit('Full qualification not established; inspect retained evidence')
raise SystemExit(code)
PY
```

Exit 3 carries the printed PWDF verdict; it is not plain PASS. Inspect the exact
debt, OS-temp delta and worktree status as above. Do not reuse an interrupted
directory. An unreadable snapshot is not an empty snapshot.

## Build, V1, review and hosted gates

In the same clean subject, or a disposable checkout with the same Git tree, run
`python tools/build_native.py` twice and record that the second writes nothing;
check that product/generated and V1 paths remain clean. Run
`python tools/verify_v1.py` (and its existing negative control for the hosted gate).
The ordinary qualification workflow owns the Pages-mode V1/pin checks. This task
does not repair that separately owned verifier or change a product byte.

Supply the exact candidate and receipts to an independent reviewer. The review
must check every active ledger entry and locator, census/exclusions, the original
date/fixture/pin repair classes, changed assertions and current instrument
behavior. An earlier review or a controller-only run cannot qualify changed bytes.
For the draft PR to main, read J1, J2+J3, J4 and J5 verdict strings and artifact
identities; read the separate Windows job as **six controllers only**. The owner
Windows full-population and the [G-12 browser campaign](R0028-g12-windows.md)
remain separate required observations.
