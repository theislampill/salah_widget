# PR 181 · Windows native diagnosis

**Native gate: NOT QUALIFIED at `06203b149aa891b50675b0ae3b53c7143aa7b196`.** All six commands exited before emitting a terminal receipt. Chromium crashed on a TCP socket error before its first baseline receipt. Firefox completed all equivalence observations, but both commands failed isolation and the mutation run also lost request settlement. WebKit rejected two same-engine reference values and separately lost blob request settlement in the first baseline. These receipts establish instrument failures and engine observations within the instrument. Product regression, visual acceptance and Safari remain open. [Native receipts below. Gate scope: `docs/state-contracts/R003C-S3-engine-authority.md:89–99`.]

Source references below are at `06203b14` unless a different revision is named. Retained logs are named relative to the repository. Each row ran `node tests/r003c-fan-browser.cjs --engine=<engine> --equivalents` or the same command with `--mutants`. `run-progress.jsonl:1–12` under `_prep/native181/out/` records the commands and exits. The rebuild log reports `"written": 0`, `"unchanged": 117`, `"removed": 0`. All six identity lines carry the same rebuilt entry and stylesheet hashes. The run used Node `v24.14.0`, Python `3.11.9`, Playwright `1.60.0` and Windows Arial as the local TTF. [Evidence: `_prep/native181/out/rebuild.log:7–12`, `rebuilt.sha256.json:6–17`, `run-environment.jsonl:1`, all six browser logs at line 1, and `_prep/native181/RESULTS.md:51–53`.]

| Build | Equivalents | Mutants |
| --- | --- | --- |
| `Chrome/158.0.8127.88` | Exit 1, zero baseline receipts | Exit 1, zero baseline receipts |
| Firefox `150.0.2` | Exit 2, 4/4 baselines and 124/124 PASS scene diagnostics | Exit 2, 4/4 baselines, 196 DETECTED, 0 SURVIVED, 4 UNCONSTRUCTED, 988 UNMEASURED |
| Playwright WebKit `26.4` | Exit 2, zero baseline receipts | Exit 2, zero baseline receipts |

Evidence for the table is in `_prep/native181/out/{chromium,firefox,webkit}-{equivalents,mutants}.{log,exit}`. The Firefox runs each emit 12 baseline phase readings. The equivalence path requires three phases before emitting each scene PASS, so the 124 scene diagnostics account for 372 readings. The latter are target diagnostics and the command failed. [Source: `tests/r003c-fan-mutants.cjs:224–261`. Saved census: `_prep/native181/out/accounting-check.log:1–2`, `validation.log:1–3`.]

## Chromium · unowned TCP error

Both Chromium commands get through `Browser.getVersion` and print the engine and rebuilt digests. Each logs the following before sample 1. [`_prep/native181/out/chromium-equivalents.log:1–17`, `chromium-mutants.log:1–17`, `tests/r003c-chromium.cjs:220–226`, `tests/r003c-fan-browser.cjs:278–290`.]

```text
throw er; // Unhandled 'error' event
Error: read ECONNRESET
    at TCP.onStreamRead (node:internal/stream_base_commons:216:20)
Emitted 'error' event on Socket instance at:
  errno: -4077,
  code: 'ECONNRESET',
  syscall: 'read'
```

An unhandled TCP read reset killed Node outside its promise error path. The strongest socket candidate is the refusing proxy's accepted socket after a `CONNECT` or upgrade. Node's HTTP server removes its ordinary socket `error` listener before handing off that socket. `refusingProxy` records the attempt and calls `socket.end('HTTP/1.1 403 Forbidden\r\n\r\n')` without taking ownership of `error`. `end()` initiates the local close, and a resetting peer can still produce a read error during that close. In the saved offline double, both handlers report `"errorListeners":0` and `"seededResetEscaped":true`, with a 403 and one recorded attempt in each test. A separate checked-in R0041 recipe records Chromium resetting an already-refused tunnel and producing that same symptom. [`tests/r003c-fan-browser.cjs:70–82`, `:314–330`, `tools/qa/r0041/g2-handover.cjs:13–16`, Node source excerpt below, and the saved `node _prep/native181/scripts/proxy-socket-control.cjs` output in `_prep/native181/out/proxy-socket-control.log:1`.]

