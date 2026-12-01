# R003F — Draft closure records

**PROPOSED ONLY. Refs #140.** These are unexecuted templates in the repository's
certificate/index form. They do not constitute a certificate, an owner decision,
an index entry, acceptance or a registry status change. The actual
`CLOSURE_INDEX.md` is unchanged. No issue comment is posted by this work.

Every `{{R003F_…}}` is a named, unobserved value. A later authorised recorder
must replace each from an exact evidence receipt, retaining its original verdict.
An unresolved placeholder prevents issuance. A justified pure-B0 non-applicability
must cite the selected-outcome receipt; it is never substituted with PASS.

## 1. FINAL certificate template

The first line below follows the existing index's SHA-bound `FINAL` form. Do not
publish it while any field is unresolved or any applicable row is unmet.

```text
<!-- R003F-FINAL-CERTIFICATE: {{R003F_BOUND_COMMIT}} -->
R003F — {{R003F_SELECTED_OUTCOME_DESCRIPTION}}
Refs #140

Status: {{R003F_FINAL_STATUS_AUTHORISED_BY_OWNER}}
Certificate date: {{R003F_CERTIFICATE_UTC}}
Whole-contract disposition: {{R003F_WHOLE_CONTRACT_DISPOSITION}}

Source:
  Filed baseline: a196351b401c73094f07f19fb1f6096942904f14
  Main re-anchor: 7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3
  Offline branch parent: 2bdc6f231f7d6afefb4e8e60eb3aa4235121a75a
  Exact qualified candidate commit: {{R003F_QUALIFIED_COMMIT}}
  Exact qualified candidate tree: {{R003F_QUALIFIED_TREE}}
  Capture source/runtime manifest SHA-256: {{R003F_RUNTIME_MANIFEST_SHA256}}
  Pull request and reviewed head: {{R003F_PULL_REQUEST_AND_REVIEWED_HEAD}}
  Adopted/evaluated product commit: {{R003F_BOUND_COMMIT}}
  Merged commit and tree, or explicit pure-B0 disposition:
    {{R003F_MERGE_OR_PURE_B0_DISPOSITION}}
  Inherited Moon composition owner's disposition:
    {{R003F_INHERITED_OWNER_RECEIPT}}

Owner decisions:
  G-F0 complete eight-variant evidence receipt: {{R003F_G_F0_RECEIPT}}
  B4 percentile protocol confirmation: {{R003F_B4_PROTOCOL_RECEIPT}}
  Selected rule and exact constants: {{R003F_G_F1_RULE_AND_CONSTANTS}}
  F_L: {{R003F_F_L}}
  F_U or explicit none: {{R003F_F_U_OR_NONE}}
  M_D: {{R003F_M_D}}
  E-S acceptance/rejection and measured bounds: {{R003F_E_S_DISPOSITION}}
  G-F2 T and D1 disposition: {{R003F_G_F2_RECEIPT}}
  G-F3 choice or pure-B0 non-applicability: {{R003F_G_F3_RECEIPT}}
  Exact owner-approved gate-D residual/amendment, or none:
    {{R003F_GATE_D_DISPOSITION}}
  Dated decision locator: {{R003F_OWNER_DECISION_RECEIPT}}

Qualification:
  Row matrix, full cell population and attempts: {{R003F_ROW_MANIFEST_SHA256}}
  Phase-1 causal-control receipt: {{R003F_PHASE1_RECEIPT}}
  Full P1 population receipt: {{R003F_P1_RECEIPT}}
  Gain/metric/adjudication negative controls: {{R003F_OFFLINE_CONTROLS_RECEIPT}}
  Local full-population verdict string and exact ledger:
    {{R003F_LOCAL_GATE_VERDICT_AND_RECEIPT}}
  Hosted full-population verdict string and exact subject:
    {{R003F_HOSTED_GATE_VERDICT_AND_RECEIPT}}
  Builds, V1 and pages checks or justified outcome applicability:
    {{R003F_BUILD_V1_PAGES_RECEIPT}}
  Earlier failed run 46300135521 / artifact 15326596441 disposition:
    {{R003F_FAILED_RUN_DIAGNOSIS_RECEIPT}}

Independent assessment and viewing:
  Exact source/evidence independent assessment: {{R003F_EXACT_REVIEW_RECEIPT}}
  Physical reviewer and physical verdict: {{R003F_PHYSICAL_REVIEW_RECEIPT}}
  Sequential skeptical judges 1–5 or more: {{R003F_SEQUENTIAL_PANEL_RECEIPT}}
  Regression judge and verdict: {{R003F_REGRESSION_REVIEW_RECEIPT}}
  Separate experiential verdict and stated limitations:
    {{R003F_EXPERIENTIAL_REVIEW_RECEIPT}}
  Owner viewing and selection: {{R003F_OWNER_VIEWING_RECEIPT}}
  Private local capture/sheet manifest SHA-256 only:
    {{R003F_PRIVATE_SHEET_MANIFEST_SHA256}}

Delivery:
  Outcome applicability: {{R003F_DELIVERY_APPLICABILITY_RECEIPT}}
  Exact merged index.html served-byte receipt: {{R003F_DELIVERY_INDEX_RECEIPT}}
  Exact merged offline.html served-byte receipt: {{R003F_DELIVERY_OFFLINE_RECEIPT}}
  Exact merged moon/moon-worker.js receipt: {{R003F_DELIVERY_WORKER_RECEIPT}}
  Exact merged moon/moon-host.js receipt: {{R003F_DELIVERY_HOST_RECEIPT}}
  Overall identical verdict or explicit pure-B0 no-product-adoption exception:
    {{R003F_DELIVERY_VERDICT}}

Residuals, amendments and limitations: {{R003F_RESIDUALS_AND_LIMITATIONS}}
Registry disposition receipt: {{R003F_REGISTRY_ACCEPTANCE_RECEIPT}}
Closure authority and dated instruction: {{R003F_CLOSURE_AUTHORITY_RECEIPT}}
```

