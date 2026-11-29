# R0035 bounded product-observation caller

This is a new, narrowly scoped Linux Chromium acquisition adapter for the
[steady-scene observation contract](R0035-observation-admission.md). It advances
the current motion and structural UI observations for R0035. It is not the
missing historical private caller, a replacement shared recorder, or a native,
temporal, opacity, performance, physical-display or perceptual qualification.
The mature renderer and accepted numerical performance scope are unchanged.

The first actual product attempt failed before capturing frames. The reviewed
successor caller now observes bodies through its own public CDP sessions and
requires explicit`units=c`; see the [source review and preserved failed attempt](R0035-observation-source-review.md).
The correction has passed source controls and independent receiving. Its actual
runtime behavior still requires the fresh bounded invocation; passing pure
controls do not admit a browser attempt or qualify product observations.

## Owners and dependencies

| Owner | Source and responsibility |
| --- | --- |
| R0035 | `tools/qa/run-r0035-observation.py`: prospective input/source inventory, whole-run bound, common-lock custody and terminal receiving |
| R0035 | `tools/qa/r0035-observation-driver.cjs`: one context and one product document, exact response verification, passive brackets and original screenshots |
| R0035 | `tools/qa/r0035-observation.cjs`: pure observation comparison and synchronous passive evaluator |
| R0040 | `tools/qa/r0040/png.cjs`: canonical preserving PNG decoder, unchanged SHA-256 `9d8209913ff7b4fdeb0aed737932391c0b215645017a693acb4222917036e567` |
| R0040 | Explicit `pidfd-supervisor.py`, unchanged SHA-256 `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d` |
| R0040 | Explicit `capability-smoke.cjs` admission helper, unchanged SHA-256 `f64d654c76f53b687c269726d4ce651d39a343faf1f7a562c68bb371bb504d4b` |

The R0035 branch receives the canonical PNG file byte for byte from combined
`57399549a2808eca631fc19fbfe1876df1cc81c7`, whose reviewed R0040 source increment
is `70c97dbb49bea26580d9ddec65640f90a11ec516`. It creates no divergent decoder.
The supervisor and capability helper are supplied by explicit absolute paths
from their separately reviewed source. The fixed R0040 128-pixel capability
wrapper is not broadened or used to pretend that it admits this product run.

R0040 retains shared recorder/admission ownership. Its later pure caller
contract and historical A2/WPE instrument receiving are separate source
increments. This single-document adapter does not execute those historical
wrappers or assert a document-two gate. A2's actual parent publication and
R003F's Moon producer/consumer repairs remain independent integration joins.

## Prospective source and scenario declaration

The source manifest has schema `salah-r0035-source-manifest/1` and a `files`
array. Each member supplies a safe relative `path`, exact integer `bytes`,
SHA-256 `sha256`, bare `mime`, and `role` equal to `asset` or `prayer-fixture`.
Every member must exist beneath the canonical source root without a symlink.
The source loader bounds the declared population to512 files and256 MiB with a
128 MiB per-file ceiling. This observer further restricts every declared member
to32 MiB before execution. Expected hashes are chosen before acquisition and checked against the
actual source bytes before fulfillment and again after execution.

The driver serves only those exact buffered assets through Playwright route
fulfillment at its declared loopback origin. No product source is rewritten.
`tests/r0002-ordinary.json` is required as the prayer fixture. Its requested
Gregorian date and Asia/Riyadh metadata are explicitly adapted in the fixture
response. Actual fixture response bytes must be independently received, hashed
and checked before admission. Weather and radar receive declared empty503 responses; web fonts are
denied and the system-font state is observed. No live-provider result is claimed.

The initial supported scene uses the existing clear-labelled Madinah scenario at
`2026-11-10T19:30:00Z`, latitude24.47, longitude39.61, method string`"4"`,
Asia/Riyadh, Celsius, with explicit fragment`units=c`. Its declared weather is
unavailable/null; the label does not establish physically clear weather.
Date advances at ordinary rate from that declared epoch;
performance, rAF and timers stay native. The three distinct plans are ordinary
motion, reduced motion, and reduced motion with fragment`motion=full` override.
The startup scene generation is0; the asset loader's first request serial is1.
Only `/real-sky/native-data.js?nativeSkyGeneration=1` is an allowed source-query
alias. These two generations are not interchangeable.

