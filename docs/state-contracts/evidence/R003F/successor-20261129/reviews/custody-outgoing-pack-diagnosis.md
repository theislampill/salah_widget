> **Portable historical transcription.** Original report: `custody-outgoing-pack-diagnosis.md`; original bytes: 17052; original SHA-256: `9905ed8b7b16a558a560b046e51fa72150c4d0e3052f2eefc6c651c98508322f`.
>
> The complete original report follows. Within that report body, only the declared host-path substitutions were made. This public rendition does **not** have the original byte identity and expresses **no new independent review or approval**. Original findings, outcomes, hashes and subject limits remain historical.
>
> Portable roots: `{repository}` is the review repository, `{intake}` its external evidence directory, `{workspace}` their workspace parent, and `{temporary}` the absolute temporary directory. Exact rules, counts and both content identities are in [TRANSCRIPTION-MANIFEST.json](TRANSCRIPTION-MANIFEST.json).
>
> Substitution counts: repository_root=0, intake_root=1, workspace_root=0, temporary_root=1.

<!-- Original report body begins; only declared host-path substitutions follow. -->
# R003F outgoing-pack diagnosis and bounded local countermeasure

**Disposition: PASS — the hosted missing-object failure is reproduced locally, and hydrating the three exact public base-document blobs permits the same local import commit to push successfully.**

This report qualifies a bounded Git transport countermeasure. It does not approve a recovery workflow, publish a commit, rerun GitHub Actions, authorize app finalization, or change the first hosted result. The actual hosted attempt remains **FAIL**, its visible branch remains the bootstrap at the recorded readback, and finalization remains blocked until an authorized recovery is independently reviewed and actually received.

The preserved first-run report is `custody-hosted-review.md`, SHA-256 `a7244a7692d489a559efa7335e79f3bdab1664b7f3b7e07eb477d6b63ba3fc67`. It is unchanged.

## Scope and exact inputs

The parent authorized a new disposable partial sender and local bare receiver to reproduce outgoing Git push, followed by materialization of only the three known old public-document blobs and another **local** push. No candidate programs, product builds, browser operations, credentials, shared source/template changes, shared Git refs/index changes, GitHub ref updates, or hosted retries were used.

The diagnostic used Git **2.56.1**, matching the exact Git version recorded in the failed hosted import job. Every Git process had system/global Git configuration disabled, credential helpers and HTTP extra headers cleared, terminal prompting disabled, and an empty reviewer-owned hooks directory. Both source-receiving and push phases prohibited lazy fetching. During both local pushes, `GIT_ALLOW_PROTOCOL=file` restricted Git transport to local file URLs, and the promisor fetch URL had been replaced with a nonexistent local path. The only push URL was the new local bare target.

| Input | Bound value |
| --- | --- |
| Public base | `b706f090feab1ef0f36fbc0a66fc7d2a50046157` |
| Actual published bootstrap | `107c16dd5d2cab6ea373c5726041df06d0a3d2ee` |
| Bootstrap tree | `f8391e69346d9874081598a7d5b135f18b754626` |
| Source commit | `4386670fbcb72b399f8e108cf574940faf45da14` |
| Source tree | `adc4c432493563be3f160daee35b1c74ae88cc17` |
| Expected import tree | `6c687b03993d94f795d97d5730acab349d04e7ce` |
| Raw bundle | 61,690 bytes; SHA-256 `2ed80fb6bb736652432bb15f77743aeac17ae97c66ea23edb5a4bca77b7de5cf` |
| Encoded bundle | 82,257 bytes; SHA-256 `0ec572d64ae28b6bd97bdc9d61b909c31af6ecf01fb9524602a455d65cfdf395` |
| Canonical source rows | SHA-256 `b75a0169d9baf5391ce89742fc4a6095f0d831a046fbed01de20659fbcec45cb` |
| Ordered import parents | `[107c16dd5d2cab6ea373c5726041df06d0a3d2ee, 4386670fbcb72b399f8e108cf574940faf45da14]` |

The source and raw bundle were not regenerated. The exact already prescanned raw bundle was hashed before incoming Git indexing. The public bootstrap was fetched independently into each new repository, with `--filter=blob:none --depth=2`, from the same public GitHub repository. No existing source checkout, cold-test repository, or object store was copied or used as an alternate.

The new diagnostic root is `{temporary}/r003f-outgoing-pack-oq7k4f41/`:

- `sender/`: new partial repository with the exact hosted sparse bootstrap checkout.
- `target.git/`: new local bare partial receiver, initially advertising the exact bootstrap on the successor ref.
- `explicit-fetch-with-no-lazy.git/`: an additional small fresh object store used only to verify explicit three-object fetching with lazy fetching disabled throughout.

The source was never checked out in the sender. Its data arrived through the fixed local bundle and remained Git objects.

### Sender and receiver availability

The sender's sparse rules matched the hosted workflow exactly:

```text
/*
!/docs/real-sky/evidence/
!/docs/state-contracts/evidence/
!/docs/rlgwo-execution/
!/docs/moon/evidence/
!/docs/real-sky/archive/
```

The sender had the exact bootstrap HEAD and index tree and an empty porcelain status. All three historical documentation blobs were verified absent before source-bundle import, after source-bundle import, and immediately before the first push. Their excluded paths were absent from the sparse working tree.

The receiver was populated independently from public Git with the bootstrap/base commit and tree structure, the 13 blob bases required by the incoming source bundle, the three old documentation blobs, and the two bootstrap transport blobs. Thus it held the relevant public base objects that the real GitHub repository already possesses, while the sender lacked the three specific old documents. This isolates **sender-side outgoing packing availability** from receiver availability.

The local receiver remained a partial repository: unrelated objects reachable only through the known public bootstrap/base remained promised. The post-push closure proof therefore covers **every new reachable object relative to that public bootstrap**, plus all 20 exact source postimages and both transport identities. It is not a full historic clone or an audit of all inherited public evidence objects.

## The exact old public preimages

Each requested object was bound to its immutable `base:path`, type `blob`, byte length, and SHA-256. These are old public documentation bytes needed by Git's outgoing pack generation; they are not new source postimages.

All paths below are under `docs/rlgwo-execution/r003f-pro-completion/`.

| Path suffix | Git blob OID | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| `REQUIREMENTS.md` | `2b5a4b5d64fcc31ad9a3ff26417e5370c6e70048` | 11,150 | `2e632fb227bfafa4023078810844fa9ecdc9c9e579adf2e90f4e79a33640fb40` |
| `STATUS.md` | `36a094c3d9e96f68bfdac9ed873abbf33576dd69` | 11,466 | `4fa3fdcfc68231463abb244d5d0c0c53e9cee78062451d6477a3b28a0b4f5332` |
| `SUCCESSOR-PLAN.md` | `3be1430b40e63b1132aad449a4da78ac310828ea` | 9,234 | `dd54d7f42e497a0d38558a727909eb5e95b20edcb90dbb49709870c23e7d2e60` |

Total inflated bytes: **31,850**.

The sender's hydration fetch produced one 14,780-byte pack, SHA-256 `3559fb804227ca73884aa3010faaf3bba4c3b4e21e01a0efc09ba3d2687ab501`. Its index contains **exactly these three object IDs**. An independent `git show-index` inspection found no extra objects in that hydration pack. The proof is `hydration-pack-proof.json`.

## Controlled local experiment

The diagnostic constructed the import root tree by replacing only the source root's `.github` entry with the exact bootstrap `.github` entry. The resulting tree was exactly `6c687b03993d94f795d97d5730acab349d04e7ce`.

It created one local-only commit:

```text
d8b0c41d9ad6839bfe4cf3a4d344377e36d1efe1
```

This commit has the expected tree and ordered parents. Its author identity, timestamp, and message explicitly mark a local diagnostic. It is **not** the failed hosted job's unrecorded prepared commit and is not a proposed publication commit. The same local commit was used for both pushes, so no tree, source, parent, message, or object identity changed between the negative and positive trials.

Both commands used normal non-force push with `push.followTags=false` and the same one-ref refspec, directed only to the local bare receiver. A reviewer-owned empty hook directory was used; the public endpoint pre-push hook cannot run unchanged against a file URL. This experiment tests pack formation and receiver reconstruction, not the already reviewed live endpoint/race guard.

