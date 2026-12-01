# Independent implementation review, 2026-12-01

A separate model context reviewed the authored implementation, ran Node/VM
probes, and returned **no unresolved implementation defect in the code it
reviewed**. This is review evidence, not owner acceptance or a browser verdict.

Three findings were reproduced and repaired before this receipt:

1. A backwards accepted UTC within the held minute rewound the slew without
   changing the epoch. The single target record now holds a producer-only
   `observedAtUtcMs`; the polar wrap probe changes epoch2→3 and snaps to actual
   x266.5/y57.7. Twenty capture/QA reads leave the full record unchanged.
2. A post-geometry `renderMoonPBR` failure was revoking valid geometry in an
   outer preparation catch. The writer now owns the complete geometry failure
   boundary; later material failure preserves the committed target. Independent
   repeated-failure epochs were[2,2,2,2]. Genuine geometry-computation failure
   still revokes once and repeated failure remains idempotent.
3. An obsolete worker failure/expired result could report current failure or
   throughput status. Those completion diagnostics now require the same target
   equality as successful publication. The lifecycle27/27 receipt includes
   the two distinguishing tests; their before-fix assertions are retained.

The reviewer independently ran current host/preview publication tests(exit0),
native E07/E15/E16/E17/E18(8/8), and lifecycle(27/27). It found no remaining
reviewed publication/reuse path granting a different epoch new background-pixel
authority. The subsequently added pagehide/pageshow and initial head-transfer
tests were outside that reviewer's executed set; their own receipts are separate.

No browser was used. CSS interpolation, device sampling, actual browser lifecycle
ordering, full-card layering and visual acceptance remain unverified here.
The reviewer made no file changes, builds, commits or pushes. Authored hashes
and registered final execution receipts bind the integrated candidate separately.

## Geometry-only preparation follow-up

The wider unchanged R002F resume control caught a duplicate material request:
geometry preparation called full `renderMoon` before the existing restoration
request. The exactly-one assertion was preserved. Preparation now selects
`renderMoon(true)` and returns after the geometry commit, before material work.
The reviewer independently reran R002F13/13 and seven focused epoch/restoration
cases. Its additional actual-runtime probe in both timetable branches counted
one geometry write/zero material requests during preparation, one request in the
subsequent ordinary render, and zero additional writes/requests from ten repeated
preparations. The builder's changed function delimiter selects the identical
1,259-byte lunar geometry section; no material or numerical source changed.
No new defect was found. These are still VM/source results, not browser evidence.

## Final prose review

The fresh-context reviewer found one remaining overstatement: ordinary rendering
does not promise a single total material request or unchanged total request
cadence. The contract, lunar display document and PROPOSED registry now say
precisely that preparation requests no material, ordinary presentation still
requests current material, and restoration retains exactly one Moon request
after prayer publication. No additional discrepancy was found in the checked
cold bound, epoch/UTC and pending replacement wording.
