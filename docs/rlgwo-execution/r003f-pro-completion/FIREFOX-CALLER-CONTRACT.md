# R003F new Firefox caller contract — source proposal

Status: NEW SOURCE CONTRACT FOR IMPLEMENTATION AND R0040 RECEIVING. No browser launch, canonical adoption, old private repair recovery, native qualification or authority decision is claimed. Reviewer/author: `/root/firefox_route`, GPT-6 Astra Pro; separate subagent context with parent history, not blind or human review.

## 1. Fixed subjects and ownership

Implement a new caller under a new instrument identity. Do not edit or relabel the historical `r003f_capture.cjs` recipe, health001/cause001 receipts, private88/36 controls, old13-pin table, or existing four-page grant. The received exact source inputs are copied under `caller-inputs/`; their hashes and Git identities are in `new-serving-manifest.json`.

The product is the NEW eight-file frozen HTTP snapshot in `new-serving-snapshot/`, from df644. Its seven HTTP resources and one driver fixture total64,347,669 bytes. Manifest SHA-256 is `fc29743b1f40d19b6b5cd043ecfff3a16ca8adb1c952f8aab41e3e1a77d34304`. The original thirteen-pin membership is UNRECOVERED; this new complete static HTTP closure is not evidence that all thirteen historical members were received. No old pin or historical receipt is rewritten.

R003F owns the new health/product caller and its passive observer integration. R0040 owns admission of the engine-specific launch, common supervisor/lease/lock contract and canonical recorder. The source proposal can be implemented and checked through inert adapters before that admission. Actual browser execution remains UNADMITTED until its exact launcher, executable/profile/argv, runtime, common lock and private output custody are received.

## 2. Narrow exported interface

The new caller module exports these engineering seams for source controls. It is not a standalone browser launcher:

```js
validatePlan(serializedPlanBytes, expectedPlanSha256, trustedSourceBindings)
evaluateHealth(records, frozenFixtureExpectations)
evaluatePage(records, frozenPagePlan)
runHealth(frozenPlan, wrapperSuppliedSession, privateOutputSink)
runPair(frozenPairPlan, wrapperSuppliedSession, privateOutputSink)
```

`validatePlan` rejects unknown fields, malformed values, changed file/source identities, expanded page populations, retries, scene changes or loose source/URL patterns. Sessions are explicit source-bound constructor inputs, not environment-selected modules. The production binding must be frozen separately from inert test bindings. Importing the caller, its predicates or its controls launches nothing. The name `runProductPair` in earlier preparation notes refers to this same proposed `runPair` seam; it is not an existing recipe export or a recovered private runner API.

The caller receives an already prepared session from a separate wrapper. It neither imports a browser launcher nor discovers an executable, creates a lock, writes a browser lease, invokes the supervisor, or chooses process cleanup targets. R0040 owns those operations and the production session's receiving decision. A session claiming an admission string is not proof: the production constructor, source bindings and originating wrapper receipt require separate R0040 receiving. Inert controls use an explicitly synthetic session identity and cannot produce launch/native admission.

The minimum session contract exposes: immutable pair/context ownership and source bindings; a fresh pre-page integrity read; the one-use page-creation seam; passive request/document/observer records and collector-fault records; the reviewed original page-operation adapter; actual page-close and original held-fixture release operations; bounded passive finalization; and an outer-session teardown request. Each operation returns its observed records or error, not merely a helper's success Boolean. The caller owns the fatal latch, sequencing and advancement conjunction over those records. Page2 is unreachable when the caller's own source, declaration, terminal-accounting or custody check fails, even if a session helper or injected evaluator reports PASS. Private output persistence is an explicit sink operation with a retained failure result.

The wrapper owns fresh browser/context allocation, the common lock, one-browser lease, engine protocol observation capability, process teardown and final lease/census receiving. `runPair` uses only the supplied session and returns an additive caller receipt for the wrapper to consume. Its outer finally requests session teardown and preserves failures; it cannot infer actual process exit, release a lock or certify wrapper cleanup from that request. A top-level wrapper receives the caller result together with its independent launch/process/lease facts. Actual request identities remain separate in each source stream unless the admitted adapter supplies an exact join as described below.

`runHealth` is one new synthetic subject: one browser, one fresh context and two sequential fresh fixture pages, zero retries. Freeze the actual fixture bytes, exact URLs, script markers, deliberate thrown error and deliberate404 response before review. Use the same four observed resource paths as the public observer (`config.js`, native-sky CSS/JS and native-data JS), plus one document per page. The proposed healthy census is ten loopback requests and exactly one deliberately aborted external request across the attempt. That is a new fixture declaration, not a recovered predecessor fixture. Required404 is a completed HTTP response, not automatically a `requestfailed` event. Unexpected duplicates remain separate requests.

