# Independent nonblank instrument source review

## Disposition: GAP-REVISE — one currentness finding; no browser admission

The exact instrument is well bounded in its source, routing, artifact custody, and inherited runner structure, but it can report a successful source witness whose recorded final timestamp is on a different civil day from its admitted timetable. Finding **N1** must be resolved before this instrument receives a source-only admission opinion. No browser, server, shared lock, network request, or product mutation was performed by this reviewer. No actual pixels, CSS application, CORS adoption, native timing, or product qualification are claimed.

## Exact subject

| Item | SHA-256 |
| --- | --- |
| Immutable proposal `REVIEW-MANIFEST.json` | `2c93345b73c3fcd3d65de8abd1468a077c78624dcaa0fa97835cb92b3df8cc7a` |
| Actual caller `nonblank-product.cjs` | `db945bb4427765bd553008cbd10267d461584e93faf53d1910f5b65e71279180` |
| Actual page witness `page-witness.cjs` | `c16dfe06deaca9bfb29e10195e964474d3a7fdd682b831e4a7731c6c28ab7476` |
| Prayer fixture | `2efdd03a5c2082af97f25afadd28843d58211e611696a7abf6f5ae16ca99be1c` |
| Inputs | `9560e1b50c3195e7ae730136bb489287a12e3f1c5768e166f6ef44753f687a10` |
| Runtime asset manifest | `6349e0110ad78c0fe0679bece2793088bd326913beec561e83e2ae9ffb294ed5` |

All 36 packet members matched their listed sizes and hashes. All 82 external runtime assets, totaling 140,121,960 bytes, matched their manifest. Their Git blob identities also match local published-source tree `e7e127ccf00b427728e7cf312ff0c0bb3d82da79`, which is the tree of local commit `ecf996e495dcfd33306dab46635d6a522d571293`. This independently binds the reviewed input bytes to that local target; remote publication/readback was not repeated here. The original authored native entry matched its separate pin. Relative to the retained V4 input list, exactly the generated entry and native-sky bundle changed; all 82 paths were retained.

## N1 — final civil-day currentness is checked before the recorded terminal clock

**Source anchors:** `page-witness.cjs` line 90 computes `prayerSame` using `dayAt(Date.now(), zone)`. Lines 93–96 then obtain the final timestamp and derive failures from the already cached boolean. Line 100 emits `SOURCE_WITNESS_CAPTURED` when that list is empty. The caller's lines 123–124 can use that page status to complete its aggregate witness when the other routing and CSS conditions hold.

The timetable check and the final recorded wall time can straddle natural midnight. No product callback needs to mutate state, no recapture is needed, and the 200 ms budget can still hold. The actual page-witness function was executed under deterministic, browser-free DOM/canvas/clock adapters with the following sequence:

| Observation | Value |
| --- | --- |
| Captured timetable and initial current civil day | `29-11-2026`, `Asia/Riyadh` |
| Capture started wall time | `1795985999960` ms UTC |
| Final prayer-date check | `1795985999999` ms UTC — still 29 November in Riyadh |
| Recorded finished wall time | `1795986000001` ms UTC — now 30 November in Riyadh |
| Recorded monotonic elapsed | 50 ms, within the original inclusive 200 ms bound |
| Source copies / epoch renewals | 1 / 0 |
| Actual result | `SOURCE_WITNESS_CAPTURED`, `prayerSame: true`, empty failures |
| Required result for this control | `INCOMPLETE` because the timetable is not current at the recorded terminal wall timestamp |

This is test **P12**, which fails. The adjacent **P11** case, with midnight crossed before the existing prayer check, correctly returns `INCOMPLETE`; that pass isolates the missing join to the later terminal timestamp. The witness does not rely on a malicious accessor, an impure eligibility callback, a browser event interleaving, a source replacement, or any product repair. It exercises time advancement in the actual source's observation order.

**Necessary repair:** bind the admitted/captured civil date to the existing recorded terminal wall timestamp as well as the existing source identity predicates, and refuse a mismatch. This needs no new clock authority, grace interval, lease, readiness wait, source copy, or capture epoch. Retain partial frames and the negative classification. The maintainer owns the implementation; this review did not patch the candidate.

**Reproduction evidence:**

- `fresh-page-discriminators.cjs`: `39897ca93da40ff0f98c72b0271750b8da8e90e7aafbea57bf8fe38506c5da04`.
- `fresh-page-result.json`: `58814b0da55f8e0167161c7c3f1ea6ea7f83085e8760961403edee41d96d39b3`.
- `finding-N1.json` retains the concise original observation, full guard, timestamps, and source-copy counters.
- `portable-page-discriminators.cjs` changes only the candidate-directory selector to permit `NONBLANK_REVIEW_PACKET`; all 12 adapters and assertions are unchanged. The original failing program/output remain untouched. The portable variant was prepared for a separate candidate and was not represented as another execution.

## Other reviewed properties

### Exact source, routing, and synthetic inputs

The current caller rehashes all asset and helper bytes before its product page and after closure/drain. Each manifest-backed local response is also rehashed before fulfillment. The generated entry is served unchanged, with no font-link removal or product-source rewriting. Routing admits manifest paths at the exact controlled origin, GET requests, and the existing bounded positive safe-integer `nativeSkyGeneration` query exception. Other requests are aborted; there is no route fallback to a provider.

