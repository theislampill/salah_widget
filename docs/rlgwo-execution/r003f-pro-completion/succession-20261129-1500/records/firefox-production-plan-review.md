# R003F Firefox production plan — independent cold review

Report state: FINAL

**Disposition: GAP-REVISE.** The four-path byte-custody slice and the next single integrated health increment are proportionate. Two concrete failure-contract gaps must be resolved in the plan before its source work is dispatched: the seal result cannot represent the manifest's own partial custody, and ambiguous descriptor-close failure has no safe ownership policy or adequate discriminator. These are bounded revisions to this same cell. They do not call for another extraction layer, another controller, new clocks, or a second PNG authority.

Reviewer attestation:

- reviewer_identity: /root/firefox_production_plan_review
- requested_model: inherited Pro executor configuration, no model override
- actual_model: host-reported GPT-6 Astra Pro; not independently verified backend/provider telemetry
- identity_evidence: self-report, with root's explicit spelling supplied during this review
- authoring_context_reuse: no
- other_reviewer_output_seen: no independent review of this frozen plan; the packet's previously completed source-review identities are historical inputs, not another verdict on this plan
- base_sha: 9ff1d891a7858e4a2b926625b7c84eb9af982ad3
- head_sha: 4e342402b8157403cfeb6d3d0a6cfa583ac33029
- head_tree: 6d237ebab362a89d5924555b260bc1c747ba2664
- role: ordinary separate non-author model review, not the internal audit-assess route

The two commits resolve locally and the base is the head's direct parent. They identify the source context, not an implemented sink. The reviewed design is the separately hashed planning packet below. Root remains the sole controller and owns continuity, reconciliation, dispatch, publication and closure. This report provides no human, physical, F-REV, F-DEL, G-F0 or native acceptance.

## Scope and read-only confirmation

Reviewed the complete 332-line plan as a cold reader and weak executor, then inspected original capture/write/error seams, the complete current caller, raw PNG consumers, the collector's sealing and projection seams, current decoder ownership, original context routing, selected peer writer/clock contracts, and actual product route source. The review asks whether the proposed utility has a useful finite consumer and whether a literal implementation could overstate custody, ownership, completeness or permission.

No source, index, refs, configuration, controller, mirror, frozen plan or peer receipt was changed. No project source, candidate, test, real-filesystem fixture, browser, server, native acquisition, decoder, supervisor or build was executed. No package, worktree, browser tab, runtime, lock, lease, subordinate reviewer or external service was acquired. Short-lived read/metadata commands were awaited. The only writes are this report, its assigned sibling evidence directory, and the assigned run resource record.

The current authority capsule supplied by root is G0013 at dispatch, followed by authorized local commit 4e342402b8157403cfeb6d3d0a6cfa583ac33029. I did not operate or independently renew a controller. No actual child compaction occurred during this review. Root's separately active transport/publication work is outside this report.

## Exact packet and independent identity result

| Frozen input | Bytes | SHA-256 |
|---|---:|---|
| firefox-production-plan.md | 65,852 | 290822b116dcc63068879f2fe11a8c3d822cd3ecef25dd36dea9c022995b6d71 |
| firefox-production-plan/bindings.json | 30,780 | 04f33fa5e7d9dcc838d0635ddcc267d545be93d34805dfa2898da5f33b298623 |
| firefox-production-plan/control-matrix.json | 15,554 | f51c5209b20c76b3410743ffcfdd7412048250da6fa244a5347202981ab4d76a |
| firefox-production-plan/verification.json | 10,000 | 8e3cba72bee612b405ecb57e8d71b2cb04143746473f1de191bee3bc8f695481 |
| firefox-production-plan/FREEZE.json | 2,410 | 44fae6dae4298bb7837a8253a8e10b3fa16ca8c163f4dcfea8b9c80bbfa9834f |

All five dispatch identities matched. Independent Python byte hashing and read-only Git object reads also established:

