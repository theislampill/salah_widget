# R0028 — proposed closure records

Date: 2026-12-01. Refs #89. **PROPOSED — preparation only.**

`wholeContractComplete: false`.

This file prepares the final certificate, index entries, registry dispositions and
portfolio continuation for review. It is not an acceptance record. None of its
templates is an issued certificate or an applied status change. Every `{{NAME}}`
is an unfilled, named field; it must be replaced by a recorded observation or an
explicitly recorded decision before the corresponding record is used.

The preparation subject is branch `pro/r0028-closure-20261202`, based on PR 188 head
`cf69ab4994e603fb7ccb8cd37d0fd508d5bd62c8` with main
`7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3` integrated. The branch suffix is an
identifier, not the date of this record. The final qualified head, its tree, a new
pull-request number, independent review, final Linux and hosted results, Windows
results, native observations, owner acceptance, merge, delivery and certificate
identifier are not supplied by this preparation.

The [execution plan](R0028-closure-plan.md) commissions the offline tests, tools
and documents and preparation for a new branch and draft pull request. The
[owner decision sheet](R0028-owner-decisions-proposed.md) keeps P1, P2 and P3
**PROPOSED**. Its separate conditional owner-side merge commission is not exercised
here. Windows or browser execution, issue edits or comments, issue-state changes,
merge, delivery and the exercise of owner authority are outside this preparation.

## 1. Sources and controlling statements

The requirement source is the body of issue 89, especially §§4, 6, 7 and 10.
[R0028.md](R0028.md) records subsequent implementation and decisions; it is read
chronologically at the scope of each appendix. The existing
[closure index](CLOSURE_INDEX.md), [registry](../../IMPLICIT_STATES.md) and
[portfolio](../audit/post-rlgwo/RLGWO_PORTFOLIO.md) retain their historical entries.
The adopted audit has 103 rows, including 14 inapplicable conditional requirements.
Its historical ratings are not a fresh rating of this candidate.

| Subject | Controlling statement for the prepared continuation | Record treatment |
|---|---|---|
| DG-1 | R0028 §§9–10 record the later instruction to write the documentation subject to implementation truth, the sibling assignments, D09, and the narrow historical HANDOFF retirement R28-R10. | Decided. Earlier retirement and indefinite-debt options are not reopened. Verify the final documents and ledger; do not restore settled D01–D10 debt. |
| DG-2 | R0028 §9 confirms option (a), the separate index. | Decided. Preserve historical contract text and use append-only index dispositions. Per-contract supersession notes are not an extra gate. |
| R0028-A1 and recorded documentation exceptions | R0028 §10 records the frozen R0007 font-ingress request, the D09 README/appearance change and its successor documentation receipt. | Retain those specific authorities and evidence; do not recast them as an unapproved README change or invent new debt. |
| Structured outcome and scientific membership | R0028 §§14–16 and the [outcome model](R0028-outcome-model.md) describe typed runtime/callback evidence, one reconciliation and credit path, independent inventory and intended-comparison mutation ownership. | Preserve the historical §1 protocol text and append the controlling current protocol. Earlier text-parser or discovery-denominator descriptions remain historical. |
| Current population and build-both commission | The execution plan preserves main's aureole command and the stack's controllers in the 92-command union. Both the full baseline and full candidate run, two builds and V1 verification are required. | Decided scope. A selected controller run, earlier 91-command receipt or hosted subset cannot replace the final full-population receipt. |
| P1: G-03(a) after accepted R002C containment | Recommended option A observes a healthy absence of contained faults and rejects each removed-method mutant for the `weather-withdrawal` TypeError. | **PROPOSED.** Passing controls can establish the mechanism; the amended acceptance interpretation awaits the owner's recorded choice. Do not require product exception propagation. |
| P2: exact owned nonexecution in PWDF | Recommended option A reports executed failures and named declared nonexecution separately; nonexecution is never execution credit. | **PROPOSED.** The actual verdict is quoted even while its policy acceptance is pending. Unexpected absence, crash, timeout or evidence drift remains a barrier. |
| P3: all final formats and bounded acceptance | Recommended option A covers FINAL and FINAL-DELIVERED, Source/Git identity binding and evidenced SUPERSEDED or RETAINED-BOUNDED dispositions. | **PROPOSED.** A bounded certificate never makes its retained false-completion field true. A Git-corroborated omitted value is identified as such. |
| G-12 | R0028 §9.3 is a historical three-engine observation; the [current Windows campaign](R0028-g12-windows.md) prepares the exact-candidate continuation. | Fresh Chromium, Firefox and WebKit observations remain unobserved here. WebKit is not Safari. A real recipe conflict goes to R002F; R0028 does not change weather policy. |
| Old pending and complete language | R0028 §§1, 3, 4 and 8 and some registry paragraphs describe earlier slices; §§9–10 and later scoped appendices control their recorded changes. | Append a dated reconciliation. An old “MET” is not exact-candidate evidence, and an old “pending DG” is not a new decision request. |
| Portfolio chronology | The portfolio's filing status and 2026-11-15 execution status are dated records. Its machine-disposition codes are explicitly the audit-baseline codes. | Append the actual residual continuation and later accepted disposition. Do not rewrite the historical counts or use an open residual issue to infer the first implementation landed late. |