The plan uses `salah-r0035-observation-plan/1` with the core's declared fields,
plus `captureIntervalMs` in50..2000 and `readinessMs` in100..120000. This adapter
limits capture count to1..60, although the pure core permits up to120. It
requires a prospective UTC window no wider than five minutes from the declared
epoch, explicit null weather fields, and a 420×640 viewport at DPR1. Declared
solar/gate bounds must precede execution. A failed actual producer, timing,
geometry or source observation is retained; expectations must not be fitted
to make that acquisition pass.

The core receives a required subset of source responses containing at least
the entry and CSS. The driver separately verifies **every requested source**
against the complete manifest. Unrequested manifest members are available
declared assets, not evidence that those bytes were consumed. The actual client
response status, MIME and body digest are checked; route-fulfillment intent or
a load event alone is not substituted for the selected response.

## Invocation and preflight

All runtime and input paths are absolute. The expected Playwright digest is the
complete, sorted two-package inventory returned by the wrapper's
`package_inventory(playwright_root, playwright_core_root)`, not merely either
`package.json`. Pin the executable itself, Node, caller, core, decoder, plan and
manifest. Python and wrapper identities are retained as additional inputs.

```sh
python -B tools/qa/run-r0035-observation.py \
  --node <absolute-node> --expected-node-sha256 <sha256> \
  --supervisor <absolute-pidfd-supervisor.py> \
  --expected-supervisor-sha256 68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d \
  --capability-source <absolute-capability-smoke.cjs> \
  --expected-capability-sha256 f64d654c76f53b687c269726d4ce651d39a343faf1f7a562c68bb371bb504d4b \
  --driver <absolute-r0035-observation-driver.cjs> --expected-driver-sha256 <sha256> \
  --core <absolute-r0035-observation.cjs> --expected-core-sha256 <sha256> \
  --png-decoder <absolute-r0040-png.cjs> \
  --expected-png-decoder-sha256 9d8209913ff7b4fdeb0aed737932391c0b215645017a693acb4222917036e567 \
  --playwright-root <absolute-playwright-package> \
  --playwright-core-root <absolute-playwright-core-package> \
  --expected-playwright-sha256 <complete-two-package-inventory-sha256> \
  --executable <absolute-reviewed-chrome-headless-shell> --expected-executable-sha256 <sha256> \
  --source-root <absolute-exact-product-root> \
  --manifest <absolute-source-manifest.json> --expected-manifest-sha256 <sha256> \
  --plan <absolute-prospective-plan.json> --expected-plan-sha256 <sha256> \
  --out <absolute-fresh-output> --lock <agreed-absolute-common-host-lock> \
  --deadline-seconds 240 --check-only
```

`--check-only` performs read-only preparation. It creates no output, reservation,
process or browser. A successful preflight is not an executed acquisition.
After the exact caller/runtime/plan has passed its required reviews, omit only
`--check-only` to execute. Use a fresh output for every attempt. The whole-run
deadline is at most300 seconds, with distinct five-second TERM and KILL cleanup
budgets in the unchanged supervisor. The genuine common lock is shared across
all root-team browser attempts. A lane-private alternative lock is not an
equivalent reservation.

## Execution and terminal evidence

The driver installs request interception and service-worker blocking before
navigation and uses a rejecting proxy plus the reviewed launch flags. Every
unexpected attempt fails, including safely aborted attempts. Declared font
proxy attempts remain visible. These controls do not prove process-wide network
isolation. Only one page is created; no subsequent document is admitted by this
recipe.

The repaired driver attaches one public page CDP session to the sole about:blank
page before navigation. It enables explicit response buffers, then owns recursive
nonflattened worker sessions through public Target commands/events. Every worker
must be attached while paused; its own Network and recursive-attachment commands
must acknowledge before resume. Both outer envelope and exact inner replies are
required. Late replies fail by the actual monotonic deadline even if their timer
has not fired. No Playwright private session or patched runtime is used.