| Controlled condition | First local push | Second local push |
| --- | --- | --- |
| Sender/source/bootstrap/import tree | Exact same | Exact same |
| Local import commit | `d8b0c41d9ad6839bfe4cf3a4d344377e36d1efe1` | Same |
| Local target before push | Bootstrap `107c16dd...` | Bootstrap `107c16dd...` |
| Three old sender documentation blobs | Absent | Present, exact identities above |
| Lazy fetching during push | Disabled | Disabled |
| Allowed Git protocol during push | Local file only | Local file only |
| Exit code | 1 | 0 |
| Local target after push | Unchanged bootstrap | Exact local diagnostic import |
| Result | Same missing REQUIREMENTS object | Successful fast-forward local push |

### Negative control: actual missing-object failure reproduced

The first push at approximately `2026-11-29T08:41:45Z` failed before producing a usable pack. Its stderr contained:

```text
warning: lazy fetching disabled; some objects may not be available
fatal: could not fetch 2b5a4b5d64fcc31ad9a3ff26417e5370c6e70048 from promisor remote
error: remote unpack failed: eof before pack header was fully read
```

The local receiver reported an unpacker error and retained the bootstrap ref. All three old documentation blobs remained absent in the sender. The object identity and sender-side failure match the hosted error; the transport-specific disconnect wording differs because this receiver is local rather than GitHub.

This is direct evidence that the observed hosted failure does not require a candidate-program effect, a source mutation, a bad source bundle, or an altered published ref. It occurs in ordinary outgoing Git pack generation with the reviewed source graph and excluded historical preimage.

### Sole sender intervention: explicit public hydration

The sender then made one explicit read-only fetch of the three exact blob IDs from the known public repository. It checked each object's immutable base-path association, length, and SHA-256. The sparse working tree and bootstrap HEAD/index stayed unchanged. The promisor URL was then disabled again before the second push.

The three-object pack-index check establishes that this fetch added only the specified public historical blobs. No source, bundle, workflow, parent, import tree, or local import commit was changed. No candidate program ran.

### Positive control: same local import succeeded

At approximately `2026-11-29T08:41:49Z`, the identical push completed with exit 0 and empty stderr. Porcelain output reported a normal update from `107c16d` to `d8b0c41`, followed by `Done`.

The local receiver now advertised the exact diagnostic commit. This establishes that the three-blob availability correction is sufficient for this exact local source/bootstrap/import graph under the same Git version and network-disabled push conditions.

It does not establish a minimal set: the first failure names REQUIREMENTS, and the positive trial hydrates all three reviewed excluded preimages together. No one-by-one reduction experiment was needed or performed.

## Explicit hydration can preserve the lazy-fetch prohibition

A separate fresh bare repository tested the precise concern that an explicit hydration fetch might require enabling opportunistic lazy fetch. It started without any objects and kept **`GIT_NO_LAZY_FETCH=1` throughout**.

The explicit public command was:

```sh
git fetch --no-tags --no-write-fetch-head --no-recurse-submodules \
  --filter=blob:none origin \
  2b5a4b5d64fcc31ad9a3ff26417e5370c6e70048 \
  36a094c3d9e96f68bfdac9ed873abbf33576dd69 \
  3be1430b40e63b1132aad449a4da78ac310828ea
```

It succeeded. All three blobs passed exact length/SHA-256 readback; the complete new object index contained exactly those three IDs. Public routing was then disabled and all content reads still succeeded with lazy fetching disabled. This resolves the concrete implementation question: an explicit immutable-object fetch does not require weakening the blanket lazy-fetch prohibition.

The recorded result is `explicit-fetch-with-no-lazy.json`, SHA-256 `8504ba4fe12ce0b22cd743f8ddc9273d6c23e93ef9cf6583843208dc40f2391b`. The diagnostic bounded each public Git command to 45 or 55 seconds and used no long blocking sleep.

## Destination readback and object closure

All destination checks ran with public/lazy fetching disabled.

| Destination property | Verified result |
| --- | --- |
| Ref | Local successor ref equals `d8b0c41d9ad6839bfe4cf3a4d344377e36d1efe1` |
| Import tree | `6c687b03993d94f795d97d5730acab349d04e7ce` |
| Ordered parents | `107c16dd5d2cab6ea373c5726041df06d0a3d2ee 4386670fbcb72b399f8e108cf574940faf45da14` |
| Source tree | `adc4c432493563be3f160daee35b1c74ae88cc17` |
| Whole import `.github` | `16eb4ac43aa5bbf18c7d852518e3e3cc400540c3` |
| Workflow blob | `40b15e9ccb4baa7a5ab83763befd94a149ff5bd8` |
| Encoded-bundle blob | `721b7037979472b4ea7d191fd86c2dad1541d673` |
| Source-to-import diff | Exactly the two bootstrap transport additions |
| New reachable closure relative to bootstrap | 32 exact objects; sender and receiver object/path sets equal |
| New-object materialization | Every one of the 32 objects passed object type/size readback |
| Source postimages | All 20 paths, Git blob IDs, byte lengths, and SHA-256 values equal the frozen source-row inventory |

