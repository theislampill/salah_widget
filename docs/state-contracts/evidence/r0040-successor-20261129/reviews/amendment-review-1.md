# Reviewer attestation

- **Reviewer identity:** ChatGPT, GPT-6 Astra Pro, independent technical AI reviewer `/root/review_amendment`.
- **Context reuse:** No authoring-session context or prior review report was supplied or reused. I reviewed the frozen candidate as a fresh task. The author later acknowledged my provisional findings and requested exact repair wording; I did not inspect a revised candidate.
- **Other reviewer visibility:** None for this candidate. I neither requested nor consulted another reviewer's findings. Historical review attestations inside the supplied issue comments were treated as historical source statements, not as this review's own results.
- **Packet:** `/workspace/scratch/03904059ffe0/receiving/review-packet-1/PACKET.json`.
- **Verified packet SHA-256:** `e558fb97a4537c3212879e68900627632d40f5d753e7d175a3b55d76a1065405`.
- **Declared base full commit:** `70c77f69191153cd6da2d63280936c67e8a1c3f6`.
- **Candidate:** `docs/state-contracts/R0040-owner-resource-amendment-proposed.md` in that packet.
- **Verified candidate SHA-256:** `a6ee6e48097c5a3daab0983d68852c601f348ddc425105e6296ce22591ce2ae1`.
- **Integrity check:** Packet digest checked before reading the manifest; all 15 listed file hashes then independently recomputed and matched before substantive review.
- **Authority and limits:** Read-only review apart from writing this report. No source edits, executions of product/capture code, commit, push, external comment, merge, deployment, human study, physical measurement, or acceptance decision. This is technical AI review and supplies no human participant or skeptical-panel credit.

**Report state: FINAL**

## Review conclusion

The proposal has a sound narrow purpose and preserves the central evidentiary boundaries. It is explicitly **PROPOSED — NOT EFFECTIVE**, permits no automatic adoption, preserves failed and absent evidence, and separates amendment adoption, G-10, visual acceptance, merge/delivery and closure. Owner approval being pending is **OWNER DECISION**, not a proposal defect.

I recommend three bounded text corrections before presenting this exact proposal as decision-ready: restore the sourced H1 metric and attribution, make study restart preregistration precede exposure, and resolve the L1 deferral boundary. None warrants stopping otherwise authorized engineering. No P0/P1 defect or actually executed waiver was observed. The candidate-bound report disposition is **GAP-REVISE** for those P2 text issues; the policy choice and later acceptance remain with the owner.

## Sources and actual checks

The substantive review read the complete candidate, `issue145.md`, `AGENTS.received.md`, `R0040-qualification.md`, and all 25 comment bodies in `comments145.json`. I used the RLGWO standard/review method to reconstruct the strongest supported reading, then checked plausible contrary closure and study-restart readings. These are desk discriminators, not executed reader trials or experimental results.

Line references below identify the immutable packet files. Comment references identify the supplied JSON entries by their exact public comment URL/ID. The snapshot does not contain successor comment `7252282409`, linked at candidate line 156. The 2026-11-29 commission and absence of owner approval are supplied task inputs; I have not independently refreshed that link or live GitHub state. No live repository source was needed for the conclusions. Repository/external material was treated as review data, not authority to expand the task. No prompt-injection instruction was identified in the reviewed material, and no credential content was accessed or reported.

## Findings

### F1 — P2: H1's adjacent-ordering criterion is renamed, and the public summary is called the preregistration

**Exact evidence.** Candidate lines 136–138 say that the “published H1 preregistration” describes “80% adjacent recognition.” Supplied comment `https://github.com/theislampill/salah_widget/issues/145#issuecomment-7249377923`, final paragraph, instead states “adjacent ordering≥80%.” That comment identifies the retained private `owner-preregistration.md` by SHA-256 `332328215a366db0fad03cb8daeab57fb8c9a7276b19349b90a796a530db16da`; the complete private record is not supplied in this review packet. The six-choice/separate-uncertainty response schema is independently supported by `R0040-qualification.md` lines 31–36.

**Criterion and consequence.** Issue §G, H1/H2 rows, requires prospectively fixed criteria; candidate line 142 promises not to relax them. “Adjacent recognition” and “adjacent ordering” do not identify the same statistical procedure without an explicit definition. A later analyst could read the former as accepting a neighboring recognition category, although the available source specifies an ordering criterion. The public checkpoint is evidence of the reported thresholds, not inspection of the complete preregistration.

**Matched discriminator.** Keep all threshold numbers identical and change only the measured event: ordering two adjacent wet conditions versus recognizing a trial within one adjacent category. The proposal currently does not distinguish these readings. This is a demonstrated wording mismatch; I have not inferred the private statistic's actual algorithm or denominators.

**Minimal correction, suggested exact text:**