P1–P3 need an actual decision record stating the selected option, date, scope and
authority. The decision sheet is the proposal, not that record. If the selected
option differs from the prepared recommendation, reconcile the affected acceptance
rule and implementation before claiming the associated gate. These are the only
three substantive policies left open by this sheet; evidence and later authorized
actions remain separate obligations.

## 2. Named evidence fields and acceptance worksheet

Use repository-relative retained evidence paths or public, commit-pinned locators.
Do not insert local absolute paths, personal details, credentials or private
correspondence. A locator must identify the actual retained record, not an intended
output directory. A failed or interrupted attempt stays separately identified;
its successor never silently overwrites its result.

| Field group | Named placeholders | Required contents |
|---|---|---|
| Qualified source | `{{QUALIFIED_HEAD_SHA}}`, `{{QUALIFIED_TREE_SHA}}`, `{{QUALIFICATION_BASE_SHA}}`, `{{SOURCE_LINEAGE_LOCATOR}}`, `{{CURRENT_PROTOCOL_LOCATOR}}` | Full commit/tree identities; complete source lineage and controlling protocol; exact relation between test subject and reviewed subject. |
| Publication | `{{CLOSURE_PR_NUMBER}}`, `{{CLOSURE_PR_URL}}`, `{{PUBLISHED_HEAD_SHA}}` | Actual new draft pull request and pushed head; never a predicted PR number. |
| Full population | `{{POPULATION_MANIFEST_SHA256}}`, `{{LEDGER_SHA256}}`, `{{SCIENTIFIC_INVENTORY_SHA256}}`, `{{FULL_POPULATION_RECORD}}` | Manifest/ledger/inventory bytes, full planned and executed commands, exclusions and reasons, setup errors and source-unchanged observation. |
| Baseline and candidate receipts | `{{BASELINE_FULL_RECORD}}`, `{{LINUX_FULL_RECORD}}`, `{{WINDOWS_FULL_RECORD}}`, `{{HOSTED_FULL_RECORD}}`, `{{WINDOWS_CONTROLLER_RECORD}}` | Each exact subject, host/runtime, invocation, receipt digest, terminal, exit, applicable ledger IDs and raw evidence. Hosted Windows controllers are a separate subset. |
| Host-specific verdicts | `{{LINUX_VERDICT}}`, `{{WINDOWS_VERDICT}}`, `{{HOSTED_VERDICT}}` | Verbatim actual `verdict` strings. Do not fill a Windows value from a Linux result or a host-capability prediction. |
| Debt breakdown | `{{LINUX_DEBT_BREAKDOWN}}`, `{{WINDOWS_DEBT_BREAKDOWN}}`, `{{HOSTED_DEBT_BREAKDOWN}}`, `{{LEDGER_ENTRY_REVIEW_LOCATOR}}` | Executed failed cases, declared nonexecution and any other declared state separately, with exact IDs, cause/evidence/owner/trigger and observed host conditions. |
| Policies | `{{P1_DECISION_RECORD}}`, `{{P2_DECISION_RECORD}}`, `{{P3_DECISION_RECORD}}` | Owner's actual option and scope record. Until supplied, each policy remains PROPOSED. |
| Historical predicate recording | `{{B09_HISTORICAL_RECORDING_DISPOSITION}}` | Contemporaneous qualifying ledger evidence for the four predicate replacements, or an explicit owner acceptance/narrowing of that historical recording duty. R28-R11–R28-R14 were added late; their present traceability cannot prove original same-change recording. This is separate from I01 and P1–P3. Without either outcome B09 stays PARTLY. |
| Historical sequence | `{{I01_HISTORICAL_SCOPE_DISPOSITION}}` | Contemporaneous evidence establishing the filed ordering, or an explicit owner exception/narrowing of that historical requirement for present acceptance. Cite the retained R002D/R0028/R002A commits in R0028 section 17.6, distinguish commit order from private start order, and never describe a present scope decision as proof of past compliance. Without either outcome I01 stays PARTLY. |
| Native campaign | `{{G12_CAMPAIGN_RECORD}}`, `{{G12_CONFLICT_DISPOSITION}}`, `{{DIAGNOSTIC_VIEWING_RECORD}}` | Three admitted wet cells, plus any diagnostic dry cells, identities and terminals, source/clock/routes, external-request accounting, readouts and retained diagnostic crops/logs; observed conflict or evidenced absence of conflict. Viewing is recorded only if it occurred. |
| Review and acceptance | `{{INDEPENDENT_REVIEW_RECORD}}`, `{{POST_REVIEW_DELTA_RECORD}}`, `{{FINAL_GATE_MATRIX_LOCATOR}}`, `{{OWNER_ACCEPTANCE_RECORD}}`, `{{ACCEPTED_SCOPE_STATEMENT}}` | Separately attributed whole-candidate review, any later delta assessment, applicable gate statuses, exact accepted subject/scope and recorded limitations. |
| Merge | `{{MERGE_AUTHORITY_RECORD}}`, `{{MERGED_HEAD_SHA}}`, `{{MAIN_MERGE_SHA}}`, `{{MAIN_MERGE_TREE_SHA}}`, `{{MERGE_TREE_COMPARISON_RECORD}}` | Observed ordinary merge and full Git identities, authority and candidate-to-merge comparison. Any difference is examined and qualified. |
| Delivery | `{{PAGES_BUILD_RECORD}}`, `{{PAGES_BUILD_STATUS}}`, `{{DELIVERY_READBACK_RECORD}}`, `{{DELIVERY_VERDICT}}`, `{{MERGED_INDEX_SHA256}}`, `{{SERVED_INDEX_SHA256}}` | Exact-merge Pages result and served-byte identity; the required successful values are `built` and `identical`, but they are not observations in this draft. |
| Certificate | `{{CERTIFICATE_DATE_UTC}}`, `{{CERTIFICATE_PUBLICATION_AUTHORITY}}`, `{{FINAL_COMMENT_ID}}`, `{{FINAL_COMMENT_URL}}`, `{{FINAL_COMMENT_READBACK_RECORD}}`, `{{FINAL_COMMENT_BODY_SHA256}}`, `{{WHOLE_CONTRACT_COMPLETE_STATEMENT}}` | Approved final text and actual publication/readback identity. No comment ID exists merely because this template exists. |
| Remaining records | `{{REGISTRY_ACCEPTANCE_RECORD}}`, `{{REGISTRY_RECOMPUTATION_RECORD}}`, `{{RECORDS_PR_NUMBER}}`, `{{RECORDS_MAIN_SHA}}`, `{{RECORDS_DELIVERY_RECORD}}`, `{{ISSUE_STATE_RECORD}}`, `{{RECORD_DATE_UTC}}` | Accepted code/evidence changes, mechanically recomputed totals, reviewed records follow-up and its delivered identity; actual issue state only if separately authorized and observed. |

