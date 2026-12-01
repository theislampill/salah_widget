# R0028 offline closure execution plan

Status: implementation commission received, 2026-12-01. Refs #89.
This plan does not authorize acceptance, a merge, delivery or closure.

## Goal and source

Complete the remaining offline qualification work from the adopted 103-row closure
audit. The issue body remains the requirement source. DG-1, DG-2 and the later
"build both" commission are decided. The three policy clarifications in
[the decision sheet](R0028-owner-decisions-proposed.md) remain **PROPOSED**.

Base: PR 188 `cf69ab4994e603fb7ccb8cd37d0fd508d5bd62c8`, successor to the
commission's `f40a6f1cc7d9c837aed1b55abfd15e1398bbaca5`. Main was rechecked as
`7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3`. The new branch is
`pro/r0028-closure-20261202`; other execution branches are read only.

## Architecture and constraints

Keep the structured runner from PR 188. Add observation at the two date harness
boundaries, broaden the existing closure-index checker and readback, and extend
the one native G-12 campaign driver. Preserve the 92-command union of current
main and the stack. New node tests join the registered native glob; imported
helpers are registered once. No product, generated, vendor or V1 changes.

Technology: Node test runner and VM harnesses; Python unittest/readback; existing
Playwright isolation for the prepared Windows campaign. Execution here is Linux
only. No browser, Windows execution, owner viewing or owner authority is supplied.
The existing six-controller hosted Windows job is reused, not duplicated.

Qualification concerns are supported workflows, real product bytes, plausible
mistakes, alternative valid syntax, stale inputs, timeout, crash and interruption.
An in-scope wrong verdict blocks. Do not relabel a failure or accept a residual.
Three returns of one defect family require redesign, not another local patch.

## Preflight and work ownership

| Task | Exclusive files | Dependency and completion evidence |
|---|---|---|
| Integration and records | Population manifest, expected-failure metadata, R0028 contract, decision/reconciliation/closure documents | Current main census, union and source identities; no source or assertion lost |
| G-03 | Two date harness files; new date-guard node test | Actual removed-method mutants fail the correct contained render stage; healthy and wrong-visibility controls retained |
| G-14 | Closure-index document, existing node checker, Python readback and its helper test | Both final formats, every false line's scope disposition, source/Git binding and behavioral negatives |
| G-12 preparation | Existing native driver, new node controls, Windows runbook | Six exact cells, isolation before navigation, zero allowed external requests, bounded diagnosis/resume, receipt refusal controls |
| Local qualification | Fresh private receipts, portable evidence summaries | Full current-main baseline and full 92-command candidate; two clean builds, V1, before/after OS-temp listings |
| Review and publication | Exact candidate review and draft PR | One independent whole-candidate assessment; full local and hosted gates; named remaining external steps |

The independent implementers use disjoint staging files. The integrator owns
shared registration and commits. No parallel agent edits `tools/cp9`, the manifest
or the contract. Retained evidence volumes may be sparsely materialized; Git tree
identity is complete, and required fixture/evidence inputs must exist before a
qualification command receives credit.

## Execution sequence

1. Reconcile the audit against recorded decisions; retain 14 inapplicable rows and
   leave proposals unapproved. Write the one-page owner sheet before claiming any
   policy-dependent row complete.
2. Integrate main's aureole diagnostic and the stack's four controllers. Preserve
   exact historical R0028 section 1 and append the controlling current protocol.
   Bind L12/L13/L14 to recoverable observed commits and conditions, without claiming
   an unestablished earliest failure.
3. In parallel, implement G-03, G-14 and the single G-12 driver. Keep real
   before-failing/after-passing controls and the reason for each changed assertion.
4. Register all instruments and run focused checks. Freeze implementation inputs;
   run the whole registered population, without `--select`, with before/after
   OS-temp and worktree observations. Run the deterministic build twice and V1.
5. Prepare FINAL, closure-index and registry drafts with named placeholders for
   all future observations. Record actual results, policy dependencies and limits.
6. Obtain one independent assessment of the exact candidate. Resolve blockers,
   rerunning the gates affected by a correction. Push the new branch and open a
   draft PR to main; inspect hosted results without turning a subset into a full
   population claim.

## Review focus and remaining authority

Review all active ledger entries/evidence locators, census and exclusions, the
three original repair classes, changed assertions, typed outcome ownership,
source/fixture binding, cross-platform paths and final-format scope. Verify every
claim against its observed subject. The new G-03 and G-14 mechanisms implement the
recommended options, but their policy interpretation remains pending.

The owner-side continuation must run the full Windows population and the prepared
Chromium/Firefox/WebKit campaign, decide the three policies, accept the exact
package with the separate B09 historical-recording and I01 historical-sequence
dispositions, and complete merge, Pages/served-byte readback and closure records.
Recover contemporaneous evidence if available; otherwise only the owner can
explicitly accept/narrow each historical obligation. Current runs do not prove
past compliance. The corrected B09 row remains PARTLY despite the useful late
retired-entry reconstruction.
WebKit is not Safari. No visual-panel criterion belongs to this test-instrument
order. A diagnostic viewing specification is supplied with the campaign.

PR188's separately active launch-contract successor must also be reconciled before
acceptance: this branch inherits cf69ab49, while a329a04c and its still-failing full
Windows worktree lane were observed during final review. Preserve the 92-command
union, current controls and exact ledger predicates in the later consolidation;
reconcile the predecessor's 91-command expectations and source bindings, then
qualify that exact consolidated subject. Earlier branch receipts do not transfer.


### Current consolidation

The later [platform integration](R0028-platform-integration.md) receives PR188
through c4a18fa5 while preserving the 92-command union and prior evidence subjects.
The helper uses separate strict historical/candidate profiles. PR189 runs only
the authorized hosted six-controller job; the full Windows job is NOT RUN here.
Use the integrated expectation table and canonical-byte runbook, then qualify
and independently assess the actual merged source. The prior dependency paragraph
records the 17d boundary; it is not a claim that this new consolidation was already
qualified by those older receipts. B09 and I01 remain distinct owner/evidence duties.
