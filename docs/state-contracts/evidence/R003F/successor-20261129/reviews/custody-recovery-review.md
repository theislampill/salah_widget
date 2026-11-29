> **Portable historical transcription.** Original report: `custody-recovery-review.md`; original bytes: 10582; original SHA-256: `4757d48eaf1d92afadf3e45271105779885b967e2ba41fddb01af15568049c49`.
>
> The complete original report follows. Within that report body, only the declared host-path substitutions were made. This public rendition does **not** have the original byte identity and expresses **no new independent review or approval**. Original findings, outcomes, hashes and subject limits remain historical.
>
> Portable roots: `{repository}` is the review repository, `{intake}` its external evidence directory, `{workspace}` their workspace parent, and `{temporary}` the absolute temporary directory. Exact rules, counts and both content identities are in [TRANSCRIPTION-MANIFEST.json](TRANSCRIPTION-MANIFEST.json).
>
> Substitution counts: repository_root=0, intake_root=2, workspace_root=0, temporary_root=0.

<!-- Original report body begins; only declared host-path substitutions follow. -->
# R003F recovery v1 — exact independent review

**Disposition: GAP-REVISE. Do not publish this frozen recovery-v1 packet.**

The public file scope, source/bundle identity, recovery-parent topology, and source/write-token separation pass static review. The exact new hydration body fails its intended public-object receiving operation in a partial repository that already has the bootstrap as HEAD. This is a concrete liveness failure, reproduced against both a local fixture and the actual public GitHub endpoint. A command-local `fetch.negotiationAlgorithm=noop` addition passes the same public control; that correction belongs in a separately frozen and reviewed packet.

No recovery-v1 commit or workflow run was published. The original hosted failure, source, raw bundle, original workflow, and all earlier receipts remain unchanged.

## Exact rejected subject

Directory: `{intake}/custody-recovery-rendered/`.

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| `r003f-successor-source-custody.yml` | 54,196 | `e01fb1fdd0bd05cffea5c79fd6afcd6bf80c1b72e89fd6929f817931fc1fe3cd` |
| `r003f-successor-public-source.bundle.b64` | 82,257 | `0ec572d64ae28b6bd97bdc9d61b909c31af6ecf01fb9524602a455d65cfdf395` |
| `local-render.json` | 2,401 | `b0410c841e6b5f5e21a9e53c2964bfbfc4c19f8017d3b5ffcbb4a812b8c0c3c9` |
| `expected-trees.json` | 706 | `6ecd7ba4e8462143b497160d3cf29dede64597f95e782056c1598b3b2f9cf0a1` |
| `bootstrap-message.txt` | 1,148 | `15b436a7338ed4edd88cb22c8ba491d18601f390d2428f56a9290b255e9b742d` |

The API-normalized message, omitting only the final newline, is 1,147 bytes with SHA-256 `71294d52cc3db390b3307cfe6ed96cf418f6e58360a131773a45afd0c29cdede`.

Independent Git-tree reconstruction agrees with:

- Sole proposed recovery parent: `107c16dd5d2cab6ea373c5726041df06d0a3d2ee`.
- Proposed recovery tree: `c3986aaab15ba1b25e196751a9fd60b6d44430dd`.
- Whole proposed `.github`: `db128eac64aec972da175a204a5ab14df91d5f3f`.
- Proposed workflow blob: `b744908b5f050ee2ef77fd6f4faf7607ae48cef9`, mode `100644`.
- Unchanged bundle blob: `721b7037979472b4ea7d191fd86c2dad1541d673`, mode `100644`.
- Expected import tree for this v1 packet: `3bb753f91e5f04acc5e500c5d43d92f780b3683e`.
- Final source tree remains `adc4c432493563be3f160daee35b1c74ae88cc17`.

The exact forward diff is one modification to `.github/workflows/r003f-successor-source-custody.yml`. The base-to-bootstrap scope remains the two original transport additions. These are local construction identities, not published v1 commit identities.

## Unchanged source and public scope

The source remains `4386670fbcb72b399f8e108cf574940faf45da14`, sole parent `b706f090feab1ef0f36fbc0a66fc7d2a50046157`, tree `adc4c432493563be3f160daee35b1c74ae88cc17`.

The revised raw bundle remains 61,690 bytes, SHA-256 `2ed80fb6bb736652432bb15f77743aeac17ae97c66ea23edb5a4bca77b7de5cf`. Canonical rows remain `b75a0169d9baf5391ce89742fc4a6095f0d831a046fbed01de20659fbcec45cb`. Canonical base64 was decoded strictly and matched the already reviewed raw bytes; its 30 source-minus-base object identities and the source/public-scope review bindings are unchanged.

The new public workflow/message contain no private captures, keys, local workspace paths, browser traces, or native-result claims. The three historical preimages are public base documentation bytes already independently received: REQUIREMENTS `2b5a4b5d64fcc31ad9a3ff26417e5370c6e70048` (11,150 bytes), STATUS `36a094c3d9e96f68bfdac9ed873abbf33576dd69` (11,466 bytes), and SUCCESSOR-PLAN `3be1430b40e63b1132aad449a4da78ac310828ea` (9,234 bytes). Their literal path/OID/length/SHA-256 values equal the independent diagnosis and source old-blob inventory.

## Static checks that passed

Both rendered main scripts exactly equal their independently substituted template bodies. After removing only the reviewed name, checkout-depth, and main-script changes, parsed recovery YAML equals the original frozen YAML structurally. Metadata serialization and its SHA-256 remain exact. All template Python files compiled; four actual shell run strings parsed with `bash -n`; nine embedded Python heredocs compiled.