### Row table to accompany the certificate

The certificate must distinguish observed PASS/FAIL/INCONCLUSIVE from owner
decisions, NOT_RUN and the explicitly selected B0 exceptions. Every row's record
must identify its cells, controls, evidence digests and exact subject.

| Row | Verdict / applicability | Evidence receipt |
|---|---|---|
| F-P0 | `{{R003F_F_P0_VERDICT}}` | `{{R003F_F_P0_RECEIPT}}` |
| F-NET | `{{R003F_F_NET_VERDICT}}` | `{{R003F_F_NET_RECEIPT}}` |
| F-GAIN | `{{R003F_F_GAIN_VERDICT}}` | `{{R003F_F_GAIN_RECEIPT}}` |
| F-KT | `{{R003F_F_KT_VERDICT_OR_B0_NA}}` | `{{R003F_F_KT_RECEIPT}}` |
| F-LEG-1 | `{{R003F_F_LEG_1_VERDICT}}` | `{{R003F_F_LEG_1_RECEIPT}}` |
| F-LEG-2 | `{{R003F_F_LEG_2_VERDICT}}` | `{{R003F_F_LEG_2_RECEIPT}}` |
| F-LEG-3 | `{{R003F_F_LEG_3_VERDICT}}` | `{{R003F_F_LEG_3_RECEIPT}}` |
| F-LEG-4 | `{{R003F_F_LEG_4_VERDICT}}` | `{{R003F_F_LEG_4_RECEIPT}}` |
| F-D | `{{R003F_F_D_VERDICT}}` | `{{R003F_F_D_RECEIPT}}` |
| F-DB | `{{R003F_F_DB_VERDICT}}` | `{{R003F_F_DB_RECEIPT}}` |
| F-INV-1 | `{{R003F_F_INV_1_VERDICT}}` | `{{R003F_F_INV_1_RECEIPT}}` |
| F-INV-2 | `{{R003F_F_INV_2_VERDICT}}` | `{{R003F_F_INV_2_RECEIPT}}` |
| F-INV-3 | `{{R003F_F_INV_3_VERDICT}}` | `{{R003F_F_INV_3_RECEIPT}}` |
| F-INV-4 | `{{R003F_F_INV_4_VERDICT}}` | `{{R003F_F_INV_4_RECEIPT}}` |
| F-INV-5 | `{{R003F_F_INV_5_VERDICT}}` | `{{R003F_F_INV_5_RECEIPT}}` |
| F-OUT-1 | `{{R003F_F_OUT_1_VERDICT}}` | `{{R003F_F_OUT_1_RECEIPT}}` |
| F-OUT-2 | `{{R003F_F_OUT_2_VERDICT}}` | `{{R003F_F_OUT_2_RECEIPT}}` |
| F-OUT-3 | `{{R003F_F_OUT_3_VERDICT}}` | `{{R003F_F_OUT_3_RECEIPT}}` |
| F-TR-1 | `{{R003F_F_TR_1_VERDICT}}` | `{{R003F_F_TR_1_RECEIPT}}` |
| F-TR-2 | `{{R003F_F_TR_2_VERDICT}}` | `{{R003F_F_TR_2_RECEIPT}}` |
| F-SURF | `{{R003F_F_SURF_VERDICT}}` | `{{R003F_F_SURF_RECEIPT}}` |
| F-REG | `{{R003F_F_REG_VERDICT}}` | `{{R003F_F_REG_RECEIPT}}` |
| F-OWN-1 | `{{R003F_F_OWN_1_VERDICT}}` | `{{R003F_F_OWN_1_RECEIPT}}` |
| F-OWN-2 | `{{R003F_F_OWN_2_VERDICT}}` | `{{R003F_F_OWN_2_RECEIPT}}` |
| F-REV | `{{R003F_F_REV_VERDICT}}` | `{{R003F_F_REV_RECEIPT}}` |
| F-DEL | `{{R003F_F_DEL_VERDICT_OR_B0_NA}}` | `{{R003F_F_DEL_RECEIPT}}` |