`runPair` accepts exactly one of the frozen specification's two pairs: host-only or host-plus-literal-DOM; one wrapper-owned fresh browser/context and two sequential fresh pages. A top-level sequencer runs the two pair wrappers sequentially. It never overlaps them. A pair's successful cleanup/common-lock release and the campaign's continuing integrity are required before the next pair. The four-page maximum is a ceiling: fatal failures stop early. No automatic retry or compensation capture exists.

The actual browser/context is held privately by the adapter. All page creation goes through a one-use `createNextPage(permit)` seam. The first permit follows source/launch/guard admission. A second permit can be minted only from the first page's finalized receipt. It is consumed before calling the actual `context.newPage`; failure consumes it. Test the real seam, not only a Boolean helper. Do not expose a bypass through raw `context.newPage` to the orchestration loop.

## 3. Record model and target-document accounting

Every record carries attempt/pair/context/page identity and a monotonic collector ordinal. Preserve raw host monotonic, host wall, browser performance and protocol clocks separately. Never subtract across domains. Every collector has a declared hard bound; overflow, parse loss, noncontiguous ordinals or persistence failure are retained and fail its completeness claim.

Document records retain browser protocol session, main-frame ID, navigation ID where supplied, committed URL, commit ordinal and the exact selected-document SHA-256. The target is the one intended main-frame navigation. A second main-frame navigation, detached/replaced owner frame, foreign context/page or unexpected redirect is fatal. Initial about:blank observations remain in a separate document bucket; never delete them or include them in the target document's one-DCL/one-load expectation.

**Actual installed Firefox boundary:** Playwright1.62.1 `lib/coreBundle.js` SHA-256 `9393fa79e1c67c74edc26b610d65a4f7ed73d345a762465cc88340a33a2454ac` passes `Page.navigationCommitted.navigationId` into its document state, and `Page.navigate` returns a navigation ID. Its `Page.eventFired` lifecycle handler consumes only `{frameId,name}`. There is no per-lifecycle navigation ID to invent. The reviewed Firefox observation adapter must retain a complete ordered commit/lifecycle stream from before page creation and explicitly attribute lifecycle events to the observed commit interval. Missing start coverage, ambiguous pending navigation, stream loss, second commits or unattached frame identity make that attribution NOT_ESTABLISHED. `page.url()` read at a later callback and a target URL string alone are insufficient substitutes. Record this as protocol-order attribution, with its assumption, not cryptographic document authentication.

Bind the target navigation response to the original expected index bytes using the original `response.body()` digest verification. Subresource byte identity requires its own observed body or a precisely scoped local serving identity; DOM load does not establish client bytes or script evaluation. Keep `serverBrowserJoin: NOT_ESTABLISHED` unless an independently reviewed exact join exists. Never join two requests by URL alone.

The raw protocol adapter is an explicit pending R0040/Firefox dependency. Do not silently patch Playwright internals, assume a Chromium CDP session works for Firefox, or claim the public Page event stream proves protocol completeness. Raw logs remain private and bounded.

## 4. Whole-context request accounting

Install Node guard, refusing proxy, context catch-all request route and WebSocket route before any page. Service workers stay blocked. Route installation/observation source is bound before launch. Worker requests, speculative preload requests, failures, redirects and requests without available frame ownership are retained; unknown ownership is explicit, never silently filtered out.

The public request ledger keys each actual Playwright Request object with a fresh stable ID. The raw protocol ledger separately keys `(sessionId, requestId)`. A bridge between these ledgers requires a real engine-supplied identity; matching URL/order/count does not establish a bijection. Independently check each retained stream's own accounting and state the join limit. Record redirect links as distinct requests, not URL replacements.

Each request's record contains URL, method, resource type/cause, available owner identity, route disposition, response/status/MIME when observed, and exactly one observed terminal (`requestfinished` or `requestfailed`). Missing or duplicate terminal events are incomplete observation. A deliberately aborted external request still occupies a request record and must have the expected observed failure. A held lunar asset may remain pending during capture; after original close/release it requires a genuine observed terminal or remains an explicit cutoff. Never synthesize terminal success from page close, response.destroy, an empty process census or an HTTP status.

The unchanged public host observer's PATHS list contains only the document, config and three native-sky resources. It does not cover the two held lunar asset paths. The new caller therefore needs a separate bounded held-request lifetime ledger (actual request/response close/error observations, no source stream or invented read count while held), in addition to whole-context request accounting. Do not pass those paths to the old helper and then ignore its refusal, or claim its five-path completeness covers all seven runtime paths. Preserve errors through errorMonitor/ordinary owner handlers; observation must not consume an otherwise unhandled error.

