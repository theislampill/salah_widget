# R003C optical campaign — PROPOSED operator protocol

Refs #126. **Prepared offline on Linux; native execution is NOT OBSERVED.** This
recipe supplies evidence, not owner authority, a substituted criterion or issue
closure. Use the [decision sheet](R003C-owner-decisions-proposed.md) and
[viewing specification](R003C-viewing-pack-proposed.md) with the original body.
Playwright WebKit is not Safari. The protected `r003c-fan-*` harness has a separate
repair owner; this driver neither edits it nor converts its failed results to PASS.

## 1. Exact population and subjects

The registered entry is `tools/qa/r003c_optical_campaign.mjs`. `--plan` writes the
entire machine-readable population to `plan.json`; it launches no browser.

| Population | Per engine/DPR/entry | Total |
|---|---:|---:|
| Static A1/B/B pairs | 32 | 384 |
| Scene, weather and no-timetable withdrawal × full/reduced/override/snap | 12 | 144 |
| Wrong Gregorian date, missing Hijri and missing next day controls | 3 | 36 |
| Day, lit night, wet-to-dry motion × full/reduced/override | 9 | 108 |
| **All: Chromium/Firefox/WebKit × DPR1/2 × index/offline** | **56** | **672** |

Static scenes are Madinah 2026-06-21 and Florida 2026-09-23 at 07:30,15:15,17:15;
each has forced broken cloud, natural broken cloud, clear and overcast. Madinah
18:45 repeats those four conditions. Madinah 23:00 on 2026-06-21 and 2026-06-15
adds forced and natural broken-cloud nights. Coordinates, IANA zones, UTC epoch,
method, synthetic weather and per-request current/next-day prayer dates are in
every cell. The synthetic Hijri calendar is a coherent fixture, not a religious
calendar assertion. Night tier and real Sun/Moon observations must accompany the
capture; date labels alone do not prove a physical state.

`--prepare` uses `git archive` at the checked-out commit, with explicit product
and builder pathspecs (`archivePaths` in the build module). Documentation/evidence
directories are not served. B is rebuilt and compared with every committed
generated-inventory digest. Disposable A1 removes only the anticrepuscular hide
from the authored builder. The alpha1 control changes only gradient peak alpha
to1, retaining transparent troughs; opacity1 changes only the fan opacity; the
resetRevert control removes only `--anticrep` from the no-timetable reset. Each
subject is built twice. A second write or changed B product fails preparation.
No working-tree product file is patched. Hard-linked immutable inputs save disk;
authored mutations and generated publication replace files atomically. Final B
and working-product identities are checked again after all variants.

## 2. Windows PowerShell

Use a clean checkout of the reviewed candidate, Python3.12+, Node24+, Git and an
installed Playwright package with its **bundled** Chromium, Firefox and WebKit.
The worker starts Node with `--no-use-env-proxy`; inherited host proxy opt-in
cannot redirect its loopback fetches before the Node guard is installed.
Prepare enough free space: approximately 1 GB for subjects, and **20–40GB** for a
complete image/frame packet plus retries. Do not place output inside the source
tree. Set the font to an existing local TTF; its bytes are hashed and must stay
the same throughout the campaign. No operating-system font choice is implicit.

```powershell
$Repo = (Get-Location).Path
$Out = Join-Path (Split-Path $Repo -Parent) 'r003c-optical-evidence'
$Font = Read-Host 'Absolute path of the local TTF fixture'
$Playwright = Read-Host 'Installed Playwright package name or package path'

git status --short
git rev-parse HEAD
python tools/build_native.py
python tools/build_native.py
python tools/verify_v1.py
# Require a clean reviewed tree and second-build written=0, removed=0.

node tools/qa/r003c_optical_campaign.mjs --plan --out $Out --font $Font
node tools/qa/r003c_optical_campaign.mjs --prepare --out $Out
node tools/qa/r003c_optical_campaign.mjs --diagnose --out $Out --font $Font --playwright $Playwright
$DiagnosticExit = $LASTEXITCODE
Get-Content (Join-Path $Out 'report.json')
# If any diagnostic control is unresolved, retain the record and fix the
# instrument/fixture under its owner; use a fresh output after a source change.

# Only after the diagnostic cells qualify:
node tools/qa/r003c_optical_campaign.mjs --run --resume --out $Out --font $Font --playwright $Playwright
$CampaignExit = $LASTEXITCODE

# An exact cell can be re-run alone; copy its literal ID from plan.json.
$Cell = Read-Host 'Exact cell ID to repeat'
node tools/qa/r003c_optical_campaign.mjs --run --cell $Cell --out $Out --font $Font --playwright $Playwright

# After all required natural cells are admitted:
node tools/qa/r003c_optical_campaign.mjs --panel-pack --out $Out
# Read the returned packId. Each panels/<packId> packet is immutable.
# Facilitator retains private-key.json; judges receive only its public folder.
# Copy responses-template.json, retaining its manifest/packet binding fields.
$Responses = Read-Host 'Path of frozen sequential panel responses JSON'
node tools/qa/r003c_optical_campaign.mjs --assess-panel $Responses --out $Out
```

