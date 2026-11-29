# R003F: next Firefox production source cell and the shortest integration path

Report state: FINAL — PLAN ONLY, awaiting independent cold review.

**Decision:** implement one bounded artifact sink for actual original PNG and JSON bytes, then proceed to one joined **same-caller health integration** rather than another series of isolated extraction helpers. The sink is the smallest independently executable part of remaining cell 1C. It supplies an owned Buffer-to-file channel that the actual caller lacks. It does not allocate a context/page, acquire a clock, record browser events, decode an image, run a second controller, or supply page-one admission.

The immediate four-path source increment is fully specified below. **No implementation, test execution, runtime acquisition or approval is represented by this plan.** Separate cold review and root dispatch precede source work; separate exact source review follows it. Full 1C, 2C, 3A and 4 remain open at the individually named joins. The already accepted B0 checks, caller74, helper23 and protocol104 stay completed at their actual source scopes.

**Goal:** retain every byte string the future selected-B0 operation receives, including images followed by failed readback/assertions, without overwriting earlier evidence or smuggling bytes through the caller's JSON snapshot. Preserve original artifact names, outcome precedence and operation budgets. Make the next integrated consumer and its blocking external interfaces explicit.

**Architecture:** one inert-at-import CommonJS file with an explicit fresh-directory constructor, owned byte snapshots, private staging tokens, exclusive final publication, independent readback and a bounded closing inventory. The canonical R003F caller remains the lifecycle owner. R0040 remains the recorder, decoder, process/supervisor and canonical contract owner. This utility is local file custody, not a new recorder.

**Tech stack:** Node built-ins `fs`, `path`, `crypto`, `util` and `process`; no package installation. The proposed actual filesystem implementation targets the Linux private acquisition venue required by the received PID-fd wrapper. Unit tests use synthetic bytes and owned temporary directories; no screenshot, browser, HTTP server, subprocess or decoder is involved.

**Spec and evidence:** issue140's filed discriminator and caller contract; the full accepted B0 v2 plan and its full independent rereview; the full earlier adapter plan/review; current caller/protocol/raw-consumer source; current R0040 ded contract, health receiving and initial-witness contract; exact capture correction3285/a151 and both complete independent reports. The companion `firefox-production-plan/bindings.json` identifies 61 input files and 15 byte-bound source spans, distinguishes full/selected/prior reads, and records all prospective preimages. `control-matrix.json` specifies the finite future controls. These files are part of this self-contained review packet.

## 1. Baseline, completed work and evidence ceiling

The inspected canonical checkout is `/workspace/scratch/a3f2deece507/salah_widget`, HEAD `9ff1d891a7858e4a2b926625b7c84eb9af982ad3`, tree `8340c5ba83ed93803a31de3c4058b0bc8ef40d99`, with root's accepted B0 89-path working overlay. The binding is the enumerated **actual input bytes**, not an invented Git tree for that overlay or a future Moon+B0 publication. Root owns composition, shared registry edits, publication and qualification. This worker did not inspect root's separate publication worktree.

| Fixed input | Bytes and SHA-256 | Meaning for this plan |
|---|---|---|
| Original capture owner `tools/qa/r003f_capture.cjs` | 54,327; `bef7d68f46112993d3790e6fa9538668c891ed6d6e694b2553a40a63acfcf662` | Actual context, page, clock, file and cleanup operations. Never import it: top level installs the guard. |
| Repaired canonical caller | 44,128; `abb542701e38f450eacdcdeab06539ef8a48fe6487fbf35ed18d864ff4a97e3c` | Same controller; 74-control source frontier. The between-diagnostics fatal/pending check is present. Old70 remains its historical prefix. |
| Caller controls | 32,327; `ad79545186a23e5fdb296e94153fe783fcb7c4879a526039545bd02c962f981c` | Preserve exact bytes. No repeated caller repair is proposed. |
| Original page functions | 9,284; `a846837106defa1923764105e22705d411ec30cee46cdd54dcd17bfc9eaada1e` | Weather/state/census, prayer/release, context option data and fixed scene already extracted. |
| B0 checks | 1,642; `7d7445d74048f3c1f67877fb1b6a28979e7625b8894e4e1db9aa4791aa104e8b` | Readiness and before/after/census assertions already complete. Do not extract them again. |
| Current extraction generator | 39,189; `ccab2943980b31af5124758575be7fa4a0e34945e55b21cf6bb39fe3b1233649` | No generator mutation in the next cell. |
| Protocol collector | 30,996; `60d3f19bf1d27fbc143726ead4c8b89e8b3a267d6ab27842c39e8c7f777f7cc9` | Accepted104 source controls; retains independent raw identities, but its current final-only projection cannot be used as a continuing page-one gate. |
| Raw analysis consumer | 12,788; `a9dc7eb77a23f6bcbe044856db705b906ad4437b6d4a4dd33ba3857d1db816ef` | Consumes complete PNG bytes and original metadata; file custody is necessary but is not acquisition authentication. |
| Raw PNG bridge | 10,029; `25dcbe2476b1c8edb2bc3c3b3a23c196381a8be15922d1345f2e7b465e89b4c3` | Invokes the one pinned R0040 decoder; preserves reduction inputs/results. No second decoder belongs here. |
| R0040 PNG decoder | 11,179; `9d8209913ff7b4fdeb0aed737932391c0b215645017a693acb4222917036e567` | Existing 64MiB input ceiling; `decodePng8` remains its only exported decoder API. |
| Accepted B0 full plan | 37,614; `d57cf38e82c5e07faedb3032f89886eba9f3612d4949cf4ddff5d45149e08835` | Full original ordering, omitted branches and treatment boundaries were read. Its old diagnostic defect description is historical after9ff. |
| B0 publication review | 25,716; `bbb197aba5fba0d78d65141e00101ff4b6018f07bf6c0026134ae2f3018032b3` | Root accepted the exact89. That acceptance does not approve this new sink or any future integrated caller. |

The frozen product is still df644/tree11117, eight members/64,347,669 bytes, manifest `fc29743b1f40d19b6b5cd043ecfff3a16ca8adb1c952f8aab41e3e1a77d34304`. Seven are HTTP resources; the prayer template is a driver input. This plan receives the prior full byte verification and reads the actual relevant loader/prayer source spans. It does not rescore today's Moon source as that historical product or reconstruct missing old13-pin membership.

Current peer scope is explicit. R0040 ded `ded80791c548ebd19c4e9700a90b656791887192` supplies caller source `98439f8a663679ba999e7a84a70ea67a08b7786eeb3727b385aac7807db8a9d5`, supervisor `7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37`, the held comparison and original-witness API, and nine received health files/eleven route declarations. Dense-array/health-empty404 source gaps are resolved at this received scope; do not revive them. Actual producer/runtime joins remain open.

