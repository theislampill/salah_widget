# R003F source and acquisition reconciliation

This record belongs to [issue 140](https://github.com/theislampill/salah_widget/issues/140).
It records interfaces and evidence scope, not acceptance. The sole intended production
integration/qualification branch is `pro/integration-four-lane`, coordinated by R0035.
R0040 owns the common recording/qualification instrument. R002F-A2 owns factual weather
authority, original expiry, lifecycle continuity and display-only atmospheric transitions.

## Received peer requirements

The [A2 response](https://github.com/theislampill/salah_widget/issues/140#issuecomment-7247483443),
[R0035 response](https://github.com/theislampill/salah_widget/issues/140#issuecomment-7247542365)
and [R0040 response](https://github.com/theislampill/salah_widget/issues/140#issuecomment-7247553637)
agree on the following required behavior. They do not establish an implemented or qualified join.

- Observe Moon state once through the non-adopting `.observe()` boundary. Unknown fields remain
  unknown and cannot pass a known-Boolean capture precondition.
- Bind current, held, revoked and restored presentation to its actual accepted frame, epoch,
  geometry, material, time and original lifetime. A retained appearance supplies no weather authority.
- Opaque calendar-disc stellar exclusion is separate from physical lunar-light eligibility.
  Calendar brightness supplies neither star wash nor precipitation moonlight.
- Star changes require matched underlying source/configuration and presentation generation for
  B0/B0 and B0/candidate exterior comparisons, plus hidden same-position star-field controls.
- The recorder retains original ordinals, complete stop bytes, separate raw clock domains,
  exact elapsed native PTS and ordered straight RGBA/marker opacity. Lane predicates stay distinct.

The exact [A2 source-interface receipt](https://github.com/theislampill/salah_widget/blob/928aa49048bd6abf479b282171f2ed2f219a118b/docs/state-contracts/R002F-A2-shared-interface-receipt.md)
and its separate source review are now received. R003F agrees to the minimal explicit
composition-receipt direction, with immutable selected samples and a final guarded-publication
observation. The two-argument Moon wrapper must explicitly forward any new argument; a logical
cloud array is not automatically a device-resolution lunar capture. The actual API, composed
discriminators and combined R0040 instrument revision remain pending. No Moon product, gain,
tone or material change has been selected by this contribution.

## Capture and gain namespace mapping

The completion source `c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f` and research
source `21668159d2d6068a8b206da3587a07f6cf2b79e3` contain different programs under
the same two paths. They cannot be resolved by selecting a filename winner.

| Completion owner path, retained | Proposed research path | Distinction |
|---|---|---|
| `tools/qa/r003f_capture.cjs` | `tools/qa/r003f_research_capture.cjs` | Completion: archived-tree P1 CLI, exact transforms and existing launch pin guards. Research: generic server/fixture/photometry helpers used by owner-baseline and matrix drivers. |
| `tools/qa/r003f_gain.cjs` | `tools/qa/r003f_research_gain.cjs` | Completion: `--root` and NDJSON 288-row kernel/token recipe. Research: finite/adaptive/initial surface-gain CLI with a different JSON report. |

Keeping the renamed files in `tools/qa` preserves their existing `__dirname`-relative roots.
The proposed map is not applied. The coordinator accepted the namespace direction and requested
the concrete import/CLI inventory; these specific names still require receiving acknowledgment.

[`research-recipe-map.json`](research-recipe-map.json) contains exact bytes/SHA-256/Git blobs
for both families, 41 textual references in 20 source/document files, and 27 exact registry
locations owned by 25 command groups. The inventory covers tracked tools, tests, workflows and
current state-contract prose. Historical evidence directories are excluded from rewriting.

Direct research capture consumers are `r003f_matrix.cjs`, `r003f_motion.cjs`,
`r003f_owner_baseline.cjs`, `r003f_receipt.cjs`, and `tests/r003f-candidates.test.cjs`.
The hosted materializers, intake, diagnostics and their tests also refer to output paths or
hash-pinned importer text. They must be handled together, not with a blanket replacement.

Research gain's registered command `r003f-surface-gains` changes its argv and input path to the
research name; its `--size 160 --out {receipt}/r003f-gains.json` meaning remains unchanged.
The documented `--adaptive`, `--initial` and `--initial --parent` variants belong to that research
CLI. They are not options of the completion NDJSON recipe.

Materializers require particular care: `r003f_materialize.cjs` and
`r003f_matrix_materialize.cjs` pin and transform the original capture/importer bytes, then
downstream consumers bind their materialization output keys and hashes. A new namespaced
materializer must retain the old input/source identity as lineage, receive a new reviewed
instrument/protocol identity where changed, and reject stale inputs. An old receipt must never
be repinned to the relocated or rewritten instrument. Existing PR161 remains intact.

The registry join must preserve both recipe families, original command order and multiplicity,
input sets and failure dispositions. A filename rename does not justify deleting a test or
replacing the completion registry with PR161's registry. The coordinator owns the combined
import graph; R0040 owns receiving into the common instrument; fresh non-author review and
the exact combined registered run are required.

## Bounded acquisition discriminator

[`firefox-delivery-discriminator.json`](firefox-delivery-discriminator.json) specifies a
prospective, finite diagnostic: one B0-to-B0 pair with host observation, followed by one separate
B0-to-B0 pair with host plus literal DOM resource-event observation. Each pair uses one fresh
browser/context and two sequential fresh pages. This is four pages, not an indefinite retry
campaign. It cannot be invoked as one of the old three-page or thirteen-page grants.

Both pairs preserve source bytes, stock first-page operations, initial-tier Moon-asset hold,
the scene and reduced-motion state, navigation/readiness/error deadlines and network predicates.
They differ in declared observation. The second pair is a new instrumentation treatment even
though the served source bytes remain equal. It cannot prove that the additional listener/bridge
has zero scheduling cost. The first pair provides the less intrusive observation boundary.

The specification is deliberately **NOT ADMITTED** until exact reviewed observer/adapter
hashes, executable/package/profile/OS pins, private receiving custody and strict network/teardown
qualification are supplied through the coordinator. It names no imaginary execution receipt.
No existing grant, recipe digest or failed capture is rewritten.

Required receiving artifacts are source/recipe/binary identities, ordered cell manifest,
bounded per-page host/server/DOM streams, original capture/error receipt, actual PNG when
obtained, strict network and teardown receipts, and a file-hash/length manifest. Raw captures
and private diagnostics stay on the authorized private surface; sanitized source identities
and outcome counts can be public. Missing PNG, uncertain stream completion, late cutoffs and
the failure screenshot/terminal-read errors remain explicit.

Discrimination is limited to observed boundaries: source/open/read error; local header/finish/
close; browser response/body completion/failure; trusted external script or stylesheet DOM
load/error; DOMContentLoaded; and subsequent readiness. Local finish does not prove client
delivery; requestfinished does not prove script evaluation; script load does not prove successful
evaluation or asynchronous startup. Missing events do not prove nonexecution. A success supplies
instrument health at the new scope, not a cause of the five old intermittent loading failures.

## Actual acquisition capability and dependency limits

This cloud environment has Playwright 1.62.1 but no managed Firefox1538, Chromium1234 or
WebKit2336 executable. An official Firefox1538 CDN HEAD returned HTTP403; no alternate URL was
tried to bypass that restriction. Owned-process ptrace returned EPERM. A namespace child did
reach execution and could create/close a socket, but interface enumeration returned EPERM.
Those observations do not establish strict native network admission.

R0040 reports an actually launched official headless-shell 158.0.8127.88 with
ANGLE_SWIFTSHADER, separate from full Chrome's process-singleton EPERM/SIGABRT failure.
[Its evidence and limits](https://github.com/theislampill/salah_widget/issues/102#issuecomment-7247692273)
are received as peer evidence. The exact launch/guard adapter has been requested. A new
source-bound software-browser diagnostic may test observer integration after its own controls;
it cannot substitute for pinned Firefox, physical display, low-end hardware, human evaluation
or the full registered native population.

This executor subsequently received HTTP200 from that official archive endpoint and
downloaded the exact 132,091,593 bytes. Archive SHA-256 is
`63401333cc587645bfaeea7f0c90958b327d249251e23954a47f30112ca23d5b`;
the extracted executable is 216,759,632 bytes, SHA-256
`ff725c1ed878243206416340acd981e9f60bb8265557f927967c782cfa480db4`.
All 287 ZIP members passed CRC/path checks. The first post-extraction lookup used the
wrong executable basename and raised FileNotFoundError; reading the actual archive entry
corrected the lookup without repeating the download. At this record, bytes are acquired,
not launched or admitted by R003F.

The proposed raw hidden-control analysis currently uses Pillow, absent from the existing gate's
explicit two-wheel NumPy/SciPy contract. No dependency, exclusion or test skip is silently added.
R0040 has been asked for the canonical strict PNG decoder/dependency disposition. Cold review
also requires rejection of incompatible science metadata, unsupported PNG representations,
out-of-domain lit masks and invoking typed-array accessors before this proposal is received.

The preserved +2.8540091560 L* hidden-control failure remains a failure against ±1 L*.
No source check or instrument health result satisfies G-F0 or a reserved owner visual gate.