The crash shows Windows reporting a TCP `ECONNRESET`, with no socket endpoints, HTTP method, refusal target or browser stderr. The proxy issues the 403 and initiates its side of the close. Chrome aborting the refused connection and sending the reset is the leading explanation for the proxy socket candidate. The retained run leaves the actual peer, request and socket identity unresolved. The debugging transport uses child stdio pipes and both pipe ends have explicit error handlers. Ordinary page HTTP retains Node's server error listener, and the digest-bound Node client has request and response error handlers. The page-server path can use HTTP persistence, but the logs supply no reused connection, idle expiry or request abort. The demonstrated listener gap is in proxy socket ownership. [`tests/r003c-chromium.cjs:49–58`, `:68–84`, `tests/r003c-fan-browser.cjs:39–67`, `:89–101`, `tests/r003c-fan-transport.cjs:9–35`, Node excerpts below and both native crash logs above.]

Both launches use a fresh `mkdtemp` child and pass its own `profile` subdirectory to Chrome. The census was clear before each start. After each Node exit, a Chrome orphan was matched to that run's scratch and stopped. The parent scratch still contained two per-invocation directories afterward. The recorded blocker to recursive cleanup was `"blockedBy":"execution policy"` after the six runs. The evidence shows neither a lock error nor reuse. The abrupt Node exit bypassed the command's asynchronous cleanup path, which explains the need for orphan recovery. [`tests/r003c-fan-browser.cjs:266–281`, `:314–327`, `tests/r003c-chromium.cjs:56–58`, `_prep/native181/out/browser-preflight.jsonl:1–6`, `orphan-cleanup.jsonl:1–2`, `run-cleanup.jsonl:1`, `scratch-cleanup.jsonl:1`.]

**Smallest repair.** At `tests/r003c-fan-browser.cjs:76–80`, attach an `error` handler to each handed-off socket **before** issuing the refusal. Retain the already-recorded attempt. Classify a read `ECONNRESET` after refusal begins as a peer reset on that connection, retain it as a diagnostic, and drive the socket to close. Surface unexpected socket errors through command failure and cleanup. Keep the strict isolation assertion. Record listener role (`proxy`/`site`), method, sanitized request target, loopback ports, refusal, reset and close together so a native repeat can identify the endpoint. Exercise both a normal refusal and a peer reset after refusal, with zero forward and an unsuccessful strict-isolation verdict for either attempted tunnel. Confirm the instrumentation against the normal page HTTP path if there is another uncaught reset. [Repair sites and guards: `tests/r003c-fan-browser.cjs:22–25`, `:44–82`, `:306–330`.]

## Firefox · one refused browser request per command, one mutation settlement failure, four proof failures

### Refused request

Both invocations emit the following only at the command-level assertion after browser close. [`_prep/native181/out/firefox-equivalents.log:130–145`, `firefox-mutants.log:1194–1209`, `tests/r003c-fan-browser.cjs:306–313`.]

```text
AssertionError [ERR_ASSERTION]: refusing proxy observed an unrouted attempt
+   'aus5.mozilla.org:443'
```

This is a single recorded authority per command, consistent with an HTTPS `CONNECT` target. PR 181 logs `req.url` only, so the native records give neither the HTTP method nor an HTTPS path, initiator stack or arrival timestamp. The existing Windows Firefox 150 R0033 evidence explicitly records the same authority as a CONNECT with a Firefox user agent, including a run whose refusal arrived about 31 seconds after launch. That contract identifies browser background services as the likely source and leaves the exact service unresolved. R003C already passes the R0033 startup prefs for application updates, add-ons, Safe Browsing, connectivity, telemetry and Gecko media plugins. The page/context routes are narrower than browser-global services. Application update versus Gecko media-plugin update remains unresolved for this run. [Source: `tests/r003c-fan-playwright.cjs:3–9`, `:37–54`; `tools/qa/r0033_isolation.cjs:31–43`, `:86–92`. Prior evidence: `docs/state-contracts/R0033.md:528–533`; `docs/state-contracts/evidence/R0033/native-20261122/INDEX.md:19–26`, `final5-smoke-firefox/stderr.txt:1` under that evidence directory.]

