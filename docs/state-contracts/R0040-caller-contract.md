# R0040 prospective caller contract

This is a **prototype contract for evidence comparison**, not an execution
adapter or a new recorder. Its two synchronous functions perform no filesystem,
network, browser, process, clock, DOM or CSSOM observation. They launch nothing
and import no caller code. A separately reviewed canonical execution adapter,
real pinned runtime and independently obtained lease and cleanup witnesses are
still required.

The [published capability recipe](../../tools/qa/r0040/capability/README.md)
remains the fixed Chromium empty-page 128×128 Canvas recipe. Changing an engine
name or executable in this contract does not extend that recipe to Firefox,
WebKit, WPE or a product page. The existing recorder, cadence/physics predicates
are unchanged. The canonical supervisor now has the separately reviewed
[optional initial-witness API](R0040-initial-process-witness.md); the fixed
capability recipe does not opt into it. This document grants no execution or
acceptance authority.

## Entry points and result

The only exports of `tools/qa/r0040/caller-contract.cjs` are:

```javascript
admitDocument(expected, initialObservation)
validateTerminal(expected, receipt, trustedTerminalWitnesses)
```

`expected` is the externally supplied trusted expectation. It must be prepared
from independently pinned caller/source policy and trusted start-time process
observations, never reconstructed from a caller's own receipt. The terminal
witness argument is a separate independently obtained inventory of the retained
supervisor, source lease and lock-terminal files. Supplying values under either
argument name does not authenticate their origin.

Both functions return this closed result:

```javascript
{
  schema: 'r0040-caller-validation/1',
  stage: 'initial-document' /* or 'terminal' */,
  prototypeOnly: true,
  schemaValid: true,       // closed shapes and strict JSON-data types
  contractValid: true,     // schema plus intended identity/route/clock bindings
  admitted: true,          // contract plus required observation assertions
  continueToNextDocument: true, // only the successful initial-document gate
  runtimeAdmitted: false,
  nativeQualified: false,
  physicalDisplayQualified: false,
  humanAccepted: false,
  errors: [],              // {kind, path, code}; kind is schema/binding/observation
  diagnosticsTruncated: false,
  limitation: 'Prototype contract validation only; a separately reviewed canonical execution adapter, real pinned runtime, and independently obtained lease and cleanup witnesses remain required.'
}
```

The terminal function always returns `continueToNextDocument: false`.
`admitted` means only that these supplied records meet the prospective
comparison contract. It never means a browser or product is qualified.
Diagnostics contain field paths and reason codes, not raw input values.

A complete negative observation can have `schemaValid: true` and
`contractValid: true` while `admitted: false`. Examples include disabled CSS,
wrong placement, a false post-expiry permission claim or failed normal cleanup.
Changed source hashes, undeclared requests or replaced process identities fail
the binding and therefore `contractValid`. Missing fields or wrong types fail
the schema. Neither function mutates, filters, rewrites or discards the inputs.
The future adapter must retain raw negative records and original witness bytes.

## Exact data vocabulary

Every object below has exactly the stated own enumerable fields. Unknown and
missing fields reject. Values must be ordinary JSON data; proxies, accessors,
inherited records, symbols, cycles, sparse arrays, functions, undefined and
nonfinite numbers reject. Traversal of already supplied objects stops on the
first invalid data or limit: 48 nesting levels, 100,000 values across one
invocation, 10,000 array members, 128 object members, 256 characters per object
key and 1,000,000 characters per string value. Object key enumeration still
precedes the member-count check; full property descriptors are not materialized
before that check. These are traversal and diagnostic limits, not a bounded
parser or a bound on upstream allocation/parsing of an already supplied object.

There are at most 64 diagnostics, with at most 512 characters per reported
path. A count limit retains up to 63 detailed diagnostics plus a
`DIAGNOSTICS_TRUNCATED` diagnostic. A shortened path ends with an ellipsis.
Either case sets `diagnosticsTruncated: true` and fails admission; no truncated
result can claim a valid schema.

