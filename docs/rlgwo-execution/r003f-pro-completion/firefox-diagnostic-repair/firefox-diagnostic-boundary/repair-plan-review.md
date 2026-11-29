# R003F diagnostic fatal-boundary repair — independent plan review

Report state: FINAL

**Disposition: PASS for the exact bounded repair plan.** The proposed per-iteration `receipt.fatalReasons.length || pending.size` refusal addresses the observed diagnostic-sequencing defect at its owning loop. Keeping this guard out of shared `bounded()` preserves the separate authority to retain failure evidence and attempt cleanup/finalization/teardown after failure. This is plan acceptance only; implementation, actual enlarged test results, exact source review, and publication remain unearned.

Reviewer: `/root/firefox_capture_plan_review`. Plan author: root. I did not author this repair plan. I independently identified the underlying source path during the preceding cold extraction-plan review, then received root's separate two-case RED evidence. This follow-on is independent non-author plan review with that disclosed prior problem context, not a second context-free review. Root reaffirmed the same read-only route; I created no controller/receipt and did not modify STATE/ROADMAP.

## Exact packet and current preimages

| Artifact | Bytes | SHA-256 |
|---|---:|---|
| `intake/firefox-diagnostic-boundary/repair-plan.md` | 5,886 | `29c594cbce53b740681e1d06446bd4245d8fb1d520cbf0778b7e0f79ed7f6ed8` |
| `intake/firefox-diagnostic-boundary/repair-plan-bindings.json` | 1,028 | `3608065527a79dc5a73bad8daa47f7c0f85dc2285aba6280014aa49619d03ea9` |
| `tools/qa/r003f/r003f-firefox-caller.cjs` | 44,064 | `f488d6efaf36dcbe20baf4cd5325693d14d90c3c4291171addf0572250fc81f4` |
| `tools/qa/r003f/r003f-firefox-caller.test.cjs` | 25,302 | `4ebe82c52160e2c44dab52dca23f78cb6933112f26512d8137425846b7909787` |
| `tools/qa/r003f/r003f-firefox-caller-fixtures.cjs` | 12,109 | `eb659f9fa4baeb851eba428726efa3ed988ac12ac8fcc04a217c6ec05de8d9b1` |

I read both packet files in full and recomputed all five file sizes/hashes. Every value matched the dispatch/bindings and actual files. The packet binds source base `99b8d8869bca88bcd4d442dd22334270e3f1bf77`, tree `d59cce690e70761fbcd64e3a8a47b15bcd56d5b2`. Only caller source and its already registered test are writable in this proposed cell; the fixture remains a read-only dependency.

## Source basis and repair placement

The bound caller checks its fatal latch once at line 485, then loops through failureScreenshot and terminalRead at 486–488. The catch inside that loop records an error and continues. Meanwhile `bounded()` can set operation-deadline after a late settled result (390–391), set record-snapshot after malformed operation evidence (395), or retain a still-live operation marker and set pending-operation plus operation-deadline after a timer cutoff (383–398). Its general entry does not recheck the newly set fatal latch before the next diagnostic invocation.

Root's separately executed RED probes exercise the actual caller through the existing inert fixture. Their TAP SHA-256 is `632c424ee292110076d2df56bd5d029900accaa32ca7a3782540cd95ae4bad0e`; the probe SHA-256 is `e96a862e039d881258e18bf827418a51e17d1e548942e430daa461ebd915a0ab`. The read receipt records unchanged caller before/after identity, exit 1, 5.31 seconds under a 15-second bound. Both actual tests failed their zero-terminal-read assertion: **0 PASS / 2 FAIL**. The still-pending trace also records pending-operation. Those are source-controlled failures, not native incidents or a change to the historical caller70 denominator. I read those artifacts and did not execute them.

The proposed guard is sufficient for this reachable path when it is the first statement before each `bounded()` diagnostic invocation. A break exits the diagnostic loop and then enters the existing finally path. A permanent fatal latch still refuses the terminal read even if an overdue promise settles and removes its pending marker before the next check. Checking both signals is appropriate; the currently demonstrated timeout path sets both, so a private-state test invented solely to isolate `pending.size` is unnecessary. Exact source review must still confirm the specified condition was implemented.

The guard must remain local to the ordinary diagnostic loop. Shared `bounded()` also wraps page close, release, finalization, integrity and teardown. A general fatal guard there would regress the explicitly separate containment/cleanup behavior. The proposal forbids that broader change and preserves original 5,000/2,500 ms diagnostic limits, source/containment clocks, outer budgets, error precedence, cleanup code and synthetic/native boundaries. No retry, new deadline, alternate page controller, permission object, or schema is introduced.