- All seven members listed by FREEZE match their size, SHA-256 and Git-blob identities.
- All 61 bound input files match their size, SHA-256 and Git-blob identities.
- All 15 source spans match their line selection, exact byte offset, length and hash.
- All four prospective preimages match, including actual absence checked without treating a dangling symlink as absent.
- All 34 repository input files match both their locally stored Git blobs and the exact committed contents at 4e342402b8157403cfeb6d3d0a6cfa583ac33029.

The seven freeze members and 61 bound inputs form 68 independently checked file records; they are not 68 behavioral tests. The author's 94/94 report was inspected as a packet-identity result, not adopted as proof of filesystem behavior. The author's verification script was read, not run: it would rewrite a frozen input. Independent output is in firefox-production-plan-review/identity-checks.json. Semantic read scope and recovered/truncated-read accounting are in firefox-production-plan-review/read-inventory.json.

**Baseline reconciliation note:** plan line 19 still calls the inspected checkout HEAD 9ff1d891/tree8340c5b plus accepted B0 overlay; bindings.baseline and the current local objects identify committed 4e342402/tree6d237eba. All enumerated source bytes and preimages are unchanged, so this is not a new source defect or a reason to restore the old registry. In the revised packet, distinguish the earlier inspection point from the final bound committed baseline explicitly. Root still rechecks its live preimages before dispatch. This note alone would not warrant GAP-REVISE.

## Required findings

### F1 — The closed seal schema loses the manifest's own partial-custody outcome

Status: GAP. Priority: P1 for this planned custody interface. Category: correctness, failure evidence, interface design. Classification: introduced by the proposed plan, not a demonstrated defect in existing source. Confidence: high, from an internally contradictory closed schema. Effort: bounded plan/schema and targeted-control revision.

**Evidence.** Plan lines 154–160 require every created failed pending file to remain and its actual state/observed extent/hash to be recorded when safe. The manifest uses the same internal custody path, but its pre-publication snapshot excludes itself. Its artifacts array is explicitly limited to the eleven caller slots. The exact seal return at line 162 contains only manifest, manifestAcknowledgment, postManifestFaults, descriptorsClosed and the scope ceilings. The acknowledgment is null on failure, while fault rows contain ordinal/operation/name/stage/code, not retained-file identities. C23–C30 exercise file faults but do not explicitly exercise this schema problem during seal's own manifest publication.

**Concrete failure traces.** First, seal serializes its manifest and writes part of its pending file; a write or file-sync failure follows. Second, seal completely stages that file, links the final manifest, and then final readback or pending-link removal fails. In either trace the already frozen manifest has no self row, the positive manifest acknowledgment is null, and the remaining return fields cannot express which own pending/final file exists, its actual observed extent/hash/device/inode, or which observation is unavailable. Recording only a fault code does not satisfy the stated inventory contract. This remains a problem even when the wrapper faithfully journals the complete returned object: the necessary evidence was never in that object.

The same distinction matters for descriptorsClosed. A pre-publication manifest cannot truthfully assert that every descriptor used to publish itself, including the held directory descriptor, has already been closed. A later final-directory close failure must remain a later observation, even when the final manifest file exists and its byte acknowledgment succeeded. The plan recognizes pre/post timing, but must make the value and scope of this field unambiguous.

**Impact.** The component intended to preserve negative evidence loses structured custody of its final negative, precisely when an outer journal is required. A literal executor could return a failure-shaped envelope while the wrapper cannot locate or classify the sink's own retained evidence. It could also confuse a successful file acknowledgment with successful sink finalization. No native acquisition is needed to demonstrate the schema defect.

**Required countermeasure.** Add one separately bounded manifest-custody outcome to the seal return, outside the bytes being hashed. It should bind the expected serialized manifest bytes/hash and report actual pending and final name states, with observed identity/extent/hash only when safely established and explicit null/unknown values otherwise. It must describe both links when both remain. Retain the successful acknowledgment as a distinct value. Carry final fault count/truncation and final descriptor disposition without rewriting the on-disk snapshot. Freeze the pre-publication meaning of manifest.descriptorsClosed, or give its narrower pre-publication scope an explicit name. The wrapper's outer journal then receives the exact post-manifest outcome; no self-hash cycle, rewritten manifest, extra arbitrary-path writer or new process authority is needed.

