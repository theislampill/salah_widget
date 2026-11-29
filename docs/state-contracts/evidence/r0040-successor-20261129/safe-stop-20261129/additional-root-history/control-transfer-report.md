# R0040 control transfer worker report

State is prepared for root registration and review. The checkout is
`pro/successor-r0040-20261129`, based on commit
`70c77f69191153cd6da2d63280936c67e8a1c3f6` and tree
`1e8080e1b3d8f212d50fc2e4827571af941b8ad1`. The two authored repository paths are:

| Path | SHA-256 |
| --- | --- |
| `tests/r0040-shared-received-controls.test.cjs` | `95515f2b2857be808e23e5cef0b8ab0163b58c4461a4e40042a2dde2dc6d8d89` |
| `docs/state-contracts/R0040-control-transfer.md` | `7b8a89a03e3537e80cbc33d394f79aad87b2c51e2fec79b23d40436f46c9d9ee` |

The 35 new fixtures import the actual shared `score` and `outputMode` and the
actual `analyseCadence` using fixed relative module paths. Their 17 score and
18 parser cases map to the historical discriminator families in the contract.
This count is reconstructed from the authored tests. The earlier reference to
22 unpublished fixtures provides no executable source or result evidence.
The test suite preserves R0040's inclusive 60 Hz cadence floor, inclusive
25 ms bracket caps and strict X11 greater-than-60 Hz selected-output floor.

## Custody and exact commands

- `git ls-tree 25495c2773ce1a0b96a061ca95bc3778f5818bad:docs/state-contracts/proposals/R0035-independent-controls`
  and per-member `git show 25495c2773ce1a0b96a061ca95bc3778f5818bad:docs/state-contracts/proposals/R0035-independent-controls/<member>`
  supplied the manifest, README, actual `R0035-independent-controls.sources.json`
  envelope and `TRANSFER-CHECK.json`. The shorthand `sources.json` lookup
  returned no path, resolved by reading the tree's full name.
- Python 3 extraction used strict `base64.b64decode(..., validate=True)`, path
  validation, `hashlib.sha256`, length assertions and byte-for-byte readback.
  All three manifest members matched, and all 11 embedded members matched
  their declared sizes and SHA-256 values (193,135 bytes). The scratch directory
  is `/workspace/scratch/03904059ffe0/receiving/r0040-control-transfer-5cvq6k_g`.
  Manifest SHA-256 is `f21ea6888e226bd73aae8cc7602303cae9d1c67552006a59a425193a3c782f08`.
  Source envelope SHA-256 is `7c0bdae3d389079539c2cab689b4c1305659c6a3c5b8dec42eaf2048850052b1`.
- `git show a0307055d71bdaf75dd0c2dab16bc7e4a550bcb0:docs/state-contracts/proposals/R0035-positive-bracket-gaps.patch.json`
  and the corresponding `R0035-unique-active-mode-crlf.patch.json` supplied
  both patch envelopes. The external bodies matched both the proposal hashes
  and the receiving pins. The source envelope uses unprefixed receiving
  filenames. The proposal envelopes themselves have `R0035-`-prefixed
  basenames, which was corrected in the extraction assertion after inspection.
- A single literal terminal-CR normalization of the initial wrapper recovered
  the exact revised wrapper (9,907 bytes). `git -C <scratch>/received-r0035 apply --reverse --check <scratch>/r0035-work/capture/unique-active-mode-crlf.patch`
  and the same command without `--check` both exited 0. The restored original
  wrapper matched 9,810 bytes and its pinned SHA-256. The projected manifest
  line matched its wrapper pin exactly. The repaired wrapper's `outputMode`
  bytes between function boundaries matched the canonical function.
- Thus 4 of the 6 externally declared bodies were independently hashed here.
  The exact full original and proposed `display-pilot.cjs` bodies were absent
  from the searched source paths and stay identified by the historical pins.
  Their patch bytes were verified. The two frozen `capture.cjs` bodies were in
  the envelope and verified on extraction. The frozen current cadence body's
  digest also matches `git show HEAD:tools/qa/r0040/capture.cjs | sha256sum`
  (`6a87a402aa7e3089552d7ee1e85ca979c2a7b950d0afaf54d54c21d2e0936f9e`).

The old endpoint 40/40 and parser 45/45 counts are historical attributed
results with original identities. Their programs were read as text. Neither
historical suite, its wrappers, the author controls nor the synthetic media
commands were run in this work unit. The historical receipt predictions and
count were kept distinct from new fixture results.

## Verification commands and results

- `node -v` returned `v24.22.3`.
- `env -u NODE_OPTIONS -u NODE_PATH node --test tests/r0040-shared-received-controls.test.cjs`
  exited 0 with 35 passing tests in the initial canonical run.
- `python3 run-canonical-mutations.py`, run from the extraction scratch
  directory, copied fixed dependencies from exact base `70c77f6` and the
  current new test file into a disposable directory. In each variant it ran
  `node --test --test-reporter=spec tests/r0040-shared-received-controls.test.cjs`
  with `NODE_OPTIONS` and `NODE_PATH` unset. The pristine baseline exited 0
  with 35 passing, and each single source mutation exited 1 with
  `ERR_ASSERTION` and the named expected failing test. Full logs remain in
  `mutation-logs/` beside the scratch script.
- `env -u NODE_OPTIONS -u NODE_PATH -u R0040_SHARED_INSTRUMENT node --test tests/r0040-shared-instrument.test.cjs tests/r0040-instruments.test.cjs tests/r0040-shared-received-controls.test.cjs`
  exited 0 with 55 passing, 0 failed and 0 skipped or TODO. The final focused
  log is `focused-tests.txt` in the extraction scratch directory.
- `git diff --exit-code -- tools/qa/r0040/shared-instrument.cjs tools/qa/r0040/native-cadence.cjs tools/qa/r0040/x11-output.cjs`
  exited 0. `git diff --no-index --check /dev/null <owned-file>` printed no
  diagnostics for either new file and exited 1 for each new-file diff. A
  separate Python 3 check confirmed existing local Markdown link targets,
  terminating newlines and no trailing whitespace in both owned files.

| Scratch mutation | Assertion failures |
| --- | ---: |
| Either native bracket optional, individually | 1 each |
| Any later post-window marker accepted | 1 |
| Either cap exclusive, individually | 1 each |
| Either cap omitted, individually | 1 each |
| Native marker chronology omitted | 3 |
| Floating-point subtraction replaces exact tick deltas | 1 |
| Exact native 60 Hz excluded | 1 |
| Nominal lower floor applied to either clock, individually | 1 each |
| Exact 60 Hz accepted by parser | 1 |
| Whitespace consumed after active token | 3 |
| Terminal CR normalization omitted | 5 |
| Active mode across two lines allowed | 1 |

The two explicit positive-gap comparisons in the scorer are also protected
by strict whole-stream validation. Reversed and zero-gap fixtures were kept
on the actual canonical path, and missing-bracket variants independently
prove required boundary samples. The tests do not claim that separately
removing a redundant comparison changes the canonical acceptance result.

## Remaining integration

Root owns `tests/regression-population.json`, the runner census, joined
verification, review and publication. These fixtures exercise synthetic clocks
and text. This work generated no native recording, physical-display evidence,
human evaluation, acceptance, build, commit, push or external comment.
