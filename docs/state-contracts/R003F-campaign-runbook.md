# R003F — Windows native campaigns

**Prepared workflow; native observations are NOT RUN in the Linux preparation session. Refs #140.**
Use a successor commit only after its exact local/hosted gates and independent
assessment qualify it. The initial local candidate `54b98495` received NEEDS
REVISION and is not that qualified subject. This document specifies later Windows execution; it does not report a browser
run, owner choice or issue closure. The [contract](R003F.md),
[owner decision sheet](R003F-owner-decisions-proposed.md) and
[viewing specification](R003F-viewing-pack.md) remain controlling.

**Current blocker:** the full campaign is not yet ready to discharge F-OUT-3.
The Windows WebKit route lacks supported observed GPU-raster state. Instrument
work or the owner's explicit protocol disposition in the
[raster readback proposal](R003F-raster-readback-proposed.md) is required before
the full three-engine causal comparison can qualify. A run cannot manufacture
that missing capability from a requested flag.

## 1. One entry point, two evidence stages

The single registered entry point is `tools/qa/r003f_campaign.cjs`.
`--campaign phase1` acquires the B0 baseline and causal controls;
`--campaign p1` acquires the equal eight-variant population. The same canonical
variants and metric/adjudication implementation serve both. The historical
capture and phase-0 commands are not alternative current acceptance routes.

Run the small three-engine `--diagnose` first. It runs hidden-sky, strap and
buckle controls in Chromium, Firefox and WebKit even if an earlier engine fails.
It reports a consolidated result. This diagnoses acquisition/control readiness;
it neither completes Phase 1 nor satisfies G-F0. A failure should be reported
with its earliest actionable cause before more expensive work is added around it.

A full Phase 1 starts with the causal cohorts before the baseline matrix.
The cohorts share same-session B0 observations across arms, while retaining each
filed pair, treatment, repeat and candidate observation. If F-OUT-2/3 is failed
or unresolved, Phase 1 is useful decisive evidence on its own. The P1 command
requires the exact Phase 1 aggregate receipt with `phase1Ready: true`, matching
subject and instrument hashes. Do not edit that flag or reuse a receipt for a
changed subject.

G-F0 still requires B0, B1c, B4 and B6, each without and with T. A favourable B0
subset reduces later implementation cost; it is not permission to skip the
other seven arms. Candidate failures are retained, including protected-byte D1
failures for T. `--continue-after-failures` can collect the remainder of the
required population when it is appropriate to continue measurement. It cannot
make a failed row pass or bypass Phase 1's prerequisite.

## 2. Exact cells and runtime conditions

`--list` is the executable population, not an approximate checklist. The plan
records every cell ID, engine, DPR, tier, scene, arm, acceptance-row IDs, control
and timeout. Keep its exact JSON beside the run's binding.

