# R003C S3 engine authority and owner verification

**PROPOSED. Native browser evidence is UNMEASURED. Disposition B is PENDING OWNER SELECTION.** This repair is based on `47d8dafc467791f4dc2aa34bb7a936f045306ade`. It changes the instruments, documentation, evidence and registration. The product baseline is `004339e4741a4478c49dc963489f4ad50f3cf20d`. No physical or experiential ruling follows from a CSS observation. The owner comparison, S3-08 physical review and S3-10/S3-10G decisions remain open. [S3 contract](R003C-S3.md)

## What a settled reading establishes

| Boundary | Required evidence |
|---|---|
| Source | Node can establish entry and stylesheet bytes, digests and a recognized source binding. Unfamiliar input defers to the engine. Presentation is NEEDS-ENGINE and its evidence remains UNMEASURED until a native reading settles. [Prefilter](../../tests/r003c-fan-cascade.cjs) |
| Served subject | The loopback route hashes the response buffer and fulfills the browser request with that same buffer. A sample binds the entry and generated stylesheet SHA-256 values to the intended baseline or seeded subject. The online entry requires its linked response for a healthy binding. The offline entry binds its embedded generated style. The inert control records the matching template child and absence of a live copy. [Transport](../../tests/r003c-fan-transport.cjs) |
| Scene and phases | Admit the requested URL, route and current synthetic timetable for the scene day and live zone. Baselines and equivalent inputs exercise both entries with the natural zero and forced 0.64 publication. Observe the held font response, explicitly driven class and loader-applied class. On the forced mutation run, the held response and explicitly driven class supply the two font phases. A structural fault can preclude a font-phase or A1 reading. [Sampler](../../tests/r003c-fan-browser.cjs) |
| Masks and computed properties | Raw declaration provenance preserves the independent standard and `-webkit-` mask namespaces that CSSOM can coalesce. The browser parses each projected sheet and computes its value on the real fan with the applicable selectors, conditional rules, cascade and inherited variables. Active imports or adopted sheets without bound declaration bytes, or a live CSSOM mask rule without matching source, withhold credit. [Observer](../../tests/r003c-fan-observation.cjs) |
| Hidden and exposed geometry | B observes the generated important hide, zero fan box and the card's publication. A1 temporarily excludes the fan from that display declaration, preserves its other declarations and restores the sheet. The engine supplies used rectangles, oriented corner points, ancestor opacity and visibility, clipping and viewport intersection. The observer walks each DOM ancestor. A boxless or zero-sized visible-overflow wrapper can preserve the fan's measured geometry. Unexpected presentation inputs without a measured explanation withhold a clean result. [Observer](../../tests/r003c-fan-observation.cjs) |
| Settlement | Sampling stays provisional until the route work settles, the context is disposed and any work admitted during disposal settles. A late timeout after the last evaluation, a lost protocol reply or a context cleanup failure can invalidate the sample. Sampling and cleanup causes are retained together. Failed context disposal bars further pages on that engine. [Lifecycle](../../tests/r003c-fan-lifecycle.cjs) |

The equivalent controls include alternate mask colours, active conditional wrappers, selector lists, shorthands and longhands, absolute units, CSS calculations, inherited variables and neutral DOM wrappers. Their positive expectation is the same observed contract across all three font phases. A changed file alone establishes no semantic outcome. [Equivalent fixtures](../../tests/r003c-fan-equivalents.cjs)

For a property seed, `REALISED` requires the marked declaration on the digest-bound subject, the expected property, target, stage and specified value, engine support, and a computed value equal to the engine-normalized request. Removing the marked declaration must change that reading. The detector must then produce a permitted mismatch on the same font phase and measurement stage. The observed role must match, including the explicit cross-element case where an atmosphere `--antix` seed moves the fan's centre. A hidden-stage filter mismatch cannot detect a seed realised only in the exposed stage. Node, sheet, priority and mask-lane controls establish their specified structural or removal facts. [Campaign](../../tests/r003c-fan-mutants.cjs)

| Entry-target outcome | Meaning |
|---|---|
| DETECTED | The seed was REALISED and its assigned detector observed the change. |
| SURVIVED | The seed was REALISED and its assigned detector missed the change. |
| UNCONSTRUCTED | Construction could not produce the intended changed subject, or a settled sample could not establish the intended seed. |
| UNMEASURED | Writing, admission, sample identity, observation or settlement failed. |

## Local evidence

The focused receipts cover source facts, fixture construction, attribution and protocol failure handling. The producer gate exercises the retained 280-row scalar receipt. The camera recipe checks 34,548 projection cases across 8,637 daylight minutes and verifies the stated analytic bounds. The registration census covers the full inventory even when the runner selects its contract tests. These receipts carry no native presentation or whole-population verdict. [Producer gate](../../tests/r003c-anticrep-gate.cjs) · [Analytic recipe](../../tests/r003c-anticrep-geometry.mjs)

