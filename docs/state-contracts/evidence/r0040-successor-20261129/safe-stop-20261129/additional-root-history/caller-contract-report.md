# R0040 caller contract implementation record

**Current status after independent review 1:** F1 and F2 are corrected in the
three owned files; the exact materialized focused suite is **106/106**. Current
hashes and RED/GREEN commands are in the addendum below. The original 95-test
handoff and its hashes remain as historical development evidence. Root's narrow
delta verification is pending; no runtime or acceptance authority is claimed.

## Initial implementation and first materialization — historical record

## Authorized scope and plan

Goal: supply a pure prospective admission contract for separately reviewed callers.
The fixed Chromium capability wrapper and PID-fd supervisor are unchanged.
Only the new module, its test file, and its state-contract document are owned by
this task. Root owns registration and integration. No commit, browser launch,
runtime qualification, or acceptance is part of this task.

Architecture: externally supplied trusted expectations pin caller/source/route/
lease identities. `admitDocument(expected, observation)` synchronously compares
the initial document before continuation; `validateTerminal(expected, receipt,
trustedTerminalWitnesses)` compares the ordered full observation population and
independently supplied terminal witness inventory. Both are pure JSON-data
validators. Complete negative product observations remain available and may be
contract-valid while downstream admission is false.

Tech stack: Node CommonJS and `node:test`, no added dependency.
Spec: root task instructions; `docs/state-contracts/R0040-shared-instrument.md`;
`tools/qa/r0040/capability/README.md` and its exact source.

### Global constraints

- Fixed supervisor SHA-256: `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d`.
- Expected identities are independent inputs, never derived from a caller receipt.
- Every request attempt must match a declared route, count, source hash, MIME,
  and serve/abort disposition, including aborted attempts.
- Product purpose requires nonempty CSS assertions; health purpose must explicitly
  declare its own expectation to omit product CSS.
- Weather authority cutoff is inclusive through
  `min(currentValidAtMs,retrievedAtMs)+900000`; valid post-expiry negative
  observations are retained. Acquisition deadline uses a separate monotonic clock.
- Result claims only prototype contract validation, never runtime/native/physical/
  human acceptance.

### Review focus

- Malformed expected data, inherited/accessor fields, missing and empty evidence.
- Wrong first-document identity, source drift, engine/executable/argv drift.
- Undeclared and aborted requests, duplicate counts, wrong actual response MIME.
- Disabled/unmatched CSS, wrong computed placement, inline/external source joins.
- Changed original authority timestamps, cutoff boundary, lease/owner/cleanup drift.

### Steps

- [x] Write adversarial tests before the production module; run and retain RED.
- [x] Implement closed-schema validators and both pure gates; run focused GREEN.
- [x] Write exact caller handoff, record schemas, trust boundaries and a linked
  complete synthetic fixture.
- [x] Receive a read-only independent requirements critique and incorporate
  applicable recommendations. This was not independent review of final source.
- [x] Run focused verification and report exact hashes and registry proposal.

Ruling: record the plan and ledger here instead of creating skill-default plan
files or committing — the root task explicitly restricts owned files and commits.
Root retains the repository-wide execution and final qualification authority.

## Execution evidence

Node runtime for these offline controls: `v24.22.3`. No browser or process
acquisition ran. The only module import is the built-in `node:util` proxy-type
check; no file/network/process APIs or caller imports are present.

### Test-first record