Before any semantic traversal, each array must own every canonical index from
`0` through `length - 1` and have exactly those own keys plus `length`. A
decimal-looking property such as `'4294967295'` is not a substitute for a real
array index. Missing indices, noncanonical or out-of-range property names and
extra enumerable or nonenumerable keys reject even when total key count matches
the claimed length. Each index must also remain an own enumerable data property;
accessor indices and altered array prototypes reject without invoking getters.
An empty array has only its own `length` key and is admissible only where the
field's separate schema permits an empty population.

No value is normalized. SHA-256 is 64 lowercase hexadecimal characters; Git
identities are 40 lowercase hexadecimal characters. Paths use canonical POSIX
segments, with no traversal, backslash or empty segment. Runtime/witness/lock
paths are absolute. Source inventory paths are relative. Numbers described as
integer milliseconds, bytes, counts or IDs are nonnegative safe integers unless
the row requires a positive value. CSS geometry may contain finite fractions.
Arrays are ordered unless request interleaving is explicitly allowed below.

### Shared records

| Name | Exact fields and constraints |
|---|---|
| `File` | `path`, `bytes`, `sha256`. Caller and witness files require positive bytes; source files allow zero bytes. |
| `Process` | `pid`, `ppid`, `pgid`, `sid` (integer IDs greater than 1); `startTicks` (positive canonical decimal **string**); `bootId` (lowercase UUID); `executable` (absolute path). |
| `CommonLock` | `path`, `ownerFile`, `ownerSha256`. `ownerFile` must be exactly `path + '/owner.txt'`. |
| `Source` | `revision`, `tree`, `files`: a nonempty, duplicate-free ordered array of relative-path `File` records. This is the complete intended input inventory, not a sample of files that happened to load. |
| `TerminalWitnesses` | `supervision`, `lease`, `lockTerminal`: three nonempty absolute-path `File` records with distinct paths. A trusted expectation containing held Moon routes additionally requires `heldResponses` as a fourth distinct-path nonempty `File`; its digest cannot reuse the supervision digest. Both the independent argument and `receipt.cleanup.witnesses` must match exactly. |

### Caller identity

`Caller` has exactly these fields:

| Field | Required meaning |
|---|---|
| `id` | Nonempty reviewed caller identity. |
| `engine` | Exactly `chromium`, `firefox` or `webkit`; equality with the trusted intended engine is required. These are schema enums, not admitted runtime routes. |
| `recipe`, `adapter` | Nonempty absolute `File` identities for the intended driver and separately reviewed canonical execution adapter. A fabricated adapter identity is not evidence that an adapter exists. |
| `node`, `automation`, `browser` | Nonempty absolute `File` identities for the actual Node executable, automation package identity file and browser executable. |
| `versions` | Exactly `node`, `automation`, `browser`, each a nonempty actual version string. |
| `argv` | Nonempty ordered **actual browser launch arguments**, including `browser.path` at index 0. No placeholder role substitutions or ignored arguments. |
| `driverArgv` | Ordered actual driver command, beginning with `node.path`, then `recipe.path`. Minimum two entries; every argument is a nonempty string. |
| `cwd` | Exact absolute driver working directory. |
| `viewport` | Exactly `width`, `height` (positive integer CSS pixels), `deviceScaleFactor` (positive finite number). |

The caller/source/product boundaries are separate: `Caller` identifies the
execution machinery, `Source` identifies the intended served source, and each
document's requests and CSS fields describe reported browser observations.
Matching one does not establish another.

### Supervision and original authority

`Supervision` has exactly:

```javascript
{
  supervisorSha256: '7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37',
  commonLock: CommonLock,
  supervisorPid: 101, // actual integer > 1, not this illustrative value
  driver: Process,
  browser: Process,
  clockId: 'independently-identified-host-monotonic-clock',
  startedMonotonicMs: 10000,
  deadlineMonotonicMs: 70000,
  termGraceMs: 5000,
  killVerificationMs: 5000,
  pidFdWitness: {driverBound: true, browserBound: true, sha256: SHA256}
}
```

The driver must name the supervising parent and have `pid == pgid == sid`.
The browser must name the driver as parent, share its boot identity, have a
different PID and have start ticks at least as large as the driver's. Its
executable must match the intended browser; the driver's executable must match
Node. PGID/SID remain evidence, never cleanup signal targets.