For a pure-B0 retention outcome, the words "B0 retained" and the measured
legibility limits must remain explicit. Do not describe it as a brightness fix.
Record the body's specific final row set and any owner-approved resolution of
the generic completion wording. F-KT keeps its existing product assertion;
F-DEL records the no-product-adoption exception rather than a fictional Pages
readback. Shared QA-tool qualification is still recorded. If the adopted tree
contains inherited or new product changes, use their actual owner/integration
and delivery gates instead of claiming the pure-B0 exception for those bytes.

## 2. Proposed closure-index rows

Append these to the real index only after the certificate actually exists and
its identifier, marker and bound commit have been read back. Placeholders must
never enter the real index.

### Certificates table

| WO | Issue | Kind | Comment | Marker | Bound commit | Contract |
|---|---|---|---|---|---|---|
| R003F | Refs #140 | FINAL | `{{R003F_FINAL_COMMENT_ID}}` | `<!-- R003F-FINAL-CERTIFICATE:` | `{{R003F_BOUND_COMMIT}}` | docs/state-contracts/R003F.md |

### Superseded contract lines table

The quote below must still match the contract when the row is issued. Obtain
the then-current line number mechanically; a stale line must fail the readback.
The index is append-only and must not rewrite this historical pending statement.

| Contract | Line | Quoted line | Superseded by |
|---|---|---|---|
| docs/state-contracts/R003F.md | `{{R003F_PENDING_LINE_NUMBER}}` | `` merge or delivery. `wholeContractComplete` remains false. `` | `R003F FINAL {{R003F_FINAL_COMMENT_ID}} ({{R003F_BOUND_COMMIT}}): {{R003F_EXACT_ACCEPTED_SCOPE}}` |

