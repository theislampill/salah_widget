> **Portable historical transcription.** Original report: `custody-recovery-noop-diagnosis.md`; original bytes: 6991; original SHA-256: `842a1daa79ee6096870dc49114a21bc4196c9025ddd35ba6106a5093afc0969e`.
>
> The complete original report follows. Within that report body, only the declared host-path substitutions were made. This public rendition does **not** have the original byte identity and expresses **no new independent review or approval**. Original findings, outcomes, hashes and subject limits remain historical.
>
> Portable roots: `{repository}` is the review repository, `{intake}` its external evidence directory, `{workspace}` their workspace parent, and `{temporary}` the absolute temporary directory. Exact rules, counts and both content identities are in [TRANSCRIPTION-MANIFEST.json](TRANSCRIPTION-MANIFEST.json).
>
> Substitution counts: repository_root=0, intake_root=0, workspace_root=0, temporary_root=0.

<!-- Original report body begins; only declared host-path substitutions follow. -->
# R003F recovery receiving correction — bounded diagnosis

**Disposition: PASS for the command-local noop countermeasure and the exact final v2 graph control.** This is transport evidence, not a hosted run or publication receipt.

## Confirmed receiving failure and correction

The immutable recovery-v1 workflow, SHA-256 `e01fb1fdd0bd05cffea5c79fd6afcd6bf80c1b72e89fd6929f817931fc1fe3cd`, failed its exact per-object receiving body in a fresh public partial repository with bootstrap `107c16dd5d2cab6ea373c5726041df06d0a3d2ee` as HEAD, all three historical documentation blobs absent, and `GIT_NO_LAZY_FETCH=1`.

The first requested object was `2b5a4b5d64fcc31ad9a3ff26417e5370c6e70048`. Git reported `fatal: bad revision` for that exact OID and that the public repository did not send all necessary objects. A combined three-OID fetch with explicit `--filter=blob:none` also failed in the same state. The frozen body and comparison left all three objects absent.

Adding only command-local `-c fetch.negotiationAlgorithm=noop` to the fetch command made the same public receiving operation succeed. Lazy fetching stayed disabled throughout. The exact corrected Python body has SHA-256 `930e49c9cefd29d0caec28fe95d14acdb66a859c06bed51cf24e86ad82ac13ab`; independent extraction proves it is byte-identical to the final v2 workflow's preimage body. The original body SHA-256 is `42e322af140528d2a86b20ef4bb6de6e332614935710141edf40ff7734235b07`.

The bounded inference is that default negotiation through a partial HEAD was the relevant receiving condition. The earlier empty-repository fetch success did not cover it. The correction changes negotiation for the three explicit immutable wants; it does not relax source validation, lazy-fetch prohibition, token permissions, ref leases, or push policy.

## Exact public preimages received

All paths are under `docs/rlgwo-execution/r003f-pro-completion/`, bound to source base `b706f090feab1ef0f36fbc0a66fc7d2a50046157`.

| File | Git blob | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| `REQUIREMENTS.md` | `2b5a4b5d64fcc31ad9a3ff26417e5370c6e70048` | 11,150 | `2e632fb227bfafa4023078810844fa9ecdc9c9e579adf2e90f4e79a33640fb40` |
| `STATUS.md` | `36a094c3d9e96f68bfdac9ed873abbf33576dd69` | 11,466 | `4fa3fdcfc68231463abb244d5d0c0c53e9cee78062451d6477a3b28a0b4f5332` |
| `SUCCESSOR-PLAN.md` | `3be1430b40e63b1132aad449a4da78ac310828ea` | 9,234 | `dd54d7f42e497a0d38558a727909eb5e95b20edcb90dbb49709870c23e7d2e60` |

Total: **31,850 bytes**. Exact type, size, content hash, and immutable base-path checks passed. Public routing was disabled afterward and content readback still succeeded. The public receiving receipt and final v2 local receiving receipt are byte-identical, SHA-256 `d3920a660389b9c1009afa321e4f691e762f8639431767411d2cac7100d62bec`.