| Dimension | Filed/current campaign population |
|---|---|
| Engines | Playwright Chromium, Firefox, WebKit; record actual versions. **WebKit is not Safari.** |
| Card / scale | 325×530 CSS px, DPR 1 and 2 where filed; full-card image dimensions are checked. Record Windows display scale and headed/headless mode. |
| Clear phases | 0.01, 0.04, 0.08, 0.15, 0.314, 0.5, 0.75, 0.85, 0.99; both senses; initial and refined; all 3E × both DPRs. |
| Fixed static scene | Orlando 28.54, −81.38; method 2, America/New_York; seed 1; 2026-11-15T09:42:00Z; calendar altitude −20°. Owner scene has no Moon overrides. |
| Weather | Partly cloudy 2/50%, overcast 3/100%, fog 45, haze 0/5,000m/90% RH, late twilight at 2026-11-15T11:05:00Z, deep night; f=0.314, 0.85 waning, 0.99; 3E × both tiers at DPR1. Actual admitted weather and raw cloud RGBA are recorded. |
| Static horizon | f=0.08, 0.314, 0.5 waning, 0.85 waning, 0.99; altitudes −30, −6, −4, −3, −2.05, −2, −1.95, −1.5, −1, −0.5, 0, 1, 2, 3, 4, 6, 10; 3E, DPR1, refined. The two extra altitudes are the filed DB2 probes. |
| Strap cohorts | Partly-cloudy gibbous and clear full; shipped, maximum-width weather text, filters removed, Moon moved 60px, both hour-angle extremes; ten paired repeats; 3E × both DPRs. |
| Buckle cohorts | Gibbous, thin, full and real owner scene; ≥20 paired B0/B0 and B0/candidate observations; default and requested disabled GPU raster modes; 3E × both DPRs; no-op header-style discriminator retained. |
| Moonrise motion | f≈0.314 and ≈0.99 real ephemerides, starting 2026-11-03T05:42:00Z and 2026-11-26T23:56:00Z; Chromium plus Firefox; DPR1; OS reduced motion off/on; 50 real-time samples at 1fps with native clock rate60, clip and actual geometry-minute identifiers. |
| Regression motion | Three engines/both DPRs, ordinary native clock rate1; full, OS reduced motion and reduced-motion plus `motion=full`; clips and actual pixel deltas, never a QA hash substituted for motion. |
| Negative controls | Literal B2 .057, removed cap, per-pixel floor, terminator gamma, shifted/step/reverse blend, forced light, coverage leak, limb-only pixels, worker-only B4, refined sky red-channel +1 code, and an actual continued-request routing fault contained by a refusing loopback proxy; skipped-frame controls act on bound captured evidence. |

Static P1 uses `page.clock.setFixedTime` before navigation. Native motion uses
the widget's public native clock with real rAF/wall timing; **no Playwright clock
mocking is used for frame timing**. At each sampled geometry minute the actual
physical reference and G0 are captured in the same isolated context. A missed,
duplicate or crossed minute stays in the record. It is not removed to make a
smoother series. A replay is not the original frame and retains its own identity.

Each refined readiness check is bounded at 150s, requires the actual
`refined-terrain` / `empirical-adaptive` state and composed/ready classes, then
waits 2.5s. Initial V5 is captured and retained separately. Initial-only after a
refinement timeout means the refined obligation is NOT_RUN. The reference
profile is a worker/refined observation even when the candidate is initial;
substituting an initial physical reference would refuse the supported protocol.

The catch-all isolation route is installed before any page. Prayer requests use
the repository's re-dated ordinary fixture; weather uses the admitted in-page
shim. Every other non-loopback request is aborted and logged; zero allowed
requests and complete settled lifetime proof are required for ordinary captures.
The deliberately seeded F-NET control changes the installed catch-all's
classifier for exactly `http://r003f-negative.invalid/control`, continues that
request, and restores the classifier in `finally`. Its refusing loopback proxy
returns HTTP 403 without opening an external connection. The required negative
receipt records `routeContinuedOffLoopback: 1`,
`actualAllowedOffLoopback: 1`, at least one matching proxy refusal,
`actualExternalResponses: 0`, complete lifetime proof and the restored
classifier. The acquisition fails as intended; the detector must identify this
actual failure. Do not relabel its one continued request as zero or substitute a
synthetic ledger entry. Large assets are HTTP streams. The navigation identity read is
bounded to the compact index; an 80+MB offline entry is not passed through one
DevTools message. No privileged browser page supplies an acceptance readback.

## 3. Prepare an immutable archive and private output

Use the already prepared Windows Node/Python and global Playwright installation.
Record their versions. The numerical tools use NumPy and the repository's PNG
decoder; local sheet rendering additionally requires Pillow. Prepare dependencies
before starting the isolated campaign. Use the versions recorded by the qualified
tools/environment rather than silently changing the runtime during a resumed run.

Run from a repository with the exact commit and history available. This sequence
creates a detached tools worktree and a full `git archive`; it does not switch or
modify another working branch. Supply a fresh operator-chosen work directory
outside existing repositories. No specific machine path belongs in a committed
receipt or PR description.