**Owner/source and route.** Plan author revises section 4, the exact seal/manifest shape, and the finite control matrix. The eventual source owner implements only the same four-path cell. Root reconciles the revised frozen packet and obtains bounded rereview. No canonical R0040 schema is changed by this recommendation.

**Required verification.** Add finite seal-path vectors for (a) a partial pending manifest, (b) a published negative manifest with both names retained, and (c) final directory-close failure after manifest publication. Each asserts exact returned path/state/known-or-unknown evidence, no positive overall closure, no overwrite or repair, and immutable repeated seal with zero new I/O. These can be explicit subcases of the existing finalization group; they do not justify multiplying every fault across every slot. They are prospective controls and were not run here.

**Remaining risk after revision.** The outer wrapper must actually retain the returned negative in its independent journal. A correct in-memory outcome cannot prove that future outer write or authenticate image origin.

### F2 — Close-error ownership is underspecified and C25 misses descriptor reuse

Status: GAP. Priority: P1 for descriptor ownership. Category: resource correctness, cleanup safety, test adequacy. Classification: introduced plan ambiguity; no implemented sink bug is asserted. Confidence: high that the policy and discriminator are missing; no actual OS incident is claimed. Effort: bounded lifecycle specification and fault vectors.

**Evidence.** Plan lines 120, 130, 150 and 156 require close attempts, retained close failures, continued writes to unused JSON slots, and seal-time closure of every still-owned descriptor. C25 says to fail the first owned file close and then exercise reserved seal cleanup, plus a persistent failure vector. Neither text defines whether a throwing close has left its numeric descriptor live, has already released it, or has transferred it to an unknown state. Constructor failures after opening the directory descriptor also lack an explicit no-return ownership/cleanup rule.

**Concrete counterexample for the prescribed harness.** Its bounded filesystem wrapper can delegate the actual close, then throw. A later operation can reuse that descriptor number. If the implementation retains the raw integer merely because close threw, seal may close a later file or unrelated handle, or regard a subsequent EBADF as proof that the original close was successful. Conversely, a throw-before-delegation vector leaves a live handle. Those cases need different evidence dispositions; a close exception alone does not prove continued ownership. This is a specified fault-model counterexample, not an executed fixture or a claim that a particular Linux error occurred here.

The source context reinforces why this matters: the received R0040 initial-witness contract at lines 76–81 explicitly preserves open-but-unretained and failed-close outcomes. That is a relevant ownership lesson, not permission to reuse its Python producer or transfer its tests to this utility.

**Impact.** Blind retry can exceed the sink's cleanup authority; assuming success can hide a leak; retaining an ambiguous descriptor forever while continuing to open other files can create a misleading final ownership census. These outcomes undermine the advertised descriptorsClosed observation and could interfere with the eventual caller process despite an otherwise correct byte hash.

**Required countermeasure.** Specify an explicit descriptor lifecycle for the supported Linux/Node API, including acquisition before ownership transfer, every error between open and registration, a close attempt, and the closed or uncertain disposition. Retire or quarantine an ambiguous numeric handle before it can be blindly reused as cleanup authority. A safe close-once policy with a sticky negative is one possible design; any retry needs separately established continued ownership, not the raw integer or a later EBADF. Preserve the original close failure even if later containment succeeds. The constructor must attempt safe cleanup of acquired-but-unreturned descriptors, identify the retained child-directory outcome to its caller, and never return a positive sink after failed ownership verification. There is no need to add disposal that deletes evidence.

**Owner/source and route.** Plan author revises the constructor/error/seal clauses and C25/C33 (or explicit finite replacement cases). Source owner later applies that policy in the same module. Root owns disposition of any unclosed/unknown resource; a child does not acquire broader cleanup authority.

**Required verification.** Distinguish throw-before-real-close, real-close-then-throw with deliberate descriptor-number reuse, and failure between opening and ownership transfer. Assert that no reused or unowned descriptor is closed by seal, original failures remain visible, cleanup attempts stay bounded, and descriptorsClosed stays false whenever closure is not established. The test harness may clean its own deliberately retained resources after recording the negative, but that cleanup cannot convert the sink result to PASS. No product process or browser is required. None of these controls ran during review.

