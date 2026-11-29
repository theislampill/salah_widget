> **Portable historical transcription.** Original report: `a2-moon-interface-receiving.md`; original bytes: 18483; original SHA-256: `fb76007dbb65a8acc0b2b9487424200a05b5e775c29a996a32cd8f060dc8b472`.
>
> The complete original report follows. Within that report body, only the declared host-path substitutions were made. This public rendition does **not** have the original byte identity and expresses **no new independent review or approval**. Original findings, outcomes, hashes and subject limits remain historical.
>
> Portable roots: `{repository}` is the review repository, `{intake}` its external evidence directory, `{workspace}` their workspace parent, and `{temporary}` the absolute temporary directory. Exact rules, counts and both content identities are in [TRANSCRIPTION-MANIFEST.json](TRANSCRIPTION-MANIFEST.json).
>
> Substitution counts: repository_root=0, intake_root=0, workspace_root=0, temporary_root=0.

<!-- Original report body begins; only declared host-path substitutions follow. -->
# A2 / canonical Moon interface receiving

## Disposition and scope

**PASS for this bounded source-interface receiving comparison. No concrete mismatch was found between the published A2 per-effect control and the canonical Moon direct `moonStage.commit(control)` consumer at the exact subjects below. Actual preview/refined parent adoption remains pending.** This is not a PASS for a combined implementation, cumulative source import, native rendering, publication readiness, or work-order closure.

The A2 source provides an optional coordinator and immutable cloud helper. The Moon source provides the selected lunar capture/stage and original native-fallback currentness. The frozen local parent callers still use their legacy publication and live Moon paths. Receiving the two compatible components does not join those paths automatically.

This is ordinary independent source/code receiving under the existing commission. The reviewer has no implementation, Git integration, publication, audit lifecycle, or closure authority. No component, parent, generated file, registry, Git ref/index, browser, or external application was changed. No source test suite or native acquisition was run for this comparison.

## Exact subjects and evidence

A2 was read through the GitHub connector at immutable commit `ecf996e495dcfd33306dab46635d6a522d571293`. The exact Git commit response identifies tree `e7e127ccf00b427728e7cf312ff0c0bb3d82da79`, parent `888077b676a17af47bac51cea6386f3a1da298d3`, and committer time `2026-11-29T08:31:45Z`. The local Moon subject is commit `4386670fbcb72b399f8e108cf574940faf45da14`, whose tree was checked as `adc4c432493563be3f160daee35b1c74ae88cc17`. Local parent observations in this report concern that immutable Moon tree, not an unexamined later combined candidate.

| Subject | Bytes | SHA256 |
|---|---:|---|
| A2 `docs/state-contracts/R002F-A2-publication-interface.md` | 10,552 | `60d8e893f6a541b6a3641ced445e2dbc5b2ef8f19deaee930f8c6c303d6cb9b7` |
| A2 `docs/state-contracts/R002F-A2-successor-source.md` | 11,739 | `a076d840b03db85c4b1e65694e1e7e63eaa69717638907289972f9e9600c8bee` |
| A2 `real-sky/native-composition.mjs` | 44,215 | `794bcfc44694a75f8d7171b7efc70ff11134a706a259b5191674b6d6023d00e1` |
| Moon `moon/src/moon-detail.mjs` | 20,418 | `ba6ac7883ead37163cfb5fe8ab5619469b710ae7384b8cdac609b98cc7c9239d` |
| Moon `moon/src/moon-native.mjs` | 46,347 | `7924e69fa47b78180cef343e0d5330d2937b475c0aed36bb995e1a111ccd8845` |
| Moon-tree `real-sky/native-composition.mjs` | 13,626 | `d3e5d216cad8942e923c9418ed18458f8d8a6e719238c7001288c730323e4fb5` |
| Moon-tree `real-sky/native-host.mjs` | 24,275 | `9135e0affa4571e60edd2a8003c300a60057d4c05102c061cf13de98e8f1b819` |
| Moon-tree `real-sky/native-preview-host.mjs` | 17,757 | `8d5cdf82091c7d29eea60ab3418468c9dbcec0d5880224b1f7e68930ad513103` |