The actual prayer fixture limits responses to the expected HTTPS origin and timings path, exact nonduplicated target/method/school query fields, GET, and current/next civil days. It rejects credentials, hash fragments, invalid dates, wrong targets, and extra fields. Complete synthetic Gregorian records are passed through the actual native admission/calendar/zone predicates in the retained controls. The local response is explicitly synthetic and has the controlled origin's `Access-Control-Allow-Origin` plus `Cache-Control: no-store`. The response population remains capped at four. These source checks do not establish browser CORS success or actual product adoption.

Readiness observes the natural clock, initialization, actual prayer state, disclosed synthetic weather, original cloud canvas, completed view/current receipt, nonzero source alpha, CSSOM/computed placement, and exact geometry. The pure product admission/currentness functions are read, without calling the product's capture/repair/adoption path. The helper makes one 144×232 original-source copy and uses that private copy for the two detached legacy derivations. No native DOM/class/style change or source recapture is introduced. The existing scalar-X legacy path remains explicitly unqualified; selected sky, exposure, foreground, gain-one, and any filter-operator qualification remain absent.

The final source/authority/scene/view/geometry fences and inclusive 200 ms expiry reject their directed negatives, except for N1's terminal civil-day join. Partial frames remain evidence. The later context image is explicitly separate from the original capture epoch.

### Aggregate errors and custody

Fresh controls executed the actual caller's `runNonblankRead` with deterministic Playwright-shaped adapters and memory-intercepted writes. They confirmed exact CORS header emission, refusal of a fifth synthetic response, refusal of wrong received CSS MIME, response-body error settlement, route-abort rejection settlement, and refusal after a changed helper appears in the post-run hash read. The aggregate preserves `INCOMPLETE` and exit 2 for these negatives. No product result is inferred from the adapter-positive case.

### Canonical runner and runtime tuple

The supplied canonical smoke, wrapper, and supervisor match their actual blobs at canonical commit `70c77f69191153cd6da2d63280936c67e8a1c3f6`. Removing the exact extension and the two caller hooks reconstructs canonical smoke SHA-256 `f64d654c76f53b687c269726d4ce651d39a343faf1f7a562c68bb371bb504d4b` byte for byte. Wrapper `c9f03370dc67a17bf55be0bb29f94152fda950b2ddebda200fb1052ecfad6aec` and supervisor `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d` are unchanged.

The preparation's exact Python, Node, Playwright and Playwright-core package metadata, and browser executable size/hash tuple were independently read and verified. No browser executable was run. The pending argv selects the same caller, wrapper, supervisor, runtime paths/hashes, fresh output path, and genuine shared lock path. The declaration supplies a 60-second supervised-driver deadline, and the unchanged wrapper supplies the 5-second TERM and 5-second KILL verification windows. The canonical process-identity, lease, ownership, normal-exit, clean-terminal, and lock-release requirements remain intact.

This verification does not reserve the shared lock, establish that it is currently free, create output readiness, or grant launch authority. The 60+5+5 process bounds are separate from the original 200 ms source epoch. No hard browser RSS quota is asserted. The tuple seal covers the listed executables/package metadata, not every transitive operating-system or package file.

## Executed controls

| Instrument | Result | Exit | Stdout SHA-256 |
| --- | --- | ---: | --- |
| Exact identity/reconstruction verifier | PASS | 0 | `c6dfbb8d7a8aa77aea52cd4ed18931b76edab0c1211767f1498769e893855470` |
| Original actual source controls | 32 PASS / 0 FAIL | 0 | `d866951e0969a0d5d9887f5f577ddad056e18464032cc5533f51859fe44747b9` |
| Fresh actual page-witness controls | 11 PASS / 1 FAIL, P12 | 1 | `18e6c21099f7fda929dc997bdfeb771c4da172bda51f6758c915850b5febdb9f` |
| Fresh actual route/aggregate controls | 6 PASS / 0 FAIL | 0 | `e41f410152578420bcea2bbccf4ea21b34f4b22f8e91102467ba6a2e248d8c03` |

All stderr streams were empty. The reviewer-run original 32-case receipt exactly matches digest `e7a66432a66050221a8b05d6784b3e2378e20d108f2e9ee12ef8bf708807de86`. Source and output hashes, commands, exits, and elapsed times are retained separately. Node runs used a 128 MiB heap cap and each command a 40-second bound. The original failure is preserved; no successful test group is substituted for it.

## Remaining boundary

The sole concrete open source finding is N1. This packet remains **GAP-REVISE**, with no browser admission. Actual initialization, source nonblankness, CSS and CORS adoption, rendered pixels, source-copy duration, screenshot meaning, and canonical process/lock closure still require a separately admitted runtime attempt after repair and exact re-review. No native/S1, physical, human, appearance, whole-gate, merge, or acceptance claim follows from this review. No audit lifecycle transition or controller authority was exercised. All reviewer writes are confined to this review output directory; the subject, canonical source, prior revisions, and previous evidence remain unchanged.
