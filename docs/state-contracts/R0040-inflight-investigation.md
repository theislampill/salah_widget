# R0040 bounded in-flight investigation — source and analytical research

**Refs #145. Research only; no product wiring, native observation, physical validation or G-4 adoption.** This document addresses the offline portion of the issue body's instruction to investigate bounded completion of already-emitted droplets. It does not amend R002F or the current immediate-withdrawal policy.

## Design and evidence boundary

Audit the exact retained native source, then compare two explicit mathematical models using the same admitted finite cohort: immediate withdrawal at the first expired instant, and completion to each droplet's immutable original death time. Each birth requires a still-valid authority instant; its lifetime, rate and trajectory parameters are copied once. After expiry there are no births, renewed lifetimes, renewed intensity or factual rate/label authority. A finite-completion cohort is historical simulation state, not continued weather authority, and would still conflict with the current particle-withdrawal constraint without an owner amendment.

The source-only route was selected because the actual retained CSS mechanism and the logical effects of fixed lifetimes can be examined without the unavailable private prototypes or a browser. A new renderer would introduce unrelated implementation and visual claims. Native completion naturalness and physical plausibility remain separate required investigations.

The dedicated source control is `node --test tests/r0040-inflight-research.cjs`. It is intentionally outside the aggregate `*.test.cjs` glob; the root integrator registers it as its own command. The module emits JSON on stdout and changes no source, storage, product or registry.

## Exact source and actual retained mechanism