**Remaining risk after revision.** Close errors and hard I/O stalls cannot be made reliable or interruptible by a JavaScript timer. Existing caller timing and independent supervisor containment remain separate requirements.

## Additional bounded clarification and residuals

| ID / disposition | Evidence and consequence | Smallest action |
|---|---|---|
| C1 — clarification, not a third implementation blocker by itself | Plan lines 97, 128–130 and C35 check a canonical private parent and bound child identity, but pathname operations are not automatically anchored by merely holding a directory descriptor. C35 changes the directory between calls, not between a check and a path effect. | State the trusted stable-ancestor/cooperative-writer precondition for the full operation, or select a descriptor-anchored Linux path strategy. Do not claim resistance to an in-operation ancestor replacement from the between-call test. The existing same-UID/kernel/filesystem exclusion should remain explicit. This is a scoped custody limitation, not a request for a generic filesystem security subsystem. |
| C2 — finite test mapping clarification | Line 114 requires unsupported-platform rejection without skips; the frozen 42-row matrix has no explicit non-Linux setup. | Map that already required rejection to a bounded VM process-platform subcase, and label actual filesystem positives Linux. No platform exclusion, installation or native acquisition is needed. |
| C3 — baseline reconciliation | Plan line 19 and bindings.baseline name different inspection/commit states; all file preimages actually match 4e342. | Label the old inspection and final freeze separately. Preserve root's shared-registry semantic rebase rule; never restore the entire old registry. |

For C1, exclusive hard-link publication does correctly prevent overwrite of an already present final file or symlink. That property does not depend on a separate existence check and should not be weakened. Symlink/nonregular final reads remain no-follow/nonblocking with descriptor identity checks. An adversarial same-UID writer is expressly outside the claimed authentication boundary; no recommendation here turns local file hashes into malicious-producer authentication.

## Accepted design and source compatibility

