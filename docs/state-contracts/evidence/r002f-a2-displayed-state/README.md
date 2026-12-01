# R002F-A2 displayed-state evidence packet

This is a compact retained packet of behavioral counterexamples and an independent source review. It is not a final candidate qualification receipt. Final build, pin, full registered-suite, cost and browser/owner receipts are pending and may be added separately.

## Evidence groups

| Group | Retained observations | Scope |
| --- | --- | --- |
| `historical/` | Host 12/12 intended RED and B4 2/2 behavioral RED | Product source is exactly `0b0f8f737dc38986c41a6eb2ae9af095737f5934`. Metadata binds the original test inputs and raw logs. |
| `development/` | Final-pair 4/4 RED, pre-acknowledgment 5/6 RED, initial-clear origin failure, two clear-sample identity failures | Counterexamples discovered while implementing this replacement. These are not failures attributed to the exact rejected commit. The final-pair log has a separately retained three-module source hash binding. The later worker-failure counterexample has its own three-source binding. No complete candidate manifest is asserted for the other development logs. |
| `review/` | Independent source review and four source-stable moving-mask recovery observations | Actual authored hosts/native owner with controlled transport/capture; no browser/compositor or universal decoder-recovery guarantee. |

The `.log` development files contain Node's spec reporter, despite their original temporary `.tap` suffix. The retained `.tap` files contain TAP. Counts and assertion bodies are unchanged.

## Path normalization and integrity

[index.json](index.json) lists each artifact's original/raw SHA-256, normalized SHA-256, sizes, source locator and replacement counts. Absolute paths have been replaced only with `<candidate-checkout>`, `<rejected-checkout>` or `<workspace>`; the existing `<historical-checkout>` label is standardized to `<rejected-checkout>`. All numerical observations, assertions, counts and timestamps are retained.

Embedded `logSha256` fields in copied metadata still identify the **original raw log**. The index maps that digest to the normalized distributable file; it must not be mistaken for the normalized file's digest. Unchanged inputs have equal raw and normalized hashes. The raw logs are not duplicated in this packet because that would retain local paths.

The temporary moving-mask probe script is intentionally not copied. Its four recovery scenarios are incorporated in the repository's registered `tests/r002f-cloud-publication.test.cjs`. The retained JSON supplies the independent review's input hashes and observation trace; it is not a claim that a missing local script is a required test dependency.

## Historical replay

From the candidate repository, set `OLD_ROOT` to a complete checkout of the exact rejected commit. These commands are expected to exit 1 with behavioral assertion failures:

```sh
R2FA2_ROOT="$OLD_ROOT" node --test --test-reporter=tap \
  --test-name-pattern='B[123]:|gas origin:|pair deadline:|raster ancestry:|finite decode:|published invariants' \
  tests/r002f-displayed-state.test.cjs
REVIEW_ROOT="$OLD_ROOT" node --test --test-reporter=tap \
  --test-name-pattern='B4a:|B4b:' tests/r002f-cloud-presentation.test.cjs
```

The old host receipt's two test hashes were checked again when packaging and match the repository instruments. Historical source identity, test-input identity and final candidate qualification remain distinct. The complete evidence narrative and assertion inventory are in [the displayed-state report](../../R002F-A2-displayed-state-evidence.md).

## Later independent source review and failure counterexample

The [Moon selected-cloud review](review/moon-selected-cloud-source-review.md) provides an authoritative JSON digest suitable for an exact successor initial-source association. It verifies original helper custody and unchanged ordinary sampling against the preferred base, while recording the current validator's expected rejection of the new whole-file detail hash. It does not modify the original manifest or qualify rendering/timing.

The [fixed-clock worker-failure metadata](development/display-worker-failure-red-metadata.json) binds the [frozen observation receipt](development/display-worker-failure-red.json). Two changed-weather cases keep obsolete gas displayed through 24 hours despite a complete current target; four unchanged-weather/normal-clock controls distinguish this transition failure from valid fixed-time projection. These observations concern this replacement's pre-correction coordinator, not the rejected historical commit. They are a behavioral counterexample trace rather than a failing TAP run. Corrected-source and final gate receipts must be added separately.
