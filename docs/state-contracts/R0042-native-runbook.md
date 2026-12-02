# R0042 native qualification runbook

Refs #183. The commissioned Stage 1 candidate covers P05 and P06. P01
preserves the midnight split. The full campaign starts after the combined
candidate is ready and the orchestrator grants the single browser lane.
P10 and P11 require an owner viewing on that combined head.

## Before a browser session

1. Record the issue-body revision, exact baseline and candidate commits,
   authored and generated digests, OS, engine build, device scale, viewport,
   reduced-motion setting, seed, fixture hashes, and selected zones. Use
   the filed baseline `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3`. Verify the
   production entry matches its manifest and serve the full matching tree.
2. Record free space on the working and evidence drives. Create a fresh
   output root for each attempt. Take the orchestrator's browser lock,
   record the task and start time, and release it when the driver exits.
   Keep the full regression runner and any other browser driver outside
   the session. Preserve failed and interrupted attempts.
3. Install the catch-all route before navigation. Serve both trees on
   loopback, fulfill synthetic API responses on the route, abort all
   other external traffic, and count transmissions. Use an isolated
   profile, block service workers, and seed only synthetic settings
   and cache records. Retain the route and response trace.
4. Run one engine at a time in Chromium, Firefox and Playwright WebKit.
   Use the actual generated application and its real settings and clock
   paths. Build the browser adapter from the fixtures in
   [the Stage 1 regression](../../tests/r0042-authority-withdrawal.test.cjs)
   and the settings, clock and fault paths in the issue. The existing
   [R002C runner](../../tools/qa/run_r002c_native.cjs) is a wiring reference.
   Build and smoke-test the R0042 browser adapter under the granted lane.
   A native preflight must prove one held/released timetable request, one
   real modal open and close with focus return, and accessible reads in
   each engine before expanding the population.
5. Sample at the affected task and callback boundaries. For painted
   timings use delivered real frames and their timestamps without a
   mocked Playwright frame clock. Only arm the prescribed synthetic
   faults. Prove each fault's reach by call order and sink or method
   identity. Collect an unchanged healthy reference and the listed
   behavioral mutants. Preserve the baseline witness either way.

The selected census is offline. After the lane grant, run the registered
population once on the exact head from a fresh output directory. Preserve
the printed verdict and command table along with the hosted job verdicts.

```powershell
python tools/cp9/run_native_regressions.py --output <fresh-offline-census-dir> --select native-runner-contract
python tools/cp9/run_native_regressions.py --output <fresh-full-receipt-dir>
```

## Case population

Use the exact fixtures and additional rejection controls in issue #183 §8.
Every listed row needs each engine. Capture DOM, accessible values and
focus where applicable at the stated boundary and at recovery. For a
calendar withdrawal read both footer dates and trigger names and the open
dialog's full dates, preview and reason. Pair those with hero, rows,
highlights, arc, progress, stale attribute and applicable receipts.

| Case | Boundary and evidence |
| --- | --- |
| P01 | Sample the prescribed 1 ms midnight split. Require withdrawal on the split callback and admission on the next maintenance visit. |
| P05 | Adopt New York from the Riyadh March 8 `02:30` explicit preview with the dialog open. Capture invalid loader settlement, resume-task return, invalid visible callbacks, direct render and valid restoring task before Moon. Retain layer state and receipt distinctions. |
| P06 | Hold broad-apply and corrected-day responses. Capture first yield, request dispatch, pre-loop warm boot, +2000 ms hold, correction and recovery. Exercise cold early apply, eligible replacement cache on broad apply, same-day body, replacement cache while corrected day is pending, changed corrected-body zone, ineligible cache, superseded response and same-zone control. Record synchronous sink writes to detect a momentary unavailable state before a ready replacement. |
| P02 | Keep the rows setter throwing through publication and withdrawal. Record the first faulted return and next healthy callback. Capture the separate midnight stale-marker valid frame and first model-less callback. |
| P03 | Throw once at the actual `fitCn` rail read. Sample fault return and the very next delivered same-second visible callback without another dirty trigger. |
| P04 | Hold the footer Hijri sink fault across the day step. Sample the armed boundary and recovery with the real dialog open. |
| P07 | Freeze the preview and use a presentation-only apply to dirty it. Throw once at the row sink, then check next callback recovery. Repeat with the persistent fault and hidden, offscreen and resumed controls. |
| P08 | Isolate the loose selected-zone projection throw and strict transient profile failure. Capture host-versus-selected values, no-projection withdrawal, restored profile at +2000 ms, fold and gap controls and cache reuse. |
| P09 | Compare interval-based and numeric successor Fajr inputs to the successor's fresh reference. Record marker geometry, attributes and accessible title. Run same-day, identical-metadata and Berlin-fold controls. |
| P10 | Capture real painted progress at the first frame across Maghrib, late update, within-interval seek, reduced-motion and withdrawal/hydration. Prepare the inspection frames below. |
| P11 | Capture the advancing-to-paused return, held callbacks, second paused set, advancing and live return. Retain frozen fragment, invalid SIM and accessibility controls. Prepare the viewing crops below. |
| P12 | Use genuine back/forward restoration and preserve event and task order, `event.persisted`, visibility, publication counts and frame counts. Exercise both orderings and the no-pause, hidden, invalid, missing-record and non-persisted controls. A browser that never delivers a persisted restore remains INCOMPLETE. |

The combined candidate also needs failing-sink authority withdrawal,
paused recovery on resume or restoration, and boundary snap after a
failed publication. Bind each capture to its generation, clock and payload.

## Owner viewing for P10 and P11

- **P10.** In each engine show ordered crops of the bar and its prayer labels
  at Riyadh 18:32:59 and the first paint after 18:33:01. Pair both trees at
  the same card size and scale. Show the first-paint computed width against
  the model target with the 1 CSS px tolerance. Include the late 18:43
  publication at 11.1%, with the prior frame, and a within-interval clip
  with the approximately 100 ms intermediate width. Include the
  reduced-motion comparison and label whether each frame is baseline
  or candidate.
- **P11.** In each engine pair the crop of the old badge with the first
  paused result at `SIM 08-09-2026 18:38:00  paused`. Include the
  19:00 update and the advancing and live controls. Give the card crop
  enough context to check legibility and overlap, and pair it with the
  driving wall-clock read and accessible-tree observation.
- Index the captures by case, engine and exact generated candidate.
  Mark the owner's decision pending until the owner has seen the evidence
  for that head. Preserve a rejected presentation with its evidence.

The evidence index should record failed and missing samples explicitly.
Keep raw screenshots in private custody under the commission. Retain
only sanitized, approved evidence and pointers in the repository's
R0042 evidence tree. Missing browser, pixel, accessibility, or owner
evidence leaves the corresponding row INCOMPLETE.
