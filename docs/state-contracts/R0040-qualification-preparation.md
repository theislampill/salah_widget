# R0040 — qualification preparation and retained failures

**Source and environment countermeasures only. Refs #145.** Exact final-candidate review and job verdicts are recorded in [draft PR191](https://github.com/theislampill/salah_widget/pull/191) after execution. No native, owner, delivery or closure claim follows from this record.

The [machine-readable history](evidence/R0040/round8/qualification-remediation-history.json) preserves the failed local and hosted checkpoints and their raw receipt hashes. Local `ef4fc4fd199a72b6d1c005662ac20c48f0b6f708` and published `97c17add3ea395548de365fbc9f3313bd54775bd` have identical tree `418090537edb7b919724b648b84e176819013bd0`, but they are different commits. A test run is attributed to the commit it actually observed. Tree equality does not rewrite that provenance.

| Observed failure | First actionable cause | Countermeasure and limit |
|---|---|---|
| Local full population FAIL; Moon quality and R0007/R0037 receipt tests fail | A sparse checkout omitted tracked runtime evidence, including binary inputs reached through JSON references. Explicit manifest-input checks alone did not expose this transitive gap. | Restore the entire tracked corpus:17,026 missing paths/1,912,735,072 logical bytes became zero missing tracked paths, with unchanged commit/tree and clean worktree. This is a systemic input-restoration measure, not another short receipt allowlist. |
| Local ledger mutation control: `glob-pin-ignored survived` | The local process omitted the workflow's no-bytecode startup setting, permitting stale module cache reuse. | Run with `PYTHONDONTWRITEBYTECODE=1` and `PYTHONUTF8=1`; unchanged ledger controls20/20 PASS. Keep `NODE_USE_ENV_PROXY=0` for loopback regressions. No ledger or guard assertion changes. |
| Local registered R0022 aureole command INCOMPLETE at180 seconds | The command completed89/89 in343.364 seconds in a separate extended diagnostic; the same-tree hosted run completed89/89 in162.915 seconds. Source is unchanged; cost is host-sensitive. | Preserve all89 cases/assertions and partition independent command populations. The extended diagnostic and any unsuccessful partition are never counted as a registered PASS. Exact partition receipts and final whole-population results remain separately bound. |
| Hosted suites FAIL in four R0040 media-dependent groups | Ubuntu24 runner lacked `ffmpeg`. Two Python suites failed setup,20 research-pack tests failed hooks, and two of117 source controls failed their real recorder path. | Add an explicit prerequisite setup stage through a SHA-pinned action, before population execution. Keep all required media controls and the expected-failure ledger. Missing tools remain a failed prerequisite; no skips or declared-failure additions. |
| Earlier native-glob INCOMPLETE at600 seconds | The original72-file main glob plus new R0040 instruments exceeded its existing bound; the main-member timing control itself had missing-input failures. | Keep the exact72-member glob and600-second bound. Register new source/research instruments in separately bounded groups. This was a command bound, not a global runner timeout. |

## Media prerequisite boundary

The existing qualification workflow allows pinned action/tool downloads before offline tests. The added step pins official `actions/github-script` to commit `ed597411d8f924073f98dfc5c65a23a2325f34cd` and invokes `tools/qualification/r0040_media_tools.cjs`. This is explicit dependency setup; no provider network call is added to the product or registered test population. `AGENTS.md`, the expected-failure ledger and action permissions are unchanged. The workflow retains `contents: read`, no persisted checkout credentials, and existing step/job bounds.

The provisioner admits only the four hard-coded Linux/x64 release assets from `eugeneware/ffmpeg-static` release `b6.1.1` (release ID262550235), including license and README. Each has an exact length and SHA-256 in source. Release label `b6.1.1` and the required reported executable version `7.0.2` are recorded separately. It streams into a fresh owned temporary directory, verifies the entire set and rereads hashes before executable permission, bounded version execution or PATH publication. It sends no token/cookie, limits redirects to the named HTTPS asset hosts, and removes owned partial acquisition on failure. Only the setup stage uses this acquisition path; registered controls use tiny injected byte streams.

The source controls fail before implementation and pass17/17 afterward, including partial/oversize/hash/HTTP/timeout/wrong-version and cleanup/publication controls. [Their receipt](evidence/R0040/round8/ci-media-source-controls-receipt.json) pins source and logs. An actual local acquisition failed before the first asset: [FAIL receipt](evidence/R0040/round8/ci-media-local-provision.json), no execution or PATH publication. Bounded direct HEAD reported `EAI_AGAIN`; sanctioned-proxy HEAD timed out. No repaired transport or successful install is inferred. The later 80ade995 hosted run verified all four assets and both 7.0.2-static version-log hashes; its [readback receipt](evidence/R0040/round8/ci-media-hosted-80ade995.json) is exact to that head. Every replacement candidate still needs its own hosted result. The local existing FFmpeg/ffprobe7.1.5 can run local media controls but cannot establish hosted7.0.2 installation.

