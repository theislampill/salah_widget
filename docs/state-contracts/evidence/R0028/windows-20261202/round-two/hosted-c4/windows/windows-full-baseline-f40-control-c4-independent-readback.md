# Independent readback: canonical f40 Windows baseline under c4

**The intended negative control is reproduced.** The actual subject verdict is
**FAIL / exit 1**, with exactly the five required failed commands, all 91 planned
commands executed, and all 91 processes reporting ordinary integer exits. Both
the retained comparator and this independent reader report `issues: []` and
`expectationMatched: true`. The baseline remains **unqualified**:
`subjectQualified: false`, `comparisonProcessExitCode: 1`. Matching its expected
failure does not turn its job or subject green.

This readback covers only baseline job
[142908277116](https://github.com/theislampill/salah_widget/actions/runs/46721622211/job/142908277116)
in workflow run
[46721622211](https://github.com/theislampill/salah_widget/actions/runs/46721622211),
attempt 1. The baseline-specific job-steps connector reported the full-population
step completed with `failure` and the artifact upload completed with `success`.
The complete observations are retained in `job-observations/`. No other job was
polled for this review.

## Source and host identity

| Field | Retained observation |
| --- | --- |
| Exact baseline subject | `f40a6f1cc7d9c837aed1b55abfd15e1398bbaca5` |
| Baseline tree | `f4b0f570d56495c6be96347b5b9a68f5df230aad` |
| Exact workflow controller | `c4a18fa5ff7d431742c7a6c2c37119bc0c3070ed` |
| Controller tree | `dc844961f68e668658b3782e824ec059a4b2f92d` |
| Host image | `win25-vs2026`, version `20261123.321.1` |
| Reported platform | `Windows-10-10.0.26100-SP0` |
| Runtimes | Python `3.11.9`, Node `v24.14.0` x64 |
| Scientific packages | NumPy `2.3.5`, SciPy `1.17.1` |
| Scope | Disposable hosted Windows Server, not the owner's Windows 11 machine |

The bound helper requires and records a detached subject worktree with a `.git`
file, a separate directory under `control/.git/worktrees/subject`, and the shared
`control/.git` common directory. The subject's Git working overlay is empty and
`sourceUnchanged` is true. The raw-byte checks below add evidence beyond those
Git status observations.

## Exact population and failure facts

The 91 command names and their order match the full source plan for the identical
f40 subject. The readback checks every state/exit pair and every human-log digest.
There are **81 PASS rows, 5 rows with declared outcomes, and 5 FAIL rows**. No
additional command failed. The runner finished normally after `1721.156` seconds;
`timedOut` is false and `consoleErrors` is empty.

| Required failed command | Actual exit / evidence | Bounded observation |
| --- | --- | --- |
| `r0009-date-mutations` | `1`; incomplete output; typed runtime failure | Actual `ENOENT` from `mkdtemp` beneath `receipt with spaces/tmp/r0009-date-mutations/date-mutations-XXXXXX`. The selected temporary parent was absent. |
| `py-test_regression_ledger` | `1`; 52 root tests started, 9 failed case/subtest callbacks; complete typed lifecycle | The named ledger and scientific controls fail. Root-test and subtest callback counts are distinct; the complete messages and traces are retained. |
| `vendor-scientific` | `1`; actual children `[0, 7, 0]`; outer output incomplete | Typed unhandled-rejection and uncaught-exception evidence names the Windows ESM-loader refusal for protocol `d:`. The vendor suite does not receive partial L13/L14 declaration credit. |
| `py-test_r0028_outcome_model` | `1`; 126 root tests started, 7 failed callbacks; complete typed lifecycle | Four mutation-site controls stop at fixture/harness guards, two scientific interruption controls fail, and the channel-scope reporter control exits 7. Each actual failure remains separately named. |
| `py-test_r0028_scientific_binding` | `1`; 33 root tests started, 28 failed callbacks; complete typed lifecycle | Scientific producer, binding, and inventory controls fail. Several actual vectors are `[0, 7, 0]`; this review does not assign that cause to every callback. |

The complete per-command facts are in the independent readback JSON, also
retained as archive member `supporting/independent-readback.json`.
All five failed rows' full output and ledger records are in archive member
`supporting/failed-command-details.json`. Their source logs and
runtime channels remain in the complete artifact under `receipt with spaces/`.
Ordinary process exits do not make the two incomplete outer output protocols
complete.

The unchanged ledger blob is
`914d03fd9f32edec4184e8e2a1fdd2ea3721279f`, with canonical raw SHA-256
`6e952b6b73be6589a8e8433b82420a67666ec11abd4dd159292894a68b34d968`.
All **13 entries remain active**. Exactly **11 declarations** belong to commands
outside the failed baseline five: L01, L02, L03, L04, L08, L09, L10, L12, L15,
L16, and L17. Every declaration's command, case, kind, and exit were checked;
none of the five failed commands received partial declaration credit.

The previous first full attempt's nine extra failed commands now each have
their required outcomes on the same f40 subject:

| Previous extra failure | Current baseline state / exit |
| --- | --- |
| `native-test-glob` | `PASS_WITH_DECLARED_FAILURES` / `0` |
| `r0017-cloud-visibility` | `PASS` / `0` |
| `r0022-baseline-balance` | `PASS` / `0` |
| `real-sky-moon-projection-cache` | `PASS` / `0` |
| `py-real-sky-generator_atomicity_test` | `PASS` / `0` |
| `py-test_installer_preview_normal_profile` | `PASS` / `0` |
| `py-test_r0007_native_request` | `PASS_WITH_DECLARED_FAILURES` / `1`, exactly L12 |
| `py-test_r0007_public_delivery` | `PASS` / `0` |
| `py-test_verify_v1_pages` | `PASS` / `0` |

The native-request symlink failure remains the existing L12 obligation. This
comparison does not modify the ledger or treat that declared failure as a new
defect.

## Canonical byte and capability checks

Both the control repository and subject worktree record **global and effective**
`core.autocrlf=false` and `core.eol=lf`, with verified policy and no issues.
The subject's before-launch and after-population scans both completed with no
mismatches or errors. Each covered **18,297 regular files / 2,279,170,702 bytes**.
Both inventory digests are:

`9e3d1da9c1873d2ab9955748352c97b6a74c8dc4f7bc72011ddda98afabf5475`

That digest was independently reproduced from the immutable f40 Git tree's
ordered paths, modes, blob IDs, and sizes using the documented inventory-row
encoding. The independent expected rows are retained in archive member
`supporting/expected-source-byte-inventory.json`.
Thus the two scans match canonical Git bytes as well as matching each other.

The control helper scan covers exactly the Python and PowerShell launch helpers,
two files totaling 46,168 bytes. It matches the independently derived c4 helper
inventory digest:

`5a08d4ae3154b42b210eea90c6a29d72ebdebe5c886ad386002ed30495029f25`

The recorded executed Python helper SHA-256 is
`dd7820afa8c4b7c1ca3aa789122792d69bb6f01b3540f35cf38097dd9561505c`,
equal to the immutable c4 blob. The PowerShell helper's raw SHA-256 is
`9ec777753e10deca1a6f40100b5e853906feb5dca249540755372b79b9e33f13`;
its blob is included in the two-file inventory. Complete expectations are in
archive member `supporting/expected-control-byte-inventory.json`.

Developer Mode is disabled and the process token no longer has the symlink
privilege. Four concrete probes on the receipt volume fail as required:
Python file and directory probes return WinError 1314; Node file and directory
probes return `EPERM`. Ordinary file write/readback and directory creation pass.
The retained ordinary file's bytes also match the recorded digest. The subject
runner independently records `symlink-unavailable: true`.

## Artifact and review custody

- Original GitHub artifact: **15531087148**.
- ZIP: **26,288,437 bytes**, SHA-256
  `e74d83c064a239d08b3ff55817fdd94769ae6c22e7bdabc879e813338a85be5a`.
- Complete artifact: **3,355 files / 121,377,902 uncompressed bytes**, with no
  excluded members. The ZIP hash matches GitHub's metadata; extraction rejects
  traversal, duplicate names, and symlinks and compares every extracted file
  byte-for-byte with its ZIP member.
- Native result SHA-256:
  `5bcdf9f18b8492bee8171f0d2606fec001c23be9d5cb7fda2c9e12c338ad81ba`.
- Complete decoded job log: **795,631 UTF-8 bytes**, SHA-256
  `a637f059158f578e7107021ee22a809cac3bcee6b74841f3e5e6d34162965b94`.
  The supplied BOM and all 945 CRLF pairs are preserved. This is the connector's
  complete decoded text re-encoded as UTF-8, not a claim about original wire
  encoding.

The ZIP, raw log, metadata, all step observations, complete member index,
immutable expectations, and reader script are retained together outside the
repository. The complete repackaged archive is
`windows-full-baseline-f40-control-c4.tar.xz`; its external `-members.json` and
`-provenance.json` files supply the archive digest and full custody verification.

No test children were run for this review. No repository source was edited or
published. This baseline-only readback makes no candidate, native rendering,
owner Windows 11, historical omitted-failure, closure, or acceptance claim.
