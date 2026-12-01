# DRAFT — Continuous twilight chroma limiting

**Provisional key:** `twilight-chroma-seam-20261130`. **Proposed destination:** a bounded amendment to R0034 (#101). This key allocates no R-number or amendment number. Nothing in this document files, reopens, accepts or closes an issue.

## 1. Current record and next action

- **Subject:** `theislampill/salah_widget`, baseline `004339e4741a4478c49dc963489f4ad50f3cf20d`. The current finding concerns `real-sky/native-preview.mjs:227–238`, shared by preview and refined presentation.
- **State:** complete unfiled draft with reproduced diagnosis and isolated diagnostic A/B/C implementation. Production repair/width selection, browser qualification and owner acceptance remain pending. The diagnostic Draft PR is not a selected product fix.
- **Existing owner:** R0034 and registry ISM-SKY-033/037 already carry atmospheric display and final presentation responsibility. R0034-A1's accepted daytime lattice repair remains valid at its original scope. This new twilight observation neither overturns that acceptance nor silently amends its criteria. A separate order requires an owner routing decision explaining what the amendment route would lose.
- **Current authority:** the owner's Thread 2 commission permits source analysis, numerical reproduction, this draft and code only on `pro/twilight-chroma-seam-20261130` as a Draft PR. It forbids main pushes, issue filing and issue comments. No selected visual repair, core modification, merge or deployment is authorized by this draft.
- **Next action:** review the completed [A/B/C numerical comparisons](COMPARISON-RESULTS.md), retain every TC2 failure, and acquire the owner-machine browser evidence before any treatment selection. No tested setting meets all four numerical rows. Browser acquisition requires functioning Chromium, Firefox and WebKit; the historical attempt failed before page creation and this continuation ran no browser.
- **Acceptance:** an independent technical reviewer judges the exact candidate and instruments. The project owner `theislampill` decides visible colour changes and final product acceptance. A model review is not a human visual judgment.

## 2. Problem, evidence and intended result

Let solar RGB be `s=(R,G,B)`, `Y=0.2126R+0.7152G+0.0722B`, and let reference `w` have luminance one. Main leaves `s` unchanged when `R*wB <= B*wR`, but otherwise applies `s + beta*(Y*w-s)`. The scalar red/blue equality does not imply `s=Y*w`. Consequently the right-hand correction at the boundary is generally nonzero, although the left-hand correction is zero.

| Evidence | Exact subject and acquisition | Established result | Limit |
|---|---|---|---|
| Source and one-sided mathematics | Pinned baseline, native-preview lines 227–238; `README.md` in this directory | Nonzero RGB jump at the red/blue gate; correction preserves luminance | Does not establish final browser visibility |
| Fourteen atmosphere rasters | Node v24.22.3; `numerical/results.json`, `run.log`, 42 lossless PNGs; seven elevations on each of 24×40 and 41×67 cells | At Sun −4…−8°, actual crossing-adjacent maxima 5…10 codes in this fixture; inferred largest jump 9.017 codes at −5° | One site/date; refined atmosphere excludes catalogue, registered diffuse and foreground |
| Five four-second numerical steps | Same source, UTC +4000 ms, −4…−8° | Gate-changing pixels move by maxima 6, 10, 7, 8, 5 codes; limiter-disabled control ≤1 at those same pixels | Two numerical samples per elevation, not a browser publication or 60-second clip |
| Browser attempt | `browser/setup.json` | Launch failed, binary absent; no page created | All browser geometry, glass visibility and motion claims INCOMPLETE |

The reproduced magnitude does not establish the report's universal 6–15-code range or the word "every." At −3° this fixture has no threshold contour; at −9° a smaller 1.435-code inferred jump remains. Interpolated contour positions and branch limits are distinguished from actual integer adjacent-pixel measurements in the JSON schema.

**Outcome:** remove the limiter's finite boundary jump in every consumer while retaining credible twilight colours, solar/non-solar ownership, scene continuity and the fixed interface. Native pixels and owner judgment must establish the result; hiding the seam behind glass, blur, dither or fewer refreshes is insufficient.

## 3. Subject, scope and constraints

**Included:** the authored chroma operator in `real-sky/native-preview.mjs`; its first-paint, ordinary preview and refined consumers; focused tests; generated consumers rebuilt through `tools/build_native.py`; evidence, current contract and proposed registry explanations. Preserve both sampling lattices and distinguish them in results.

**Excluded:** ozone/multiple-scattering research; scientific parameters; copied `real-sky/core` and `vendor/real-sky`; spectral-fallback repair near −14.884°; exposure/white-balance/solar-shoulder redesign; encoder/dithering changes; sky-camera changes; clock, weather or Moon ownership; scheduler/crossfade redesign; card glass, typography, dimensions or layout. Secondary findings in `OTHER-BOUNDARIES.md` are findings only and do not acquire repair authority here.

**Constraints:** AGENTS atmospheric coherence and perceptual fidelity, gates A/B/F, reduced-motion truth and all forbidden regressions govern. Keep 325×530 card geometry, header/footer, glass, prayer hierarchy, privacy and weather truth. Preserve raw physical fields, unchanged non-solar components, original exposure ownership and currentness fences. No hand-edited generated bundle or copied core. Any unavoidable scope expansion stops the dependent repair pending an explicit decision; unrelated preparation may continue.

## 4. Approaches and rationale

Use normalized excess `q=(R-KB)/Y`, `K=wR/wB`, with zero-solar input handled as identity. Existing angular/altitude weight `beta` remains unchanged. Let `h=smoothstep(clamp(q/delta,0,1))`; positive width `delta` is a declared display-policy parameter, not a measured physical constant.

| Option | Continuous rule and benefit | Effect on existing limited colours / cost / risk |
|---|---|---|
| A: ramp old correction | `s + beta*h*(Y*w-s)` for q>0; identity otherwise. Correction tends to zero with zero first derivative. | Exact legacy result for q≥delta; weaker limiting inside transition. Constant per-pixel arithmetic, no history. Narrow ramp can remain visibly steep; wide ramp can reintroduce amber colour. |
| B: chroma projection | Set `d=max(0,R-KB)`, `D=.2126K+.0722`; `P=(R-.0722*d/D, G, B+.2126*d/D)`. Present `s+beta*(P-s)`. | Preserves Y, nonnegativity and G; full P lies on the allowed boundary. Alters deep-limited colours because legacy green attraction disappears. Cheap constant arithmetic; broader owner colour review. beta<1 is partial limiting, not a strict projection into the fixed half-space. |
| C: projection joined to legacy target | `s + beta*((1-h)*P + h*Y*w - s)` for q>0; identity otherwise. | Zero correction at boundary, exact legacy result for q≥delta; same red/blue-excess attenuation as legacy throughout. Slightly more arithmetic; no new pass/cache. C0 at the entry, possible derivative kink and narrow-ramp hue gradient. |

**Recommendation, not selection:** show C at δ=0.1 first as a colour comparison because it retains the existing red/blue policy and the fully limited colours while changing fewer pixels. [COLOUR-CONSEQUENCES.md](COLOUR-CONSEQUENCES.md) records the measured shifts and limits; C still fails TC2, so this is not a recommendation to adopt it. Compare A if C's derivative kink is visible; B is the parameter-free alternative if the owner prefers its colour behaviour. Removing the limiter is retained solely as a causal control: the source's amber-pool suppression objective still needs a deliberate replacement. No-change can be an owner deferral, not a claim that the demonstrated discontinuity disappeared.

## 5. Governing information and source access

| Role | Governing content and source | Access / consequence of change |
|---|---|---|
| Current coordination | This dated unfiled draft and current owner commission | Draft PR/chat; does not supersede any filed order |
| Technical requirements | Pinned `AGENTS.md`; `docs/real-sky/INTEGRATION.md`; `docs/state-contracts/R0034-A1.md`; registry SKY-033/037 | Read from pinned Git; preserve accepted earlier scope and update only affected claims after source drift |
| Execution | Authored native-preview and shared consumers; `tools/build_native.py`, `GENERATED.json`; diagnostic below | One build per disposable tree; source and generated consumer must agree |
| Measurement | Cases TC1–TC5 below; `numerical/results.json` and independently derived equation | Missing actual consumer or failed setup means INCOMPLETE, never PASS |
| Host capability | Exact engine/platform/scale/filter checks and `browser/setup.json` | Existing failed launch cannot satisfy any browser row |

Baseline reproduction: `node tools/cp9/measure_twilight_chroma_seam.mjs <fresh-output-dir>`. This emits measurements, not a product PASS. It imports the actual source; asserts every traced output channel is identical to uninstrumented output; disables only the limiter in the causal arm. Its map is scoped to Sun −3…−9° where the night blend has strength 1. Do not apply that simplification to deep-night qualification.

For the method, use the public `theislampill/RLGWO` package at `9aae07cb790ad61d95d543453417070c5363682d`, STANDARD blob `6dd8e37e55bada0207fae26776c002a400580af0`. It supplies the form, not project authority. Current owner instructions take precedence; disclose any material conflict rather than weakening a constraint.

## 6. Authority and open decisions

| Decision | Options and consequences | Deciding actor / release |
|---|---|---|
| Repair policy and transition width | A/C preserve fully limited output but require delta; B changes more colours without that parameter | Owner selects after concrete native-size comparisons; analyst recommendations are not acceptance |
| Visible colour change | Accept the exact before/after candidate, request adjustment, or defer | Owner; every visible colour change remains reserved, including intentional near-boundary changes |
| Record routing | Bounded R0034 amendment recommended; separate order only with distinct responsibility rationale | Owner before filing; current instruction forbids filing/comments |
| Merge/deploy/closure | Separate later acts after exact-candidate technical and visual acceptance | Owner under repository procedure; Draft PR grants none |

Local diagnostic work and isolated, non-adopted A/B/C comparisons on the named draft branch use the existing commission. They do not select a production treatment. The owner selects the exact treatment and transition width from their evidence; production implementation and acceptance follow that selection. No renewed permission is needed to read, reproduce or prepare this draft. Changing scientific core, lowering evidence requirements or treating unrun engines as passed is outside it.

The historical accepted sunset exemplar set has not been recovered in this analysis. That does not block numerical comparisons. Any claim of preserving those previously accepted appearances remains INCOMPLETE until the exact images/scenes and applicable owner acceptance are recovered, or the owner explicitly selects a new comparison set. Byte identity for q≥delta is a scoped mathematical guarantee, not proof about every previously accepted sunset.

## 7. Work units and dependencies

| Unit | Inputs and responsible action | Output and exit |
|---|---|---|
| U1: bind diagnosis | Analyst: pinned source, exact scenes, algebra and limiter-off control | Reproducible baseline evidence and truthful browser limit; completed at the bounded numerical scope |
| U2: prepare comparisons, then select | Analyst prepares isolated non-adopted A/B/C comparisons under the draft commission, declaring delta where relevant; recover the accepted sunset set before making that preservation claim | Small inspectable alternatives and per-colour differences, followed by the owner's separate exact-treatment decision |
| U3: qualify exact consumer | Implementer and independent reviewer: selected source, rebuilt consumers, TC1–TC5, working engines | Actual results with all failed/incomplete cells preserved; no copied-core edits |
| U4: decide and deliver | Owner: technical review, separate physical/experiential verdicts, native captures and clips | Exact acceptance or explicit residual; later merge/readback only when separately authorized |

Numerical review and host preparation may overlap. Shared browser state is tested sequentially. One writer owns the source/build integration. Current changes to `native-preview.mjs` or generated bundles require re-anchor and rebuild; neighbouring weather/Moon work is a shared-file coordination issue, not an automatic dependency on its research conclusions. Reuse unchanged adequate evidence; rerun only changed claims or mandatory repository gates.

## 8. Acceptance and evidence

All numerical bounds below are **proposed engineering acceptance bounds**, chosen to reject the observed multi-code jump while allowing integer quantization. They are not perceptual just-noticeable-difference claims. The owner admits them with the order before candidate qualification. The evaluator must be independent of the candidate's expected-result calculation.

**Common fixture:** 40° N, 75° W, 0 m, evening 2026-03-20, geometric Sun elevations −3, −4, −5, −6, −7, −8, −9°. Exact UTC instants are in `numerical/results.json`: 23:23:29.163, 23:28:43.159, 23:33:57.444, 23:39:12.089, 23:44:27.168, 23:49:42.754, 23:54:58.926Z. Standard camera 180°/45°/90°/0°, lp 0, visibility 20000 m, 10°C, ordinary 1×; keep the real ephemeris Moon. These are synthetic controlled scenes, not observed local weather. Test both ordinary preview 24×40 and refined atmosphere 41×67, then actual built consumers.

Each row includes a defect-specific control that must fail on pinned main. Its companion preservation requirements may correctly pass on main; do not manufacture baseline failures for geometry or unrelated healthy behaviour.

**Exact metrics.** Define k=(0.2126,0.7152,0.0722). For each positive-luminance boundary input s0, let Y0=k·s0 and construct s±=(R0±epsilon*Y0, G0∓epsilon*Y0*kR/kG, B0). This holds luminance fixed. Hold the non-solar input, white, angular/altitude weight and display exposure fixed. TC1's normalized linear difference is max-channel |F(s+)−F(s−)|/Y0, where F returns the corrected solar RGB. The encoded difference uses the unchanged production mapping on the corresponding total RGB.

For the finite checks, C is candidate output and O is the same candidate with only its chroma limiter disabled. Compute signed per-channel paired residuals before taking any maximum: Espace=(C(n)−C(p))−(O(n)−O(p)); Etime=(C(t+4000)−C(t))−(O(t+4000)−O(t)); Etier=(Cpreview−Crefined)−(Opreview−Orefined). A difference of separately computed maxima is not this measurement. TC2's spatial population is every adjacent edge straddling a baseline q=0 contour, plus every edge intersecting the candidate's declared transition region/boundaries; a shifted steep ramp must not escape the mask. Retain signed extrema and exact worst-vector witnesses in compact summaries; regenerate full signed values with the pinned instrument. The latest owner instruction forbids committing raw arrays, lossless dumps, bundles or archives and supersedes the earlier raw-value retention request. Maximum |Espace| must be ≤1 floating encoded code and ≤2 integer codes. Both bounds are independently required; the discrepancy between the floating and integer residuals from four roundings is bounded by 2 codes. The analytic TC1 limit must still pass. This finite bound rejects an arbitrarily narrow continuous ramp that merely relocates the visible edge.

| Row / subject and method | PASS requirement, including numeric bounds | Main-failing discriminator and healthy controls | Current evidence / acceptance |
|---|---|---|---|
| **TC1 — operator continuity and ownership** | At every retained boundary witness, evaluate matched colours on both sides at normalized epsilon 10⁻⁸ and 10⁻¹⁰, holding Y and non-solar share fixed. Maximum normalized linear difference ≤10⁻⁶ and floating encoded difference ≤0.01 code at both epsilons; analytic limit 0. Finite nonnegative solar output; relative Y error ≤10⁻¹²; non-solar input unchanged. | Main −6° witness tends to 8.704 codes, so fails. Zero solar and s=Yw must pass. A merely moved hard threshold must fail at its new boundary. | Main FAIL; all seven candidate settings numerical PASS. See COMPARISON-RESULTS.md / comparison/tc1.json. Independent technical review is separate from owner acceptance. |
| **TC2 — spatial output and colour preservation** | All 14 native rasters satisfy TC1 at the recovered contours and the finite Espace bounds defined above. Never use all-neighbour differences as the oracle. Report full-frame changed-pixel count, max and p95 per-channel change. At −3°, +20°, −21° and non-solar-only controls, unaffected output remains byte-identical. For A/C, q≤0 and q≥delta retain legacy output; for B, quantify its wider intentional change for owner decision. | Main −5° refined-atmosphere inferred jump 9.017 codes and its retained paired edge residual reject it; see `numerical/spatial-paired-residuals.json`. Limiter-off diagnostic removes this branch jump but is not accepted colour preservation. A blurred/dithered hard gate fails TC1 even if this crop looks smooth. | Main and every tested candidate setting numerical FAIL. All unaffected byte controls PASS. Browser built-entry qualification NOT RUN. See comparison/tc2.json; reviewer plus owner for colour. |
| **TC3 — refresh movement** | Repeat the five fixed t/t+4000 ms pairs on predeclared main gate-changing pixels. Maximum extra temporal change, after subtracting the matched limiter-disabled change, ≤2 integer codes/channel. Also retain an uncut ≥60 s actual 1× clip per engine with at least two newly admitted refined frame identities and a witnessed gate crossing; record real publication times. No extra stale frame, hidden refresh or flash. | Main changes 6/10/7/8/5 codes; same-pixel disabled control ≤1, so main fails. Frozen time, equal endpoints, changed qa hash or a clip with no new sky frame cannot pass. | Main paired residual FAIL; all seven candidate settings numerical PASS. All actual clips NOT RUN. See comparison/tc3.json; reviewer and experiential judges. |
| **TC4 — preview/refined join** | At identical accepted inputs/UTC for all seven elevations, isolate the limiter-induced part of preview/refined difference from the corresponding disabled-limiter pair. Maximum extra difference ≤2 codes/channel on the baseline gate-disagreement population. Actual handoff clip shows no new chroma edge; producer identity and 30 s currentness remain correct. | Main −5° has 9-code preview/refined differences where gate membership differs, versus at most 2 with limiter disabled; hence at least 7 attributable codes. Same-tier self-comparison is an ordinary zero control. Legitimate stellar/diffuse differences do not excuse the isolated defect. | Main FAIL; nominal/double-width A/C and B numerical PASS; half-width A/C FAIL. Actual handoff NOT RUN. See comparison/tc4.json; independent reviewer. |
| **TC5 — three-engine consumer and owner visual acceptance** | Chromium, Firefox and WebKit each satisfy TC2–TC4 through the actual rebuilt entry: 21 baseline and 21 candidate native 325×530 card stills per presented tier, paired with raw canvases, and the clips above. Card remains 325×530 CSS px at DPR 1/100% zoom; header/footer/rows/glass unchanged. Each engine meets the same TC1 limit and TC2 finite residual bounds. No visible artificial seam/refresh flash, painted dawn band/cone, grey/purple Sun or other applicable forbidden regression. Separate physical and experiential verdicts plus owner approval of every visible colour change are required. | The same main −5° raw-canvas witness must fail that engine's defect measurement. If it does not, qualify the source/tier/fixture before claiming improvement. The main panel need not show a visible seam in every engine; report "not detected" honestly while retaining raw FAIL. | All three engines INCOMPLETE here; no visual acceptance requested or inferred. Reviewer/panel and owner. |

**TC5 acquisition details:** the exact prepared owner-machine instructions and collector are in [BROWSER-RECIPE.md](BROWSER-RECIPE.md), including the full URL/UTC matrix and real-publication criteria. This continuation ran no browsers. Capture each original native-size card without enlargement or downsampling; retain lossless raw backing-store pixels and the untouched composited card, measured canvas/card/prayer-cell bounds, and lower-panel/gap crops. Test the default glass and report its actual computed properties. A separate patterned-backdrop filter-on/off control must demonstrate that the tested engine actually applies the blur/saturation; CSS declaration alone is not capability proof. A missing/ineffective glass path leaves that visibility claim INCOMPLETE. Do not change the product glass to improve the candidate result.

Clips retain display-rate frames where the recorder supports them; record actual cadence, timestamps, duplicate/dropped frames and all intervals around publication. A capture gap across the deciding transition is INCOMPLETE. Full and reduced-motion behaviour remain truthful; full-motion supplies the continuity judgment, reduced motion must not flash. Existing AGENTS skeptic-panel requirements remain, with separate attribution and one bounded review campaign rather than repeated unchanged rounds.

**Evidence binding:** save source/tree/generated-entry hashes, command and exit, Node/browser versions, OS, rendering mode/backend where observable, DPR/zoom, exact snapshot/UTC/weather/camera/exposure/tier, frame IDs, controls, PNGs, raw arrays or sufficient replay input, clip, pixel masks and written verdicts under this excluded-from-Pages evidence tree. Capture only necessary fixture data; no live credentials or private owner imagery.

**Result semantics:** an adequate contradiction is FAIL; missing engine, missing exact input, invalid recorder, unrun case or uncertain observation is INCOMPLETE. Proposed tests are not results. Numeric continuity cannot substitute for the owner's physical/experiential judgment. Preserve first failures and the old subject when criteria or candidate change.

**Repository gates after a product patch:** register new tests/instruments in `tests/regression-population.json`; run its census/runner contract; rebuild twice in a disposable complete tree; verify generated parity and V1; run the affected registered population and the project's exact ledger. Quote the runner's actual verdict string. The diagnostic-only PR does not pretend these future product gates ran. No new failure or silent expected-failure waiver is permitted.

## 9. Risks, stops and recovery

- Stop candidate acceptance if source/scene identity drifts, the detector measures ordinary sky gradients, a healthy control fails, the browser lacks real glass composition, or a recording misses the transition. Preserve evidence; repair only the affected instrument or setup.
- Stop the repair if it requires core/vendor, exposure, glass, geometry, weather/clock authority or scheduler changes. Present the smallest justified scope decision to the owner; keep separate findings separate.
- Reject a continuous but excessively narrow ramp that still breaches TC3/TC4, or a broad repair that creates an amber pool, drains accepted sunset colour or breaks gates A/B/F. The owner chooses changed colour, never an automatic numeric score.
- Local rollback restores the authored source and regenerated consumers together, updates the draft's current-candidate statement, preserves historical failed receipts and reruns affected identity/continuity checks. It deliberately restores the known main seam; do not call that a fix. No live deployment has occurred, so no production rollback is authorized or needed here.
- If an authorized draft-branch/PR write has an uncertain response, inspect the actual branch/PR before retrying. Never duplicate a PR or move main to reconcile uncertainty.

## 10. Amendment history and PROPOSED registry rows

This is revision 1 of an unfiled proposal. R0034's original obligations and R0034-A1's accepted daylight lattice result remain intact. Before filing later, verify live ownership and preserve historical bodies/receipts; this document is a draft, not a second governing issue.

| Registry entry | PROPOSED explicit regimes / eliminated assumption | Proposed invariant and evidence |
|---|---|---|
| **ISM-SKY-033 — PROPOSED** | Inactive; zero-solar; allowed q<0; boundary q=0; limited q>0; transition 0<q<delta if selected. Eliminate the implicit assumption that red/blue equality means equality of the whole RGB vector. This remains a stateless colour operator, not a new lifecycle machine. | Zero correction at boundary; finite nonnegative solar output; declared Y preservation; unchanged non-solar ownership. TC1/TC2; retain current D/I/V until verified. |
| **ISM-SKY-037 — PROPOSED** | Explicitly distinguish intrinsic pre-encode seam, integer quantization, resampling/glass visibility, same-tier refresh, and preview/refined replacement. Four-second request scheduling does not imply four-second visible publication. | Exact frame/UTC/tier binding; TC3/TC4/TC5 and actual glass capability. No promotion of Node evidence to browser or human evidence. |
| **ISM-SKY-023 — PROPOSED** | Expected one-code quantization is distinct from a multi-code discontinuity introduced before encoding. | Existing exact encoder stays unchanged; TC1/TC2 diagnose the producer. Optional explanatory cross-reference, no new machine/count/status. |

These rows propose text only; they do not mutate the canonical registry or allocate IDs. Once admitted and verified, the responsible maintainer records the exact contract/evidence links in the existing entries.

## 11. Delivery, residuals and closure

**Current delivery:** this complete draft, opt-in diagnostic comparison code and isolation tests, four compact numerical rows and ten four-panel PNGs, retained baseline data, secondary findings and historical setup failure, on the named Draft PR. No production repair is selected and no issue is filed.

**Remaining duties:** owner selection of visible colour behaviour; an appointed implementer's exact candidate; resolution of the retained TC2 failures, remaining actual-consumer TC3–TC5 evidence; functioning three-engine host; independent technical/visual reviews; owner acceptance. No successor appointment or duty transfer is invented by listing these roles.

**Closure of a future repair:** every admitted row must pass on the exact candidate, or have a specifically authorized disposition that preserves the original missing/failing result. Any later merge, deployed-byte readback and issue closure follow their separate repository grants. Draft PR creation, a successful Node exit and a pleasing raw raster do not close the defect.

**Next engineering action:** review nominal C first as a bounded colour comparison, alongside A/B and width sensitivity, without adopting it. Every tested setting fails TC2. Use the owner-machine recipe for native/glass/refresh evidence; any subsequent ramp, sampling or criterion change needs an explicit justified scope decision. No scientific-core repair is included.

## 12. Separate later-twilight finding

[SPECTRAL-FALLBACK.md](SPECTRAL-FALLBACK.md) is a short separate, unfiled draft section for the excess-spectrum fallback near Sun −14.8836°. It records the signed Node output effect, spatial extent, cadence, model-support duration and consumer limits. Scientific-core changes require separate owner authority; this diagnostic branch makes none. Its measurements do not enlarge the scope or acceptance of the chroma-limiter candidates.

---

Form attribution: theislampill / RLGWO, public package at 9aae07cb790ad61d95d543453417070c5363682d, Waqf-DPL Level 1 — Isnad, Arabic draft 2026-08-31; authoritative terms: https://waqftech.org/license/drafts/draft-2026-08-31. This attribution supplies no endorsement or project authority.