Each `{{Gnn_RECORD}}` below must contain **status, source subject, observation,
evidence locator and any remaining limit**. No default status is MET. The final
103-row reconciliation must retain the 14 inapplicable rows and the exact reason
for each; this G-01–G-18 table does not replace it.

| Gate | Prepared acceptance record | What the final record must establish |
|---|---|---|
| G-01 | `{{G01_RECORD}}` | Fresh full current-main baseline and its difference from the historical `5b846476` red witness; every added family included. |
| G-02 | `{{G02_RECORD}}` | Both repaired date doubles; restored date cases and mutation positives/negatives; preserve the original stage's no-assertion-change restriction and separately explain later commissioned guards. |
| G-03 | `{{G03_RECORD}}` | Healthy and individually removed-method controls at both harness boundaries, exact contained stage/error, plus the actual wrong-visibility experiment and its named observations. P1 decision required for the amended acceptance claim. |
| G-04 | `{{G04_RECORD}}` | Lawful London successor, displaced-horizon rejection, retained Madinah/Tromso comparisons and no widened geometry exception. |
| G-05 | `{{G05_RECORD}}` | A new failure in a ledgered instrument remains a named unexpected failure. |
| G-06 | `{{G06_RECORD}}` | An active entry whose case passes yields unexpected-pass; no silent debt retirement. |
| G-07 | `{{G07_RECORD}}` | Abort, timeout, cancellation, process/fixture failure and incomplete or changed evidence cannot receive ordinary case credit; known failures survive incompletion. |
| G-08 | `{{G08_RECORD}}` | Malformed, duplicate, wildcard or otherwise invalid declarations fail setup. |
| G-09 | `{{G09_RECORD}}` | Message/signature drift is refused even when the display name agrees. |
| G-10 | `{{G10_RECORD}}` | Complete integrated command census, explicit modules/exclusions, independent scientific membership and missing/stale/new-member refusal. |
| G-11 | `{{G11_RECORD}}` | Every re-pin and changed predicate bound to its accepted bytes/scope and permanent rationale; accepted-pin mutation controls still discriminate. |
| G-12 | `{{G12_RECORD}}` | Corrected instrument and real predicate mutant, plus the exact-candidate three-engine wet campaign (dry cells are bounded diagnostic controls). Native policy conflict, if observed, has its actual R002F disposition. |
| G-13 | `{{G13_RECORD}}` | Query-only true positives repaired and the required documentation regex scan; completed D01–D10 dispositions, including the narrow historical retirement, remain truthful. |
| G-14 | `{{G14_RECORD}}` | All indexed final formats and false-completion lines, structural behavioral negatives, every cited readback and Source/Git binding. P3 required for its amended scope. |
| G-15 | `{{G15_RECORD}}` | No product/generated/vendor/V1 delta; two clean builds in a disposable tree and actual V1 PASS on the final subject. |
| G-16 | `{{G16_RECORD}}` | Actual full Linux, hosted and supported Windows verdicts, exits and exact debt breakdowns. P2 required to accept PWDF containing owned nonexecution. |
| G-17 | `{{G17_RECORD}}` | Before/after OS-temp and source/worktree observations covering the full invocation, with owned temporary work and retained evidence accounted for. |
| G-18 | `{{G18_RECORD}}` | One independent whole-candidate assessment of every active ledger entry and its evidence, the population/exclusions, three original repair classes, changed assertions, typed ownership, source binding and final-format scope; blockers resolved on the final subject. |

## 3. FINAL certificate draft