```powershell
$ErrorActionPreference = 'Stop'
$Repository = (Resolve-Path '.').Path
$Subject = Read-Host 'Full 40-character qualified closure-tools commit'
if ($Subject -notmatch '^[0-9a-f]{40}$') { throw 'Full immutable commit required' }
$RunParent = Read-Host 'Fresh private work directory outside every repository'
New-Item -ItemType Directory -Path $RunParent | Out-Null
$SourceRepo = Join-Path $RunParent 'source'
$ArchiveRoot = Join-Path $RunParent 'archive'
$ArchiveFile = Join-Path $RunParent 'subject.tar'
$Diagnose = Join-Path $RunParent 'diagnose'
$Phase1 = Join-Path $RunParent 'phase1'
$P1 = Join-Path $RunParent 'p1'
& git -C $Repository worktree add --detach $SourceRepo $Subject
if ($LASTEXITCODE -ne 0) { throw 'Detached source preparation failed' }
New-Item -ItemType Directory -Path $ArchiveRoot | Out-Null
& git -C $SourceRepo archive --format=tar --output=$ArchiveFile $Subject
if ($LASTEXITCODE -ne 0) { throw 'Archive creation failed' }
& tar -xf $ArchiveFile -C $ArchiveRoot
if ($LASTEXITCODE -ne 0) { throw 'Archive extraction failed' }
$Driver = Join-Path $SourceRepo 'tools/qa/r003f_campaign.cjs'
$Python = (Get-Command python).Source
$Playwright = Join-Path ((& npm root -g).Trim()) 'playwright'
& node --version
& $Python --version
& $Python -c 'import numpy, PIL; print("numpy", numpy.__version__, "Pillow", PIL.__version__)'
if ($LASTEXITCODE -ne 0) { throw 'Numerical or private sheet dependency missing' }
& node -e 'const p=require(process.argv[1]); for(const e of ["chromium","firefox","webkit"]) console.log(e,p[e].executablePath());' $Playwright
if ($LASTEXITCODE -ne 0) { throw 'Prepared Playwright installation unavailable' }
$Common = @('--root', $ArchiveRoot, '--commit', $Subject, '--source-repo', $SourceRepo,
            '--python', $Python, '--playwright', $Playwright)
```

The driver reads every tracked archive file against its Git blob, rejects missing,
altered and extra files, and records commit/tree, file count and byte count.
It binds plan and instrument hashes. Do not use a sparse working checkout as the
served archive, copy in local edits, put a screenshot directory inside it, or
update tools in place after captures. Source drift requires a new bound run.

## 4. Diagnose, run, resume and inspect

List first; the listing does not start a browser. Keep the plan with the evidence.
PowerShell's UTF-8 output here is only an operator copy; the driver writes its own
canonical `plan.json` and binding.

```powershell
& node $Driver --campaign phase1 --list > (Join-Path $RunParent 'phase1-plan.json')
& node $Driver --campaign p1 --list > (Join-Path $RunParent 'p1-plan.json')
& node $Driver @Common --campaign phase1 --output $Diagnose --diagnose
$DiagnoseExit = $LASTEXITCODE
Get-Content (Join-Path $Diagnose 'aggregate.json')
```

The diagnose result is intentionally incomplete as acceptance evidence. Inspect
its per-engine controls, network, acquisition and row verdicts, not only the
exit code. If a launch/readiness/control fails, preserve the directory, diagnose
the first actionable cause, and record what changed before retrying that cell.
A causal dependence or invalid measurement is an Andon, not a reason to relax a
threshold or omit an engine.

```powershell
& node $Driver @Common --campaign phase1 --output $Phase1
$Phase1Exit = $LASTEXITCODE
Get-Content (Join-Path $Phase1 'aggregate.json')
```