Primary public sources are the exact [A2 publication interface](https://github.com/theislampill/salah_widget/blob/ecf996e495dcfd33306dab46635d6a522d571293/docs/state-contracts/R002F-A2-publication-interface.md), [A2 successor record](https://github.com/theislampill/salah_widget/blob/ecf996e495dcfd33306dab46635d6a522d571293/docs/state-contracts/R002F-A2-successor-source.md), and [A2 component](https://github.com/theislampill/salah_widget/blob/ecf996e495dcfd33306dab46635d6a522d571293/real-sky/native-composition.mjs). Canonical Moon sources are [detail](https://github.com/theislampill/salah_widget/blob/4386670fbcb72b399f8e108cf574940faf45da14/moon/src/moon-detail.mjs) and [native](https://github.com/theislampill/salah_widget/blob/4386670fbcb72b399f8e108cf574940faf45da14/moon/src/moon-native.mjs). Local immutable Git object reads, rather than assumed remote contents, bind the Moon observations.

Faithful read copies and their Git blob identities are retained in `intake/a2-moon-receiving/`. `receiving-bindings.json` has SHA256 `1c4cd789f5e1ef8d71e5f81aa8861fad30695567852ab01390439a2a84f48469`. `commit-receipt.json`, `source-receipt.json`, `R002F-A2-successor-source.receipt.json`, and `moon-source-receipt.json` identify the retrievals. All six initial A2/Moon read copies matched their initial hashes at the closing check; the three local component copies also matched fresh reads of the immutable Git objects. Both parent copies were read from that same tree.

Context was supplied by the independent Moon source re-review, `intake/moon-source-rereview.md`, SHA256 `fd1c4bc36238bf3f20f115e9db75f5f68f6a1137e88431249b75ed234beb18d4`. The original GAP report remains `intake/moon-source-review.md`, SHA256 `64d8f31a365f55d29c694b0d542eb84530c13ba185d12e4b4504a7dbbd389070`. Their verdicts are not promoted to parent or combined qualification here.

## Direct control and currentness comparison

| Interface property | Actual A2 implementation | Actual canonical Moon consumer | Receiving result |
|---|---|---|---|
| Direct control object | `nativeSolarMaskStage` creates a frozen object with `owns`, `current`, `write`, `restore`, and `withdraw`; it has no schema field. | The staged lunar commit reads `control?.write` once and invokes that captured function with `.call(control, effect)`. It requires no invented control schema. | Compatible. Use `moonStage.commit(control)` directly. |
| Final guard around each effect | `step` checks the guard, invokes one synchronous effect, rejects a thenable, and checks the guard again. An explicit false effect rejects; an ordinary undefined setter result can succeed. Ownership observations precede original source eligibility, followed by exact revision/transaction checks. | `guarded` finishes local selection/cache observations before calling the parent's captured writer. Placement, width, height, pixels, and each style field have separate guarded calls. | Compatible. An outer guard around the whole Moon commit would lose this required granularity. |
| Strict result and stopping | A2 supplies a true result only after successful pre/post checks. A thrown writer is recorded on the failed/superseded receipt. | Each guarded call requires the callback actually to have run and the result to equal true. The visible sequence stops at its first false result; real effect exceptions leave the consumer. | Compatible. Object truthiness or undefined cannot authorize continuing the selected sequence. |
| One-use and partial effects | A2 consumes its prepared stage for a commit attempt and retains transaction custody through failure/recovery. | The Moon stage sets its `used` latch before inspecting the control. Each attempted visible mutation invalidates the previous visible cache before executing the effect. | Compatible. Post-effect refusal may leave touched pixels or presentation; the parent must recover them. |
| Cache reuse | A2 still applies the original eligibility around controlled work, including cache/clear preparation. | A lunar cache hit uses a guarded no-op and requires the exact visible-cache object; it does not bypass the parent's guard. | Compatible. Cached bytes do not create a fresh deadline or transaction. |
| Original Moon eligibility | A2 delegates original source/currentness predicates to the parent and does not manufacture a Moon clock. | Native capture retains original clock origin/rate, accepted/waiting records, epoch, admission and selected up. Its observational predicate checks actual published token and `textureUp` against the selected record/weight. | Compatible. The parent must include the original receipt in its selected conjunction. |
| Completion | A2 distinguishes committed from complete. Completion requires controlled outgoing retirement and an actual retired observation; `receipt.current()` then also checks that observation and ownership. | Moon commit reports only the lunar component result. It does not claim parent activation, mask completion, outgoing retirement, or recovery. | Compatible division of responsibility. |

The currentness functions are deliberately not interchangeable. A2's prepared-stage predicate concerns resource/revision/unconsumed custody. Moon's captured predicate concerns its selected material, geometry, and original presentation eligibility. A2's completed receipt additionally concerns actual retirement and current parent ownership. A parent cannot replace this conjunction with one component's `current()` result.

The existing Moon re-review's native-fallback correction is present in the actual source: an accepted record requires `publishedToken === record.token`, `textureUp === selectedUp`, and the original record match. An observational currentness read does not adopt or repaint a newer native surface. Equality can become true again after genuinely restoring matching backing state; parent transaction identity still decides whether an older selection has publication authority. This is not permission to reuse a consumed stage.

The selected data seam also fits. `captureNativeCloudSnapshot.sampleRaw({left,top,width,height,dpr})` returns private copied clamped RGBA bytes, and Moon consumes that same crop signature. The cloud helper does not multiply display-weight metadata; Moon applies its separate selected cloud factor once to sampled alpha. The parent still owns the exact original authority, frame/field identities, catalogue/exclusion inputs, typed-array content lifetime, destination and geometry. Matching method shapes alone do not establish those facts.

## Actual parent gap

The exact Moon-tree parents demonstrate that selected adoption is still absent:

- `real-sky/native-host.mjs`, in `publishComposition`, calls `SalahMoonDetail.compose(acceptedFrame, encodeNativeDisplay)` and then performs its existing pixel, CSS, class and visible-state writes. Its cache path also calls the two-argument composition method. The main preparation path ends in `solarPublication.publish(...)`.
- `real-sky/native-preview-host.mjs`, in `publishPreview`, constructs or reuses `nextFrame`, calls `SalahMoonDetail.compose(nextFrame, encodeNativeFrame)`, then writes background/foreground pixels, the mask style, visibility, first-paint retirement and the ready class. Its preparation path also uses `solarPublication.publish(...)`.
- Both parents construct their existing publication object without the new selected protocol. The local `d3e5...` component has neither `prepare` nor the new receipt/control implementation.

These are observed source facts, not a finding that either component falsely claims installed adoption: the A2 documents explicitly say preview/refined adoption is still required. No new defect in the reviewed Moon stage is inferred from that absence. Calling a two-argument live composer inside a new A2 final writer would, however, leave the selected contract unimplemented.

The following work remains concrete and pending for the one coordinated parent implementation:

| Pending work | Required behavior and affected seam |
|---|---|
| Bind one selected transaction | Capture the exact accepted sky job/frame, complete blend fields and catalogue dependencies, immutable cloud evidence, Moon presentation, destination/backing geometry, appearance and return factors. Retain original source clocks and deadlines across decode. `owns` must identify the exact preview/refined transaction independently of expiry so an expired owner can still withdraw its own layers. |
| Select Moon without falling back silently | The outer native capture yields `lunar-presentation-capture/1`; its `detail` member is the actual detail token accepted by the selected composition WeakMap. Pass a valid explicit selection to the canonical composer, obtain its stage, and reject null preparation. A malformed/absent selected object must not be converted to an omitted third argument. Native mode requires a synchronous private copy of the returned mutable `nativeSurface` before an asynchronous readiness gap, with its original currentness and geometry preserved. An unavailable presentation does not certify a required night-time Moon. |
| Install actual controlled publication | Use the admitted A2 preparation/receipt path, call `moonStage.commit(control)` directly, and separately control every subsequent visible mutation. Cover ordinary composition, cache skips, initial preview handoff, refined takeover, and outgoing retirement. A true Moon result is only one conjunct. Activation follows successful `complete` and currentness, and cannot conceal later unguarded visible writes. |
| Retain recovery custody | Keep every old/new touched support rectangle, presentation field, predecessor evidence and transaction reservation through failure. Restore an exact still-eligible predecessor using its original predicate, otherwise withdraw only owned layers. Handle post-effect false and actual throws. Old clear/finally/retry paths must not revoke a successor. Observe actual outgoing removal/visibility/ownership rather than accepting a callback's true return alone. |
| Admit the real cloud and geometry producer | Supply measured source/destination bounds, local CSS extent where known, explicit uniform CSS projection, original cloud authority and private snapshots. Preserve both logical projection axes. Qualify an actual two-axis operator and nonblank styled geometry before relying on ordinary unequal-axis logical samples. Research filter readiness and recording-adapter results are insufficient. |
| Build and review the resulting union | Receive the cumulative dependency packet, implement one shared parent path against the canonical Moon owners, regenerate actual combined outputs, recompute admission associations, and obtain bounded affected source and applicable combined/native evidence on those bytes. A2 branch pins and earlier source verdicts do not become proof of the new union. |

One constructor detail matters during that adoption: the new A2 source's SVG stable-surface load is conditional on the `stableSurface` argument. Its default constructor retains the legacy HTML-image path. Merely replacing `publish` with `prepare` on a default instance does not create a staged SVG owner. The parent must explicitly provide and own the intended stable surface when claiming the documented HTML-plus-SVG readiness and mask-custody behavior. This is an observed integration precondition, not a direct Moon-control incompatibility.

## Cumulative source receiving belongs to the coordinator

The retained [coordinator comment 7253332098](https://github.com/theislampill/salah_widget/issues/96#issuecomment-7253332098) explicitly distinguishes three source subjects. The exact retained API body is `intake/comment-7253332098.json`, SHA256 `7d8980e96ca8698f863f882ca7b5936a1c16f2d4c92732ca8032ef202d988c10`.

| Source position | Bytes | SHA256 | Basis here |
|---|---:|---|---|
| Combined573, also the exact local Moon-tree component | 13,626 | `d3e5d216cad8942e923c9418ed18458f8d8a6e719238c7001288c730323e4fb5` | Local immutable component independently read and hashed; association with combined573 is the coordinator's retained record. |
| A2 received baseline93b5 | 17,010 | `f1cd94eda2ef23dfe1aec64a9996b73ab67c5d0306bff07027df9c9adc9bc6fc` | Explicit coordinator/baseline record; this review did not receive or review that entire earlier engineering packet. |
| Published A2 ecf996 component | 44,215 | `794bcfc44694a75f8d7171b7efc70ff11134a706a259b5191674b6d6023d00e1` | Exact connector blob independently read and hashed. |

The coordinator identifies the already-earlier stable solar-mask surface and legacy cloud reconciliation/optical-column additions as missing from combined573. Actual local `d3e5...` inspection confirms the absence of `NativeSolarMaskSurface` and the new cloud display-weight/optical-column fields; the received A2 file contains them. This comparison does not establish the complete provenance, companion tests, owner dependencies, or review coverage of the `f1cd...` baseline.

Consequently, a whole-file `d3e5...` to `794bc...` replacement must not be described as only A2's latest optional delta. The coordinator must receive the missing earlier engineering/review dependencies or an explicit complete cumulative packet, preserve the lane-only qualification-trigger/assertion exclusion, and recompute combined generated outputs and admission pins after the source union. That responsibility does not imply a second Moon implementation or a parallel peer parent variant. Canonical Moon remains R003F-owned; the star consumer and continuing combined tree remain R0035-owned; the shared recorder boundary remains R0040-owned.

## Evidence and qualification limits

The source record reports 145 distinct optional-component controls and later registered groups of 46, 32 and 630, with the focused controls included in the larger group. It preserves earlier failed subjects and incomplete attempts. Those are peer-reported source evidence in the read document; this bounded comparison did not rerun those controls, open their full archives, requalify generated associations, or add their counts to Moon's earlier controls.

The ordinary 323-by-528 CSS to 325-by-530 logical mapping remains a two-axis problem. The actual helper retains both affine steps/deviations and refuses the unequal-axis logical path without its explicit resource; the available filter seam is marked research-only. The raw Moon crop seam being compatible does not qualify the sky's logical cloud producer, native resource loading, actual pixels, or physical weather/light authority.

No full source gate, native browser or Safari run, R0040 process admission, physical/human judgment, reserved owner acceptance, merge, delivery, or issue closure follows from this receiving PASS. The report does not absorb A2's baseline, approve branch-specific generated pins for the combined tree, or certify an unimplemented parent. The original Moon source review and re-review remain attached to their exact historical subjects.

The initial shorthand successor path returned 404; the corrected exact `R002F-A2-successor-source.md` path was then retrieved and blob-verified. A recursive-tree transport failure supplied no evidence and was not used to claim absence. No larger checkout or repeated full-tree recovery was needed.

**Result for the coordinator: the direct interface can be used as published, with the canonical Moon bytes already reviewed. The next engineering subject is the cumulative source union and the actual selected preview/refined parent, with recovery, retirement, producer qualification and exact-byte evidence still pending.**