R0040 capture is now commit `3285c0f35203e9ab55e6bf7506b39f8ecd471c23`, tree `e61cb9d5147d8c7058de1bb622df1f9413684d3f`, source `a1511b930de55562e1c4f9335dbd83d8f4b4a1699be55624c230410958d112e2`. Its complete original diagnosis and correction review retain their separate subjects. The corrected own-slot/complete-image association controls are received source/report evidence, not a fresh run here. **The old9594 HOLD is not transferred to a151.** Its point-PNG observations remain `nativeScoredPackEligible:false`; they are not exposure/physical-presentation clocks.

The latest received A2 final4bb passive provider is published but its exact suites result is FAIL under peer diagnosis, and selected hosts remain inactive. This plan makes no actual A2/Moon parent join, owner selection or qualification claim. The historical full1b gate is not the current or future sink gate.

## 2. Why the missing byte channel is a real source boundary

The current caller's `bounded()` copies returned values through a JSON-only owned snapshot, normally limited to2MiB. `retain()` serializes bounded JSON, calls `sink.persist(name, Buffer.from(bytes))`, and accepts only an acknowledgment with `evidenceKind:'synthetic-memory'`, the exact name, byte count and hash. `capture()` must return `nativeQualified:false` and `png:'NOT_OBTAINED_SYNTHETIC'`. Its current result explicitly leaves `durableCustody:false`. Changing a tag cannot make this a production image route. [Source anchors: bindings spans `current-caller-retain`, `current-caller-run-finally`; full caller source.]

The actual original acquisition obtains a Buffer from `.c` screenshot, later writes it to `cell.id+'.png'`, and records the hash/state/elapsed time; then it performs the pixel census. A later census failure must not erase the already written image. If post-screenshot state reading or assertions fail before that write, the Buffer has been obtained but no original main PNG file has yet been retained. A prospective custody step must disclose how it preserves that negative without making it a successful original capture. [Original lines631–642,663–708.]

The actual raw consumer requires PNG bytes, a matching metadata `sha256`, actual session provenance supplied separately, and the required science/metadata joins. It rejects `meta.error`. It cannot consume `NOT_OBTAINED_SYNTHETIC`, replace a missing image with a tile, accept a file reference as native authentication, or invent the reference/offset/hidden role population from the two B0 delivery pages. Its decoder bridge retains `input.png`, decoder streams/receipt/raw output under a separate fresh reduction directory; it does not receive screenshots from the caller. [Full `r003f_hidden_raw.py` and `r003f_hidden_png.py`; selected `validate_meta`/`comparable_inputs` source.]

### Existing writers and owner comparison

| Existing writer | Actual API and retention order | Reuse decision |
|---|---|---|
| Original R003F capture | Private `file(name)` → `path.join(env.out,cell.id+'.'+name)`; `fs.writeFileSync` for main PNG after post-capture checks, diagnostic PNG after its screenshot, original JSON before close. | Preserve names and semantic seams. Do not import/copy its whole controller or its overwrite-capable writer into a new controller. |
| Canonical caller | Private `retain(name,value)` → JSON-only snapshot → synthetic sink → exact hash acknowledgment → source-clock timeliness check. | Preserve lifecycle and receipt names. A later reviewed production branch must call this new utility through an explicitly different acknowledgment schema. No direct substitution today. |
| R0040 a151 point capture | Private `capture()` saves every received raw image with `flag:'wx'` before decoding/page-state reading; selected images refer back to raw ordinals. | Retain its all-originals principle. Its392×530 marker-strip, scene and capture loop are different from the325×530 B0 operation. Do not call it as a substitute B0 capture or clone its recorder. |
| R0040 PNG CLI | Exclusive reduction directory; `pixels.rgba` and `receipt.json` with `wx`; exported API is `decodePng8`. | Decoder/reduction owner stays unchanged. Custody stores even malformed PNGs and never decodes them. |
| R0040 initial-witness producer | Private `_prepared_snapshot`: temporary regular file, flush/fsync, then exclusive `os.link` to fixed final names; separate later integrity reads. | Use the same conservative file-publication idea, not its process authority, clock fields, witness names or Python producer. It is not an exported generic Node sink. |
| R0040 fixed capability wrapper | Creates a capability output tree and common lock, runs fixed Canvas receiving, then writes its whole-attempt artifact manifest. | Not the product wrapper or this sink. New sink inventory covers only its own child directory; the eventual wrapper retains the sole whole-attempt manifest. |

**Action selection:** a full page adapter today would have to invent clock/provenance interfaces and a production record schema. Another B0 extraction would repeat completed work. A byte sink has an independently checkable effect, finite inputs/outputs and a concrete later consumer. Its benefit is retained original evidence, including negative bytes; its cost is one source/test pair and explicitly charged I/O. The cost/benefit decision is bounded to this cell. Do not declare it integrated until the same caller actually consumes its exact receipts.

## 3. Immediate allowlisted source increment

These are future repository writes after cold review, not files authored by this planning task.

| Path | Required preimage | Exact change |
|---|---|---|
| `tools/qa/r003f/r003f-firefox-artifact-sink.cjs` | Absent | New local file-custody utility; exports exactly `createArtifactSink` and frozen `BOUNDS`. |
| `tools/qa/r003f/r003f-firefox-artifact-sink.test.cjs` | Absent | One finite source-control instrument with inline synthetic byte fixtures and scoped filesystem fault wrappers. |
| `tests/regression-population.json` | 80,253B; SHA `407cfa49ed0692ed09014b966a9933cca2b3c8b97f640b0bc96759aa92e7f037`; blob `cc56d142cd788cfc7ec387612327bdf71cc64854` | Exactly one named command, covers and inputs as below. Root serializes this shared edit. |
| `docs/rlgwo-execution/r003f-pro-completion/FIREFOX-ARTIFACT-SINK.md` | Absent | Exact new source/control/review identities, operation/receipt contract, treatment limits and next integrated gate. |

No caller, original recipe, helper, generator, B0 module, protocol source, decoder, raw consumer, observer, product, CI workflow, expected-failure ledger, supervisor or registry exclusion is editable in this cell. If one of these must change, stop this candidate and amend/review its scope; do not disguise the change as sink plumbing. A changed registry preimage from root's authorized composition requires a root-serialized semantic rebase and exact new diff, not restoration of the entire old registry.

## 4. Complete sink API and bounded filesystem behavior

```js
const { createArtifactSink, BOUNDS } = require('./r003f-firefox-artifact-sink.cjs');
const sink = createArtifactSink({ directory, attemptId, pairId, pageIds });
const staged = sink.stage(name, originalBuffer); // { token, record }
const ack = sink.publish(staged.token);
const jsonAck = sink.persist(name, originalJsonBytes); // same stage + publish path
const terminal = sink.seal();
```

All methods are synchronous. Import performs no filesystem operation. Constructor and explicit methods are the only effects. There is no clock function, timer, background promise, retry scheduler, browser/session argument, decoder, event collector, permit or process launcher. The future caller remains responsible for its deadline before entry and after return; blocking filesystem latency is not made interruptible by this utility. The independently owned supervisor remains the hard outer containment.

