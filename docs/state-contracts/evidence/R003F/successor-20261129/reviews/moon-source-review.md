> **Portable historical transcription.** Original report: `moon-source-review.md`; original bytes: 18418; original SHA-256: `64d8f31a365f55d29c694b0d542eb84530c13ba185d12e4b4504a7dbbd389070`.
>
> The complete original report follows. Within that report body, only the declared host-path substitutions were made. This public rendition does **not** have the original byte identity and expresses **no new independent review or approval**. Original findings, outcomes, hashes and subject limits remain historical.
>
> Portable roots: `{repository}` is the review repository, `{intake}` its external evidence directory, `{workspace}` their workspace parent, and `{temporary}` the absolute temporary directory. Exact rules, counts and both content identities are in [TRANSCRIPTION-MANIFEST.json](TRANSCRIPTION-MANIFEST.json).
>
> Substitution counts: repository_root=2, intake_root=5, workspace_root=0, temporary_root=0.

<!-- Original report body begins; only declared host-path substitutions follow. -->
# FINAL — Independent canonical Moon authored-source review

**Disposition: GAP-REVISE, authored-source scope only.** One consequential correctness issue remains in the newly received native fallback capture. The frozen candidate must be repaired and reviewed again before this report could support source association/build admission. This is neither whole-parent acceptance nor a native, physical, experiential or owner verdict.

Reviewer: independent Senior Code Reviewer `/root/moon_source_review`, GPT-6 Astra Pro, separate from the authoring agent. Review completed 2026-11-29 UTC. I inspected the actual source and tests and ran the commands below. I made no repository, index, HEAD, branch, generated-output, browser or remote changes, and spawned no agents. The only authored files from this reviewer are this report and its independent control/evidence under the supplied external `intake` path.

## Subject and governing evidence

Repository: `{repository}`.

Source baseline: `db143517662128c0d95502e6d85bff1325df91e2`. HEAD read before and after the review was `b706f090feab1ef0f36fbc0a66fc7d2a50046157`; the subject is the four frozen working-tree files, not that committed HEAD's unchanged source.

I read `{intake}/moon-review-packet.md` first. Its SHA-256 is `7af821380fa520b9cb0332ed3df2f176480ec78282238a64bda90ecf043b8370`. Governing plan: `docs/rlgwo-execution/r003f-pro-completion/SUCCESSOR-PLAN.md`, SHA-256 `dd54d7f42e497a0d38558a727909eb5e95b20edcb90dbb49709870c23e7d2e60`, unchanged at both checks. I consulted root `AGENTS.md`, pertinent Moon/integration instructions, the retained post-CP9 DAG, and the `ISM-MOON-003` and `ISM-MOON-013` ownership/currentness entries.

The review uses the actual A2 peer contract transcribed in the packet: `stage.commit(control)` receives the real control; `write` is captured once and called with its receiver; each synchronous visible mutation gets its own parent write; only strict `true` permits continuation; the parent brackets each effect with its original eligibility and ownership checks. Actual A2 source/join is still a separate pending subject. The old proposal API is historical where the received contract changes `commit()` to `commit(control)`.

### Exact pre/post hashes

All four values matched the review packet at entry and were identical at the final 07:28 UTC check.

| Reviewed path | Before SHA-256 | After SHA-256 |
|---|---|---|
| `moon/src/moon-detail.mjs` | `ba6ac7883ead37163cfb5fe8ab5619469b710ae7384b8cdac609b98cc7c9239d` | `ba6ac7883ead37163cfb5fe8ab5619469b710ae7384b8cdac609b98cc7c9239d` |
| `moon/src/moon-native.mjs` | `30f95440beb8822ed8c2188d4da9e8d5637fbcee2cc3b21550f1336bccf89b01` | `30f95440beb8822ed8c2188d4da9e8d5637fbcee2cc3b21550f1336bccf89b01` |
| `moon/tests/r003f-composition.test.cjs` | `7010dfcaae89915dc108e416b058c5fb6ebf9a2662d271f82752042a3e4e665b` | `7010dfcaae89915dc108e416b058c5fb6ebf9a2662d271f82752042a3e4e665b` |
| `tests/regression-population.json` | `54db8e07ac7c2a68745a3a3b6f51e6244904c969f0937a3938b1b8812a9e005d` | `54db8e07ac7c2a68745a3a3b6f51e6244904c969f0937a3938b1b8812a9e005d` |

At entry, status contained just these four candidate paths. At the final status read, unrelated `.github/workflows/qualification.yml`, `docs/state-contracts/R002A.md` and `tests/test_r002a_qualification.py` also had working-tree modifications from concurrent work. They are not this review's subject and were not edited by this reviewer. I claim exact stability of the four reviewed files, not whole-worktree stability or a reviewed combined tree.

