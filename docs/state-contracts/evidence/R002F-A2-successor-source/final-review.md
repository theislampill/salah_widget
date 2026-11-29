# R002F-A2 final source-component re-review

## Disposition: PASS — exact optional source component only

The exact final candidate passes all **145 packet controls**, the **unchanged original portable 15-case population**, and the **unchanged adjacent portable seven-case population**. All nine executions exit 0 with no failed, skipped, cancelled or todo tests. The portable populations duplicate the corresponding registered cases; they are not counted as additional unique controls.

The remaining receipt-phase and tile-custody findings are repaired. All findings identified in this review sequence are closed for this exact source at the bounded component scope. No new concrete defect was found in the targeted final diff. This is a same-reviewer, non-author re-review of actual code and current executions, not reliance on the root's reported test result.

This PASS is **not** parent-integration readiness, a whole-repository regression verdict, formal audit lifecycle completion, native/browser qualification, physical or experiential acceptance, merge authority, deployment authority, owner acceptance or closure.

## Exact subject

- Base commit: `0c111f478272d613c202d91772d56a8c16525b01`.
- Final manifest SHA256: `eea55f6a9e97e491dc0d5c0bddc5289a7599ad46383fed36425c7b16c4d2f1d1`.
- Final composition SHA256: `794bcfc44694a75f8d7171b7efc70ff11134a706a259b5191674b6d6023d00e1` (44,215 bytes).
- Publication-interface SHA256: `60d8e893f6a541b6a3641ced445e2dbc5b2ef8f19deaee930f8c6c303d6cb9b7`.
- All **15 packet files** match the supplied manifest before and after review (`packet-before.json`, `packet-after.json`).
- All four patch hunks reconstruct the exact composition from the supplied baseline in memory, with every context/removal line checked and no source file written (`patch-verification.json`).

The actual final source diff and revised interface were inspected. No implementation was changed by the reviewer. The original and first-repair evidence collections, including every failed test output, were verified unchanged: **59 evidence files across both prior manifests** (`previous-evidence-preservation.json`).

## Closure of the remaining findings

### F5 — Reentrant callback capture no longer overwrites the winning receipt

Final source anchors: `real-sky/native-composition.mjs` **183–189** and **199–205**, especially the new phase/currentness fence at **188** and phase/ownership fence at **204**.

After capturing, validating and intrinsically binding retirement/recovery methods, the coordinator checks the allowed phase, evaluates the original currentness or ownership predicate, and checks the phase again before changing it. A reentrant inner completion therefore consumes the phase before the stale outer call can enter `completing` or `aborting`.

The unchanged R1 and R2 discriminators now observe:

| Case | Inner call | Outer call | Final status | Current | Other evidence |
|---|---|---|---|---|---|
| R1, completion during retirement-method capture | true | false | `complete` | true | Completed pointer still names this receipt; transaction null. |
| R2, completion during recovery-method capture | true | false | `complete` | true | Completed pointer preserved; withdrawals 0. |

The winning completed record survives and the stale outer operation rejects without rewriting its disposition. The matched positive stage-reentry case P1 also continues to pass. **F5: CLOSED at component scope.**

### F2-R — Final exact parent identity prevents deletion after custody transfer

Final source anchors: presentation guard **88–102** and owned discard **104–112**.

Full membership/foreign-parent observations remain before the original eligibility decision. The coordinator now snapshots exact node-parent identities and compares them immediately after that callback before mutating. These comparisons introduce no layout query, new clock, deadline, grace period or tolerance. The same presentation guard covers each owned mask effect; discard applies its own exact parent fence before removal.

The unchanged R3 discriminator still transfers the predecessor tile during the second retirement observation while the original `owns` and `current` predicates stay pure and true. It now records:

- Completion returns **false**, status **failed**.
- The predecessor **remains under its foreign parent**.
- The sole recorded operation is the foreign custodian's `append`; there is **no old removal**.
- The transaction remains available for owned recovery, as required by the unchanged assertion.