An unfinished or inconclusive cell can be rerun by its exact ID from the plan.
All old attempts and artifact hashes remain. Do not delete an old attempt or
replace a FAIL with a later PASS. The campaign retains earlier required failures.
A later repair of tools/source requires a new exact candidate and new output.

```powershell
$Cell = Read-Host 'Exact cell ID from the frozen plan'
& node $Driver @Common --campaign phase1 --output $Phase1 --resume --cell $Cell
$RetryExit = $LASTEXITCODE
```

A normal resume skips completed passing/owner-input cells. With
`--continue-after-failures`, it also keeps completed failed cells and measures
the remaining population; the campaign verdict still contains their failures.
Use `--cell` for an explicit retry. The `--engine` filter is available, but the
whole-plan report still marks other required engines/cells NOT_RUN. Do not run
two processes against one output directory. An active lock refuses the second
operator; a dead local process lock can be recovered with `--resume`. A lock
owned by another host is not silently removed.

After the complete causal data are reviewed, supply the hash-bound mechanism
record described below and reduce without launching another browser:

```powershell
& node $Driver @Common --campaign phase1 --output $Phase1 --resume --reduce-only --sheets
$Phase1Receipt = Join-Path $Phase1 'aggregate.json'
Get-Content $Phase1Receipt
```

Proceed only when that exact aggregate reports `phase1Ready: true`.
The initial P1 invocation stops at a decisive required failure. Continuation
for the remaining equal-evidence population is explicit and preserves that FAIL.
No continuation flag grants adoption, merge or closure authority.

```powershell
& node $Driver @Common --campaign p1 --output $P1 --phase1-receipt $Phase1Receipt
$P1Exit = $LASTEXITCODE
& node $Driver @Common --campaign p1 --output $P1 --phase1-receipt $Phase1Receipt --resume --continue-after-failures
$P1RemainingExit = $LASTEXITCODE
& node $Driver @Common --campaign p1 --output $P1 --resume --reduce-only --sheets
$P1ReductionExit = $LASTEXITCODE
```

The last command is offline reduction and sheet generation. It does not fill a
missing capture, infer an owner value, or promote an acquisition into acceptance.
Preserve timestamped aggregates and their input identities as well as the latest
`aggregate.json`. The machine records map observations to all 26 filed row IDs.

| Exit | Meaning |
|---|---|
| 0 | The command's defined result is PASS; still read the row population and its scope. |
| 2 | NOT_RUN / INCONCLUSIVE or rejected input; required work is missing or unqualified. |
| 3 | OWNER input/viewing remains. |
| 4 | Required FAIL retained, including a detected native defect; expected negative controls have their own explicit detector records. |

A crashed or timed-out child is never a passing cell. Partial raw captures and
initial-tier receipts remain available. Malformed journals, stale plan/source
bindings or altered artifact bytes refuse resume/reduction. A durable FAIL found
just before an interrupted terminal write is retained on recovery.

## 5. Causal review and owner receipts

F-OUT-2 needs one supported mechanism explaining cloudy presence and clear-full
absence, with all six interventions/repeats and the actual E-S bounds. Numbers
alone do not supply that explanation. F-OUT-3 reports both any-rim and coarse
51-pixel/max-16-code occurrence rates; the coarse count is not automatically the
same signed historical pixel signature. A zero/zero rate has an undefined
pooled denominator and remains INCONCLUSIVE, not a fabricated p=1. A no-op
header toggle's actual pixels remain part of the H-B1 discriminator.

The native adapter implements a Chromium actual-state readback route; its
Windows observation is pending.
The [raster readback proposal](R003F-raster-readback-proposed.md) distinguishes
that prepared Chromium route, the Firefox helper and their pending native
validation from the unresolved WebKit capability. No browser observation was
made in this Linux session. A launch flag or privileged browser page is not an
actual raster readback. The default run may already use software; no hardware
default is required. Record its actual state and the disabled run's actual state
without treating matching software states as an automatic failure.

