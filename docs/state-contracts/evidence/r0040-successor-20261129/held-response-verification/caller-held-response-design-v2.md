# Held-response design v2: bounded consistency addendum

Status: **author revision for narrow non-author recheck; no source implementation**.
This addendum supplements, and where stated corrects, the preserved v1 design.
It introduces no new API, event variant, field, route or status allowance.

| Frozen input | SHA-256 |
|---|---|
| `caller-held-response-design.md` | `02051905734bef2a228bc47d546f14a461bbcdcf6f8704f358eb65e3e529bc35` |
| Final independent `caller-held-design-review.md` | `de7fe61cb1092494fd8e19823426a405b3f249fc90eb989039c58ead04eba526` |

The final review returned **GAP-REVISE**, with D1 covering lifecycle replay,
event multiplicity and end-time ordering, and D2 covering context/socket
retirement. This addendum resolves those specification gaps; it does not claim
that a reviewed or implemented validator already resolves them.

## D1. Exact event multiplicity and pending-population replay

### Identity and multiplicity

Request identity remains `(document.id, requestId)`. Response and page IDs are
unique across the run. Existing exact declared-request counts remain mandatory.
Each event retains its actual mark; a new ordinal does not make a duplicate
event valid. For admission, the following cardinalities are exact:

| Scope | Required events and constraints |
|---|---|
| Each held request | One `browser-request`, one `route-continue-returned` and one correlated `server-hold`. The browser request precedes both other observations; their mutual order remains unrestricted. All three precede the live checkpoint. |
| Each held request's terminal outcome | Exactly one event from `browser-request-failed` / `browser-request-finished`. They are mutually exclusive and neither can repeat. Only the failed outcome satisfies the no-response hold observation. Zero events is an incomplete, pending observation. |
| Each held response | One `server-hold` association and one `server-response-close` by its document final checkpoint. Zero close events leaves it pending; a second close event contradicts that identity's lifecycle. One response cannot join multiple requests. |
| Each held document's page | One `page-close-requested`, one `page-close-observed` and exactly one settlement from `close-call-fulfilled` / `close-call-rejected`. Admission requires fulfillment. Duplicates and both settlements reject. |
| Each held document's release | One `fixture-release-called` and one `fixture-release-returned`. Exactly one `response-destroy-called` for each response in the release-entry census and none for other responses. Each destroy lies between the release invocation and return. Empty membership requires zero destroys. |
| Whole fixture finalizer | One `final-release-called`, one `final-release-returned`, one `server-close-called` and one `server-close-callback`. The callback must report `ok: true` for admission. Finalizer destroy membership follows the same exact entry-census rule; admission requires the finalizer census to be empty. |
| Whole fixture | One `server-listening`. Each referenced socket has one `held-socket-observed` and at most one `socket-close`; a completed admitted terminal requires one close for every referenced socket. |

All these counts apply to the complete retained population, not a selected
subset of events. A well-shaped missing or negative outcome remains raw
negative evidence; duplicated or contradictory identity/event claims reject
comparison. Neither the validator nor the producer may delete an inconvenient
event to recover admission.

### Replay and cross-check

Replay supplied events by their unique observation ordinals, retaining the
allowed independent callback orderings. The validator derives comparison
populations in local memory; it does **not** replace observed arrays with those
derived populations.

The first-document gate applies the per-document rules to its supplied first
envelope. Terminal validation also replays the union of all document lifecycles
and the terminal fixture events for cross-document context/socket and whole-run
checks. The initial input has no terminal fixture record and does not assert
that those future terminal facts have already been observed.

1. A `browser-request` adds its held request identity to pending browser
   requests. Its unique failed/finished event removes it. Continuation,
   page-close, release and destroy observations do not remove it.
2. A `server-hold` adds its response identity to the fixture's pending held
   responses. Its unique `server-response-close` removes it. A destroy call,
   `destroyedBefore: true`, page close or release return does not remove it.
3. At each live and final checkpoint, compare the reported pending browser
   population with the replayed held-request population for that document.
   Compare the reported pending server population with the fixture's complete
   replayed not-yet-closed held-response population at that mark. Check the
   live `responses` rows against the same identities and their recorded states.
4. At each per-document or finalizer release invocation, the reported
   `responseIds` must equal the complete replayed pending held-response
   population immediately before the invocation. It is not merely a list
   agreeing with later destroy calls.
5. Comparisons include exact membership, multiplicity and the v1 ordering by
   first-observed identity. Unexpected/unbound census IDs, missing IDs or
   contradictory empty populations reject; do not filter, sort, normalize,
   synthesize or silently repair the supplied arrays.

**Correction to v1's no-op discussion:** if `server-response-close(R)` precedes
release entry, `R` has already been removed from `heldAssets` and cannot appear
in that entry census or its destroy population. The review's close-then-release-
`[R]` counterexample must reject. A response with `destroyedBefore: true` whose
close notification has **not** yet occurred remains pending and can legitimately
receive a no-op destroy during release. The actual close notification is still
required later; the destroyed flag cannot manufacture it.

Do not impose the opposite unsupported rule that response close must follow
destroy. Cancellation/response close during the page-close call remains legal,
and response close after release entry can precede a later recorded no-op
destroy within that release. Each supplied `closedBefore` observation must agree
with whether that response's close notification precedes the destroy mark.
An already-closed object cannot re-enter a later release census.