The proxy refused the attempt with 403 and has no forwarding branch. The observed attempt bypassed the context route and failed the stricter harness gate. The evidence points to Firefox background traffic. The pinned source search below finds no literal match in the widget or the sky and Moon assets. The equivalent command saw the same refusal, so a mutation-only trigger and a target-count trigger are unsupported. PR 181 prints the proxy ledger only at the final assertion, which supplies no timing relation to `family-mask-2`. [`tests/r003c-fan-browser.cjs:70–82`, `:85–122`, `:306–313`, and both assertion excerpts above.]

**Smallest repair.** Record sanitized proxy method, authority, relative launch time and browser service diagnostics on failure. In an authorized native rerun, first launch the same Firefox build behind the same refusing proxy with no widget navigation and hold it past the background startup window. Use the service trace and an effective-preferences readback to correct the one launch setting or policy for the identified service. Prove the correction under the full campaign duration. A page-route exception for Mozilla would miss browser-global traffic. Keep the 403 and zero-proxy-arrival gate for the qualified runs. [Repair sites: `tests/r003c-fan-playwright.cjs:3–9`, `tests/r003c-fan-browser.cjs:70–82`, `:306–313`; prior background window: `docs/state-contracts/R0033.md:528–533`.]

### Why 988 mutation targets were unmeasured

Target 201, `family-mask-2 / index.html`, is the first unmeasured target. The previous 200 have 196 detections and four realisation rejections. The immediately preceding `family-mask-1` settles and is detected on both entries. The following 987 rows repeat the exact same error through the last mutation. [`_prep/native181/out/firefox-mutants.log:6–1193`, specifically `:204–207`, `:1193`.]

```text
"name":"family-mask-2","entry":"index.html"
"result":"UNMEASURED","error":"Playwright page settlement failed: Playwright timeout waiting for requests after disposal: http://127.0.0.1:62070/fixture.ttf"
```

**Cause established.** This is the instrument's local Arial fixture. Its routed stylesheet names `/fixture.ttf` and the local page server supplies it. The widget's `document.fonts.load(...)` can start a face download when the stylesheet loads. Mutation mode measures two font phases (`full=false`), then releases the parked stylesheet and proceeds to teardown. The three-phase equivalent path waits for the widget's loader-applied class before closing. The adapter tracks a request until a matching `requestfinished` or `requestfailed`. That last drain still had this font request pending, so it timed out, poisoned the adapter and made all later `page()` calls throw before creating a context. Construction and ledger accounting continued. This explains why there are 988 error rows with one cause. The exact Playwright event sequence and reason the event did not discharge the request are unknown. The log does not establish a broken mask, a failed font response, a Firefox target-count limit or a causal connection to the Mozilla attempt. [Source: `tests/r003c-fan-browser.cjs:44–48`, `:85–106`, `:219–246`, `:296–304`; `src/native/index.html:3685–3705`; `tests/r003c-fan-playwright.cjs:14–26`, `:37–53`; `tests/r003c-fan-lifecycle.cjs:28–50`, `:65–76`, `:88–118`; `tests/r003c-fan-mutants.cjs:194–222`.]

**Smallest repair.** Give the parked font route an explicit outcome. After the two-phase measurement, fulfill the already parked stylesheet with empty CSS, so the loopback TTF cannot be started on the way out. Use the same no-font disposition on an early failure before normal release. Keep the real stylesheet and TTF for the three-phase runs and continue to require their loader-applied phase. Preserve pre-/post-disposal checks for routed HTTP. Exercise a deliberately late HTTP request with a missing/error terminal event as a red control, and record request ID, URL, route outcome and terminal event around the close on the native repeat. [Repair sites: `tests/r003c-fan-browser.cjs:85–107`, `:167–176`, `:219–246`; `tests/r003c-fan-lifecycle.cjs:88–118`, `tests/r003c-fan-lifecycle.test.cjs:283–365`.]

### Which four targets were unconstructed

| Seed | Entry targets | Decisive evidence in `_prep/native181/out/firefox-mutants.log` |
| --- | --- | --- |
| `family---anticrep-5`, `--anticrep:1` | `index.html`, `offline.html` | Lines 168–169, `UNCONSTRUCTED`, `A1 computed opacity expected 0.64, got 1` in both phases |
| `family---antix-5`, `--antix:75%` | `index.html`, `offline.html` | Lines 190–191, `UNCONSTRUCTED`, `fan center x expected 79.46, got 242.25` in both phases |