The returned object is frozen and has exactly `evidenceKind:'private-file-bytes'`, `stage`, `publish`, `persist`, `seal`. There is no exported raw filesystem handle, mutable slot table or arbitrary writer. Internal filesystem identities use `stat`/`fstat` bigint fields, with device/inode represented as decimal strings in detached data; do not lose identity precision through Number conversion. Public-call counting counts each external method invocation once, not the internal stage/publish steps of `persist`; finalization remains callable after the bounded refusal threshold.

### Constructor and namespace

The options object has exactly `directory`, `attemptId`, `pairId`, `pageIds`, as own data properties of an ordinary non-proxy object. Reject accessors, extra/symbol keys and nonordinary shapes without invoking getters. IDs are nonempty lowercase ASCII letters/digits/hyphens, at most80 characters; pageIds is a dense own two-element array of distinct such strings. Derive the entire filename set once, reject any collision, including page IDs `x`/`x-original` or `caller-final`. Labels identify supplied custody partitions; they do not authenticate a run or admit a scene.

`directory` is an absolute canonical path, at most4096 UTF-8 bytes, with an already-existing canonical parent. The Linux constructor requires a real parent directory owned by the effective caller and private to it (no group/other permissions), with no symlink components after canonical-path comparison. It creates only the final child with exclusive `mkdir` mode0700, never recursive creation or reuse. Existing directories/files/symlinks refuse unchanged. Record and verify the new directory's device/inode and private mode; hold its own directory descriptor. No lock or lease is acquired. These checks establish cooperative local custody, not protection against a malicious same-UID writer, kernel or filesystem.

For each of the two supplied page IDs, accept exactly the following names. There is no path argument after construction and no caller-supplied extension, absolute name, separator, dot segment or alternate spelling.

| Final basename | Meaning and original source |
|---|---|
| `<pageId>.png` | Original main card PNG, `file('png')`, line641. |
| `<pageId>.diagnostic.png` | Original failure screenshot, `file('diagnostic.png')`, line690. |
| `<pageId>.json` | Original metadata serialization, `JSON.stringify({...meta,pageErrors:errors},null,2)+'\n'`, line702. Preserve its error and omitted/unknown fields honestly. |
| `<pageId>-original.json` | Existing caller's additive pre-close envelope, line499. It references original metadata/image identities in a later production schema; it does not replace the original `.json`. |
| `<pageId>-final.json` | Existing caller's additive finalized receipt, line520. |
| `caller-final.json` | One attempt-level additive caller receipt, line550. |

There are eleven possible caller-supplied files: four PNG slots and seven JSON slots. The sink alone owns one additional `page-artifacts.manifest.json`. It never writes `supervision.json`, `initial-witness.json`, a lease/lock record, raw protocol spool, held-lifecycle witness, RGBA, a new capture or the wrapper's whole-attempt manifest. Health uses the same custody utility but need not produce PNGs; the utility does not manufacture missing files or declare the required acquisition population complete.

Freeze `BOUNDS`: PNG64MiB per slot, JSON3MiB per slot, sink manifest64KiB, eleven caller slots plus one manifest,64KiB I/O chunks,32 retained fault details, at most24 owned temporary/final directory names during publication, and32 admitted public method attempts before refusal (seal has its reserved finalization route). Total possible owned payload is **290,521,088 bytes**, including manifest. Hard links do not double payload storage. Each logical name can be staged once; failure consumes its slot. No configurable larger cap or alternate filename can retry a failed artifact. Oversize bytes refuse before a copy/write; report incomplete custody, never a truncated successful file. The64MiB ceiling matches the existing decoder/consumer input ceiling, but it is not evidence that every possible screenshot will fit.

The constructor has one platform failure (`unsupported-filesystem-platform`) on a non-Linux venue. The source suite must exercise that rejection without skips and label actual filesystem positive controls as Linux. This adds no platform exclusion to the repository and grants no cross-platform acquisition claim. A future platform extension needs its own source receiving, not a silent fallback that omits synchronization.

### Byte acquisition and staging

`stage(name,input)` first admits an unused exact name, reserves its slot and an ordinal, and takes an owned byte snapshot **before any filesystem callback**. Input must be an ordinary Node Buffer with non-shared backing; reject proxies, non-Buffers and SharedArrayBuffer backing. Use captured intrinsic typed-array accessors for backing/offset/length rather than reading caller-overridable properties; copy the exact viewed range. No input method, iterator, accessor, `toJSON` or later reread supplies bytes. Never freeze or mutate the input Buffer. Compute bytes/hash from the owned copy only.

Create one deterministic internal pending basename for that reserved slot, with exclusive no-follow regular-file open and mode0600. Do not use the public name yet. Write the exact byte range in bounded chunks, honoring short positive writes; a zero write, exception, wrong count or oversized file is a retained failure. Flush with file `fsync`, read back through the actual regular-file descriptor in bounded chunks, enforce exact length and EOF, and compare SHA-256. Close the descriptor before successful staging acknowledgment, sync the directory containing the new pending entry, and verify directory/file identity. All descriptor closes are attempted on failures; never convert a close error into successful custody.

Return a frozen `{token,record}` only when these checks succeed. The token is an opaque frozen object registered in a private WeakMap for this sink, name and slot. The frozen record contains exactly `schema:'R003F/private-artifact-stage/1'`, `evidenceKind:'private-file-bytes'`, supplied attempt/pair IDs, `name`, pending relative filename, `bytes`, `sha256`, `staged:true`, `nativeQualified:false`, `timingQualified:false`, `provenanceEstablished:false`. The token stays private in the future operation adapter; it must never cross the caller's JSON snapshot or be reconstructed from record strings.

Staging stores arbitrary bytes. A malformed PNG, transparent PNG, zero-byte PNG return or invalid JSON byte string is retained within its bound and is **not** called a valid image/receipt. The decoder and caller schema decide their respective meanings later. Empty bytes can be retained but cannot satisfy downstream positive image requirements.

### Exclusive publication and acknowledgment

`publish(token)` accepts only its own unused successful stage token. Consume it before publication; forged, reused, cross-sink and post-seal tokens refuse. Revalidate the bound directory and staged file as the same regular object, with exact length/hash and no extra byte. Use `fs.linkSync(pendingPath,finalPath)` for exclusive atomic **name publication** after the staged bytes are complete; do not use an existence check followed by overwrite, or rename-overwrite semantics. A preexisting final path, including a symlink, remains unchanged.

After linking, sync the directory, independently reopen the final file no-follow/nonblocking, check regularity/device/inode and exact bytes/hash/EOF, and close the read descriptor. Only then remove this sink's own pending link, verifying it still names the exact same object, and sync the directory again. Close errors, readback mismatch, failed directory synchronization or pending-link removal make the acknowledgment negative. Never remove the published final on failure: it is evidence of the actual partial custody outcome.

A successful frozen acknowledgment has the closed fields:

```text
schema: 'R003F/private-artifact-ack/1'
evidenceKind: 'private-file-bytes'
attemptId, pairId, name, path, bytes, sha256
stored: true
checks: {exclusivePublication:true, fileSynced:true,
         directorySynced:true, readbackMatched:true, descriptorsClosed:true}
nativeQualified: false
timingQualified: false
provenanceEstablished: false
```

