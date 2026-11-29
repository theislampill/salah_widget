> **Portable historical transcription.** Original report: `firefox-integration-review.md`; original bytes: 14074; original SHA-256: `0555eac7f558f927d69c7d93604323a2a9da881150359a929949ac4e49eeec2c`.
>
> The complete original report follows. Within that report body, only the declared host-path substitutions were made. This public rendition does **not** have the original byte identity and expresses **no new independent review or approval**. Original findings, outcomes, hashes and subject limits remain historical.
>
> Portable roots: `{repository}` is the review repository, `{intake}` its external evidence directory, `{workspace}` their workspace parent, and `{temporary}` the absolute temporary directory. Exact rules, counts and both content identities are in [TRANSCRIPTION-MANIFEST.json](TRANSCRIPTION-MANIFEST.json).
>
> Substitution counts: repository_root=0, intake_root=0, workspace_root=0, temporary_root=0.

<!-- Original report body begins; only declared host-path substitutions follow. -->
# Independent Firefox caller integration and publication-scope review

**Disposition: PASS for the exact 15-path source integration and its bounded public documentation.**

Reviewed Git tree: `d9fd2bbd7debeaa558601e8f851da98315578c25`.
Base Git tree: `adc4c432493563be3f160daee35b1c74ae88cc17`.

Reviewer: `/root/firefox_source_review`, GPT-6 Astra Pro, separate non-author agent context. Date: 2026-11-29 UTC. This is an ordinary read-only integration/code/documentation review. It is not a publication operation, an audit lifecycle transition, a full regression verdict, native admission, owner acceptance or closure authority.

The integration preserves the five independently reviewed source files exactly, adds one correctly scoped registry command, and publishes accurate distinctions between source tests, selected registered execution, census coverage, historical failures and still-blocked production joins. No consequential source-copy, registration, evidence-scope, link or public-privacy gap was identified in the reviewed tree.

## Exact reviewed inputs

| Input | SHA-256 |
|---|---|
| `intake/firefox-integration-inventory.json` | `f8887d980fa02b2b33ef14f673790dc2eeb1cd0b3520d3d9869bfb27c614b994` |
| Integrated registry, `tests/regression-population.json` | `895878d304fea16859409de5cc9a7bd94723f5ff4173e247ff1d75e21dc7d2dd` |
| Raw selected caller runner receipt | `a6dbc7b4d9f5ac39cf06ccfc879e6637b4459473afe34633102579e671725dd6` |
| Raw selected caller log | `51159be18bf41841e30d74dfd1f8a2d0120f6c71868a4b88128030f5fef0be76` |
| Public compact registration receipt | `ad7471270c96e53c107a5f37b55a42143691fa250904abf973de0a72c16cae1e` |
| Preserved original independent source review | `f1da8cc7aa1362bc8fb4fed88a4a7dc1038200a974d7190da15ae7c548d84f9d` |
| Preserved independent source re-review | `49951d060bd6024c3171b8b24caf672fa82abcd147d9b8985b82635d70b1b33a` |

The inventory's 15 rows were checked against the actual Git tree, not merely trusted as a list. For every row, mode, type, Git blob SHA-1, byte count and SHA-256 matched. The actual tree-to-base path diff equals the inventory exactly. Both named subjects are Git tree objects. The three separate CI activation files are absent from this diff.

The 15 paths consist of the five source/test/input files, one registry modification, the new Markdown and JSON receiving records, the exact historical contract and new eight-file manifest copies, the two exact independent review copies, the compact registered receipt, and the STATUS/SUCCESSOR-PLAN updates. There is no additional implementation or undeclared native artifact in this increment.

## Source relocation and registration

All five files under `tools/qa/r003f/` are byte-identical to the frozen revised sibling packet:

| File | Bytes | SHA-256 |
|---|---:|---|
| `r003f-firefox-caller.cjs` | 44,064 | `f488d6efaf36dcbe20baf4cd5325693d14d90c3c4291171addf0572250fc81f4` |
| `r003f-firefox-caller-fixtures.cjs` | 12,109 | `eb659f9fa4baeb851eba428726efa3ed988ac12ac8fcc04a217c6ec05de8d9b1` |
| `r003f-firefox-caller.test.cjs` | 25,302 | `4ebe82c52160e2c44dab52dca23f78cb6933112f26512d8137425846b7909787` |
| `r003f-firefox-caller-subject.json` | 4,136 | `afec1072f301a03f5eefb2f15257c61c16f68d5193cdb862efd392b2a6c870a8` |
| `r003f-firefox-health-fixture.json` | 7,123 | `2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395` |

