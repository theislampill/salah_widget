# F1: first-required-failure provenance redesign

Baseline: `5ed493c14d540a774c290c55ade016ed1aafdc52`. This is isolated source preparation, not qualification.

The third retention failure is systemic: a mutable result contains both the successful outcome of an expected negative control and an independently observed operational failure. The writer treats the former as evidence that the latter cannot exist. Moving cleanup earlier did not repair that representation.

## Producer and consumer map

- `assessCell` produces one cell-assessment outcome, including killed or surviving controls.
- `observeIsolation` consumes request-finished events, instrument summaries, and synchronous final/late-environment disposal observations.
- `cpuFailure` consumes actual CPU restoration/release failures and bounded completion failures.
- `createMonotoneOutcome` owns in-memory dominance and first-failure publication.
- `readFailureJournal` is used both by the real child controller at every exit route and by campaign resume before new attempts.
- The campaign preserves old failed attempts after a later passing attempt; no success is reconstructed from a journal.

## Structural boundary

1. Assessment is an immutable snapshot separate from required-failure provenance. Successful killed controls remain PASS and produce no journal.
2. A dedicated `recordAssessment` API may publish an actual failed assessment. A dedicated `observeFailure` API publishes a typed isolation or CPU event. General transitions cannot assert FAIL.
3. New journal schema v2 contains a typed, phase-bound causal event, its digest, the immutable request binding, and the failure projection with its digest. The reader checks exact reason/row/event agreement. An ambient earlier `mutation.killed` field is never a test of an independent event's causal validity.
4. Assessment events reject killed controls as causes. Isolation events require the same observed escape/error facts supplied by the real producers. CPU events retain restore, release, or bounded completion error and the actual receipt. No new observation is invented.
5. The first valid failure is latched and synchronously fsynced/renamed before any later await. Subsequent statuses, observations, report-field mutations and cleanup cannot replace its event or durable bytes.
6. The existing v1 reader's acceptance rules are retained verbatim, including parseable timestamps, extra fields, empty/non-failed rows, and its literal killed-control exclusion. Existing valid v1 bytes do not require rewriting or resigning.
7. Exact request/cell/attempt/source/plan binding, the four-megabyte regular-file bound, timestamp checks and digest checks stay in force. Both termination and resume use the same schema-dispatched reader.

## Behavioural evidence plan

- Baseline RED then repaired GREEN: actual worker/controller three-arm control (ordinary failure, killed control alone, killed control plus isolation).
- Actual worker killed-control isolation remains durable before blocked cleanup; real parent kill/no terminal and campaign resume recover it.
- Actual CPU restore/release/completion producers produce typed events; a separate state-machine control composes a prior killed assessment with a CPU event without inventing a performance mutant cell.
- Independent literal v1/v2 reader controls preserve compatibility and reject stale bindings, digest errors, event/projection disagreement and killed assessments offered as failure causes.
- First-event immutability and later-outcome dominance; no-observation timeout remains NOT RUN and unjournaled.
- Seeded source defects restore the ambient-mutation veto, bypass event/result consistency, allow killed assessments, or downgrade the first failure; behavioural assertions kill each.

Original timing, L1, media, calibration, plan and legacy tests remain unchanged. New instrumentation is proposed for one existing registered source-control command; no module/exclusion dual registration.
