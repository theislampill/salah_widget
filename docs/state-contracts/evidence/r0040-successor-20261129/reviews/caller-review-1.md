# R0040 prospective caller contract — independent review 1

Report state: **FINAL**  
Verdict: **GAP-REVISE**

## Reviewer attestation

- Reviewer identity: ChatGPT delegated reviewer `/root/review_caller`.
- Role: fresh non-author, read-only source and offline-control reviewer; no acceptance authority.
- Author context reuse: **no**. I received the frozen review assignment and read the source/tests/documentation; I did not author the candidate or reuse the author's deliberations.
- Other-reviewer visibility: **no**. I did not read another review or exchange findings with another reviewer. Communication was only with the assigning root agent.
- Repository: `/workspace/scratch/03904059ffe0/salah_widget`.
- Supplied base and observed `HEAD`: `70c77f69191153cd6da2d63280936c67e8a1c3f6`.
- The following frozen hashes were verified before reading their source, then verified again after offline testing.

| Frozen source | SHA-256 |
| --- | --- |
| `tools/qa/r0040/caller-contract.cjs` | `dc8902b554d48218120aa243458fd909c35b9798a350428422845590df15028c` |
| `tests/r0040-caller-contract.test.cjs` | `a1ee2693ead447218a2bd1da2921cf994db3af7a54f312e70de8c05b7076ce80` |
| `docs/state-contracts/R0040-caller-contract.md` | `3b2e3cf716b4d8ea7719f07935ecc9e60a0ab922ae900c4f6137e3cd537fcbee` |

The fixed `tools/qa/r0040/capability/pidfd-supervisor.py` independently hashes to `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d`. I read that supervisor, its capability README, and `AGENTS.md` for the exact PID-fd, census, grace-window and common-lock semantics. I made no repository modification, staging, commit, push, external comment, browser/server launch, or native acquisition. Scratch outputs are this report and the reusable probe below. No credential was encountered or reproduced.

## Findings

### F1 — P1: Weather authority admits negative source/receipt ages

**Source:** `tools/qa/r0040/caller-contract.cjs`, lines 294–304, especially line 300; `docs/state-contracts/R0040-caller-contract.md`, lines 168–177; tests at lines 289–330. The existing product rule is visible in `src/native/index.html`, lines 1512–1518.

**Observed behavior:** The validator derives eligibility solely as `logicalNowMs <= eligibleThroughMs`. With the frozen fixture's original `currentValidAtMs: 1000`, `retrievedAtMs: 2000`, and inclusive cutoff `901000`, it admits `eligible: true` and `precipitationPermitted: true` at logical times `0`, `999`, `1000`, and `1999`. These observations have a negative source age, a negative receipt age, or both. Each tested initial result was `schemaValid: true`, `contractValid: true`, `admitted: true`, `continueToNextDocument: true`, with no error. Conversely, a truthful `eligible: false`, `precipitationPermitted: false` observation at `1999` is rejected by both the initial and terminal validators as an eligibility mismatch.

**Criterion:** Both original ages must be in inclusive `0..900000`; no positive authority or precipitation permission is available before either original timestamp. The inclusive upper boundary and first ineligible `+900001` are additional constraints, not a replacement for the lower bounds. This is separate from the whole-run monotonic acquisition deadline. The native product's `weatherEligibility` explicitly checks both lower bounds and both upper bounds.

**Minimal fix:** Derive eligibility using both original nonnegative ages and the existing inclusive upper cutoff. Equivalently, require `logicalNowMs >= currentValidAtMs`, `logicalNowMs >= retrievedAtMs`, and `logicalNowMs <= eligibleThroughMs`. Keep the original timestamps immutable and retain the existing independent monotonic checks. Update the documentation and add focused cases before each timestamp, at the later timestamp, at the cutoff, and at cutoff + 1. Assert that false future/post-expiry claims remain inspectable negatives, while honest false authority observations can be admitted.

### F2 — P2: Claimed data and diagnostic bounds are not enforced for object breadth and field names

**Source:** `tools/qa/r0040/caller-contract.cjs`, lines 35–51 and 69–95; documentation at lines 56 and 68–72.

**Observed behavior:** `data()` records `DATA_LIMIT` once the node count exceeds 100,000, but its callers continue visiting every remaining object property and append an error for each. A small offline probe with 101,000 scalar fields generated **1,001** `DATA_LIMIT` errors, from `expected.k99999` through `expected.k100999`. Object keys have no length check: one 1,000,001-character field name passes the data preflight and is concatenated into an `UNKNOWN_FIELD` path of **1,000,010** characters. The key was synthetic; its contents are not reproduced in this report. The error array has no cap. `Object.getOwnPropertyDescriptors()` also materializes the complete descriptor population before the node limit can stop inspection.

