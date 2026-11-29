# Finalized canonical Moon — bounded receiving

**PASS for public source identity, ancestry, finalization, and the selected API observations below.** This is ordinary independent source/publication receiving, with no audit, controller, implementation, integration, lifecycle, or closure authority. The two requested comments were received from GitHub: [#96 / 7254932441](https://github.com/theislampill/salah_widget/issues/96#issuecomment-7254932441) and [#140 / 7255004905](https://github.com/theislampill/salah_widget/issues/140#issuecomment-7255004905).

## Published identities and exact finalization

The GitHub Git commit API identifies canonical source `4386670fbcb72b399f8e108cf574940faf45da14`, sole parent `b706f090feab1ef0f36fbc0a66fc7d2a50046157`, tree `adc4c432493563be3f160daee35b1c74ae88cc17`.

The actual ancestry is:

- Import `f7bb69c35393a5c6804dfc4ab5ccc97574fc2232`: ordered parents `0b698fa3c89382165437b328aeb54802dba1bfe6`, then canonical `4386670fbcb72b399f8e108cf574940faf45da14`; import tree `ce80f884b76ab8517da53406b6a37b724aa8dffe`.
- Finalization `eb953d51ee882bd6d749a01d62bf146a96a80456`: sole parent `f7bb69c35393a5c6804dfc4ab5ccc97574fc2232`; tree exactly `adc4c432493563be3f160daee35b1c74ae88cc17`.
- Review publication `5885dbd0173196e8fd25d57a9c14977b85cfa66d`, tree `03339b5cea42428f70bc3e328122f6faf7b563db`, descends through `b28e699d2fd27e6fc331404d6bb9f752342fbea5` and `7232ab40f4866ffcffbd5b010b30bfd2b745e671` to that finalization.

Seventeen complete nonrecursive tree responses were independently reconstructed as Git tree objects; every hash matches. Comparing import to finalization through the only changed root entry, `.github`, proves exactly two leaf deletions:

- `.github/r003f-successor-public-source.bundle.b64` — blob `721b7037979472b4ea7d191fd86c2dad1541d673`, 82,257 bytes.
- `.github/workflows/r003f-successor-source-custody.yml` — blob `1d2cfde2b6c40e606fba81d1a8f79b1eeb3d3380`, 54,235 bytes.

Every other imported entry is unchanged. Carrier bodies were not downloaded. The API supplies commit identities and parent order; raw commit hashes are not claimed from normalized JSON metadata.

## Independently received source bytes

Both files were fetched separately at canonical `438` and review publication `5885`. UTF-8 byte lengths, SHA-256, and independently computed Git blob hashes match at both commits and match the earlier extracted candidate files and their binding JSON.

| Path | Bytes | SHA-256 | Git blob |
| --- | ---: | --- | --- |
| `moon/src/moon-detail.mjs` | 20,418 | `ba6ac7883ead37163cfb5fe8ab5619469b710ae7384b8cdac609b98cc7c9239d` | `8487ad18d72c6191a52976010186d699231d0b34` |
| `moon/src/moon-native.mjs` | 46,347 | `7924e69fa47b78180cef343e0d5330d2937b475c0aed36bb995e1a111ccd8845` | `eac518e0a3b152b6e6168882e3bbdb7cc7307d66` |

Both root trees join through Moon tree `92ddf3dc79a1b253b8b015a9fbe36d45d235c7b1` and source tree `93ee21bc16baebd24a7dc795fe6cd9e9302c5e82`. Thus these are the actual public source bytes, independently linked to both immutable subjects.

## Canonical selected API observations

The [native source](https://github.com/theislampill/salah_widget/blob/4386670fbcb72b399f8e108cf574940faf45da14/moon/src/moon-native.mjs) returns an **outer** `lunar-presentation-capture/1` from the existing detail wrapper's `captureComposition(request)`. It retains original clock/admission, epoch, accepted/waiting record identities, selected blend weight, and a presentation-only currentness predicate. Its `detail` member is the **inner** `lunar-composition-capture/1` token registered in the detail consumer's WeakMap. The selected composition's `moon` must be that inner token.

The [detail source](https://github.com/theislampill/salah_widget/blob/4386670fbcb72b399f8e108cf574940faf45da14/moon/src/moon-detail.mjs) accepts `native-composition-selection/1`, binds the exact frame/raster fields, selected canvas, cloud sampler/factor, parent currentness and inner lunar currentness, and returns a one-use `staged-lunar-composition/1`. Call `stage.commit(control)` directly. It captures `control.write`, checks local currentness before each callback, requires synchronous callback execution and a strict `true` return, and guards placement, width, height, pixels, and each style field separately. A cache hit still uses a controlled no-op. The attempt consumes the stage; each actual mutation first invalidates the visible cache. Failed/throwing effects can therefore leave touched output for parent recovery.

Original Moon eligibility, A2 prepared-stage currentness, and completed parent receipt/retirement currentness remain distinct predicates. The native predicate checks accepted/waiting identity, epoch, original clock continuity and admission, selected up, and `publishedToken === record.token` with `textureUp === selectedUp`. It does not poll, adopt, or repaint to make a stale selection current. These checks are observed source mechanisms, not new runtime qualification.

Native mode exposes the mutable `nativeSurface` canvas. The parent must copy it synchronously into an owned stable presentation surface before an asynchronous readiness gap, preserving original currentness and geometry. `unavailable` does not certify a required night-time Moon. The historical A2 review also requires explicit parent-owned `stableSurface` construction for the documented staged mask path. Only omission of the third compose argument selects legacy behavior; explicit malformed, null, or undefined selection does not silently become omission. Preserve the existing composition wrapper and canonical Moon owner.

## Historical reviews and remaining dependency

The full [SOURCE-CUSTODY.md](https://github.com/theislampill/salah_widget/blob/5885dbd0173196e8fd25d57a9c14977b85cfa66d/docs/rlgwo-execution/r003f-pro-completion/SOURCE-CUSTODY.md), full [A2/Moon interface review](https://github.com/theislampill/salah_widget/blob/5885dbd0173196e8fd25d57a9c14977b85cfa66d/docs/state-contracts/evidence/R003F/successor-20261129/reviews/a2-moon-interface-receiving.md), and exact transcription manifest were received and linked through the public tree. Custody preserves first hosted import **FAIL**, unpublished recovery-v1 **GAP-REVISE**, frozen recovery-v2 **PASS**, and reported actual recovery **PASS** as separate subjects. This receiving did not rerun or reacquire those historical executions.

The interface review's subject is A2 `ecf996e495dcfd33306dab46635d6a522d571293` / tree `e7e127ccf00b427728e7cf312ff0c0bb3d82da79` against Moon `438` / tree `adc4`. Its original 18,483-byte body hashes to `fb76007dbb65a8acc0b2b9487424200a05b5e775c29a996a32cd8f060dc8b472`. Its 19,492-byte public rendition hashes to `d56849c20225dff3214f954313d2e0a7808002404d56b1eb68c8d2daf16dda16`; removing the declared 1,009-byte envelope independently reproduces the original body hash. All four substitution counts are zero for this report. The manifest retains the exact ordered path-substitution rules and per-report original/public identities for all fourteen reports. Their tree presence and sizes are verified; thirteen other full bodies were not copied or re-reviewed.

Its PASS remains a bounded direct-interface comparison: the observed parents were uninstalled legacy callers, cumulative source receiving remained the coordinator's responsibility, and combined implementation/native/owner/closure claims were excluded. It does not automatically qualify the later A2 `f8c8250a` optional parent or the root's current successor tree.

Comment #140 explicitly acknowledges **future** exact-selection ownership observation, withdrawal after expiry, and successor-safe retirement through supplied parent control. Existing `state.skyOwner` / `clearFor(owner)` uses renderer labels, and the published label is assigned only after successful selected writes. The new dependency must account for output touched before failure without hiding a successor. No such API was imported, invented, or treated as implemented here.

## Boundaries and packet

No repository/Git mutation, test/build/browser/native operation, workflow execution, large asset download, or external comment was performed. Original-branch preservation was not independently rechecked. The known IMPLEMENTAUDIT controller-zero discrepancy remains outside this packet's authority.

`verification.json` records every join and bounded check. `manifest.json` binds every retained file; `seal.json` binds that manifest and this report. Source identity is received; selected parent activation, new ownership/retirement API, cumulative integration, generated association, full hosted/native qualification, physical/experiential/owner acceptance, and closure remain separate.