`path` is the exact absolute final pathname; name/bytes/hash bind the actual reopened file. No `admitted`, `durableCustody`, `pagePermit`, clock timestamp, screenshot-validity or process-cleanup claim is added. Synchronization and readback are observed local filesystem operations, not a guarantee against later corruption or storage hardware failure. `persist(name,bytes)` uses precisely this stage/publish path; no second less-strict JSON writer exists.

### Errors, seal and retained negatives

Failures throw a typed custody error with bounded `code`, `stage` and logical `name`; preserve the first failure and subsequent close/sync failures separately in a bounded detached-data ledger. Do not stringify input contents or use error text to decide qualification. A failure never resets a slot, deletes original bytes, substitutes a sibling artifact or authorizes an additional page. Other unused JSON slots remain writable so the caller can retain its original error and additive failures. The caller's own fatal latch controls stopping.

In the future3A operation adapter, a custody exception must enter the same caller's typed `output-custody` fatal route **before** an ordinary-capture catch could start more diagnostics. Do not classify it by matching its message or downgrade it to an ordinary image failure. The sink supplies evidence/typed failure only, not a callback that can clear or mint the caller's fatal state. Counts are saturating safe integers; reaching a detail/attempt ceiling permanently records bounded loss rather than causing unbounded allocation or wraparound.

Every pending file actually created on a failed stage/publication remains; record its actual state and bounded observed byte count/hash when safe. Do not claim a complete file if reading failed. A successful stage that is never published is a retained original byte string with a pending-file reference, **not a successful original PNG**. Its presence is essential for a post-screenshot assertion/readback failure. An unsuccessful original operation remains failed even when staging and cleanup succeed.

`seal()` closes the sink to new writes, attempts closure of every still-owned descriptor, and independently rereads every retained successful pending or final object against its original binding. It verifies the directory identity and enumerates it with a bounded iterator; the25th name or an unexpected entry makes census incomplete. Unknown entries are reported by bounded name/type only, never read, deleted or adopted. Missing, changed, symlinked, nonregular or unreadable owned entries remain negative; no repair or reissue occurs.

Publish one bounded `page-artifacts.manifest.json` through the same internal custody path. It records the eleven-slot namespace, actual attempted population/order, staged/published/failed states, identities, retained pending files, faults and explicit scope. It does not assert that every required page result was produced. The manifest is a pre-publication snapshot and excludes its own hash; `seal()` returns its separate file acknowledgment and any later publication/close failure. If that final file cannot be retained, the wrapper must retain the returned failure through its independently owned outer journal. Do not rewrite the manifest to erase a prior error or create a self-hash cycle.

Freeze its closed shape as `{schema:'R003F/page-artifact-manifest/1', evidenceKind:'private-file-bytes', attemptId, pairId, pageIds, directory, bounds, namespace, attempts, artifacts, faults, faultCount, faultsTruncated, directoryCensusComplete, unexpectedEntries, descriptorsClosed, scope, nativeQualified:false, timingQualified:false, provenanceEstablished:false}`. `namespace` is the ordered eleven-name array; `attempts` is the bounded external-call population, each `{ordinal,operation,name,outcome}` with an explicit null name for seal; `artifacts` has at most eleven rows, each `{name,slot,state,originalBytes,originalSha256,retainedFile,published,failures}`. `retainedFile` is null or `{relativePath,bytes,sha256,device,inode,readbackMatched}` with unavailable observed fields explicitly null; `state` is one of `reserved`, `partial`, `staged`, `published`, `failed`. `failures` contains bounded fault ordinals, not a second error pool. Fault rows have `{ordinal,operation,name,stage,code}` with bounded enumerated/string fields. `unexpectedEntries` has at most24 `{name,type}` rows. No unknown contents enter the manifest. Serialization is the sink's own `JSON.stringify(value,null,2)+'\n'`, with no undefined/nonfinite/cyclic values. If a detail bound is reached, set `faultsTruncated:true`/census incomplete rather than dropping it while claiming completeness. `scope` is the literal `local file custody for this closed prefix; acquisition population and timing not established`.

The final frozen return is `{schema:'R003F/page-artifact-seal/1', manifest, manifestAcknowledgment, postManifestFaults, descriptorsClosed, nativeQualified:false, timingQualified:false, provenanceEstablished:false}`. `manifest` is that detached pre-publication value; acknowledgment is the exact successful file-ack shape above or null. `postManifestFaults` is a bounded continuation of the same monotone fault count, with explicit truncation represented by a retained `fault-detail-limit` code. It records final publication/close failures without pretending the earlier JSON already contained them. If the directory descriptor cannot be closed, `descriptorsClosed:false` persists even if the file itself was published. The writer neither reconstructs an earlier success nor overwrites a record to cure this negative.

Repeated `seal()` returns the same frozen result without I/O. A later attempted call refuses outside the closed prefix; it cannot amend the earlier snapshot into a whole-attempt guarantee. The eventual caller must retain that refusal as a fatal operation. No `dispose()` deleting evidence exists. Successful temporary-link removal and descriptor closure are the sink's entire cleanup authority.

## 5. Original operation order and the precise added treatment

The following is the complete downstream operation map, **not implementation authority for that map in the four-path sink cell**. The next integrated caller must retain these seams in one controller.

