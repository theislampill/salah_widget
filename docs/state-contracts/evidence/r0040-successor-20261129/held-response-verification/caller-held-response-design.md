# R0040 held Moon responses: source investigation and proposed contract

Status: **read-only design for root review; no implementation or runtime admission**.
Prepared 2026-11-29 for the delegated request concerning
[R003F #145 comment 7253496646](https://github.com/theislampill/salah_widget/issues/145#issuecomment-7253496646).
The comment is task context supplied by root. The code findings below were
verified directly against local, commit-pinned Git objects, without importing or
executing the historical capture recipe.

## 1. Finding and recommendation

The historical initial-tier Moon fixture intentionally accepts requests for
two named local HTTP paths and holds their server responses without sending
headers or a body.
Its browser isolation route continues those requests to the fixture server.
Neither `serve` nor `abort` truthfully describes this operation in the current
caller contract.

Add a narrow, explicitly trusted `hold` route variant for only the named
initial-tier Moon assets. Keep intended source identity separate from delivered
body identity. An actual held request has **no `responseStatus`,
`responseMime` or `bodySha256` field**. Those fields must not become `200`,
`null`, an empty string or the empty-body hash.

Preserve the pre-close document/request/CSS observation, including genuinely
pending responses. Add separately timed observations of the page close call,
page close event, fixture release call, individual destroy calls, browser
request terminal events, server response close events and eventual socket
closure. These are different facts.

For the existing `admitDocument` API, the positive continuation check should
occur **after page one's actual per-document hold cleanup has been observed,
and before page two is created or navigated**. The original page-one snapshot
remains a snapshot of pending held responses; attaching later lifecycle facts
does not rewrite it into a successful HTTP response. An incomplete lifecycle
must retain its available observations and return `admitted: false` and
`continueToNextDocument: false`.

The historical recipe does not emit the necessary per-attempt lifecycle
evidence. A pure validator extension cannot create that evidence. A separately
reviewed and pinned prospective producer is a prerequisite to any real handoff.

## 2. Exact source identities examined

| Item | Verified identity |
|---|---|
| Historical capture owner | Commit `c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f`, `tools/qa/r003f_capture.cjs` |
| Historical capture SHA-256 | `bef7d68f46112993d3790e6fa9538668c891ed6d6e694b2553a40a63acfcf662` |
| Historical isolation dependency | Same commit, `tools/qa/r0033_isolation.cjs` |
| Isolation dependency SHA-256 | `2aef5788ea21cf33a201348e2e4ab901c6d0a8d7c16251859411768cb4b8132a` |
| Canonical caller HEAD | `709914c9a53074b1e23b7346c02be35fdfd493fa` |
| Canonical tree | `5c04e3eeeda68547f7a41abe9c14974bce470327` |
| `tools/qa/r0040/caller-contract.cjs` | `d8190b1e7bade2138cd815ec2948bedace64f90460e8c8be49eaecc5aa3f4637` |
| `tests/r0040-caller-contract.test.cjs` | `9ceb51168820f2c1e1a96612685b7c5c9573b8082e18cde548208dee99566876` |
| `docs/state-contracts/R0040-caller-contract.md` | `47985cd1011292c28ccf6a2a28e663a302b7c270c901bea8b9489f9111d2f15e` |
| Fixed supervisor identity retained by the contract | `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d` |

The repository was clean at inspection. No code, test, registry, capability,
supervisor, fixture, or caller documentation file was changed for this design.

## 3. What the historical owner actually does

### Server behavior

The owner names exactly `/moon/assets/dem.bin.gz` and
`/moon/assets/colour.bin.gz`. `select()` enables holding exactly when
`tier === 'initial'`. On a matching request the handler adds the
`ServerResponse` object to a set, installs a `close` listener that removes it,
and returns. This branch precedes file resolution, file existence checks,
`writeHead`, `end` and creation of a file stream.
[Pinned source, lines 79–150](https://github.com/theislampill/salah_widget/blob/c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f/tools/qa/r003f_capture.cjs#L79-L150).

Consequences:

- No actual HTTP status or Content-Type has been sent by the hold branch.
  Reading Node's default `response.statusCode` is not a response observation.
- No completed response body exists to hash. The empty-body digest would be a
  false substitute for the missing completion.
- The branch itself does not establish that either intended source file exists
  or has any particular digest; it runs before the file checks.
- The set stores response objects, not a durable request/response identity,
  timestamp, page association, source identity or close outcome.
- A response can leave the set because the client closed it before
  `release()`. `release()` destroys only objects still in the set.
- Path selection uses `URL.pathname`. It does not settle exact request-query
  values or multiplicity. Those separate peer questions remain unresolved here.

The local-origin browser route takes `route.continue()`. The isolation ledger
records that route action, whereas explicit denied routes take `route.abort()`.
Its logged URL strips query information; its terminal request hooks primarily
check whether requests were routed. They do not supply the held-response
lifecycle required here.
[Pinned isolation source, lines 44–75 and 93–116](https://github.com/theislampill/salah_widget/blob/c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f/tools/qa/r0033_isolation.cjs#L44-L116).

### Close and release ordering

For a shared context the capture awaits `page.close()`. Otherwise it awaits
`ctx.context.close()`. It then records the optional `close-returned` turnover
event and calls `fixture.release()`. The per-cell JSON file is written **before**
that sequence. The optional `pagehide` listener is not a page-close witness.
[Pinned capture source, lines 467–515](https://github.com/theislampill/salah_widget/blob/c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f/tools/qa/r003f_capture.cjs#L467-L515)
and [lines 686–710](https://github.com/theislampill/salah_widget/blob/c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f/tools/qa/r003f_capture.cjs#L686-L710).

That source ordering establishes the order of the awaited call and subsequent
explicit release action on the successful path. It does **not** establish the
time of an underlying response or socket close:

- A browser can cancel a pending request during `page.close()`, before its
  promise resolves.
- A response-close callback can remove an object before release visits the set.
- An explicit `response.destroy()` can be a no-op on an already destroyed
  response; its invocation alone is not a close event.
- The release function neither awaits closure nor returns a completion census.
- If the awaited page/context close rejects, the later lines of that
  `finally` block are not reached by that path.

The main finalizer also closes the shared context/session, calls
`fixture.release()` again, and invokes `fixture.server.close()` without awaiting
its callback. This second release is a real action and must not disappear from
an eventual complete producer transcript.
[Pinned main, lines 976–1013](https://github.com/theislampill/salah_widget/blob/c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f/tools/qa/r003f_capture.cjs#L976-L1013).

The existing asset timing observers cover `/real-sky/native-data.js`, not these
two held Moon assets. Existing `Date.now()` deadlines, the original lock-owner
string check and the historical isolation helper are not evidence of the
current common PID-fd lease or its monotonic whole-run deadline.
[Pinned main, lines 899–938](https://github.com/theislampill/salah_widget/blob/c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f/tools/qa/r003f_capture.cjs#L899-L938).

## 4. Current canonical contract gap

The 709 route shape requires the four fields `sourcePath`, `bodySha256`,
`responseMime` and `responseStatus` for every request. `serve` requires real
response values; `abort` requires all four to be explicit `null`. Only these
two dispositions exist. Exact request counts and declared route bindings are
already checked.
[Canonical route and document checks](https://github.com/theislampill/salah_widget/blob/709914c9a53074b1e23b7346c02be35fdfd493fa/tools/qa/r0040/caller-contract.cjs#L227-L374).

Neither relabeling the hold as `serve` nor declaring it as `abort` is acceptable.
Making response fields generically optional would also weaken existing main
document, served source and positive CSS requirements. The extension should be
a closed tagged union whose absent fields have one narrow meaning.

Current terminal witnesses cover supervision, lease and lock terminal files;
there is no held-response transcript witness. Current document observations
have no page-close, release, response-close or socket-close fields.
[Canonical envelope and witness checks](https://github.com/theislampill/salah_widget/blob/709914c9a53074b1e23b7346c02be35fdfd493fa/tools/qa/r0040/caller-contract.cjs#L324-L455).

## 5. Proposed exact schema delta

This section is a **proposal**, not a declaration that these records already
exist or that the 709 validator accepts them. Names are fixed here so root can
review a concrete implementation target. Type names below denote complete
records; they are not permitted placeholder strings in an actual receipt.

Keep the existing two function signatures and parent envelope schema tokens.
Use new, explicit sub-schema tokens only for the conditional hold records.
Old serve/abort-only inputs retain their exact existing closed shapes.
An old validator rejects the new discriminator and additional fields, rather
than silently treating the extension as an old served route.

### 5.1 Trusted expectation

For a document with one or more held routes, add exactly this field:

```text
holdPolicy = {
  schema: 'r0040-initial-moon-hold-policy/1',
  tier: 'initial',
  serverId: NonemptyString,
  contextId: NonemptyString,
  pageId: NonemptyString,
  closeMethod: 'page.close' | 'context.close'
}
```

These IDs are externally assigned intended object bindings, not proof that
objects exist. The prospective producer must bind them to its actual server,
context and page objects and retain that association. One fixture server may
span pages and one context may be shared. A page ID cannot be reused by another
document. All held documents in this narrow caller use the same fixture
`serverId` and exact loopback origin; expected `closeMethod` distinguishes
closing a page in the shared context from closing a per-document context.

A held route is exactly:

```text
{
  id: NonemptyString,
  attempts: PositiveSafeInteger,
  url: ExactCanonicalHttpUrl,
  method: 'GET',
  resourceType: ExistingResourceType,
  disposition: 'hold',
  sourcePath: RelativeSourcePath,
  intendedSourceSha256: LowercaseSHA256
}
```

Narrow restrictions:

- `holdPolicy` is mandatory exactly when the document declares a held route;
  it cannot be used on a document with no held routes.
- `url` has the same exact origin as that document's main URL and a pathname
  equal to one of the two named Moon paths. For this owner the literal origin
  is `http://127.0.0.1:<actual-port>`, with the actual listener port pinned;
  loopback aliases are not silently substituted.
- `sourcePath` is the corresponding literal `moon/assets/dem.bin.gz` or
  `moon/assets/colour.bin.gz`. Its inventory entry must exist and its digest
  must equal `intendedSourceSha256`. Exact bytes and digest remain part of
  the immutable complete `Source` inventory.
- The entire URL, including any query, method, resource type and exact positive
  attempt count are supplied by the independently trusted expectation.
  No query wildcard, URL stripping, automatic count or inferred request is
  introduced. This report does not claim the actual query/count population.
- A held route is neither `mainRouteId` nor a `document` request and cannot be
  referenced by any positive applied-CSS assertion. Existing main/CSS 2xx
  requirements remain intact. The held data files do not count as applied CSS.
- There are no `responseStatus`, `responseMime` or `bodySha256` keys in this
  variant. Adding any of them rejects its closed schema, even if the value is
  `null`. `intendedSourceSha256` names intended source, never a delivered body.
- No purpose restriction is invented: an explicitly trusted product caller can
  need this initial-tier data hold while still meeting all product CSS
  requirements. This does not relax the separate health-only empty-404 rule.

The historical owner hash can be retained as provenance. If a prospective
recipe or adapter changes to produce these observations, its **new actual**
`Caller.recipe` / `Caller.adapter` identities must be pinned. It cannot continue
claiming the historical owner's digest for changed executable bytes.

### 5.2 Actual held request and checkpoint state

The actual request record is the held route's fields excluding `id` and
`attempts`, plus `requestId` and `routeId`, just as the old request form
substitutes those two identities. It has no actual-response fields. Its
`sourcePath` / `intendedSourceSha256` are explicit source bindings, not an
assertion that the held file was read or sent.

Add `document.holdLifecycle` only for the trusted hold document:

```text
{
  schema: 'r0040-held-document-lifecycle/1',
  serverId: NonemptyString,
  contextId: NonemptyString,
  pageId: NonemptyString,
  checkpoint: {
    at: Mark,
    responses: [HeldState, ...],
    pendingBrowserRequestIds: [RequestId, ...],
    pendingServerResponseIds: [ResponseId, ...]
  },
  events: [DocumentEvent, ...],
  finalCheckpoint: {
    at: Mark,
    pendingBrowserRequestIds: [RequestId, ...],
    pendingServerResponseIds: [ResponseId, ...]
  }
}
Mark = {ordinal: PositiveSafeInteger, monotonicMs: NonnegativeSafeInteger}
HeldState = {
  requestId: NonemptyString,
  responseId: NonemptyString,
  socketId: NonemptyString,
  headersSent: Boolean,
  bodyBytesSubmitted: NonnegativeSafeInteger,
  writableEnded: Boolean,
  writableFinished: Boolean,
  responseClosed: Boolean
}
```

`checkpoint.at.monotonicMs` equals the existing document
`observedMonotonicMs`. This is the pre-close observation alongside the DOM,
CSS and authority snapshot. At this checkpoint the positive held observation
requires one `HeldState` per actual held request, `headersSent: false`,
`bodyBytesSubmitted: 0`, `writableEnded: false`, `writableFinished: false` and
`responseClosed: false`. Both pending censuses must exactly identify those
actual held attempts. Counts are explicit and nonempty; an empty array cannot
stand in for a required held population.

`bodyBytesSubmitted` is a cumulative, producer-observed count of body bytes
submitted to Node response write/end operations, **not** a wire-delivery
measurement or a body hash. The producer must observe it from response creation
through close; it must not infer zero merely because a request had a held-route
label. Boolean and integer fields admit honest negative values in the schema;
the observation comparison, not input rewriting, rejects a non-held state.

Pending browser IDs refer to still-live browser requests. Pending server IDs
are an actual snapshot of the fixture's held-response membership, including any
unexpected survivor. The prospective adapter must retain extra or unmatched
objects as negative evidence, not filter the census to known IDs.

Each response ID is unique across the run. Request IDs join the existing
per-document request records. Multiple responses may share a socket ID; socket
identity is not request identity. The browser-request/server-request correlation
must be established by the reviewed producer. An exact URL alone cannot prove
that join when requests repeat or overlap.

### 5.3 Separate actual lifecycle events

Every event has exactly `kind` and `at: Mark` plus the payload in this table.
IDs join the same document's exact request and response population, except
socket IDs, which also join the terminal fixture record. Events are retained in
strict increasing observation-ordinal order. Each mark uses the one pinned
host monotonic clock from `Supervision`; it is not weather logical time.

| `kind` | Additional exact payload | Meaning |
|---|---|---|
| `browser-request` | `requestId` | Actual browser request event. |
| `route-continue-returned` | `requestId` | Actual successful return of the route continuation operation. |
| `server-hold` | `requestId, responseId, socketId, method, requestTarget` | Actual handler entry into the named hold branch, with literal Node method and request target. |
| `browser-request-failed` | `requestId` | Actual browser request-failed event; raw error details remain in the retained transcript. This is not `route.abort()`. |
| `browser-request-finished` | `requestId` | Actual finished event, retained as a negative for a no-response hold. |
| `page-close-requested` | `closeMethod` | Invocation of the pinned page/context close operation. |
| `page-close-observed` | `pageId` | Actual page close event for the bound page, not pagehide or a function return. |
| `close-call-fulfilled` | `closeMethod` | Successful settlement of the close call. |
| `close-call-rejected` | `closeMethod` | Rejected close call; raw error details remain in the transcript. |
| `fixture-release-called` | `responseIds` | Explicit per-document release invocation, with the actual held-set membership at entry. |
| `response-destroy-called` | `responseId, destroyedBefore, closedBefore` | Explicit destroy call and actual boolean object state immediately before it. This may be a no-op. |
| `fixture-release-returned` | none | The synchronous release function returned. It does not assert response closure. |
| `server-response-close` | `responseId, headersSent, bodyBytesSubmitted, writableEnded, writableFinished` | Actual server response close event and final observed cumulative state. |

`requestTarget` is the literal server request target, including query. It must
match the declared URL's exact path plus query; method must match the actual
request. The handler's pathname-only match is not permission to discard a
query. All IDs/targets/methods are nonempty strings; booleans and byte counts
have the types above. Identity/census arrays are dense, duplicate-free and
ordered by their referenced first-observed identities, so comparison does not
depend on sorting or normalization inside the validator.

The original producer has no such complete event stream. These names specify
future observations; they do not rename existing incomplete turnover output.

For an admitted per-document lifecycle:

1. Every actual held attempt has its browser-request, actual continuation
   return and correlated server-hold event by the pre-close checkpoint. The
   browser request precedes these facts. A continuation promise may settle
   before or after the server receives the request; no false order between
   those two observations is required.
2. The checkpoint reports the response still held with no headers/body/end.
   The page-close invocation follows this checkpoint.
3. A positive lifecycle requires actual page-close observation and fulfilled
   page/context-close settlement before the explicit release call. Their
   relative order need not be fixed. A prospective adapter may need to await
   both; the historical code alone proves only the awaited-call order.
4. **Browser cancellation and server response close may occur during the close
   call, before its promise resolves or before the page-close event is
   observed.** Do not require them to occur after release or after a destroy
   call. A response ending before the page-close invocation is an honest
   negative for this held-through-close contract.
5. The release entry census and actual destroy calls must agree. Already
   removed responses need no destroy call. A surviving response may already be
   destroyed; the recorded no-op is allowed. No additional close event is
   invented to make a destroy look effective.
6. Every originally held response has an actual response-close event by the
   final per-document checkpoint, with no transmitted headers/body or normal
   response completion. Each browser request has its actual failed terminal
   event. A missing event stays missing and cannot be replaced by an inference
   from `page.close()`. A finished event or positive body/header observation
   remains a negative.
7. The final pending request and response censuses are both empty. This is
   separate from a socket census: a connection's actual open/closed state is
   recorded in the fixture terminal record below.

Missing events are represented by **absence from the event array**. No `null`
mark, zero timestamp, invented event or empty success record fills the gap.
An incomplete but well-typed stream is retained and yields an observation
failure. Unknown event variants, invalid shapes, duplicate identities or
unbound identities fail schema/binding checks as appropriate.

The final per-document checkpoint is taken after these operations and remains
inside the immutable acquisition deadline. The future adapter must stop new
work and retain a negative if the remaining deadline cannot accommodate them;
it cannot extend the deadline or continue to another page while they remain
unobserved. Waiting for real closure would be a prospective producer change,
not a claim that the historical release already waited.

### 5.4 Initial admission and terminal handoff

`admitDocument(expected, initialObservation)` continues to compare the first
intended document. The existing `observedMonotonicMs` is its live pre-close
snapshot time. For a held document, the attached final lifecycle checkpoint
must also be present, within the same acquisition window and supported by the
actual lifecycle events before `continueToNextDocument` can become true.

The adapter retains the original live snapshot and appends later lifecycle
observations without changing its route disposition, source bindings, observed
state, main-document identity, CSS or authority claims. It must call and honor
this synchronous gate before creating/navigating page two. Terminal validation
cannot retrospectively establish that the adapter obeyed that call ordering.
An initial contract failure still permits necessary cleanup; it permits no
second-document acquisition.

For page one, `finalCheckpoint.at` is a fresh actual handoff-time observation
after per-document cleanup, immediately before calling the continuation gate;
it is not copied from the earlier live-page timestamp. The producer retains
the actual gate call/result and next-page creation/navigation order in the raw
transcript. It must also check the same unextended monotonic deadline again
immediately before starting page two. The pure function has no clock access:
a supplied in-window timestamp cannot authorize a delayed real operation that
now lies outside that window.

Terminal `documents` contains the same completed document envelopes, in the
existing intended order. Later document observation times must follow the
preceding held document's final checkpoint. That comparison does not itself
prove the earlier page-creation order; the adapter and raw transcript remain
responsible for that fact.

Page two has its own original live observation, exact source/request population,
page identity, close call, actual page-close observation, release actions and
per-request/response closure evidence. If it has held routes, its lifecycle must
reach its own actual empty final checkpoint within the original whole-run
deadline before terminal handoff, just as page one must before continuation.
There is no new deadline per document. A final document without held routes
retains the existing contract and normal whole-run cleanup requirements.

The terminal replay preserves the original page-one admitted envelope and the
independent page-two envelope in order; it neither moves a later close into
the earlier live snapshot nor backdates a gate that did not occur. All final
document checkpoints precede the run-finalizer release and server-close
completion used by the terminal record. Terminal replay can discover a
contradiction or missing evidence, but it cannot cure a first gate that was
skipped, failed, delayed beyond the deadline, or followed by premature page-two
creation. The reviewed producer/receiver must verify that history against the
retained transcript in addition to the pure comparison.

Only a terminal receipt containing held routes also has:

```text
heldServer = {
  schema: 'r0040-held-server-terminal/1',
  serverId: NonemptyString,
  events: [ServerEvent, ...],
  finalCheckpoint: {
    at: Mark,
    pendingServerResponseIds: [ResponseId, ...],
    openHeldSocketIds: [SocketId, ...]
  }
}
```

Server events use the same `kind` / `at` convention and clock:

| `kind` | Additional exact payload | Meaning |
|---|---|---|
| `server-listening` | `origin` | Actual loopback fixture listener established before held requests. |
| `held-socket-observed` | `socketId` | Actual server socket first associated with a held response. |
| `socket-close` | `socketId, hadError` | Actual socket close notification and its boolean error flag. |
| `final-release-called` | `responseIds` | Actual extra main-finalizer release invocation and entry census. |
| `response-destroy-called` | `responseId, destroyedBefore, closedBefore` | Actual finalizer destroy action, if one occurred; residual responses remain a negative. |
| `final-release-returned` | none | Actual synchronous return; not a close witness. |
| `server-close-called` | none | Invocation of server close. |
| `server-close-callback` | `ok` | Actual server-close callback observed; `ok` is a boolean derived from its actual error/no-error result. Raw details stay in the transcript. |

The server record covers the whole run and is allowed to contain socket close
events interleaved with the documents. A socket may outlive a document and may
be shared; never infer its close from a response close, page close, destroy
call, server close invocation or absence of later traffic.

Clean terminal requires all referenced held sockets to have actual close
observations, an observed successful server-close callback, and actual empty
held-response and held-socket censuses. The finalizer release is recorded even
when its actual membership is empty. Nonempty finalizer membership, failed
server closure, missing socket/response closure or missing callbacks remain
retained negative evidence. The historical unawaited server-close invocation
is insufficient to produce this terminal result.

All marks lie within the same unextended acquisition window. Ordinals are
unique across document events, server events and checkpoints; timestamps do
not reverse in that order, but equal integer milliseconds are allowed.
`receipt.finishedMonotonicMs` is at least every document's final checkpoint and
the server's final checkpoint, and remains strictly before the existing
deadline. Weather logical time keeps its existing independent clock and
immutable source eligibility rules.

### 5.5 Independent witness and unchanged cleanup boundary

For a held expectation only, extend both the independent
`trustedTerminalWitnesses` argument and `receipt.cleanup.witnesses` with exactly
one additional nonempty absolute `File` identity:

```text
heldResponses: {path: AbsolutePath, bytes: PositiveSafeInteger, sha256: LowercaseSHA256}
```

It must identify the independently retained, complete raw request/server/page
lifecycle transcript used for this comparison. All four witness paths must be
distinct and the receipt inventory must exactly match the independent
inventory. No optional empty object, caller-only self-attestation or reused
supervision-file hash substitutes for it.

The pure validator still reads no file and authenticates no event, clock,
request correlation or transcript completeness. The reviewed adapter/receiver
must independently obtain the file, verify its bytes/hash, bind its raw events
to the supplied observations and check that the initial snapshot retained at
the gate is the one in the terminal receipt. A matching file identity alone
does not perform these checks.

Existing caller identity, engine/executable/argv pins, source inventory before
and after, common-lock owner identity, supervisor identity, PID-fd binding,
process census, normal exit, lease release and lock-terminal checks remain
mandatory. The fixture runs within the actual supervised driver's ownership.
The listener must not be started under an untracked helper process. The
existing fixed Chromium 128px Canvas wrapper and PID-fd supervisor are not
modified or broadened by this design.

The existing acquisition deadline and fixed TERM/KILL verification windows are
unchanged. Deadline intervention is still a retained negative for normal
admission. Waiting for held-response/socket evidence does not create a second
lease, release the shared lock early, restart the authority clock or grant a
new whole-run budget.

## 6. Producer handoff facts still required

The following is an evidence gap list, not a report of successful observations:

| Needed fact | Historical source/output status | Prospective producer requirement |
|---|---|---|
| Actual intended Moon file bytes and hashes | Hold branch does not read/stat them | Independently pin the real inventory before and after; no zero-byte stand-in |
| Exact URL/query/resource type/count | Path-only server match; isolation log strips query | Retain actual browser and server identities/targets, with exact trusted population |
| Browser request ↔ server response correlation | No durable held-attempt join | Publish a reviewed unambiguous join; URL-only pairing is insufficient for repeated requests |
| Actual held state at the page observation | Only a private set of response objects | Capture the pending censuses and cumulative no-header/no-body state |
| Page/context binding and close event | Context serial/page ordinal metadata; optional close-returned log; no held page-close event | Bind intended IDs to actual objects and observe page close plus close-call settlement |
| Release and destroy membership | No per-attempt receipt | Record actual set at release and actual individual calls, including no-ops |
| Request, response and socket lifetime | No Moon lifecycle trace | Observe each separately; preserve missing and negative facts |
| Completed server close | Call is not awaited | Retain callback result and actual terminal censuses within the pinned deadline |
| Current common lease/PID-fd/cleanup witness | Historical helper is a different mechanism | Separately reviewed canonical execution adapter and actual independently obtained witnesses |

If the intended browser does not expose a required request terminal event on
page closure, that is a concrete producer limitation. The caller must retain
the missing fact and remain unadmitted under this proposal, or root must review
a separately specified alternative observable. It must not synthesize the
event from a page-close return.

## 7. Bounded implementation and verification target, if root authorizes it

No implementation or tests were performed for this read-only task. If this
proposal is accepted, the source delta can stay inside the original three
owned contract/module/test/doc files: tagged held routes, conditional
per-document lifecycle checks, conditional terminal fixture/witness checks,
and their focused adversarial controls. It needs no new recorder, launcher,
HTTP error-status allowance or file representation.

The exact tests should first demonstrate the current inability to represent
literal holds, then cover:

- Named initial-tier held routes alongside genuinely served main/CSS routes;
  absent response fields; exact intended source and request populations.
- Still-pending initial lifecycle refusing continuation; wrong first-document
  identity refusing continuation despite well-formed hold evidence.
- Real cancellation/response close during `page.close` before promise
  settlement; empty release membership; destroy no-op; response close before a
  later destroy; actual socket close independently later.
- Missing/forged completion, release before actual page-close observation or
  before close-call fulfillment, early response completion, unclosed response,
  absent socket/server callback, nonempty final census and deadline overrun.
- Extra or missing requests/responses, identity reuse across pages, wrong
  source hash, undeclared query/count drift, wrong engine/lease binding and
  untrusted or empty held-transcript witness.
- Hold applied to an unnamed path, a non-initial policy, main document or
  positive CSS; fabricated status/MIME/body digest; attempts to use generic
  503/inline-body representations.
- Existing serve/abort and health-empty-404 positives/negatives, dense array and
  descriptor safeguards, bounded traversal and bounded diagnostics unchanged.

These are proposed checks, not claimed RED/GREEN results. A fresh non-author
review and root's canonical qualification/publication remain separate.

## 8. Scope and investigation record

Read-only commands used included:

```sh
git cat-file -e c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f:tools/qa/r003f_capture.cjs
git show c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f:tools/qa/r003f_capture.cjs | sha256sum
git show c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f:tools/qa/r0033_isolation.cjs | sha256sum
git show c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f:tools/qa/r003f_capture.cjs | nl -ba | sed -n '79,151p;459,520p;686,711p'
git show c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f:tools/qa/r003f_capture.cjs | nl -ba | sed -n '875,1021p'
git show c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f:tools/qa/r0033_isolation.cjs | nl -ba | sed -n '44,118p'
git rev-parse HEAD HEAD^{tree}
git status --short
sha256sum tools/qa/r0040/caller-contract.cjs tests/r0040-caller-contract.test.cjs docs/state-contracts/R0040-caller-contract.md
```

The module and current contract document were read with `nl`/`sed` in bounded
ranges. The historical capture was never required/imported; its top-level
network-guard installation and runtime main were not executed. No browser,
server, runtime, test, external comment, commit, staging operation or registry
change occurred. The sole authored artifact is this design report outside the
repository.

Health-404 materialization, negative-503 or inline-body representation, actual
query/multiplicity resolution, generated date-specific prayer bytes and
physics/cadence/product acceptance are deliberately outside this increment.
Every runtime/native/physical/human qualification flag remains false.