### Acceptance bases that are not fresh observations

Use a row only if the actual owner decision adopts a residual, an explicit
amendment or scoped historical evidence. Otherwise record that none applies;
do not manufacture an acceptance-basis row.

| WO | Rows | Basis | Authority | Locator |
|---|---|---|---|---|
| R003F | `{{R003F_NONFRESH_ROW_IDS}}` | `{{R003F_EXACT_RESIDUAL_AMENDMENT_OR_REUSE_BASIS}}`; no fresh-observation claim | `{{R003F_OWNER_AUTHORITY_SCOPE}}` | `{{R003F_DECISION_AND_CERTIFICATE_LOCATORS}}` |

No `FINAL-DELIVERED` row is drafted: a SHA-bound FINAL certificate gives an
unambiguous subject for either the explicit B0 retention outcome or a qualified
adoption. If the owner chooses another repository-supported marker, prepare and
review that exact row before insertion rather than inferring it.

## 3. Proposed registry dispositions

These are the §D.2 proposals only. They change no existing status code, index,
count, accepted fact or work-order ownership. A later accepted record must bind
the exact evidence and approved status transition.

| Existing entry | Proposed R003F addition after evidence | Evidence needed before acceptance |
|---|---|---|
| ISM-MOON-002 | Qualify the calendar-disc pixel portion of the historical verification gap, with measured geometry/masks and the exact evaluated rule | F-P0, F-LEG, F-INV-3/5, F-TR, F-REV; do not discharge unrelated geometry or earlier fault gaps |
| ISM-MOON-003 | Describe `textureUp`, `profileMode` and selection of calendar/reference within the existing host transaction | F-P0, F-SURF, F-DB; inherited composition ownership separately dispositioned |
| ISM-MOON-013 | Describe the linear-light calendar/physical table blend in both composition paths | F-P0, F-D/DB, F-INV and exact native path receipts; no new ownership credited to luminance |
| ISM-MOON-014 | Record that the admitted initial receiver calls the same selected scalar rule | F-SURF and actual initial-only/initial-to-refined captures; historical admission facts retained |
| ISM-MOON-017 | Cross-reference calendar presence, opacity and surface-tier evidence only | F-INV-1/3, F-SURF, F-REV; reveal policy unchanged |
| ISM-MOON-020 | Cross-reference `up == moonUp` and co-onset without changing the R0033 eligibility owner | F-INV-1 and F-DB, with all negative light cases; accepted R0033 status retained |
| ISM-SKY-037 | Record the measured header/strap/buckle mechanism and any exact E-S disposition | F-OUT-1/2/3 and owner E-S receipt; no CSS or glass-ownership change implied |
| New calendar-selection entry, identifier pending | Calendar / blend / physical regimes; selected rule; profile/tier/path dimensions; I1–I5; R0033 failure withdrawal | All applicable R003F rows, owner decisions and independent exact-subject acceptance |

**Proposed status (effective on acceptance):** Documented / Enforced / Verified
pending independent review, as the body's §D.2 proposes. It is not a present
status or an instruction to allocate an ISM identifier. The new prose is
appended under a PROPOSED heading in `IMPLICIT_STATES.md`; accepted registry
counts and existing code triples remain unchanged.

## 4. Evidence retention and issue boundaries

Keep the raw owner screenshot, controlled reproductions, private full cards,
clips, sheets, local manifests and private reviewer text out of git, PRs,
comments and Pages. The owner receives the locally generated pack through the
authorised private route. Public records may use only nonprivate evidence
identities/dispositions, without machine paths or private text. Hash binding
shows which bytes were reviewed; it does not itself qualify them.

This draft does not edit, post to, close, waive or amend the issue. Fresh native
evidence, all owner choices, exact independent review, merge authority and the
outcome-appropriate delivery/record steps remain explicit pending gates.