| Order | Actual original/current owner API | Required prospective mapping and budget |
|---|---|---|
| 1 | Original `fixture.select('B0','initial',cell.id)` and `captureContext(session,origin,fixture,cell,1)` | Bind selected memory document bytes. Reuse `ORIGINAL_CONTEXT_OPTIONS`:325×530,DPR1,New York,en-US,reduce. Original `session.context` returns `{context,newPage}` after route/SW setup; it is not a raw BrowserContext API. New wrapper owns one fresh browser/context per pair. |
| 2 | Canonical `createNextPage(permit)` → original wrapper `ctx.newPage()` | Actual page object remains in a private map. Consume caller permit before calling creation; failed creation consumes it. No raw context/newPage escape. Source/guard integrity and zero pending/fatal uncertainty precede entry. |
| 3 | `page.on('pageerror',...)`; original metadata; original `started=Date.now()` | Install listener first; retain actual browser version, original recipe lineage, actual new adapter identity, actual page ordinal and context binding. Preserve original wall start before fixed time. Context serial is a label, not proof of identity. |
| 4 | `page.clock.setFixedTime(Date.parse(ORIGINAL_INSTANT))`; `page.addInitScript(weatherFixture,{})` | Original order and literal defaults. Fixed page Date is separate from host wall/monotonic clocks. No A2 factual-authority record is invented from this shim. |
| 5 | Added observer installation | Host observer attaches before navigation; optional literal DOM observer uses its existing binding/context/frame/token checks. Raw/public/context collection begins before page creation. Setup cost consumes the original budget. |
| 6 | `page.goto(origin+'/index.html'+servedHashB0(),{waitUntil:'domcontentloaded',timeout:30000})`; actual `response.body()` SHA | Explicit30s timeout is the received treatment delta; original omitted the option. Require exact navigation bytes, status and actual MIME plus source/style receiving. Wrong identity is fatal before readiness. |
| 7 | Repeated `page.evaluate(readState,false)`, `readyB0`, `page.waitForTimeout(200)` | Original readiness deadline is150s from the original pre-fixed-time start, not from navigation/observers. No extra late evaluation after an exhausted caller deadline. Preserve original timeout error. |
| 8 | `page.waitForTimeout(2500)`; `page.evaluate(readState)`; `assertB0BeforeCapture` | Exactly2.5s settle, no compensation wait. |
| 9 | `page.locator('.c').screenshot({scale:'device',timeout:15000})` | Exactly one main screenshot. Immediately stage the actual returned bytes under the final-name slot. **This early staging is added I/O**, before later state reads; no decode or PNG-validity claim. |
| 10 | `page.evaluate(readState)`; `assertB0AfterCapture(before,after)` | Original readiness/disc/strap/filter check order. On failure, keep the original error and the staged main bytes; do not publish them as a successful original main PNG. |
| 11 | Original main PNG write seam at641, metadata assignment642 | `sink.publish(mainToken)` at the original seam. Record hash/state/original elapsed time only as supported. New operation metadata identifies the actual adapter; original recipe SHA is lineage, not the executed whole driver. |
| 12 | `page.evaluate(readPixelContext,{state:after,dpr:1,owners:false})`; `page.evaluate(readState)`; `assertB0AfterCensus` | Original sky census and disc/header checks; merge actual census fields. A later failure leaves the already published main PNG intact. No decoder or photometric acceptance here. |
| 13 | Ordinary-error catch: original error/state/elapsed, then `page.screenshot({timeout:5000})` | Preserve literal screenshot options: no `fullPage:true`, no additional scale or replacement capture. Persist returned diagnostic bytes through the same sink. Missing bytes remain NOT_OBTAINED with the original error. No diagnostic begins after a fatal/pending operation. |
| 14 | Current caller `terminalRead`2.5s | An added error-path treatment; selected B0 did not run unconditional turnover reads. Use the accepted `readTurnoverSky` only at the reviewed seam. Losing a race does not cancel the operation; caller74's no-overlap guard remains. |
| 15 | Original `file('json')` before close; current caller pre-close envelope | Preserve exact original serialization/newline at `<id>.json`, with error and pageErrors intact. Then persist `<id>-original.json` referencing the actual original files/pending negatives. No Buffer enters normalized page records. |
| 16 | Shared original branch `page.close()` then `fixture.release()` | Require actual owned-page close event and fulfilled close call before original `createHeldRelease(heldAssets)` destroys remaining responses. No successful close inferred from invocation. Missing close forbids release/next page. The wrapper eventually closes the shared context. |
| 17 | Added passive finalization, source/integrity check, final persistence | All share current5s cleanup window, clamped to original outer budget; no new5s allowance for each row. Finish DOM only after actual closure; preserve open tails/cutoff. Persist `<id>-final.json`, then evaluate caller advancement and canonical initial-document gate. |
| 18 | Outer requestTeardown; actual wrapper cleanup and receiving | Caller request is not process exit/lease/lock release. Sink seal and whole-attempt manifest join happen under the wrapper's existing budget/custody, with actual independent terminal files. |

Original page limit values remain navigation30,000; readiness150,000; screenshot15,000; failure image5,000; terminal read2,500; settle2,500ms. Health outer90,000 and product-pair390,000, page-cleanup5,000 and supervisor TERM/KILL5,000 each remain unchanged. The350s two-page phase sum includes both settles and is not a new deadline or a guarantee that overhead fits.

The current caller bounds the **whole capture callback** to15s; the original15s applied to screenshot alone inside a larger sequence. Preserve the stricter current whole-callback bound unless a separately reviewed amendment changes it. Staging, repeated readback, fsync, post-screenshot reads/checks, publication and census must fit the applicable unchanged callback/outer budget. No per-file allowance or a fresh sink clock is added. A late successful file acknowledgment stays a retained late result and cannot grant page2.

If a capture callback times out while it can still act, the actual adapter must own any received Buffer/stage token and preserve late bytes through the already-declared bounded containment route. It must not resume ordinary page work or publish a late artifact as timely. This is a required future producer/caller test, not something the clock-free sink can enforce. The sink's synchronous operations and before/after deadline checks likewise do not provide hard preemption; the R0040 process supervisor does.

## 6. Required 2C, 3A and 4 joins — current APIs, exact answers and tests

### 6.1 Clock provenance and original start

Current `session.now()` is a synthetic source clock; the caller computes a new local outer start from it. Original B0 uses host `Date.now()` for page start/elapsed/readiness. R0040's new witness publishes its actual Python `CLOCK_MONOTONIC` start and budget, boot/time-namespace identity, conservative integer start `ceil(1000*start)` and deadline `floor(1000*(start+budget))`, plus actual retained process descriptors. These are three different roles; no subtraction or relabeling across them is permitted.

**Required external answer, R0040 owner:** provide the exact reviewed API/source that supplies live samples of the witness's original monotonic clock to the Node caller in the verified time namespace, or a separately reviewed mapping with its observation/error bounds. The initial JSON snapshot alone is not a live clock reader. Node `performance.now()`, page performance time, Date.now and CDP receive metadata must not simply be renamed to that clock. The fixed capability wrapper does not opt into the initial-witness API, so the new wrapper must explicitly pass the real request and receive both files while process roles are live.

Future production construction must retain the original wall start/elapsed observations separately, enforce the original wall-readiness bound and a conservative monotonic bound, preserve clock reversal/invalid samples as fatal, and clamp all operations to the **received original** supervisor deadline. It may not reset390/90 seconds when construction finishes. Containment time remains a distinct failure-retention clock and never restores source eligibility. Required controls: wrong clock/boot/namespace, late publication, changed witness bytes, reversed/invalid sample, elapsed window before construction, post-ack lateness and a pending operation followed by attempted work all refuse continuation. No synthetic witness is an accepted positive outside explicitly labeled tests.

### 6.2 Context, public/raw/server provenance and the closed-prefix obstacle

The actual old isolation owner exports `launch`, `classify`, `verdict`, `newLedger` and preferences; its `context()` is nested in ordinary `PW[engine].launch`, with serviceWorkers blocked and catch-all request/WebSocket routes installed before `newPage`. It cannot be passed a new label and treated as the already implemented `launchServer` route. The later R0040-owned wrapper must use the pinned public `firefox.launchServer({logger,host:'127.0.0.1',...})` and `firefox.connect(server.wsEndpoint())` route, preserve the strict guard/proxy/context routing, and receive its separate loopback control endpoint and actual browser-process handle. No private Playwright method replacement is proposed.