The marker and labeled sections below follow the repository's existing
FINAL-DELIVERED form, for example the
[R0038 certificate](https://github.com/theislampill/salah_widget/issues/105#issuecomment-7119129445).
This draft supplies no acceptance or publication authority. Complete the worksheet,
settle P1–P3 and replace every placeholder before seeking or exercising the
certificate publication commission. Preserve any real limit in the final text.

```markdown
<!-- R0028-FINAL-CERTIFICATE -->
## R0028 — final acceptance certificate ({{CERTIFICATE_DATE_UTC}})

**Scope accepted.** {{ACCEPTED_SCOPE_STATEMENT}}. The scope is regression-instrument
and qualification integrity: restored date harness discrimination, lawful fixture
and accepted-pin checks, complete registered population and exact declaration
accounting, structured runtime/case evidence, independent scientific membership,
intended-comparison mutation ownership, and an append-only closure index. The
scope, actual gates and retained limits are recorded in {{FINAL_GATE_MATRIX_LOCATOR}}.

**Owner decisions applied.** DG-1's later instruction and scoped assignments and
DG-2(a) are recorded in R0028 §§9–10. R0028-A1 and the build-both commission retain
their recorded scope. P1: {{P1_DECISION_RECORD}}. P2: {{P2_DECISION_RECORD}}.
P3: {{P3_DECISION_RECORD}}. No preparation or passing mechanism test is substituted
for one of these decision records.

**Source.**
- Pull request {{CLOSURE_PR_NUMBER}}: reviewed head `{{QUALIFIED_HEAD_SHA}}`,
  merged head `{{MERGED_HEAD_SHA}}` → main `{{MAIN_MERGE_SHA}}`, tree
  `{{MAIN_MERGE_TREE_SHA}}`. Pull-request record: {{CLOSURE_PR_URL}}.
- Qualified tree `{{QUALIFIED_TREE_SHA}}`, against base
  `{{QUALIFICATION_BASE_SHA}}`. Reviewed subject and later delta:
  {{INDEPENDENT_REVIEW_RECORD}}; {{POST_REVIEW_DELTA_RECORD}}.
- Candidate/merge comparison: {{MERGE_TREE_COMPARISON_RECORD}}.
- Earlier landed slices, retained stack and exact input lineage:
  {{SOURCE_LINEAGE_LOCATOR}}. Current controlling protocol:
  {{CURRENT_PROTOCOL_LOCATOR}}.

**What changed in the product.** {{G15_RECORD}}. Test, qualification-tool and
documentation changes are distinguished from the product bytes they observe.
No product change is inferred from improved instrument coverage.

**Whole-scene effect.** {{G12_CAMPAIGN_RECORD}} records the native diagnostic
observation at its exact scope. It establishes no general aesthetic, motion,
star-scintillation or renderer acceptance. WebKit evidence is identified as WebKit.
Diagnostic viewing, if performed: {{DIAGNOSTIC_VIEWING_RECORD}}.

**Acceptance rows.** {{FINAL_GATE_MATRIX_LOCATOR}} records G-01 through G-18 and
the complete 103-row body reconciliation with its inapplicable conditional rows.
The G-03, G-14 and declared-nonexecution interpretations cite the applied P1–P3
records. Native conflict disposition: {{G12_CONFLICT_DISPOSITION}}.

**Evidence.**
- Full pre-change baseline: {{BASELINE_FULL_RECORD}}.
- Population, source and exclusions: {{FULL_POPULATION_RECORD}}; manifest SHA-256
  `{{POPULATION_MANIFEST_SHA256}}`; expected-failure ledger SHA-256
  `{{LEDGER_SHA256}}`; scientific inventory SHA-256 `{{SCIENTIFIC_INVENTORY_SHA256}}`.
- Full Linux run: `{{LINUX_VERDICT}}`; {{LINUX_FULL_RECORD}};
  {{LINUX_DEBT_BREAKDOWN}}.
- Full supported Windows run: `{{WINDOWS_VERDICT}}`; {{WINDOWS_FULL_RECORD}};
  {{WINDOWS_DEBT_BREAKDOWN}}.
- Full hosted qualification: `{{HOSTED_VERDICT}}`; {{HOSTED_FULL_RECORD}};
  {{HOSTED_DEBT_BREAKDOWN}}.
- Hosted Windows controller subset: {{WINDOWS_CONTROLLER_RECORD}}. This is a
  separate observation from the full Windows population.
- Two-build/V1 and no-stray-effects evidence: {{G15_RECORD}}; {{G17_RECORD}}.
- Per-entry evidence, ownership and reconsideration triggers:
  {{LEDGER_ENTRY_REVIEW_LOCATOR}}.

**Independent review.** {{INDEPENDENT_REVIEW_RECORD}}. The record identifies the
reviewer's actual role and separate attribution, exact head/tree, ledger-entry
review, census/exclusions and repair-class sampling. Post-review changes and their
assessment: {{POST_REVIEW_DELTA_RECORD}}. No review of an earlier slice substitutes
for the final subject.

**Delivery.** Ordinary-merge authority: {{MERGE_AUTHORITY_RECORD}}. Pages for main
`{{MAIN_MERGE_SHA}}`: {{PAGES_BUILD_RECORD}}, status `{{PAGES_BUILD_STATUS}}`.
Delivery receipt: {{DELIVERY_READBACK_RECORD}}, verdict `{{DELIVERY_VERDICT}}`.
Merged `index.html` SHA-256 `{{MERGED_INDEX_SHA256}}`; served `index.html` SHA-256
`{{SERVED_INDEX_SHA256}}`. The observed values, source binding and equality are
retained in that receipt.

**Registry.** {{REGISTRY_ACCEPTANCE_RECORD}} records the accepted dispositions:
ISM-BLD-007 EIV/EEV/EIV and ISM-BLD-005 EIV/PEX/EEV; ISM-BLD-009 PEX/PEX/PEX,
ISM-PRAY-006 PEX/IMS/PEX, ISM-PRAY-005 EIV/HRS/HRS and ISM-SKY-002 DWE/PEX/PEX
retained with their scoped evidence. The accepted record states whether the cells
are applied or still await the records follow-up. Counts are taken only from
{{REGISTRY_RECOMPUTATION_RECORD}}; no forecast is presented as an applied total.

**Declared residuals and limits.** Exact active declaration debt and conditions
remain in {{LEDGER_ENTRY_REVIEW_LOCATOR}}. A TODO/SKIP is nonexecution, never an
executed pass. A declared-failure verdict is quoted verbatim above. R0035 owns the
retained synthetic-star/appearance residuals. R28-L13 retains its owner-authorized
Node-version-sensitive disposition and immutable vendor oracle. G-03(b)'s actual
visibility-observation limit and trigger are retained in {{G03_RECORD}}. R0007's
five owner-approved reused cells remain reuse, and run 42953929662 remains
FAILURE/PARTIAL. Bounded certificates in the index retain their bounds. Further
evidence ceilings found by the final review: {{FINAL_REVIEW_LIMITS}}.

**Owner acceptance.** {{OWNER_ACCEPTANCE_RECORD}} accepts this exact certificate
text, source and evidence at the stated scope. Publication authority:
{{CERTIFICATE_PUBLICATION_AUTHORITY}}.

**Historical predicate recording.** {{B09_HISTORICAL_RECORDING_DISPOSITION}}
records contemporaneous qualifying ledger evidence or the owner's explicit
present acceptance/narrowing of that historical duty. R28-R11–R28-R14 remain
identified as late reconstructions, not original same-change ledger records.

**Historical ordering.** {{I01_HISTORICAL_SCOPE_DISPOSITION}} records either the
contemporaneous evidence establishing the filed sequence or the owner's explicit
present-scope exception/narrowing, with its retained chronology and limits. This
continuation alone does not prove or waive historical sequence compliance.

**Whole-contract assertion.** {{WHOLE_CONTRACT_COMPLETE_STATEMENT}}.
```

`{{FINAL_REVIEW_LIMITS}}` must enumerate the actual remaining review limits, or
state the review's evidenced conclusion that it identified none additional.
`{{WHOLE_CONTRACT_COMPLETE_STATEMENT}}` must be the owner's accepted statement.
An assertion of complete R0028 requires every applicable obligation, the policy
decisions, the separate B09 and I01 historical dispositions and the
merge/delivery/certificate requirements. Neither historical disposition can be
filled by a current test run. If the accepted scope
is bounded instead, preserve the false field and name the outstanding obligations;
certificate issuance alone does not change it.

The actual `{{FINAL_COMMENT_ID}}`, URL and body digest are obtained only after
authorized publication and readback. The future public readback of that newly
authorized certificate is a later task; this preparation does not read issue 89
comments.

## 4. Closure-index additions — draft only

Append these rows only after their actual identities exist and have been read
back. Keep the existing R0028 “Drafts awaiting delivery” row as historical; append
its superseding factual disposition. The R0015 three-line supersession and R0007
five-cell reuse record stay intact.

### 4.1 Certificate and source rows

```markdown
| R0028 | #89 | FINAL-DELIVERED | {{FINAL_COMMENT_ID}} | `<!-- R0028-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R0028.md |
```

```markdown
| R0028 | #{{CLOSURE_PR_NUMBER}} reviewed head `{{QUALIFIED_HEAD_SHA}}`; merged head `{{MERGED_HEAD_SHA}}`; delta {{POST_REVIEW_DELTA_RECORD}} | `{{MAIN_MERGE_SHA}}` | `{{MAIN_MERGE_TREE_SHA}}` |
```

The first row belongs to **Certificates**; the second belongs to **Merged delivery
of the FINAL-DELIVERED certificates**. Use full identities in the issued Source
section. Validate marker, comment ID, Source values, PR/merge-parent relation and
Git tree. Bind the retained readback to `{{FINAL_COMMENT_BODY_SHA256}}` at
`{{FINAL_COMMENT_READBACK_RECORD}}`. The `-` in the first table means no SHA in
line one; it does not mean an unbound certificate.

If reviewed and merged heads are identical, the delivery row contains that full
head only once, labeled “reviewed and merged head”. If they differ, retain both
identities in the prepared order and the assessed delta. This follows the existing
readback's distinct-reviewed-head accounting; it does not discard a review delta.

### 4.2 R0028's own false-completion lines

The current historical source has the following four lines. Their exact quotes
are prepared here; re-enumerate line numbers against the final contract, including
newly appended false-field lines, before admission. Never delete a historical line
to make the census smaller.

| Contract | Line at preparation | Exact quoted line |
|---|---|---|
| docs/state-contracts/R0028.md | 8 | `` `wholeContractComplete: false` — merge, delivery readback, independent review (G-18), the native G-12(b) `` |
| docs/state-contracts/R0028.md | 293 | `` `wholeContractComplete: false`. `` |
| docs/state-contracts/R0028.md | 368 | `` `wholeContractComplete: false`. D01–D09 depend on later work orders, and delivery and the certificate are pending. `` |
| docs/state-contracts/R0028.md | 453 | `` `wholeContractComplete: false`. D01–D08 depend on R002F, R002E and R0033. L13 and L12/L14/L17 are routed. Delivery and the certificate are pending. `` |

Prepared row form for the final-scope witness table:

```markdown
| R0028 | {{FINAL_COMMENT_ID}} | {{R0028_SCOPE_DISPOSITION}} | `` {{R0028_CERTIFICATE_SCOPE_EXCERPT}} `` |
```

Prepared row form for each exact contract-line disposition:

```markdown
| docs/state-contracts/R0028.md | {{EXACT_CONTRACT_LINE_NUMBER}} | `` {{EXACT_CONTRACT_LINE_TEXT}} `` | {{R0028_SCOPE_DISPOSITION}} | {{FINAL_COMMENT_ID}} |
```

`{{R0028_SCOPE_DISPOSITION}}` is derived from the actual accepted certificate:
SUPERSEDED only where its accepted scope supersedes that dated pending statement;
RETAINED-BOUNDED where the field remains false. It is not a new policy option.
`{{R0028_CERTIFICATE_SCOPE_EXCERPT}}` is an exact excerpt from the issued certificate
that supports that disposition. Do not infer it from the mere existence of a FINAL.

Under proposed P3, the existing 13 later final certificates and their 22 quoted
lines stay covered, alongside the earlier FINAL population and R0015 lines. A
future R0028 certificate expands that population; re-census the actual index and
extend its checked witnesses in the same accepted records change. No hard-coded
historical count is permission to omit a newly added final or a new false line.
No withdrawal/correction/reopening row is drafted as a fact: append one only if
such an event actually occurs.

### 4.3 Pending-row continuation

```markdown
| R0028 | #89 | The earlier draft frontier is succeeded at the accepted scope by FINAL-DELIVERED {{FINAL_COMMENT_ID}}, source main `{{MAIN_MERGE_SHA}}`. The certificate and line-disposition rows above preserve every retained limit. | Owner acceptance {{OWNER_ACCEPTANCE_RECORD}}; delivery {{DELIVERY_READBACK_RECORD}}; certificate readback {{FINAL_COMMENT_READBACK_RECORD}}. |
```

This is a factual continuation, not an issue-closing instruction. Any separately
authorized issue-state transition is recorded by `{{ISSUE_STATE_RECORD}}`.

## 5. Registry dispositions — all PROPOSED

No cell in `IMPLICIT_STATES.md` is changed by this file. The exact targets below
apply only after the evidence and acceptance named in their conditions. The four
retained triples are deliberate: the body prescribes no unconditional broader
promotion for them, and repaired instruments do not establish all native behavior.

| Machine | Current D / I / V | PROPOSED accepted target D / I / V | Evidence and scope condition |
|---|---|---|---|
| ISM-BLD-007 | DWE / IMS / PEX | **EIV / EEV / EIV** | Filed §4.1 target: complete census, truthful structured ledger adjudication, mutation/negative controls, full supported-host receipts, G-18 and accepted P2. Native and other applicable obligations remain in the overall acceptance package. |
| ISM-BLD-005 | PEX / IMS / PEX | **EIV / PEX / EEV** | Filed §4.3 target: all-final index coverage, exact bounded dispositions, structural negatives and actual readback under accepted P3. Governance remains a process; the checker does not grant merge or closure authority. |
| ISM-BLD-009 | PEX / PEX / PEX | **PEX / PEX / PEX** | Retain codes. Record the accepted per-pin rule, acceptance locators, source/receipt identities and G-11 negatives. No central manifest or universal receipt verification is claimed. |
| ISM-PRAY-006 | PEX / IMS / PEX | **PEX / IMS / PEX** | Retain codes. Replace the active evidence reading of “three cases red” with the scoped repaired-harness evidence, while keeping the baseline observation as history. G-03 and accepted P1 distinguish the contained fault from healthy execution. Native modal focus/footer pixels remain outside this evidence. |
| ISM-PRAY-005 | EIV / HRS / HRS | **EIV / HRS / HRS** | Retain codes. Preserve lawful London successor and horizon control, frozen R0007 request evidence, and the accepted five-cell cross-run reuse; preserve its FAILURE/PARTIAL run label. |
| ISM-SKY-002 | DWE / PEX / PEX | **DWE / PEX / PEX** | Retain codes. Add only the accepted reveal/catalogue and intended-comparison evidence. R0035's scintillation/appearance ownership and the exact active residual debt remain. |

The following text is ready for a **PROPOSED** appendix at each corresponding
entry. It remains a proposal even when code and offline evidence are present.
Later accepted wording must name the actual acceptance/certificate and applied
record; do not silently remove the PROPOSED label during this execution.

### ISM-BLD-007 proposed text

> **PROPOSED (R0028 closure continuation).** D / I / V target EIV / EEV / EIV
> after independent review and owner acceptance. The registered population and
> exact declarations are identified by `{{POPULATION_MANIFEST_SHA256}}` and
> `{{LEDGER_SHA256}}`. Typed runtime/case evidence and independent scientific
> membership precede the sole ledger-credit transition; missing evidence cannot
> erase known failures. Full-host records: `{{LINUX_FULL_RECORD}}`,
> `{{WINDOWS_FULL_RECORD}}`, `{{HOSTED_FULL_RECORD}}`. Their verdicts and executed
> failure/nonexecution breakdowns remain separate. P2: `{{P2_DECISION_RECORD}}`;
> independent review: `{{INDEPENDENT_REVIEW_RECORD}}`. DG-1/DG-2 are the decided
> records in R0028 §§9–10, not pending new choices. Status cells remain unchanged
> until the accepted records transition.

### ISM-BLD-005 proposed text

> **PROPOSED (R0028 closure continuation).** D / I / V target EIV / PEX / EEV
> after accepted G-14 evidence and P3. The append-only index covers both final
> formats, exact line quotations, accepted source identities, corrections and
> disclosed reuse. SUPERSEDED and RETAINED-BOUNDED preserve the certificate's
> actual scope; no bounded certificate sets its retained field true. G-14:
> `{{G14_RECORD}}`; P3: `{{P3_DECISION_RECORD}}`. The R0028 final identifier and
> delivered source remain future observations until authorized publication and
> readback. Status cells remain unchanged.

### ISM-BLD-009 proposed text

> **PROPOSED (R0028 closure continuation).** Retain D / I / V PEX / PEX / PEX.
> The accepted per-pin rule and changed-predicate rationale are recorded in R0028
> §§2 and 6 and the controlling current reconciliation. G-11:
> `{{G11_RECORD}}`. The receipt names its actual source bytes and accepted parent;
> current input, historical input and derivative are distinguished. A passing
> pin is not general receipt-system verification. Evidence acceptance remains
> `{{REGISTRY_ACCEPTANCE_RECORD}}`; no code promotion is proposed.

### ISM-PRAY-006 proposed text

> **PROPOSED (R0028 closure continuation).** Retain D / I / V PEX / IMS / PEX.
> The three baseline red cases were caused by the two missing date-double methods;
> their repaired current observations are `{{G02_RECORD}}`. R002C contains the
> optional `weather-withdrawal` exception after calendar publication, so current
> discrimination also observes healthy absence of contained faults and rejection
> of each removed-method mutant: `{{G03_RECORD}}`, under `{{P1_DECISION_RECORD}}`.
> Keep the original red witness as historical. Retain the actual wrong-visibility
> residual and trigger; this evidence does not qualify native modal focus or
> footer pixels. No status cell changes.

### ISM-PRAY-005 proposed text

> **PROPOSED (R0028 closure continuation).** Retain D / I / V EIV / HRS / HRS.
> The lawful next-civil-date London fixture and displaced-horizon control are
> `{{G04_RECORD}}`; R0028-A1 preserves the accepted font-ingress request in its
> dedicated fixture. R0007 FINAL 6787290418 remains the authority for the five
> indexed reused cells. Run 42953929662 remains FAILURE/PARTIAL; no fresh native
> observation or wider R0007 acceptance is supplied. No status cell changes.

### ISM-SKY-002 proposed text

> **PROPOSED (R0028 closure continuation).** Retain D / I / V DWE / PEX / PEX.
> R0028 §15's reveal checks, independent five-star numerical witness and typed
> intended-comparison mutation ownership contribute only their recorded
> instrument evidence, confirmed at `{{QUALIFIED_HEAD_SHA}}` by
> `{{INDEPENDENT_REVIEW_RECORD}}`. They do not supply compositor, star-through-Moon,
> elapsed-motion or scintillation evidence. The R0035-owned synthetic-star and
> held-appearance failures/skips remain exactly disclosed in
> `{{LEDGER_ENTRY_REVIEW_LOCATOR}}`. No status cell changes.

### Count recomputation and application plan

1. Begin the accepted records change from current main, not this draft's earlier
   registry copy. Read the exact owner-accepted disposition and any intervening
   accepted work-order changes. Preserve unrelated accepted cells.
2. Apply the accepted R0028 triples to the six machine index rows and the matching
   per-entry status headers; update the active evidence descriptions with their
   actual records. Retained triples do not acquire a larger claim through wording.
   Preserve old observations and label the controlling continuation.
3. Mechanically parse the canonical machine index rows, keyed by unique ISM ID;
   validate each code against the registry vocabulary. Compare every counted
   index triple with its entry's applied status. Reject duplicates, missing
   counterparts or disagreement before emitting totals.
4. Recompute all D/I/V and domain totals from those actual entries. Exclude
   proposal-only entries, including ISM-MOON-021 while it is marked not counted.
   At preparation the accepted index has 118 entries; future admission must be
   justified by an actual accepted record, not by adding a proposal to the count.
5. Generate the Current counts tables from that parse. Never resolve a concurrent
   table conflict with hand arithmetic or a text merge. Each D/I/V column must
   equal the admitted unique-entry population, and domain totals must agree.
6. Retain the source commit, exact parsed ID/triple set, generated totals and
   comparison in `{{REGISTRY_RECOMPUTATION_RECORD}}`. Repeat after final integration
   of the records change. The eventual certificate/portfolio quotes that result;
   this draft deliberately supplies no forecast as an applied count.

## 6. Portfolio update drafts

The portfolio's original filing statement, dated execution status and §3
audit-baseline machine codes remain historical. Append one of the following
continuations at its actual phase; do not overwrite those records. R0028's
finding allocation remains PRA-F-06, PRA-F-27 and PRA-F-35.

### 6.1 Proposed residual execution continuation

```markdown
### R0028 residual execution — PROPOSED (2026-12-01)

R0028's earlier slices are recorded as merged and delivered while the residual
work remains open. The current preparation integrates PR 188 head
`cf69ab4994e603fb7ccb8cd37d0fd508d5bd62c8` with main
`7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3` on
`pro/r0028-closure-20261202`. Its scope is tests, qualification tools and documents.
The execution and proposed closure records are in the R0028 contract and its
closure plan/decision sheet. DG-1/DG-2 and build-both are decided; P1–P3 remain
PROPOSED. Full supported-host qualification, exact-candidate native confirmation,
whole-order review, acceptance and delivered closure records are distinct steps.
Earlier receipts and a controller-only hosted result are not the final package.
The registry has only proposed R0028 changes, with no status promotion here.
```

### 6.2 Accepted and delivered continuation — future template

```markdown
### R0028 accepted residual scope ({{RECORD_DATE_UTC}})

R0028 (issue 89): final certificate {{FINAL_COMMENT_URL}}, read back at
{{FINAL_COMMENT_READBACK_RECORD}}, accepts {{ACCEPTED_SCOPE_STATEMENT}}.
Pull request {{CLOSURE_PR_NUMBER}} delivered main `{{MAIN_MERGE_SHA}}`, tree
`{{MAIN_MERGE_TREE_SHA}}`; delivery {{DELIVERY_READBACK_RECORD}}.
Full Linux `{{LINUX_VERDICT}}`, Windows `{{WINDOWS_VERDICT}}` and hosted
`{{HOSTED_VERDICT}}` records keep their separate executed-failure/nonexecution
breakdowns. P1–P3 are recorded in the certificate. DG-1's documentation
dispositions and DG-2(a) remain the earlier decided scope.

PRA-F-06 is dispositioned by the accepted instrument/runner evidence and exact
remaining declaration debt. PRA-F-27 is dispositioned by the append-only
all-final index and scope-preserving line dispositions. PRA-F-35 records R0007's
owner-approved reuse and its original FAILURE/PARTIAL run; it is not a renewed
R0007 acceptance. The certificate retains every stated residual and evidence
ceiling.

Registry disposition: ISM-BLD-007 EIV/EEV/EIV; ISM-BLD-005 EIV/PEX/EEV;
ISM-BLD-009 PEX/PEX/PEX; ISM-PRAY-006 PEX/IMS/PEX; ISM-PRAY-005 EIV/HRS/HRS;
ISM-SKY-002 DWE/PEX/PEX, as accepted in {{REGISTRY_ACCEPTANCE_RECORD}}.
Application and recomputed totals: {{REGISTRY_RECOMPUTATION_RECORD}}.
Records follow-up: pull request {{RECORDS_PR_NUMBER}}, main `{{RECORDS_MAIN_SHA}}`,
delivery {{RECORDS_DELIVERY_RECORD}}. Actual issue state: {{ISSUE_STATE_RECORD}}.
Whole-contract statement: {{WHOLE_CONTRACT_COMPLETE_STATEMENT}}.
```

The future template must say **pending application** if the registry or records
follow-up has not yet happened. Do not call a records PR delivered merely because
the implementation PR was delivered. The §3 historical matrix need not be recoded:
its own introduction says those are audit-baseline values; this continuation and
the registry's accepted records supply the current disposition.

## 7. Acceptance and remaining authorization sequence

1. **Complete the authorized offline package.** Freeze the integrated source,
   preserve the whole current population and unchanged product scope, complete
   the baseline/final Linux gates, prepare the one native campaign, retain failed
   attempts distinctly, and fill actual offline evidence. Publish only the
   authorized new branch and draft PR; record its actual identity.
2. **Complete the independent exact-candidate assessment and hosted gates.**
   Review all active entries and open requirements; resolve blockers and bind
   any correction to the final source/evidence. The six-controller Windows job
   remains a subset. Passing it does not fill the full Windows or G-12 fields.
3. **Record P1–P3 and perform the owner-side evidence work.** The owner-side
   continuation supplies actual choices, the full supported Windows population
   and three-engine wet native campaign (six cells when diagnosis is needed). Diagnostic viewing is recorded only if performed.
   R0028 adds no aesthetic approval or five-judge-panel criterion. Route an
   observed native weather-policy conflict to R002F without changing the product.
4. **Respect the separate conditional merge commission.** The decision sheet
   records that the owner's agent may merge the tests/tools/documents after the
   exact-candidate independent assessment is clean and full local/hosted gates
   are green. That is a later authorized actor/transition, not authority exercised
   by this draft. Such a merge alone does not establish final R0028 acceptance;
   missing policy, Windows or native evidence remains missing.
5. **Accept the concrete final package at its actual scope.** The acceptance
   record binds source, final gate matrix, exact policy choices, review, all
   host-specific verdicts and residuals. If any final evidence is on different
   bytes, record and qualify the difference before treating it as one candidate.
6. **Observe the ordinary merge and delivery.** Record the actual merged head,
   main commit/tree and candidate comparison. Verify that exact merge's Pages
   build is `built` and its served `index.html` digest equals the merged tree;
   retain the delivery receipt. A previous merge's delivery cannot fill this row.
7. **Use the separately authorized certificate/issue procedure.** Once the
   approved text and delivery facts are concrete, publish only under the actual
   certificate commission, then read back its real marker, body, ID and Source
   binding. Issue-state changes require their own recorded authority; no closing
   keyword is included in these prepared records.
8. **Apply and deliver the accepted records follow-up.** Append the real
   certificate, scope dispositions and portfolio/contract continuation, apply only
   the accepted registry changes and mechanically recompute totals on current
   main. Review and deliver that documentation change under its actual commission;
   record its own merge and readback. Until then, retain the remaining-records
   placeholders rather than declaring them complete.

The controlling distinction throughout is source model, observed execution and
authorization. This file prepares their records without substituting one for
another. No status cell, historical certificate scope or unobserved result is
promoted by a draft.