## Consequential issues by severity

### R3F-REV-01 — Medium: native capture can certify a new `up` while returning the old blend

**Location:** `moon/src/moon-native.mjs`, `captureComposition`, especially the `syncTexture(s)` call, the following `s = capture()`, the later `selectedUp` binding, and the returned `nativeSurface` (current lines 399–454). The existing `syncTexture` implementation sets `textureUp`, writes the blended backing canvas and synchronously invokes `SalahMoonHost.publish` (lines 57–69).

The new operation deliberately recaptures authority after synchronous native publication callbacks. It does not establish that the already-written native backing was produced for the `up` value in that final capture. If publication re-entry changes `up`, the operation binds its `current()` predicate to the new value but exposes pixels blended with the old value. That makes the newly issued native capture internally inconsistent even when `current()` is strictly true.

The independent control executes the complete, unmodified canonical `moon-native.mjs`, its real precision unit, and the real `blendCalendarBytes` from `moon-calendar.mjs`. The browser/worker/native callback remain fixtures; the inner detail fixture deliberately returns no detail capture to exercise the documented native fallback mode. The source itself is not replaced with a producer snippet.

Reproduction sequence:

1. Adopt one valid worker result whose upper RGB bytes are 200 and calendar RGB bytes are 20, with matching opaque alpha.
2. Set the admitted native scene's `up` to `0.5` and call the actual wrapper's `captureComposition({})`.
3. During its `SalahMoonHost.publish` callback, change the host's `up` to `0.25`, with the accepted record, epoch, scope and clock otherwise unchanged.
4. The returned receipt reports `mode: "native"`; `receipt.current()` returns `true` for the final `up: 0.25`.
5. Its `nativeSurface` contains RGB byte **147**, the real blender's result for `up: 0.5`. The real blender's expected byte for the selected `up: 0.25` is **108**.

The matched healthy control, with stable `up: 0.5`, returns current native mode and the correct byte 147. Thus the failing discriminator concerns capture/backing consistency, rather than merely the presence of a fixture or a generally failing native path.

**Why it matters:** A2 is explicitly required to copy this native surface synchronously. Here that correct copy would preserve the wrong blend, and the returned Moon predicate would still admit it. A2's later exact checks cannot infer a missing backing-production identity from this receipt. The detail path can recompute from its own retained material at the newly selected `up`; the demonstrated failure is specifically the native fallback payload.

**Required correction:** Establish that the native backing and final selected authority belong to the same accepted record and presentation-up state before issuing a current native capture. Refuse or settle again through the existing producer when re-entry changes that state; preserve the original clock, deadline and admission rules. Add a canonical regression using the actual producer and a discriminating blend, covering both the stable positive control and the changed-during-publication control. This report does not prescribe a broader renderer refactor or a new authority owner.

The current new test rig stubs `blendCalendarBytes` through the host fixture and its native-mode test checks surface presence/currentness without examining blend identity. It therefore does not discriminate this mismatch. The existing 43 passing authored/transport tests do not resolve the finding.

**Evidence:** `{intake}/moon-review-extra.cjs` and `{intake}/moon-review-extra.json`. Command exited 1 with one PASS and one `FAIL_REQUIREMENT`.

**Boundary:** This is a controlled synchronous source re-entry counterexample under the publication-callback contract. It is not evidence that the installed native callback produces this transition in a browser, nor a claim about its frequency, visible severity, physical lunar light, or native acceptance. No Critical or High source issue is asserted by this review.

## Strengths established within source scope

