# R003F acquisition observers

These are optional acquisition diagnostics. Importing them starts no browser or server.
They do not select a renderer, establish native qualification, change any acceptance
criterion or replace the existing shared recorder. Exact driver integration is a separate
R0040/coordinator receiving step.

## Literal DOM resource boundary

`tools/qa/r003f_script_boundary.cjs` observes resource `load`/`error` events for the
predeclared config, native-sky CSS/JS and native-data script paths. Source SHA-256:
`da4d4ae82039021368cd19bb5665907ec87ba42bf6913c1763382e134f32309d`.
This is the later68f6 correction described in
[SCRIPT-BINDING-CORRECTION.md](SCRIPT-BINDING-CORRECTION.md). The original
reviewed helper SHA `3add25f3a761b9e7c230fbc38e1c9d6529a192d8e2600d83c2f174080efd2f7a`
and its historical49 simulated tests remain evidence at that earlier subject;
the corrected registered tests have54 cases, with the actual client ownership
field and five additional controls.

The adapter requires a fresh open `about:blank` page. Await installation before the
original navigation. It uses Playwright's actual `context` binding-source field and
does not rely on a remove-binding API unavailable in the preserved Playwright version.
The caller closes the page/context; the observer does not add a timeout or query a
hung page. Page destruction bounds the exposed binding's lifetime.

### Failure-safe receiving pattern

The old author example finalized after `try/finally`; a navigation exception therefore
skipped finalization. Independent review preserved that one-test failure and verified
the corrected failure-path placement. The receiving pattern below keeps the original
operation failure separate from close, finalization and persistence errors. These are
caller seams, not an executable capture recipe or authority to change their deadlines.

```js
let boundary;
let receipt = null;
let operationFailed = false;
let operationError;
const cleanupErrors = [];
try {
  boundary = await attachScriptBoundary(page, {targetURL, contextId, pageId});
  await originalNavigationAndCapture(); // Existing actions and deadlines.
} catch (error) {
  operationFailed = true;
  operationError = error;
} finally {
  try { await page.close(); }
  catch (error) { cleanupErrors.push({phase: 'close', error}); }
  if (boundary) {
    try {
      if (!page.isClosed()) throw Error('page closure not established');
      receipt = boundary.finish();
    } catch (error) { cleanupErrors.push({phase: 'finalize', error}); }
  }
  try {
    await retainOriginalResultAndDiagnostics({
      operationFailed, operationError, receipt, cleanupErrors,
    });
  } catch (error) { cleanupErrors.push({phase: 'persist', error}); }
}
if (operationFailed) throw operationError;
if (cleanupErrors.length) {
  throw new AggregateError(cleanupErrors.map(x => x.error), 'diagnostic cleanup incomplete');
}
```

The actual integrated sink must preserve all original receipt fields and incomplete
teardown/persistence outcomes. Failure to close cannot be labeled a complete collection;
failure to persist cannot be labeled durable evidence. The example does not wait longer,
retry a failed capture or replace an original exception with an observer exception.

### What the receipt means

- `hostCollectionComplete` concerns the closed host collection only. It can be true
  with installation alone. It does not establish that every browser message arrived.
- `bridgeStreamComplete` is always false. A final message may be lost without a later
  message to disclose the gap; page close can race queued bridge delivery.
- `scriptEvaluationSuccess` is always `NOT_ESTABLISHED`. A DOM load boundary does not
  prove successful script evaluation or asynchronous startup; absence does not prove
  nonexecution.
- `nativeQualified` is always false. The trusted page and platform APIs are assumptions.
  An owner token separates the collector's messages; it does not authenticate a native
  event against a malicious page that can call its own exposed binding.
- Resource path/origin is resolved from the element at event time. A changed document
  base can make that differ from the URL used when the browser prepared a fetch. It is
  not a client-byte digest, historical fetch-origin proof or server/browser join.
- Host nanoseconds and page performance milliseconds are different clock domains;
  subtracting them does not yield latency.
- Events, outstanding calls, counters and retained faults are bounded. JSON escaping
  of several bounded faults or a long allowed target URL can exceed the host's message
  bound. That path records a rejection and fails closed; it is a retained robustness
  limitation, not evidence of complete delivery.

The observer changes the declared instrumentation even though it changes no served
product bytes. Scheduling/overhead and actual browser event behavior are not established
by Node/VM tests. No original launch grant or old recipe digest is reused for it.

### Review and tests

Historical original-helper cold review reran25 author tests,24 independent tests and all nine frozen
mutants. The 49 normal tests passed. Every mutant failed through its intended assertion
(205 passing / 20 failing assertions across 225 aggregate tests). The incorrect receiving
example remains a separate preserved 0/1 negative; the failure-safe arrangement passes.