The 32 objects are the reviewed 30 source-minus-base objects plus the import root tree and the local diagnostic commit. `target-new-object-closure.stdout` records every object ID/type/size. Incremental blob hashing independently checked all 20 source postimages in the receiver, including the large generated offline payload, without executing them.

No missing promised object was allowed to stand in for a newly published source/import object. Promises remain only in the inherited, unchanged public base scope identified above.

## Evidence and preservation

Evidence lives under `{intake}/custody-outgoing-pack/`. The diagnosis script is reviewer-authored control code; it was executed only against new disposable repositories and the already reviewed bundle. `state.json` records the phases, argument vectors, return codes, output lengths/digests, exact preimages, and destination readback. No credentials or signed artifact URLs were written.

The evidence manifest has SHA-256 **`581c1ec6e0517c2d30477b62adaec9ff663b01a69829e2a51c9a930a03ce0a32`** and excludes itself and this report.

| Evidence | Bytes | SHA-256 |
| --- | ---: | --- |
| `state.json` | 115,859 | `da1ab8057299908f197173c57ebf847b8c44793a5084252970372fd3e3ef85b9` |
| `diagnose.py` | 13,407 | `e9c5fb805501e047f7efbe807133eef6db3ec4ac97cb837717546db30f44fee6` |
| `hydration-pack-proof.json` | 490 | `7645b68c4f9bb7e27a3126b00634b209e5aa6c4496878e849c1f972c5503bc9a` |
| `push-before-hydration.stderr` | 308 | `2f9cbdd90eedb6c51f373f15ecd3e56151575056124a8068e1367389850b44de` |
| `push-after-hydration.stdout` | 160 | `1e652221d964f39b5341c2ec350df5f9fbd3362c4a3172f5396fe2c75cc8cade` |
| `push-after-hydration.stderr` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `target-new-object-closure.stdout` | 1,652 | `497145cd2207a1c4afe916cac1c8f5697e0148a73f185ea14085efe121f5528a` |

`preserved-subjects.json` rehashes the original preflight, OBS-01, source identity, both public-scope reviews, exact workflow review, first hosted FAIL report, frozen metadata, workflow, encoded bundle, and local-render receipt. All retain the previously recorded digests. The first hosted FAIL report remains 16,966 bytes with SHA-256 `a7244a7692d489a559efa7335e79f3bdab1664b7f3b7e07eb477d6b63ba3fc67`.

The original cold-reconstruction repositories and first hosted evidence were not modified. This report records the new experiment separately.

## Meaning for a proposed recovery

The result supports the narrow technical countermeasure: provide the isolated import object store with exactly the three immutable public base-document preimages before outgoing packing, verify their identity and size/content bindings, and keep candidate code out of write-token execution and lazy fetching disabled.

That changes the earlier availability assumption: excluded old documentation objects must be explicitly supplied even though the revised incoming source bundle no longer depends on them. It does not require changing the source commit, source tree, raw bundle, canonical source rows, or public-scope review.

Any forward recovery has a different live bootstrap parent/event boundary from the first attempt. A frozen recovery workflow and public commit payload must be independently reviewed for that changed topology, exact file scope, source-base versus bootstrap-parent distinction, the bounded public-blob fetch, token separation, refusal and remote-race guards, and unchanged final source target. Those exact recovery files and tree were **not** subjects of this diagnostic. No proposed recovery renderer outcome is treated as received here.

An actual successful hosted import and independent ref/tree/parent/transport readback remain necessary before app finalization. The first run's 34/12 smoke evidence remains bounded smoke only; the separate full qualification gate, native evidence, human acceptance, and wider closure remain outside this result.

**Final judgment:** HOST-01 has a reproduced cause and a successful bounded local countermeasure. There is no remaining diagnostic uncertainty about whether these three exact public preimages can fix outgoing packing for the tested graph with lazy fetching disabled. Approval and success of a future recovery publication remain outstanding.