Response bodies are obtained with Network.getResponseBody on the exact auxiliary
session/request identity that observed their metadata and terminal event. The
independent Playwright request/route/response/terminal population must join
one-to-one by exact unique raw URL, method, type, status and MIME. Redirects,
repeated URLs, orphans and ambiguous or partial joins refuse. Each PW request
must have one real finished/failed event with matching auxiliary state and exact
failure text. Missing, duplicate, during-close and at-deadline terminals refuse.
Source/prayer failures refuse. A declared empty503 may have an allowed failed
terminal only if its actual empty body is still received and both channels agree;
unavailable body bytes are never replaced by fulfillment bytes or an empty hash.

Bounds are explicit:512 logical attempts (PW requests plus every raw proxy
attempt),32 MiB per received body,256 MiB total received bodies, one page,
two direct workers and four nested workers at depth at most2. Auxiliary rows
observe the PW population and are not counted as a second logical request.
Repeated proxy attempts count individually. Method/URL retention is bounded
to32/8192 characters. Overflow, diagnostic truncation or missing retained rows
prevent parent admission. HTTP and CONNECT callbacks share the actual ledger.

The page configures32/64 MiB resource/total buffers; each direct worker64/96 MiB;
each nested worker1/1 MiB. Their maximum configured total is260 MiB, not a
process-RSS guarantee. Setup/body command limits are5s/30s, capped by the whole
run; body reads are serialized. Attachment, worker pauses and buffers are
diagnostic instrument effects, so this caller supplies no native startup timing
or performance qualification. Handlers remain active through ordered close, and
the parent independently validates the complete terminal session/request census.

Styled refined readiness requires the actual enabled CSSOM, relative325×530
card and absolute323×528 canvas. Each screenshot is bracketed by passive page
observations and distinct host monotonic timestamps. Original PNG bytes remain
private. The canonical decoder must decode the original buffer before positive
core admission, preserving straight RGBA without colour conversion or
flattening and allowing transparent corners. The receipt binds original PNG,
decoder source, decoded extent, RGBA bytes/hash and colour/alpha metadata.
The parent independently hashes those artifacts and checks their receipt joins;
it does not claim an independent second decoder execution.

The parent requires clean driver and browser exits, exact run/source/owner and
lease identities, no cleanup intervention, no remaining owned process, and
unchanged explicit inputs, package population, source population and generated
driver configuration. The original expected generated-config identity is
retained before launch and compared after return. Only the exact acquired lock
directory and owner bytes may be removed. A proven failure before any supervisor
attempt can release that owned reservation without inventing a process census;
after supervision may have started, absence must be established by its receipt.

The output contains source/input and invocation records, request/response and
passive observations, every acquired image, supervision/lease records,
validation, lock-terminal and wrapper receipts, and an artifact manifest.
Failures remain failures even if image files exist. The core continues to
return `nativeQualified:false` and
`exactScreenshotPublication:"NOT_ESTABLISHED"`.

## Source review and registration

The initial core passed21 controls but independent review demonstrated an
inherited array accessor/iterator bypass and a sparse row hidden by a numeric
nonindex property. The three added controls failed before the narrow repair;
the repaired packet independently passes24. The original caller review also
demonstrated an IDAT-less fake PNG accepted by header checks, an unchecked
generated-config change, and retained lock ownership after a proven prelaunch
failure. These negatives are preserved and require repaired-source re-review.

The Node core and driver test files belong to the ordinary native-test glob.
The wrapper has one explicit `r0035-observation-wrapper` source command; its
inputs bind the wrapper, core, driver, canonical PNG dependency and actual
`config.js` used by the units-resolution control. Imported
files are not also declared as modules or exclusions. The test command imports
the wrapper under boundary doubles; it launches no Node child, supervisor or
browser. Standard filesystem and symlink support is required. Exact runtime
execution remains the separate guarded recipe above.

The repaired observer's first candidate passed its original controls but failed
independent terminal-correspondence and proxy-retention probes. The second
candidate corrects both; full pre-execution red/green files and original findings
are retained. Its46 driver and32 wrapper controls pass, and independent probes
check the actual callback/observer/parent joins. Root's complete core+driver run
passes70; the selected registered runner passes46 runner and32 wrapper controls.
These counts identify their separate populations and are not summed into a new
qualification population.

This document records the repaired contract and its bounded source controls.
It does not report a product run or a completed full registered gate. Actual
run identities, failures, observations, independent receiving and any later
qualification result must be filed separately at their exact subjects.