| Record | Command and outcome |
|---|---|
| `caller-contract-red.tap` | From the repo, `node --test --test-reporter=tap tests/r0040-caller-contract.test.cjs`: **0/86 pass, 86 expected RED assertions**, missing synchronous API. Tests preceded the module. |
| `caller-contract-green-01.tap` | Same command in `receiving/caller-contract-work`: **86/86 pass**. |
| `caller-contract-red-02.tap` | Added driver-command/cwd and fixed cleanup-window requirements, plus CSS source-binding integrity control: **24/93 pass, 69 RED** because the prior closed schema did not yet admit the new required fields. |
| `caller-contract-red-css.tap` | After implementing the new fields: **92/93 pass, 1 RED**. CSS source digest drift was classified as an observation negative instead of failed evidence binding. |
| `caller-contract-green-02.tap` | After separating CSS source bindings: **93/93 pass**. |
| `caller-contract-red-03.tap` | Bounded self-check added browser-before-driver chronology and cleanup supervisor PID strict type: **93/95 pass, 2 RED**. |
| `caller-contract-red-03-targeted.tap` | Targeted command below: **0/2 pass, 2 RED**, with the same impossible process chronology supplied in both expected and observed records. Both failures were acceptance/type assertions. |
| `caller-contract-green-03.tap` | After correcting those two guards: **95/95 pass**. |
| `caller-contract-materialized.tap` | Final exact repo command: `node --test --test-reporter=tap tests/r0040-caller-contract.test.cjs`: **95/95 pass**, exit 0; no skips/cancellations/todos. |

The initial test file was moved out of the repo when root requested a census
freeze; the implementation and documentation were authored and verified in the
scratch mirror. The three files were copied into the repo only after root's
explicit completion notification. There is no unreported code-test failure
remaining. The RED records above are intentional development evidence, not
qualification attempts.

Exact targeted RED command:

```sh
node --test --test-reporter=tap --test-name-pattern='browser born before|cleanup supervisor PID' tests/r0040-caller-contract.test.cjs
```

Syntax commands, both exit 0:

```sh
node --check tools/qa/r0040/caller-contract.cjs
node --check tests/r0040-caller-contract.test.cjs
```

### Final materialized identities

| Repo path | SHA-256 |
|---|---|
| `tools/qa/r0040/caller-contract.cjs` | `dc8902b554d48218120aa243458fd909c35b9798a350428422845590df15028c` |
| `tests/r0040-caller-contract.test.cjs` | `a1ee2693ead447218a2bd1da2921cf994db3af7a54f312e70de8c05b7076ce80` |
| `docs/state-contracts/R0040-caller-contract.md` | `3b2e3cf716b4d8ea7719f07935ecc9e60a0ab922ae900c4f6137e3cd537fcbee` |

The fixed capability sources remain byte-identical:

| Source | SHA-256 |
|---|---|
| `pidfd-supervisor.py` | `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d` |
| `run-capability.py` | `c9f03370dc67a17bf55be0bb29f94152fda950b2ddebda200fb1052ecfad6aec` |
| `capability-smoke.cjs` | `f64d654c76f53b687c269726d4ce651d39a343faf1f7a562c68bb371bb504d4b` |

Recorded using:

```sh
sha256sum tools/qa/r0040/caller-contract.cjs tests/r0040-caller-contract.test.cjs docs/state-contracts/R0040-caller-contract.md tools/qa/r0040/capability/pidfd-supervisor.py tools/qa/r0040/capability/run-capability.py tools/qa/r0040/capability/capability-smoke.cjs
```

### Exact registry proposal for root

Append this test to `nativeTestGlob`, preserving the existing union:

```json
"tests/r0040-caller-contract.test.cjs"
```

Append this imported helper to `modules`:

```json
{
  "path": "tools/qa/r0040/caller-contract.cjs",
  "reason": "Pure prospective R0040 caller expectation, synchronous initial-document gate and terminal evidence contract; no launch, I/O or runtime qualification."
}
```

No command/exclusion/expected-failure entry is proposed. No existing
registration or ledger entry was changed by this worker.

### Rulings and review boundary

- Root clarified that weather authority expiry must permit valid observations
  after withdrawal. The contract pins original timestamps, 900000 ms TTL,
  inclusive cutoff and first-ineligible millisecond; it uses a separate
  monotonic whole-run deadline. A false post-expiry claim is retained as a
  product observation negative. Treating the logical expiry as an acquisition
  deadline would have prevented the required negative evidence.
- The terminal validator requires the separate trusted witness-inventory
  argument rather than accepting the receipt's own hashes as authority.
  This adds a required handoff input; omitting it fails closed.
