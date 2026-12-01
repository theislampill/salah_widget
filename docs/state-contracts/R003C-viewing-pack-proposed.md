# R003C — viewing pack specification (PROPOSED)

Refs #126. **Specification only: all browser captures, panel responses and owner viewing are NOT OBSERVED.** This file neither chooses a disposition nor amends the [issue body](https://github.com/theislampill/salah_widget/issues/126). It prepares the body-required S3 comparison, with S4-V0 research as a separate decision input.

## 1. Evidence source and admission

The single campaign driver is [`tools/qa/r003c_optical_campaign.mjs`](../../tools/qa/r003c_optical_campaign.mjs). Its `--plan` output is the inventory; `--prepare`, `--diagnose`, `--run`, `--cell`, `--resume`, `--out`, `--engine` and `--dpr` select preparation/execution. This specification does not claim those modes have run.

Read `manifest.json` (schema `r003c-optical-campaign/1`), `report.json`, and the newest `cells/<cell-id>/attempts/<numeric-id>/` through the driver's shared admission routine. The cell-level `result.json` is a convenience cache only. The sealed terminal result binds `rowIds`, source/build/fixture hashes, engine/version, entry, DPR, matching, envelope, controls, observations and artifact locations. Resolve artifacts from that record, not a guessed filename. Required artifact roles below must have a bound artifact; a missing role remains NOT RUN/INCONCLUSIVE and withholds its dependent viewing claim.

The normal cell key is:

```text
s3-{site}-{date}-{hhmm}-{weather}-{mode}-{entry}-{engine}-dpr{1|2}
```

Control and withdrawal cells have explicit manifest IDs. Freeze the manifest and its digest before judgment; append attempt/result identities rather than replace an earlier failed or timed-out attempt. A timeout is NOT RUN, never an empty-image PASS. The root report maps evidence to acceptance rows; it cannot manufacture a human/owner verdict.

An admissible pair has:

- B and A1 test-build identities derived from the same exact source subject; A1 removes only the fan's generated hide via its authored builder input. Seeded alpha-1 and reset-revert builds have their own identities and never become candidates.
- Chromium, Firefox and Playwright WebKit, each at DPR 1 and 2, for both `index` and `offline` entries. WebKit is not Safari.
- A 325×530 iframe on the specified textured 400×600 host, matching scene/time/configuration/renderer phase, and a B/B repeat envelope from the same run. Expected changes remain identified outside that envelope.
- Loopback-only fixture isolation installed before navigation; zero non-loopback allowed requests, with attempted/refused requests and terminal cleanup retained. No provider or geolocation data. A privacy-reviewed evidence copy excludes local absolute paths, account names, addresses, credentials and unrelated logs.
- Current day/zone/timetable admission, healthy footer dates where a healthy contrast comparison is claimed, source/fixture digests and matched render state. A wrong-date, missing or stale timetable invalidates an ordinary natural-null pair. The separately labelled timetable-loss trace has its own valid-start/fault guards.
- Static calendar/scene control recorded separately from live timing. **Frame timing uses real advancing wall time, monotonic timestamps and rAF; never Playwright clock mocking.** Live clips do not inherit a frozen `simTime`. Record normal/reduced/fragment-override motion mode, `.fast`, computed transition duration and actual render state.

The [existing S3 contract](R003C-S3.md) supplies fixture details and records the execution commission's real-timing rule for traces. The [owner decision sheet](R003C-owner-decisions-proposed.md) carries substantive criterion ambiguities.

## 2. Exact scene and artifact inventory

Within every viewing stage, order engines Chromium → Firefox → WebKit, DPR 1 → 2, entries index → offline, sites Madinah → Florida, then local times ascending. Labels show engine/version, DPR, entry, subject, fixture and row IDs. Blinded trials are the exception: labels conceal variant/control identity until responses are frozen.