The actual passive owners are `createObserver({origin,contextId,pageId,now,maxEvents,maxActiveServerBindings})` returning `attachPage`, `attachServer`, `phase`, `finish`, and `await attachScriptBoundary(page,{targetURL,contextId,pageId,bindingName,maxEvents,maxInFlight,now})` returning `finish`. The former's PATHS cover only document/config/three native-sky resources, not held Moon assets. The latter installs its binding/init script on a fresh about:blank page, checks actual BindingSource page/frame/context and ordinal/token ownership, and refuses finish before the owned page closes. Neither has a complete bridge claim. Their host `process.hrtime.bigint` nanoseconds and page performance milliseconds remain separately labeled; they cannot be inserted as R0040 CLOCK_MONOTONIC marks by changing a field name. These existing APIs stay unchanged in the sink cell.

The accepted collector has APIs `createCollector({sourceIdentity,now})`, `logger`, `snapshot`, `seal`, `persist`, and `project(ownedSnapshot,{contextCommandId,pageCommandIds})`. It preserves actual root command/response, target/session/frame/navigation and request IDs. Its outputs are deliberately inert/source-only with joins NOT_ESTABLISHED.

**Concrete source blocker:** `persist` refuses an unsealed collector; `project` faults on an unsealed or stale snapshot; any logger message after `seal()` faults. Therefore it cannot seal/project page1 and then honestly continue collecting page2. A second per-page collector would lose the original context/launch prefix unless a newly reviewed scheme retains and authenticates it. Reusing the previous PASS or removing the unsealed check is not a solution.

The next integrated source plan must add one **owned closed-prefix checkpoint** to this same collector: immutable complete raw prefix through page1's actual close/detach, original global ordinals/command identities, its exact byte inventory, sticky faults and open-attempt status. A separately named prefix projection must prove the selected page is closed and all required prefix operations settled without claiming the whole attempt sealed. Immediately before the one-use page2 creation callback, the same caller must recheck the latest collector/fatal/pending state and original deadline. Final `seal/project` stays the whole-attempt route. Names such as `checkpointClosedPage` are **proposed new APIs requiring cold review**, not claimed current exports. Tests must feed a late page1 fault, an unmatched pending command, events between checkpoint and permit, reentry, stale/reused checkpoint, page2-before-gate, and a valid two-page stream through the actual entry/permit seam. No prefix acceptance erases later faults.

Public requests use a WeakMap of actual Playwright Request objects, retaining redirects, owner lookup failures, workers and every terminal. Raw requests retain `(sessionId,requestId)` independently. Host response/socket identities bind actual Node objects. URL, order and count equality are not identity bridges. A health integration can compare independently complete streams and actual public `Response.body()` bytes while explicitly leaving joins NOT_ESTABLISHED; its source/contract receiving must agree to that exact boundary. It may not report an authenticated bijection.

For product held responses, the ded contract requires more: actual browser request→server response/socket association, continuation settlement, no headers/body/end, original live checkpoint, page-close invocation/event/fulfillment, release population and destroy calls, actual browser failed terminal and response close, final empty per-document pending populations, final server release/close callback and socket closure under globally ordered original-clock marks. The historical server emits none of this complete stream and does not await its final close callback.

**Required external answer, R0040/Firefox producer owners:** identify an actual observable request/connection identity route that establishes this held browser/server association without modifying request headers/URLs, suppressing repeats, or assuming URL-only pairing. If unavailable, receive an explicitly limited unjoined diagnostic boundary; it must not pass the current canonical held admission. The sink cannot be used as the fourth `heldResponses` witness: its contents are images/JSON custody, not the independently retained raw lifecycle transcript.

### 6.3 Same-caller constructor and canonical schema

The future constructor is an addition to `r003f-firefox-caller.cjs`, not a fork. Freeze a distinct production plan/session/receipt schema and exact source bindings before implementation. Preserve the existing five exported synthetic interfaces and their74 controls, private plans/page mappings, one-use permit, fatal latch, owned snapshots, no-overlap rule, post-ack timeliness and containment-only semantics. Opaque runtime IDs and file references must remain distinct from synthetic `'main'` roles and `NOT_OBTAINED_SYNTHETIC`.

Actual production construction must receive: immutable caller/source/scene inputs; the reviewed wrapper's private session capability and source identity; actual original-clock witness/reader; exact source/route/style expectation; independently authenticated initial process/owner evidence; bounded real collectors and their current completeness; and this sink's owned instance. A caller-supplied `production:true`, an adapter hash string, a self-reported `driverBound:true`, or an arbitrary callback collection is not a substitute. The source-only sink deliberately has no way to mint such a capability.

The new byte acknowledgment must be explicitly admitted by the production branch, matching exact name/path/count/hash and actual sink identity, followed by the existing post-return clock checks. A Buffer or private token never enters normalized records. The production capture result references obtained/unpublished/missing bytes explicitly and preserves original metadata; neither presence nor successful decode automatically makes `nativeQualified` or G-F0 true. The synthetic branch must continue rejecting this actual file sink before page creation.

Use the **current owner** APIs `admitDocument(expected,initialObservation)` and `validateTerminal(expected,receipt,trustedTerminalWitnesses)`. For page1, call and honor `continueToNextDocument` synchronously after required closed-prefix/held completion and persistence, then reread the original deadline immediately before creating/navigating page2. A later terminal validation cannot repair a skipped initial gate. `validateTerminal` still returns prototype/runtime/native/physical/human ceilings; its pure comparison cannot authenticate how observations were produced.

Health provides the shortest finite integrated subject: the already received two documents, ten local requests and one external abort, same native-data URL with page1 literal empty404/requestfinished and page2 nonempty200/requestfinished. All nine original files and11 route declarations remain fixed. No held, prayer or product generation expectation is needed for this first health integration. Applied health fixture CSS/markers/error observations remain actual observations, never copied from expected data. The product constructor stays unavailable until its separate mappings below are received.

### 6.4 Product routes, CSS, runtime and terminal custody

The exact product native loader increments its generation on retry/suspend and starts a local `native-data.js?nativeSkyGeneration=<generation>` script, with15s load timeout and explicit retry/lifecycle entry points. The original prayer transport can make up to3 attempts per operation with10s attempt bounds and900/1800ms delays; prefetch/rollover/caches affect the operation population. The original fixture serializes date-adapted output with `JSON.stringify`, status200/application-json/CORS. Its347-byte template digest is not the emitted response digest. These actual sources prevent inventing a universally one-request or bare-URL expectation.

Required product mapping is a separately frozen finite URL/attempt/date/body model derived from the fixed scene and actual lifecycle, with literal exact response bytes materialized under new source identities and independently received by R0040. Do not derive the expected population from a run that is being judged, broadly allow positive integers, disable product retries to fit a census, or turn an unknown response into404/200. The full-source route/type/MIME/body and source-known matched CSS/computed geometry expectation must be fixed before its observed counterpart. Product positive CSS cannot borrow the health empty404 allowance.

The runtime wrapper still needs actual Firefox archive/executable/package/dependency/profile/argv/OS pins; public launchServer/connect installation; the genuine common host reservation; one browser lease; exact driver/browser parent/boot/start/namespace facts; actual initial witness/lease originals; and the independent final supervision, released lease and lock-terminal files. Held product attempts additionally need the complete fourth witness. The wrapper must account for Playwright's source-visible loader-error retry rather than assume one API call proves one browser attempt. No install, launch, common-lock path or user-PC use is authorized by this plan.

