# Independent held-Moon source review

**Report state: FINAL**  
**Disposition: GAP-REVISE**  
**Scope: exact frozen caller source, tests and documentation; one source finding.**

## Reviewer attestation

- Reviewer: `/root/review_caller`, continuing the existing non-author reviewer context. This is **not a fresh conversation**. My own preceding caller and held-design reviews were available, including the v1/v2 design decisions. I did not author the implementation or its tests.
- Author reasoning/context reuse: **no**. The packet itself exposed author test-count metadata and artifact paths; that metadata was visible before my probes, but was not accepted as verification. I did **not** read the author verdict, report or test streams. I formed the finding from frozen source and my own fixture/probes.
- Other-reviewer visibility: **no new other-reviewer reports, discussions, agent summaries or agent-status lists read**. Parent scope/immutability messages were received; no competing technical verdict was supplied.
- Fixture reuse: only the generic original serve/abort `fixture()` declaration preceding `function gate(input)` in the frozen test source was evaluated. I independently wrote the held route declarations, lifecycle events, identities, times, pending populations and mutations. The author's new held helper was not reused. These are synthetic data, not actual observations.
- No repository source, staging, commit, publication, runtime/browser/server acquisition, controller state or acceptance state was changed. Writes are confined to this `independent-review/` scratch directory, including exact snapshot copies used to run the frozen suite.
- This report has no runtime-admission, lifecycle-closure, owner-acceptance or audit-closure authority. Root owns the later supervisor-pin union and integration gates.

## Exact subject and immutability

The packet names baseline head `709914c9a53074b1e23b7346c02be35fdfd493fa`; this review uses its frozen baseline module and candidate snapshots, with **no dependency on the current worktree**. I reviewed the complete module delta from `d819…` to `658c…`. SHA-256 verification before substantive inspection and after execution returned the following unchanged values:

| Input | SHA-256 |
|---|---|
| `source-review-packet.json` | `1bd4932cc1bb1b4651475d48b145c07bc4b2fb38374d6dcff15acde4010eb4b8` |
| `baseline-caller-contract.cjs` | `d8190b1e7bade2138cd815ec2948bedace64f90460e8c8be49eaecc5aa3f4637` |
| `final-caller-contract.cjs` | `658cf8bce90c6aa907a70553ca9958c7a883a8507281eb4c71ba9976a6037f3d` |
| `final-caller-contract.test.cjs` | `7c4eef60057a921000082b03f5ec3dfbca81b3c51a6f25998fd31651e5b4677f` |
| `final-caller-contract.md` | `1e3c4a23f23cf2b7d22e5a4489fd58ba3288f0896a0fd83aeb6b3f92bc5a7f97` |
| `../caller-held-response-design.md` | `02051905734bef2a228bc47d546f14a461bbcdcf6f8704f358eb65e3e529bc35` |
| `../caller-held-response-design-v2.md` | `223934e62988db8244a76d8fa7b6d19528e107cd3d35c2d4c9e26cad7e3cee30` |

The module's original supervisor literal remains `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d`. A later pin union is outside this disposition.

## Finding H1 — ordinary-to-held transition admits an explicitly premature second document

**Priority: P1, source-comparison correctness; revise before accepting this candidate.**

**Source.** In `final-caller-contract.cjs`, `heldTerminal` lines 659–672 iterates only `holdRecords` and uses the previous **held** final checkpoint to constrain subsequent held events. An ordinary preceding document contributes no boundary to that loop. The general terminal ordering at lines 807–820 compares document live snapshots and the preceding held final checkpoint, but never compares the later held event stream with an ordinary preceding snapshot.

**Observed behavior.** The separately retained `hybrid-ordinary-before-held.json` contains an ordinary first document followed by a held second document. All source/route identities, lifecycles, witnesses, marks and the original acquisition deadline are otherwise internally valid. Its decisive times are:

| Supplied fact | Host monotonic milliseconds |
|---|---:|
| First ordinary document observation | 24010 |
| Second document's first held browser request | 24001 |
| Second document's other held browser request | 24004 |
| Second document live checkpoint | 24020 |
| Second document final checkpoint | 24050 |

The candidate returns `schemaValid: true`, `contractValid: true`, `admitted: true`, and no errors for the terminal receipt. The initial ordinary envelope also returns `continueToNextDocument: true` when evaluated independently. All runtime/native/physical/human flags remain false; this is a false positive in the pure source comparison, not a claim that a real acquisition occurred.

**Criterion.** The approved v1 design §5.4 requires the initial envelope to be obtained and the synchronous initial gate to be called and honored before creating/navigating page two. It also states that terminal replay must not backdate a gate or cure premature second-page creation. V2 lines 122–128 preserves that obligation. A document-2 request observed at 24001 cannot follow a gate whose ordinary document-1 input was observed at 24010. The discrepancy is several milliseconds, so integer-millisecond granularity cannot explain it. Pure validation cannot authenticate an actual gate invocation, but it can and should reject this contradiction in the facts already supplied. The existing held-to-held event check does so; the hybrid omission loses that protection.

