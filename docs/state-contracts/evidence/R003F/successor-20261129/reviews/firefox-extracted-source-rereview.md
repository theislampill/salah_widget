> Publication rendition of the complete original report `firefox-extracted-source-rereview.md`. Original SHA-256: `3b8d8ede6fe2e9b5ff6b76c541b5e139784e222065359d834cdd23dfb5cf8f9f`. Only declared host-path substitutions follow; findings, historical dispositions and authority limits remain unchanged. This rendition has its own digest.

---

# Independent F1 rereview: R003F extracted source

Report state: FINAL

**Disposition: PASS for this exact source revision of cells 1A/1B/1D. F1 is corrected in the reviewed generator.** The source-only suite independently passed all 23 controls, and the original source-swap witness now preserves the pinned 404 after one input-property read. All ten generated artifacts remain byte-identical to those already inspected. This report supplies independent review evidence to the parent; it does not publish the files, receive the composed registry/tree, admit a native runtime or close the wider work order.

## Exact subject and review boundary

Reviewer: `/root/firefox_adapter_review`, separate from the source author. This reviewer discovered F1 and now independently inspected its repair. The parent supplied the immutable revision and common context. This is an ordinary source rereview, not a formal `audit-assess` route or a blind review.

Revision packet root: `{intake}/firefox-extracted-source-revision`.

| Artifact | Bytes | SHA-256 |
|---|---:|---|
| `FINAL-INVENTORY.json` | 11,973 | `a299ec58888fd746f9a36378842cf596573c8512c64520c29c0743c70920622c` |
| `FINAL-REPORT.md` | 8,026 | `923573559b1d793b02be91a6a0604e99ac876f9b98a28ddb3d6f4ad2175a59e9` |
| `PUBLICATION.json` | 10,246 | `73d1c2939e850f6c0f424ee3cc15905002a2b07b12397573f9113226af2f2601` |
| `SOURCE-DIFF.patch` | 8,472 | `05573015b106ec58a690156d32b8144ede04061f2b4cc04e109a563d4c7888d6` |

All 43 inventory members, totalling 281,872 bytes, matched their recorded lengths and digests before and after the controls. The four current repository input files match their declared pins. The original candidate's 28 inventory members and its inventory SHA remain intact. The preserved earlier review and F1 witness match their original files exactly.

Actions were limited to local source reads, hashes, data comparison, one execution of the scoped 23-control suite, one rerun of the original pure supplied-data witness, and writing this report and evidence files outside both packets. No project/browser pipeline was executed. There was no browser, server, provider, Playwright, supervisor, process-ownership probe, lock, lease, installation, repository/index/ref mutation, application write or remote action. Neither candidate nor prior review/witness was edited. No wider or optional test campaign was added. The independently active parser cell was not examined or received here.

## Minimal delta and F1 receiving

Only two proposed public files changed:

| File | Bytes | Revised SHA-256 |
|---|---:|---|
| `tools/qa/r003f/r003f-extracted-source-generator.cjs` | 12,619 | `417915beb836cd14da4736a877e75005789a55e84cb636a5b7b4070f27eae1bd` |
| `tests/r003f-extracted-source.test.cjs` | 28,017 | `d8c819455fe91453d6b52e72b4a62b4ba934aaf653754d60371664cf178e8148` |

An independently generated unified diff of the actual original/revised files equals `SOURCE-DIFF.patch` exactly. The original test file is preserved as the exact 23,107-byte prefix, SHA-256 `3350d5decf85549c5d867cf82610405b5f54dd44be072d50f95c9fc1e4142f0e`; four focused regressions are appended. No original control was removed or weakened.

The generator repair is confined to the source admission/consumption boundary:

1. A private null-prototype `sources` map is created for this invocation.
2. Each of the four input properties is read once.
3. A non-Buffer value is refused; an accepted Buffer is immediately copied using `Buffer.from`.
4. The owned copy's length and full SHA-256 are checked against the unchanged pin before it is stored.
5. All subsequent capture-span extraction and product/health JSON parsing use those verified owned copies. The former caller-property rereads are gone.

Consequently, an alternating getter cannot substitute a later Buffer, and a later input getter cannot mutate bytes already admitted through an earlier caller-owned Buffer. Keeping only the first Buffer reference would not suffice; the actual code creates an owned copy, and the added mutation control exercises that distinction. The function does not expose its admitted source buffers or introduce asynchronous I/O between admission and use. Source pins, selected bodies, wrappers, health declarations and exclusions remain unchanged.

**F1 disposition: corrected and independently verified for the exact revised source above.** The original generator remains historically defective; the earlier GAP report and witness are preserved rather than retrospectively relabeled.

## Focused behavioral evidence

The revised suite was independently run once against the four exact current repository inputs. Result: **23 tests, 23 pass, 0 fail, 0 skipped, 0 cancelled; exit 0; empty stderr.** This is the original nineteen controls plus four new F1 regressions, not a new full repository or native verdict.

| Added control | What it establishes |
|---|---|
| Alternating health getter | One property read; the emitted native-data request retains 404 and the original fixture SHA even though a subsequent getter result would contain 200. |
| Alternating product getter | One property read; recorded scene fraction remains 0.85 from the admitted manifest, not 0.1 from a later value. |
| Alternating capture getter | One property read across all ten copied spans, even when a substituted complete owner retains those spans but differs elsewhere. The emitted helper SHA remains unchanged. |
| Later getter mutates an earlier Buffer | The test verifies that the caller-owned health bytes really become 200 during validation, while emitted status remains 404 from the already owned copy. This tests ownership, not just getter count. |