Page-close observation and fulfilled close-call settlement both precede
per-document release; their mutual order remains unrestricted. Browser failure
and server response close may occur after the close invocation but before
either observation. The live checkpoint still precedes the close invocation.
No terminal HTTP status/MIME/body digest is manufactured from these events.

### Final-checkpoint and finished ordering

The following comparisons are mandatory, in addition to every v1 deadline
constraint:

- A document's final checkpoint follows **every event in that document's
  lifecycle**, including its request terminal events, response close events
  and release return. Its reported pending populations equal the replayed
  populations and are empty for admission.
- The whole-fixture finalizer release follows all document final checkpoints.
  Its return follows its invocation and any finalizer destroy calls.
  `server-close-called` follows that return; the actual callback follows the
  close invocation.
- The fixture's final checkpoint follows **all** retained server events and
  all document final checkpoints. It therefore cannot precede a required
  socket close or server-close callback. Its observed pending-response and
  open-held-socket censuses must match replay and be empty for admission.
- “Follows” means a greater ordinal with a nondecreasing monotonic timestamp.
  Same-millisecond observations are allowed; ordinal uniqueness does not
  replace cardinality or state consistency.
- `finishedMonotonicMs` is at least the timestamp of **every retained mark**,
  including all document/server events and all checkpoints. It remains
  strictly before the unchanged whole-run deadline. A final checkpoint at 62,
  finish at 63 and required callback at 64 rejects on both final-checkpoint
  ordering and finish-time coverage.

The original live timestamp, source/request population and per-document
snapshot remain intact. Page-one final cleanup and a fresh in-window handoff
still precede the initial continuation gate; page two requires its own cleanup
before terminal handoff. The producer must honor the gate and recheck the
original deadline before page two. Terminal replay cannot backdate a skipped,
failed or late gate, and pure validation still cannot authenticate the actual
execution order.

## D2. One actual object per context/socket identity

Each context and socket ID binds one actual object for its lifetime. It cannot
be rebound or reset. The independently retained transcript must carry the real
object association; these rules compare supplied facts, not physical objects.

For contexts, a document whose pinned `closeMethod` is `context.close` and whose
close call is fulfilled retires that `contextId`. No later held document may
name that context, even with new page/request/response IDs or an earlier claimed
event time. A rejected close remains negative and cannot authorize continuation.
`page.close` retires the page only: later documents may reuse the same still-live
shared context, with fresh page IDs. The context rule uses the existing close
method, fulfillment mark and ordered document population; no new context event
or public entry point is needed.

For sockets:

- Every `server-hold.socketId` joins exactly one `held-socket-observed` identity
  in the same run's bound fixture record. That first association precedes its
  first server-hold reference and any close observation.
- `socket-close(S)` retires `S`. No later `server-hold` may attach a response to
  `S`, and a second first-association or close event for `S` cannot reset its
  lifetime. An old close cannot satisfy a later response's socket lifetime.
- Multiple responses/documents may reference `S` while it remains live. The
  socket's single close event need not occur at a document boundary and does
  not substitute for individual server-response-close observations.
- Replay open held sockets by adding the first association and removing the
  unique actual close. Compare that derived population to the fixture's
  observed `openHeldSocketIds` at its final checkpoint; never fabricate the
  observed census from the derivation.

These rules preserve genuine live sharing and reject identity reuse after
closure. Contradictory raw records remain retained as negatives.

## Bounded implementation plan after narrow recheck

1. Freeze v1, this addendum and the non-author recheck result. Keep the existing
   API, preflight bounds, array/descriptor protections and admission flags.
2. Add focused RED cases to the existing caller test file against the current
   module: close-before-release stale membership; duplicate/mutually exclusive
   events; contradictory checkpoints; terminal callback after claimed finish;
   closed context/socket reuse; and incomplete initial lifecycle.
3. Implement the already-proposed two-Moon-path tagged union, conditional
   lifecycle/witness shapes and the explicit comparison replay above in
   `tools/qa/r0040/caller-contract.cjs`. Use existing strict data guards and
   bounded diagnostics; no I/O, execution adapter, recorder or new public API.
4. In the same focused test file, verify positive live context/socket sharing,
   close during page-close before promise settlement, destroyed-but-not-yet-
   closed no-op, empty release, same-millisecond ordered events, independent
   page-two cleanup and complete terminal evidence. Preserve existing main/CSS,
   health-404, source, lease, clock and dense-array controls.
5. Update only `docs/state-contracts/R0040-caller-contract.md` with the exact
   conditional schema, replay rules, missing-evidence behavior and unchanged
   producer/authentication boundary. Retain exact RED/GREEN commands and outputs
   in scratch; freeze and hash the three owned files for non-author review.
6. Root owns the later canonical supervisor-pin union, registry/full-gate
   coordination and publication. This author increment makes no supervisor,
   capability-wrapper, registry, CI or capture changes.

No code/test change or execution occurred while preparing this addendum.
The existing original design and final review are preserved byte-for-byte.
The current work remains source/design comparison only, with no runtime,
native, physical, human-acceptance or lifecycle-closure claim.