**Cause established to the failed gate.** These subjects were written, digest-bound and sampled. All four reached the post-measurement proof rejection branch, which emits `"the intended declaration did not win, or the intended structural change was not observed"` for any missing proof term. Variant 5 puts comments before and after the colon, after the value and within the priority marker, for example `--anticrep/**/:/**/1/**/!/**/important`. The resulting numbers match the intended effects and are identical to variant 4's positive control. The raw proof must still establish the unique marker, engine support, identity, same-stage requested value, and changed removal counterfactual. The comparison uses exact strings after `.trim()`, which cannot remove inline comments. Comment-preserving serialization of the unregistered custom-property tokens is a candidate for `actual !== requested`. The failed records omit `actual`, `requested`, `withoutSeed`, `markerFound` and `supported`, so the particular failed term and exact serialization are unknown. [Source: `tests/r003c-fan-mutation-inputs.cjs:42–44`, `:63–81`; `tests/r003c-fan-observation.cjs:131–132`, `:240–263`; `tests/r003c-fan-mutants.cjs:124–152`, `:183–213`; `src/native/index.html:114–115`; positive witnesses in `_prep/native181/out/firefox-mutants.log:166–167`, `:188–189`.]

**Smallest repair.** Emit both rejected phase proofs and the failed terms. If token serialization is the failure, compare an engine-resolved consumer under the original, the requested override and removal of the uniquely marked declaration. For these two custom properties, use instantaneous fan `opacity` with its transition disabled and used horizontal position with the same geometry. Retain the raw values, support, unique-marker check, digest, same phase/stage/target and separate detector witness. Exercise the four comment-wrapped targets and negative controls for a missing marker, shadowed declaration or unchanged counterfactual. The observed effect alone cannot award a detection. [Repair sites: `tests/r003c-fan-observation.cjs:240–263`, `:520–545`; `tests/r003c-fan-mutants.cjs:124–152`, `:194–213`.]

## Playwright WebKit · invalid reference construction and separate local blob terminal

The first `index.html` default sample starts with the `before loader` observation in both commands. Its evaluation throws with no settled baseline. These are the exact values in both logs. [`_prep/native181/out/webkit-equivalents.log:1–13`, `webkit-mutants.log:1–13`, `tests/r003c-fan-browser.cjs:219–227`, `:285–293`.]

```text
unmeasured presentation inputs: [{"target":"card","name":"box-shadow","actual":"rgba(0, 0, 0, 0.533) 0px 18px 50px 0px","reference":"none"},{"target":"root","name":"-webkit-locale","actual":"en","reference":"auto"}]
```

The aggregate also contains `Playwright timeout waiting for requests after disposal` for `blob:http://127.0.0.1:55295/929fae2a-b630-4b22-ae96-b8653b054897` in equivalents and `blob:http://127.0.0.1:50239/2e17d252-fa30-4e29-83f1-3827ba89277f` in mutants. [Both WebKit logs, lines 2 and 9.]

`getComputedStyle` reads both sides on the same live element in the current engine and invocation. The probe saves the inline attribute, applies `all:revert!important`, `direction` and `unicode-bidi` reverts, then the reference declarations as important, snapshots, and restores the inline attribute. Both reference values come from this engine's evaluation of the checked-in declarations. The earlier author evidence reports native browsers unavailable. The defect is the reference reconstruction for this WebKit build. The live shadow agrees with `.c { box-shadow:0 18px 50px #0008 }`. The reference includes that declaration but measured `none`. The precise interaction that drops the shadow, such as the reset or CSSOM alias ordering, needs a native control. The live root has `lang="en"` and the temporary declaration set provides no locale alongside the reset. Its `auto` is the wrong calibration for the English root in this engine. Portability to other WebKit builds or platforms remains unknown. [`src/native/index.html:2`, `:24–33`, `tests/r003c-fan-observation.cjs:88–105`, `:124–142`, `:313–324`, `:400–445`, `:565–570`, `docs/state-contracts/R003C-S3-engine-authority.md:31–37`.]

**Smallest reference repair.** On the same WebKit build, capture inline `cssText`, value/priority and computed shadow after each reference write. Test the authored `box-shadow` on the same element with only that property overridden, and in an isolated reference without `all:revert`. Use an independently specified same-engine shadow probe that preserves the declared shadow. For locale, pin the root language contract to `en` and derive the reference using a neutral root with that language, or restore the expected language-derived property in the reset reference after verifying the engine's mapping. Keep independent controls with a removed shadow and changed root language. Keep the broader ancestor comparison and unknown-input guard. [Repair sites: `tests/r003c-fan-observation.cjs:313–324`, `:405–445`, `:565–570`.]

