# R003F passive delivery observer, protocol 3

This module records host observations. It starts no browser, server, timer or network operation; performs no browser round trip; changes no response/source bytes; and makes no scientific/native acceptance decision. Caller integration, browser event populations and integrated overhead still require separate qualification.

## Unchanged construction and page/driver interface

Create one observer per page with immutable context/page labels and the exact loopback origin. Attach page listeners before the unchanged navigation. Retain the original driver control flow, clocks, deadlines, guards and outcome precedence.

```js
const observer = createObserver({
  origin, contextId, pageId,
  maxEvents: 512,
  maxActiveServerBindings: 64,
});
observer.attachPage(page);
```

`attachPage` permits one attempt. A partial attachment is recorded, cleaned up and rethrown. Browser request identity is bound to the actual request object; later cached events still check main-frame ownership. No server/browser URL join is performed.

Use `phase(name, detail)` at the original navigation, document-verification, screenshot, terminal-read and close seams. Plain JSON data and Node `Error` values are copied; normal Error message/code/cause are retained rather than serialized as `{}`. Accessors and `toJSON` are not invoked. Error name/message/code limits are 80/1,024/80 characters with explicit truncation and overflow. Nested causes are bounded to two levels. Metadata has six-level, 64-entry, 64-element and 8,192-character serialized bounds; sparse or named-property arrays are rejected. Primitive JSON rejection values remain primitive values. Unsupported data produces an explicit collector fault. Original errors are neither frozen nor consumed.

```js
observer.phase('navigation-start');
try {
  const response = await originalNavigation();
  observer.phase('navigation-returned');
  // Original response verification remains unchanged.
} catch (error) {
  observer.phase('navigation-rejected', {error, originalTimeoutMs: 30000});
  throw error;
}
```

The same principle applies before the existing deliberate screenshot-error suppression: retain the original error without changing the screenshot deadline or the original outcome. The helper changes none of the original 30-second navigation, 150-second tier, 5-second diagnostic screenshot or 2.5-second terminal-read limits.

## Server, header and source seams

At request acceptance, bind the current caller lease immutably. That is a lease label, not proof of correspondence with a browser request. Do not change request headers, URLs, origins or routing to manufacture a join. Source identity must describe the actual selected response bytes, including a transformed `indexFor(...)` body when applicable, rather than blindly using the on-disk index hash.

```js
const binding = observer.attachServer(request, response, {
  path: resourcePath,
  sourceBytes,
  sourceSha256,
  readBytes: () => stream ? stream.bytesRead : null,
});

// Keep original operation, arguments and order:
response.writeHead(originalStatus, originalHeaders);
binding.headersEmitted();

stream = fs.createReadStream(originalFile);
binding.attachSource(stream);
stream.on('error', originalSourceErrorHandler);
stream.pipe(response);
```

This is a placement illustration, not an integrated serving-route patch. Preserve the original relative order of stream creation, original handler installation and piping. Install source observation before the stream can emit its first event and before response close. The read-counter closure requires a previously declared `stream` variable in this illustration. A memory body has no invented file-read count: `null` is an explicit unavailable counter.

The helper copies declared primitive source bytes/hash; it neither reads/hash-authenticates the source nor turns a read count into bytes transmitted or received. `headersEmitted()` observes actual local `headersSent` and `statusCode` immediately after the existing header-writing action. It does not call or replace `writeHead`, inspect private Node fields, or establish delivery. Premature, duplicate or omitted required header observation is a collector fault.

`attachSource(stream)` observes one actual source stream with `errorMonitor` and its own `close` event. The incoming request and response also use `errorMonitor`; normal handlers still receive their errors, and otherwise unhandled errors remain unhandled. Duplicate source attachment is refused without removing the original stream's monitors. A new source attachment after response close is refused with a fault while the binding is still active. A fully retired binding's methods remain inert. The caller must check and retain attachment failure; final collector completeness cannot substitute for that integration duty.

An admitted server binding returns `{admitted: true, headersEmitted, attachSource}`. Capacity, duplicate-response and partial-listener failures return an explicit nonadmitted handle with inert methods. Invalid primitive source identity is rejected before listener attachment. The driver must preserve the original serving behavior even when diagnostic attachment is refused.

## Independent emitter lifetimes — the R3 correction

**Response close does not end incoming-request or source error coverage.** Each attached emitter owns its own terminal boundary:

| Emitter | Observations while open | Terminal event |
| --- | --- | --- |
| Incoming request | `aborted`, `errorMonitor`, `close` | Its own `close` |
| Response | `finish`, `errorMonitor`, `close` | Its own `close` |
| Attached source | `errorMonitor`, `close` | Its own `close` |

After an emitter's own close, only that emitter's listeners and target reference are released. `aborted` and `finish` remove their own one-shot observers but retain the applicable error/close tail. An incoming reset or source read error after response close remains observable while that incoming/source lifetime is still open. The entire binding is retired only after the request, response and any attached source have all reached their own close boundaries.

The collector never synthesizes close events, resumes an input stream, changes source/error handlers, destroys a socket or stream, starts a timer, or waits to make a lifetime close. If the original collection end arrives first, it records an explicit cutoff instead.

On source close, the final source-read counter is observed and its closure is released. Later response rows use that cached value labelled `byteCounterState: last-source-close`. If no source was attached, a counter released at response close is labelled `last-response-close`. A live sample is labelled `live-read`, and a failed or unavailable counter remains null with its applicable fault. Response facts reused after response close are labelled `responseSnapshot: last-response-close`; they are not presented as fresh reads of a still-live response.

## Bounds, cutoffs and finalization

The defaults remain 512 event rows and 64 active server bindings; maximum configurable values are 4,096 and 256. A binding counts against the same hard cap for as long as **any** applicable emitter tail is open, even after response close. Each binding owns at most eight emitter listeners: three request, three response and two source. One source is permitted per binding. No unbounded secondary tail pool exists.

Closed emitters immediately release their own references. Fully completed bindings leave the active set. Capacity refusal is explicit and adds no listeners. Failed listener removal blocks additional bindings. Partial attachment rolls back only this helper's listeners and retains the fault.

Call `finish()` at the unchanged driver's declared collection end. It records `serverCutoffs` containing the server identity, driver timestamp, and exact `openTargets` among `request`, `response` and `source`; it then releases all remaining listeners and references. This cutoff population is bounded by the active-binding cap and retained separately from the event-row limit, so event overflow does not erase which emitters were still open. Any cutoff makes collection incomplete. Finalization adds no delay, new cleanup authority or fabricated terminal event. Subsequent events are outside its coverage.

Repeated finalization returns the same frozen detached-data receipt. `collectionComplete` is only the collector's local lifetime/retention result. A fully observed delivery failure may coexist with complete observation; zero observed resources can also coexist with a fault-free page collector. Consumers must separately check required resource population, original driver outcomes and scientific/native acceptance.

## Evidence boundaries retained

Local source identity, source read count, local header state, local response finish, response close, browser response, browser requestfinished and requestfailed remain separate facts. A finished local response does not prove client receipt, and browser transport completion does not establish per-script evaluation, client digest, rendering or physical display. All outcomes retain `serverBrowserJoin: NOT_ESTABLISHED`, `scriptEvaluation: NOT_OBSERVED` and `nativeQualified: false`.