- The inner selected path now distinguishes an omitted third argument from explicit `undefined`, null, false and malformed selections. The actual wrapper retains arity two, reference/argument-count preservation, receiver identity, ordering, propagated exceptions and retirement behavior. The original transport assertions still execute unchanged and pass.
- Selected publication stages defer visible placement, resizing, pixel upload and CSS setters until commit. `commit` consumes the stage before refusal or exception; it captures `control.write` once, preserves its receiver, requires synchronous callback execution and strict `true`, and prevents a stored callback from writing after the call has returned. The authored controls distinguish all nine effects and expiry during costly destination observation and each effect.
- Partial selected writes invalidate `last` before an effect can damage the canvas. The tests demonstrate actual predecessor pixel restoration after a post-effect refusal and after a CSS exception following pixel publication. A stale cached stage cannot skip that restoration; a refusal before the first effect leaves the predecessor cache available.
- Cache identity includes the consumed raster object, dimensions, exposure, field references, encoder, API mode, destination/placement owner and containing geometry. The source preserves the projection-cache separation and the old gas/direct/material/cloud equation. The retained projection test executes both old and current compositors and compares encoded output across changed atmosphere, opacity, clouds, exposure, projection, altitude blend, adoption and disposal.
- The new producer lives in the actual runtime-owned handle. Its predicates bind the accepted/waiting objects, epoch, native admission, selected altitude and immutable original clock; they observe without adopting or publishing. The new tests actually exercise that closure in unavailable/native/detail modes and preserve the original 1000/1001 ms discontinuity discriminator after poll rebasing. The native-payload inconsistency above is an additional gap in that implementation, not a rejection of the entire capture approach.
- The new instrument appears exactly once in `moon-tests-cjs`'s argv, covers and inputs arrays. No expected-failure entry or semantic assertion was weakened in the frozen four-file change. A source diff in the protected owner set showed only the two intended Moon source files: scientific core, assets, kernel, calendar operator, native phase/light producer, initial receiver manifests and frozen V1 were unchanged relative to the source baseline.

## Commands and observed results

Commands ran from `{repository}`, with Node `v24.22.3`. Full outputs are the named files under `{intake}/`. The files ending `.tap` contain Node's actual default spec-reporter output; the extension is a filename, not a claim that a different reporter was requested.

| Command | Result and scope | Output |
|---|---|---|
| `sha256sum moon/src/moon-detail.mjs moon/src/moon-native.mjs moon/tests/r003f-composition.test.cjs tests/regression-population.json docs/rlgwo-execution/r003f-pro-completion/SUCCESSOR-PLAN.md` | Exit 0, performed before and after; exact values above | Tool receipts |
| `git --no-optional-locks rev-parse HEAD` and `git --no-optional-locks status --short` | Exit 0, entry/final identity and off-scope concurrent modifications described above | Tool receipts |
| `git --no-optional-locks diff db143517662128c0d95502e6d85bff1325df91e2 -- moon/src/moon-detail.mjs moon/src/moon-native.mjs tests/regression-population.json` plus direct read of the new test | Inspected the actual delta and full source/test context | Tool receipts |
| `git --no-optional-locks diff --check db143517662128c0d95502e6d85bff1325df91e2 -- moon/src/moon-detail.mjs moon/src/moon-native.mjs tests/regression-population.json` | Exit 0, no whitespace errors | Tool receipt |
| `timeout 60s node --test moon/tests/r003f-composition.test.cjs moon/tests/r003f-compose-transport.test.cjs` | Exit 0; 43 tests, 43 pass, 0 fail/cancel/skip/todo; 22.534 s | `moon-review-authored.tap` |
| `timeout 60s node --test tests/real-sky/moon-projection-cache.test.mjs moon/tests/host.test.cjs moon/tests/r0036-observe.test.cjs moon/tests/native-instance-retirement.test.cjs` | Exit 0; 74 tests, 74 pass, 0 fail/cancel/skip/todo; 31.173 s. Generated-host cases in retained tests cover the unchanged generated subject, not the unbuilt new source. | `moon-review-retained.tap` |
| `timeout 60s node --test moon/tests/r0033-recovery.test.cjs moon/tests/r0041-direction.test.cjs moon/tests/r0041-phase-disc.test.cjs tests/r0041-presenter-census.test.cjs` | Exit 124 at the explicit 60 s review bound; terminal reports 64 tests, 63 pass, 0 fail, 1 cancelled. **Incomplete**, not a suite PASS. The cancelled phase-disc file and its terminal error remain in the evidence. | `moon-review-lifecycle.tap` |
| `timeout 60s node --test --test-name-pattern='R41-PD-FAULT \(presenter\)\|R41-G1-\|R41-G2-\|R41-CENSUS' moon/tests/r0041-phase-disc.test.cjs tests/r0041-presenter-census.test.cjs` | Exit 0; 9 selected tests, 9 pass, 0 fail/cancel/skip/todo; 36.974 s. The actual shell pattern used ordinary `|` alternatives; the table escapes them for Markdown. This focused result does not replace the incomplete full phase-disc run. | `moon-review-phase-focused.tap` |
| `timeout 30s node {intake}/moon-review-extra.cjs` | Exit 1; stable-up positive PASS and changed-during-publication `FAIL_REQUIREMENT`; exact byte evidence above | `moon-review-extra.json` |
| Read-only Python JSON parse of `tests/regression-population.json` | `moon-tests-cjs`: new file occurs once in each of argv/covers/inputs; protocol `auto`. This is registration inspection, not a full runner census verdict. | Tool receipt |