Both `evaluateHealth` and the top-level `runHealth` terminal conjunction must enforce the complete frozen request population, including the exact single external negative. An additional safely aborted external request fails the entire caller even if an injected predicate reports success. Reject unknown external attempts, unexpected second occurrences and wrong negative URL/method independently of isolation's escape count.

For product pages, retain the original fixture function for `api.aladhan.com/v1/timings/DD-MM-YYYY` and original in-page weather shim. Only the exact declared Google Fonts stylesheet URL is an expected external abort, at most one per target document in this new proposed caller. The two unchanged preconnect hints confer no transport permission. Any proxy hit or Node refusal still fails, including one involving an otherwise declared URL. Any other external request is aborted, retained and fatal even when no bytes escaped. Do not add broad host exceptions. Product-native retry/request multiplicities are recorded individually; the original product's internal recovery behavior is not rewritten to satisfy a census. The new diagnostic does not claim to reproduce predecessor populations.

## 5. Serving, MIME and frozen action sequence

The only successful local HTTP file routes are:

| Exact path | MIME | Initial-tier behavior |
|---|---|---|
| `/index.html` | `text/html` | Exact B0 bytes; original `cache-control: no-store` |
| `/config.js` | `text/javascript` | Exact pinned bytes |
| `/real-sky/native-sky.css` | `text/css` | Exact pinned bytes |
| `/real-sky/native-sky.js` | `text/javascript` | Exact pinned bytes |
| `/real-sky/native-data.js` | `text/javascript` | Exact pinned bytes; only the source-generated `nativeSkyGeneration=<positive integer>` query |
| `/moon/assets/dem.bin.gz` | `application/octet-stream` if served | Original hold: no headers/body, close page, then destroy held response |
| `/moon/assets/colour.bin.gz` | `application/octet-stream` if served | Same original hold |

No Content-Encoding header is added to the already compressed lunar asset files. `tests/r0002-ordinary.json` is a driver input, not an additional HTTP route. Unknown local paths receive the original empty404 negative and a fatal caller `unexpected-source-path`; no invented favicon or extra runtime resource is acquired. This is a new finite server policy, not a claim about historical server membership.

Admit every byte/hash before launch and recheck after. Bind the actual selected memory body for the document. Retain actual response Content-Type as well as local MIME intent. A healthy styled product observation requires source-known CSSOM/applied-style checks, including enabled native-sky stylesheet and computed absolute positioning of the preview/refined canvases. A2's correct-bytes/wrong-MIME negative demonstrates why file identity is insufficient. Added observation has its own scheduling cost and is not a zero-overhead claim.

For each page preserve the original action order: fresh page; original error listeners; original `started=Date.now()`; fixed-time installation; original weather init script; original navigation; selected-document body digest; original tier readiness; original PNG/readback/census. Additional observer setup must be explicitly placed before navigation and fully awaited. Do not call an adopting Moon getter. The corrected optional DOM helper uses `BindingSource.context`; its original page/frame/token/ordinal guards remain.

The c6927 module exports only `indexFor`, `workerPin`, `rasterOptions`, `verifyFirefoxGibbousInputs`. It does not export the old `capture`, `serve`, `weatherFixture` or state readers. Therefore the implementer must supply an explicit new adapter with reviewed copies/extraction of the relevant original function bodies and the exact minimal control-flow delta. It cannot pretend that a public exported capture API already exists. Preserve the source hash and new extraction/diff identities; no silent monkey-patch or broad source rewrite.

## 6. Deadlines and teardown

Retain original navigation30,000ms; initial-tier150,000ms from that page's original host `started`; PNG15,000ms; failure-PNG5,000ms; terminal-read2,500ms. A failed operation keeps its original error, elapsed times and outcome precedence. Do not restart a tier clock after navigation, extend a late operation, run another page to compensate, or turn a late result into timely success. Pending operations that might later act invalidate advancement until their closure is established.

The canonical capability wrapper is not the product wrapper: it has a300s maximum and a fixed Canvas validator. Two product pages can reach345s using the original readiness/PNG/failure-PNG/terminal limits before close costs. Use the unchanged generic R0040 supervisor through a **new, reviewed pair wrapper**. Proposed additional safety bounds are health90s and product-pair390s, plus the supervisor's5s TERM/5s KILL windows; propose a5s per-page cleanup observation budget. These are new finite diagnostic/cleanup bounds requiring R0040 receiving, not extensions of any page/science deadline and not claimed to be previously admitted. If they cannot complete cleanup, retain failure and stop. Never loosen a source deadline to fit the wrapper.

