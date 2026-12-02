# Reading and reproducing the R0028 evidence

The implementation was frozen at `0024b26ddc7b4ff25829575faf303b19bfe89865`. Its canonical Linux receipt is `structured-head-v3-canonical/results.json`. It records `PASS_WITH_DECLARED_FAILURES (10)`, exit 3, over 91 commands with unchanged source and zero setup errors. The six registered evaluator controllers passed 237 tests, including six mutation harnesses covering 31 seeds. The final-head portable replay matched all ten required verdicts. The timing chain completed 91 comparable same-source direct executions and 24 alternating pairs, with unchanged source across all phases.

## Locating an observation

Use the archive paths below to follow the report to its primary evidence. The archive manifest lists the stored path, original absolute source path, byte length and SHA-256 of every file. Child receipts can contain absolute paths to source files, temporary worktrees, frozen code, subprocess logs and private runtime streams. Those strings identify the original execution; they survive unchanged in the archived bytes. To find a retained file, look it up in `archive-manifest.json` by `sourcePath` or use its archive-relative `path`. Historical temporary host paths need not exist on the reviewing machine. Command scratch directories, temporary symlinks, Git administration and Python cache files are excluded as listed in the manifest.

| Question | Evidence in the archive |
|---|---|
| Which revision, files and commands were exercised? | `root-evidence/structured-final-source-scope.json`, `structured-census.json`, `structured-head-v3-canonical/results.json` |
| Which rows and observed exits changed from the resolved baseline? | `structured-head-v3-canonical-summary.json` and `controls-evidence/structured-baseline-resolved.tsv` |
| Which exact fixture failures were consumed, and which additional failures remained independent? | `structured-native-fixture-evidence.json`, the raw runtime channels under `structured-head-v3-canonical/runtime/native-test-glob/`, and `node-evidence/ownership-actual-fixtures/` |
| Which controls killed which mutations? | `structured-mutation-inventory.json` for the frozen implementation, plus the focused receipts and historical evidence under `controls-evidence/`, `node-evidence/` and `python-evidence/` |
| How did the portable inputs behave on each revision? | `node-evidence/portable-final-head-comparison/final/comparison.json` binds the ten retained b4 verdicts to ten fresh 0024b26d commands. The separate b4-to-7cff history is in `node-evidence/portable-structured-comparison/`. |
| Which artifacts support the timing analysis? | `structured-head-comparison.json` contains all 91 rows, runtime groups and paired results. `structured-head-timing-metrics.json` gives the elapsed-time breakdown. `structured-head-v3.chain.json` records completion. Phase receipts and driver metadata are under `structured-head-v3-canonical`, `structured-head-v3-direct` and `structured-head-v3-pairs`. The method is in `controls-evidence/head-replay-methodology.md`. Only the canonical phase issues regression verdicts. |

### Earlier attempts

The b4 baseline used commit `b4b00265fca7aaa003653f5d97cbc3ad210b6df7`. Its full canonical receipt in `structured-baseline/results.json` issued FAIL after its original 91-command execution. `structured-baseline-environment-replay/results.json` records the four-command rerun after the documented environment and materialization corrections. For comparison, `controls-evidence/structured-baseline-resolved.json` selects 87 original rows and those four rerun rows, with a source receipt for every row. Its 86 passing rows and five rows with exact declarations form a per-command comparison. The union issued no aggregate verdict.

The first structured freeze, `7cff74c97f4efcbf2b86f4d5fe9c2ddc651334fd`, completed all 91 commands and issued FAIL in `structured-head-canonical/results.json`. Its one changed row led to the fixture-ownership repair.

The next attempt used the corrected freeze and stopped on insufficient output storage. Its last atomic `structured-head-v2-canonical/results.json` says RUNNING and contains 53 of 91 rows. Its missing 38 rows, absent final verdict and absent source-unchanged result are documented in `structured-head-v2-infrastructure-stop.json`. V2 issued no aggregate verdict and supplied no timing reference. The fresh v3 canonical run used a separate filesystem for output. See `replay-storage-and-attempt-dispositions.md` for the storage arrangement and `structured-head-v3.chain.json` for recorded phase transitions.

## Checking the bytes

Keep `archive-manifest.json` next to `raw-evidence.tar.gz`. The following read-only Python check streams the archive, verifies the manifest’s archive digest, checks every regular member’s name, size and SHA-256, and checks complete membership. It does not extract files or execute any archived program. For an independent cross-check, compare the canonical receipt and final portable comparison hashes below with the values in the published report. Matching the manifest establishes consistency with that copy of the manifest.