Public evidence remains in `intake/custody-recovery-review-evidence/`: comparison SHA-256 `1e7642dc32614906549ce73bb2dc29a2ca1bda288e4e16a3f58ed39f96616281`; successful noop control SHA-256 `af6f2f16a189f759473c5f58055edfac27335974394cf404059ae48482f7b83c`.

## Exact v2 graph: negative and positive local push

The final control used workflow SHA-256 `051b885659c2517ba323e96abe6616285eb1f2b0cdff51e7cb859951648f5f62`, bootstrap tree `7af6a9aa26413e8997963ea7316b59c5e7a037fb`, source `4386670fbcb72b399f8e108cf574940faf45da14`, and source tree `adc4c432493563be3f160daee35b1c74ae88cc17`.

Fresh local filtered sender/receiver stores were seeded only from previously independently received public Git objects. They had no alternates. The sender materialized the **1,131 exact current bootstrap blob identities selected by the actual sparse rules**, totaling 338,480,904 inflated bytes, directly into its object store. No worktree or candidate program was created. Source bundle receiving used the unchanged prescanned raw SHA-256 `2ed80fb6bb736652432bb15f77743aeac17ae97c66ea23edb5a4bca77b7de5cf`.

The local-only recovery commit was `7736bc50b5d990af7568ba089a55c167071487ef`, with the exact v2 tree and sole parent `107c16dd5d2cab6ea373c5726041df06d0a3d2ee`. The local-only import was `25abd5e143b8b3025babe0aa6271d1ef63ccfdd3`, with tree `ce80f884b76ab8517da53406b6a37b724aa8dffe` and ordered parents `[7736bc50b5d990af7568ba089a55c167071487ef, 4386670fbcb72b399f8e108cf574940faf45da14]`. These are diagnostic commit identities, not proposed or actual published commits.

The first push, before hydrating the three old docs, failed on missing REQUIREMENTS `2b5a...` and left the local target at its recovery bootstrap. The exact frozen v2 preimage body then received the three blobs from the local public-object fixture, keeping lazy fetching disabled. The **same import commit** then pushed successfully with exit 0 and empty stderr.

The old first-workflow blob `40b15e9ccb4baa7a5ab83763befd94a149ff5bd8` was expressly absent in the sender **before and after the successful push**. Thus the extra recovery ancestor does not create an outstanding requirement for that historical workflow blob in this exact tested graph.

During both pushes, public Git routing was disabled and only file transport was allowed. The receiver verified:

- Exact import tree `ce80f884b76ab8517da53406b6a37b724aa8dffe` and ordered parents.
- Whole `.github` `64eee763c8f882c3a7e7d2ef7607418680d0c59d`.
- Workflow blob `1d2cfde2b6c40e606fba81d1a8f79b1eeb3d3380` and unchanged bundle blob `721b7037979472b4ea7d191fd86c2dad1541d673`.
- All **32** new reachable objects relative to the recovery bootstrap, with matching sender/receiver object sets and concrete object type/size readback.
- All **20** exact source postimage blob IDs, byte lengths, and SHA-256 values.

The new-object closure is complete. Unrelated inherited public base objects may remain promised in the local receiver; no full historic-clone claim is made.

## Evidence and limits

Final v2 evidence is in `intake/custody-recovery-v2-review-evidence/`. Its 29-file manifest SHA-256 is `9ae52d9f973c7fea3451b91c4a2550f9c63bc261bb124940fde0b84dc88e16ed`.

The exact graph result has SHA-256 `ae5c67e836c792f76d2d21c3ea48e04375f0b624b7219e7dc514fcbd52367406`; destination object closure has SHA-256 `d705f5f56550fbf44aa02b9fadabf7401f61fc47f15087c8dce7347a0655d33c`. Its descriptive note was corrected before freeze to identify the full sparse blob set; recorded command outcomes and assertions were unchanged.

An earlier minimal fixture omitted the guaranteed included old Moon worker blob and therefore was not used as the final transport proof. The final control includes the exact current sparse set and resolves that fixture limitation.

No actual GitHub push, workflow rerun, product build, native-device test, browser action, or source-program execution occurred. The public Git operations were read-only receiving of approved public objects. V1 remains GAP; the first hosted run remains FAIL. These controls support independent review of the exact v2 packet and do not replace actual subsequent hosted/import/finalization receiving.

