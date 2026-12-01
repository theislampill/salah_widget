# First full Windows attempts: retained failures at controller a329

**Neither attempt qualified the full Windows population.** The baseline subject
`f40a6f1cc7d9c837aed1b55abfd15e1398bbaca5` finished with **FAIL, exit 1,
14 failed commands**. The candidate subject
`a329a04c91db155ad3844cd88e6d4fe2f80b254a` finished with **FAIL, exit 1,
9 failed commands**. Both completed the exact 91-command plan with ordinary
integer process exits. This execution completeness does not turn an incomplete
output protocol or a failed assertion into a pass.

These are the first full-worktree attempts in
[workflow run 46708916438](https://github.com/theislampill/salah_widget/actions/runs/46708916438),
attempt 1, on 2026-12-01. The workflow controller was a329 on both jobs. They are
distinct from the earlier six-suite observations and from the owner's Windows 11
execution. The retained image is `win25-vs2026`, version `20261123.321.1`, reporting
`Windows-10-10.0.26100-SP0`, Python `3.11.9`, and Node `v24.14.0`. Its own scope
identifies disposable hosted Windows Server, not Windows 11.

## Actual outcomes and retained scope

| Observation | Baseline f40 | Candidate a329 |
| --- | --- | --- |
| Job | [142862671049](https://github.com/theislampill/salah_widget/actions/runs/46708916438/job/142862671049) | [142862671635](https://github.com/theislampill/salah_widget/actions/runs/46708916438/job/142862671635) |
| Subject tree | `f4b0f570d56495c6be96347b5b9a68f5df230aad` | `ed1cf50ebbcd4da95fab780ffc2428f629bf7925` |
| Aggregate / process exit | `FAIL` / `1` | `FAIL` / `1` |
| Exact plan and normal terminal executions | 91 / 91 | 91 / 91 |
| Command rows | 74 `PASS`, 3 `PASS_WITH_DECLARED_FAILURES`, 14 `FAIL` | 78 `PASS`, 4 `PASS_WITH_DECLARED_FAILURES`, 9 `FAIL` |
| Active ledger entries / observed declarations | 13 / 11 | 13 / 13 |
| Expected comparison | False: the five owner-failed commands plus nine additional failures | False: nine failures instead of exactly declared outcomes |
| Source report | Git working overlay empty; `sourceUnchanged: true` | Git working overlay empty; `sourceUnchanged: true` |
| Qualification | False | False |

Both environments record a detached Git worktree with a `.git` **file**, a
separate Git directory under the control checkout's worktree administration,
and its common Git directory. Both record Developer Mode disabled and
`SeCreateSymbolicLinkPrivilege` removed from the process token. On the same
volume as the receipt, Python file and directory symlink probes both returned
WinError 1314; Node file and directory probes both returned `EPERM`. Ordinary
file write/readback and directory creation succeeded. These are actual
capability observations, not an assumed lack of privilege.

The baseline's failed set is exactly the candidate's nine below plus
`r0009-date-mutations`, `py-test_regression_ledger`, `vendor-scientific`,
`py-test_r0028_outcome_model`, and `py-test_r0028_scientific_binding`. This baseline
therefore did **not** reproduce only the owner's expected five-command failure
set. Its negative expectation did not match and must not be described as a
successful expected-negative qualification.

In the candidate, four of those five commands are `PASS` / exit 0.
`vendor-scientific` is `PASS_WITH_DECLARED_FAILURES` / exit 1 with exactly L13
(the retained JS exact-bit assertion) and L14 (the documented symlink-unavailable
Python skip). Its bound scientific journal has the child exit vector `[0, 1, 0]`,
complete evidence, and SHA-256
`21ad69b50ea34bf410eebcb564f59c33e15a709c50ae5c7c9852a06f058268da`.
The outer journal path, digest, invocation, and three child human-log digests
were independently checked. The baseline's scientific vector is `[0, 7, 0]`;
its outer scientific output evidence remains incomplete and unqualified.

The candidate's six controller suites passed **61 + 52 + 128 + 42 + 44 + 3 =
330 started tests**, each with exit 0. Its 91 outer launches and three scientific
children have verified launch-preparation records, required roles, matching
identities/types/recorded file hashes, and **1,040 path observations with
`existsAtLaunch: true`**. These are bounded positive observations inside a failed
full run. They are not a replacement for the full-population verdict. The
[candidate independent readback](windows-full-candidate-a329-independent-readback.json)
retains all 91 state/exit rows, the five named outcomes, controller counts, and
launch-role checks.

## Nine additional failed commands: facts and causal limits

All nine rows below are candidate `FAIL` / exit 1 and also failed in the
baseline. Log names in this table are exact members beneath
`artifact/receipt with spaces/` in each archive. Failure callbacks and their full
tracebacks are additionally retained in `results.json`. Hash abbreviations in
the table are expanded in the
[candidate checkout-byte evidence](windows-full-candidate-a329-checkout-byte-evidence.json).

| Command | Observed failure | Source diagnosis and strength of evidence | Retained member pointer |
| --- | --- | --- | --- |
| `native-test-glob` | 6 unexpected failures: five closure-index controls and the admitted V1 inclusion-evidence configuration check; 1,474 pass, 1 skip, 4 TODO. | **Direct hash proof** for `_config.yml`: the computed hosted hash `36bea6bc…eedbd7` is the exact LF-to-CRLF transform of the pinned Git hash `e11bdd3d…506a24`. **Source-boundary inference** for the five closure controls: their direct reader searches for `\n## <heading>\n`; the two required headings exist in Git LF bytes and disappear after the calculated conversion. The indirectly read `CLOSURE_INDEX.md` itself was not retained or hashed by this command. Its test script's prelaunch hash does directly match the CRLF transform. These controls mutate strings, not the subject document. | `native-test-glob.log`; `results.json` command setup hashes |
| `r0017-cloud-visibility` | 20 failures: 15 fail the cloud fixture boundary assertion and 5 report `owned helper boundary must exist`; 19 cases pass. | **Source-boundary inference:** direct reads of `tests/smoke.html` use LF-only helper delimiters, including `\n}\nfunction finalize` and `\n}\n`. Those delimiters are present in Git LF bytes and absent after calculated CRLF conversion. The failing path has no filesystem writer; its mutations are in-memory strings. The test script's prelaunch hash directly proves conversion of the script, but the indirectly read smoke helper's actual hash was not retained. | `r0017-cloud-visibility.log`; `results.json` setup for this command |
| `r0022-baseline-balance` | The frozen pre-cache compositor identity case fails; 36 cases pass. | **Direct hash proof:** the reader hashes the actual subject's `tests/fixtures/moon-detail-pre-cache.mjs`. Observed `37001fc9…99be36` equals the exact LF-to-CRLF transform of pinned/Git `3cfa1498…c5cba0`. No fixture writer occurs on this read path. The pin correctly rejected changed bytes. | `r0022-baseline-balance.log` |
| `real-sky-moon-projection-cache` | A top-level assertion fails before the compositor comparisons; one failed Node test and incomplete output evidence are retained. | **Direct hash proof:** the same fixture and the same `3cfa1498…c5cba0` versus `37001fc9…99be36` mismatch are read directly relative to the subject test file. This is the frozen fixture's transformed checkout bytes; no copy/text writer on this path is needed to explain the mismatch. Ordinary process exit does not establish complete test evidence. | `real-sky-moon-projection-cache.log` |
| `py-real-sky-generator_atomicity_test` | 2 of 12 tests fail because `moon/BUILD.json` changes in addition to `GENERATED.json`. | **Direct nearby byte evidence plus source inference for the failed fixture:** all 12 retained moon-build-guard copies of `tools/compact_receivers.py` equal the Git LF-to-CRLF transform (`0d4d571f…f9255` to `7624c209…15f61`), and retained BUILD records name the transformed helper hash. The real builder hashes those helper bytes into BUILD; atomicity's input copier preserves raw bytes. Its own failing temporary trees were deleted, so this archive does not claim to have recovered their regenerated BUILD bytes or an exact per-field delta. | `py-real-sky-generator_atomicity_test.log`; `tmp/c-cecf4bcae357/salah-moon-build-guard-*/tools/compact_receivers.py` and retained `moon/BUILD.json` files |
| `py-test_installer_preview_normal_profile` | 1 of 11 tests errors at the pinned loader: `Pinned dependency differs` for the actual subject's `tests/install-entry-driver-diagnostic.py`. | **Observed guard refusal; checkout-source inference:** the loader checks exact raw length and SHA before import. The immutable Git file equals the 57,115-byte pin, while calculated CRLF bytes would fail it. Neither that actual dependency nor its actual bad digest was captured, so the general checkout-conversion evidence cannot be promoted into direct per-file hash proof here. | `py-test_installer_preview_normal_profile.log` |
| `py-test_r0007_native_request` | The additional failure is `test_pair_css_receiving_contract`: a synthetic fixture's `config.js` differs from its committed bytes. The other reported error is already-declared **L12**, WinError 1314. | **Fixture-local source diagnosis, not a bad product config pin:** the pair-control writes synthetic source with `Path.write_text`, then commits it in a new Git repository without inherited `.gitattributes`; Windows text translation and Git clean conversion can disagree. The real root `config.js` prelaunch hash matches canonical Git LF bytes. The deleted synthetic file was not recovered, so its exact bytes are inferred from the writer/commit/guard sequence. L12 remains declared and unchanged. | `py-test_r0007_native_request.log`; `results.json` root `config.js` setup hash |
| `py-test_r0007_public_delivery` | 2 of 23 tests error: merged authority identities differ, and the frontier request's probe/case/font identities are rejected before the intended launch loop. | **Direct retained-byte and Git-object proof:** copied probe, cases, and font observer are exact CRLF transforms, while the retained fixture's HEAD blobs are the original LF bytes. The request pins the font observer's LF hash `9b5adb0d…f867c0`; its copied observer has CRLF hash `5a4449e5…892194`. These fixture files are written from the actual checkout bytes using byte writers, so the copy preserves an already changed input. This is distinct from native-request's text-mode synthetic writer. | `tmp/c-040e5c89fd4f/r0007-public-pure-y4ahj6uz/git-objects/`; the sibling `frontier-request.json`; `py-test_r0007_public_delivery.log` |
| `py-test_verify_v1_pages` | 9 of 21 tests fail at the configuration review lookup or its expected diagnostic; 12 pass. | **Direct hash proof:** `_config.yml` is copied with `shutil.copy2`, which preserves the changed checkout bytes. All nine failures expose the CRLF hash `36bea6bc…eedbd7` instead of the reviewed LF hash `e11bdd3d…506a24`; this matches the native V1 check above. The review pin was not changed. | `py-test_verify_v1_pages.log` |

The
[public-fixture Git readback](windows-full-candidate-a329-public-git-readback.json)
records the three complete working-file/Git-blob hash pairs and request hashes.
It reads the retained local Git objects; it executes no test or browser.

For both subjects, the recorded runner, population manifest, and ledger raw
hashes equal the exact LF-to-CRLF transformations of their immutable Git blobs.
The candidate additionally records that equality for all five relevant Node
test scripts before child launch. Thus a clean Git status and unchanged source
identity did not prove canonical materialized bytes. The retained job logs do
not record a `core.autocrlf` setting; the measured evidence is the byte/hash
transformation, not a claim that the old configuration value was captured.

This readback neither relaxes a product pin nor treats CRLF as acceptable input
to an exact-byte contract. It does not attribute the owner's omitted 22 failure
blocks, reconstruct the original PR184 null-launch failures, or assign a new
cause to those earlier Windows 11 observations. Any subsequent canonical-byte
pipeline repair requires a separate run and receipt.

## Archive custody and completeness

| Failed attempt | Original GitHub artifact | Original ZIP bytes / SHA-256 | Retained original members / bytes |
| --- | --- | --- | --- |
| Baseline f40 | `15521669509` | 26,326,617 / `859776ba7c3982fbc2b6874e3598cc6128efa81cfe3777838376c6dae2329ad8` | 3,349 / 121,736,371 |
| Candidate a329 | `15524376751` | 42,161,594 / `bc3bd75a52c221f49d72bdfec31d6cfe34b5cdf9d7003f02b1fc0f55045f7e20` | 3,985 / 161,847,329 |

Every original ZIP member is retained beneath `artifact/` with its exact
uncompressed bytes, including retained debug fixtures, runtime channels,
diagnostics, local Git objects, and dot-prefixed owner metadata. **No retained
artifact member was excluded.** `supporting/` holds raw downloaded metadata and
job logs, prior readbacks, checkout-byte calculations, and the inspection and
archive-construction scripts. The candidate job-log representation is the
decoded GitHub API content encoded as UTF-8, preserving the supplied CRLF and
BOM, as recorded by its `job-log-metadata.json`; no stronger original-wire-byte
claim is made. Transport-only split log chunks are not separate artifact members.

The tar.xz files were constructed outside the repository. Before copying them
here, every member was reopened and compared byte-for-byte with its source;
each original artifact member was also compared with its extracted copy. All
member lengths and SHA-256 values were checked, and both source ZIP hashes were
rechecked. Tar owner/mode/timestamp metadata is deterministic; content is never
normalized. The JSON indexes retain original ZIP member paths, lengths, CRCs,
hashes, compression types, timestamps, and external attributes.

- [Baseline archive](windows-full-baseline-f40-failed.tar.xz): **2,430,320 bytes**,
  SHA-256 `26ceb15b01cfa5bcb01aa345bb686626bd3592f7e1384fb46555f93a6d6697fa`;
  3,349 original members plus 31 supporting members.
  [Member index](windows-full-baseline-f40-failed-members.json) and
  [provenance](windows-full-baseline-f40-failed-provenance.json).
- [Candidate archive](windows-full-candidate-a329-failed.tar.xz): **2,598,504 bytes**,
  SHA-256 `ccdfb13c8baaaa481747746a2c97a207f169e2a9d013cac203f50fb5576664a3`;
  3,985 original members plus 7 supporting members.
  [Member index](windows-full-candidate-a329-failed-members.json) and
  [provenance](windows-full-candidate-a329-failed-provenance.json).

The adjacent candidate readback and checkout-byte JSON files are exact convenience
copies of their `supporting/` members. The later public Git readback is adjacent
derived evidence whose input files and Git objects are all present in the
candidate archive. The independently prepared baseline diagnosis remains intact
inside `supporting/checkout-byte-evidence.json` and
`supporting/independent-readback.json`; the additional archival readback is
`supporting/archive-independent-readback.json`.

Refs #89. No closure, acceptance promotion, or canonical Windows qualification
is asserted by this failed-attempt evidence.