Review report SHA-256:
`98f96019c606d1fb1672a6b96bd6b4f8b240dfdc5c2254845d14b9e52feeffa1`.
Review manifest SHA-256:
`1e55818f5ffa75789640f394738b2f2c910922bec0b206532e51e34bc606f1e0`.
These are ordinary engineering reviews of exact bytes, not formal readiness, F-REV
visual acceptance, native capture, physical measurement or human evaluation.

Registered suites:

```sh
node --test --test-reporter=tap tests/r003f-script-boundary.test.cjs tests/r003f-script-boundary-adversarial.test.cjs
```

## Host delivery observer

A separate per-request host observer distinguishes actual local header state,
source/read errors, response finish/close and browser request/response/finished/failed
events. Its R1 and R2 cold-review failures remain preserved. R3 separates incoming
request, response and source lifetimes, so response close does not silently end the
other error tails. The exact R3 source passes cold non-author review at helper scope:
45 author tests and 18 independent probes pass. Source SHA-256:
`2a2c43c0c345204a253220dca69ebd380df486b9862f330a6b8d7698b81f0532`.

The real response-close-before-ENOENT witness now retains the source error and its
close; its intentionally still-open incoming request produces a request-only cutoff
and incomplete collection. A late incoming ECONNRESET is retained until request close.
Otherwise-unhandled late errors still throw their original Error objects. Each open
emitter tail remains under the hard binding cap; completed emitters release listeners.
Finalization records exact open-target cutoffs, even when event rows overflow.

The unchanged predecessor suites produced 34 PASS / one FAIL because a supposedly
completed fixture never emitted incoming-request close. The independently reviewed
fixture amendment adds that actual terminal event and its listener accounting, without
changing numerical assertions. The old negative and a similar reviewer fixture
correction remain preserved. They do not make unfinished lifetimes pass.

Review report SHA-256:
`f8a4d7205cf25041c59a6302076d029f504051fb0f98d96df284a50b27e65d8d`.
The [API and integration seams](DELIVERY-OBSERVER-API.md) specify immutable lease
labels, selected response-body identity, header/source hook placement, error behavior
and cutoffs. Those exact seams still require review in the actual capture driver.
`collectionComplete` is collector completeness, not success of the observed delivery
or completeness of the required resource population.

No URL-based server/browser join, script evaluation success or native qualification
is inferred from this observer. Late collection cutoffs must remain explicit.

## Passive logical-raster component sampler

`tools/qa/r003f_hidden_components.cjs` accepts explicit logical-raster pixel indices
and copies selected background, stellar and diffuse RGB samples. It invokes no
currentness, adoption, compose or publication method. Native typed-array intrinsics
read length/type without invoking inherited accessors; integer views with forged
Float64 prototypes are rejected. Source SHA-256:
`736a0bf0af3bb6dd134499441e099c2ba8c97e5d10528d28002a909b31067be1`.

Cold R2 component review independently passed 15 author tests, nine original
adversarial witness replays and 15 new type/view-boundary tests. The inherited getter
witness now records zero accessor reads and zero synthetic currentness calls. The
original R1 failures are retained. The 15 author and 15 new independent tests are
registered here; the original nine replays remain in the separate review receipt.
Review receipt SHA-256:
`9fcf808cb3cebcb1cf9e27076145cd343d579275e9af13ce8a3ba170bace7915`.

This copies source samples only. `realSkyFrame()` may expose an accepted candidate
while an older frame remains painted. `displayedFrameCurrent` remains null,
`pngProjectionEstablished` and `nativeQualified` remain false. No device projection,
foreground/CSS composition, PNG reconstruction, snapshot atomicity under concurrent
shared-memory writes, network admission or original hidden-control criterion is
established. Ordinary own-data records and trusted platform intrinsics are explicit
assumptions; arbitrary Proxy/global purity is not promised. Missing components remain
`NOT_OBSERVED`; samples and index lists are detached from their source arrays.

This component has no Pillow dependency. The later canonical raw consumer received
R0040's unchanged dependency-free decoder and its own independent review; see
[HIDDEN-RAW-CONSUMER.md](HIDDEN-RAW-CONSUMER.md). That later source scope does not
turn component sampling into PNG projection or resolve the historical
+2.8540091560 L* failure. Original raw-admission review failures remain preserved.

Primary API definitions: [Playwright Page](https://playwright.dev/docs/api/class-page),
[BrowserContext](https://playwright.dev/docs/api/class-browsercontext),
[HTML scripting](https://html.spec.whatwg.org/multipage/scripting.html), and
[Node HTTP](https://nodejs.org/api/http.html).
