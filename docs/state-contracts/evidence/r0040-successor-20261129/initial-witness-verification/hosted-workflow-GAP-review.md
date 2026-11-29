# Independent source review — hosted process-control workflow

**Report state: FINAL**  
**Disposition: GAP-REVISE**  
**Scope: frozen lane-only workflow, inline runner and evidence custody**

Two bounded findings require correction: the configured artifact upload omits the exact workflow source under `source/.github/`, and the result classifier can accept a malformed terminal stream because it treats any earlier `OK` line as sufficient. The ordinary result, timeout, source-change and preflight-refusal paths passed the independent controls. No target process suite or hosted job was executed.

## Reviewer attestation and exact subjects

Reviewer: `/root/review_engineering`, GPT-6 Astra Pro, continuing non-author reviewer. Context reuse is **yes**; this is not a fresh conversation. I did not author or change the candidate, repository, GitHub state or controller, and did not consult another reviewer's private work. I read the frozen inputs, the existing qualification action pins, and read-only public files from the exact pinned upload action. The previous source and plan reviews remain unchanged.

The packet and all six input sizes/digests matched before probing and at completion. Proper YAML-block extraction, preserving blank lines, produced exactly the supplied 6,538-byte Python file; no transformed approximation was executed. The original packet, workflow and inline candidate are retained unchanged under the reviewer evidence directory.

| Subject | Bytes | SHA-256 |
| --- | ---: | --- |
| `hosted-workflow-review-packet.json` | 1612 | `722bcd4fa83cc3935f35e7730b598700e9691cc0442182dc7467ba90c6712292` |
| `hosted-workflow-source-v2.yml` | 9716 | `6fc4c47252f8037c89434443db36a2b7aea86e49a06bd4bcc9fb38b5dd513141` |
| `hosted-inline-source-v2.py` | 6538 | `b80c4c65ecca1938ca741a44445ca3590a3888f0923cd0421fd9ad1b20e02a25` |
| `hosted-route-plan.md` | 3101 | `f5489bdbfdd04d4d03c8d1b5931112cc7859a0927932201b33e493d2082388ed` |
| `hosted-route-plan-review.md` | 5869 | `b7fbf63f9cc7f7ba9a97998109ece1e6ae5c899eaac8daf2d43f50c98d382e01` |
| `test_pidfd_supervisor.py` | 13365 | `9a26b61600c01e7d348317a48fd2c044b2f91944fdf4fc317b9376499114dfce` |
| `pidfd-supervisor.py` | 35749 | `7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37` |

The reference `qualification.yml` still hashes to `8d47d703d9ffd2fabc0fc98aa81a0654ce5468b6bea8a2301406a69100aaf566`. Its existing action pins were the reference, not a new review subject.

## H1 — required workflow bytes are excluded from the uploaded artifact

**Priority: P1. Category: workflow artifact custody.**

### Evidence and rule

Workflow lines 96–104 copy all three source files while preserving repository paths. The workflow itself therefore becomes:

`source/.github/workflows/r0040-process-controls.yml`

The local manifest includes that file. However, the upload step at lines 180–188 uploads the directory through `actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02` without setting `include-hidden-files`.

I retrieved the exact action's primary source through read-only GitHub file access:

| Primary file | Exact Git blob SHA | Evidence |
| --- | --- | --- |
| `action.yml` | `2a0ecf19e8d0087dd2e5d1785dcf764811e79fae` | Its `include-hidden-files` input defaults to false. |
| `README.md` | `507f6e1091bc4f3ad1d49aea5410be8e59fe0455` | Its hidden-file rule includes files beneath dot-prefixed directories. |