Preserving the sibling names preserves the reviewed relative imports and import-time data pins. This is an unchanged-byte relocation, so it does not require repeating the prior source/adversarial review as a different implementation.

The registry's only semantic change is one appended command named `r003f-firefox-caller`; the diff adds 22 lines. Its argv is exactly:

```sh
node --test --test-reporter=tap --test-concurrency=1 tools/qa/r003f/r003f-firefox-caller.test.cjs
```

The command has protocol `auto`, timeout 60 seconds, the test as its explicit `covers` member, and all five files as `inputs`. The name occurs once. No new path is also declared as a module or exclusion. The remaining registry structure is unchanged from the base.

The repository runner's census explicitly treats command inputs as covered paths; a duplicate module declaration is therefore unnecessary and would conflict with that ownership rule. I inspected that code path and checked the new input/covers set. Static reconstruction of the unchanged runner's full plan—glob command, named commands, registry commands and runner contract command—gives 88 commands, matching the received census count.

## Actual registered receipt and proof scope

I read the actual selected-run receipt and its raw log. They establish one command executed with exit 0, complete TAP termination, **70 tests / 70 PASS / 0 FAIL / 0 cancelled / 0 skipped / 0 todo**, `setupErrors: []`, and `sourceUnchanged: true`.

The public compact receipt faithfully carries the raw invocation/start identity, runner hash, registry hash, exact command, 60-second bound, exit status, counts, source-unchanged result and five admitted input hashes. Its full-receipt and raw-log hashes match the actual retained bytes. Its five input hashes also match this integrated Git tree. The runner hash matches the runner in the reviewed tree.

The receipt is correctly labeled `WORKING_CANDIDATE_SELECTED_SOURCE_ONLY`, with a base tree plus working overlay. It does not pretend to be a full execution of the final 15-path tree. In particular, the source command ran before the final receiving-document edits, while its five source inputs and registry are exactly the ones now received. The compact receipt explicitly excludes the separately present CI activation files from this source increment and refuses a whole hosted/combined verdict.

The runner performs its full census before selected execution, and the received setup-error list is empty. This supports registration completeness for the selected invocation. **Eighty-eight enumerated commands are not 88 executed commands.** The prose, JSON and compact receipt all preserve that distinction. They also preserve the source/native authority ceiling and do not interpret the bounded Node rejection subprocess as browser or process-ownership evidence.

The separate actual `rlgwo-docs-contract` receipt is PASS with 71 passing cases, zero failed/not-executed cases, no setup errors and unchanged source. Its working-overlay identities contain all 15 final integration digests. I inspected its named cases: they cover the existing documentation/source contract, not every new statement in FIREFOX-CALLER.md. This review's direct reading, hash checks and link checks supply the bounded receiving-document assessment; the 71-case receipt is not overstated as comprehensive proof of those new statements.

No source suite, adversarial control, registered command or unrelated gate was rerun during this integration review.

## Receiving text and preserved history

`FIREFOX-CALLER.md` and `.json` accurately bind the revised source PASS to the revised caller digest. They retain the old caller's distinct GAP-REVISE disposition and the four source findings, distinguish 58 original tests from 12 appended regressions, and keep the four repeated experiments and nine additional assertion cases as separate populations. The five mutation outcomes are described at their actual discriminating level; only two are full-attempt false-PASS demonstrations.

The receiving text describes the crucial alias repair accurately: later mutation of an adapter's separate object can coexist with source PASS when the caller's evaluated/persisted/returned snapshot remains unchanged. It does not require a fabricated failure for a mutation that cannot affect the accepted snapshot. Timing, cleanup and lifecycle repairs retain their original scope and limits.

The exact copied contract retains SHA-256 `d8541c3f7fcae8ece56bfe14c293ca9a1c06c8248612d0dce0cb8e57396a92d1`; the exact copied serving manifest retains `fc29743b1f40d19b6b5cd043ecfff3a16ca8adb1c952f8aab41e3e1a77d34304`. Their preparation-time labels and relative custody paths are explicitly identified as historical text. Neither is silently rewritten to look retrospectively approved or executed.

The product closure remains eight files / 64,347,669 bytes, comprising seven HTTP resources and one driver fixture. The independently authored 7,123-byte health fixture remains separate. The missing old thirteen-pin membership and reported fifteen-file closure remain unrecovered. Original health001/cause001 failures, duplicate-404 uncertainty, document-loading misses and native/owner gates remain open.

