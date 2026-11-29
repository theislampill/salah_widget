> **Portable historical transcription.** Original report: `custody-hosted-review.md`; original bytes: 16966; original SHA-256: `a7244a7692d489a559efa7335e79f3bdab1664b7f3b7e07eb477d6b63ba3fc67`.
>
> The complete original report follows. Within that report body, only the declared host-path substitutions were made. This public rendition does **not** have the original byte identity and expresses **no new independent review or approval**. Original findings, outcomes, hashes and subject limits remain historical.
>
> Portable roots: `{repository}` is the review repository, `{intake}` its external evidence directory, `{workspace}` their workspace parent, and `{temporary}` the absolute temporary directory. Exact rules, counts and both content identities are in [TRANSCRIPTION-MANIFEST.json](TRANSCRIPTION-MANIFEST.json).
>
> Substitution counts: repository_root=0, intake_root=1, workspace_root=0, temporary_root=0.

<!-- Original report body begins; only declared host-path substitutions follow. -->
# R003F hosted source-custody receiving — attempt 1

**Disposition: FAIL for source import; PASS for the bounded read-only smoke; source finalization BLOCKED.**

This is independent receipt of the actual terminal GitHub Actions run, its two job logs, its two downloaded artifacts, and the successor ref after failure. It does not authorize a retry, a second attempt, a ref update, or finalization. The first workflow, source, bundle, and prior review receipts remain unchanged. A separately authorized local transport diagnosis will be recorded in a new report.

## Exact run and observed state

