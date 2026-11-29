# R0040 initial supervisor witness — bounded non-author design review

**Report state: FINAL**  
**Disposition: GAP-REVISE**

The proposed clock projection, retained-role witness, one-time publication, and initial/terminal identity joins are coherent as a prospective design. One P2 clarification is required: the bounded initial-lease read must govern the supervisor's existing active and cleanup lease-read paths, not only an added positive-witness check. The existing helper can bypass the intended bound before that new check is reached.

This is a design disposition. It is neither an implementation result nor acquisition, acceptance, lifecycle, merge, or release authority. The already identified FD-lifetime repair remains a separate instrument change.

## Reviewer attestation and immutable inputs

| Field | Attestation |
|---|---|
| Reviewer | `/root/review_engineering`, host-designated GPT-6 Astra Pro; no separate runtime identity attestation |
| Context reuse | Yes. This continues the same reviewer conversation after earlier capture reviews. It is not presented as a fresh conversation. No authoring role was taken. |
| Other review visibility | No other review reports, agent-list summaries, or author discussions were consulted for this design assessment. |
| Packet | `/workspace/scratch/03904059ffe0/receiving/supervisor-initial-design-packet.json` |
| Packet SHA-256 | `b3d8e3bbb96bba90fcb6b99454751786e82a113a01dfcd85505590fd691d07ae` |
| Subject commit | `709914c9a53074b1e23b7346c02be35fdfd493fa` |
| Subject tree | `5c04e3eeeda68547f7a41abe9c14974bce470327` |
| Execution boundary | Source/design inspection only. No source changes, source tests, supervision fixture processes, browser/server acquisition, GitHub publication, commit or push. Only this review report was written. |

The packet hash was checked first. Every listed input was then checked for exact byte count and SHA-256 before substantive inspection. All five repository inputs additionally matched their Git blob bytes at the exact subject commit, and that commit's tree matched the supplied tree identity.

| Input | Bytes | SHA-256 |
|---|---:|---|
| `receiving/supervisor-initial-witness-design.md` | 19,457 | `0dcbcdb8186c1f280081e5f75c7f77eb74ec4920dfd3091031fc220d8c543ccf` |
| `tools/qa/r0040/capability/pidfd-supervisor.py` | 16,633 | `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d` |
| `tools/qa/r0040/capability/run-capability.py` | 15,734 | `c9f03370dc67a17bf55be0bb29f94152fda950b2ddebda200fb1052ecfad6aec` |
| `tools/qa/r0040/capability/capability-smoke.cjs` | 9,670 | `f64d654c76f53b687c269726d4ce651d39a343faf1f7a562c68bb371bb504d4b` |
| `tools/qa/r0040/caller-contract.cjs` | 32,054 | `d8190b1e7bade2138cd815ec2948bedace64f90460e8c8be49eaecc5aa3f4637` |
| `docs/state-contracts/R0040-caller-contract.md` | 23,507 | `47985cd1011292c28ccf6a2a28e663a302b7c270c901bea8b9489f9111d2f15e` |

## Required design clarification

### D1 — P2 — Put the bounded lease read on every witness-mode supervisor path that can consume the lease

**Evidence:** The design specifies one bounded read for the exact initial-lease bytes at lines 94–99 and preservation of the original timeout at lines 107–115. Its failure plan also requires malformed or unavailable evidence to refuse continuation while owned cleanup proceeds.

The existing `pidfd-supervisor.py` helper at lines 33–37 first obtains a path's size and then calls `path.read_bytes()`. It does not limit the actual read, check the opened object's file kind, or bind the size check and bytes to the same opened descriptor. `read_lease` invokes this helper at line 168. `tracker.tick()` calls `read_lease` at line 161, and the active loop invokes that tick at line 292 **before** reaching its deadline check at line 294. Cleanup calls the same path at lines 304, 327 and through `signal_all`.

Consequently, placing a separate bounded read only at the new witness issuance point leaves an earlier unbounded/multiple-open read in the active path and the same read in cleanup. For example, a regular lease can grow or be replaced after its size check, so the subsequent read is not constrained by the stated 64 KiB limit. A nonregular lease is not rejected by file-kind validation before the current open/read. These are source-level counterexamples; no such runtime event or hang was produced in this review.

**Why this is a design gap:** The new positive-witness reader is not sufficient by itself to establish the design's bounded lease-consumption and cleanup behavior. The plan needs to say explicitly how that reader replaces or governs the earlier active/cleanup accesses in required-witness mode. This is not a request to relax the timeout or add a second supervisor.

**Minimal revision:** Specify a single witness-mode lease-reading primitive used by both ordinary tracker processing and witness construction, including cleanup reads. Open without blocking on a nonregular input, verify the opened descriptor is a regular file, and read at most the permitted byte limit plus a one-byte overflow discriminator. Parse, hash and preserve the exact bytes from that same bounded read; do not re-open a mutable path to obtain the allegedly corresponding digest or snapshot. A nonregular or oversized input must produce retained failure information and must not cause a fallback to the old reader. Preserve bounded retries for genuinely incomplete non-atomic JSON, the original start/budget, and ownership of all existing PID fds. Legacy API compatibility can remain explicit without exempting required-witness mode from this rule.

**Discriminating implementation controls:**

- Make a lease change size or backing object between a path-size observation and byte acquisition. The proposed implementation must never read an unbounded body or hash bytes different from the parsed initial lease.
- Supply a nonregular lease and require prompt refusal without waiting for a writer. Exercise both active and cleanup tracker paths, not just the witness helper in isolation.
- Publish a valid initial witness, then replace the mutable terminal lease with an invalid/nonregular input. Preserve the initial witness and initial-lease snapshot exactly, retain a terminal failure, and keep existing descriptor cleanup ownership intact.
- Retain the ordinary partial-JSON-then-complete-JSON case inside the unchanged original deadline. It must neither grant a renewed budget nor enter a legacy-read fallback.