The retained author RED run binds the original generator and records 19 pass/4 fail. The retained repaired author run records 23 pass/0 fail. Those receipts and raw files match the revision inventory. This reviewer did not rerun the old generator's complete suite: its exact original witness was already reproduced in the prior review, and the retained red history was sufficient for the unchanged predecessor.

The reviewer separately reran the original alternating-health witness against the revised generator, without relying only on the added test. Its substituted bytes had the same digest as the prior failure: `fb871e9af33288f8ae87d20ccb52ff8b73caaeec42b3e4f5aaccb52bfa5962d8`.

| Witness field | Original generator | Revised generator |
|---|---:|---:|
| `healthFixture` property reads | 2 | **1** |
| Returned artifacts | 10 | 10 |
| Page 1 native-data status | 200 | **404** |
| Declared source digest | Original `2fc9fb38…` | Original `2fc9fb38…`, now bound to the bytes used |

The repaired behavior uses the admitted first Buffer rather than silently consuming the proposed substitute. It need not reject an unused later getter value, because that value is never read. No response was served and no fixture body was executed as browser code.

## Unchanged generated artifacts and public scope

All ten generated artifacts are byte-identical to the prior reviewed packet: the helper, extraction manifest, health inventory and seven body files. The deterministic-generation control regenerates those ten artifacts from the exact fixed inputs and compares them with disk. The existing helper remains 9,284 bytes with SHA-256 `a846837106defa1923764105e22705d411ec30cee46cdd54dcd17bfc9eaada1e`. The prior source review's ten original spans, thirteen wrapper ranges, full coverage and closure findings therefore remain applicable to these exact unchanged bytes; this rereview does not infer them for altered code.

The seven body files still total 1,002 bytes. The 404 file remains genuinely empty, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. All ten local request instances and the separate declared external abort retain their original page/index/status/MIME/body/terminal mapping. The inline fixture and the product-eight manifest have not changed. No full capture controller, source permit, runtime constructor, server, new PNG decoder or process validator was added.

The proposed publication still contains twelve files, and its sixteen-path source/input closure exactly equals the previous closure with no duplicates. All four actual input identities were reverified:

| Existing input | SHA-256 |
|---|---|
| `tools/qa/r003f_capture.cjs` | `bef7d68f46112993d3790e6fa9538668c891ed6d6e694b2553a40a63acfcf662` |
| `tools/qa/r003f/r003f-firefox-health-fixture.json` | `2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395` |
| `docs/rlgwo-execution/r003f-pro-completion/firefox-new-serving-manifest.json` | `fc29743b1f40d19b6b5cd043ecfff3a16ca8adb1c952f8aab41e3e1a77d34304` |
| `tests/r0002-ordinary.json` | `40c6412a36a4644ec9db9a5c92ae2e682aa22dfd6bac45be249886cfe7e76282` |

The product manifest uses its existing canonical path. Public guidance still calls for one registered test and one entry for each of the two imported modules, no duplicate command cover, and byte-only treatment of the body fixtures. This review supports receiving the exact twelve files into the parent's composed source work; registry census, exact-tree publication custody and hosted source qualification remain subsequent parent gates. No expected-failure waiver is warranted or introduced.

## Evidence files

Review evidence is retained outside the candidate under `{intake}`. The receipt binds the exact revised generator/test hashes, actual invocation, exit status and raw-output digests. The witness records the one-read/404 result separately from the suite.

| Evidence | Bytes | SHA-256 |
|---|---:|---|
| `firefox-extracted-source-rereview.controls.json` | 1,158 | `543a5f13fa9b637c498d9e7ce6fc509f15579c8cbd7ee42d461bdb8743f08028` |
| `firefox-extracted-source-rereview.controls.tap` | 4,986 | `690800864e477396190dcbf0671a045b4d64ae792085c176961bad38ae6af131` |
| `firefox-extracted-source-rereview.controls.stderr` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `firefox-extracted-source-rereview.source-swap.json` | 442 | `f47744e470b54f73ab05b2e3cd4e309b63c0f25d91639173b2fa321cbfc82a43` |

The prior review remains at `firefox-extracted-source-review.md`, SHA-256 `64fc3c0d9da01618f714093a6371f9db632c05a4f6d53cce4f23430134bf5389`, and the original failure witness remains SHA-256 `aaa8933d98ec86f955d82aad160d24863ad1abc29eb9c642cdc9e7b449b870bd`. Both also match their retained revision-history copies. The repair does not erase the original nineteen-control PASS or the independently discovered gap.

## Remaining boundaries

This PASS is confined to exact-source cells 1A/1B/1D and F1's repair. The parser, full capture/production integration, canonical R0040 source/status/mapping receiving, same-caller production constructor, raw/public/server identity joins, actual CSS application, runtime, common lock/lease, original PID-fd/deadline witnesses, independent terminal evidence and native execution are not received here. Original phase bounds and historical failures remain unchanged. No native, human, owner or whole-RLGWO completion is claimed.

Final disposition: PASS — exact revised source cells 1A/1B/1D; F1 corrected in the bound generator; parent composed/publication/native gates remain separate.
