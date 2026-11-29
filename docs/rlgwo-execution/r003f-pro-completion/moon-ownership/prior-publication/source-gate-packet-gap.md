# R003F actual-hosted-evidence publication packet — independent review

Report state: **FINAL**

Overall disposition: **GAP-REVISE**, limited to the post-freeze current-frontier disclosure in F1. The packet's identity, hosted-result receiving, historical preservation, and qualification boundaries pass at the inspected scope. No rerun or product repair is required to correct this documentation gap.

## Exact subject and independence

Subject: [publication-inventory.json](source-gate-1b-publication/publication-inventory.json)

Subject SHA-256: `0512d7486da2ab95bc46376581800eb5d6f2022191e22c2ccc7dda8a57838dd2`.

Base commit: `99b8d8869bca88bcd4d442dd22334270e3f1bf77`; base tree: `d59cce690e70761fbcd64e3a8a47b15bcd56d5b2`.

Frozen composition: **11 files, 175,839 bytes**; final tree: `b6e90cd95f111ad8a54241d52a1ff3aa6fb7ee7b`. Eight files are added and three existing documents are updated. No product source, workflow, test, registry, expected-failure ledger, historical receipt, or other tree entry changes.

Reviewer: `/root/source_gate_publication_review`. I did not author the packet, its updated documents, its hosted receiving report, its census, or the product source. No authoring-agent context was reused. I read the frozen inputs and original evidence independently. This is an ordinary independent review, not an internal audit-child invocation. Root remains the sole controller.

## F1 — retain the newly received caller failure in the current frontier

**Severity and disposition:** bounded documentation gap; revise before publishing this packet as the current frontier.

**Affected text:** `payload/docs/rlgwo-execution/r003f-pro-completion/STATUS.md`, the caller discussion under “Successor receiving and current work” and the current source-component discussion under “Published successor milestone and exact hosted result.” These accurately preserve the earlier 70-control caller result and the actual hosted result, but do not mention a separately received source failure reported after this packet was frozen.

**New evidence inspected:** `firefox-diagnostic-boundary/reproduce.test.cjs`, `published-source-red.json`, and `published-source-red.tap`, supplied by root during this review. The receipt is 535 bytes, SHA-256 `1dea9adc065cef5e0c4005f71c155c9dc3ec6f86e8a589c2d1993fecee32ded7`; the TAP is 2,629 bytes, SHA-256 `632c424ee292110076d2df56bd5d029900accaa32ca7a3782540cd95ae4bad0e`. The source probe is 1,388 bytes, SHA-256 `e96a862e039d881258e18bf827418a51e17d1e548942e430daa461ebd915a0ab`.

Both witnesses record `terminal-read` after `failure-screenshot`: one screenshot operation returns after its original deadline; the other remains pending at cutoff. Both receipts have fatal deadline/pending reasons, and each new assertion fails because one terminal read occurred when zero was required. The retained result is **0 PASS / 2 FAIL**, exit 1, 5.31 seconds within a 15-second outer bound. It is source/fixture evidence, not a browser observation.

The recorded before/after caller SHA-256 is `f488d6efaf36dcbe20baf4cd5325693d14d90c3c4291171addf0572250fc81f4`. I independently verified that exact 44,064-byte caller at both tested commit `1b985855…` and restored commit `99b8d886…`. Static inspection also confirms that the catch path checks the fatal list once before iterating over `failureScreenshot` and `terminalRead`, without a new guard between the two operations. I did not execute the probes.

**Impact:** a document labelled as the current frontier would omit a known open defect in the published caller. This does not falsify the earlier 70-control result or the actual 89-command result: these are additional controls and were not failures observed in run 46257762450. Neither the old results nor the new failure should be generalized beyond its actual population.