**Blob mechanism and repair.** The URL uses the widget's loopback origin inside a `blob:` URL. The route explicitly continues that scheme, but the Playwright adapter tracks every request for a terminal event. Its general HTTP-style drain still had the blob pending after disposal. The log supplies no creator, resource type or terminal-event identity. The online sky and Moon workers create blob URLs and are source candidates. First capture the blob's resource type/owner and request events. Track local blobs distinctly. Treat a pending in-origin blob as cancelled by disposal only after confirmed matching context teardown, with an explicit cancellation diagnostic. Keep live blob failures, route/protocol failures, missing close acknowledgement and unresolved HTTP requests as failures. Closing a local blob says nothing about any HTTP it or its worker starts, so retain interception and the proxy gate. Verify with one late local blob and one late HTTP request whose completion is deliberately absent. A valid reference read remains provisional until settlement. [Source: `tests/r003c-fan-browser.cjs:89–103`, `:238–246`; `tests/r003c-fan-playwright.cjs:19–54`; `tests/r003c-fan-lifecycle.cjs:28–50`, `:88–118`; possible producers `real-sky/native-host.mjs:279`, `moon/src/moon-native.mjs:331–337`.]

## Repair order and native rerun contract

- Proxy socket ownership, Firefox background startup configuration, the four seed proofs, and WebKit shadow/locale calibration can be reviewed independently. Firefox font-gate release and WebKit local-blob accounting address different resources at the same settlement boundary. One can land without the other if the shared HTTP failure, teardown and adapter-reuse controls still hold. In a repeat, Chromium needs endpoint attribution if it still resets. WebKit needs both reference and settlement checks before a sample can pass. Firefox needs both mutation-local fixes and clean command isolation. [Boundaries: `tests/r003c-fan-browser.cjs:70–82`, `:219–246`, `:306–327`; `tests/r003c-fan-playwright.cjs:5–54`; `tests/r003c-fan-observation.cjs:243–263`, `:317–324`, `:405–445`; `tests/r003c-fan-mutants.cjs:124–152`.]
- Repeat the old failures with bounded diagnostic controls on the reviewed revision before the six full invocations. Each full command must exit 0, emit exactly one bare `status: PASS` JSON after teardown, reconcile its rebuilt entry and stylesheet digests, and record zero proxy arrivals and Node refusals. Require four baselines and 12 phase readings per command, 31 equivalent variants / 62 entry targets / 124 PASS scenes / 372 readings per engine, and 596 mutation controls / 1,188 DETECTED entry targets per engine. Require zero FAIL or UNMEASURED equivalent scenes and zero SURVIVED, UNCONSTRUCTED or UNMEASURED mutation targets. Verify the four repaired Firefox targets and the two repaired WebKit reference inputs specifically. Confirm no owned browser child or per-invocation scratch remains after cleanup. [Acceptance: `docs/state-contracts/R003C-S3-engine-authority.md:78–99`; terminal and cleanup guards `tests/r003c-fan-browser.cjs:306–330`; Chromium exit guard `tests/r003c-chromium.cjs:193–214`.]

## Windows runbook corrections

