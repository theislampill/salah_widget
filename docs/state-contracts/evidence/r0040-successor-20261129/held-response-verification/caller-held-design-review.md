# R0040 held-Moon response proposal — independent design review

Report state: **FINAL**  
Verdict: **GAP-REVISE**

## Attestation and scope

Reviewer: ChatGPT delegated non-author reviewer `/root/review_caller`. This is an honest continuation of my earlier independent caller-contract reviews, not a fresh conversation. My own earlier source-review context was used. I did not consult other review reports, new author discussion outside the supplied proposal, or agent summaries/status lists.

This review covers the supplied proposal against the exact six packet inputs. It is a source/design analysis, not an implemented-validator result. No module or capture recipe was imported or executed, no test was run, and no browser, server, acquisition process or workflow was launched. Only read/hash utilities and creation of this scratch report were used. No repository source edit, publication, owner permission request, acceptance or lifecycle closure occurred.

The packet declares subject commit `709914c9a53074b1e23b7346c02be35fdfd493fa`. Packet SHA-256 was verified before reading it: `0ffffa2159b55644d3431f0f205764567c1daa49ebc5fce69c531bc38e60ce62`. All six input hashes and byte counts matched before inspection:

| Input | Bytes | SHA-256 |
| --- | ---: | --- |
| `receiving/caller-held-response-design.md` | 34743 | `02051905734bef2a228bc47d546f14a461bbcdcf6f8704f358eb65e3e529bc35` |
| `tools/qa/r0040/caller-contract.cjs` | 32054 | `d8190b1e7bade2138cd815ec2948bedace64f90460e8c8be49eaecc5aa3f4637` |
| `tests/r0040-caller-contract.test.cjs` | 38740 | `9ceb51168820f2c1e1a96612685b7c5c9573b8082e18cde548208dee99566876` |
| `docs/state-contracts/R0040-caller-contract.md` | 23507 | `47985cd1011292c28ccf6a2a28e663a302b7c270c901bea8b9489f9111d2f15e` |
| `receiving/held-design-exact-r003f_capture.cjs` | 54327 | `bef7d68f46112993d3790e6fa9538668c891ed6d6e694b2553a40a63acfcf662` |
| `receiving/held-design-exact-r0033_isolation.cjs` | 12205 | `2aef5788ea21cf33a201348e2e4ab901c6d0a8d7c16251859411768cb4b8132a` |

The historical copies are the packet's exact bytes from commit `c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f`. They were read as text only. Their top-level/runtime behavior was not activated.

## Findings

### D1 — P2: Specify event-state comparisons, event cardinality and the terminal time bound explicitly

**Proposal sources:** lines 272–297, 334–377, 418–475. **Historical sources:** capture lines 107–110 and 147–149. **Existing contract:** terminal-time comparison at caller module lines 439–451.

The proposal requires complete event presence, an actual release-entry census agreeing with destroy calls, and empty final censuses. It does not yet specify the mechanical comparison between each reported census and the lifecycle events preceding that census. Calling a census an “actual snapshot” does not define how the pure validator rejects a contradiction between two supplied observations.

A paper trace illustrating the missing comparison is:

1. The live checkpoint reports response `R` held and pending.
2. Page close is requested.
3. `server-response-close(R)` is observed during the close call.
4. Page-close observation and close-call fulfillment occur.
5. `fixture-release-called` reports membership `[R]`, followed by a matching destroy call for `R` with already-closed/destroyed flags.
6. The final pending censuses are empty.

This satisfies the stated presence checks, the permitted cancellation-before-release ordering, and the local release-census/destroy-call equality. It contradicts the exact historical fixture: the response-close handler removes `R` from `heldAssets` at capture line 109, so the later release cannot enumerate it. The proposal's allowance for a real no-op destroy must not make this contradictory membership admissible. A response can be destroyed without its close notification yet being observed; that distinct case can remain allowed.

There is a related end-time omission. Lines 469–474 require all marks inside the acquisition window and `finishedMonotonicMs` at least the document/server final checkpoints. They do not expressly require the server final checkpoint after all required finalizer/callback observations, or finish time at least every observed event. For example, a server checkpoint at 62 and finish at 63 followed by a successful server callback at 64 would satisfy the stated finish/checkpoint inequality while claiming the run finished before evidence it relies on. This is a specification counterexample, not an executed result.

**Required minimal revision:** Keep the existing event variants and fields, but define their admission predicates as an explicit per-identity replay/cross-check:

- A held attempt has one browser-request, one continuation return and one correlated server-hold. Define legal terminal-event multiplicity and mutually exclusive outcomes; a duplicate terminal event with a new ordinal is not made consistent by ordinal uniqueness alone.
- At each checkpoint and release-entry mark, compare the **observed** pending populations with the population implied by the preceding recorded request/hold/terminal/close facts. Do not replace, filter or synthesize the observed census from that derivation. A mismatch is retained negative evidence.
- In particular, the fixture release-entry set must equal the not-yet-closed held-response set at that point, and its destroy-call population must match that set. Define the cardinality of the per-document release and the separate finalizer release/callback sequence.
- The relevant final checkpoint must follow all observations required to establish that document/server result. `finishedMonotonicMs` must be at least every retained mark, as well as every final checkpoint, and remain strictly before the original deadline.

Preserve the proposal's deliberate freedom between continuation-return and server arrival, between page-close observation and close-call fulfillment, and for cancellation/response-close during the close call. The revision needs only observable partial orders and consistency checks, not an artificial total causal ordering of independent callbacks.

### D2 — P2: Define retirement and reuse rules for context and socket identities

**Proposal sources:** lines 176–182, 293–297, 443–475 and 558–560. **Historical sources:** capture lines 459–475, 704–708 and 985–993.

The proposal explicitly makes response IDs unique across the run and prevents page-ID reuse. It permits shared contexts and sockets, appropriately. It does not yet give equivalent lifetime constraints for the context and socket identities, although the proposed negative-test list mentions identity reuse across pages.

Two concrete inconsistent cases need a declared comparison outcome:

- Document one has `contextId: C`, `closeMethod: 'context.close'`, and fulfilled close evidence; a later document names `C` again. New page/response IDs alone do not make that reuse valid. The historical non-shared path creates a new context for the next document after closing the prior context. The shared path closes pages while keeping their context, a different operation.
- Socket ID `S` has a recorded `socket-close`, then a later held response names `S` as its connection. Without an explicit no-rebinding/retirement rule, the earlier close could be reused as terminal closure evidence for the later response. Sharing an actually live connection is valid; reusing a closed connection's identity for a different connection is not.

**Required minimal revision:** State that each context/socket identifier binds one actual object for its lifetime and cannot be reassigned. After a successful `context.close`, no later held document may use that context identity; `page.close` may preserve the shared context. Each held socket has one first-association identity and at most one close observation; no later held attempt may attach to that ID after its recorded close. All referenced socket IDs must join the one run's bound fixture record. Make these rules explicit admission checks using the fields already proposed. Keep repeated references to a genuinely shared live socket/context legal and retain contradictory or repeated raw observations as negatives.

No additional global request-ID namespace is necessary: existing request IDs are scoped by their enclosing document, and response/page identity rules can join them without broadening the public API.

## Supported parts of the design

The main representation choice is sound. The historical server adds the two named Moon responses to a set and returns before file checks, headers or body streaming (capture lines 82 and 101–126). The isolation helper continues local-origin requests and separately aborts denied ones (isolation lines 55–59 and 95–101). A pending server hold is therefore neither a completed served response nor a route abort. The proposed closed `hold` variant correctly separates intended source identity from a delivered body and forbids fabricated status/MIME/body-hash fields, including null placeholders.

The proposal also preserves the narrow scope: exact two asset paths, exact loopback origin/query/method/type/count, immutable source inventory, no main-document or positive-CSS use, and no relaxation of the health-only empty-404 rule. Existing dense own-array membership, descriptor/proxy rejection and bounded data/diagnostic rules can apply recursively to the new closed records through the existing preflight; no new permissive population mechanism is required.

The proposed gate timing is explicit: retain the live pre-close snapshot, observe per-document cleanup, then call and honor the existing synchronous initial gate before creating/navigating page two. It preserves the terminal validator's inability to prove that historical call order from a later receipt alone. Fresh handoff/deadline checks and independent raw-transcript receiving remain producer obligations. The original acquisition deadline, separate weather clock, fixed cleanup windows, common lock, PID-fd and process cleanup boundary are preserved. These statements are supported by proposal lines 379–426 and 477–512; they do not amount to executed producer evidence.

The original capture's per-cell JSON precedes page/context close and release (lines 702–708); its finalizer calls release again and does not await the server-close callback (lines 1002–1013). The design accurately preserves these distinctions and acknowledges that the historical artifacts do not contain the required future event stream. A required request-failed callback that the actual engine cannot expose must remain a producer limitation, as proposal lines 530–534 state; it must not be manufactured from a page-close return.

## Decision and limits

**GAP-REVISE.** Resolve D1 and D2 in the design before treating it as a complete implementation target. Both revisions use the existing proposed fields and can remain a small consistency specification; no extra launcher, recorder API, generic HTTP-body representation or owner permission question is needed for the commissioned engineering.

The missing prospective producer is an acknowledged prerequisite for a real handoff, not evidence that these observations occurred and not a reason to fabricate them. This review does not claim a failing or passing implemented hold validator, test execution, runtime admission, actual lifecycle ordering, raw-transcript authenticity, visual qualification, owner acceptance or audit closure.