## Final execution preconditions

Use a complete tracked checkout, a fresh output directory, the pinned Node24.14.0 runtime, required Python/scientific dependencies and the three startup settings above. The full runner's temporary fixtures require substantial storage; keep its output/temporary root on a volume with room for the complete population, not merely the receipt files. The original generator atomicity fixture retained up to five copies, 1,162,578,500 logical file bytes. The case-owned cleanup below bounds that population to three copies, 697,547,100 logical bytes, while preserving both parity trees through their comparison. These are file-content bounds, not RSS guarantees. The actual repaired group passed on disk-backed temporary storage after still failing on tmpfs; use a disk-backed venue with room for fixtures, staging and overhead. Run one builder at a time, retain terminal receipts/logs and verify them before removing disposable fixture directories.

A clean exact-head run of all registered commands, two builds with zero second-run writes, V1/pin checks, independent review and all hosted verdict strings remain mandatory. A green selected group never repairs an earlier whole-run FAIL or supplies a final-candidate verdict. The final PR record supplements this source checkpoint without mutating it into a retrospective prediction.


## Assertion-preserving R0022 partition

The [source proof](evidence/R0040/round8/aureole-partition-proof.json) reconstructs
the original test source from exact slices and binds all89 original case names
exactly once. Five commands contain18/19/12/22/18 cases; the original command
name remains for the public block and four companion commands are added. The
shared helper is declared only as a module. No assertions, seeded defects,
expected failures, product bytes or180-second cap are changed.

The first31-case worker partition timed out at180.072 seconds and is retained
as INCOMPLETE. It was replaced by19- and12-case blocks. The five passing isolated
controls took66.903/59.725/58.876/55.259/11.249 seconds respectively, with zero
skips/todos; the18-case public result is explicitly reused only because its
source/helper/diagnostic bytes are identical. The other71 cases were freshly
run in the final isolated sequence. [Control receipts](evidence/R0040/round8/aureole-partition-controls.json)
are not the final integrated whole-population verdict. Timing variation remains
a host property, so the partition supplies headroom without promising duration.

## Independent source block despite a passing hosted population