```python
import hashlib
import json
from pathlib import Path
import tarfile

manifest = json.loads(Path("archive-manifest.json").read_text(encoding="utf-8"))
archive = Path(manifest["archive"])
with archive.open("rb") as stream:
    actual_digest = hashlib.file_digest(stream, "sha256").hexdigest()
if actual_digest != manifest["archiveSha256"]:
    raise ValueError("Archive digest mismatch")

expected = {entry["path"]: entry for entry in manifest["files"]}
if len(expected) != len(manifest["files"]):
    raise ValueError("Duplicate file in manifest")
observed = set()
with tarfile.open(archive, "r|gz") as package:
    for member in package:
        if member.isdir():
            continue
        if not member.isfile() or member.name in observed or member.name not in expected:
            raise ValueError(f"Unexpected member {member.name}")
        entry = expected[member.name]
        with package.extractfile(member) as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        if member.size != entry["bytes"] or digest != entry["sha256"]:
            raise ValueError(f"Member mismatch {member.name}")
        observed.add(member.name)
if observed != set(expected):
    raise ValueError(f"Missing members {set(expected) - observed}")

canonical = expected["structured-head-v3-canonical/results.json"]["sha256"]
if canonical != "dace8f56e1c8687912ce0352bb40f7e5c7be0aa00256f52c5272dcf0bf27f3b8":
    raise ValueError("Canonical receipt digest mismatch")
portable = expected["node-evidence/portable-final-head-comparison/final/comparison.json"]["sha256"]
if portable != "88d20b3442c2bc09f36f1fe8f1c9390f5cb18874e00c49604e8c429e108a4629":
    raise ValueError("Final portable comparison digest mismatch")
print(f"Verified {len(observed)} files, the canonical receipt, and the final portable comparison")
```

## Reproducing the six controller runs

From a full `salah_widget` clone, import the retained frozen implementation before creating a fresh detached worktree and a separate, newly named receipt directory. The connected GitHub publication transport assigns its own commit identities. `frozen-implementation.bundle` retains the exact local commits used by these receipts, ending at `0024b26d` and requiring the already-published b4 parent. Its SHA-256 is `733cf3cc80e7e03e96dda26b7e816aac5a5d641428c6390de394358d3d8f6099`. Importing it below adds objects without moving a branch or writing FETCH_HEAD. The archived README is the pre-publication version; this top-level file includes the transport step. The example uses a POSIX shell, Python 3.11 or later, and Node on PATH. The recorded Linux replay used Python 3.12.14 and Node v24.22.3. Choose a temporary filesystem with room for the worktree, child outputs and receipts. The new parent directory keeps any existing checkout or receipt intact. The single `--select` invocation exercises the same six registered controllers together.

```bash
git bundle verify docs/state-contracts/evidence/R0028/structured-20261201/frozen-implementation.bundle
git fetch --no-tags --no-write-fetch-head   "$PWD/docs/state-contracts/evidence/R0028/structured-20261201/frozen-implementation.bundle"   refs/heads/pro/r0028-structured-evidence-local-freeze-20261201
repro_parent=$(mktemp -d)
git worktree add --detach "$repro_parent/source" 0024b26ddc7b4ff25829575faf303b19bfe89865
(
  cd "$repro_parent/source" || exit 1
  export PYTHONDONTWRITEBYTECODE=1 PYTHONUTF8=1 NODE_USE_ENV_PROXY=0
  python -B tools/cp9/run_native_regressions.py \
    --output "$repro_parent/controllers" \
    --select native-runner-contract py-test_regression_ledger \
      py-test_r0028_outcome_model py-test_r0028_unittest_outcomes \
      py-test_r0028_scientific_binding py-test_r0028_source_binding
)
```

Read `controllers/results.json` for the verdict, setup errors, host, counts and retained child evidence. The recorded passing counts for those controllers are respectively 46, 52, 91, 39, 6 and 3. Run the full default population in a different fresh output directory to compare a full-population verdict. Its historic Git objects, tracked evidence inputs and temporary-storage requirements are recorded in `controls-evidence/structured-baseline-report.md` and the replay methodology. The three symlink-conditional ledger entries depend on the actual host. The owner's Windows and hosted checks need receipts from those environments.