| Scene family | Exact fixture selectors | Required artifact roles |
|---|---|---|
| Core daylight | Madinah, 2026-06-21, Asia/Riyadh; Florida, 2026-09-23, America/New_York; 07:30, 15:15, 17:15 in each site | Matched full-card A1/B and B/B repeats; lower-card fan crops; sky/cloud, header, each of prayer rows 1–6 and footer crops; gate/opacity and region measurements |
| Forced | Core daylight, coherent broken cloud `simWx=2&simCloud=50`, `debugOptic=anticrep` | Label exactly **forced — diagnostic only, not the natural production intensity**; record the observed 0.64 scalar and actual appearance; no inference of natural visibility |
| Natural and nulls | Same daylight fixtures without the force; coherent broken cloud, clear-dry, and `simWx=3&simCloud=100` | Max/mean fan-region luminance in 8-bit levels; changed-pixel masks against the same-run envelope; admitted weather and timetable; clear/overcast null comparisons |
| Low Sun | Madinah, 2026-06-21, 18:45, coherent broken cloud | A1/B and repeats; observed elevation and positive natural scalar before calling it the low-Sun witness; healthy after-Maghrib footer evidence |
| Night integration | Madinah, 2026-06-21 23:00 and 2026-06-15 23:00 | Natural below-horizon null and labelled forced views, full card and star/Moon/glass crops; record actual Moon tier/phase and corresponding source subject. These address the applicable combined-tree scene checks, not a new Moon redesign |
| Withdrawal | Manifest-labelled scene supersession, weather withdrawal and no-timetable/CI-07-loss stimuli | Real-timing PNG sequence plus frame trace of inline scalar, classes, display, visibility, opacity, last-write and first affected frame; stimulus and recovery markers; intact/reverted reset control |
| Motion/preservation | Applicable day/night/wet-dry transitions in normal, reduced, and reduced + fragment `motion=full` modes | 30-second real-motion PNG sequences with timing/gaps, or the required visible-motion deltas with frame evidence; prayer/header/footer and cloud continuity remain visible. Match phases for comparisons; do not use qaState hashes as motion proof |

“Fan crop” is a viewing crop of the whole lower card (CSS x 0–325, y 380–530), with the source-derived cutoff and actually observed boundary identified in a separate annotated view. It does not replace the full-card image or redefine the metric region. The metric region and every DOM crop rectangle are recorded in the result. Use actual row/footer/header rectangles; do not omit changed pixels outside the expected fan band.

Each withdrawal sequence contains at least 2 seconds of admitted steady state and 6 seconds after the labelled stimulus, including recovery where reached; retain a longer failed/unfinished trace rather than cut it to look settled. The exposed full-motion opacity easing and immediate pending/initializing suppression are different observations. Record the literal one-frame-zero criterion separately. In the CI-07 control, establish the same valid start, fault weather reset before its write on both attempts, and compare the intact no-timetable painter with its verified reset-revert build. A non-realised seed is not a detected mutant.

Additional forced clear/overcast or fault cells in the manifest remain labelled controls. They do not establish natural weather eligibility. Extra compositor-cost measurement is conditional on choosing A; it is not a new standalone requirement for a B outcome.

## 3. Panel order and controls

A facilitator runs `--panel-pack` to prepare a new immutable `panels/<packId>/` packet and private allocation key. Protocol-qualified adverse candidate evidence is included; an instrument failure is withheld. Repeating the command creates another allocation without overwriting the earlier key. Copy the bound `responses-template.json` for responses: retain its schema, packId, manifestSha256 and packetSha256, and supply the sequential judges array. Before `--assess-panel`, the driver revalidates the current source receipts, every image, the packet/key commitment and the response binding. A newer interrupted attempt invalidates the packet's currentness. The key binds anonymous trial IDs to cell/artifact hashes, left/right orientation, identical controls and validation controls. Retain the ordering seed/key and all responses; hide the key from judges until they commit their responses. No filename, caption, trace overlay or metadata exposed during the blind stage may disclose A1/B/control identity.

