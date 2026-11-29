# Held-response design v2 — independent D1/D2 recheck

Report state: **FINAL**  
Verdict: **PASS — narrow D1/D2 design recheck**

## Attestation and exact inputs

Reviewer: ChatGPT delegated non-author reviewer `/root/review_caller`, continuing my earlier caller-contract and held-response design reviews. This is the same reviewer context, not a fresh conversation. My own prior findings were used. No other reviewer report, agent summary/status list, new author discussion outside the commissioned supplement, or disjoint supervisor source was consulted.

The recheck concerns the frozen v2 supplement to v1 and the disposition of D1/D2. It does not review implementation, the whole original design afresh, or any supervisor amendment. Only read/hash utilities were used; no test, reviewed module, capture recipe, browser, server, acquisition or workflow was executed. This scratch report is the only authored output. No repository source edit or publication occurred.

The following hashes matched before inspection:

| Input | SHA-256 |
| --- | --- |
| `caller-held-response-design-v2.md` | `223934e62988db8244a76d8fa7b6d19528e107cd3d35c2d4c9e26cad7e3cee30` |
| Preserved `caller-held-response-design.md` | `02051905734bef2a228bc47d546f14a461bbcdcf6f8704f358eb65e3e529bc35` |
| Preserved `caller-held-design-packet.json` | `0ffffa2159b55644d3431f0f205764567c1daa49ebc5fce69c531bc38e60ce62` |
| My preserved v1 `caller-held-design-review.md` | `de7fe61cb1092494fd8e19823426a405b3f249fc90eb989039c58ead04eba526` |
| Canonical `tools/qa/r0040/caller-contract.cjs` | `d8190b1e7bade2138cd815ec2948bedace64f90460e8c8be49eaecc5aa3f4637` |
| Canonical `tests/r0040-caller-contract.test.cjs` | `9ceb51168820f2c1e1a96612685b7c5c9573b8082e18cde548208dee99566876` |
| Canonical `docs/state-contracts/R0040-caller-contract.md` | `47985cd1011292c28ccf6a2a28e663a302b7c270c901bea8b9489f9111d2f15e` |

The canonical three files remain the previously reviewed pure contract bytes. No hold implementation exists in those unchanged files. The v1 GAP-REVISE report remains preserved and accurate for v1 alone; this report assesses v1 supplemented by the exact v2 bytes.

## D1 — resolved in the design

V2 lines 21–40 define exact event cardinalities and exclusive terminal outcomes. A duplicate event with a different ordinal no longer satisfies a mere presence check. Missing or negative outcomes remain retained, and the design forbids deleting an inconvenient observation to obtain admission.

Lines 44–73 specify the missing comparison: browser requests enter and leave their pending population only through their actual request/terminal events; responses enter and leave the held population only through their server-hold/response-close events. Observed checkpoint and release-entry arrays must match the appropriate replayed population. The comparison leaves the observed arrays intact and rejects missing, extra, unbound, duplicated or contradictory entries.

The original close-then-release counterexample is now expressly excluded by lines 75–81. Once `server-response-close(R)` precedes release entry, replay has removed `R`; a reported release membership `[R]` therefore rejects. A destroyed-but-not-yet-closed response remains pending and may receive a genuine no-op destroy without inventing a close notification.

Lines 101–120 close the end-time gap. Each document's final checkpoint follows all of its lifecycle events; the fixture final checkpoint follows all retained server events and all document final checkpoints; and `finishedMonotonicMs` covers every retained mark. The earlier paper trace with checkpoint 62, finish 63 and callback 64 now rejects under two explicit comparisons. The original acquisition deadline remains unchanged and strict.

No extra public entry point or record field is introduced. Lines 49–53 also distinguish the initial per-document comparison from the later whole-run replay: the first gate does not require future terminal fixture facts to exist prematurely.

## D2 — resolved in the design

V2 lines 132–143 bind each context identity to one object and retire it after fulfilled `context.close`. A later held document cannot reuse that ID, including by claiming a different event time. `page.close` retires the page while allowing legitimate reuse of the still-live shared context with a fresh page ID.

Lines 145–159 require every held socket reference to join the bound fixture's single first-association identity. A close retires that socket; neither a later server-hold nor a repeated association/close can reset its lifetime. Multiple responses and documents can still share a live socket. Socket closure remains distinct from each response's own close event. The actual final open-socket census is compared to replay rather than replaced with an inferred census.

These predicates exclude the original closed-context and closed-socket reuse counterexamples without introducing a global request-ID namespace or treating every shared reference as a duplicate identity.

## Compatibility and remaining limits

The revisions preserve the intentionally unconstrained relative order of continuation return versus server arrival, and page-close observation versus close-call fulfillment. Browser cancellation and response close during the close call remain express positive paths (v2 lines 83–94). Same-millisecond events remain representable through distinct ordinals (lines 113–115).

The socket first-association-before-first-reference rule is now a stated producer observation requirement. Its actual recording, object binding and observability still belong to the separately reviewed producer; this design review does not claim the historical recipe emitted it. No concrete contradiction with the reviewed historical source was identified in this narrow recheck.

The original live snapshot remains unchanged. Page-one cleanup and fresh in-window handoff still precede the initial gate; page two still requires its own cleanup, and terminal replay cannot repair a skipped, failed or late gate (v2 lines 122–128). The existing dense-array, descriptor, data-budget and diagnostic protections, exact source/route bindings, main/CSS rules, health-only empty-404 exception and false runtime/qualification flags are expressly retained.

The implementation steps in v2 remain a proposed plan, not executed RED/GREEN evidence. The actual producer, browser/server correlation, complete transcript, acquisition timing, current supervision and independently received witnesses remain prerequisites. The pure validator cannot authenticate those facts or supply missing events.

## Final disposition

**PASS for correction of D1 and D2 in v1 plus the exact frozen v2 supplement.** No additional corrective change is requested within this recheck. This is design suitability for bounded implementation, not implementation qualification, runtime admission, owner acceptance, publication approval or lifecycle/audit closure.