The PID-fd witness hash identifies an independently retained acquisition
witness for both identities. A boolean assertion or a matching hash is not a
PID-fd handle. The canonical supervisor's optional initial-witness API can
produce retained original-clock/process/file observations under its documented
preconditions. A separately reviewed adapter must obtain those actual bytes,
bind the Node and page clock observations correctly, and carry their original
identities into this contract. The fixed Canvas recipe and historical raw
journals do not acquire that authority retroactively.

`deadlineMonotonicMs` is greater than `startedMonotonicMs`. Every observation is
inside that half-open interval; terminal time is at least the last observation
and before the deadline. Observed monotonic times cannot reverse. The fixed
5,000 ms TERM grace and 5,000 ms KILL verification windows are pinned separately.
Cleanup outside the normal deadline or any intervention remains retained
negative evidence; it is not admitted as a clean normal attempt.

`Authority` is either explicit `null` (this trusted expectation makes no
weather-authority observation) or the following complete original record:

```javascript
{
  clockId: 'independently-identified-weather-logical-clock',
  recordSha256: SHA256,
  currentValidAtMs: 1000,
  retrievedAtMs: 2000,
  ttlMs: 900000,
  eligibleThroughMs: 901000,
  firstIneligibleAtMs: 901001,
  sourceAllowsPrecipitation: true
}
```

Eligibility requires both original ages to lie in inclusive `0..900000`.
The earliest eligible instant is therefore
`max(currentValidAtMs, retrievedAtMs)`, inclusive. The immutable upper cutoff is
`min(currentValidAtMs, retrievedAtMs) + 900000`, inclusive; the first expired
integer millisecond is cutoff + 1. If the lower bound exceeds the cutoff, there
is no eligible interval. Unsafe
arithmetic or an altered TTL/cutoff rejects the expectation. These source
timestamps and clock identity must repeat unchanged in every observation.
The authority clock and monotonic acquisition clock must have distinct IDs.
Logical weather time may cross expiry and must not reverse across documents.
A pre-source or post-expiry observation with `eligible: false` and
`precipitationPermitted: false` is valid and admitted. An eligibility claim must
match both original lower bounds and the original cutoff. A true precipitation permission requires both
eligibility and original source permission; eligibility does not force rain.
This check establishes no physics, factual weather correctness or visual result.

### Routes and actual response observations

Each document expectation contains a nonempty `routes` array. A served or
aborted `Route` has exactly:

```javascript
{
  id: 'style',
  url: 'http://127.0.0.1:8123/assets/widget.css',
  method: 'GET',
  resourceType: 'stylesheet',
  attempts: 1,
  disposition: 'serve',
  sourcePath: 'assets/widget.css',
  bodySha256: SHA256,
  responseMime: 'text/css; charset=utf-8',
  responseStatus: 200
}
```

Route IDs and `(url, method, resourceType)` tuples are unique per document.
`attempts` is a positive exact count. Request order may interleave; the complete
multiset and counts must match. A served/aborted request record uses all eight fields from
`url` through `responseStatus`, plus `requestId` and `routeId`, and omits `id`
and `attempts`. Request IDs are unique within the document.

URLs are exact canonical HTTP(S) URLs without credentials or request fragments.
Resource types are `document`, `stylesheet`, `script`, `image`, `font`, `fetch`,
`xhr`, `media`, `worker`, `manifest`, `eventsource`, `websocket`, `texttrack`,
or `other`. Every request attempt must be declared, even if it was blocked or
aborted. Extra attempts, redirects, wrong URLs, changed counts, wrong MIME or
hashes and a declared serve replaced by an abort reject admission.

A served route must join an exact source inventory path/hash. Its declared
response status is normally 200–299. An explicitly declared health negative may
instead retain literal status **404**, only when all these conditions hold:

- The independent trusted expectation has `purpose: 'health'`.
- The route is neither `mainRouteId` nor a `resourceType: 'document'` request.
- Its exact bound source inventory entry has `bytes: 0` and SHA-256
  `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`,
  the digest of the empty byte sequence; the route body digest matches.
- It does not supply any positive applied-CSS assertion.