The audited source is [native main at 7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3](https://github.com/theislampill/salah_widget/blob/7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3/src/native/index.html), 456,087 bytes, SHA-256 `a9545ee8b9a1d1c71422642c0cef9893047f8c9c7ba6c55fbae71d857278afce`. The working authored source was byte-identical. The instrument refuses any different full source hash; it is a parser and interpretation of this pinned mechanism, not a general CSS interpreter or a browser execution.

| Actual source span | Lines at the pinned commit | SHA-256 of the exact inclusive lines, joined by LF without a trailing LF | Finding |
|---|---|---|---|
| Drop style | 237–239 | `d1a2400a5d6fa126ce360a2ae32dd7462c69a670e76305eeb308c81a965662c5` | `fall linear infinite`; hidden by default and forcibly hidden when `rainLight=none`. |
| Fall keyframes | 252 | `9bca63f7415bdd7ea8d69c2f3ded2924e56228e38ac1d89875433b4dbef7d752` | Linear vertical translation from −10 to 132 px; opacity rises by 22%, stays through 60%, then reaches zero at 100%. |
| Condition gates | 274–275 | `4840ff856b35bc2a2ed2dc0e1a61d34997e46f03f6389a28ceed381c2c914adf` | Quantitative permission and rain/thunder class reveal drops; drizzle selects a sparse subset. |
| Drop construction | 2523–2524 | `5097b8aaf10ccbd49ab4144858a8ea3c09ab11df2d3cbf3aa2afe5a4814c5e2f` | 32 elements created once; cycle durations 600/680/760/840/920 ms; delays 0 to −2790 ms. |
| Withdrawal | 2996–3003 | `9a54d3f17f2a76ed09b09e8f4bd531970976e5c7225ae3e5ca1245f3cd6b185e` | Sets precipitation off, rain light to none and rain opacity to zero, independently of each element's current animation phase. |
| Cloud-column gate | 3156–3169 | `10d2ae7af9bcc349d29efc56ace82380c0bfd5969f35ab94b90f3d76c5e7217d` | Drops can also be hidden by the actual cloud-column density ratio. |

There is no retained per-droplet birth/death ledger in this mechanism. A CSS cycle restarts indefinitely while shown; simply leaving that animation visible after authority expiry would permit new cycles. Freezing it would leave a stationary overlay. Neither operation implements a finite cohort completing its original trajectory. To implement that alternative, each admitted particle would need its own immutable birth, death and trajectory/appearance snapshot, with no new cycle after the current one, and a separately specified treatment of changing illumination and cloud occlusion. The source currently withdraws all phases together. The native frame of withdrawal and whether it looks abrupt still need the instrumented browser clip.

## Explicit analytical model

The input `expiryMs` is **the first expired instant**, not the inclusive last valid millisecond in R002F. This avoids silently changing the filed age boundary. Model time is finite, monotonic and expressed in milliseconds. Birth at or after that instant is refused. Duplicate identity and time reversal are refused.

For an admitted droplet with birth \(b<t_e\), declared lifetime \(\tau>0\), original death \(d=b+\tau\), initial position \(\mathbf{x}_0\) and constant declared velocity \(\mathbf{v}\):

\[
\mathbf{x}(t)=\mathbf{x}_0+\mathbf{v}(t-b),\qquad
r(t_e)=\max(0,d-t_e)\leq\tau.
\]

Immediate withdrawal retains it only for \(b\leq t<\min(d,t_e)\). Finite completion retains it for \(b\leq t<d\), including a possible tail after \(t_e\). Neither policy grants emission or factual rate-label authority after \(t_e\). The finite policy is always marked as requiring an owner amendment. Its saved admitted rate is historical model input, not renewed weather evidence.

Position is in an analytical CSS-pixel plane. The example opacity is the retained keyframe-shaped envelope, with an explicitly supplied peak; it is not computed radiance, scene lighting, extinction, or an approved contrast. Constant velocity, fixed lifetime and this envelope are **model assumptions**. No physical speed, cloud-base depth, drop diameter, scene illumination or native animation phase was measured. The existing [input/literature reconciliation](R0040-input-literature-reconciliation.md) does not turn these assumptions into physical validation.

The investigation compares two policies × seven lifetime inputs (180, 600, 680, 760, 840, 920, 1150 ms) × six expiry phase fractions (0, 0.001, 0.22, 0.6, 0.999, 1): **84 cells**. The five middle lifetimes are extracted CSS cycle durations. The two outer inputs use the issue's historical 0.18–1.15-second research range for sensitivity only; the underlying original measurement has not been recovered or reproduced. Phase zero is a new birth exactly at expiry and is refused. Phase one has already reached death at expiry. The model does not infer the retained browser's actual phase from its negative CSS delay.

## Observed source/math results

All 84 traces conformed to their declared model with zero recorded model violations. This is neither a native acceptance verdict nor evidence that an after-expiry depiction is permitted. The following remaining lifetimes were independently calculated with decimal arithmetic as \(\tau(1-p)\), and agree with the model sweep to numerical precision:

| Declared lifetime | At phase 0.001 | At phase 0.22 | At phase 0.6 | At phase 0.999 |
|---|---:|---:|---:|---:|
| 600 ms | 599.40 ms | 468.00 ms | 240.00 ms | 0.60 ms |
| 920 ms | 919.08 ms | 717.60 ms | 368.00 ms | 0.92 ms |
| 1150 ms, sensitivity input | 1148.85 ms | 897.00 ms | 460.00 ms | 1.15 ms |

For a counterfactual cohort that finishes only its current authored CSS cycle, the maximum lifetime is 920 ms and the supremum of a strictly pre-expiry birth's remaining lifetime is 920 ms. The largest sampled CSS tail is 919.08 ms; the largest sampled declared tail is 1148.85 ms. These are analytical limits of the chosen inputs, **not a measured 920/1150 ms product guarantee or a physical TTL**. Immediate policy has no visible model population at/after expiry, regardless of those unused remaining lifetimes.

At phase 0.22, the declared 142 px vertical motion gives y=21.24 px from a −10 px start; phase 0.6 gives y=75.2 px. The finite model continues its fixed trajectory and reaches zero opacity at its original death, while immediate withdrawal can remove a nonzero envelope in one step. That establishes a mathematical discontinuity in the abstract immediate model when the pre-expiry envelope is nonzero. It establishes no perceptual advantage, physical truth, screen-space coherence, real frame continuity or acceptable conflict with R002F.

## Controls, raw receipts and limitations

The tests exercise actual module behavior, including source drift refusal, admission boundaries, caller mutation after admission, duplicate identity, time reversal, exact original death, literal coordinates/envelope values, incomplete traces and independent trace comparisons against original admissions. Five seeded source defects are killed by behavioral assertions: accepting post-expiry births, extending the death time at expiry, never dying, renewing the intensity, and erasing an earlier failure when a later observation is clean. The verifier retains every observed violation and cannot turn an incomplete trace into conformance.

| Local attempt | Actual result | Raw output SHA-256 |
|---|---|---|
| Initial test-authoring RED | Exit 1; 11 failed, four mutant tests falsely passed because a missing-module assertion was caught inside the expected-error wrapper. Those test wrappers were corrected before implementation. This first attempt is retained. | `18c82653466a4be2fbe5e3e398494516df38d7bc7c53e3dc618b576ec5c06f31` |
| Final RED, module absent | Exit 1; **0 passed / 15 failed**, each because the investigation was absent. | `eb7b9b3ecf2cd9c950ea2dafc5bc28ec8de2c6acabe189d963b22b4ee51428f9` |
| First implemented run | Exit 0; **15 passed / 0 failed**, including all five defect controls. | `8470f63048b1b8bc422ef26065501bd0738e745110166c6c4ff4ba3b8bb1928c` |
| CLI research JSON | Exit 0; 84 model cells, zero violations, empty stderr. | `7dfcfaa10f21814ee9a053d9933079cfb160094d16b450800e050e9a3e78c5be` |

The observed module SHA-256 is `6b0b227a3d82a5397dae36b5da9fc61882ebcefa755ee9b60e19bf9dd48d8e1e`; test SHA-256 is `c06b2422f04ab7f25283e3fd5dfeb2ea9cd519e81e1a69c4553d7645582c3484`. The dedicated test command and `node tools/qa/r0040/inflight-research.cjs` reproduce the controls/report from the pinned historical Git blob without changing product bytes. Full-population, exact-candidate independent and hosted qualification belong to the root integration receipts; this local result supplies none of them.

## Disposition and remaining research

The previously absent **offline retained-mechanism audit and bounded mathematical comparison are now prepared and source-tested**. The broader A.3 investigation is not wholly met: physical plausibility, native in-flight behavior, naturalness and the expiry claim-frame comparison remain unestablished. The prospective 180–1150 ms range is not adopted. G-4 remains **NOT_MET** until the owner records a decision; an immediate recommendation is not that decision.

The recommendation remains to retain the currently permitted immediate withdrawal until the owner resolves G-4. If bounded completion is pursued, the next concrete work is to recover or explicitly redevelop the missing candidate with declared physical trajectories and lifetime basis, preserve its source/fixtures, and implement finite cohort retirement without new emission, renewal, invented illumination or hidden conflict with cloud/scene authority. Then qualify the exact native mechanism, opposing controls and authority/pixels on one clock. That source/prototype work is separate from resource-dependent native viewing; it cannot be relabelled as already complete or waived by the proposed human/device amendment.