The original B1–B3 foreign-custody cases and P2's unsuccessful-removal retention control also pass. **F2 and F2-R: CLOSED at the reviewed component boundary.** This establishes the coordinator's guarded custody behavior in the tested paths; it is not a blanket atomicity claim about arbitrary callbacks or unguarded consumer effects.

## Earlier findings remain repaired

| Finding | Final-source mechanism and evidence | Status |
|---|---|---|
| F1, method accessor/own-bind substitution | Owner methods at 148–151 and retirement/recovery methods at 185–188 / 201–205 are captured once, validated and bound intrinsically. Original A1–A4 pass unchanged. | CLOSED |
| F3, cloud currentness after terminal disposal | `valid` at 448–452 checks disposed/revoked after the supplied predicate. Original C1–C2 and resource-disposal positive controls pass unchanged. | CLOSED |
| F4, source eligibility spent during filter readiness | Logical readiness at 511–518 runs the original source validity check after resource observations, followed by cheap resource identity and terminal flags. Original C3–C5 pass unchanged. | CLOSED at the research-source scope |

The optional two-axis filter factory remains explicitly research-only. Closure of these source findings does not qualify its browser loading or pixels, create factual weather authority, or change the original clocks or selected return factor.

## Preservation and current execution evidence

| Packet population | Tests | Pass | Fail | Exit |
|---|---:|---:|---:|---:|
| Legacy solar publication | 12 | 12 | 0 | 0 |
| Publication transaction | 21 | 21 | 0 | 0 |
| Publication counterexamples | 19 | 19 | 0 | 0 |
| Publication repair controls | 10 | 10 | 0 | 0 |
| Cloud snapshot controls | 61 | 61 | 0 | 0 |
| Original review boundaries, registered | 15 | 15 | 0 | 0 |
| Adjacent reentry controls, registered | 7 | 7 | 0 | 0 |
| **Distinct packet population** | **145** | **145** | **0** | **0 for all seven files** |

The unchanged original portable file was also executed directly: **15/15, exit 0**. The unchanged adjacent portable file was executed directly: **7/7, exit 0**. Their JSON observations are identical to the corresponding registered executions (`final-observations.json`). The newly registered adjacent file changes only the import to the static canonical path; all assertions and adapters are identical (`test-portability.json`).

All seven instrument files appear in the `real-sky-mjs` command's argv, covers and inputs (`registration.json`). This is an inspection of registration, not execution of the repository-wide runner or census.

Three substantial baseline regions remain byte-identical: initial foreground helpers (2,590 bytes), foreground/calendar/support-row mathematics (3,187 bytes), and the full legacy capture/dirty-guard tail (6,383 bytes). Exact hashes are retained in `preservation.json`. The passing 12-case legacy population supplies focused behavior preservation; no universal legacy or generated-caller qualification is implied.

The final cloud-helper delta relative to the first repair is exactly one explanatory comment replacement. Its executable code is unchanged, and the measured 323x528 versus 325x530 extent remains in the interface document (`cloud-comment-only-delta.json`). This verification does not claim execution of the external geometry-literal census.

## Historical evidence remains attached to its actual source

| Subject | Preserved review result |
|---|---|
| Original combined source `f1b0ab9ccad53611003213341c58d907a4109aaecd35bcd0bf8ba57447666e40` | GAP-REVISE; original review population 3 PASS / 12 FAIL. |
| First repair `0b8230f5324980c1958dd3b278ac900a3acc724c09df673263a8f655a3a879b1` | GAP-REVISE; original cases repaired, adjacent population 4 PASS / 3 FAIL. |
| Final source `794bcfc44694a75f8d7171b7efc70ff11134a706a259b5191674b6d6023d00e1` | PASS at optional source-component scope; original 15/15 and adjacent 7/7, with 145/145 packet controls. |