One wrapper invocation binds exactly one browser lease. The proposed new caller lease retains `browserPid`, `browserProcessIdentity` (`pid`, `ppid`, `pgid`, `sid`, `startTicks`, `bootId`, `executable`), `supervisorPid`, `ownerSha256`, `released`, `childExitCode` and `childSignal`. The wrapper verifies the actual direct parent, observed executable/start identity, exact owner bytes, integer exit0/null signal and before/after source hashes against its own admission. Choose a new explicit caller receipt/lease schema for R0040 receiving; do not label a product receipt as `r0040-native-venue-capability/2` or overwrite one browser's lease with the second pair's PID. Generic supervisor acceptance of a `browserPid` field alone is not full caller/owner validation.

Finally-path requirements are conjunctive and each failure is retained:

1. Persist the original page result at its original seam, preserving its operation error; record any persistence error separately.
2. Close the owned page. If it is not demonstrably closed, no observer `finish()` may be called as though closed.
3. Perform the original fixture release after close; it destroys held responses, never releases asset bodies before the initial-tier capture.
4. Passively retain actual request/response/source close tails within the new declared cleanup budget. No stream may be resumed or given a synthetic close to manufacture completeness. At the cutoff, finish the host collector and preserve every open target. Finish the DOM helper only after actual page closure; `bridgeStreamComplete` remains false regardless.
5. Persist the additive final page, network, source, observer and cutoff receipts plus the file manifest. Only then evaluate advancement. Persistence/closure/source/instrument/isolation uncertainty forbids page2.
6. Close context/browser/server in the outer finally. The wrapper/supervisor observes the actual exit, lease and owned processes. Hold the genuine shared host lock through all cleanup and persistence. Release only on empty observed owned census and exact unchanged owner bytes. Never remove an unrelated or stale lock on assumption.

Passive tail waiting is a declared new instrumentation treatment; it must not be represented as unchanged old driver timing. Collector completeness and actual resource coverage remain distinct. Browser normal exit does not repair an earlier source or page failure. Any cleanup intervention, missing lease, owner change, unproved process identity or remaining process fails the attempt.

## 7. Exact advancement predicate and required controls

`permitNextPage` requires all of: previous page closed; original held assets released in order; host collection finalized without overflow/fault/cutoff; applicable DOM host collection finalized (without promoting bridge completeness); every required request terminal accounted for; strict isolation and request-declaration rules still valid; source/document/MIME identity still valid; output receipts durably retained; no fatal latch; no unowned pending operation; within the fixed page population and remaining outer budget. The typed fatal latch is monotone. It is set at the source-admission failure site, before catch/finally, not inferred afterward by searching an error string.

An ordinary navigation/readiness/capture failure can leave next-page eligibility true only when every condition above holds. Its failed result still makes the attempt fail overall. Source or manifest mismatch, wrong document digest, unexpected route, observer installation failure, unknown process ownership, incomplete close or custody failure cannot be downgraded to an ordinary capture failure.

Before asking R0040 to admit the real caller, exercise the actual entry/creation seam with a healthy control and these bounded negatives:

- Predicate reports success but an extra external request was safely aborted: top-level caller fails.
- Initial about:blank lifecycle plus exactly one target lifecycle: blank records retained, target count correct; ambiguous/lost commit interval fails.
- Two requests for the same404 URL: both retained, frozen health census fails; no URL deduplication.
- Wrong document hash on page1: `newPage` called once, page2 never created or navigated, page1 evidence/cleanup retained.
- Ordinary page1 capture failure with valid closed/finalized evidence: page2 can run, overall attempt remains FAIL.
- Missing/duplicate terminal, foreign frame/context, changed target navigation, protocol overflow or event-parse loss: completeness fails.
- Held Moon requests remain pending until page close, then original destroy; missing actual close/terminal stays a cutoff.
- Correct CSS bytes with wrong MIME or unapplied known CSS rules: source/style admission fails.
- Page close throws, observer finish throws, final persistence fails, source changes between pages, owner bytes change: no next page/pair.
- Unrelated existing child, browser abnormal exit, uncleared lease or supervisor intervention: no lock release claim or success.
- Forged/reused page permit and expanded page/retry plan: refused before actual page creation.

These are new controls with new counts and identities. They do not reproduce the lost88/36 controls or rescore historical FAIL. The source-only implementer may complete these controls without a browser; actual protocol/launch/cleanup behavior remains a separate required receipt.

## 8. Remaining receiving dependencies

R0040 must receive the new exact caller/wrapper source and return its engine-specific Firefox launch/profile/lease/common-lock disposition. Exact Firefox1538 bytes, runtime tuple, private output sink and actual raw-protocol receiving remain missing. The historical13-pin membership remains UNRECOVERED. These gaps do not prevent source implementation against this new closure, but prevent claims of predecessor preservation, admitted launch or native/owner acceptance. The original health001/cause001 FAIL, duplicate404 uncertainty, five document stalls and hidden-control/native/owner gates remain unchanged.
