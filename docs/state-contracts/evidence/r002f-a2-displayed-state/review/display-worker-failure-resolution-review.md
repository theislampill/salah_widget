# Independent review: fixed-clock display preparation failure resolution

Scope: source review of the correction to the [frozen development counterexample](../development/display-worker-failure-red-metadata.json), 2026-12-01. This note is not a browser, numerical-renderer, cost, build or registered-suite verdict. The reviewer did not author the correction. Both the evidence reviewer and the separate stellar-design reviewer inspected the policy; neither reran the maintainer's 26-case owner suite for this review.

## Exact source identities

| Input | SHA-256 |
| --- | --- |
| `real-sky/native-displayed-state.mjs` | `d8918702b8036004f592acc4346bac66b8c9e6b9f4f3509a532578506f53a84c` |
| `real-sky/native-display-client.mjs` | `61ad4451ff4dfc18085b594202d7b2f901bdb461436a5999553b9f2d96a7018b` |
| `tests/real-sky/native-displayed-state.test.mjs` | `828ddbf6738cac9e35a5f8d7051ef0611e69665ad3c490dd8ffb49654d226225` |
| Frozen pre-correction coordinator | `5cc46af65fa56ad7bb780b82964725879dbc5ac5729265d7b7da3101e95039fa` |
| Frozen counterexample receipt | `6ccbc71144c1d2df9d08f7d398047a82434b54d9e01757b6856d578cdd893a08` |

## Finding and correction

At fixed accepted UTC, a failed display preparation left the ease unstarted and the deduplication key unchanged. Both actual-client startup unavailability and preparation error preserved old gas for 24 wall-clock hours despite a complete current changed-weather target. Unchanged-weather fixed-clock controls were valid. Normal-clock unavailability reached the original accepted-time gas cap. This was transition liveness failure, not a bypass of accepted-time age arithmetic.

The reviewed correction handles only current epoch/revision `error` or `unavailable` outcomes as preparation failure. It clears pending/key/ready state, records the failure, and sends one publication notification. Later requests for that failed revision return without retry. Superseded/invalidated old work does not trigger the policy; the actual client maps stale canceled requests to superseded, while a genuinely lost worker may legitimately make queued current work unavailable.

`offer` still requires a complete current producer. Its direct degraded target is allowed only when the target's **actual** stellar UTC is at least the shared publication floor. Metadata uses the target's real gas origin, stars and weight 1. Failure alone neither ends nor commits the displayed ease: ordinary final admission, gas/star age, selected cloud-pair checks and successful commit remain necessary. A target behind the floor retains the newer committed sample instead; a later genuinely fresh producer establishes a new revision and bounded attempt. Old-revision errors cannot poison that successor.

The fallback performs no full-catalogue calculation, timestamp relabeling or retry loop. Source inspection found no blocker in this correction under those supported paths. This conclusion is limited to the listed source identities; final execution receipts remain separate.

## Discriminating controls

Five additive owner tests bring the population to 26: fixed-clock unavailable, fixed-clock preparation error, a complete target below the stellar floor followed by fresh recovery, isolation from an old revision's late failure, and a `failPreparation` no-op mutant killed by the same current-target assertion. The two fixed-clock cases were behavioral RED before repair. The maintainer reported all five passing within 26 total; that report is not substituted for the pending final registered receipt.