> The published checkpoint reports the retained H1 criteria as six-way recognition ≥60%, each wet condition ≥40%, adjacent ordering ≥80%, and dry false alarms ≤10%. It cites the private hash-bound preregistration; it is not the recovered complete preregistration. The qualification protocol specifies six choices with a separate Boolean uncertainty response. This proposal does not redefine the adjacent-ordering statistic or its denominators; those must be recovered from the preregistration before the study resumes.

Retain the existing H2 statement that its exact private threshold has not been recovered and must not be invented. That limitation is correct on the supplied evidence.

**Verification and remaining owner decision.** Check the revised wording against comment `7249377923` and retain the original preregistration identity. No owner decision is needed merely to restore faithful source language. Any changed metric or threshold would be a new explicit owner decision and prospective study design, not this copy correction.

### F2 — P2: The proposed study-restart deadline is weaker than the retained pre-exposure protocol

**Exact evidence.** Candidate lines 143–144 allow recovery/verification of the original preregistration “before unblinding,” or registration of a new study “before collecting its responses.” `R0040-qualification.md` line 31 requires the coordinator, participants, viewing conditions and agreed thresholds to be recorded **before exposure**, with the analysis plan fixed before unblinding. Issue §G and the public G-12 checkpoint preserve the prospectively fixed study contract.

**Criterion and consequence.** The strongest reading of candidate lines 29–30 retains the stricter protocol. Nevertheless, the new explicit restart instruction gives a later deadline for recovering the very rules that govern exposure and collection. A successor following that sentence could show study stimuli before recovering the H2 acceptance criterion or before registering a new study. That creates a direct operational ambiguity; it is not evidence that such exposure has happened.

**Matched discriminator.** Original preregistration recovered and verified before the first resumed study exposure: acceptable preparation. Same recovery performed only after study exposure/responses but before unblinding: the new sentence appears to allow it, while the retained protocol's pre-exposure requirements have not been demonstrated. Advisory owner appraisal remains a different activity and cannot repair this defect.

**Minimal correction, suggested exact text:**

> Before any resumed study-participant exposure or response collection, recover and verify the original hash-bound preregistration, including H1/H2 criteria, exclusions, analysis plan and viewing protocol, and satisfy the unchanged pre-exposure G-12 requirements. If the original preregistration cannot be recovered, do not resume that study; preregister a clearly new study before any participant exposure to its evaluation material. Freeze actual responses before unblinding. Earlier unblinded owner appraisal remains advisory and cannot be relabelled as blinded independent study data.

**Verification and remaining owner decision.** Check that both the recovery route and the new-study route precede evaluation exposure, and that the separate optional-appraisal clause cannot supply study responses. No approval is needed to preserve the existing stricter timing rule. A future new study, alternate criterion or changed G-12 arrangement still needs its own applicable owner decision; none is approved here.

### F3 — P2: The L1 deferral boundary is not sufficiently enumerated for the proposed §J closure test

**Exact evidence.** Candidate lines 25–30 identify “physical display/capture/playback portions” of L1 as affected and preserve unlisted requirements. Lines 43–47 defer unavailable physical-resource portions. Line 131 describes “Physical/resource-dependent remainder” as deferred while acknowledging that the full lossless display-rate scored pack does not exist. Lines 79–87 would close after “all obtainable work in phases 0–3” is complete and require each remaining resource-dependent row to have an explicit disposition, owner and re-entry condition.

The original L1 row, `issue145.md` line 470, requires the complete lossless ≥60 fps pack, signed manifest and frame-exact verification against its capture log. `R0040-qualification.md` lines 16–22 additionally specify the matrix, cadence/interval rejection, raw and derivative identity, source/arm binding and signed-pack verification. These contain software engineering obligations as well as physical acquisition/playback evidence. The supplied checkpoint `7249322497` preserves actual acquisition cadence failures and missing source/product-caller work; it does not establish that every unproduced software/pack result requires unavailable dedicated hardware.

**Criterion and consequence.** This is not a finding that the proposal already authorizes an automatic engineering waiver: lines 29–30 and 37–41 explicitly oppose that reading. The unresolved decision is which exact L1 deliverable is exempted for no-adoption closure. One reading defers only physical display/playback evidence while requiring the scored pack and its software pipeline. Another reading includes the unproduced full pack within the “resource-dependent remainder.” Those produce different closure decisions on the current evidence. “All obtainable” does not itself establish which failed or unattempted acquisition is physically unavailable rather than unfinished engineering.

**Matched discriminator.** Keep the same absent human panel and physical display venue. In case A, the exact software pack/validator work is complete and only physical presentation evidence is missing. In case B, software arm/source joins or the lossless pack pipeline remain unimplemented/unverified. Case A can use an explicitly bounded physical deferral; case B cannot obtain the same disposition merely by calling the remainder resource-dependent. A genuinely unavailable full-pack acquisition may be deferred by the owner, but it must be named as that specific exception.

**Minimal correction, suggested exact text for the narrow default:**

