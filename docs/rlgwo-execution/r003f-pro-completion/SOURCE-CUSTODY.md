# R003F source custody and finalization

**The recovery source import succeeded, and the R003F successor executor reports completed source-only finalization at [`eb953d51ee882bd6d749a01d62bf146a96a80456`](https://github.com/theislampill/salah_widget/commit/eb953d51ee882bd6d749a01d62bf146a96a80456).** This record concerns that historical source step; it does not assert the successor branch still has that head after later increments.

The hosted import was independently received in the [actual recovery report](../../state-contracts/evidence/R003F/successor-20261129/reviews/custody-recovery-hosted-review.md). Finalization identities and the unchanged-original-branches statement below come from the R003F successor executor's explicitly reported API/native Git readback. This transcription preparation performed no new live verification or publication.

## Preserved history

| Stage | Recorded outcome | Evidence |
| --- | --- | --- |
| First hosted run | **FAIL** for outgoing source import; bounded smoke PASS. HOST-01 identified an absent public old-document preimage under disabled lazy fetching. No published import was observed. | [46242627665, attempt 1](https://github.com/theislampill/salah_widget/actions/runs/46242627665); [full first-run report](../../state-contracts/evidence/R003F/successor-20261129/reviews/custody-hosted-review.md) |
| Recovery v1 | **GAP-REVISE, unpublished.** REC-01 reproduced failure negotiating explicit preimages from a partial repository with bootstrap HEAD. | [Full v1 report](../../state-contracts/evidence/R003F/successor-20261129/reviews/custody-recovery-review.md) |
| Frozen recovery v2 | **PASS for the exact frozen packet.** Original report SHA-256 `95a6ee96fffc7d1b362be8187c695557faefcec31fa8e3be1fa99244c824edb8`. | [Full v2 review](../../state-contracts/evidence/R003F/successor-20261129/reviews/custody-recovery-v2-review.md) |
| Actual recovery | **PASS** for bounded smoke and source import; both jobs succeeded. | [46253339393, attempt 1](https://github.com/theislampill/salah_widget/actions/runs/46253339393); [full receiving report](../../state-contracts/evidence/R003F/successor-20261129/reviews/custody-recovery-hosted-review.md) |
| Source finalization | R003F successor executor received the exact source tree, with the actual import as sole parent and only the two transport additions deleted. | [Finalization commit](https://github.com/theislampill/salah_widget/commit/eb953d51ee882bd6d749a01d62bf146a96a80456) |

The first hosted FAIL report remains bound to original SHA-256 `a7244a7692d489a559efa7335e79f3bdab1664b7f3b7e07eb477d6b63ba3fc67`; unpublished v1 remains bound to `4757d48eaf1d92afadf3e45271105779885b967e2ba41fddb01af15568049c49`. The successful recovery report remains bound to original SHA-256 `ea3e6b2dab591bf76cd7a3ba37641f669df0d8c79b4f9a732a22b1e55a3d622b`. Publishing portable transcriptions does not revise those historical outcomes.

## Exact source and commit identities

| Subject | Identity |
| --- | --- |
| Original source | [`4386670fbcb72b399f8e108cf574940faf45da14`](https://github.com/theislampill/salah_widget/commit/4386670fbcb72b399f8e108cf574940faf45da14), sole parent `b706f090feab1ef0f36fbc0a66fc7d2a50046157` |
| Source / finalization tree | `adc4c432493563be3f160daee35b1c74ae88cc17` |
| Source inventory | **20 paths**, canonical row SHA-256 `b75a0169d9baf5391ce89742fc4a6095f0d831a046fbed01de20659fbcec45cb` |
| Raw transport bundle | **61,690 bytes**, SHA-256 `2ed80fb6bb736652432bb15f77743aeac17ae97c66ea23edb5a4bca77b7de5cf`; **30** source-minus-base packed objects |
| Recovery bootstrap | [`0b698fa3c89382165437b328aeb54802dba1bfe6`](https://github.com/theislampill/salah_widget/commit/0b698fa3c89382165437b328aeb54802dba1bfe6) |
| Actual import | [`f7bb69c35393a5c6804dfc4ab5ccc97574fc2232`](https://github.com/theislampill/salah_widget/commit/f7bb69c35393a5c6804dfc4ab5ccc97574fc2232), tree `ce80f884b76ab8517da53406b6a37b724aa8dffe` |
| Import ordered parents | `0b698fa3c89382165437b328aeb54802dba1bfe6`, then `4386670fbcb72b399f8e108cf574940faf45da14` |
| Retained import `.github` | `64eee763c8f882c3a7e7d2ef7607418680d0c59d` |
| Source finalization | [`eb953d51ee882bd6d749a01d62bf146a96a80456`](https://github.com/theislampill/salah_widget/commit/eb953d51ee882bd6d749a01d62bf146a96a80456), sole parent `f7bb69c35393a5c6804dfc4ab5ccc97574fc2232` |

At the finalization commit, `.github/r003f-successor-public-source.bundle.b64` and `.github/workflows/r003f-successor-source-custody.yml` are absent. These are the exact two deletions from the import. The R003F successor executor reports the original branches unchanged in its latest readback; this packet does not independently reverify them or assert a perpetual branch lock.

## Actual successful-run evidence

The recovery smoke received **34/34 composition** and **12/12 transport** tests, with zero failures, cancellations, skips or TODOs. Both builds reported `written=0`, `removed=0`, `unchanged=117`; frozen V1 reported `PASS: frozen V1 payload and anchored manifest`. The exact fail-fast script and `exit=0 / stage=smoke-complete` establish all **six** clean-source guards passed; there is no separate after-job filesystem snapshot.

The import received exactly **three public old-document preimages, totaling 31,850 bytes**, with all path/OID/type/size/SHA checks. Its exact reviewed body uses command-local `fetch.negotiationAlgorithm=noop` while lazy fetching stays disabled. The write-token job executes bootstrap-owned receiving/Git machinery and no candidate programs. Its actual artifact ends `exit=0 / stage=imported`, with `PUBLIC_SOURCE_IMPORTED_FINALIZATION_PENDING`; the later R003F successor executor finalization is recorded separately above.

| Actual artifact | ID | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| First FAIL run / import | 15302537805 | 4,522 | `188b5ce1d7a8114c5d3e15f69bf91bf01cdd5e566d9eae0ebff631c7fe617bf3` |
| First FAIL run / smoke | 15302685924 | 7,273 | `8d6958c2a559fde0e297147d8fdb45f4ebf20be7dc5db7ba0fa743f1911211f3` |
| Successful recovery / smoke | 15306094727 | 7,287 | `74ae08a5604302313827e4530e3c2fae8a6d2cc2855fd040ae2a3ce1ca20697d` |
| Successful recovery / import | 15306369080 | 5,788 | `11fb8f556371ed2e84eee2016065bbdda72e434d2505a721762a28b7b040ff9b` |

The two successful recovery ZIPs bind the exact recovery head and attempt 1. Their original bytes matched GitHub API digests before safe extraction. Full artifact names, preimage identities and counters are retained in [SOURCE-CUSTODY.json](SOURCE-CUSTODY.json) and the complete receiving reports.

## Full public review record

All fourteen reports below are **complete portable transcriptions**, with an explicit disclosure envelope. Only declared host-path substitutions alter their original bodies. They do **not** claim original byte identity or constitute new independent approval. The [transcription manifest](../../state-contracts/evidence/R003F/successor-20261129/reviews/TRANSCRIPTION-MANIFEST.json) binds each original SHA-256, public SHA-256, exact replacement rules/counts and historical subject scope. Existing logical reviewer IDs and the portable `{receipt}/tmp/...` template remain unchanged.

| Full report | Historical outcome / scope |
| --- | --- |
| [moon-source-review.md](../../state-contracts/evidence/R003F/successor-20261129/reviews/moon-source-review.md) | GAP-REVISE |
| [moon-source-rereview.md](../../state-contracts/evidence/R003F/successor-20261129/reviews/moon-source-rereview.md) | PASS, authored source only |
| [moon-admission-review.md](../../state-contracts/evidence/R003F/successor-20261129/reviews/moon-admission-review.md) | PASS for source admission; separate static CI PASS |
| [source-commit-review.md](../../state-contracts/evidence/R003F/successor-20261129/reviews/source-commit-review.md) | PASS, exact commit custody |
| [source-public-scope-review.md](../../state-contracts/evidence/R003F/successor-20261129/reviews/source-public-scope-review.md) | PASS, public source and revised bundle |
| [custody-exact-review.md](../../state-contracts/evidence/R003F/successor-20261129/reviews/custody-exact-review.md) | PASS, original frozen transport packet |
| [custody-hosted-review.md](../../state-contracts/evidence/R003F/successor-20261129/reviews/custody-hosted-review.md) | FAIL import; PASS bounded smoke |
| [custody-outgoing-pack-diagnosis.md](../../state-contracts/evidence/R003F/successor-20261129/reviews/custody-outgoing-pack-diagnosis.md) | PASS, local countermeasure only |
| [custody-recovery-review.md](../../state-contracts/evidence/R003F/successor-20261129/reviews/custody-recovery-review.md) | GAP-REVISE, unpublished v1 |
| [custody-recovery-noop-diagnosis.md](../../state-contracts/evidence/R003F/successor-20261129/reviews/custody-recovery-noop-diagnosis.md) | PASS, local noop and exact v2 graph controls |
| [custody-recovery-v2-review.md](../../state-contracts/evidence/R003F/successor-20261129/reviews/custody-recovery-v2-review.md) | PASS, frozen v2 recovery packet |
| [custody-recovery-hosted-review.md](../../state-contracts/evidence/R003F/successor-20261129/reviews/custody-recovery-hosted-review.md) | PASS, actual recovery source transport |
| [firefox-integration-review.md](../../state-contracts/evidence/R003F/successor-20261129/reviews/firefox-integration-review.md) | PASS, exact fifteen-path source integration |
| [a2-moon-interface-receiving.md](../../state-contracts/evidence/R003F/successor-20261129/reviews/a2-moon-interface-receiving.md) | PASS, bounded direct-interface comparison |

## Remaining separate work

The three-file successor CI increment (**CI3**) remains separate future work: `.github/workflows/qualification.yml`, `tests/test_r002a_qualification.py`, and `docs/state-contracts/R002A.md`. Its historical static-source review does not establish a full hosted gate result. This custody record claims no full qualification, actual A2 parent integration, native rendering, physical or experiential acceptance, owner acceptance, deployment or work-order closure.

This publication candidate requires root receiving and separate public-scope validation before publication. Its preparation changed no repository source, tests, build outputs, index, refs or external application.