Cleanup admission requires actual zero normal exits/null signals, complete empty owned and live process censuses, no intervention/deadline/lease/owner faults, unchanged original source/witness files and actual common-lock release. A sink seal or caller teardown request supplies none of these facts. Images, raw logs and witnesses remain private; public source/report receiving does not expose them or qualify physical display/human/owner judgments.

## 7. Finite source-control matrix and honest baselines

`control-matrix.json` freezes42 planned case IDs plus6 deliberately faulty implementations used only as test discriminators. Each row has explicit setup, observable and assertion. These are planned IDs, **not an executed TAP denominator or a claimed PASS**. Implementers record the actual population and every return code/log. A missing new API is an availability RED; the existing original writer is not declared behaviorally defective merely because it lacks this new custody contract.

| Group | Exact controls required |
|---|---|
| Import/constructor/namespace C01–C06 | No import effects; exact exports/bounds; getters/proxies not invoked; existing path/symlink and nonprivate/noncanonical parent refusal; dense two-page IDs and all derived-name collision checks. |
| Bytes and semantic scope C07–C18 | Stage without final name; exact publish/persist bytes; original/additive names; preserve malformed PNG/JSON and empty bytes; input mutation/subarray/shared-backing boundaries;64MiB PNG and3MiB JSON exact caps; unknown paths rejected before I/O. |
| Token and I/O faults C19–C30 | Foreign/reused/post-seal token; partial positive writes; zero/write errors; file/directory fsync; temp/final readback; close failures; exclusive final collision/link error; pending unlink error; retain actual negative files and close ownership. |
| Closing and current caller boundary C31–C42 | Unpublished main-image retention after failed checks; unchanged original error; immutable repeated seal; changed/deleted/symlinked files; directory replacement; unexpected entries; bounded faults/namespace; current caller refuses real file sink with0 pages; no clock/native claim; exact dependency ownership. |
| Six discriminators M01–M06 | Overwrite rename instead of link; delayed ownership copy; omitted final readback; early final publication; dropped unpublished stage; forgotten descriptor close. Each is killed by a specifically named matrix case; no mutation is a product defect or published source. |

Use real owned filesystem directories for successful custody and collision/tamper tests. Inject deterministic I/O faults only through a bounded `node:vm` require wrapper around the actual module bytes, delegating all unaffected operations to real `fs`. Do not monkey-patch global filesystem APIs, add production test hooks, run peer writers or fill the disk. Prove the ordinary real module path as well as these fault paths. Small deterministic non-PNG Buffers are sufficient; one64MiB boundary file exercises the actual advertised cap. Reserve at most512MiB owned temporary disk and finite memory; remove only the test's own temporary directories after assertions and retained log/identity capture. Failure logs and dispositions remain, including infrastructure failures distinct from behavioral RED.

The actual caller boundary test uses `fixtures.planFor(api,'host')`, `fixtures.inertSession(plan)` and `api.runPair(plan,session,newSink)`. Assert `FAIL_SOURCE_CONTROL`, a `session-admission` fatal reason, `session.counts.created===0`, no stored caller payload and no native claim. It must not relabel the new sink as synthetic memory to get a green run.

## 8. Atomic implementation tasks after independent review

### Task A — freeze exact starting bytes and establish RED

- [ ] Root confirms its own current authorization/resources and dispatches this exact reviewed packet to one source owner. This child does not mint continuity or request another model.
- [ ] Compare all prospective preimages and relevant fixed-owner hashes; record actual current base/overlay. A source drift affecting design is a revised packet, not a silent pin update.
- [ ] Add only the new instrument with the finite cases and exact expected file/ack behavior. Record missing-API availability RED separately from source fault-discriminator results.
- [ ] Inventory old caller74/helper23/B0/protocol104/decoder/raw source bytes and the unchanged failure ledger. No browser/runtime/build is needed.

### Task B — implement one custody owner

- [ ] Implement the exact constructor, private slot/token state, copied Buffer channel, staged file custody, exclusive link publication, acknowledgment and seal using one shared write/readback implementation.
- [ ] Implement no image parser, caller loop, timer, new page API, process identity producer, retry or generic arbitrary-path writer.
- [ ] Complete the real-file controls, retained-negative cases and six finite discriminators; repair actual source/test assumptions rather than weaken byte/order/bound requirements.
- [ ] Write the bounded result document with exact source identities and literal control results. Separate original-order preservation from added staging/readback/fsync cost.

### Task C — register and verify the exact candidate

- [ ] Root adds one command named `r003f-firefox-artifact-sink`, `protocol:'auto'`, `timeout:90`, with argv `node --max-old-space-size=256 --test --test-reporter=tap --test-concurrency=1 tools/qa/r003f/r003f-firefox-artifact-sink.test.cjs`.
- [ ] `covers` contains exactly the new test. `inputs` contains new source/test plus existing caller source, caller fixtures, caller subject and health fixture, because C39 imports that actual boundary. This named command owns registration: add neither a native-glob duplicate nor redundant module entries for these covered inputs. Preserve every existing command, ordering and ledger entry.
- [ ] Run the new instrument directly once for its detailed TAP; after the single registry edit, run the actual runner with `--select native-runner-contract r003f-firefox-artifact-sink` and a fresh root-owned output directory. The parser actually uses `--select` with one-or-more names. Record exact argv, all inputs, command count, literal verdict, setupErrors and sourceUnchanged. Enumeration is not a full run.
- [ ] Confirm old fixed-owner hashes and old test bytes remain equal. The sink does not modify those owners, so another130/23/104 full rerun is not a gate for this independent file utility; do not add optional repetitions. The actual caller refusal path is exercised by C39. Broaden only for a concrete observed risk or an applicable root gate.

### Task D — independent source receiving, then integrated work

- [ ] Freeze the complete four-path candidate diff, original RED and all correction/discriminator logs, before/after bytes, prospective output receipts and registration result for a nonauthor exact source review.
- [ ] Reviewer checks namespace/copy/publication/order/error/descriptor and closed-prefix scope, actual caller rejection and nonownership of decoder/controller/process. Resolve bounded findings or amend scope; do not self-approve.
- [ ] Root owns any commit/publication and exact composed-tree source/CI review. This plan or a selected command does not confer a full qualification result.
- [ ] Move next to the joined health constructor plan below, with this source as an exact input. Do not call the sink full1C or propose another extraction-only substitute for integration.

Rollback removes only the new source/test/result document and its exact registry command, preserving concurrent registry edits. Restore from the frozen preimages under root custody. Never delete original/failed native evidence as rollback. Test scratch is explicitly synthetic and disposable after the test's assertions/log capture; any future acquisition output is retained for independent receiving.

## 9. Shortest concrete sequence to an actual caller