| Local scope | Result |
|---|---|
| Focused Node contracts | 195/195 passed. Documentation 4, syntax 4, driver 50, prefilter 99, observer 10, lifecycle 23 and transport 5 |
| Producer and analytical gates | 4/4 passed |
| Work-order document contract | 71/71 cases passed in one Node harness |
| Selected native-runner contract and census | PASS, 46 tests, `setupErrors: []` |
| Chromium, Firefox and WebKit presentation and campaigns | UNMEASURED. The available Chromium launcher exits 127 because its binary is missing. Playwright's Chromium, Firefox and WebKit executable paths are absent. |

[Local receipts and source hashes](../real-sky/evidence/R003C/engine-authority-20261201/local-verification.json)
retain the complete logs. The [test migration ledger](../real-sky/evidence/R003C/engine-authority-20261201/test-migration.json)
names all 117 previous focused tests: 43 titles are retained and 74 are replaced (65 document/CSS checks,
four syntax checks and five driver mask checks). The 152 new or replacement cases bring the focused suite to
195. The three producer-gate tests remain unchanged. The one geometry test now identifies its camera census
and analytic bounds; it no longer claims to establish CSS semantics. The previous invalid-percent transform
mutation is replaced by a valid `transform:none` override whose winning value and removal counterfactual must
be observed. The completion control visits all 1,188 entry targets with unavailable-engine test doubles;
it establishes campaign accounting, without crediting native detection.

## Native owner run

Use Bash, the exact candidate revision, a local Chrome or Chromium executable for the DevTools pipe, and a Node-resolvable Playwright installation with its Firefox and WebKit binaries. The fixture uses a local TTF. Set `R003C_CHROMIUM` or `R003C_FIXTURE_FONT` when the corresponding local resource is outside the driver's search paths. When Playwright is installed globally, make its installed module available through `NODE_PATH`. The driver serves only loopback subjects, routes the timetable and fonts, and checks the refusing proxy and Node network guard.

From the repository, set `R003C_COMMIT` to the full commit SHA of the candidate under review. The setup creates a detached disposable worktree, records the rebuilt subject identity and stops before native execution if the rebuild fails or changes the tree. The six runs keep separate complete logs outside that worktree. Each includes its own four-case baseline.

```bash
set -euo pipefail
: "${R003C_COMMIT:?Set the full candidate commit SHA}"
test "$(git rev-parse --verify "${R003C_COMMIT}^{commit}")" = "$R003C_COMMIT"
run_root="$(mktemp -d)"
git worktree add --detach "$run_root/tree" "$R003C_COMMIT"
cd "$run_root/tree"
mkdir "$run_root/logs" "$run_root/browser-scratch"
git rev-parse HEAD > "$run_root/logs/revision.txt"
python3 tools/build_native.py 2>&1 | tee "$run_root/logs/rebuild.log"
git diff --exit-code HEAD --
test -z "$(git status --porcelain --untracked-files=all)"
sha256sum GENERATED.json index.html offline.html real-sky/native-sky.css > "$run_root/logs/rebuilt.sha256"
export R003C_SCRATCH_ROOT="$run_root/browser-scratch"
failed=0
run_native() {
  local name="$1" code=0
  shift
  "$@" > "$run_root/logs/$name.log" 2>&1 || code=$?
  printf '%s\n' "$code" > "$run_root/logs/$name.exit"
  if (( code != 0 )); then failed=1; fi
}

run_native chromium-equivalents node tests/r003c-fan-browser.cjs --engine=chromium --equivalents
run_native chromium-mutants node tests/r003c-fan-browser.cjs --engine=chromium --mutants
run_native firefox-equivalents node tests/r003c-fan-browser.cjs --engine=firefox --equivalents
run_native firefox-mutants node tests/r003c-fan-browser.cjs --engine=firefox --mutants
run_native webkit-equivalents node tests/r003c-fan-browser.cjs --engine=webkit --equivalents
run_native webkit-mutants node tests/r003c-fan-browser.cjs --engine=webkit --mutants

printf 'Native run logs in %s\n' "$run_root/logs"
test "$failed" -eq 0
```

For each command retain the engine product/version, font fixture digest, entry and sheet identities, prefixed diagnostics, the single bare terminal JSON object and the command outcome. Compare the baseline identities to the rebuilt hashes. Across each engine, reconcile the following counts.

| Per-engine receipt | Complete expectation |
|---|---|
| Baseline in each command | `index.html` and `offline.html`, default and forced, all 4 PASS with 12 font-phase readings and zero failures |
| Equivalents | 31 variants, 62 entry targets, 124 scene samples, 372 font-phase readings. `passed: 124`, `failed: 0`, `unmeasured: 0` |
| Named component of full mutation run | 46 controls, 88 entry targets |
| Generated component of full mutation run | 550 controls, 1,100 entry targets |
| Full mutation total | 596 controls, 1,188 entry targets. `detected: 1188`, `survived: 0`, `unconstructed: 0`, `unmeasured: 0` |

Mark the native gate **NOT QUALIFIED** if any engine is unavailable, a command or teardown fails, a terminal receipt or required observation is missing, a subject digest differs, totals do not reconcile, any equivalent fails, or any mutation survives, is unconstructed or is unmeasured. Record each engine's observed failure or unmeasured reason. Passing all six commands qualifies only the sampled browser-instrument boundary at that revision. Playwright WebKit identifies the measured WebKit build. Safari and the physical, perceptual and owner-disposition decisions require their own evidence.
