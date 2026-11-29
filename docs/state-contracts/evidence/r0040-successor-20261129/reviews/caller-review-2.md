# R0040 caller contract — independent F1/F2 correction check

Report state: **FINAL**  
Verdict: **PASS — F1/F2 delta only**

## Reviewer attestation and frozen identity

- Reviewer: ChatGPT delegated non-author reviewer `/root/review_caller`, the reviewer who reported F1 and F2 in `caller-review-1.md`.
- Author context reuse: **no**. I received the correction scope and claimed hashes/results, then inspected and tested the corrected source independently. Author-reported test results were not treated as my own evidence.
- Other-reviewer visibility: **no**. I did not read another review or exchange findings with another reviewer.
- Scope: verify the actual F1/F2 corrections and material regressions of those findings; no repeat of the broad source review and no acceptance authority.
- Repository: `/workspace/scratch/03904059ffe0/salah_widget`.
- Supplied base and observed `HEAD`: `70c77f69191153cd6da2d63280936c67e8a1c3f6`.

| Corrected frozen file | Verified SHA-256 |
| --- | --- |
| `tools/qa/r0040/caller-contract.cjs` | `c12b1d3434bd4b6b42f353a7d45bd1006bf5de6adf33fffb7a143b84f855f72c` |
| `tests/r0040-caller-contract.test.cjs` | `9bec4f929e657e0cc15dacb4a07409147727fa366fe070a8537b49dfbd2a3afb` |
| `docs/state-contracts/R0040-caller-contract.md` | `82758e17e65c7308679497489f5b0ae04c1bca7e21273ea627a06f423c2849c4` |

The fixed supervisor still hashes to `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d`. No repository changes, staging, commits, pushes, comments, browser/server launches or native acquisition were performed. This report is a scratch artifact. The earlier GAP-REVISE report remains accurate for its original frozen bytes.

## F1 disposition — resolved

**Corrected source:** `caller-contract.cjs`, lines 323–335; documentation lines 180–193; added controls at test lines 400–436.

Eligibility now requires the logical observation time to be at least both original timestamps and at most the original inclusive cutoff. This is equivalent to requiring both original ages in inclusive `0..900000`. The same observation function is used by the initial and terminal validators. The independent monotonic deadline check remains immediately above it at lines 319–321.

I reran the original reviewer probes unchanged. With original timestamps `1000` and `2000`:

| Observation | Corrected result |
| --- | --- |
| Positive eligibility/precipitation claims at `0`, `999`, `1000`, `1999` | Not admitted; continuation false; eligibility and unauthorized-precipitation observation diagnostics retained |
| Positive claim at the later original timestamp `2000` | Admitted |
| Positive claim at inclusive cutoff `901000` | Admitted |
| Honest false authority at first expired time `901001` | Admitted |
| Honest false authority at pre-receipt time `1999` | Admitted by both initial and terminal validators |

The focused suite also checks the timestamp ordering reversed (`2000/1000`) and preserves input immutability. False claims remain complete negative observations (`contractValid: true`, `admitted: false`); the correction does not relabel them as malformed data or mutate them. Documentation now states both lower bounds, the inclusive cutoff, and the possibility of an empty eligible interval. No unresolved F1 gap remains in the reviewed bytes.

## F2 disposition — resolved within the documented supplied-data interface

**Corrected source:** `caller-contract.cjs`, lines 35–75, 84–124 and 443–452; documentation lines 69–84; added controls at test lines 439–494.

The validator now stops data traversal on the first invalid value or limit, shares the 100,000-value budget across one invocation, bounds ordinary objects to 128 own members and keys to 256 characters, and reads individual descriptors only after checking those limits. Diagnostics are capped at 64 records and 512 characters per reported path. Count or path truncation sets `diagnosticsTruncated: true` and forces schema/admission failure.

The original reviewer probes now produce:

| Probe | Original result | Corrected result |
| --- | --- | --- |
| 101,000-field object | 1,001 `DATA_LIMIT` diagnostics | One `OBJECT_MEMBER_LIMIT` diagnostic at `expected` |
| 1,000,001-character key | A diagnostic path of 1,000,010 characters | One `OBJECT_KEY_LIMIT` diagnostic; longest path 8 characters |

The focused controls additionally verify aggregate node exhaustion produces one limit diagnostic, deep-path truncation is explicit and bounded, error-count truncation is explicit, and the existing accessor/proxy/inherited/sparse/cyclic/non-JSON rejection controls remain green.

The documentation accurately limits this claim: ordinary own-key enumeration occurs before member-count rejection, and upstream object construction/JSON parsing are outside the validator's traversal and diagnostic bounds. This limitation does not reopen the reported unbounded diagnostic output or continued recursive traversal. No unresolved F2 gap remains in the reviewed bytes.

## Independent execution evidence

Runtime: Node `v24.22.3`.

I executed the focused F1/F2 population with:

```sh
node --test --test-reporter=tap --test-name-pattern='both original authority ages|honest pre-source|eligibility begins|authority admits the inclusive|false post-expiry|oversized object populations|aggregate node exhaustion|long object keys|schema diagnostics are capped|deep diagnostic paths|unknown, inherited' tests/r0040-caller-contract.test.cjs
```

Observed result: **14 tests, 14 pass, 0 fail, 0 cancelled, 0 skipped**. This comprises eight authority controls and six bounded-data/malformed-data controls. I did not rerun or claim the author's full 106-control result.

I also executed the previously delivered unchanged scratch probe:

```sh
node /workspace/scratch/03904059ffe0/receiving/caller-review-1-probes.cjs /workspace/scratch/03904059ffe0/salah_widget
```

Its printed module/test hashes matched this correction packet, and its observed results are summarized above. It performed no runtime acquisition or filesystem write.

## Final decision and limits

**PASS for correction of F1 and F2.** No material regression was observed within this narrow scope. No further change is requested by this delta review.

This conclusion does not authenticate DOM/CSS/network/process witnesses, prove gate ordering in an executing caller, qualify a runtime, admit a capture recipe, or close R003F/A2 visual or receiving obligations. Existing prototype-only and external-evidence limits remain. Repository-wide registration, whole-tree verification and integration decisions belong to the root task.