The filed acceptance is **rates statistically indistinguishable OR mechanism
explained and shown outside the change**. A qualifying rate result does not also
need a mechanism explanation; a qualifying outside-change mechanism does not
also need a passing rate test. Both need the complete filed capture population
and raster evidence. Degenerate rates cannot pass the statistical route, and
neither route can excuse missing WebKit evidence by relabelling a request as an
observation.

The reducer exposes each complete causal cohort's `inputDigest`. A physical
reviewer supplies a private `mechanism-reviews.json` beside `binding.json`.
Use the exact digest from this run, a dated evidence receipt, a substantive
mechanism explanation, separate fidelity verdicts and explicit coverage of every
required group. For the alternative F-OUT-3 mechanism path, the review must
specifically establish that the mechanism is outside the change. This is not an
E-S owner acceptance and does not amend a failed criterion.

```json
{
  "schemaVersion": "r003f-mechanism-reviews-v1",
  "reviews": {
    "F-OUT-2": {
      "inputDigest": "EXACT_COMPLETE_CAUSAL_INPUT_DIGEST_REQUIRED",
      "receipt": "ACTUAL_REVIEW_RECEIPT_REQUIRED",
      "date": "YYYY-MM-DD",
      "mechanism": "OBSERVED_CAUSAL_EXPLANATION_REQUIRED",
      "coversAllRequiredGroups": true,
      "verdict": "ACTUAL_VERDICT_REQUIRED",
      "physicalFidelity": "ACTUAL_VERDICT_REQUIRED",
      "experientialFidelity": "ACTUAL_VERDICT_REQUIRED"
    }
  }
}
```

This shape is deliberately inadmissible until its placeholders are replaced by
real observations. Add an `F-OUT-3` review only when it exists, with the same
binding fields and `outsideChange: true` only if established. If it attributes
H-B1, record `hypothesis: "H-B1"`; the no-op reproduction cannot be omitted.

Owner decisions are supplied after complete G-F0 evidence, using
`--owner-decisions` during reduction. The private JSON must use
`schemaVersion: "r003f-owner-decisions-v1"`, the exact full `subject` object
from `binding.json`, a nonempty receipt and `date` in YYYY-MM-DD form, finite
`F_L` and `M_D`, and explicit `F_U` as a number or null. It also retains the
actual rule/constants, G-F0 evidence/sheet digest, E-S disposition, T/D1 outcome,
conditional G-F3 and inherited-scope disposition for the final record. An accepted
E-S exclusion needs its exact causal evidence digest, rectangle and bound; the
ordinary fixture-width bound remains ±1 code.
The rectangle must describe the actual measured strap effect, not arbitrary sky
pixels. Its bound must cover the admitted changes, including the separately
reported maximum-width fixture, and its receipt must join the complete F-OUT-2
evidence. A qualifying ordinary-width one-code effect awaiting the owner's
acceptance stays OWNER; it is not an accepted exclusion. A disconnected receipt,
understated bound or unrelated sky rectangle fails admission.

Do not write recommended numbers into that JSON as if the owner chose them.
The optional file affects new adjudication, not the immutable capture ledger or
stored measurements. No capture run is repeated solely because the owner later
supplied the originally missing threshold receipt.

```powershell
$OwnerReceipt = Read-Host 'Private file containing actual dated owner decisions'
& node $Driver @Common --campaign p1 --output $P1 --resume --reduce-only --sheets --owner-decisions $OwnerReceipt
$OwnerReductionExit = $LASTEXITCODE
```

## 6. Viewing and handoff

Open `viewing/index.html` only from the private output. The manifest binds raw
capture hashes and derived sheet hashes. Preserve raw files, failed/missing
cells, every pair and every motion frame. Follow the exact crop/clip ordering
in [R003F-viewing-pack.md](R003F-viewing-pack.md): neutral eight-arm order,
physical reference and +20° controls, initial/refined separation, full owner
cards, all transition strips, causal crops and complete clips. Nearest-neighbour
3× images are magnification, not additional evidence.