| Status / subject | Inspected evidence | Review conclusion and limit |
|---|---|---|
| PASS — useful immediate source slice | Plan sections 2–4; current caller lines 25–61, 331–333, 401–418 and 477–480 | A bounded Buffer-to-file channel fills a real missing interface. The current caller accepts only synthetic-memory acknowledgments and forbids a real PNG result; direct substitution would be false. The proposed utility remains a subordinate file owner. |
| PASS — original main-image publication seam | Original capture lines 631–642 and 663–685; plan rows 9–12 | Screenshot returns before post-state assertions; main PNG is originally written only after those assertions and before census. Early private staging is accurately labeled added treatment. Failed post-check bytes remain pending; later census failure leaves the original main file retained. |
| PASS — negative/error metadata semantics | Original capture lines 686–708; plan lines 150–154 and operation rows 13–18 | Original error/state/elapsed and literal diagnostic screenshot options remain distinct. Original .json precedes close; caller -original/-final receipts are additive. Storage success does not replace original capture failure. Custody failure must reach the typed output-custody latch before ordinary diagnostics. |
| PASS — exact filename and population separation | Original file function line 476; caller lines 499, 520, 550; plan lines 95–112 | Four PNG slots, seven JSON slots and one sink manifest are a finite namespace. x/x-original and caller-final collisions are real derived-name hazards and are expressly rejected. Original .json is not overwritten by an additive caller receipt. |
| PASS — raw consumer and decoder ownership | r003f_hidden_raw.py lines 80–143, 186–205; r003f_hidden_core.py lines 80–95, 269–307; r003f_hidden_png.py lines 26–41, 125–173; r0040/png.cjs lines 9, 15–29, 141–175 | The consumer needs actual nonempty PNG bytes, matching metadata digest, role/science comparability and separately bound session provenance. Error metadata is rejected. The current canonical decoder remains the only decoder. Malformed/empty bytes may be custody evidence without becoming a valid image; the two B0 delivery pages do not constitute the four hidden-control roles. |
| PASS — snapshot and bound design | Plan lines 95, 112, 118–124; C03/C04/C12–C18 | Rejecting proxies/accessors and shared backing, using captured typed-array accessors, and copying before filesystem callbacks address real ownership hazards. Ordinary Buffer shadow properties cannot select a different byte range. Four 64MiB plus seven 3MiB plus 64KiB equals exactly 290,521,088 possible owned payload bytes. Hard links do not duplicate that payload. |
| PASS — finite exclusive-write design | Plan lines 120–130; C20–C30 and M01–M04 | Short writes, exact EOF/hash readback, fsync, no-follow regular objects and exclusive link publication are meaningful observable controls. They are prospective; no implementation or filesystem behavior has yet passed. F1/F2 cover the missing failure contracts. |
| PASS — current caller refusal control | Actual caller admission lines 331–333; actual fixtures planFor lines 37–39; plan C39 | The stated real API call with host fixture must produce session-admission/FAIL_SOURCE_CONTROL before creation because the new sink tag is private-file-bytes. It exercises an existing boundary without relabeling the sink. No whole caller rerun is required merely to claim this independent new utility preserves unchanged source bytes. |
| PASS — collector obstacle is real | Collector lines 122–132, 174–231 and 280–315 | Persist requires sealing; project refuses an unsealed/stale snapshot; later logging faults. A sealed page-one projection cannot authorize continuing collection for page two. A new owned closed-page prefix on this same collector is the correct next source subject, with latest fatal/pending/deadline recheck at the one-use page-two seam. |
| PASS — one integrated next health subject | Plan sections 6 and 9; current caller lines 429–522; R0040 caller contract lines 19–67 and 709–738 | The next change joins production construction, subordinate page operations, independent streams, prefix collection, persistence and actual admitDocument branching in the same caller. The sink does not become a second lifecycle controller. Product held/route gaps do not justify endless helper-only work or a fake positive health witness. |
| PASS — original clock and operation bounds remain visible | Original capture lines 493–548; caller lines 350–399, 474–477 and 491–522; received witness contract lines 98–131 | Host wall readiness, source monotonic deadline, fixed page Date and containment time stay separate. The current whole capture callback's 15 seconds is stricter than the original screenshot-only 15 seconds and is expressly preserved. Staging/readback/fsync consume that existing budget; none supplies a new allowance or cancels a timed-out operation. |
| PASS — product expectation dependencies are source-founded | Native loader lines 2288–2367; frozen prayer transport lines 5031–5068; original fixture lines 137–145 | Generation-specific URLs, lifecycle/retry entry points and date-adapted prayer serialization prevent a guessed universal bare URL, one request or template-body hash. Those expectations require separate frozen receiving. The sink cannot supply them. |

## Finite controls, necessity and limits

The existing matrix is generally falsifiable and finite. Its 42 case labels and six deliberately faulty implementations are planning identifiers, not executed TAP counts. The six changes target actual observable properties: exclusive publication, input ownership before effects, independent final readback, publication order, unpublished negative retention and descriptor closure. No historical source bug is inferred from a mutant or a missing new API.

The review does not require an expanded Cartesian test population. F1 adds only the manifest-specific terminal states missing from the current schema; F2 distinguishes close/ownership states hidden by one generic close failure. C2 maps a requirement already present in the prose. Source verification remains the new direct instrument and the selected registered runner census. Existing caller74/helper23/B0/protocol104/decoder/raw hashes stay fixed; broad repeat runs have no automatic evidentiary value for this isolated utility. Any additional run should resolve a concrete remaining risk or satisfy root's applicable composed-tree gate.

The registration command and source scope are coherent: exactly the new source, test, result document and one root-serialized regression-population entry. The actual caller boundary fixture makes its existing source, fixture, subject and health JSON real test inputs. No expected-failure ledger, generated B0 module, original controller, decoder, observer or protocol source belongs in this immediate change. Registry drift is resolved semantically by root; rollback removes only this cell's entry and files.

The test reserve remains finite synthetic filesystem work. A 64MiB advertised boundary deserves one actual file case; successful ordinary-module execution must coexist with narrow VM fault wrappers rather than be replaced by mocks. The 512MiB scratch ceiling and finite slots constrain disk use. Real source measurements and actual denominator/logs are future evidence, not asserted here.