| Order | What the panel sees | Required judgment / stop rule |
|---|---|---|
| P0 — instrument admission, technical reviewer | Manifest/subjects, complete diagnostics across all three engines, fixture-isolation record, matching/envelope and realised control receipts | Reject missing/mismatched subject, refused valid input, unobserved setup, failed isolation, lost failure or invalid control. Complete all bounded diagnosis controls even if an earlier engine fails; withhold only dependent claims and preserve unaffected results |
| P1 — blind natural pairs | Every admitted natural broken-cloud pair at the six core site/time fixtures and the low-Sun fixture, across engines/DPRs/entries; anonymous full-card and fan crop | Record same/different/uncertain, location and nature of difference, confidence and any legibility or artifact concern before revealing identity. Measurements do not tell the judge what to see |
| P1 controls — mixed into the same frozen order | For every engine/DPR/entry stratum: one byte-identical B-image pair and one B-versus-realised-alpha-1 positive-control pair at the canonical admitted Madinah 07:30 broken-cloud scene. The alpha-1 control preserves the gradient's transparent troughs | Identical pairs must not yield a claimed difference; positive control must be detected. Failure leaves that judge/stratum's perceptibility claim unqualified. Retain the response; do not discard and silently replace a judge |
| P2 — reveal and natural/null review | Allocation revealed after P1 responses; A1/B/B-repeat full cards, lower fan crops, all clear/overcast nulls and low-Sun exhibits; per-cell max/mean changes and envelope | Judge actual natural appearance and attribute changes. An A1-imperceptible finding requires qualified controls and ≤1 level everywhere in the required natural evidence; it is not inferred from the source alpha estimate |
| P3 — diagnostic geometry | Core forced A1/B pairs, visible corner-Sun position and physical-antisolar/CSS-convergence overlays kept separate from the original images | Separate physical fidelity from experiential fidelity. Record whether the fan is a credible cue, arbitrary fan, false-dawn-like or intrusive; forced intensity never becomes the production appearance |
| P4 — interference | Each core/low-Sun full card plus sky, cloud/rain band, rows 1–6, header and healthy footer crops; local text/background contrast values; technical control receipt | Apply 4.5:1, or no reduction below B where B already falls below 4.5:1. Check glass, footer and information hierarchy. Synthetic opacity-1 contrast validation is a control, not a candidate |
| P5 — transitions and preservation | All three withdrawal classes with intact/revert-control records; normal/reduced/override clips; applicable night and wet/dry preservation sheets | Record scalar outcome, visible suppression, easing, discontinuities, flashes, cloud continuity and UI readability separately. Keep a literal S3-07 failure as FAIL; owner interpretation is a different field |
| P6 — synthesis | The complete results, physical ruling, all adverse findings and residual approximations | At least five skeptic judgments and a B regression judgment, each tied to actual exposure. Live preview driving is sequential. State which claims are PASS, FAIL, INCONCLUSIVE or awaiting OWNER; do not average a failure into an aesthetic score |

P1 controls are panel/technical validation material. **The alpha-1 images are excluded from the owner's candidate exhibits.** The owner receives their validation result and limitation, not an exaggerated fan presented as a product option. If controls fail, stop the dependent perceptibility conclusion; finish unaffected required observations. A decisive adverse result can be presented promptly, but it does not silently waive unfinished filed rows.

## 4. Owner order, shared sitting and verdict form

Group the owner's packet in this order:

1. **Readiness card:** exact subject, unobserved/missing cells, control outcomes, retained failures and physical-review status. No owner decision is requested as if the incomplete pack had passed.
2. **Natural appearance:** admitted P2 contact sheets with every required cell available, then the largest measured natural difference and the lowest-contrast row as indexed examples. Show unchanged B and low-Sun context before forced images.
3. **Diagnostic geometry:** P3 forced pairs with the mandatory warning; physical-projection-versus-CSS comparison and the S3-08 gate/convention ruling. Never show alpha-1 as an exhibit.
4. **Interference and transitions:** P4 crops/contrast, P5 real-timing clips and the literal S3-07 result/control. Keep variable state, visibility and easing distinct.
5. **Judgments and choices:** the ≥5-judge panel/B-regression record; [OD-1/2/3](R003C-owner-decisions-proposed.md); then the independently reviewed S4-R research and proposed V0 documentation. S4-V0 adds no candidate visual-approval gate.
6. **Exact-head follow-up:** final reviewed documents/registry proposal and applicable delivery/closure authority after the evidence-dependent choices are recorded.

This sitting can share the day/twilight/night and motion sheets with other sky orders when the source subject, fixture and applicable evidence are identical. Keep R003C's choices and row results separate; sharing a clip does not transfer another order's acceptance.

Every reviewer record contains: reviewer role and actual identity/context; human/model classification; independent relationship to the implementation; exact packet/subject hashes; cells actually viewed, omitted or inaccessible; blind responses before reveal; **physical-fidelity verdict**, **experiential-fidelity verdict**, their combined-scene reasoning; contrast/perceptibility/transition findings; failures and residual approximations; recommended disposition and its evidence limits. Missing viewing is NOT OBSERVED, not assent.

**Current record:** `NOT_OBSERVED:campaign_run`, `NOT_OBSERVED:panel_records`, `NOT_OBSERVED:owner_viewing`. Offline preparation and a clean code assessment cannot fill these fields.