**Minimum countermeasure:** add two or three sentences to STATUS naming the late/pending diagnostic-to-terminal-read gap, its new **0 PASS / 2 FAIL** source-control result, and the remaining separate caller repair/review obligation. Link the filed record [issue 140, comment 7255701173](https://github.com/theislampill/salah_widget/issues/140#issuecomment-7255701173), whose successful filing/readback root reported. State that run 46257762450 retains its original verdict. Leave the receiving report, census, expected-failure ledger, and historical results unchanged. A fresh frozen inventory and bounded review of that disclosure/diff are sufficient; this finding does not require repeating the 89-command receiving or repairing source inside this publication packet.

## Scoped passes retained

### P1 — exact packet and complete-tree composition

Every declared payload size, SHA-256, Git blob, mode, and base preimage matches the actual file and immutable Git object. The payload path set is exactly the eleven inventory paths. I reconstructed the base tree from all **18,312** leaf entries in memory, applied the eleven entries in their declared order, and reproduced every intermediate `stageTree` and the final tree. The independently reconstructed final leaf map equals the actual frozen final-tree object. This proof used no Git index and wrote no Git object or ref.

The changes are exactly:

- New activation and restoration receipts.
- New CI review transcription manifest and all three complete CI reviews.
- New `SOURCE-GATE-1b985855.md` and `.json`.
- Updated `STATUS.md`, `REQUIREMENTS.md`, and `SUCCESSOR-PLAN.md`.

### P2 — originals and chronology remain intact

The two actual-transition receipts, all three CI reviewer reports, the hosted receiving report, and the census are byte-identical to their supplied originals. The hosted Markdown remains 18,315 bytes / SHA-256 `f95f05eff57b7826b27efa0eb6c710c8d09fb7b6ab0946d160d3adf211e73c50`; the census remains 91,762 bytes / SHA-256 `0f529b3e827925e0e22cc3cf1d20e1201449353eaa33ac710c1ca02a0c8cb1c5`.

All seven actual source/activation/restoration commits have the stated tree and sole parent. Activation has the actual three-step ancestry `42d87b8e… → 9e4ca569… → 83d943e0… → 1b985855…`; restoration proceeds `17e58fc6… → cc820b2d… → 99b8d886…`. Each restoration changes only its stated path and restores its stated blob. The full source-to-restoration diff is empty.

The initial, post-restoration, and terminal API records all name run **46257762450**, attempt **1**, and tested head `1b985855c5d4b770c1b74b935610be836e103ac8`. The initial and post-restoration records are `in_progress`; the terminal record is `completed` / `success`. Source milestone `42d87b8e…` and restored `99b8d886…` are not renamed as the tested full tree. Failed ref-transport objects `ecb5531c…` and `13a16137…` remain distinct unactivated objects in the retained records.

The static direct-commit design is followed by explicitly bounded transport revisions. The Contents route preserves its file-blob limitation and mandatory fresh predecessor/preimage and exact post-state receiving; it is not described as whole-branch compare-and-swap.

### P3 — actual command population and artifact custody

I compared every one of the **89** public census rows against the original hosted runner receipt: exact name/order, planned-versus-executed argument vector, status, typed counters, exit code, bound, terminal lifecycle, setup availability, history availability, declaration IDs, and empty unexpected-case lists. All match. Every listed command-log byte count and SHA-256 also matches the original extracted file. Durations are consistently rounded to six decimal places; the public host projection omits only the executable path. These are derived public records, as the receiving report explicitly explains, not claims of byte-identical original JSON.

The aggregate remains **84 PASS / five PASS_WITH_DECLARED_FAILURES**, with **57 J2 / 32 J3** commands, runner exit 3, `setupErrors: []`, and runner-wide `sourceUnchanged: true`. The complete runner invocation has no `--select`. I verified the six published source bindings against the tested commit and their source-milestone equality flags.

All four job IDs, terminal statuses, successful steps, and job-log SHA-256 values match the supplied terminal API/log evidence. All four ZIP sizes and SHA-256 values match their API digests; CRC checking succeeds, member names are bounded and unique, and all **105** archive members equal their extracted bytes. All ten published receipt/summary hash rows match the archive members. The separately bound `independent-checks.json` and evidence verifier hashes match their originals.

This review independently checks the public census against the original receipts and retained logs. The receiver's broader raw-counter and 262-setup-file rederivation remains its separately bound work; I did not execute its verifier or the product suite again.

### P4 — failures, exclusions, and conditional ledger semantics

The actual literal suite verdict remains **`PASS_WITH_DECLARED_FAILURES (10)`**. Thirteen ledger entries remain active and `R28-R10` remains retired. The actual ten declarations retain **four failed cases and six unexecuted cases**, distributed over five command results. The exact public declaration fields match the frozen ledger. Conditional entries `R28-L12`, `R28-L14`, and `R28-L17` remain inert under `symlink-unavailable: false`.

The original nested scientific receipt is still **FAIL**, with `oracleUnchanged: true`; viewer-build and scientific-Python exits are 0 and scientific-JavaScript exit is 1. The packet states that failure explicitly. Exclusions, non-instrument modules, TODOs, superseded cases, and the new post-freeze caller probes are not silently recast as passes or added to the wrong denominator.

### P5 — contractual and future-work boundaries

All **26** acceptance-row IDs and all **four** gate IDs survive in the same order. Only F-REG and F-DEL row text changes; every gate row is byte-identical. The original hidden-sky failure, protected-tone and other scoped failures, missing native populations, G-F0, reserved G-F1/G-F2 decisions, and physical/experiential/human acceptance duties remain open. Earlier source failures and historical receiving records remain on their original subjects. The existing source-custody/review history is referenced and is not duplicated or rewritten.

The next Moon extension is consistently outside the tested 1b subject. The supplied v2 plan hashes to `badc6805f196962bef10832b1535ec23240b53535f0d0f82b3800609c7980741`; its independent rereview hashes to `552bd7db6dd6fbb99b53a6bdaf225b75cf6caff01a65226a816cd285738808d7` and grants a plan-level PASS only. The packet does not convert that into implemented-source or hosted qualification. Actual A2 parent `edcbfec0…` remains optional and uninstalled, with separate host/combined receiving required. Firefox caller/helper/protocol counts remain source-scope results and grant no production page permit or native Firefox result.

All **29** relative Markdown links in the frozen payload resolve within the exact final tree. No credential-token, private-key, signed-download-query, or private workspace-path indicators were found in the publication payload; substantive reading found no instruction-injection request.

## Inspected scope and limits

I read AGENTS, all three updated documents in full, all three new CI reviews in full, both new transition receipts, the transcription manifest, the complete hosted receiving report, all census metadata, and all 89 command rows. I inspected their exact diffs/preimages, immutable commit/blob/tree identities, original hosted API/ZIP/JSON/log evidence, the relevant already-published custody/extraction/protocol references, the bounded Moon plan rereview, and the separately supplied new caller-failure evidence.

No product source, test, build, browser, server, or supervisor was executed. No GitHub effect, branch/index staging operation, shared controller-state update, continuity receipt, or formal lifecycle transition was performed. Only this review report was intentionally written. The tree proof was performed in memory; later Git reads used `GIT_OPTIONAL_LOCKS=0`.

No new external readback is claimed by this reviewer; GitHub outcome checks use the retained original API and artifact evidence. The new issue-comment filing/readback is reported by root. Public publication, native qualification, user-PC execution, physical observation, combined integration, owner acceptance, delivery, and formal audit closure remain outside this disposition.

**Final disposition: GAP-REVISE for F1's narrow current-frontier disclosure. P1–P5 remain PASS at their stated scope.**