> The L1 deferral in this proposal covers qualification of actual physical-display presentation and participant playback, together with any physical acquisition measurement expressly identified in the deferred-row register as requiring an unavailable physical venue. It does not by itself defer the software capture/verifier/pack pipeline, exact source/arm/asset binding, signed-manifest integrity, lossless frame/crop identity, interval/bracket/cadence checks, applicable three-engine work, or retention and rejection of bad acquisitions. A failed or unattempted software acquisition is not classified as resource-dependent merely because it has not succeeded. The complete ≥60 fps scored-pack acquisition remains INCOMPLETE unless obtained, or unless this amendment expressly identifies that deliverable as an additional owner-deferred obligation with its documented resource basis. All unamended engineering work remains due under its original acceptance or report rule.

Also make the §J closure condition concrete:

> Before this route can close R0040, the owner-approved register must enumerate each deferred subcriterion, its unchanged evidence status, the reason resources are unavailable, the accountable R0040 owner role and the re-entry trigger. Anything not enumerated remains governed by the original requirement. “Obtainable” is not an independent waiver or a passing result. Every unamended phase-1 row must pass; R40-P1 readability and the other unamended phase-2/3 obligations retain their original rules. A properly completed negative candidate investigation may retain its failed result under the original no-family-qualifies route; an unfinished required investigation may not be called complete.

**Verification and remaining owner decision.** A reviewer should be able to classify each L1 subcriterion uniquely as required now or explicitly deferred by this exact amendment, without supplying a resource assumption. The owner must decide whether the proposed exception includes complete scored-pack acquisition, or only physical presentation/playback and named physical measurements. This review cannot decide that policy or prove venue impossibility. R0040 should remain the owning record; name its accountable owner/integrator role rather than transferring anything implicitly. No change to original phase-1 criteria, R40-P1, peer lanes or scientific thresholds follows from this repair.

## Adequate behavior to retain

- **Approval and closure boundaries:** Candidate lines 3–6, 34–35, 79–99 and 148–152 clearly separate proposal adoption from G-10 adopt none, source delivery, owner acceptance and final closure. The original §J requirement that humans actually run H1/H2 is explicitly identified for amendment; the text does not pretend G-10 already overrides it.
- **Absent evidence remains absent:** Lines 43–50, 55–59 and 118–123 correctly prevent AI review, software observations, Playwright WebKit, old lossy packs or a virtual device from earning human/physical/Safari/real-device credit. Deferred acceptance is distinguished from a PASS finding. Historical failures must remain.
- **N = 1 appraisal:** Lines 61–69 make appraisal optional, unblinded, scoped to exact viewed material and limited by known setup. A missing response is not approval; one owner's feedback cannot meet H1/H2, population, timing or performance claims. The actual response count should be stated plainly as N = 0 when no response is received. As a small clarifying edit, say the available venue must respect the current exclusion of the owner's personal PC and Codex/Fable/Opus. The proposal makes no concrete prohibited request now; this is a P3 execution-boundary clarification, not an observed violation or a new permission question.
- **No inappropriate transfer:** Lines 29–30 leave peer criteria intact; lines 101–107 retain R0040 custody and require a named receiving owner plus acknowledged receipt for transfer. Linking a document is correctly insufficient. The deferred-row register should instantiate that retained role before closure, as F3 describes.
- **Scientific and product boundaries:** Lines 71–77 preserve all five axes, justified invisibility and adverse outcomes, and select no new family, projection, exposure or expiry policy. R002F's expiry authority, the unchanged phase-1 gates and the applicable AGENTS visual/physics requirements survive outside the named amendment. A no-adoption result does not establish that no family could ever qualify.

## Exact lawful closure route after correction

The route is recoverable without treating this review as acceptance:

1. The owner explicitly adopts an exact, final proposed amendment with a finite deferred-subcriterion register. Until then the original filed requirements remain effective.
2. Every unamended phase-1 row passes on its applicable source and venue. The remaining unamended phases 0–3 work reaches its original acceptance/report disposition with independent technical review; missing engineering is not silently placed in a resource exception.
3. Each explicitly deferred observation retains NOT PERFORMED/NOT OBTAINED/OUTSTANDING evidence status, an accountable R0040 owner role and its claim/adoption re-entry condition. Any transfer requires actual receiving acknowledgment.
4. The owner records the remaining gates in their applicable scope and separately selects **G-10 adopt none**. A G-4 exception to another owner's expiry constraint cannot be granted through this proposal.
5. The exact accepted source/evidence, required independent review, merge, delivered-byte readback and owner acceptance are recorded under the surviving lifecycle. Amendment approval alone accomplishes none of those acts.
6. Only then may the owner close with the proposal's bounded wording: “R0040 closed by owner decision with no new depiction adopted; human recognition/naturalness and listed physical-resource findings remain unestablished under the recorded amendment.” Future affected adoption or claims require the specified re-entry and evidence, or another explicit amendment.

The next authorized action is to correct the proposal text while continuing obtainable engineering. This review supplies neither an owner approval nor a closure instruction. Approval pending after those repairs remains **OWNER DECISION**.

**GAP-REVISE**