Read result strings and retained failures, not shell colour. In diagnosis, exit 0
means protocol-qualified acquisition, including any candidate FAIL. In a normal
run, a candidate FAIL makes exit 2 while its valid adverse evidence remains
available to the viewing pack. Neither mode grants acceptance. A full run is
blocked until every bounded diagnosis cell has an admissible receipt, including
its instrument controls. A literal candidate failure does not block acquisition.
`--cell` is intentionally available to repair one cell without repeating 672.
`--engine` and `--dpr` select subsets; selected subsets cannot claim full coverage.

## 3. Cheapest decisive order and time

1. **Offline:** build identities, plan, protocol tests and complete registered
   population. These can run alongside independent S3/S4 research review.
2. **Diagnosis:**15 cells, five per engine at DPR1/index: canonical natural pair
   with alpha1/opacity1 controls; three fixture rejection controls; intact/reverted
   no-timetable trace. Every engine's bounded controls run despite earlier failures.
3. **Small adverse-result check:** repeat canonical forced/natural and scene
   supersession across engines, then both DPRs and offline entry. A literal
   S3-07 failure is retained. It can inform the B recommendation; it does not waive
   the remaining comparison, review or owner-selection requirements.
4. **Remaining static cells**, then withdrawal/motion cells. Keep browser execution
   sequential. Independent source review and document preparation may run in parallel.
5. **Sequential panel**, physical review, B regression judgment, then owner sitting.
   Positive controls are never candidate exhibits for the owner.

Budget **20–50minutes for diagnosis** and provisionally **4–12hours for the full
capture**, depending on renderer startup, DPR2 screenshot time and machine load.
These are planning estimates, not measured Windows timings. The default per-cell
bound is 180 seconds; 672 complete timeouts would consume 33.6 hours before cleanup,
which is why diagnosis precedes the full run. Live motion alone requires 108 × 2 × 30 s
= 108 minutes, excluding startup; full population wall time cannot be advertised as
a few minutes. Each receipt has actual elapsed time and capture gaps; project the
remaining time from measured cell families. Paired captures run sequentially in
fresh contexts. A machine incapable of the bounds yields NOT RUN/INCONCLUSIVE,
never a fabricated empty-image success.

## 4. Isolation, timing, matching and measurements

- Route handlers, service-worker blocking and WebSocket rejection are installed
  before any page/navigation. Only owned loopback HTTP streams and small local
  prayer/font fixtures are permitted. Every unexpected request, proxy arrival,
  late failure and cleanup error withholds acquisition. The zero allowance is for
  **external network escapes/attempts**, not locally fulfilled fixture URLs.
- A refusing proxy owns browser-global background attempts. Chromium uses bundled
  Playwright binaries, not installed Chrome. Firefox uses documented preferences;
  no privileged browser page is opened or treated as configuration proof. Isolation
  is established by actual route/proxy ledgers, not asserted from preference names.
- `index.html`/`offline.html` are streamed in 64 KiB HTTP chunks with served-byte
  digests. The large offline entry never becomes one DevTools fulfillment message.
- Static pairs use a declared frozen clock/animation phase. Actual canvas bytes,
  backing geometry, cloud/star/rain state and observed Moon tier must match.
  B/B repeat measures the same-run envelope. Changed pixels are still enumerated
  in the map when inside that envelope; the envelope is never subtracted to hide
  an expected effect. A matched tier is not proof of every Moon tier.
