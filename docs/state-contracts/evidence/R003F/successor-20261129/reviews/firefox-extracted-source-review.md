> Publication rendition of the complete original report `firefox-extracted-source-review.md`. Original SHA-256: `64fc3c0d9da01618f714093a6371f9db632c05a4f6d53cce4f23430134bf5389`. Only declared host-path substitutions follow; findings, historical dispositions and authority limits remain unchanged. This rendition has its own digest.

---

# Independent actual-source review: R003F extracted source

Report state: FINAL

**Overall disposition: GAP-REVISE.** The exact generated helpers and seven health files match their frozen owners, and the existing 19 controls independently pass. One additional meaningful adversarial control found that the pure generator can validate one source Buffer, later consume a different Buffer from the same input property, and emit a changed health status under the original fixture digest. Repair that source-identity boundary before treating this packet as received source.

## Subject, independence and authority ceiling

Reviewer: `/root/firefox_adapter_review`, separate from the source author. This is an ordinary independent actual-source review of cells 1A/1B/1D. The reviewer previously reviewed the design, but did not author this increment and did not assume the plan review covered its implementation. Common parent context and the source packet were available; this is not a blind review or a formal `audit-assess` route.

Immutable packet root: `{intake}/firefox-extracted-source`.

| Packet artifact | Bytes | SHA-256 |
|---|---:|---|
| `FINAL-INVENTORY.json` | 6,170 | `9302c655a606c108ed25a1239f34eedcec19bef75d3ca6224f8d2b7cba8266eb` |
| `FINAL-REPORT.md` | 9,290 | `2104b132a982a141c7c216d20176eb548792b4d83e8a9a77695833f5a83835b9` |
| `PUBLICATION.json` | 6,844 | `9c7fabb06f63bc510010adab64e088c6308a7036b045988e1791a86b813269e5` |

All 28 inventory members, totalling 176,213 bytes, matched at entry and after review. The inventory excludes its own bytes by its explicit self-digest policy. Twelve proposed publication paths and four existing input paths form a unique sixteen-path closure. All four current repository input files independently matched the declared lengths and digests. No input or packet file was changed by this review.

The parser cell, production constructor, real operation/server integration, native pipeline, runtime and witness producers were outside this review. No browser, server, provider, Playwright, supervisor, process-ownership probe, lock, lease, installation, Git/index/ref/repository mutation or remote action occurred. Execution was limited to the source-only 19-control suite and one pure supplied-data counterexample. Only this review and its intake evidence files were written. Source and comments were treated as data; no secret values were reproduced.

## Cell findings

| Cell | Disposition | Evidence and limit |
|---|---|---|
| 1A. Four original page functions | **PASS for exact emitted source** | `weatherFixture`, `readState`, `readTurnoverSky` and `readPixelContext` match the original spans byte-for-byte. Browser-realm globals remain explicit dependencies; no native claim follows. |
| 1B. Original constants and helper closures | **PASS for exact emitted source** | Zone, instant, fragment, prayer method, held-release method and private URL helper match. New factory wrappers bind the required inputs without invoking them; the public URL selection is fixed B0. |
| Context and controller exclusions | **PASS** | Only frozen context option data is exported. There is no `capture`, `captureContext`, readiness predicate, server, page-permit or production constructor. No guard or original owner is imported. |
| 1D. Seven body files and mapping | **PASS for exact emitted source** | Seven files total 1,002 bytes; ten local requests and one distinct external abort preserve the original declarations. Empty404 and nonempty200 retain separate paths and page mapping. |
| Pure generator source custody | **GAP — F1** | Four initial hashes do not bind later property reads. A changed fixture can be parsed after the pinned fixture passes admission. |
| Current 19 controls | **PASS within coverage; F1 uncovered** | Independently rerun: 19 pass, 0 fail/skipped/cancelled, exit 0, empty stderr. The alternating-input failure is separate and does not retroactively belong to those 19 tests. |
| Publication/input scope | **PASS as guidance, pending repair** | Uses the existing canonical product manifest path and preserves four source owners. No duplicate product manifest or changed inline health fixture is proposed. Registry receiving remains the parent's later composed step. |
| Production/native status | **GAP/BLOCKED, unchanged** | This source packet supplies no production constructor, canonical route admission, runtime, original process/deadline witness or native observation. |

## F1 — validated inputs are reread before use