These are proposed falsification controls, not executed outcomes. A clarification that explicitly places the required bounded read on the shared active and cleanup path resolves this design finding; implementation behavior must then be verified separately.

## Other reviewed design relationships

### Clock projection and original window

The original `started = time.monotonic()` is taken at supervisor line 263 before `Popen`; keeping that code point avoids refreshing the acquisition budget after a slow spawn or delayed lease. Retaining raw finite binary64 start/duration values, while deriving the integer contract fields from their exact rational values, correctly separates observation from projection.

For raw interval `[s, d)`, where `d = s + duration` in exact rational arithmetic, the design uses `S = ceil(1000s)`, `D = floor(1000d)`, and observation `T = floor(1000t)`. If `S <= T < D`, then `t >= S/1000 >= s` and `t < D/1000 <= d`. Thus the projected acceptance cannot include a partial bucket outside the raw interval. It may deliberately reject valid fractional edge buckets. The stated `10.00025`/`1.0005` example projects to `[10001,11000)` as intended.

This fits the existing comparator's safe-integer, positive-span and half-open interval checks at `caller-contract.cjs` lines 204–209, 332–334 and 449–451. The raw guard remains an additional check, and neither cleanup grace contributes to the acquisition interval. Requiring an independently established Linux monotonic clock and time-namespace match is essential; the design correctly refuses substitution of Node/page elapsed time or UTC. Its clock identity/metadata must be fixed concretely in the implementation and adapter review, rather than accepted because two caller strings happen to match.

### Process roles, retention and readiness

The planned positive transition properly requires more than the existing `owned-process-observed` or `browser-lease-bound` events. Current `record` emits observation before opening a PID fd, and current `read_lease` can select a historical executable-matching record without checking the retained map. Neither current event therefore suffices for the proposed positive witness.

The design requires the direct `Popen` driver, the distinct lease-selected browser, correct PPID/session/boot/start/executable joins, two matching retained keys, non-signalling descriptor readiness checks, and a subsequent identity/state check. Those requirements align with the comparator's process relationships at lines 215–224 and its caller-executable bindings at lines 320–321. Current `/proc` observations and retained descriptor ownership remain the producer's responsibility; a pure comparator does not acquire those facts.

The positive record is an observation of retained identities at the declared acquisition stage. It should not be interpreted as a promise of future liveness. The design correctly retains later exit/failure as terminal negative evidence instead of rewriting the initial snapshot.

### Complete-file custody and trusted origin

Private preparation followed by an exclusive no-replace final publication is a suitable complete-file boundary for the proposed one-shot artifact. Retaining a separate immutable copy of the exact initial lease avoids relying on the mutable lease after the driver rewrites it at termination. The witness's `initialLease` identity must identify that retained snapshot; the terminal lease remains a different role.

The producer-recorded initial digest, independently retained original bytes, and terminal link give the future adapter a stable identity chain. The design also accurately discloses that same-UID file ownership alone does not authenticate the writer against a malicious driver. Its minimal file route therefore depends on the pinned reviewed caller's non-writing behavior and independent custody checks. It must not be advertised as a stronger OS-enforced writer boundary. The reserved pipe alternative belongs to a separately required trust boundary, not to an invented qualification claim here.

### Lease/owner joins, continuation and terminal failure

The current Node source writes an initial `released:false` lease before connect and later rewrites it with actual exit data (`capability-smoke.cjs` lines 61–65 and 102–103). The design correctly requires the actual schema, supervisor PID, owner hash and observed browser identity for the initial role, and keeps the final lease independent.

The trusted expectation must continue to come from independent caller/source policy and actual start-time observations, as required by the existing contract. Building it from a verified supervisor-produced snapshot is appropriate; copying unverified caller assertions into it is not. The design preserves live `admitDocument` use before document two and requires separate terminal witness readback. A later matching digest cannot establish that the initial continuation gate happened at the right time.

Failure handling remains with the canonical supervisor. No positive issue point exists in cleanup; file collisions, unavailable evidence, expired windows and uncertain identity joins must retain a negative outcome. Opt-in library compatibility is correctly distinguished from mandatory witness use for every prospective caller-contract acquisition. The coordinated supervisor pin increment also keeps old receipts and historical recipes bound to their original source instead of silently rebinding them.

## Separate FD-lifetime repair

The reported post-open exception defect is supported by the exact source: `pidfd_open` can return a local descriptor at line 124, `process_stat` can then raise, and the handlers at lines 129–132 do not close that unretained local descriptor. `close()` only visits the retained map. This is distinct from absence of an initial positive witness.

The proposed single-owner/finally correction is appropriate in principle. Its implementation must distinguish successful transfer into the retained map from a still-local descriptor, including interruption during the transfer, so that it neither leaks an untransferred handle nor prematurely closes/double-closes a transferred one. The positive and failing post-open fixtures should remain separate from witness controls. No runtime frequency, successful repair, or passing fixture result is asserted in this design review.

## Disposition boundary

Revise D1 to state the shared bounded lease-read obligation explicitly, then bind the revised design for a narrow recheck. No owner permission question is required by this finding: it is a clarification within the commissioned engineering. Implementation, synthetic controls, actual adapter review and any process/acquisition execution remain separate later evidence. The report does not close any R0040 lifecycle or acceptance obligation.