Both files are at commit `ea165f8d65b6e75b540449e92b4886f43607fa02`: [action source](https://github.com/actions/upload-artifact/blob/ea165f8d65b6e75b540449e92b4886f43607fa02/action.yml) and [hidden-file documentation](https://github.com/actions/upload-artifact/blob/ea165f8d65b6e75b540449e92b4886f43607fa02/README.md#uploading-hidden-files). The retrieved identities and relevant semantics are retained in `upload-action-reference.json`.

The independent inline control produces a locally complete manifest containing the workflow file, then checks the actual upload configuration against this pinned default. That assertion fails. The resulting omission is a source-level inference from the exact action contract and generated path, not a claim that a hosted upload was executed.

The reviewed plan requires saving and independently receiving all three exact source files with a complete size/hash manifest. A successful upload can currently omit a required manifested member while still containing enough other files to satisfy `if-no-files-found: error`. An independent receiver cannot reconcile that artifact as complete.

### Minimal correction and falsification

Set `include-hidden-files: true` on this upload step, confined to the existing isolated evidence directory. That directory contains the explicitly generated evidence and reviewed source copies, rather than the entire checkout or runner home. A deliberate archive that preserves the same complete contents would also satisfy the rule, but is a larger change.

The discriminating control must verify that the configured artifact selection includes the exact workflow member and any produced dot-prefixed evidence represented by the manifest. Keep the original omission case as RED. The actual later received archive must contain every manifested member with matching byte count and digest; local manifest generation alone does not prove delivery.

## H2 — an earlier OK line can falsely classify a contradictory terminal as PASS

**Priority: P2. Category: result classification.**

### Evidence and rule

Inline lines 77–88, corresponding to workflow lines 124–135, use a first matching `Ran … tests` summary and `re.search(r'^OK$', text, re.M)`. The latter accepts an `OK` line anywhere in stderr; it does not require a final consistent unittest terminal.

An independent mocked subprocess returned exit zero with an ordinary five-case summary followed by this terminal suffix:

```text
Ran 5 tests in 1.250s

OK
FAILED (failures=1)
```

The exact inline runner wrote a receipt with `verdict: PASS`, `testMethods: 5`, `testExitCode: 0`, `sourceUnchanged: true`, `failures: []`, and exited zero. The original stderr and that receipt are retained. This is a controlled malformed-log probe; no real process-control run is claimed to have produced this contradiction.

The approved plan requires final OK for positive evidence and INCOMPLETE for malformed or missing terminal evidence. A prior OK cannot establish that condition when a later terminal contradicts it. Independent artifact reception remains necessary, but does not excuse the workflow emitting an internally inconsistent positive receipt.

### Minimal correction and falsification

Recognize a single coherent terminal summary/status at the end of the captured stream, permitting ordinary trailing whitespace only. Require the five-case count, zero exit and final OK together, and refuse contradictory or multiple terminal summaries. Keep the existing skip/expected-failure rejection and timeout precedence.

Retain the exact contradictory-stream control as RED on this candidate and require it to become INCOMPLETE with a nonzero wrapper exit. The ordinary five-case OK counterpart must remain PASS, a complete five-case nonzero failure must remain FAIL, and timeout or absent terminal evidence must remain INCOMPLETE with the original streams preserved.

## Supported boundaries and controls

The independent runner executes the exact extracted Python in an isolated checkout-shaped directory. Both `subprocess.check_output` and `subprocess.run` are mocked, and `Popen` is a hard tripwire that rejects any real subprocess attempt. No actual Git command, process suite, child fixture, browser, socket or hosted action was invoked by the probe. Namespace/platform values in these receipts are explicitly synthetic.

Actual control outcome: **10 tests, 8 PASS / 2 FAIL**, exit 1. One failing control is a source/configuration assertion about the pinned artifact action; the other executes the malformed-result classification path in the exact inline source.

| Controlled boundary | Observed behavior |
| --- | --- |
| Complete five-case zero-exit OK | PASS, wrapper exit 0 |
| Complete five-case nonzero failure | FAIL, wrapper exit 1 |
| Skip marker | INCOMPLETE, wrapper exit 1 |
| Missing terminal summary | INCOMPLETE, wrapper exit 1 |
| Outer timeout | INCOMPLETE; exact partial stdout/stderr retained; `cleanupEstablished: false`; no invented test exit code |
| Wrong checkout HEAD | No mocked target call; INCOMPLETE |
| Git blob differs from called source | No mocked target call; INCOMPLETE |
| Source changes after the mocked test | INCOMPLETE; original source copy retained and changed identity reported |
| Earlier OK followed by contradictory FAILED | Incorrect PASS; H2 |
| Manifested workflow under `.github` with default upload selection | Required member excluded by the pinned selection rule; H1 |

For every generated manifest, the probe read back each local member and checked its recorded byte count and digest. It also checked exact stream preservation, invocation metadata before the simulated target call, the 55-second timeout argument, and the still-absent external controls directory at that call. These checks prove local runner behavior under mocks, not actual upload or Linux process behavior.

Static review supports the remaining confinement: exact successor-branch push trigger, `contents: read`, disabled credential persistence, only the three intended sparse paths, current pinned checkout/setup-Python/upload actions, Ubuntu 24.04 and Python 3.11, no package/browser installation, no deployment/ref/comment operation, and a separate lane-only workflow. The job timeout is 20 minutes; checkout/setup/test/upload step bounds are 5/5/3/5 minutes. Upload uses `always()`, an explicit missing-files error and 14-day retention. The workflow itself does not edit the qualification workflow, ledger or suite exclusion. Those properties do not repair H1 or H2.

## Retained evidence and reproduction

Evidence directory:

`/workspace/scratch/03904059ffe0/receiving/root-live-initial-control/hosted-independent-probes`

It contains the untouched rejected workflow and supplied inline source, the exact extracted `actual-heredoc.py`, original review packet, independent probe, public pinned-action reference metadata, raw streams, and generated scenario receipts/manifests/source copies. The scenario run is `runs/review-7hvqaeq6`. In particular, `contradictory-terminal` retains the false-positive receipt and raw terminal, and `artifact-selection-source-observation.json` records the manifested file excluded by the pinned default.

| Evidence member | SHA-256 |
| --- | --- |
| `independent_inline_probe.py` | `f5efced3114471f1254647fe10306bf9c30def8e93bf3a953af429cebd5cd0f0` |
| `probes.stdout` | `47e6ae765dd757b2ca632b0376243d2677466c5b389523fbcbda4bb8df25db92` |
| `probes.stderr` | `da808e9c00f7b3b322539525c8904b24856791906ddad39efdabe770d300a890` |
| `upload-action-reference.json` | `aef9fa536fd197ea57c304abd16d250596d27b9005479a2858a42a19194142d5` |

From `/workspace/scratch/03904059ffe0`, run only the isolated mocked probe:

```sh
python3 -B receiving/root-live-initial-control/hosted-independent-probes/independent_inline_probe.py
```

It creates a new run directory and is expected to return the two documented assertion failures against this frozen candidate. `verified-inputs.json` records packet/extraction checks. `final-verification.json` records the final six-input recheck and hashes of the retained scenario files.

The local real five-case result remains 4 PASS / 1 FAIL from its separate preserved receipt. This review grants no hosted/runtime qualification, source-gate or cumulative-union acceptance, human/native/physical/product result, readiness or closure authority. Return the two source findings to root for correction and narrow re-review before publication.