- Repository: `theislampill/salah_widget`.
- Authorized branch: `pro/successor-r003f-20261129`.
- Run: [46242627665](https://github.com/theislampill/salah_widget/actions/runs/46242627665), **attempt 1**, event `push`.
- Run head: `107c16dd5d2cab6ea373c5726041df06d0a3d2ee`.
- Run created: `2026-11-29T08:26:42Z`; terminal API update: `2026-11-29T08:28:31Z`.
- Run terminal status/conclusion: **completed / failure**.
- Native ref observation initiated at `2026-11-29T08:34:09.706272+00:00`: the successor still points to `107c16dd5d2cab6ea373c5726041df06d0a3d2ee`. An independent API ref observation after failure agrees.
- No published import commit or successful import readback was observed. No retry, rerun, cancellation, remote write, product execution, or shared Git-state mutation was performed by this receiving reviewer.

The published bootstrap commit remains the actual branch head:

| Property | Received value |
| --- | --- |
| Commit | `107c16dd5d2cab6ea373c5726041df06d0a3d2ee` |
| Sole parent | `b706f090feab1ef0f36fbc0a66fc7d2a50046157` |
| Tree | `f8391e69346d9874081598a7d5b135f18b754626` |
| Whole `.github` tree | `16eb4ac43aa5bbf18c7d852518e3e3cc400540c3` |
| `.github/workflows` tree | `8b3d5c3f551504aa9c33603ba7405f8b8a04ff42` |
| Workflow blob, mode | `40b15e9ccb4baa7a5ab83763befd94a149ff5bd8`, `100644` |
| Encoded-bundle blob, mode | `721b7037979472b4ea7d191fd86c2dad1541d673`, `100644` |

The API commit message equals the frozen planned message with only its final newline omitted, the normalization allowed before publication. The frozen file is 1,014 bytes, SHA-256 `1766c3b805b133f6b43c2434b8d20b9c785ec098b9ce5a562c4df0b9ae2a227a`. The normalized 1,013-byte message has SHA-256 `17a4f3885835e6261b177ae1c5c8c14aa302c425e76a9d8451d922a86156aebc`.

The expected import tree `6c687b03993d94f795d97d5730acab349d04e7ce` and expected ordered parents `[107c16dd5d2cab6ea373c5726041df06d0a3d2ee, 4386670fbcb72b399f8e108cf574940faf45da14]` remain **construction expectations**, not a received published commit. The prepared local import commit OID was not retained in the failed artifact. It would be incorrect to invent that OID or use the expected tree as proof that import publication succeeded.

## Evidence custody

All received material is under `{intake}/custody-hosted/`. This report cites those local evidence names. API JSON was saved as structured JSON; the decoded job log strings were preserved as UTF-8 files. Original downloaded ZIP bytes were preserved and verified against the API-reported digests before bounded safe extraction. Temporary signed download URLs were not persisted in this evidence.

`evidence-manifest.json` lists 37 evidence files with byte lengths and SHA-256 values. Its SHA-256 is **`2bb4209390aad5cda552ae8d531a543b7aa6733b1d4067b747f276a53f8c6208`**. The manifest excludes itself and this report to avoid a self-reference. `reviewer-checks.json`, SHA-256 `38bf217da320b56e588074480e6972754a2ac8013fb23e61080a2a231163d222`, records the independent script, metadata, row, object-set, and bootstrap comparisons.

| Evidence | Bytes | SHA-256 |
| --- | ---: | --- |
| `smoke-job.log` | 89,820 | `01bee6603985b33a6ff14bdc0da9eaf15a3ed74cb34a34815c956bcfa51b7ea9` |
| `import-job.log` | 65,322 | `5898c1968fa7cc69c6186d1865e8f2d253154d2f24ee48b1901ee3b5e106e3d6` |
| `smoke-artifact.zip` | 7,273 | `8d6958c2a559fde0e297147d8fdb45f4ebf20be7dc5db7ba0fa743f1911211f3` |
| `import-artifact.zip` | 4,522 | `188b5ce1d7a8114c5d3e15f69bf91bf01cdd5e566d9eae0ebff631c7fe617bf3` |
| `smoke-artifact/verified-source.json` | 9,953 | `c75150a5531c4d66af286a709417bda9067913d771ac4d94ee8c99f35a4dda0a` |
| `import-artifact/verified-source.json` | 9,953 | `c75150a5531c4d66af286a709417bda9067913d771ac4d94ee8c99f35a4dda0a` |
| `import-artifact/push.log` | 383 | `457d59a1d7c70ec91a4d2996ad963e59f9e91cae0a43e399f218651a5a5738ab` |

The smoke artifact is ID `15302685924`, named `r003f-successor-smoke-107c16dd5d2cab6ea373c5726041df06d0a3d2ee-1`. The import artifact is ID `15302537805`, named `r003f-successor-import-107c16dd5d2cab6ea373c5726041df06d0a3d2ee-1`. Both artifact API entries bind the same run, attempt-specific name, branch, and bootstrap head. Both were unexpired when received. Their names, IDs, lengths, API digests, creation times, and expiry are preserved in `artifacts-terminal.json`.

Primary terminal and state evidence: `run-terminal.json`, `jobs-terminal.json`, `ref-after-failure.json`, `native-ref-after-failure.json`, `bootstrap-commit-api.json`, `.github-tree-api.json`, and `workflows-tree-api.json`.

The derived `smoke-job-actual-output.txt` and `import-job-actual-output.txt` separate actual main-step output from the runner's echoed shell program. Echoed `stage=`, refusal messages, and source commands were not mistaken for executed outcomes.

## Source and frozen-packet identity

Both jobs' verified-source receipts are byte-identical and contain metadata equal to the frozen `custody-meta.json`. Their 30 packed object IDs equal the independently read source-minus-base reachable object set. Canonical row serialization again hashes to the exact 20-path inventory digest.

| Binding | Exact received value |
| --- | --- |
| Base | `b706f090feab1ef0f36fbc0a66fc7d2a50046157` |
| Base tree | `3b30066a81c7d89f92e5be74409d408e91bf3152` |
| Source | `4386670fbcb72b399f8e108cf574940faf45da14` |
| Source/final tree | `adc4c432493563be3f160daee35b1c74ae88cc17` |
| Source relationship | Sole source parent is the base; 20 allowed source paths |
| Revised raw bundle | 61,690 bytes; SHA-256 `2ed80fb6bb736652432bb15f77743aeac17ae97c66ea23edb5a4bca77b7de5cf` |
| Canonical 20 rows | SHA-256 `b75a0169d9baf5391ce89742fc4a6095f0d831a046fbed01de20659fbcec45cb` |
| Source identity review | SHA-256 `e8c3d0b84000317a71e7016a45d2d7217f05fd2c11b99bd057dbfef83943f45d` |
| Public-scope review | SHA-256 `af2f26c963cb80e1d36827e74ffed9de99a2d87e82301770e1edd569847e34b7` |
| Bound smoke counts | Composition 34; transport 12 |

The incoming bundle was successfully verified and imported in **both** runner jobs. Their `bundle-verify.txt`, `import.txt`, and `verified-source.json` agree. Thus the actual failure is later than incoming source admission, and does not negate the observed incoming-pack reconstruction success.

The frozen workflow file is 50,838 bytes, SHA-256 `70d56dd9dd2acefd4465dea6d5f9b165c224821b90a00b85f5b51d06ed96248d`. The canonical encoded bundle is 82,257 bytes, SHA-256 `0ec572d64ae28b6bd97bdc9d61b909c31af6ecf01fb9524602a455d65cfdf395`. The external metadata file is 8,038 bytes, SHA-256 `7c59aab564bf6e1cf3d7a803e701f06304aed7a26d1bb14b1e7be5901cb4da07`.

The main shell script echoed by each actual job was independently extracted by removing only the log timestamp and ANSI color encoding, then compared byte for byte with that job's `run` string in the frozen YAML. Both matched: smoke 13,728 bytes; import 15,104 bytes. This binds the received terminal evidence to the exact reviewed control flow.

## Actual bounded smoke: PASS

Smoke job `141282645438` completed successfully. Checkout, pinned Python setup, pinned Node setup, metadata binding, source verification and bounded smoke, artifact upload, and all post-job steps report success.

The hosted token permission log explicitly records **Contents: read; Metadata: read**. The frozen job sets `persist-credentials: false`. Source execution occurs in this separate runner job, after exact source reconstruction and detached checkout of `4386670fbcb72b399f8e108cf574940faf45da14`.

| Check | Actual received result |
| --- | --- |
| Native build pass 1 | `written=0`, `removed=0`, `unchanged=117` |
| Native build pass 2 | `written=0`, `removed=0`, `unchanged=117` |
| Build output identity | The two 399-byte build logs are byte-identical; SHA-256 `0cd6ea95183a5c31b2a60e476e3bc728a960761797765ac70ed80bd077a1686c` |
| Build inventory hash | `ebc376b9660a429c8f5c30c87f45b21e429dd40cf3e1e06a1e962e874d5a31e3` |
| Build index hash | `914335e18b9a9e639cf070b15e45f7c740f56ee3b96e1c3805fdc825bb24ade2` |
| Frozen V1 check | `PASS: frozen V1 payload and anchored manifest` |
| Composition TAP | 34 tests, 34 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo |
| Legacy transport TAP | 12 tests, 12 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo |
| Final smoke status | `exit=0`, `stage=smoke-complete` |

`composition.tap` is 7,402 bytes, SHA-256 `3e8b4584d57d586333f08ba0d9ab3655a1f23bef39b534868baeb869db4196f0`. `transport.tap` is 3,121 bytes, SHA-256 `d89b70be56fbba5f37b2f8b737140862f5ec19481e52f81d45d3357a0a5ee9c6`. `v1.log` is 46 bytes, SHA-256 `98ab0148dc1403f1ea2c1a8897e676a437640e78c0a9e5dc166bb33314dda789`. `status.txt` is 28 bytes, SHA-256 `ee47a2a669e15fae5eaa8d847c6fdd17be449ac1b7ccde95937d78eed30a7e78`.

Reaching `smoke-complete` with exit 0 through the exact fail-fast shell establishes that all six `clean_source` checks passed: after detached source checkout, after each build, immediately after V1, after composition, and after transport. Those checks require the exact source HEAD, the exact source index tree, and an empty tracked/untracked porcelain status. There is no separate runner-filesystem snapshot after the job; this conclusion is specifically from the verified program's successful control flow and terminal status.

This receipt is limited to the 34/12 smoke and two build/V1 checks. It is not the separate full 87+ qualification gate, a browser result, native-device evidence, human acceptance, A2 closure, or release approval.

## Actual write-token import: FAIL at outgoing push

Import job `141282944401` began only after smoke success. Its checkout, metadata binding, artifact upload, and post-checkout cleanup succeeded. The main import step failed with exit code 1.

The permission log explicitly records **Contents: write; Metadata: read**. This runner stayed on the bootstrap checkout. Its exact received script contains the reviewed decode/verify, Git object/tree/commit construction, remote guards, and push path; it contains no checkout of the source program and no candidate build, tests, V1 execution, or candidate lifecycle hook. Candidate source bytes remained Git data in the write-token job. The existing pinned action/bootstrap machinery has its already reviewed role; this observation does not expand token scope.

The import artifact's terminal status is exactly:

```text
exit=1
stage=push
```

`import-artifact/status.txt` is 18 bytes, SHA-256 `e7cb509704244f8b282ae0fef131f3d7bb2fc1f7bf305d051e2068cb5d2d742d`.

Both `remote-guards.txt` and `remote-prepush.txt` contain the same 81-byte exact advertised successor ref:

```text
107c16dd5d2cab6ea373c5726041df06d0a3d2ee	refs/heads/pro/successor-r003f-20261129
```

Their SHA-256 is `8fab5bbf247509bb5aebd1cfa4520980acc742d738487b45d3419761ba0a9a48`. The failed job passed the earlier exact event, repository, ref, head, bootstrap parent/tree/two-file scope, source/bundle closure, import-tree scope, retained-`.github`, and constructed-parent guards before entering `stage=push`. It then attempted the normal, non-force push through the frozen exact-ref/pre-push machinery.

Actual `push.log`:

```text
warning: lazy fetching disabled; some objects may not be available
fatal: could not fetch 2b5a4b5d64fcc31ad9a3ff26417e5370c6e70048 from promisor remote
fatal: the remote end hung up unexpectedly
send-pack: unexpected disconnect while reading sideband packet
fatal: the remote end hung up unexpectedly
error: failed to push some refs to 'https://github.com/theislampill/salah_widget'
```

The actual job output places the fatal missing-object error at `2026-11-29T08:28:28.2175678Z`, followed by the runner's exit-code-1 result. The absent object is the **public base preimage** of `docs/rlgwo-execution/r003f-pro-completion/REQUIREMENTS.md`, `2b5a4b5d64fcc31ad9a3ff26417e5370c6e70048`. It is under a sparse-excluded documentation subtree. It is not a private artifact and not an unreviewed source postimage.

No `imported.json` or successful `remote-readback.txt` was uploaded. The failure trap ran and the artifact step retained the bounded failure logs. Post-checkout cleanup succeeded; this establishes the reported action cleanup result, not a separate credential-revocation audit.

### Finding HOST-01: outgoing pack availability was not established

**Severity / disposition: material liveness gap; revise before another publication attempt.**

The earlier cold check proved that the revised incoming raw bundle reconstructs with its exact 21 available external bases and without the three excluded old documentation blobs. The hosted jobs confirm that incoming result. However, incoming bundle closure does not establish all objects Git will consult while generating a new outgoing thin push pack from a partial checkout.

The actual outgoing `send-pack` tried to read at least one of those excluded public base blobs and aborted under `GIT_NO_LAZY_FETCH=1`. The earlier exact review did not detect that distinct outgoing transport dependency. Its PASS remains the immutable record of the review performed before this counterexample; the current hosted result supplies the missing limitation. This report does not rewrite or silently extend the prior PASS.

The current evidence directly proves the missing REQUIREMENTS preimage dependency and the failed outgoing push. It does **not**, by itself, prove that hydrating all three old documentation blobs is sufficient. That proposed remedy requires the separately authorized isolated local reproduction and successful destination-tree/closure readback. No hydration or workflow repair has been performed as part of this terminal receiving.

### Remote effect and race boundary

A push was attempted. Both job-side pre-push remote readings still saw the bootstrap. Independent API readback after the terminal failure and subsequent credential-free native `ls-remote` agree that the visible successor ref remains at that same bootstrap. Its parent, tree, exact message, whole `.github`, and the two transport blobs remain the reviewed bootstrap values.

Accordingly, **no successor ref change or published import was observed**. This is a statement about received ref/commit state. It is not a claim about unobservable temporary server object transfers or quarantine internals. The API and native readings are bounded observations, not a perpetual lock on the branch.

## Preservation and outstanding duties

The following prior reports were rehashed during receiving and match their original digests:

| Preserved report | SHA-256 |
| --- | --- |
| `custody-preflight-review.md` | `1c66e6851a3dc1894e036ca1e34cd67b607b954a862cb39ef2b862bed2683669` |
| `custody-obs01-review.md` | `5882690cff793decfe3b3846a33070a8e997642217d67ce8cb963f5217a1364f` |
| `source-commit-review.md` | `e8c3d0b84000317a71e7016a45d2d7217f05fd2c11b99bd057dbfef83943f45d` |
| `source-public-scope-review-original-pack.md` | `868d9e036ef479ab7c9aeb62e564cf21e56ea834edb792dd4deef10a25c64aab` |
| `source-public-scope-review.md` | `af2f26c963cb80e1d36827e74ffed9de99a2d87e82301770e1edd569847e34b7` |
| `custody-exact-review.md` | `fa425312653f996da4aba02982d851a73035edefb1efc0fee204f85ef6e06622` |

Frozen workflow, encoded bundle, metadata, local render, and bootstrap message also retain their reviewed byte counts and hashes, recorded in `reviewer-checks.json`. No source/template/ref/index edits were made.

The remaining sequence is explicitly incomplete: diagnose outgoing pack availability in a new local-only setup; independently review any exact proposed forward recovery packet and changed gates; observe an authorized single-use run and an actual published import; independently receive its exact tree, ordered parents, preserved transport files, and current ref; only then consider app forward finalization to source tree `adc4c432493563be3f160daee35b1c74ae88cc17` with the actual observed import as its sole parent. The separate three-file qualification change and full gate remain later work.

**Final receiving judgment:** the bounded smoke is received PASS; attempted source import is received FAIL with concrete outgoing-pack finding HOST-01; current successor head is unchanged bootstrap; app finalization is BLOCKED. This report conveys evidence and limits, not authority to repair, rerun, publish, finalize, or close the wider work.