Hosted run [46742359022](https://github.com/theislampill/salah_widget/actions/runs/46742359022)
at 80ade995 completed all 98 registered groups in 1,224.823 seconds with
`PASS_WITH_DECLARED_FAILURES (10)`, sourceUnchanged=true and no setup errors.
J2 was `PASS_WITH_DECLARED_FAILURES (9)` and J3 was `PASS_WITH_DECLARED_FAILURES (1)`;
J1/J4/J5 printed `PASS`. The four-asset media setup receipt and both executable
version-log digests were read back. This establishes that hosted prerequisite,
not source correctness or a result for a later head.

The independent assessment of the same candidate was BLOCKED by five reproduced
source defects: stale inner throttle evidence, valid timing lost before media
refusal, isolation failure lost behind cleanup, adverse acceptance rows hidden
by PASS aggregates, and a fresh nested signed envelope entering its own census.
The [five-finding record](evidence/R0040/round8/source-review-remediation-80ade995.json)
binds their counterexamples and subsequent source repairs.
The local parity/V1/pins receipts passed at 80ade995. Its local whole run was
interrupted with exit 130 after the independent block; it has no terminal
whole-population verdict and receives no full-run credit. Both this interruption
and the passing hosted result remain attributed to80ade995.


## Third recurrence and valid-input compatibility correction

The next published candidate, 5ed493c1, also received a BLOCKED independent
assessment. A correctly killed negative control caused a later independent
isolation FAIL to be rejected by the journal; the actual parent returned
NOT RUN. This is the third required-failure-retention recurrence, triggering
the commissioned redesign rule. The shared mutable report is replaced as the
source of causal validity by separately bound expected-assessment facts and
typed first-required-failure provenance. Valid old journal inputs retain their
original reader contract.

The same assessment reproduced a valid-input regression in pack verification:
an old signed review-only acquisition may record completion on its attempt and
omit the redundant terminal field. Role-specific validation preserves that
shape while rejecting explicit contradictions. Its required review blocker
stays in the signed admission result; no owner amendment is involved.

The [two-finding record](evidence/R0040/round8/source-review-remediation-5ed493c1.json)
binds the original counterexamples, systemic diagnosis, redesign and controls.
The local whole-population run was interrupted with exit130 after the block and
is INCOMPLETE; its completed parity/V1/pins results remain attributed to
5ed493c1. Hosted results are recorded separately in the history and never
override the source block. The replacement still requires one clean independent
assessment of its exact published commit and complete local/hosted gates.

Hosted run [46750287064](https://github.com/theislampill/salah_widget/actions/runs/46750287064)
at `5ed493c1` completed all 99 groups with `PASS_WITH_DECLARED_FAILURES (10)` in
1,546.651 seconds, unchanged source and no setup errors. J2 was
`PASS_WITH_DECLARED_FAILURES (9)`; J3 was `PASS_WITH_DECLARED_FAILURES (1)`;
J1/J4/J5 printed `PASS`. The exact suites artifact and four pinned media asset
receipts plus both version-log hashes were read back. These are historical
results for the independently blocked candidate, not evidence for its repair.


## Local 29ff gate and shared fixture lifetime

The exact `29ff9e3a` source received an independent offline-source PASS and
hosted run 46757120668 completed 99groups with
`PASS_WITH_DECLARED_FAILURES (10)` in 1,051.700 seconds. Local parity/V1/pins
passed, but the generated-worker comparison file was killed by SIGKILL during
`real-sky-mjs`. That group failed; the owned full run was stopped with exit 130
after 56/99 groups. It remains interrupted and receives no full-population credit.

The [lifetime diagnosis and repair](evidence/R0040/round8/qualification-lifetime-remediation-29ff9e3a.json)
proves completed-RPC result retention in the unchanged shared R0027 fixture.
Every successful request left an error listener holding its completed Promise
and raster result. The paired-listener cleanup now releases both handlers
before any success/error/throw settlement. Serialization, all original renderer
comparisons, scene inputs, transfer semantics, time bounds and ledger stay
unchanged. A tiny same-Node GC control and error/queue controls cover the fix.
The original SIGKILL actor remains unproved; no OOM event is claimed.

This is a fixture repair, not a new product approximation or an accepted
residual. Its actual generated-worker comparison and complete exact-candidate
local/hosted gates remain separate evidence. The earlier source and hosted
PASS do not qualify replacement bytes.

Integrated affected preflight completed all four original generated-worker tests
and seven lifecycle controls: 11/11 PASS, six scenes and 1,084,652,340 compared
bytes, with no listener warning. The registered runner-contract census passed
46/46 with zero setup errors and unchanged source. These are bounded preflight
results; the replacement still requires exact-head complete gates and assessment.

## Exact 744 terminal failure and generator fixture ownership

The full local run at `744cc428e77af71a8520c0758c4360401f3079ba` completed
all 99 groups with **FAIL**, zero setup errors and unchanged source in
1,965.323 seconds. J2 was `PASS_WITH_DECLARED_FAILURES (9)`; J3 was **FAIL**.
The only unexpected failed group was `py-real-sky-generator_atomicity_test`,
9/12 passing within its unchanged 180-second bound. Two builder-child `-9`
results are retained; the unreadable-inventory case retained a nonzero result
and empty stderr but no precise return code. Its third SIGKILL, either signal's
sender and any OOM cause are unproved. The earlier source assessment PASS and
the parity/V1/pin PASS receipts do not override this terminal local FAIL.
No exact-744 hosted result exists.

The [generator record](evidence/R0040/round8/qualification-generator-remediation-744cc428.json)
binds that failure, the source countermeasure and both actual preflights.
`GeneratorAtomicity.fresh` previously retained completed cases' full copies
until class teardown. It now exclusively claims a new destination and
registers case cleanup before copying. Partial copies are owned, genuine
cleanup errors remain visible, and both same-case parity trees remain live.
All 12 original test bodies and assertions are source/AST-identical; builder,
product, population, failure-ledger and time-bound bytes are unchanged.
Ten ownership controls are appended to the existing registered instrument.
Their tiny before/after tests and cleanup-removal mutant exercise actual
fixture ownership; they do not execute the original builder cases.

The first actual repaired preflight still **failed on tmpfs**, 21/22 cases:
the clean-control builder in the fault/parity comparison returned `-9`.
That attempt selected only the generator group; its location record described
intended registration coverage, but no new 46-case census ran in that attempt.
The later run used the same repaired source on ext4 and passed the 46-case
registration contract plus all 22 generator cases, with no setup errors or
source change. The generator group took 68.937 seconds; the outer run took
73.691 seconds. No assertion, input, timeout or expected failure changed to
obtain this focused result.

The disk-backed result is bounded working-tree preflight evidence. It neither
erases either failed run nor establishes a universal memory bound or an OOM
diagnosis. The next exact commit still needs its own independent assessment,
complete local qualification and hosted receipts. There is no native, owner,
delivery or closure credit from this fixture correction.