**Criterion:** The assignment requires bounded errors; the documentation promises bounded inspection. A malformed object should fail closed with bounded work and bounded diagnostics, including attacker-controlled property names. Merely setting admission false does not satisfy those resource bounds.

**Minimal fix:** Make limit exhaustion terminate traversal rather than continue generating one error per remaining member; apply an explicit diagnostic-count and diagnostic-path bound; reject or safely summarize oversized field names before concatenating them into paths. Bound the object-key population before full descriptor materialization where practical. Add focused tests that assert bounded diagnostic size and termination on a wide object and oversized key. Preserve useful field/reason diagnostics and existing accessor/proxy rejection; no broader schema or runtime feature is needed.

## Controls and reproducibility

I ran:

```sh
node --test --test-reporter=tap tests/r0040-caller-contract.test.cjs
```

Observed result on Node `v24.22.3`: **95 tests, 95 pass, 0 fail, 0 cancelled, 0 skipped**. This is the focused offline suite, not the repository registered runner or a runtime qualification result.

The reusable scratch reproduction is `/workspace/scratch/03904059ffe0/receiving/caller-review-1-probes.cjs`. Run:

```sh
node /workspace/scratch/03904059ffe0/receiving/caller-review-1-probes.cjs /workspace/scratch/03904059ffe0/salah_widget
```

It prints the source hashes and Node version, extracts only the synthetic fixture definition before test registration, and calls the pure validators. It performs no acquisition or filesystem write. Its output includes the lower-bound cases, honest false-authority case, diagnostic count for the wide object, and oversized-field-name path length. It does not print the oversized key itself. The independent execution that established the findings used the same fixture extraction and probe values before this reusable script was written.

## Scope and positive observations

The requested independent terminal witness inventory is a separate mandatory argument, compared exactly with the receipt inventory. The source binds intended caller/source data to initial and terminal observations, including engine, browser/driver argv, served source hashes, MIME/status, exact route attempt counts and actual-style assertions. Unknown request attempts reject even if aborted. A synchronous initial gate exists, and only its successful result enables `continueToNextDocument`; terminal comparison explicitly cannot establish that a caller used the gate before document 2. These conclusions concern supplied data, not the authenticity or completeness of acquisition. Sources: caller module lines 119–146, 193–267, 282–330, 332–445; contract documentation lines 26–31 and 361–390.

The successful synthetic CSS-negative controls preserve the input, mark complete CSS/geometry failures as non-admitted observations, and do not label a product qualified. Original weather timestamps and the distinct acquisition clock are bound. Cutoff and honest post-expiry controls pass. Cleanup comparison checks individual exit/signal, process census, owner/lock, lease and intervention predicates, rather than accepting `cleanTerminal` alone. These strengths do not cure F1 or F2.

For **R003F**, the schema's document/route URLs are canonical HTTP(S); a raw `about:blank` observation is outside that vocabulary. Empty/disabled CSS and zero-size product observations can remain schema-valid negatives when other required bindings exist. A `health` expectation can omit CSS only when independently declared as that purpose. Separate blank-document/raw observations must therefore remain in the future adapter's retained raw evidence; this validator neither stores them nor proves their preservation. The current documentation requires raw-negative retention and explicitly disclaims authenticating real DOM/network observations. It must not be used to turn a blank-document failure into product admission. Sources: module lines 19–25, 215–245 and 306–330; documentation lines 58–64, 249–270 and 368–390.

For **A2**, declared CSSOM, matched rules, computed values and `getBoundingClientRect()` placement can be compared with trusted actual-style expectations. Those data comparisons establish neither visible cloud opacity nor the required transition/renderer result; transparent-cloud imagery cannot serve as that proof. Actual styled geometry and retained raw pixels remain future acquisition and receiving obligations. Sources: module lines 215–238 and 324–330; caller documentation lines 261–270 and 385–390; `R0040-A2-receiving.md`, lines 81–123. No new A2/WPE recipe, PID-fd adapter or live capture has been reviewed or authorized here.

The contract correctly leaves `runtimeAdmitted`, `nativeQualified`, `physicalDisplayQualified` and `humanAccepted` false, even for an admitted data comparison. The fixed supervisor remains unchanged. Whole-tree registration and source integration verification belong to the root task and are not claimed by this report.

## Final decision

**GAP-REVISE.** Correct F1 and F2, retain the current prototype-only and evidence-origin limits, then obtain fresh verification of the exact changed source. This review grants no runtime, capture, renderer, release or human acceptance.