| Runbook location | Correction or missing instruction |
| --- | --- |
| `docs/state-contracts/R003C-S3-engine-authority.md:49–68` | The example is Bash-specific (`mktemp`, `python3`, `sha256sum`, `export`, Bash functions). Add a PowerShell version or explicitly require equivalent tools from Git Bash. In PowerShell, use `python`, `Get-FileHash -Algorithm SHA256`, native `$env:` values and `$LASTEXITCODE` for every native command. Create a disposable detached tree and pre-create a writable scratch directory outside it, also outside the evidence directory. Preserve the clean-tree and hash guards. The prior Windows wrapper and rebuild receipts demonstrate this setup pattern. [`_prep/native181/scripts/run-native.ps1:7–17`, `:44–65`, `:83–104`; `_prep/native181/out/rebuild.log:7–12`.] |
| `:51`, `:89` | Record selection branch and version for all executables and the fixture digest. State how PowerShell supplies `NODE_PATH` for a global install and records resolvable Playwright and its installed Firefox/WebKit binaries before effects. On Windows the Chrome search checks the user-local and Program Files Chrome locations, then the Playwright Chromium path. The default TTF is Windows Arial when available. The driver explicitly needs Node with `Promise.withResolvers` and Playwright with `routeWebSocket`. [`tests/r003c-chromium.cjs:7–18`; `tests/r003c-fan-browser.cjs:28–36`, `:167–168`; `tests/r003c-fan-playwright.cjs:5–9`, `:43–55`; `_prep/native181/out/run-environment.jsonl:1`.] |
| `:53`, `:68–86` | Document serial Windows browser ownership and recovery. Record the launch and its child identity using the new scratch profile. On parent crash, verify which child belonged to that invocation, wait for exit, and check scratch before continuing. Report any policy-blocked cleanup as outstanding, without attributing it to an OS lock. Use a fresh scratch child for each command. Budget for six full runs. The failed Firefox mutation command took nearly 16 minutes even with 988 targets never reaching a new context. [`tests/r003c-fan-browser.cjs:266–281`, `:314–324`; `_prep/native181/out/run-progress.jsonl:7–8`, `browser-preflight.jsonl:1–9`, `orphan-cleanup.jsonl:1–2`, `scratch-cleanup.jsonl:1`.] |
| `:14`, `:51`, `:89–99` | Document what a refused browser-global startup request proves, how it fails isolation, why a digest identity or a PASS target diagnostic is provisional, and how teardown failure can leave no terminal. The final drain can poison all later pages even if the context-close call returned. Preserve proxy and request diagnostics even on fatal exit. State the two-phase font-route close behavior after repair and that confirmed local-blob disposal has its own evidence. [`tests/r003c-fan-browser.cjs:238–246`, `:306–330`, `tests/r003c-fan-lifecycle.cjs:88–118`, and native logs quoted above.] |

The registry already covers this subject in `ISM-SKY-035` (native observation), `ISM-BLD-001` (served-byte binding) and `ISM-BLD-007` (campaign admission and terminal). Proposed additions to the existing `ISM-BLD-007` entry are ownership of detached proxy sockets from handoff through refusal/close, explicit browser-startup attempts versus context traffic, and typed request/fixture settlement through disposal. The owning launcher and adapter should supply transition receipts. Also record reference reconstruction and rejected proof diagnostics beside the existing observation and mutation-proof rules. A refusal or a disposal acknowledgement alone cannot close the campaign. [Registry: `IMPLICIT_STATES.md:2880–2909`, `:3775–3780`, `:3972–3986`. Existing proposals: `_prep/native181/IMPLICIT_STATES_PREP.md:37–78`.]

### Offline source readbacks

`git rev-parse HEAD refs/heads/main` returned `06203b149aa891b50675b0ae3b53c7143aa7b196` and `fd2972ba64225fe9d6848e92497e6d0ed20ea624` respectively. `git branch --show-current` emitted no branch. `git rev-parse --verify '349b0e16^{commit}'` returned `349b0e16be16f9aeb1796b0d06bdd31852f44fb9`. This diagnosis uses the detached candidate. `git --no-optional-locks diff --exit-code 004339e4 06203b14 -- src/native index.html offline.html real-sky/native-sky.css real-sky/native-sky.js` returned exit 0 with no output for those product paths.

`git grep -Il -i -F 'aus5.mozilla.org' 06203b14 -- index.html offline.html src/native real-sky moon` returned exit 1 with no matching path.

Node `v24.14.0` built-in source was read offline with the following command (PowerShell). The indexed lines shown are the matched output.

```powershell
@'
const natives = process.binding('natives');
for (const [name, numbers] of Object.entries({
  _http_server: [763, 970, 977, 984], _http_client: [575, 909]
})) {
  const lines = natives[name].split('\n');
  for (const n of numbers) console.log(name + ':' + n + ': ' + lines[n - 1].trim());
}
'@ | node -
```

```text
_http_server:763: socket.on('error', socketOnError);
_http_server:970: socket.removeListener('error', socketOnError);
_http_server:977: const eventName = req.method === 'CONNECT' ? 'connect' : 'upgrade';
_http_server:984: server.emit(eventName, req, socket, bodyHead);
_http_client:575: emitErrorEvent(req, err);
_http_client:909: socket.on('error', socketErrorListener);
```