**Minimal correction.** Carry the predecessor boundary through the complete ordered document population. For an ordinary predecessor, its `observedMonotonicMs` supplies a necessary lower bound for every later held document event/checkpoint. For a held predecessor, retain the stronger final-checkpoint time/ordinal boundary already implemented. An ordinary timestamp has no event ordinal: do not invent one or reject otherwise legal same-millisecond observations. Keep the actual gate-call/creation history as a separate producer/receiver obligation. No new public API, field, clock, route allowance or runtime acquisition is needed.

**Required focused control.** Preserve the attached counterexample as a rejecting test. Keep both valid hybrid directions and same-millisecond behavior positive. For a population with an ordinary document between two held documents, carry the intervening ordinary boundary as well, rather than consulting only the previous held record.

**Reproduction.** From `/workspace/scratch/03904059ffe0`:

```sh
node receiving/caller-held-implementation/independent-review/reproduce-hybrid-gap.cjs
```

Observed exit status: **1**, because the final assertion expects `terminal.admitted === false` and receives `true`. The command verifies the exact module digest first, writes the full results to `hybrid-gap-result.json`, and requires no repository or author helper. This is the review's failing criterion, not a process/runtime test.

## Independent executions

All executions used Node `v24.22.3` and pure synthetic data. No network or target processes were acquired.

| Execution | Actual outcome |
|---|---|
| Independent `probes.cjs` | **87/87 controls passed**, exit 0; three additional exploratory observations recorded separately |
| Standalone H1 rejecting control | **Failed as expected on this defective candidate**, exit 1; terminal admitted the preserved contradiction |
| Exact frozen test snapshot against exact frozen module in isolated scratch layout | **172/172 tests passed**, 0 failed/skipped/cancelled, exit 0 |

The 172-test result is my own execution, not copied from packet metadata. Exact snapshot copies were hash-verified before execution. The command, with working directory `independent-review/isolated-tree`, was:

```sh
node --test --test-reporter=tap tests/r0040-caller-contract.test.cjs
```

Its complete output is `frozen-suite.tap`. The independent command was:

```sh
node receiving/caller-held-implementation/independent-review/probes.cjs
```

Its complete output and structured results are `probe-output.txt` and `probe-results.json`. The baseline accepts the original generic fixture and rejects the new held representation; the candidate preserves the original generic initial/terminal behavior.

## What the passing controls establish

The source and probes support the following bounded conclusions, subject to H1:

- The hold variant is closed to the two named local Moon source paths, the trusted initial policy, exact same origin/port, GET, non-main/non-document usage and actual intended inventory identity. Response status, MIME and served-body hash fields cannot be smuggled into a hold. Query text joins the actual server target exactly. A hold cannot satisfy positive applied CSS; observed health purpose cannot remove trusted product requirements. Unknown aborted attempts still reject.
- Live observations and pending arrays are compared against local replay; they are not overwritten. Missing membership, reordered census identities, wrong socket associations, omitted attempts and duplicate lifecycle events reject. Headers/body submission, a finished request, rejected close settlement, and truthful still-pending populations remain retained typed negatives. The probes verified that several such complete negatives retain schema/binding validity while admission is false.
- Cancellation and response close during the page-close call are allowed. Page-close notification and promise fulfillment may reverse order. Destroyed-but-not-yet-notified responses may receive a no-op destroy; a response closed after release entry may precede its later no-op. Already-closed responses cannot re-enter a release-entry census, and a destroy cannot manufacture a missing close notification.
- Both held documents need their own completion. Response/page identity restrictions, context retirement after fulfilled `context.close`, and socket retirement prevent reuse. A live shared context/socket with fresh page/response identities remains legal. Request identity remains document scoped.
- Terminal callback, socket closure, final checkpoint and finish coverage remain required inside the original half-open supervision window. The independent held transcript has a separate trusted inventory argument, positive bytes, distinct path, and cannot reuse the supervision digest. The validator itself does not authenticate that file.
- Old data guards remain active on new shapes: sparse arrays with deceptive non-index keys, inherited fields, accessors, proxies, oversized arrays/objects/keys and excess diagnostics fail closed. Getter/proxy probe counters stayed zero. The controls checked input immutability and false runtime/native/physical/human flags. Same-millisecond observations and null-prototype plain objects remain legal where otherwise valid.

The diagnostic source suite can be green while H1 remains present because it lacks the contradictory ordinary-first/held-second event chronology above.

## Explicit limits and non-findings

The three exploratory observations are preserved, not omitted: the H1 chronology, an ordinary second live snapshot later than the held fixture final checkpoint, and socket association before the listener observation. Only H1 is classified as a required source correction here. The existing ordinary-document API has no page-creation/close lifecycle; the approved design expressly retains that old schema. I do not infer additional ordinary cleanup events or require unobservable callback ordering from those other two probes. A reviewed producer/receiver must still join the complete raw history to the supplied receipt.

The actual producer remains absent. A schema cannot establish actual source bytes, DOM/CSS application, browser/server identity correlation, network completeness, PID-fd custody, real process/lock cleanup, clock authenticity, or the execution order of a gate call. Source PASS after a correction would remain limited to comparison behavior. This report grants none of those capabilities and does not qualify the disjoint supervisor changes.

**Final disposition: GAP-REVISE for H1.** All frozen subjects remained unchanged. The precise input, executable counterexample, full probe results and regression transcript are retained for an author correction and a narrow non-author delta recheck.