**Priority:** high for the claimed source-integrity boundary. **Owner:** `tools/qa/r003f/r003f-extracted-source-generator.cjs`, `buildSourceArtifacts`. **Status:** unresolved in this immutable packet; parent notified. **Required disposition:** revise the generator and controls, preserve this witness, then independently receive the exact changed source.

At entry, `buildSourceArtifacts` obtains `inputs?.[key]`, checks `Buffer.isBuffer`, and hashes that value against `INPUTS`. It does not retain an owned verified copy. Its `copy` helper later rereads `inputs.captureSource`; product and health parsing later reread `inputs.productManifest` and `inputs.healthFixture` respectively. Those accesses are not guaranteed to return the validated bytes.

The independent counterexample used only local supplied data. It installed an enumerable getter for `healthFixture` which returned the exact pinned Buffer on the first read and a different Buffer on the second. The second Buffer was the same parsed fixture with only page 1 request 4's status changed from 404 to 200, then serialized. The generator returned all ten artifacts instead of refusing. Its emitted health inventory retained the old `sourceFixture.sha256`, while the page 1 native-data request declared 200.

| Observed field | Actual value |
|---|---|
| Property reads | 2 |
| Returned artifacts | 10 |
| Validated first Buffer SHA-256 | `2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395` |
| Later consumed Buffer SHA-256 | `fb871e9af33288f8ae87d20ccb52ff8b73caaeec42b3e4f5aaccb52bfa5962d8` |
| Emitted `sourceFixture.sha256` | The original `2fc9fb38…` digest |
| Emitted page 1 native-data status | **200**, although the bound fixture requires **404** |

The existing body-hash checks do not catch this change: the zero-byte body and its SHA remain unchanged. Thus this is a concrete false source binding, not a hypothetical native behavior. The exact previously emitted static body files and helper files are still correct; the defect is in the generator's advertised admission guarantee.

Minimal counterexample shape:

```js
const pinned = inputs.healthFixture;
const changed = JSON.parse(pinned.toString('utf8'));
changed.pages[0].requests[4].status = 200;
const substituted = Buffer.from(JSON.stringify(changed, null, 2) + '\n');
let reads = 0;
Object.defineProperty(inputs, 'healthFixture', {
  enumerable: true,
  get() { return ++reads === 1 ? pinned : substituted; },
});
const artifacts = buildSourceArtifacts(inputs); // currently succeeds
```

**Countermeasure:** read each input property once, create an owned byte copy, validate that copy's type/length/digest, and use only the verified owned copies for all subsequent extraction and JSON parsing. No source property should be reread after validation. Do not make this repair by loosening pins or changing the frozen inputs. Add regressions for an alternating getter and for a later input getter mutating a previously supplied caller-owned Buffer during validation. The latter is a required adjacent risk control, not a second independently executed counterexample in this review. Either reject such inputs or ensure all output is derived solely from the owned validated snapshots; under no circumstances may altered bytes retain an old source identity.

There is no need to revise the original recipe, add a runtime source validator, change the health status, or broaden the implementation scope to fix F1.

## Exact extraction and wrapper verification

Emitted helper: 9,284 bytes, SHA-256 `a846837106defa1923764105e22705d411ec30cee46cdd54dcd17bfc9eaada1e`. Generator: 12,363 bytes, SHA-256 `e15fa3bc5bcda2d632ac404e6b6c5b823c8904ffac229fc399e2730fc83b53d6`. Controls: 23,107 bytes, SHA-256 `3350d5decf85549c5d867cf82610405b5f54dd44be072d50f95c9fc1e4142f0e`.

Independently compared all ten copied ranges against the original owner `bef7d68f…`: source byte offsets, byte lengths, inclusive line ranges, generated offsets and digests all agree. The thirteen separately declared new wrapper ranges also match their digests. Sorting the ten copied ranges plus thirteen wrappers covers exactly all 9,284 emitted bytes with neither gaps nor overlap. The context-value reference at original lines 460–461 also matches its declared 216-byte digest. These checks distinguish unchanged source bodies from new selection and closure code.

The actual source satisfies the earlier dependency concerns:

- `createPrayerFixture(synthetic)` binds the supplied template and the original zone, returning the unchanged cloning/date/timezone method. It does not assert that a supplied object or date-specific serialized response was canonically received.
- `createHeldRelease(heldAssets)` retains the live iterable and returns the original destroy loop. Construction has no destroy effect; errors remain unswallowed. Actual page closure and permission to invoke it remain caller obligations.
- `servedHashB0()` accepts no arguments, selects the frozen .85/waning/−20/150 values and keeps the general URL helper private. Original zone, instant and fragment constants are included exactly.
- `ORIGINAL_CONTEXT_OPTIONS` and its viewport are frozen data. No context allocation, mutable registry or page lifecycle was introduced.
- The module has no imports. Inert import controls trap `require`, `process`, browser globals and scheduling access. Source inspection shows no top-level effects beyond definitions, frozen data and exports.
- Passive state reads remain `SalahMoonRuntime.observe()?.state`. The terminal reader does not invent timeout/cancellation; the original caller owns that bound. The pixel census preserves the original sampling and does not create a PNG decoder or extra capture.

The 19 controls exercise the exact body/constant correspondence, import effects, prayer clone and matching behavior, release behavior, fixed B0 data, weather defaults/overrides/pass-through, passive geometry and state, optional terminal resources, pixel owner runs, health mapping, deterministic generation, four simple source-drift cases and refusal of string coercion. This is meaningful scoped evidence, but none of those controls supplies input properties whose returned Buffer changes after admission.

## Health inventory and public scope

The reviewer independently checked the inventory mapping against the unchanged inline fixture, not only against the generated filenames. Each local request's page/index, URL, method, resource type, status, MIME, byte count, SHA, route disposition and terminal agree, and each corresponding file equals the exact original UTF-8 body. All seven body hashes also match the final packet inventory.

The zero-byte `native-data-404.empty` has SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`, no newline, status 404 and `requestfinished` on page 1. The same URL maps to a 42-byte 200 body on page 2. Body deduplication has not collapsed the ten local request instances. The single external negative remains a separate declared abort with null response status/MIME/SHA/body path. The fixed origin remains `http://127.0.0.1:43991`.

`PUBLICATION.json` proposes twelve files and refers to the existing four inputs. The product manifest path is exactly `docs/rlgwo-execution/r003f-pro-completion/firefox-new-serving-manifest.json`; the inline health fixture and original capture remain existing inputs. The source closure has sixteen unique paths. The seven byte fixtures are not executable tests; script fixtures use `.js.body`. Guidance to register the test and two modules once, without a duplicate command cover or new expected-failure waiver, is appropriate. Actual registry receiving is still a parent task after repair.

Retained history is consistent: initial receipt exit 1, initial implementation receipt exit 0, final corrected-path receipt exit 0. The preserved old generator, test, extraction manifest and health inventory become their final counterparts by the one disclosed canonical-path string substitution only. The report also discloses the initial spec-format output's `.tap` suffix; no prior receipt was rewritten to hide that naming issue. The independent failure here is additional evidence and must travel with that history.

## Independent evidence inventory

All paths below are relative to `{intake}` and separate from the immutable author packet.

| Evidence | Bytes | SHA-256 |
|---|---:|---|
| `firefox-extracted-source-review.controls.json` | 1,063 | `246e4bf10be958cefdb19c18182ee0907195a229f9868209e5f46d9d854cd480` |
| `firefox-extracted-source-review.controls.tap` | 4,148 | `82c9d7e8d73ef9d8a18d605ee3b2cde904d270d6fd5facbb36665089c1407424` |
| `firefox-extracted-source-review.controls.stderr` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `firefox-extracted-source-review.source-swap.json` | 433 | `aaa8933d98ec86f955d82aad160d24863ad1abc29eb9c642cdc9e7b449b870bd` |

The scoped suite ran once independently with the four exact current repository inputs. Result: 19 tests/19 pass/0 fail/0 skipped/0 cancelled, exit 0, empty stderr. The separate counterexample then demonstrated F1. No full repository suite or native qualification was run.

## Required receiving after repair

Preserve this immutable packet, its 19-control PASS and the F1 witness. Prepare a new exact generator/test packet with owned source snapshots and the two focused regressions. Recompute affected publication and inventory identities, retain unchanged emitted bodies where they remain byte-equal, and return the changed subject for independent receiving. The source owner does not need to alter the old recipe or canonical product/health inputs.

R0040 source/mapping receiving, same-caller production entry, actual protocol/public/server joins, runtime, common lock/lease, original PID-fd/deadline witnesses and independent terminal evidence remain separate owner dependencies. No statement here grants a native launch, treats the later health404 proposal/publication as received by this packet, or clears historical failures or human/owner acceptance gates.

Final disposition: GAP-REVISE — F1 must be corrected and independently received.
