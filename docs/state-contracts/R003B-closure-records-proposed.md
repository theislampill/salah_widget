# R003B terminal records — DRAFT / PROPOSED

Refs #125. These are preparation templates, **not issued certificates**, accepted
registry changes, closure-index entries or authority to merge/close. Every unobserved
value is a named placeholder. Do not copy a placeholder into an actual certificate.
The issue body, AGENTS and owner round-8 directive control; this file grants no waiver.

## Required order

Exact candidate → independent review → owner decision/visual approval → separate
ordinary merge (if adopted) → actual main qualification → successful Pages build →
identical public-byte readback → per-slice certificate → whole-order FINAL → explicit
issue closure. Contracts and registry must describe what shipped before closure.
Append-only index and portfolio maintenance point at the actual certificates; they
are not additional acceptance authority. Avoid closing keywords on product PRs.

## Per-slice certificate template

```markdown
# R003B-<SLICE>-CERTIFICATE — <TERMINAL_DISPOSITION>

Source: Refs #125; <GOVERNING_BODY_REVISION_OR_DIGEST>;
<APPROVED_AMENDMENTS_OR_NONE_WITH_DECISION_REFERENCES>.

- Slice: <S1_OR_S2>.
- Disposition: <MERGED_AND_DELIVERED_OR_DECLINED_OR_DEFERRED_OR_FOUND_UNJUSTIFIED>.
- Baseline commit/tree: <BASE_COMMIT_SHA> / <BASE_TREE_SHA>.
- Reviewed head/tree: <REVIEWED_HEAD_SHA> / <REVIEWED_TREE_SHA>.
- Independent reviewer and record: <REVIEWER_ID_AND_RECORD>.
- Physical fidelity verdict: <PHYSICAL_VERDICT_AND_EVIDENCE>.
- Experiential fidelity verdict: <EXPERIENTIAL_VERDICT_AND_EVIDENCE>.
- Owner decision and exact subject: <OWNER_DECISION_REFERENCE_AND_SUBJECT>.
- Acceptance table: <EVERY_SLICE_ROW_ID_VERDICT_EVIDENCE_AND_LIMIT>.
- Known limitations, failed/INCONCLUSIVE rows: <COMPLETE_LIMITATION_LIST_OR_NONE>.
- Adopted only: PR/head <PR_AND_HEAD>; main merge/tree <MERGE_SHA_AND_TREE>;
  qualification job verdicts <VERBATIM_JOB_VERDICTS_AND_NAMED_LEDGER>;
  Pages build <PAGES_BUILD_ID_AND_OUTCOME>;
  delivery identity <IDENTICAL_RECEIPT_FOR_EXACT_MERGE>.
- Non-adopted: delivery <NOT_APPLICABLE_WITH_OWNER_DISPOSITION_BASIS>;
  retained candidate <RETAINED_BRANCH_AND_COMMIT>;
  unmet rows <COMPLETE_LIST>; next trigger if deferred <TRIGGER_OR_NONE>.
- Combined tree, if later slice: <EXACT_COMBINED_TREE>;
  own-row rerun <RECEIPT>; BOTH S1-07 and S2-08 <JOINED_RECEIPTS>;
  relevant R0035 ES35-i <RECEIPT_AND_SCOPE>.
- Registry/contracts now match shipped state: <FILES_AND_COMMIT>.
- Rollback: <COMPLETE_AUTHORED_REVERT_AND_REBUILD_COMMANDS>;
  disclosed restored resampling/anchor lead <BASELINE_LIMITATIONS>.

No R003B claim resolves the owner-reported stippling; R0034 owns its record.
No claim closes or accepts R003C, R003D or R003E.
```

## Whole-order FINAL template (repository FINAL-DELIVERED form)

The marker is shown inside a draft code block deliberately. It is not an issued
comment. If either slice is non-adopted, its terminal disposition must be explicit;
"S1 declined, S2 delivered" does not mean S1 was completed.

