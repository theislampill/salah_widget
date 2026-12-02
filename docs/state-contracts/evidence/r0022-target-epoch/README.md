# R0022 target epoch implementation evidence

Refs #34. Implementation base:
`8fb2ed0ed200161a5aedc33a7aa66d145c660c3f`.
The new branch is `pro/r0022-compact-glow-target-epoch-20261201`, intended as a
**draft against `claude/r0022-compact-glow-20261130`**. This packet supports
independent assessment; it grants no merge, release or visual acceptance.

## What changed and why

The three repair rounds exposed one shared boundary: the native presentation
target was absent from job admission and displayed-frame reuse. Slot presence
could not distinguish an old, valid target from the current one, and frozen UTC
could preserve an already committed slotless frame indefinitely.

The native producer now owns one target record and monotone epoch. Jobs capture
that epoch with their target; publication requires equality. A displayed older
epoch remains visible under its original retention fences while a replacement
is due or pending, but cannot be reused or newly composed. The same rule covers
first establishment, renewal, loss/recovery, seek, explicit reset and lifecycle
restoration. Startup transfers its committed record to the native writer.

The factor itself remains memoryless at its sampled target and accepted UTC.
The 0.025 logical-pixel/accepted-second slew is retained because dropping it
adds seven factor-only codes at the real hour-angle wrap, with main's
held-geometry control at zero. The elapsed-two-minute snap is removed; elapsed
duration alone cannot distinguish interrupted rendering from ordinary 1800x
playback. Explicit resets still snap and advance the epoch. See the
[implementation contract](../../R0022-target-epoch.md) and
[display documentation](../../../real-sky/LUNAR_DISPLAY.md).

Fault boundaries are explicit. A failed geometry write requires a successful
writer retry, even within the same minute. A later material failure cannot
revoke geometry that already committed. A producer-only UTC watermark in the
same record detects a backward correction within a held minute. Capture and QA
do not advance it. Obsolete worker failures cannot report current diagnostics.

## Evidence map

| Evidence | Location | What it establishes |
|---|---|---|
| Numerical decisions, fixed identities, full factor histories, cadence and direct witnesses | [math/REPORT.md](math/REPORT.md) | Finite numerical preservation and measured limits against exact f090/main |
| Complete numerical commands and integrity checks | [math/COMMANDS.md](math/COMMANDS.md) | Offline reproduction with actual production renderers and pinned controls |
| Every earlier assessment reproduction, historical controls and assertions | [tests/TEST-COVERAGE.md](tests/TEST-COVERAGE.md) | Exact test/head/reproduction mapping; missing bindings distinguished from behavior |
| Consumer implementation and focused red/green receipts | [consumer/REPORT.txt](consumer/REPORT.txt) | Actual-host publication, retention and ordinary retraction wiring |
| Fresh-context internal review | [verification/independent-review.md](verification/independent-review.md) | Three additional findings, their fixes and independent Node probes |
| Native builds and reviewed pins | [verification/build-second.json](verification/build-second.json), [verification/reviewed-pins.json](verification/reviewed-pins.json) | Authored generation, identical second build, explicit input admission |
| Registered command verdicts and census | `registered-*` receipt directories | Population-bound execution; see final verification table below |

The tests do not substitute source-pattern matches for admission behavior.
The epoch admission, frozen reuse and preparation defects are seeded and killed
by their corresponding output/recovery assertions. Deleting ordinary
`compositionFailed()` retraction is killed by the actual lifecycle retry test.
Randomized trials use the real native producer, lifecycle queue, host functions
and mask-publication owner with controlled transport/DOM boundaries. Eight
seeds cover 80 events each. Every admitted job/new commit is checked; after
ordinary scheduling opportunities an obsolete retained display must have an
actual current-epoch replacement pending. Quiescence must converge without a
forced request. The fixture's reduced numerical boundary is explicitly separate
from the actual astronomical/V5 pixel probes.

## Numerical result and honest limits

All 24 fixed scene/tier comparisons are byte-identical to exact
`f090bf9531487d3fe3fc31a8e3caee0dc9f9f9e1`. This includes execution of the actual
startup function, not a preview proxy. The final startup was refreshed after
target metadata changes. Material, native slot/size, eligibility, positive
angular-excess partition, physical raw fields and numerical display operators
are unchanged.

The seven earlier publication windows were remeasured from 343 unique frames and
338 unique pairs. Each pair below is **candidate/main**. The covered population
is alpha 255 in both initial-V5 output patches, including limb/area-coverage
samples; the separate interior is radius ≤ 0.9. Exterior is every logical sky
sample outside nominal radius 52.0704 about both centres. Radius 55 was also
measured separately and has the same maxima for these windows.

| Window (UTC, 2026) | Tier / cadence / DPR | Covered V5 maximum step | Interior | Exterior |
|---|---|---:|---:|---:|
| Sep 2 10:00–10:15:45 | Preview / 21 s / 1 |40/34|10/10|220/220|
| Sep 2 10:15:45–10:36:03 | Preview / 21 s / 1 |41/41|20/21|186/186|
| Apr 24 00:28–00:43:45 | Preview / 21 s / 1 |37/37|8/9|139/139|
| Apr 24 00:36:45–00:45:30 | Preview / 21 s / 1 |37/37|8/9|139/139|
| Apr 24 00:56–01:18:45 | Preview / 21 s / 1 |44/44|13/13|234/234|
| Sep 2 10:28–10:34 | Refined / 4 s / 2 |6/6|6/6|34/34|
| Apr 24 00:36–00:38 | Refined / 4 s / 2 |6/7|6/7|136/136|