STATUS and SUCCESSOR-PLAN receive the same bounded frontier: reviewed and registered source caller, selected 70-control PASS, 88-command census without a full-run claim, and production adapter/canonical mapping still pending. They do not upgrade native execution or predecessor recovery.

## Link and health-404 mapping review

All **19 repository-relative Markdown links** in the reviewed Markdown files resolve to paths in the exact reviewed Git tree. Machine-readable source, contract, manifest, review and registration-receipt references match the actual named blobs and hashes.

The three external issue-comment links were checked against the retained exact API body receipts supplied by root. Their comment IDs and URLs match, and their bodies support the nearby claims:

| Comment | Retained timestamp (UTC) | Supported claim |
|---|---|---|
| Issue 140, comment `7253005615` | 2026-11-29 08:17:10 | Proposed narrow trusted-health, non-main/non-document empty-404 exception; exact body/status/MIME accounting and a zero-byte source-inventory binding remain required. |
| Issue 145, comment `7253068168` | 2026-11-29 08:22:56 | The actual R003F health 404 is inline in a separate frozen health JSON; no materialized zero-byte file or canonical `source.files` entry presently exists. |
| Issue 102, comment `7253075083` | 2026-11-29 08:23:35 | The received R0040 e918 increment is held for the reported sparse-document completeness bypass; unaffected controls do not erase it. |

These are validations against the cited retained source statements, not a new claim about a later live branch state or repair. The source tree does not import the canonical R0040 contract or install its mapping.

The health fixture itself confirms page `new-health-1`, request index 4: GET `/real-sky/native-data.js`, script, literal empty body, zero bytes, empty-body SHA-256, status 404, MIME `text/javascript`, `fulfill-local`, and `requestfinished`. The JSON's `materializedBodyFile: null` and `r0040SourceFilesEntry: null` accurately describe the packet. No extra zero-byte file was smuggled into the product closure or the 15-path integration. Future materialization and canonical receiving remain separate reviewed work.

## Public privacy and artifact boundary

The new public material contains the five source files, compact source declarations, two exact review reports and a compact registered receipt. It does not contain the large raw adversarial JSON receipts, original control output directories, browser logs, PNGs, native captures, a private durable sink or actual process/lease records.

Inspection and a bounded text scan found no private absolute host paths or credential material in the 15 public files. The three `/root/...` references are explicitly labeled reviewer/author agent-task identities, not physical host paths. Relative `intake/` and `caller-inputs/` references are historical custody locators; the new receiving text expressly does not claim their raw local artifacts are published. Existing `{receipt}/tmp/...` registry placeholders are portable template paths, unchanged from the base, and are not absolute host-path disclosures.

The public compact receipt omits the raw runner's host/Python-executable details and exposes only the source-receiving fields needed to assess the selected result. The exact copied reports preserve their original hashes and dispositions rather than presenting altered text as an exact copy.

The repository's unchanged Pages exclusions cover `docs/rlgwo-execution` and `docs/state-contracts/evidence`. These records are source/evidence material for GitHub repository access, not a new native or Pages-delivery claim. This review did not perform a build, payload qualification, deployment or public readback.

## Limits and next owner decision

This PASS supports root's decision on the exact source integration and the truthfulness of its proposed public scope. It neither performs nor independently authorizes publication. Any changed source bytes, registry meaning, receipt claim or material documentation assertion create a changed review subject.

The source-only constructor, native/G-F0 false flags, unestablished process qualification, unclaimed lock release and `durableCustody:false` remain intact. Actual original-operation extraction, Firefox protocol receiving, engine/runtime/profile/argv admission, repaired canonical R0040 mapping, common reservation/lease/supervisor integration, process termination evidence, private durable output and sequential campaign gating remain required before production. The optional later adapter-plan review is outside this 15-path assessment.

## Activity and retained checks

Performed: read-only Git object/diff inspection; source and receipt hash comparisons; registry/runner census-code inspection; JSON and TAP receipt inspection; retained-comment-body reads; repository-relative link validation; and bounded publication-content review. No repository file, index, ref, app or browser state was changed. No test, build, native process, browser, server, supervisor or remote publication was invoked.

Mechanical results, all 15 blob identities, the exact receipt/comment hashes and link checks are retained in `intake/firefox-integration-review-checks.json`, SHA-256 `95b9578fd5f95fa85effb76431d7013bfd1edffd1d8e4f7c8828c314930658e1`. Final report/input integrity is recorded separately in `intake/firefox-integration-review-integrity.json`.