```markdown
<!-- R003B-FINAL-CERTIFICATE -->
# R003B final certificate — <S1_DISPOSITION>; <S2_DISPOSITION>

## Source
- Governing body and owner amendments: <BODY_IDENTITY_AND_DECISION_REFERENCES>.
- S1: baseline <S1_BASE>; reviewed head/tree <S1_HEAD_TREE>;
  reviewer <S1_REVIEW>; owner decision <D_S1_RECORD>;
  per-slice certificate <S1_CERTIFICATE_ID>;
  merge/tree/readback if adopted <S1_DELIVERY_OR_EXPLICIT_NA>.
- S2: baseline <S2_BASE>; reviewed head/tree <S2_HEAD_TREE>;
  reviewer <S2_REVIEW>; reduced-motion choice <D_S2_RM_RECORD>;
  clip approval <S2_CLIP_APPROVAL_RECORD>;
  per-slice certificate <S2_CERTIFICATE_ID>;
  merge/tree/readback if adopted <S2_DELIVERY_OR_EXPLICIT_NA>.
- Later combined-tree review and acceptance: <JOINED_SUBJECT_AND_RECEIPTS_OR_NA>.

## Row-by-row disposition
<ALL_34_NUMBERED_ROWS_PLUS_CROSS_CUTTING_OBLIGATIONS_WITH_VERDICTS_AND_LINKS>
<INCONCLUSIVE_LIMITS_FAILED_ROWS_AND_EXPLICIT_OWNER_DISPOSITIONS>

## Truthful closure
Contracts/registry now describe the shipped state: <COMMIT_AND_FILES>.
Physical and experiential judgments: <SEPARATE_VERDICTS_AND_PANEL_RECORD>.
No slice is credited for resolving stippling. Sibling orders remain separate.
The two slices' terminal states above are <ACTUAL_DISPOSITIONS>, not inferred
from plans, implementation, a successful test process or an unissued draft.
```

## Closure-index rows to append AFTER real certificate publication

Do not put these placeholders into `CLOSURE_INDEX.md`. Its append-only rules apply.
A `FINAL-DELIVERED` marker has no SHA on the first line; the Source section and
merged-delivery table bind actual commits/trees. A `FINAL` alternative requires
its actual SHA-bearing marker. Choose the form matching the issued certificate.

| WO | Issue | Kind | Comment | Marker | Bound commit | Contract |
|---|---|---|---|---|---|---|
| R003B | #125 | FINAL-DELIVERED | <WHOLE_FINAL_COMMENT_ID> | `<!-- R003B-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R003B-S1.md; docs/state-contracts/R003B-S2.md |

| WO | Pull request(s) and reviewed head | Main commit | Tree of the main commit |
|---|---|---|---|
| R003B S1 | <S1_PR_AND_REVIEWED_HEAD_OR_NONADOPTION> | <S1_MAIN_MERGE_OR_NA> | <S1_MAIN_TREE_OR_NA> |
| R003B S2 | <S2_PR_AND_REVIEWED_HEAD_OR_NONADOPTION> | <S2_MAIN_MERGE_OR_NA> | <S2_MAIN_TREE_OR_NA> |

For any historical false-completion line actually superseded by the FINAL, append
its exact quotation, contract path and controlling certificate. Retained bounded
acceptance is not a superseded statement; identify its limitation and authority.
Record genuinely reused historical evidence as nonfresh with its exact acceptance
basis. No wholesale rewriting of historical contracts is authorized by this draft.

## Registry dispositions — PROPOSED, not effective

| Entry | On actual adoption | On non-adoption |
|---|---|---|
| ISM-SKY-037 / CI-02 | Record exact 325×530 DPR-1 canvas presentation, inner clip, disclosed DPR≠1 behavior and qualified consequences; link S1 certificate and delivery. | Keep shipped resampling description; link truthful declined/deferred/found-unjustified disposition. |
| ISM-SKY-035 fact (2) / CI-04 | Record pixel anchor with selected motion semantics and qualified registration bounds; preserve gates/opacities and hidden layers. | Keep shipped anchor/timing behavior and exact residual. |
| ISM-SKY-036 / visible Sun | Record actual target/presentation authority, unchanged body motion except an explicit (iii), interruption and snap evidence. | Preserve actual shipped transition description. |
| ISM-BLD-005 | Point to actual R003B certificate, exact delivered identities and limitations; no acceptance from this draft. | Point to terminal non-adoption authority and explicit absent delivery. |

No registry acceptance code/count is changed by preparation. Update the portfolio
only with actual terminal dispositions; do not label a draft branch delivered.

## Portfolio addendum after actual terminal disposition

Preserve the portfolio's historical filing/status paragraphs. Append the observed
execution date and a certificate pointer in its existing per-order style; do not
count a declined/deferred slice as delivered or add it to an accepted-success tally.
The actual CI-02/CI-04 state text must match the two observed slice dispositions.

```markdown
### R003B execution disposition — <OBSERVED_DATE>

- R003B (issue 125): <S1_TERMINAL_DISPOSITION>; <S2_TERMINAL_DISPOSITION>;
  [final certificate](<ACTUAL_WHOLE_FINAL_COMMENT_URL>).
  Delivered identities, if any: <ACTUAL_MERGE_TREE_READBACK_REFERENCES_OR_NA>.
  Declined/deferred slices remain expressly distinct from delivered success.
  This order makes no stippling-resolution claim; R003C/D/E remain separate.

| Candidate | Owner | State |
|---|---|---|
| CI-02 canvas 323×528 display of the 325×530 backing | R003B | <ACTUAL_S1_DISPOSITION_AND_CERTIFICATE> |
| CI-04 optics anchor versus body easing | R003B | <ACTUAL_S2_DISPOSITION_AND_CERTIFICATE> |
```