A direct DPR 2 edge witness at Sep 2 10:11:54→10:12:15 produces 69/65 covered
codes. At the same sample, maximum excess is 12 RGB-step codes or 14 in an
individual channel. Holding the incoming V5 geometry and material instead gives
1/3; factor-only contributes 1. This witness already differs from fresh f090 by
only 1 code at its first endpoint and 0 at its second. Equal window maxima do not
mean candidate steps never exceed main at a particular pixel.

At a continuous geometry write and identical physical UTC, factor-only output
changes 0 codes for the wrap, rounding and 120001 ms gap witnesses. The actual
explicit-reset witness changes 7 V5/sky codes versus main's held-geometry 0,
and then equals fresh f090. Allowing the native wrap geometry itself to move
produces 152 covered codes in both candidate and main. The transient slewed target
can differ from fresh f090 by 7 codes at that wrap; a fixed 3 px destination takes
120 accepted seconds to reach. There is **no universal one-code playback or
per-publication bound**.

At equal physical inputs and UTC the correct factor bound is
`(1.5/32) * (target lag + distance(last painted centre,fresh cold centre))`.
All 512 sampled factor states satisfy it. The two settled-target counterexamples
have nonzero cold gaps 0.0019553788 and 0.0027411754. Declared resets are excluded
from the continuous-write identity. Equal factors across consumers require the
same physical inputs/camera, UTC and sampled target.

## Final verification

The frozen final invocation in [registered-release/results.json](registered-release/results.json)
returned **`PASS_WITH_DECLARED_FAILURES (4)`** (runner exit 3 for the four
inherited declared TODOs). It completed all 11 selected commands with zero
unexpected failures, `setupErrors: []` and `sourceUnchanged: true`. The census
covers the whole instrument tree; the selected commands are not a claim to have
executed every registered command or any browser qualification.

| Registered command | Verdict | Cases |
|---|---|---:|
| `native-runner-contract` | `PASS` | 46/46 |
| `native-test-glob` | `PASS_WITH_DECLARED_FAILURES` | 1580/1584; 4 existing TODOs |
| `r0008-timezone` | `PASS` | 37/37 |
| `r0017-transport` | `PASS` | 32/32 |
| `r001d-diagnostics` | `PASS` | 21/21 |
| `real-sky-mjs` | `PASS` | 413/413 |
| `real-sky-cjs` | `PASS` | 18/18 |
| `real-sky-native-head-handoff` | `PASS` | 6/6 |
| `moon-tests-cjs` | `PASS` | 248/248 |
| `real-sky-r0034-a1-aureole-lattice` | `PASS` | 7/7 |
| `real-sky-r0035-scintillation` | `PASS` | 72/72 |

The current 44 target-epoch and 55 compact cases all pass within the full native
glob, including the strengthened E18 assertion. Authored generation finished
with the second build writing 0 files and leaving 117 unchanged; the 65 numerical
production-input hashes still equal the final source. Metadata summaries added
after the run do not change those runtime, test or generated inputs.

The final offline invocation omits
`NODE_USE_ENV_PROXY` before Node starts. Its inherited Node 24 proxy was routing
the loopback fixture away from its local server; the unchanged test fails on
both candidate and exact 8fb2 with that environment and passes on both without
the flag. [Raw controls and cause](verification/v1i03/README.md) are retained;
no guard, assertion, permission or expected-failure entry is changed.

Early `registered-core` and `registered-stable` receipts are retained as
**provisional failures**, not promoted to green evidence. Partial native VM
fixtures needed the new actual target-record dependencies; the first run also
crossed a build/pin update, and this sparse checkout omitted unchanged committed
fixtures needed by the broader suites. Assertions were preserved, the missing
Git fixtures were materialized, and the two shared fixture repairs pass their
20-file dependent run (512 passes, four existing TODOs; 71 standalone internal
cases also pass). A separate 37-case check covers the restored evidence/contract
fixtures and loopback transport. `registered-final` was interrupted because
evidence was still being written when its source snapshot was taken. Each
interrupted directory records its own limits. Final re-execution uses a fresh
receipt directory and frozen source.

The earlier concurrent scintillation positive-case failure and unchanged
isolated 72/72 result are also retained in the consumer report; its timing cause
is not asserted as proven.

The [Pages source projection](verification/payload-source-projection.json),
using `tools/pages_payload.py`, is 340,286,813 bytes across 1,120 published
source files, an increase of 132,240 bytes over 8fb2. The retained evidence
packet contributes no published paths under the unchanged exclusions. This is
an advisory source projection below the 1,000,000,000-byte bound, not a built
Pages artifact or deployed-payload measurement. Its reproduction helper is
adjacent to the receipt and does not fetch unpublished evidence blobs.

## Browser boundary

No browser was available or used. Only a browser/owner viewing can establish
actual CSS easing, image decode and lifecycle timing, device backing-store/DPR
sampling, full-card layering, cloud/precipitation composition, full terrain
refinement handover, perceived continuity and acceptability of explicit resets.
The clear initial-V5 numerical witnesses are not full-terrain screenshots or
recordings. The external independent assessment and owner's visual acceptance
remain pending.