Eighteen targeted acceptance/refusal controls passed: seven for exact preimage binding/fetch-failure handling, and eleven for event, attempt, parent, previous-tree, forward-scope, base-scope, and remote-head gates. These include acceptance cases and deliberate rejection cases. They establish the implemented guards; they do not establish network receiving liveness, which failed separately.

The recovery correctly distinguishes source base `b706...` from previous bootstrap `107c...`: event.before and sole recovery parent are the previous bootstrap; that bootstrap's sole parent and exact tree are checked; the only allowed forward change is the existing workflow; source identity remains bound to the original base. Checkout depth is three for that chain.

Candidate source execution remains confined to the read-token smoke job. The fresh write-token job runs bootstrap-owned Git/verifier/preimage machinery only. Normal non-force push, one ref, endpoint guards, post-hydration remote check, exact pre-push advertisement guard, and eventual app-only source finalization are retained.

## Finding REC-01 — frozen hydration command fails with an existing partial HEAD

**Material liveness gap; revision required.**

The frozen body uses this per-object command form, while leaving `GIT_NO_LAZY_FETCH=1` set:

```sh
timeout --signal=TERM --kill-after=5s 60s \
  git -c gc.auto=0 fetch --no-tags --no-recurse-submodules \
  --no-write-fetch-head origin <exact-blob-oid>
```

A fresh public partial probe fetched bootstrap `107c16dd5d2cab6ea373c5726041df06d0a3d2ee` with depth two and `blob:none`, made that exact commit HEAD, and independently verified all three preimages absent. The exact unmodified frozen Python body was then executed as control machinery against the approved public GitHub repository, with prompting/credential helpers disabled and lazy fetching still prohibited. It failed at the first blob:

```text
fatal: bad revision '2b5a4b5d64fcc31ad9a3ff26417e5370c6e70048'
error: https://github.com/theislampill/salah_widget.git did not send all necessary objects
```

The receiving body returned 1 through its checked subprocess failure. All three blobs remained absent. An explicit `--filter=blob:none` combined-three-OID comparison also failed in the same existing-HEAD probe. Thus adding only the filter is not a supported correction.

The local fixture independently reproduced the same missing-object receiving failure. The object demonstrably existed in both the local server and its receiver as an 11,150-byte blob. Adding only command-local `-c fetch.negotiationAlgorithm=noop` made that same missing-object request succeed.

The corresponding corrected body then passed against the actual public endpoint in the same partial probe, with all three objects initially absent and `GIT_NO_LAZY_FETCH=1` retained throughout. It received exactly the bound lengths and SHA-256 content for all three objects, totaling 31,850 bytes. Public routing was disabled afterward; content readback still succeeded.

The narrow inference is that ordinary negotiation through an existing partial HEAD is the material difference: present commits do not establish local availability of their promised blobs. Bypassing that negotiation for these fixed explicit wants resolves the observed failure. No generic change to push policy, source admission, token scope, or lazy fetching is warranted.

The earlier empty-repository explicit-fetch control in `custody-outgoing-pack-diagnosis.md` did not cover this existing-HEAD state. That earlier successful experiment remains true and preserved; it does not override the stronger current counterexample. The original three-blob availability remedy remains supported, but its exact receiving command needs this additional qualification.

## Control boundaries and preserved findings

The initial v1 local graph harness was deliberately minimal. Its setup assumptions were corrected to include actual Git attributes and required top-level blob availability. A later minimal-sender push after hydration requested old `moon/moon-worker.js`, blob `8304bd39b5c44745e7329fa6f30e3f65c68cf077`; this is a path included by the real sparse checkout and was missing only from that minimal fixture. It is not an additional excluded-document requirement or evidence that the frozen source is wrong.

Those fixture limitations are explicitly recorded in `control-interpretation.json`. The definitive old-workflow-absence test was moved to the separately frozen v2 tree with all current bootstrap blob identities selected by the real sparse rules. No v1 positive publication claim is made here.

No candidate programs or product suites were executed. The only public operations were read-only Git receiving of the approved bootstrap and exact public preimages. All pushes were to reviewer-owned local bare repositories; no GitHub mutation or Actions rerun occurred.

## Evidence and preservation

Evidence directory: `{intake}/custody-recovery-review-evidence/`.

Its 48-file `evidence-manifest.json` has SHA-256 `fa52460fe517f80e5141eeffb095482c79699c21f7a7659dd9612224ff2ac5e3`.

| Evidence | SHA-256 |
| --- | --- |
| Static/tree/guard `checks.json` | `186fdee1d7ab0059a446377dcb6d950056260bbac8d8c93a5d739f8446b4705a` |
| Public frozen-command comparison | `1e7642dc32614906549ce73bb2dc29a2ca1bda288e4e16a3f58ed39f96616281` |
| Public noop control | `af6f2f16a189f759473c5f58055edfac27335974394cf404059ae48482f7b83c` |
| Public noop content receipt | `d3920a660389b9c1009afa321e4f691e762f8639431767411d2cac7100d62bec` |

Frozen v1 body SHA-256: `42e322af140528d2a86b20ef4bb6de6e332614935710141edf40ff7734235b07`. Corrected tested body SHA-256: `930e49c9cefd29d0caec28fe95d14acdb66a859c06bed51cf24e86ad82ac13ab`.

`subjects-before.json`, `subjects-after.json`, and `subjects-final.json` agree byte-for-byte on the subject inventories. They bind the old and v1 templates/rendered files, source/public receipts, metadata, first hosted FAIL receipt, and prior outgoing diagnosis. No frozen subject was edited.

**Final judgment: GAP-REVISE for this exact v1 packet.** Its source/public-content scope and static gates pass; REC-01 prevents issuing publication PASS. A distinct exact packet containing the diagnosed command-local correction must be independently reviewed and must retain the actual-public-fetch and precise new-graph control evidence.