At least five skeptical judges use a shared preview **sequentially**. The
physical reviewer and regression judge retain their distinct roles. Record
physical and experiential verdicts separately, input manifest digest, engine,
DPR, cell/clip/frame, failure/residual, and proposed disposition. Screenshots and
clips can fail a numerically passing cycle. The owner can share a sitting with
other sky orders, but each judgment binds its own exact evidence and scope.
Plan the full viewing workload from the actual manifest and a per-reviewer
coverage ledger. A short prepared decision sitting is not the time needed to
inspect every required crop, comparison and clip; grouping does not authorise
sampling away filed evidence.

Do not commit or publish raw owner sheets, local paths, private receipts or clips.
The repository receives only authorised nonprivate evidence/summary records in
the excluded evidence trees. Do not edit the issue or post a certificate as part
of running this campaign. The [draft closure records](R003F-closure-records-proposed.md)
list every still-unobserved field explicitly.

## 7. Population size and honest planning cost

The census below comes from `createPlan` and `recipes`, with common same-session
B0 captures reused within each causal cohort. A recipe is a requested capture or
motion sequence; its initial fallback, repeat, no-op and per-minute reference
images are distinct retained observations. These are **planning counts**, not
an executed native campaign.

| Population | Jobs | Primary recipes | Static refined / initial recipes | Moonrise / ordinary-motion sequences | Planned PNG slots including repeats/replays |
|---|---:|---:|---:|---:|---:|
| Diagnose, either campaign | 9 | 33 | 3 / 30 | 0 / 0 | 42 |
| Complete Phase 1 | 2,448 | 10,557 | 9,585 / 942 | 12 / 18 | 15,876 |
| Complete eight-arm P1 | 2,504 | 26,741 | 24,411 / 2,244 | 68 / 18 | 40,404 |

PNG slots exclude opportunistic initial fallback images. They include each
moonrise's 50 original frames and 100 physical/G0 replay images, all required
same-page repeats and header no-op captures. A missing/failed slot stays missing;
these totals do not mean the files already exist. Recompute the census from the
exact qualified plan if that plan changes.

There is no measured Windows throughput yet. For budgeting, assume a refined
capture takes 30s to become ready plus the filed 2.5s settle; an initial capture
3s plus 2.5s; each auxiliary same-page capture 1s. Each motion sequence also has
an initial refined readiness/settling interval. A moonrise sequence then costs
about 55.5 minutes including 100 per-minute replays, not merely its 49-second
live segment; an ordinary-motion sequence costs about 83s. Under that explicit
model, diagnose is about **4.5 minutes**, full
Phase 1 about **100 serial hours**, and full P1 about **288 serial hours**, before
browser startup, reduction, sheet rendering, failed attempts and human review.
These are planning examples, not benchmark claims. Calibrate against the first
real engine and use its measured readiness/PNG/JSON sizes for the remaining
schedule and disk budget. The filed population is large even after baseline
reuse; describing it as a short viewing session would be false.

Every individual ordinary readiness/setup has the 150s bound. A moonrise job has
an explicit **16,000,000ms (4h26m40s) overall acquisition bound**, because its 100
separate reference/G0 readiness checks can each consume that allowance. A
regression-motion job is bounded at 600,000ms. The controller bounds each child
measurement at 120,000ms, aggregate reduction at 900,000ms, and sheet generation
at 600,000ms, and preserves interruptions. These are failure bounds,
not expected durations; a campaign of many timing-out cells is not an acceptable
substitute for repairing a demonstrated acquisition problem.

The cheapest decisive order is therefore: all-engine diagnose; the required
causal controls/cohorts; B0 baseline; then equal-evidence P1 only when Stage 1
supports continuation. B0 can avoid production adoption, another implementation
round and Pages delivery only after G-F0/G-F1 and its other applicable acceptance
records are complete. It cannot make the eight-arm native population disappear.