## Planned controls and discrimination

| Required control | What it must establish against actual source |
|---|---|
| Settled-late failure screenshot | The operation completes after its original diagnostic deadline; operation-deadline is retained, terminalRead is absent, and the original ordinary failure remains the operationError. |
| Still-pending failure screenshot | The real unchanged 5,000 ms timer wins; pending/deadline uncertainty is retained and no terminalRead is invoked. The caller still attempts owned cleanup/teardown and creates no second page. |
| Malformed settled result | An actually non-admissible snapshot reaches the record-snapshot failure site, then suppresses terminalRead. Assert the claimed failure reason rather than accepting any arbitrary FAIL. |
| Ordinary settled diagnostic rejection | With no fatal latch and no pending uncertainty after the rejection settles, terminalRead still occurs in original order. This defeats an always-break or globally-disabled-diagnostics substitute. |
| Preserved original70 | The existing 25,302-byte test prefix remains byte-identical and its actual complete result is reported separately from the added controls. Healthy order, clocks, admission and post-failure cleanup remain covered. |

The fixture supports the proposed controls without a fixture-file edit. `inertSession()` exposes a fresh plan/session/trace/counter boundary; its operation hook can advance the fixture source clock, await an unresolved promise, or throw a settled error (`fixtures:111–168`). Its `operation()` ignores a hook return value and subsequently wraps its own `value` in the settled envelope (162–166). Therefore the malformed-result control must actually poison the operation's returned data or explicitly supply a malformed session result; merely returning an arbitrary malformed object from the hook would not exercise `record-snapshot`. This is an implementation clarification grounded in the actual fixture, not a plan gap: the plan already requires the real failure site and prohibits expanding the write set if a new dependency edit becomes necessary.

The source checks at caller lines 395–396 distinguish record-snapshot from a well-formed snapshot whose envelope says unsettled/pending. A plain wrong `settled` field reaches pending-operation, not record-snapshot. Preserve that distinction in the named test and its evidence.

Each new case must assert observed invocation traces/counters, unchanged original operationError, retained fatal/cleanup evidence, and the real final status. Root's existing two probes are useful RED evidence but do not substitute for the stronger appended cases promised by this plan. Their preservation of final FAIL alone would not discriminate the defect; the zero-terminal-read assertion is decisive. Fresh inert sessions and sinks keep test effects confined to the case, without global timer mocks or module-owner changes.

Run the appended cases against the unchanged owner and retain the actual RED, including the separately already-passing positive. Then run the enlarged existing instrument after the repair. The existing registry command's finite bound remains the containing limit; do not shorten production's 5,000 ms cutoff to make the pending case faster. Derive the final denominator from TAP rather than promising an unobserved count. Preserve skipped/cancelled/failed outcomes literally.

## Scope, authority, and remaining gates

The two-path write set is appropriate and remains under the canonical successor source commission. The registered test file receives an appended population; there is no new instrument requiring a registry addition. Fixture source, original capture, extraction generator/outputs, protocol owners and product bodies stay outside this cell. A changed preimage or need for any additional owner edit requires a concrete revised scope rather than using this PASS as blanket approval.

Before source acceptance, root must receive:

1. The exact two-file candidate diff and hashes, proof that the original70 test prefix and read-only fixture are unchanged, and confirmation that only the diagnostic loop gained the guard.
2. Literal before/after commands, actual control populations, exit statuses and source identities, with old RED retained and new negative/positive behavior demonstrated.
3. Independent source review that specifically checks for an always-refuse implementation, accidental broad changes to `bounded()`, cleanup suppression, refreshed clocks/budgets, original-error replacement, and fabricated process/native success.

This report approves neither unseen source nor an unseen test result. Canonical application/publication stays with root after exact source receiving. Hosted qualification applies only to its actual published repair subject; an earlier hosted result does not qualify future bytes. The extraction plan's F1 remains accurately reported as a separate open source obligation until the actual repair is received. Production Firefox construction, native runtime/stream/held-time joins, physical/human/owner gates, and full 1C completion remain open.

## Activity declaration

This follow-on wrote only `intake/firefox-diagnostic-boundary/repair-plan-review.md`, first as PARTIAL and then as FINAL. It did not alter the frozen repair packet or prior extraction-plan review. No source/tests/build/browser/server/product execution, repository/index/ref/registry/STATE/ROADMAP modification, external action, or additional agent occurred. The earlier root-executed RED evidence is clearly distinguished from this reviewer's read-only inspection.
