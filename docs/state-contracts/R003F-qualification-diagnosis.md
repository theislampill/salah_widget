# R003F qualification failure: diagnosis and bounded test correction

**Status: historical qualification FAIL retained; current whole-population qualification pending.**
Refs #140. This record concerns the source qualification failure and the inherited
Moon presenter inventory. It grants no scope amendment, visual acceptance, waiver,
merge authority or closure. The new work is tests and documentation only.

## 1. Exact evidence and subjects

The received artifact belongs to [run 46300135521, attempt 1](https://github.com/theislampill/salah_widget/actions/runs/46300135521),
artifact `15326596441`. Its ZIP SHA-256 is
`5137e79aef72e19b05d20d84723d1f4fbbfb4d0c0a0ed94b1bed2053500ff35b`.

| Subject | Recorded identity |
|---|---|
| Actual hosted activation | `eb1651f5901204bf60568347d8305178b7d04954` |
| Actual hosted tree | `12b6e2f5ea240e610b163055d6c3614bc378a323` |
| Actual hosted ref/event | `refs/heads/pro/successor-r003f-20261129`, `push` |
| PR 169 head / closure branch parent | `2bdc6f231f7d6afefb4e8e60eb3aa4235121a75a` |
| Parent tree | `2bdf9012407f57369453f70d36dbd3adde4f05e8d69` |
| Re-anchored main comparator | `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3` |

The hosted result is not an execution receipt for the later parent. However,
`git diff --name-status` from the activation to that parent lists only
`.github/workflows/qualification.yml`, `docs/state-contracts/R002A.md` and
`tests/test_r002a_qualification.py`. The failed test and its subjects are unchanged:

| File, identical at activation and parent | SHA-256 |
|---|---|
| `moon/src/moon-detail.mjs` | `721a654f8386a730679fcdb84dd86f67a777cd739725a4040e212a5f3ea212c2` |
| `moon/src/moon-native.mjs` | `f952d237d5a23366f8d44510e11727a5ad493f865150f6b91a1620b22b2cb518` |
| `tests/r0041-presenter-census.test.cjs` before this correction | `3a9e8e099eb3ee7f209b87423e5ef85d836e764bf51d66667b811a67a0fa5637` |
| `tests/regression-population.json` | `407cfa49ed0692ed09014b966a9933cca2b3c8b97f640b0bc96759aa92e7f037` |
| `tools/cp9/run_native_regressions.py` | `f9d1e2763716b380ba7498c549bcb3a7a853f58fc225ec124f41c98575ecebdc` |

Thus `2bdc6f23` does not repair the observed census failure. This conclusion is
also supported by the fresh before-correction reproduction in section 4.

## 2. What failed, and what did not

The artifact's `suites/suites.json` records runner exit `1`, runner verdict `FAIL`
and overall status `FAIL`. `suites/runner/results.json` records all 89 planned
commands: **84 PASS, four PASS_WITH_DECLARED_FAILURES, one FAIL**. J2 is FAIL
(57 commands); J3 is DECLARED (32 commands). The ten declarations remain ten:
four expected failing cases and six declared unexecuted cases. None is relabelled
or removed by this correction.

The sole unexpected case is:

> R41-CENSUS: every Moon visibility/occlusion writer is reviewed and routed through the one presenter

It is in `tests/r0041-presenter-census.test.cjs`, original line 27, within the
registered `native-test-glob` command. That command used `node --test
--test-reporter=tap --test-concurrency=1` followed by its complete registered
file population; its exact expanded argv remains in `results.json`. It exited
`1` after 251.4447 seconds. Its TAP totals are **1,770 tests, 1,765 pass, one
fail, four TODO**, with no cancellation or skipped test.

The assertion compares `moon/src/moon-detail.mjs` visibility matches: **actual 5,
reviewed 4**. The complete message and stack occur in
`suites/runner/native-test-glob.log`, lines 8850–8914. The next external-host
ownership census test passes. There are no setup errors, missing accepted-history
objects or command timeouts in the reported failure; `sourceUnchanged` is true.
The hosted environment is Linux, Python 3.11.18 and Node v24.14.0.

| Retained artifact member | SHA-256 |
|---|---|
| `suites/suites.json` | `58de68ea90b8a69293a21512aac9372f7c856459f4544049c944b0518600483a` |
| `suites/runner/results.json` | `77d2122d1ef3789ce354bcb8ca032c3880b4e6c2bb2186eccc9a456e2419e9c7` |
| `suites/runner/native-test-glob.log` | `109b05887d0fc741c787ff9fd84aa461b3023b48f1d6c3daec4c3939d9cf5b28` |

## 3. Cause and ownership

The inherited ownership implementation adds a hide in `removeComposition`.
The original census deliberately also matches the visibility state read, so its
five matches are **four visibility-setting sites plus one read**, not five writes.
The complete inventory at the parent is:

| Parent line in `moon/src/moon-detail.mjs` | Site | Source owner |
|---|---|---|
| 48 | Initial `visibility:'hidden'` | Canvas construction |
| 73 | `cv.style.visibility='hidden'` | Global `clear`, through `lifecycleEffect` |
| 101 | `cv.style.visibility='hidden'` | Exact-owned `removeComposition`, through `controlled` and `visibleEffect` |
| 319 | `visibility:'visible'` | The style set published by the selected or legacy composition writer |
| 357 | `cv.style.visibility==='visible'` | Read-only state observation; retained by the original census pattern |

The additional site is line 101. The source captures the active output and the
selection's attempt, refuses a different active output, and retains the
`!enteredEffect`, output-identity and attempt-identity guard. The hide is inside
the captured control callback. `withdrawComposition` selects the `withdraw`
capability; retirement to an explicit null successor selects `write`. The runtime
handle in `moon/src/moon-native.mjs` delegates these operations to its owned detail.
The existing O03–O27 behavioral cases exercise cleanup, successor preservation,
reentry, failure and lifecycle effects in `moon/tests/r003f-composition.test.cjs`.

**Local cause:** the reviewed source inventory was not updated when this new
owned-removal site was introduced. The census correctly stopped qualification.
The later R002A workflow/assertion restoration did not address that omission.

**Systemic disposition:** the inherited PR 169 ownership changes and this
luminance-only order have different acceptance owners. A corrected inventory
does not bring those product changes into R003F scope. The owner decision sheet
must assign them to their actual owner or explicitly amend scope. Source receipts
for the composition work do not establish R003F brightness, pixel, browser or
human acceptance. No evidence here establishes a repeated third occurrence of
this particular census defect.

## 4. Correction and observed controls

Only the inherited `moon-detail.mjs` inventory entry changes from four to five.
All other file and pattern counts remain fixed. The new assertions partition all
five matches among the named source owners above and check the exact-owned guard
around the added hide. A sixth writer is rejected. Replacing the hide with an
unguarded direct write is rejected even though the total stays five. These
controls prevent the count adjustment from admitting an unexplained writer.

The original regex includes the state read; this correction preserves that
definition rather than silently changing the census population. The external-host
single-presenter checks are retained unchanged. The instrument path was already
registered, so no new instrument or population entry is introduced here.

Observed locally on Linux with Node v24.22.3:

| Command / subject | Observed result |
|---|---|
| `node --test --test-reporter=tap tests/r0041-presenter-census.test.cjs` at exact parent, before correction | Exit 1; two tests: one pass, one fail; exact 5-versus-4 census failure |
| Same command after this correction | Exit 0; four tests: four pass; zero fail, cancellation, skip or TODO; added-writer and unguarded same-count seeds rejected |
| `node --test --test-reporter=tap moon/tests/r003f-composition.test.cjs moon/tests/r003f-compose-transport.test.cjs` | Exit 0; 97 tests: 97 pass; zero fail, cancellation, skip or TODO; 230.395 seconds |
| Full registered population on the completed closure candidate | `PENDING_EXACT_CANDIDATE_POPULATION` |
| Hosted gate and clean independent assessment of the completed candidate | `PENDING_HOSTED_GATE_AND_INDEPENDENT_ASSESSMENT` |

This diagnosis performed no browser or Windows execution. The historical hosted
FAIL remains FAIL. Passing this corrected source census alone supplies no whole
population, physical or experiential acceptance.

## 5. Phase-0 instrument intake: established facts and limits

The owner reports an independent rejection with eight blockers for
`claude/r003f-phase0-tools-20261130` at
`fa98a59825353f4378445f5c6125588cf948a7bd`. The original review body was not obtained
from the permitted repository-file and PR-metadata reads. No issue comment history
was read. The following are fresh, bounded source findings, **not a claimed
transcription or complete reconstruction of those eight blockers**.

The exact phase-0 files were read through GitHub. They form a separate family
(`r003f_run.cjs`, `r003f_variants.cjs`, `r003f_metrics.cjs`, `r003f_verdict.cjs`,
and related modules) from PR 169's capture and Python metric family. In
particular, `tools/qa/r003f_gain.cjs` names different implementations on the two
subjects. They must not be overlaid without an explicit reconciliation.

| Fresh finding at exact `fa98a598` | Evidence / consequence | Necessary countermeasure |
|---|---|---|
| A nonpositive reference-above-G0 admits overlapping apertures | `r003f_metrics.cjs:masks` has no positive-p95 or disjointness guard. A 10×10 flat RGB-80 reference with G0 equal to decoded RGB-80, centre (5,5), R=4.5 returns p95=0, 52 lit pixels, 52 dark pixels and 52 overlapping pixels, without rejection. Reproduced with the exact pure function. | Require finite positive reference contrast and disjoint admitted masks before dependent measurements receive credit; retain rejected registration and its reason. |
| Additional terminator crossings disappear | `terminatorCrossings` stops at the first crossing of each row; `rows.literal` maps only one x per y. With reference `[0,0,0,255,255,255,255,255,255]`, candidate `[0,0,0,255,255,0,255,0,255]`, lit indices `[4,6,8]`, dark `[0,1,2]` and centre (4.5,0.5), R=5, the candidate has five threshold crossings. Both functions return only x=3. The exact `OUTCOME.inv5` then returns PASS with mean=0, max=0 and no missing sample. | Account for every crossing and unmatched crossing in both populations; add a behavioral seed whose first crossing agrees but later crossings differ. |
| The claimed sense-swapped gain control is not a swapped producer experiment | `r003f_gain.cjs` renders the requested sense, then calls `verifySense` on that same result with the opposite expected Boolean, and sets `controls.senseSwapped=true`. This proves a metadata comparator rejects a contradictory expectation; it does not prove rejection of an actual wrong-sense producer result. | Render or inject the wrong sense at the kernel-call boundary and require the physical orientation/surface assertion to reject it against the unchanged requested row. |

Two reconciliation facts must also be retained. Phase 0's B2 transform already
uses the real `.057` ceiling (`ceiling*(.057/.020)/total`); the older family's B2
must not receive that credit by association. Its B4 transform and oracle both
select `floor(.995*(N-1))`. The single adopted route must name one percentile
population and convention and test its boundary cases independently.

The phase-0 contract is marked **PROPOSED** and describes judging F-INV-4 and
F-INV-5 through proposed 4c/5c criteria while retaining the literal values beside
them. This intake establishes no owner approval of that substitution. Literal
requirements remain controlling unless an actual owner amendment is received.

**Escalation recommendation and evidence obligation:** retain the failed hosted
receipt; finish the consolidated measurement/adjudication route with the defects
above rejected; receive one clean independent assessment of the exact final
candidate and run its local and hosted gates. Assign the inherited ownership
changes explicitly on the owner decision sheet. The absent original eight-blocker
review and all unobserved browser/human values remain named evidence gaps.