- CSS source identity drift fails `contractValid`; complete disabled, unmatched
  or wrongly placed CSS can remain contract-valid but is not admitted. This
  keeps evidence integrity separate from whether the product assertion passes.
- Process/caller fields use the current Linux Node-driver model and canonical
  POSIX paths, matching the fixed supervisor's present scope. They are not an
  implementation of native WPE, another OS or another driver runtime.

The fresh requirements critique identified strict expected-object validation,
exact request multiplicity including aborts, first-document gate ordering,
CSS source joins, clock separation, individual cleanup predicates and full
process identity. Those considerations were implemented. Root has reserved the
fresh independent review of these exact final bytes; **no independent source
review or acceptance is claimed here**.

### Limits and remaining work

1. These 95 tests exercise synthetic data against the real pure functions.
   They do not execute browser, DOM, request instrumentation, process
   supervision, filesystem observation, clocks or cleanup. The complete literal
   fixture is intentionally invented evidence.
2. The trusted expected object and terminal witness inventory are outside this
   module's authentication boundary. A caller can fabricate internally
   consistent objects; successful schema comparison cannot detect that.
   An independently reviewed adapter must acquire and bind real witnesses.
3. Source hashes and MIME fields are reported observations. The module neither
   hashes real responses nor proves a request log complete. CSSOM/matched-rule/
   computed-style/placement observations also come from the caller, not this
   source validator.
4. The first-document gate is synchronous, but only future orchestration can
   ensure it is invoked before page 2. Terminal comparison cannot reconstruct
   execution order or substitute for the earlier gate.
5. The exact PID-fd witness acquisition remains prospective. The contract does
   not claim that a boolean, digest, existing journal or inferred process
   relationship alone is a real held descriptor or proves cleanup.
6. No native/product/physical/human/physics/cadence/renderer or network-silence
   admission follows. Every result carries the prototype limitation and
   explicit false qualification flags.
7. Root owns final registry union, fresh source review and registered repository
   verification. This worker did not rerun the whole tree while root's packet
   and census were frozen. Root reported one earlier joined run with missing
   historical R002B fixture reads and an existing loopback fetch failure; those
   are root's retained integration results, not replaced by this focused pass.

All three new repo files are materialized and ready for root's registry/review.
No commits, pushes, remote comments or controller transfer were performed.

## Independent review 1 corrections — current materialization

Root relayed the FINAL `receiving/caller-review-1.md` verdict **GAP-REVISE**
and independently reproduced both findings. The original three repo hashes
remained frozen while new RED tests were prepared in the scratch mirror. Root
then authorized bounded corrections to the three owned paths and retained
registry, whole-tree verification and independent delta-review ownership.

### F1: both original authority ages

The initial implementation checked the upper cutoff but omitted the two
nonnegative-age conditions. The canonical `weatherEligibility` in
`src/native/index.html` requires both source and receipt ages in inclusive
`0..900000`. The corrected pure comparison requires:

```text
logicalNowMs >= currentValidAtMs
logicalNowMs >= retrievedAtMs
logicalNowMs <= eligibleThroughMs
```

This preserves the inclusive original upper cutoff and unchanged timestamp
bindings. It does not alter the independent monotonic acquisition deadline.
The earliest eligible time is `max(currentValidAtMs, retrievedAtMs)`. If that
exceeds the cutoff, no eligible interval exists.

Six new authority controls cover both timestamp orderings, positive claims at
0/999/1000/1999, honest false eligibility/permission at those times, and the
inclusive later timestamp 2000. False positive claims remain inspectable
observation negatives; truthful pre-source observations are admitted. Existing
inclusive-cutoff and honest post-expiry tests remain passing.

### F2: traversal and diagnostic bounds

The initial node-limit branch emitted an error but continued across remaining
fields; it also built full descriptor populations and unbounded diagnostic
paths. The correction:

- stops data traversal on its first invalid value or exhausted limit;
- shares the 100,000-value budget across the invocation;
- rejects more than 128 own object members and keys longer than 256 characters;
- checks array length, own-key count and key lengths before obtaining individual
  property descriptors; it no longer materializes every descriptor first;
- keeps at most 64 diagnostics (up to 63 detailed errors plus a truncation
  sentinel) and at most 512 characters per diagnostic path;
- reports `diagnosticsTruncated: true` for count/path truncation and makes a
  truncated result fail schema/admission validation.

Five focused controls cover a 101,000-member object, aggregate node exhaustion,
a million-character synthetic key, diagnostic-count saturation and a long
nested diagnostic path. The pre-existing accessor/proxy controls remain
passing. The documentation explicitly distinguishes bounded traversal and
diagnostics from construction/parsing of already supplied data and notes that
`Reflect.ownKeys` must enumerate an ordinary object's keys before breadth can
be rejected. No bounded-parsing or universal execution-time claim is made.

### Exact correction test commands and results

The following commands ran in
`/workspace/scratch/03904059ffe0/receiving/caller-contract-work` unless noted.

Before either correction:

```sh
node --test --test-reporter=tap --test-name-pattern='original authority ages|pre-source|later original|object populations|node exhaustion|long object keys|diagnostics are capped|deep diagnostic' tests/r0040-caller-contract.test.cjs
```

`caller-contract-review-red.tap`: **11 tests, 2 pass, 9 RED failures**.
The two later-timestamp boundary controls already passed. The false-positive
and truthful-negative lower-bound cases and all five resource-bound cases
failed for the reported behavior.

After the isolated F1 correction:

```sh
node --test --test-reporter=tap --test-name-pattern='original authority ages|pre-source|later original|inclusive boundary|post-expiry' tests/r0040-caller-contract.test.cjs
```

`caller-contract-review-f1-green.tap`: **8/8 pass**, exit 0.

After the isolated F2 correction:

```sh
node --test --test-reporter=tap --test-name-pattern='object populations|node exhaustion|long object keys|diagnostics are capped|deep diagnostic|unknown, inherited' tests/r0040-caller-contract.test.cjs
```

`caller-contract-review-f2-green.tap`: **6/6 pass**, exit 0.

Complete scratch run:

```sh
node --test --test-reporter=tap tests/r0040-caller-contract.test.cjs
```

`caller-contract-review-green.tap`: **106/106 pass**, exit 0.

After materializing the exact corrected files, from
`/workspace/scratch/03904059ffe0/salah_widget`:

```sh
node --test --test-reporter=tap tests/r0040-caller-contract.test.cjs
node --check tools/qa/r0040/caller-contract.cjs
node --check tests/r0040-caller-contract.test.cjs
```

`caller-contract-review-materialized.tap`: **106 tests, 106 pass, 0 fail,
0 cancelled, 0 skipped, 0 todo**, exit 0. Both syntax checks exit 0.
These are focused synthetic controls; no broader suite or runtime pass is
substituted by this report.

### Current exact source hashes

| Repo path | Corrected SHA-256 |
|---|---|
| `tools/qa/r0040/caller-contract.cjs` | `c12b1d3434bd4b6b42f353a7d45bd1006bf5de6adf33fffb7a143b84f855f72c` |
| `tests/r0040-caller-contract.test.cjs` | `9bec4f929e657e0cc15dacb4a07409147727fa366fe070a8537b49dfbd2a3afb` |
| `docs/state-contracts/R0040-caller-contract.md` | `82758e17e65c7308679497489f5b0ae04c1bca7e21273ea627a06f423c2849c4` |

The fixed capability sources were rehashed after materialization and retain
the original supervisor `68dbadbc…aa2d`, wrapper `c9f03370…aec` and smoke
`f64d654c…d4b` identities recorded above. No change was made to them, a controller,
runtime, browser, registry or acceptance gate.

The corrections are frozen at the hashes above for root's narrow independent
delta verification. The author does not claim that the pending review has
passed or that either finding's correction confers acquisition authority.
