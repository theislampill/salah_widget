# R0040 live original-clock and held-response producers

Status: **implemented source instruments; native admission NOT OBTAINED here**. This round-8 work receives only instrumentation from PR 167. It does not import that branch's product behaviour, adopt the proposed resource amendment, change the original acquisition budgets, or close any human/device/owner row.

The baseline is main `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3`. The predecessor is PR 167 head `d90d88704587d987ce47709f1d0801767d552fca`. Its [safe-stop record](https://github.com/theislampill/salah_widget/blob/d90d88704587d987ce47709f1d0801767d552fca/docs/state-contracts/R0040-safe-stop-20261129.md), [caller contract](https://github.com/theislampill/salah_widget/blob/d90d88704587d987ce47709f1d0801767d552fca/docs/state-contracts/R0040-caller-contract.md), [initial-process witness record](https://github.com/theislampill/salah_widget/blob/d90d88704587d987ce47709f1d0801767d552fca/docs/state-contracts/R0040-initial-process-witness.md), and [control-transfer record](https://github.com/theislampill/salah_widget/blob/d90d88704587d987ce47709f1d0801767d552fca/docs/state-contracts/R0040-control-transfer.md) remain the source of the legacy obligations. In particular, a close invocation is not a close observation; a fulfilled promise is not a page-close event; a timestamp snapshot is not a live original-clock reader.

## Received dependencies

These two files are byte-identical selective receipts. The supervisor's historical mention of `extraction.json` in its docstring is provenance, not a runtime dependency. Neither module imports product code or launches a browser on import.

| Local path | PR 167 source path | SHA-256 |
| --- | --- | --- |
| `tools/qa/r0040/lifecycle/legacy-pidfd-supervisor.py` | `tools/qa/r0040/capability/pidfd-supervisor.py` | `7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37` |
| `tools/qa/r0040/caller-contract.cjs` | `tools/qa/r0040/caller-contract.cjs` | `98439f8a663679ba999e7a84a70ea67a08b7786eeb3727b385aac7807db8a9d5` |

New implementation consists of `original-clock.py`, `original-clock.cjs`, and `held-response-producer.cjs` in `tools/qa/r0040/`. `tests/r0040-live-producers.cjs` is the executable source-control entry. Node built-ins and Python's standard library suffice; the producer accepts the real browser adapter later supplied by the campaign.

## Two clock origins that must stay distinct

| Property | Existing Linux original witness | New Node original attempt |
| --- | --- | --- |
| Constructor | `createOriginalClockReader(...)` | `createNodeAttemptClock({runId, budgetSeconds})` |
| Scope in a sample | `legacy-linux-original` | `original-node-attempt` |
| Clock | A fresh Python `CLOCK_MONOTONIC` syscall in the original boot/time namespace | A fresh `process.hrtime.bigint()` sample in this Node process |
| Original origin | The unchanged supervisor's witness, including original raw seconds and projected millisecond window | A conservative process-birth bracket from `process.uptime()` and surrounding `hrtime` samples, frozen at module initialization |
| Budget | Original 90 or 390 seconds; no replacement window | Exactly 90 or 390 seconds from the conservative process-birth origin; no renewal for a named attempt |
| Boot/namespace | Actual Linux boot UUID and `/proc/self/ns/time` must match the original witness, original driver, and supervisor | No Linux witness, boot UUID or namespace equivalence is claimed; the clock has a process identity and fresh clock-instance ID |
| Windows | Explicit refusal: this is not a Windows witness protocol | A new original Node attempt can be created; this does not join a previous Linux witness |
| Browser/Date epoch | Neither is substituted for Linux monotonic time | `Date.now()` is recorded separately with a surrounding `hrtime` bracket, for diagnostics only; no browser-clock mapping is asserted |

Each independent campaign attempt should run in its own newly born Node child. Constructing a clock later in the same process consumes the already elapsed process lifetime. Reusing a `runId` returns the original clock; attempting to change its 90-second budget to 390 seconds, or vice versa, throws. Different run IDs in the same process still share that process-birth origin. A new constructor call cannot move the deadline into the future relative to process birth.

The Node birth bracket includes a one-millisecond representational margin on each side of the `uptime` conversion. This is a process clock origin, not a physical display or authority-clock calibration. Native timing qualification must measure the actual browser/display relationship and its uncertainty separately. No authority expiry, page clock, wall clock, or delivery result is inferred from this origin alone.

### Shared consumer interface

```js
const {createNodeAttemptClock, createOriginalClockReader} = require('./original-clock.cjs');
const clock = createNodeAttemptClock({runId, budgetSeconds: 90});
const original = clock.original;  // frozen original window, identity and provenance
const sample = clock.read();     // synchronous, fresh observation
```

`original` supplies `clockId`, `runId`, `startedMonotonicMs`, `deadlineMonotonicMs`, and `budgetSeconds`. The Linux original also supplies `startedMonotonicSeconds`, `termGraceMs` and `killVerificationMs`. The Node original supplies its process-birth bounds and a separate diagnostic epoch mapping.

A successful sample supplies `scope`, `legacyWitnessJoined`, `clockId`, `runId`, `monotonicMs`, `sampledMonotonicNs`, `lowerMonotonicMs`, `upperMonotonicMs`, `uncertaintyMs`, `withinWindow`, and `status`. `uncertaintyMs` contains the complete conservative integer-millisecond envelope, including an integer boundary crossed during sampling. Admission requires the entire envelope inside the original half-open window. A sample at the deadline, an expired sample, a reversed clock, or changed original identity cannot create a new window.

### Linux live reader

```js
const reader = createOriginalClockReader({
  python: 'python3',
  witnessPath,
  witnessSha256,
  // Optional; defaults to the selectively received pinned file:
  supervisorPath,
  supervisorSha256: '7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37',
  sampleTimeoutMs: 5000
});
const sample = reader.read();
```

Every read starts a bounded Python child of the original Node driver. It re-reads bounded regular files with no-follow semantics, verifies the exact supervisor and witness hashes, rejects duplicate JSON keys, verifies the original start/budget projection, and checks the common-lock owner and initial-lease bytes against their original identities. It verifies the original driver PID/start ticks, executable, parent/session/group, boot and time namespace while retaining a fresh pidfd for that live driver. It checks the original supervisor's namespace. The browser may already be closed: requiring it alive during cleanup sampling would discard legitimate terminal chronology. The initial snapshot still must bind that browser identity exactly.

The child samples `time.monotonic_ns()` on each call. The Node bridge keeps the child's Linux epoch; it adds the entire measured call duration, conservatively rounded, to the upper bound for the consumer's subsequent event. It never adds a Node timestamp value to the Linux timestamp value. That transport bound may be too wide near a deadline and then refuses admission. The child-call timeout bounds that read; it does not restart the acquisition budget. A timeout, changed source, changed witness, missing live driver, wrong namespace, or unavailable kernel facility throws a refusal with a specific code.

This reader checks clock and snapshot consistency. It does not make arbitrary supplied files into independently authenticated supervisor evidence. The canonical caller still owns the actual lease, supervisor launch and exit, lock acquisition/release, source/runtime hashes, and the final independently obtained witnesses required by the predecessor.

Diagnostic CLI:

```sh
python tools/qa/r0040/original-clock.py --probe
```

The probe returns `r0040-clock-facts/1` with `scope: "clock-facts-only"` and `legacyWitnessJoined: false`. Exit 0 means the clock facts needed for a possible join were observed; exit 2 means unsupported. It is never itself a witness join. The commissioned source venue has `CLOCK_MONOTONIC` but lacks `/proc/self/ns/time`; its probe therefore reports `UNSUPPORTED` and no fabricated namespace. A positive original Linux witness join remains **NOT OBTAINED in this venue**.

The full CLI accepts `--witness`, `--witness-sha256`, `--supervisor`, and the fixed `--supervisor-sha256`. It returns `r0040-original-clock-sample/1`, or `r0040-original-clock-refusal/1` with `NOT_OBTAINED`. The legacy supervisor's defaults are not changed: explicit 90/390 acquisition recipes must supply their intended original budget when creating a witness.

## Held-response producer

```js
const {createHeldResponseProducer} = require('./held-response-producer.cjs');
const producer = createHeldResponseProducer({runId, serverId, clock, journalPath, serve});
const origin = await producer.listen();
```

The server binds `127.0.0.1` on an actual assigned port. `serve(request, response)` handles non-held fixture requests; it is optional. The campaign must install a context-wide loopback-only route before creating any page. This server does not authorize outbound page traffic, create a browser, provide CSS observations, verify source files, or replace process supervision.

Attach the observer to a fresh `about:blank` page before navigation:

```js
const document = producer.observePage(page, {
  documentId, contextId, pageId, closeMethod: 'page.close',
  heldRoutes: [{
    id: 'dem', url: origin + '/moon/assets/dem.bin.gz?case=one',
    method: 'GET', resourceType: 'fetch', attempts: 1,
    disposition: 'hold', sourcePath: 'moon/assets/dem.bin.gz',
    intendedSourceSha256
  }]
});
// In the previously installed context route, use document.hold(route) for each
// exact held declaration. Continue/serve only the explicitly owned loopback
// fixture routes; abort every other origin before it can reach a network.
```

The existing caller contract's literal held paths remain `moon/assets/dem.bin.gz` and `moon/assets/colour.bin.gz`. Exact canonical URL, query, port, method, resource type, source identity and attempt count are supplied by the recipe. The inherited non-document resource types are accepted; the producer does not invent a narrower fetch-only protocol. Repeated attempts to the same URL are distinct observations. The actual source inventory must substantiate `intendedSourceSha256`; a held response does not serve or attest those source bytes.

### Correlation and raw events

`document.hold(route)` requires the exact request object previously observed through the page's `request` event. It preserves `request.allHeaders()`, rejects a pre-existing reserved header, and adds a random one-use `x-r0040-held-request` token to that actual `route.continue()` call. The declared recipe must allow this fixture header seam. The server accepts a hold only when the incoming header matches an issued token and the exact method/host/request target. A missing, wrong, reused or mismatched token is a retained failure, even if the URL and request order otherwise look plausible.

The server associates actual incoming request, `ServerResponse`, and socket objects. Object identity supplies IDs; URL/count/order coincidence does not. A response is pending until its actual `close` event. A socket is open until its actual `close` event. The producer instruments response `write`/`end` calls to count submitted bytes and treats unexpected held writes/end as failures. No headers or body are normally sent for a held response.

The exclusive new JSONL journal appends the original identity, issued/claimed token digests, actual event order and clock samples, live and final checkpoints, failures, interventions and the terminal result. It keeps the following distinct:

- browser request, route continuation return, server hold and live pending state;
- page-close requested, actual page-close observed, and actual close-promise fulfilled/rejected;
- release entry membership, individual response-destroy calls and release return;
- actual browser request failure/finish, actual response close, actual socket close, server-close invocation and actual server-close callback;
- a deadline or abort, later observations during cleanup, and an unresolved promise at the final cut.

The corresponding caller-contract events keep their exact predecessor shapes. The richer clock bounds and correlation details remain in the raw transcript. Token values and unrelated request headers are not written into the transcript; issued and claimed SHA-256 token digests preserve the association.

### Checkpoint, close and terminal methods

`document.checkpoint()` is called once after all declared held attempts have actually arrived and their route continuations returned. It records the live pending browser-request and server-response sets, and actual zero-body/unended/unclosed response state. An incomplete checkpoint fails. It does not wait for missing attempts or silently fabricate them; the campaign's bounded waiter uses the same original clock.

`await document.closeAndRelease()` records the requested close method, calls the real page or context close method, observes the page's close event and promise settlement independently, and releases the actual pending response set. It then observes browser-request cancellation and server-response closure. A fulfilled promise without a page-close event fails. `requestfinished` is never relabelled as the required failed held cancellation. An unresolved close promise remains unresolved; a timeout is not settlement.

`document.receipt()` returns `{documentId, holdPolicy, heldRequests, holdLifecycle}`. `holdPolicy` is the exact `r0040-initial-moon-hold-policy/1`; `holdLifecycle` is the exact `r0040-held-document-lifecycle/1`. The caller joins `heldRequests` with its actual served/aborted requests and supplies the remaining source, CSS and supervision observations. This producer does not invent those observations.

Before another page can be observed, the predecessor must have a valid live checkpoint, observed page closure, settled close call, and empty terminal pending sets. Its context may be reused after `page.close`; a context retired by `context.close` cannot be reused. Page objects and page IDs are one use. Every event in the second document uses the same original deadline and the shared increasing ordinal; the page boundary creates no fresh budget.

`await producer.finish()` releases the actual final pending set, calls `server.close`, and observes its callback and actual held socket closure. It returns `r0040-held-producer-result/1`, including `status`, `failures`, the exact `r0040-held-server-terminal/1`, original clock identity, and transcript byte count/SHA-256. PASS requires no recorded failure and actual terminal cleanup. `nativeQualified` remains false: it is not a native, display, human or owner acceptance result.

`await producer.abort(reason)` stops further admission waits and records a failed attempt. Cleanup may observe late events within a named five-second grace. That grace does not permit new acquisition and cannot turn the failed attempt into PASS. A late fulfilled/rejected close promise is retained distinctly from the earlier timeout/abort; a promise still unresolved at the final cut produces `OWNED_CLEANUP_UNSETTLED`, even when socket cleanup succeeded. Calls after a finished result are idempotent. External process supervision remains responsible for the browser/process tree; this fixture destroys only its owned sockets.

## Source controls and limits

```sh
node --test tests/r0040-live-producers.cjs
```

Set `R0040_PRODUCER_CONTROL_OUT` to a new output directory to retain each loopback fixture's actual JSONL transcript and a source-only result/receipt. Existing names are never overwritten. This optional retention path changes no verdict or acceptance rule. The source run retains both the positive lifecycle and expected failed controls; an expected rejection still has `result.status: "FAIL"` in its own artifact.

The positive held controls use real child Node HTTP clients and real loopback server/response/socket events. The page adapter is deliberately a source-test adapter, not an actual browser. Controls cover identical URLs with distinct tokens and sockets; wrong/reused tokens; wrong query target; an unobserved lookalike request object; missing page-close observation; a finished rather than failed held request; two closed-page prefixes; expired original windows; late settlement; unresolved cleanup; explicit abort; source/witness digest changes; the inherited alternative route syntax; non-renewable named budgets; and integer-boundary uncertainty. Deadline faults and the deterministic boundary projection use declared negative/control inputs and are not admitted as live clock evidence.

The positive real HTTP lifecycle is also passed through the unchanged predecessor caller validator with explicitly declared surrounding metadata fixtures. It accepts the serialized lifecycle and rejects removal of the server-close callback. Its `runtimeAdmitted`, `nativeQualified`, `physicalDisplayQualified` and `humanAccepted` flags stay false. This is independent schema agreement, not authentication of fixture metadata.

The tests first failed because both producer modules were absent. Subsequent failing-before controls exposed and corrected finished-request acceptance, dropped late settlement, interruption waits, renewed named budgets, an unnecessarily narrow resource-type check, understated integer-envelope uncertainty, and legacy cleanup-grace/projected-witness boundary checks. The metadata refusal controls inject only a declared namespace fact to reach those early refusal branches on this host; no such control reaches or claims a live Linux join. Test receipts belong to the round-8 source qualification record; they cannot replace the actual pinned browser, original Linux join where applicable, process lease, native Windows health/held cells, display capture, authority-to-pixel timing, or original-pack/human evidence.