## Open joins preserved without reopening completed work

| Join | Current disposition and required owner |
|---|---|
| P2, closed-page prefix | R003F protocol/caller source work in the next single health increment. Preserve the existing final seal semantics and global original command/ordinal context. Late page-one faults, pending work, stale/reused checkpoint and reentry must block page two at its actual permit seam. |
| P3, live original clock | R0040 clock/wrapper owner must supply an exact live reader or reviewed mapping to the original witness clock/namespace. Initial JSON alone cannot supply future samples. No Node/page clock is relabeled or a 90/390-second window restarted. |
| Health observation boundary | The received nine files/eleven route declarations are expectations. Received health documentation lines 96–113 still requires actual observations/joins. A deliberately unjoined diagnostic boundary needs explicit source/contract receiving; it cannot silently satisfy a stronger current contract. The plan already lists that agreement as a prerequisite. |
| P4, held identity/lifecycle producer | Actual browser/server/socket association, cancellations, release/close tails and independent held witness remain open with R0040/R003F producers. Images and this sink manifest are not that fourth witness. |
| P5, product routes and CSS | Frozen finite generation/request/date/body/style expectations require the product source owner and R0040 receiver. Health's literal empty 404 does not admit product CSS or unknown product responses. |
| P6, actual acquisition | Runtime/executable/profile/argv/OS tuple, launchServer/connect route, common reservation, lease, original and terminal witnesses, process census and lock release remain R0040/root responsibilities. No install or acquisition is authorized by this review. |

R0040 corrected capture 3285/a151 is a received source/report subject. Its inspected retention code saves every received byte string before decoding/state reading and keeps nativeScoredPackEligible false. This review does not repeat its tests or transfer the old9594 HOLD onto a151. A2 final4bb remains the received passive-provider frontier, with selected hosts inactive and the peer-reported source gate failure untransferred. B0/helper/caller/protocol completed source scopes are not reopened by the sink plan findings.

## Required next action and rereview boundary

1. Revise this same plan's manifest/terminal custody outcome and descriptor ownership policy, with the finite discriminators in F1/F2.
2. Resolve the bounded platform mapping and baseline wording; state the pathname trust precondition without overstating C35.
3. Freeze the revised plan, matrix, bindings, verification and resource record under new exact identities. Preserve the old packet and this report as the reviewed predecessor.
4. Rereview the changed contracts and their joins against unchanged source preimages. Do not run a source candidate or fixture to disguise a plan-only gap.
5. After root reconciles the revised disposition, its separate dispatch can authorize the four-path implementation. The next larger subject remains one same-caller two-page health integration.

No new owner decision is required to repair these bounded specification gaps. Actual clock/provenance/held/runtime acquisition dependencies stay blocked with their named owners and cannot be invented by a receipt. This report itself confers no mutation, publication, execution or closure authority.

## Commands, resources and evidence ceiling

Commands were bounded local text reads, JSON parsing, file hashing, Git rev-parse/cat-file/show reads and writes to the assigned review outputs. No candidate script was imported. One broad read/search used a missing test glob and another found no exact model-identity row; these were inventory/read outcomes, not failed product checks. Truncated aggregate reads were not treated as complete; required plan/source chunks were read explicitly. The full plan and matrix were read without a truncated portion being inferred.

Owned process/resource state at report completion: no pending subprocess, browser, server, listener, native/runtime installation, worktree, lock/lease or subordinate worker. The sibling review directory contains only identity and read-scope metadata. No native/private image material was acquired or copied. No secrets or credential values are reproduced.

AGENTS_UPDATE_DECISION input: no change suggested. These findings belong in the specific sink contract and its finite controls; the repository's existing source ownership, truthful evidence and bounded child-review rules already apply.

**Evidence boundary:** static plan/source review only. The independent identity checks establish exact bytes and local object correspondence. They establish neither implemented filesystem behavior nor actual original-clock, browser, process, physical-display or human outcomes. Root must inspect and reconcile the findings before acting.

GAP-REVISE