Neither negative was overwritten, withdrawn or rescored. The final disposition is prospective and bound to the final bytes.

## Runtime, bounds and nonclaims

Runtime: Node **24.22.3**, V8 **13.6.233.17-node.63**, Linux x64. Node binary SHA256: `acbe4b8d9153b841ed0697cbfc4f93e767386620edb745ab9358306c0a6f31aa`. Each test process used a **128 MiB old-space cap** and an **8-second subprocess bound**, within a **45-second enclosing command**. Exact commands, input hashes, exits and output hashes are in `control-runs.json`; every stdout/stderr file is preserved. All stderr streams are empty.

The controls import the actual source class/helper and use deterministic DOM, Canvas and resource adapters. They do not embed the implementation or emulate native optical pixels. No new optional test expansion was undertaken after the concrete remaining risks were resolved.

No browser, build, network effect, repository write, commit, push or GitHub comment occurred. Preview/refined parent integration, the canonical Moon consumer, complete selected blend/return behavior, generated-source admission, whole-repository qualification, native/Safari pixels, physical fidelity, experiential fidelity, timing/appearance acceptance and owner acceptance remain **outside this PASS**. Physical and experiential fidelity both remain **NONVERDICT**.

The root retains registration/publication and all subsequent readiness or acceptance decisions. This report supplies a bounded component verdict and preserved evidence; it does not authorize those later gates.

## Exact control and output identities

The following table is generated from the preserved execution records.

| Population | Input SHA256 | Exit | Stdout SHA256 |
|---|---|---:|---|
| native-solar-publication | `b174455d71500ad1e69745f2ce4b050fa9e16cb061355114e92f322dae577803` | 0 | `d5c79ab2ce489322631e14a612e216d0c6bc4c1f9cf483b7720e3fbf61b16c75` |
| native-publication-transaction | `ba61ec68899725721fcb8324d91d094a627cc0751d6f13c531b0979f8e313f8a` | 0 | `54a6065504c1a6d293ee35c247b69a4194f7d06875f713151bfd4c5a5380f5c9` |
| native-publication-counterexamples | `09abf5bfc64f637c858626217fc0825f52bb05dc8024e10fc11b8ea650cdef41` | 0 | `ca492d3a0d1576f2a5385c7625b254e54f0336cf8375148f25e2298214eacae5` |
| native-publication-repair | `f533bcada427d714352c86ec044255d017207c3ee11c2dc075f212f02a6752ae` | 0 | `aac78f321897b497f7a9549e0f6cc6c5d63465189cc50a188f895298a5786021` |
| native-cloud-snapshot | `e251676bfa0dfe33838fb7104bdf046458e407e3bcf5a4e6a9621079ce41dc49` | 0 | `ccdbbcd269523ae6105421ce7b1d61d256ebfb521bd5bd9e07259c2e6ade46ab` |
| native-publication-cloud-boundaries | `b1e1f49c1e5d0f52f41536249f4a3cd5c4c0eaa86969c894716260453375c632` | 0 | `0dec25065e355fabf511fc9a49be21aea70b01da74a1b2f302b96e0359be6823` |
| native-publication-reentry | `fe50d45eeba1f10910cd0961063b9d6fd302b976b45ffa0fd1a5a25cdf06370f` | 0 | `48ed9e04f174c2de10c8f6ce514c8793acf2d72f68c3350fabad8a4e36512226` |
| unchanged-original-portable | `aacf3243eab8140fb4226ac1de5d088ad50cc731c32f2247ea0317a27bafad68` | 0 | `b67bbda8c0dab2cab51f3b32ab8ce8eced6d346b97d6788ec6819a5dfb013a6f` |
| unchanged-adjacent-portable | `953ca64e64803769ca8911228430052d25d57eaea365b17d3424fbe7a16f699b` | 0 | `ed97213ace14b7b64489878273b0cd72aba72c2fbe688139c7adb46cb118a215` |

All nine stderr hashes are `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` (empty streams).