Every served product route, every document route and every positive applied-CSS source
still requires 200–299. No other 4xx/5xx declaration is admitted. The literal
negative status is never changed to 200, synthesized or inferred from a URL.
The request record must contain the actual response
body digest, actual HTTP Content-Type value (including parameters) and actual
status. Filename extension, requested MIME, route configuration and intended
fulfillment headers are not substitutes for those response observations.
The exact request population, counts, route/source identity, actual MIME, body
digest and observed status comparisons also apply to the declared empty 404.

The motivating [R003F health-fixture handoff](https://github.com/theislampill/salah_widget/issues/145#issuecomment-7252934512)
identifies manifest SHA-256
`fc29743b1f40d19b6b5cd043ecfff3a16ca8adb1c952f8aab41e3e1a77d34304`.
This source-contract allowance does not admit that fixture or authenticate its
actual response. Its independently verified empty-body source inventory mapping
remains a separate handoff requirement. If the frozen fixture generates the
404 without a corresponding pinned empty source file, this allowance supplies
no such mapping; an empty file must not be fabricated to make the receipt fit.

For `disposition: 'abort'`, `sourcePath`, `bodySha256`, `responseMime` and
`responseStatus` must all be explicitly `null` in both declaration and request.
No response is invented for an aborted request. The main document route must
be a single served `document` request with HTML MIME and the document URL
without its fragment.

### Initial-tier held Moon responses

The narrow third disposition is `hold`. The
[historical initial-tier owner](https://github.com/theislampill/salah_widget/blob/c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f/tools/qa/r003f_capture.cjs#L79-L150)
returns from its handler for `/moon/assets/dem.bin.gz` and
`/moon/assets/colour.bin.gz` before file checks, headers or a body. Its local
browser route continues to that server. Its later explicit release destroys
only response objects still in the held set; actual close removes them.
This is neither a completed served response nor an explicit route abort.

Only these two literal source paths may use the new variant. It has exactly:

```javascript
{
  id: 'moon-dem',
  attempts: 1, // exact independently intended count, not a count inferred here
  url: 'http://127.0.0.1:8123/moon/assets/dem.bin.gz',
  method: 'GET',
  resourceType: 'fetch', // actual intended resource type from the existing enum
  disposition: 'hold',
  sourcePath: 'moon/assets/dem.bin.gz',
  intendedSourceSha256: SHA256
}
```

The port, full URL/query, resource type and attempt count above are illustrative;
actual values must be independently pinned. The URL uses the document's exact
`http://127.0.0.1:<actual-port>` origin and the pathname corresponding to its
literal source path. The intended source digest joins the complete unchanged
source inventory. It is not a delivered body hash. The hold branch itself
does not prove the file existed or was read.

An actual held request has these fields except `id` and `attempts`, replaced by
`requestId` and `routeId`. Both forms **omit** `responseStatus`, `responseMime`
and `bodySha256`. Supplying any of them rejects, including `null`, a default
200, or an empty-body digest. No source/status/body rewriting is performed.
The actual server request target must retain the exact query. Additional
attempts, unknown requests and missing attempts still reject.

A held route cannot be the main route or a `document` request and cannot supply
positive CSS evidence. Product callers retain every applied-CSS requirement.
No generic error status, generated/inline body representation or change to the
health-only empty-404 exception is introduced.

Exactly when a document declares held routes, its expectation additionally has:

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

The corresponding actual `document` additionally has `holdLifecycle` below.
These conditional fields are forbidden on documents without held routes.
All held documents name the same fixture server and exact origin; page IDs
cannot repeat. Context IDs may repeat for a genuinely live shared context.
The producer must bind each ID to one actual object; the strings alone do not
establish that binding.

#### Live snapshot and later per-document cleanup

The original `observedMonotonicMs` remains the live page observation time,
alongside the original source, authority, main-document, request and CSS
observations. It is never rewritten to a later completion time.

```text
Mark = {ordinal: PositiveSafeInteger, monotonicMs: NonnegativeSafeInteger}
HeldState = {
  requestId: NonemptyString, responseId: NonemptyString, socketId: NonemptyString,
  headersSent: Boolean, bodyBytesSubmitted: NonnegativeSafeInteger,
  writableEnded: Boolean, writableFinished: Boolean, responseClosed: Boolean
}
holdLifecycle = {
  schema: 'r0040-held-document-lifecycle/1',
  serverId: NonemptyString, contextId: NonemptyString, pageId: NonemptyString,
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
```

Every object has exactly these fields. `checkpoint.at.monotonicMs` equals the
original observation time. Its response rows and pending censuses account for
every held attempt, without filtering unexpected objects. The live positive
observation requires all four booleans false and `bodyBytesSubmitted: 0`:
the response is still pending and has sent no headers/body or end.
`bodyBytesSubmitted` is a cumulative producer observation of bytes submitted
to Node response write/end operations, not a wire-delivery measurement.
The producer must observe operations from response creation through close;
a hold-route label cannot establish the count.

Each document event has exactly `kind`, `at: Mark` and the additional fields
in the table. IDs and request target/method are nonempty strings; flag fields
are booleans, byte counts are nonnegative safe integers, and identity arrays
are dense and duplicate-free. Close method uses the policy's exact enum.

| `kind` | Additional fields |
|---|---|
| `browser-request` | `requestId` |
| `route-continue-returned` | `requestId` |
| `server-hold` | `requestId, responseId, socketId, method, requestTarget` |
| `browser-request-failed` / `browser-request-finished` | `requestId` |
| `page-close-requested` | `closeMethod` |
| `page-close-observed` | `pageId` |
| `close-call-fulfilled` / `close-call-rejected` | `closeMethod` |
| `fixture-release-called` | `responseIds` |
| `response-destroy-called` | `responseId, destroyedBefore, closedBefore` |
| `fixture-release-returned` | none |
| `server-response-close` | `responseId, headersSent, bodyBytesSubmitted, writableEnded, writableFinished` |

The producer observes these distinct events, not merely intended operations.
`route-continue-returned` is actual successful continuation settlement.
`requestTarget` is the literal server request path plus query and must match
the exact browser request. `page-close-observed` is the actual page-close event,
not pagehide, a close invocation or its promise settlement. A destroy call may
be a no-op and is never itself a response/socket-close observation.

For admission, each held attempt has one browser-request event, one continuation
return and one server-hold association before the live checkpoint. The browser
request precedes the other two; continuation return and server arrival may
occur in either order. Request IDs remain scoped by their enclosing document;
response IDs are unique across the run and join exactly one request.

Each request has exactly one failed/finished terminal event; only the actual
failed outcome satisfies a no-response hold. It remains `disposition: 'hold'`:
a browser cancellation on close does not become `route.abort()`. Each held
response requires exactly one actual server-response-close event with zero
submitted bytes and false header/end/finished observations.

Each document has one page-close invocation, one actual page-close event and
exactly one fulfilled/rejected close settlement. Admission requires fulfillment.
The live checkpoint precedes invocation. Actual page close and fulfillment
both precede release, without imposing an order between those two observations.
Browser cancellation and server response close may occur during the close
call, before the page-close event or promise settlement. An earlier response
end, before the close invocation, remains negative evidence.

Each document has exactly one release invocation and one return. Its actual
destroy-call population is exactly the release-entry response population,
once per ID, between invocation and return. Empty membership has no destroys.
A response whose close notification precedes release entry has already left
the held set and cannot reappear in it. A destroyed-but-not-yet-closed response
may remain in the set and receive a no-op destroy. Close after release entry
may precede a later no-op destroy within that release; `closedBefore` must
match the actual recorded close order. No new close event is manufactured.

The validator replays the supplied events for comparison. Browser request
events add pending requests; their terminal events remove them. Server-hold
events add pending responses; actual response-close events remove them.
Page close, release and destroy do not remove pending entries. At every
checkpoint and release entry the observed arrays must exactly match these
derived populations, ordered by first-observed identities. Response rows
also join the exact request/response/socket associations. The validator never
replaces, sorts, filters or repairs the observed populations.

The document final checkpoint follows every retained document event and must
report actual empty pending populations. Missing events stay missing, rather
than receiving invented timestamps or empty success records. Complete typed
negative observations can retain schema/binding validity while failing
admission; contradictory census/identity claims fail binding. All raw inputs
remain unchanged.

#### Initial continuation, terminal replay and fixture closure

For a held first document, `admitDocument` returns positive continuation only
after its later per-document lifecycle is complete. Its final checkpoint is a
fresh actual handoff-time observation before the gate; the live snapshot stays
unchanged. The reviewed producer must call and honor the gate before creating
or navigating page two, and check the same original deadline again immediately
before that operation. The pure validator reads no clock and cannot authorize
a delayed operation through an earlier supplied timestamp.

Every later document's observation must follow the preceding held document's
final checkpoint, including when the later document has no held routes. A held
second/final document needs its own actual close/release/lifetime completion.
Conversely, an ordinary preceding document's `observedMonotonicMs` is a
necessary lower bound for every later held lifecycle event and checkpoint.
That boundary is carried through the complete ordered document population,
including an ordinary document between two held documents. An ordinary
timestamp has no ordinal: no ordinal is invented, and equal-millisecond
observations remain allowed. The stronger time/ordinal boundary from the last
held final checkpoint is also retained across an intervening ordinary document.
There is no new per-document deadline. Terminal replay retains the original
ordered document envelopes and cannot cure a skipped, failed, late or ignored
initial gate.

Only a terminal receipt whose trusted expectation includes held routes has
this additional field:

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

Each server event has exactly `kind`, `at` and the following payload:

| `kind` | Additional fields |
|---|---|
| `server-listening` | `origin` |
| `held-socket-observed` | `socketId` |
| `socket-close` | `socketId, hadError` |
| `final-release-called` | `responseIds` |
| `response-destroy-called` | `responseId, destroyedBefore, closedBefore` |
| `final-release-returned` | none |
| `server-close-called` | none |
| `server-close-callback` | `ok` |

The listener event names the exact intended origin and precedes every
server-hold. There is one listener event, one finalizer release/return, and
one server-close invocation/callback. This records the historical main
finalizer's extra release separately from per-page releases. The finalizer
release follows all document final checkpoints; server-close invocation
follows finalizer return and its callback follows invocation. Clean terminal
requires an actual empty release population and a successful observed callback.
Calling server close without observing its callback is insufficient.

Each socket ID binds one actual socket, has one first-association observation
before its first server-hold reference and at most one actual close event.
All references join the same bound fixture record. Live sharing across
responses/documents is allowed. A close retires the ID: later holds cannot
reuse it, a second association cannot reset it, and its old close cannot
satisfy a later connection's lifetime. The socket close does not substitute
for each response's close. Clean terminal requires actual close observations
for all referenced held sockets and an actual empty open-socket census,
cross-checked against replay.

A fulfilled `context.close` retires that context ID, forbidding reuse in later
held documents. `page.close` retires only the page, permitting the same live
shared context with new page IDs. These are comparisons of supplied identity
and lifetime facts; they cannot authenticate the actual objects.

Marks use the one pinned host monotonic clock. Event arrays are strictly
ordered by unique observation ordinal; the merged document/server marks
cannot reuse an ordinal or reverse monotonic time. Equal integer milliseconds
are allowed. These are observed partial-order checks, not inferred physical
causality between independent callbacks.

The fixture final checkpoint follows all server events and document final
checkpoints, including actual socket closures and the server callback.
`finishedMonotonicMs` covers **every retained mark**, not just the checkpoints.
Every mark and finish remain inside the original half-open acquisition window.
The authority clock and immutable source eligibility rules remain separate.
No cleanup wait, page transition or witness adds time to the original budget.

#### Retained evidence and producer boundary

A held expectation requires the fourth `heldResponses` file in both terminal
witness inventories. It identifies a complete independently retained raw
request/server/page lifecycle transcript, with positive byte count and a
distinct absolute path; the supervision digest cannot substitute for it.
Both inventories must match exactly. The reviewed receiver must actually
obtain/hash that file and join its raw events to these records, including the
original initial gate and ordered page transitions. The pure module performs
none of that authentication.

The historical owner does not emit this complete per-attempt event stream or
await its final server-close callback. A separately reviewed prospective
producer must establish an unambiguous browser-request/server-response join;
URL-only pairing is insufficient for overlapping/repeated requests. If an
engine cannot expose a required request terminal event on page closure, retain
that limitation and fail admission; do not synthesize the event from a page-close
return. Changed producer/adapter bytes need their actual new identities.

All existing source inventory, executable/argv, shared-lock ownership, PID-fd,
whole-run supervision, process census and normal cleanup requirements remain.
The held-response representation adds no execution mode to the fixed capability
wrapper. Its current supervisor pin refers to the separately reviewed optional
initial-witness source, without opting that wrapper into the new API.
No held comparison establishes runtime admission, source/DOM authenticity,
cadence, physics, native/physical qualification or human acceptance.

### Applied CSS

Each `Css` record has these exact fields:

```javascript
{
  id: 'product-layout',
  sourcePath: 'assets/widget.css',
  bodySha256: SHA256,
  routeId: 'style',
  inlineStyleIndex: null,
  cssomEnabled: true,
  matchedRules: [
    {selector: '.c', cssText: '.c { width: 325px; height: 530px; }'}
  ],
  computed: [
    {target: '.c', property: 'position', value: 'relative'}
  ],
  placement: [
    {target: '.c', x: 0, y: 0, width: 325, height: 530}
  ]
}
```

The trusted product expectation requires at least one CSS record per document,
enabled CSSOM, and nonempty matched-rule, computed-style and placement arrays.
Expected sizes must be positive. Only an explicit trusted `purpose: 'health'`
expectation may have an empty applied-CSS population. Changing purpose inside a
receipt cannot remove product requirements.

External sheets join a declared served 200–299 stylesheet route with CSS MIME and
matching source path/hash. Inline sheets join the containing main document's
route/path/hash and use a nonnegative `inlineStyleIndex`: zero-based source-order
ordinal of the inline style element, counted regardless of enabled state.
The source fields are bindings, separately checked from the observed styles.

`cssomEnabled` reports that the sheet is enabled, accessible and active under
its media conditions. `matchedRules` reports the actual matched CSSOM selector
and rule serialization. `computed` reports actual computed properties for the
declared targets. `placement` reports `getBoundingClientRect()` geometry in CSS
pixels relative to the viewport. Expected arrays and values compare exactly;
the intended runtime must account for its actual serialization. These are
caller-supplied observations. **The source validator does not inspect the DOM,
CSSOM, matched rules or layout and cannot establish that the caller observed
them.** Empty observed arrays or zero-size geometry can describe a retained
negative, but cannot satisfy required positive product assertions.

## Envelope schemas and example handoff

The complete envelope shapes are:

```javascript
const expected = {
  schema: 'r0040-caller-expectation/1',
  runId: 'unique-reserved-attempt',
  purpose: 'product', // or explicit purpose-specific 'health'
  caller: Caller,
  source: Source,
  authority: Authority,
  supervision: Supervision,
  documents: [{
    id: 'initial',
    url: 'http://127.0.0.1:8123/index.html#motion=full',
    mainRouteId: 'main',
    routes: [Route],    // all intended routes, including abort controls
    appliedCss: [Css]  // all intended applied CSS assertions
  }]
};

const initialObservation = {
  schema: 'r0040-caller-document/1',
  runId: 'unique-reserved-attempt',
  purpose: 'product',
  caller: Caller, source: Source, supervision: Supervision,
  observedMonotonicMs: 11000,
  authority: {
    original: Authority, logicalNowMs: 901001,
    eligible: false, precipitationPermitted: false
  }, // exactly null if expected.authority is null
  document: {
    id: 'initial',
    url: 'http://127.0.0.1:8123/index.html#motion=full',
    requests: [Request],
    appliedCss: [Css]
  }
};

const receipt = {
  schema: 'r0040-caller-terminal/1',
  runId: 'unique-reserved-attempt', purpose: 'product',
  callerAfter: Caller, sourceAfter: Source,
  documents: [initialObservation], // exact intended ordered population
  finishedMonotonicMs: 13000,
  cleanup: Cleanup
};
```

Capitalized names above refer to the complete records defined here, not to
permitted strings or omitted fields. The
[offline fixture](../../tests/r0040-caller-contract.test.cjs) supplies a complete
literal synthetic example for Chromium, Firefox and WebKit, including two
documents on opposite sides of authority expiry and a blocked request. Its
invented hashes and process identities are never runtime evidence.

`Cleanup` has exactly the following fields:

```javascript
{
  supervisorSha256: '7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37',
  commonLock: CommonLock,
  supervisorPid: 101,
  driver: Process, browser: Process,
  pidFdWitnessSha256: SHA256,
  witnesses: TerminalWitnesses,
  leaseReleased: true, lockReleased: true, ownerIntact: true,
  driverExitCode: 0, driverSignal: null,
  browserExitCode: 0, browserSignal: null,
  cleanTerminal: true, allObservedOwnedProcessesAbsent: true,
  remainingOwnedProcesses: [], remainingLiveOwnedProcesses: [],
  leaseParseError: null, deadlineExceeded: false, cleanupIntervention: false,
  signalsReceived: [], failures: []
}
```

Supervision, common-lock, process and PID-fd witness identities must match the
trusted original values. Terminal witness file identities must match the
separate trusted argument. Each successful cleanup predicate is checked; the
single `cleanTerminal` assertion cannot override the rest. Remaining process
arrays contain complete `Process` records and include the zombie-inclusive
owned census separately from the live census. `signalsReceived` contains
nonempty signal strings; `failures` contains `{stage, type}` strings. Nonempty
populations, nonzero exits, non-null signals/lease error, intervention, altered
owner bytes or an unreleased lock make admission false. A null exit code is a
valid negative, not a normal exit. The future adapter must retain the complete
original supervisor files even when this comparison uses normalized fields.

## Future adapter obligations and present limits

1. Establish the independent intended caller/source/route/CSS expectation and
   the genuine host-wide common reservation before the attempt. Obtain the
   exact pinned runtime, actual driver/browser argv and real lease witnesses
   through the separately reviewed execution adapter. No private substitute
   lock or arbitrary executable argument may stand in for that review.
2. Record every attempted request and actual served response, including
   redirects and aborted attempts. Obtain complete initial-document observations
   under the matching original lease. Preserve original bytes and negatives.
3. Call `admitDocument(expected, initialObservation)` synchronously and branch
   on `continueToNextDocument` **before** creating or navigating document 2.
   A wrong initial document, route, source, MIME or required CSS observation
   prevents continuation. A caller that ignores the return value has not
   implemented the gate.
4. Keep the complete ordered population, input identities before and after,
   unmodified original authority times and separate monotonic deadline.
   Finish the owned-process census and verified owner/lock release. Independently
   read the three terminal witness files and supply their exact inventory as
   `trustedTerminalWitnesses`.
5. Call `validateTerminal`. Retain the raw terminal receipt and its diagnostics,
   regardless of admission. **Terminal schema acceptance cannot retrospectively
   establish that the first-document gate ran before document 2.**

The module cannot establish completeness of a caller's request log, actual
response bytes, real CSS application, on-disk hashes, PID-fd custody, clock
authority or filesystem closure. It compares supplied data to separately
supplied trusted data; hashes bind bytes, not observation origin. No F-NET,
process-wide network silence, native capture, physical-display, physics,
cadence, renderer, low-end-device or human acceptance follows.

The 128 offline tests cover strict types and inventories; wrong initial
documents; cross-engine and executable/argv drift; aborted and undeclared
requests; response MIME/body binding; inline/external CSS and complete negative
observations; both original authority lower bounds and inclusive expiry;
bounded traversal and diagnostics; monotonic acquisition bounds; owner,
PID-fd, process/boot/start identity and normal cleanup; immutable inputs; and
malformed JSON objects. Dense-array controls reject one or all omitted terminal
documents concealed by non-index keys, enforce the same preflight at initial
and terminal expected/observation array boundaries, preserve legitimate empty
and singleton arrays, and retain descriptor/prototype guards. The health
controls exercise a synthetic two-page,
ten-local-request population and one declared external abort, retaining an
initial literal empty 404. They reject status/body/MIME drift, product/document
use, nonempty or wrongly hashed sources, 404 as positive CSS, and undeclared
error statuses. They neither replay nor qualify the real peer fixture. Run:

```sh
node --test --test-reporter=tap tests/r0040-caller-contract.test.cjs
```

These are synthetic contract controls. Repository-wide registration and the
registered runner's exact verdict remain separate integration evidence.