- Live traces use native performance/timer/rAF clocks. A disclosed Date epoch
  offset sets the scene date only. No Playwright clock is installed. The snap
  control alone uses timeScale 1. PNG frame sequences retain capture start/end,
  rAF/write records and gaps; they are not mislabeled as video or guaranteed 4 fps.
- Fan viewing crop is x0..325,y380..530 CSS pixels. The metric region is recorded
  separately. Report max/mean coded-luminance change and linear-luminance change,
  all pixel changes and every DOM region. Local contrast uses matched native
  background/foreground captures for each text owner separately: hide only that
  owner's text, capture, place one raw-colour swatch inside its original opacity
  and backdrop context, capture, and restore before the next owner. Other glyphs
  remain in the backdrop. Exact interior device pixels are copied into diagnostic
  mosaics without colour arithmetic; computed ancestor opacity is never applied
  again. Source frames, placement, phase, boxes and restoration are bound. A
  separate all-text-hidden frame is diagnostic only. Each static sample adds
  one diagnostic plus two captures per actual text run; the diagnose timing must
  account for this. Prayer rows apply 4.5:1 or no reduction below an already-subtarget B value.
  Header/footer observations remain visible without inventing a new numeric gate.
- Alpha1 must produce measured pixels and be detected by the blind panel;
  identical pairs must receive “same.” Opacity1 must measurably change local
  contrast. A failed control withholds its dependent claim. No automatic
  perceptibility or aesthetic conclusion replaces the panel or owner's eyes.

## 5. Records and resumption

`manifest.json` binds commit/tree, product/instrument/font digests, executable
digests and fixtures. `builds.json` binds all five subjects and two-build receipts.
Every cell has immutable `attempts/<attempt>/started.json`, worker/raw observations,
artifacts and terminal `result.json`. Attempts use increasing numeric IDs and a
sealed terminal receipt written once. `cells/<id>/result.json` is a convenience
cache with no admission authority; the newest actual attempt directory governs,
including one with a start but no terminal receipt. `report.json` maps required cells to the original acceptance row IDs and
retains earlier failed attempts. Missing/aborted/timed-out work is NOT RUN. A
completed measurement cannot manufacture S3-08, S3-09, S3-10 or S3-10G.

Resume accepts only a complete latest PASS with matching manifest, observed engine
version, complete cleanup and intact artifact digests. Changed source, font,
browser executable, fixture, entry or DPR cannot reuse an old pass. A source
change needs a fresh campaign directory; do not edit manifests/receipts in place.
Each cell uses an owned child process. On Linux, the owner retains a session/group
and subreaper custody after the leader exits; on Windows it assigns the suspended
worker to a kill-on-close Job before resume. Bounded cleanup and zero remaining
owned processes are recorded even after a leader crash or exit. A failed cleanup
withholds acquisition; other engines' diagnosis still runs. Windows ownership is
implemented but has not been exercised by this Linux executor.

The same admission module governs resume, reports and viewing: current manifest,
latest attempt, cleanup, build/fixture identities and every artifact digest.
Complete, protocol-qualified candidate FAIL evidence remains viewable and is
never a reusable PASS. Every viewing allocation creates a new immutable
`panels/<numeric-id>/` packet; it never overwrites an earlier key. Packet, private
key commitment, original source receipts, copied images and response binding are
revalidated before panel assessment. A newer source attempt invalidates that
packet's currentness; preserve the earlier packet as history and generate a new
one. Panel assessments also append immutable records.

Runtime requests and private allocations can contain operator paths. Keep them
local. Before any evidence is committed, prepare a privacy-reviewed copy with
relative artifact paths and exact digests; preserve private allocation custody
separately. No machine paths, account names, addresses or unrelated logs belong
in the repository or PR. The viewing/closure drafts name all still-unobserved
review, owner, delivery and record fields.

## 6. Qualification limits

This offline executor can test protocol errors, calculations, source mutations,
HTTP streaming, fixture logic and cleanup ownership. Only the later Windows run
can establish native support, font behavior, render phase matching, pixel and
contrast behavior, real transition timing and actual control detectability. A
failure there calls for an instrument/product diagnosis under the correct owner;
it is not permission to weaken the body, patch protected harnesses, or call the
issue complete. Every missing tier, continuity observation or required cross-order
integration check remains explicit in the final certificate.