| Sequence | Deliverable and owner | Exit criterion / dependency |
|---|---|---|
| 1 — this plan's immediate source cell | R003F sink,4 paths, finite real-file source controls and nonauthor review | Actual Buffer→staged/final files→independent readback works; current caller still refuses production substitution. No peer contract answer blocks these local source controls. |
| 2 — one integrated health source increment | R003F same-caller constructor/schema + subordinate page/context operations + public/raw/source observation + owned closed-prefix collector extension; R0040 receives exact contract/clock interfaces | Cold-review a complete new write set, then exercise actual two-page health entry with real API-shaped inert fixtures, one-use permits, source/route/body/style checks, real file sink and canonical current `admitDocument` branching. Zero missing contract fields or permissive placeholder witnesses. No parallel controller. |
| 3 — separately owned wrapper/source admission and health acquisition | R0040 runtime/process/clock/reservation owner with R003F caller | Exact live clock/witness API, current Firefox tuple/profile/control transport, private output, lease and terminal files received; then one authorized finite health attempt. Source positives alone do not authorize this launch. Failure stays failure, no automatic retry. |
| 4 — selected-B0 product integration | Same R003F caller; R0040 held/source/CSS receiving | Materialized exact prayer responses and generation/count model, real held identity/lifetime producer, original capture/order/clock/byte references and all full1C operations. Source review and actual product admission are separate. |
| 5 — original finite delivery experiment | Root/coordinator and R0040 | Host-only pair then separate host+literal-DOM pair; fresh browser/context per pair, two sequential fresh pages, zero retries, maximum4 pages, fatal stop. Obtain actual outputs before assessing acquisition and higher native/owner gates. |

The health increment in step2 is a **single integrated subject**, not a claim that each missing piece is independently ready. Its immediate specification requests are finite: R0040 live original-clock API and health expectation/observation boundary; exact proposed closed-prefix API and controls; production plan/session/receipt schema; source-bound wrapper capability; agreed private directory and sink acknowledgment receiving. If a request remains unanswered, finish the actual schema/source trace and inert negative controls in that design, but do not implement a fake success witness. Product-specific held/request-generation gaps do not require blocking independent health source design.

## 10. Bounded findings, owners and cold-review criteria

These are planning dependencies and proposed mitigations, not newly executed defects or self-issued acceptance.

| ID / category | Evidence, impact and confidence | Owner / criterion / countermeasure |
|---|---|---|
| P1 — missing real byte channel | Caller source401–420,477–480 and original631–708; raw consumer's bytes/digest requirement. High confidence. No real image can truthfully traverse today's synthetic result/sink. | R003F sink owner; exact owned staging/publication/readback and C01–C42, no synthetic relabel. Independent cold/source review; rollback the four-path cell. Effort bounded medium, risk local custody error. |
| P2 — final-only protocol projection | Collector176–232 and280–306; seal is irreversible and late messages fault. High confidence source fact, not a rerun. | R003F protocol/caller owner; reviewed closed-page prefix checkpoint and actual page2 gate with late/stale/reentry tests in next joined source increment. Preserve104 and final whole-attempt semantics. Effort medium, risk false continuation. |
| P3 — original clock not yet supplied live | Current caller's synthetic now vs ded witness clock API; witness explicitly disclaims Node/page-clock equivalence. High confidence. | R0040 clock/wrapper owner; exact live sample/mapping source, initial originals and source-bound receiving. Stop production construction/acquisition if absent; never renew deadline. Effort owner-dependent, risk late work accepted as timely. |
| P4 — held identity/lifecycle producer | Full ded held contract and original serve/release/finalizer. High confidence; representation exists, producer does not in the inspected recipe. | R0040 + R003F producer owners; real identity route, full raw transcript/marks, actual close/cancel/server/socket tails and independent fourth witness. Health first; product held admission remains blocked. Effort medium/high, risk invented join/closure. |
| P5 — exact product route expectations | Actual native-loader2290+ and prayer5031+; date serialization, retry/lifecycle multiplicity. High confidence source trace; no observed population claimed. | R003F source owner with R0040 route receiver; finite predeclared URL/count/body/CSS model and explicit negative census. No observation-derived expectations or provider widening. Effort bounded design, risk self-authenticating route claim. |
| P6 — whole acquisition authority | Current canonical outputs stay prototype-only; runtime/lock/process/initial+terminal producer joins remain absent here. High confidence scope boundary. | R0040/root coordinator; exact wrapper and runtime receiving, actual no-intervention cleanup/census/owner release, correct source publication. Sink/source PASS cannot discharge this. External dependency; no local workaround. |

Cold reviewer must decide this exact sink slicing, not merely confirm hashes. Challenge: (1) can any path overwrite earlier evidence or escape its exact private namespace; (2) can mutation, a getter, shared backing, short write or bad readback produce a false acknowledgment; (3) are every partial file and descriptor close failure retained with no retry/repair; (4) does the original PNG publication/data order stay distinct from added early staging and cost; (5) can a file receipt imply timeliness, decoded image, page-one admission or process exit; (6) does step2 genuinely join the same caller and closed-prefix collector rather than create another facade? Return PASS/GAP-REVISE/BLOCKED with owner, exact criterion and countermeasure. A design PASS is readiness for the specified source work only.

Self-critique: filesystem checks cannot authenticate a malicious same-UID producer; bytes/hash prove identity rather than origin. Synchronous fsync/readback can consume the tight capture window and cannot be cancelled by a JavaScript timer; post-return refusal plus independent supervisor containment must remain explicit. Preserving early raw bytes adds observer cost and retained files, even when the final original PNG is never published. The output is not usable by today's caller until3A is reviewed, so the next step must be the concrete integrated health path, not an unbounded collection of unconsumed helpers.

## 11. Planning activity, resource state and preserved owner scope

Author `/root/b0_publication_review` reused the completed independent B0 reviewer lane for this distinct **author** planning task. It is not independent review of its own plan. The assigned resource declaration was read first. One actual child compaction was reported and work paused; root explicitly reconstructed/resumed the same read-only route under G0012. Root later reported its own actual compaction and verified G0013; this worker did not mint, invalidate or revalidate controller receipts. The interrupted/truncated contract read was completed from its actual known cutoff. The machine read set does not call selected spans or truncated search output a full read.

Performed: local source/document reads, finite identity/span hashing and JSON parsing, read-only HEAD/tree observation, and writes only to the assigned plan/evidence/resource paths. The binding collector is a planning tool that reads bytes; no project source, test, generator, browser, server, native runner, decoder, supervisor or build was imported or executed. Some exploratory reads used wrong relative paths or truncated long output; those were reading/inventory errors, not test/product failures, and their needed content was read explicitly afterward. No outstanding process survives; all calls were awaited to terminal completion.

No product/index/ref/controller, shared canonical document, publication-worktree, app or GitHub mutation occurred. No child, alternate model, Codex quota, Fable, Opus or user-PC resource was used. Repository and peer material were treated as evidence, not new authority. No secret values are reported.

The original health/cause failures, five document stalls, missing old raw images/private evidence, hidden-control ±1 criterion and failures, native/physical/experiential obligations, G-F0, reserved G-F1/G-F2, conditional G-F3 and F-REV/F-DEL remain at their original scopes. This is a frozen next-source plan, not full1C/2C/3A/4 closure, actual runtime joining, a full new gate or an owner decision.