The preliminary filename search also returned exit 2 because this checkout has no `integration/` directory. I then used the actual `docs/moon/` and `docs/real-sky/` paths. This was a discovery miss, not a test failure or a missing required source.

### Evidence hashes

| File | SHA-256 |
|---|---|
| `moon-review-extra.cjs` | `3c5c9066446ece24d476c636637f378ff2f97ed453c0ed687881d823b462ca35` |
| `moon-review-extra.json` | `7fb399ae488756a11e7482677baac1e18e0861d2ef63c5485165b13f0e615722` |
| `moon-review-authored.tap` | `3974b225238c9c00e6538f73584645c47beb65abd61a9628c9b8fca5c0bb45af` |
| `moon-review-retained.tap` | `48bc1dada38e11a51d4ed71d027ea3d4a5c963efac5286dac3131c71a0286c6f` |
| `moon-review-lifecycle.tap` | `b25082531e3655cfdf8c65a03fdd9b4bc0df6207ce5a8dd3a98ca31b9bc9339c` |
| `moon-review-phase-focused.tap` | `133b6085e8b9bf255db7031c5e1cc495923cf84f8b76f85bc96122da709726ba` |
| Actual supporting `moon/tests/host.test.cjs` | `21167525f5f39cc5afbdb384f7ccc8997e776de0925dc006f8a812e71b050d18` |
| Actual supporting `moon/src/moon-calendar.mjs` | `b508ea0a0bbc2a68039ba71bb4be75299cfa57bcb74992be1b1b0a0eddfad953` |

## Separate source-association and integration admissions

These are necessary follow-on admissions, not additional claimed defects in an increment that deliberately stops at authored-source review:

1. After repairing R3F-REV-01, freeze and review the exact revised source/test bytes. A report on this rejected candidate cannot be used as a positive admission for different bytes.
2. Bind the reviewed `moon/src/moon-detail.mjs` in `moon/initial-source-association.json`, and bind that manifest's complete new digest in `tools/build_moon.py`. Preserve initial receiver/derivation material and historical identities. This report did not approve or change those pins.
3. Regenerate through canonical builders in the required disposable tree, twice, then perform exact generated-consumer, V1 and association checks. The current generated host/worker/entries still describe the preceding source; their passing retained tests are not qualification of this candidate's generated delivery.
4. Review current-source packaging expectations explicitly. In particular, `tests/r0022-baseline-balance.cjs` still pins Moon detail to `c5f336a5f42e3774866d66215e2944b2cde7afad05db801868980121fa70a8b8` and checks exact authored-source inclusion in generated consumers. `tests/native-script-contract.js` retains the reviewed transport-era `moon-initial` pin `c6e0484ffc82746f7d3b3a8c919a3911e803ef691fa16da4a71db3b70965fe1e`; because detail also belongs to the worker, regeneration can change the refinement payload/pin as well. `tests/rlgwo-docs-contract.cjs` pins the earlier complete generated entry `338c0c8834c7c329a0353fcdaa216409fca3bf8ab3a980e0ab61e9ce0da97b14`. Derive replacements from the exact reviewed build, retain historical hashes, and preserve unknown/duplicate-script rejection and the actual delegated eligibility/helper/clamp/call assertions. The wrapper transport test itself has no changed assertion to waive and passed unchanged.
5. Run the full registered census/affected qualification at that exact postimage. This review's bounded partial run is not `PASS_WITH_DECLARED_FAILURES`, a full population result or a substitute for the preserved inherited hosted result.
6. Bind and review actual A2 parent source before combined qualification: per-effect original eligibility; native/cloud copies and original filter/projection provenance; exact ownership; post-effect false and thrown-write recovery; carried support rectangles; successor protection; completed mask presentation and receipt activation; outgoing retirement. Fixtures cannot supply those admissions.

## Declined-to-judge boundaries

I give no verdict on actual A2 publication completion, native fallback/cloud sampling in that parent, full rollback/retirement, physical or experiential fidelity, motion clips, native layout/DPR/filter behavior, load/liveness, any browser/platform occurrence, owner/human gates, hosted complete regressions, delivery, main/merge/deployment, or issue/RLGWO closure. Exact-opacity/up capture liveness, typed-array element immutability, catalogue/exclusion metadata and parent source eligibility remain their explicit owner obligations. No owner PC, Codex quota, Fable or Opus was used or claimed.

**Final source disposition remains GAP-REVISE for R3F-REV-01.** Independent authored-source re-review is required after the bounded repair. A later source-level PASS would permit only the separately governed next source-association/build review.
