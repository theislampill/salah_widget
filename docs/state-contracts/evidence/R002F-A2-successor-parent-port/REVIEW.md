# R002F-A2 optional parent: independent canonical port receiving

**PASS at the optional source-port and registration scope.** The exact reviewed V3 module was ported unchanged, all 59 retained positive cases passed against the final canonical files, and the required selected registry gate returned **`VERDICT PASS`** with 46 runner-contract tests. No new code-port defect was found.

**Separate administrative opinion: PASS at append, digest and locator scope.** The ledger preserves its original 16 events and digests, all 109 prior receipts and every other metadata field. The four appended events resolve their references. Six commit-pinned public locators match the corresponding immutable Git object bytes; two pending-publication SVG paths match their recorded local bytes.

These are ordinary independent receiving opinions. They do not grant formal audit authority, host installation, publication, broader qualification, owner acceptance or work-order closure.

## Review identity and exact subject

This is the same non-author reviewer continuing the V2 and V3 reviews. The reviewer did not author the candidate, its repairs, canonical port, registry edit or root ledger append. The continuation is disclosed; this is not a fresh-context or blind review. Only task-owned evidence was written under `parent-port-review`; no canonical source, index, Git reference, browser, server, network or shared lock was changed by this reviewer.

The author’s final seal was received before freezing source or executing the canonical controls. Complete file-census, size and SHA-256 checks passed for the author port packet, the V3 proposal and the retained V3 review:

| Packet | Manifest SHA-256 | Members / bytes |
|---|---|---:|
| Canonical port | `606f5e7a4c2525e40a925263b56b48d2265c7e8fe7aea0824aa98aaa1587696a` | 71 / 785,775 |
| V3 proposal | `4395bdbc160e1d5450b36998986745cb4b1330e4a98a88e5cae018aea69a218b` | 149 / 933,549 |
| V3 review | `037e31ba751e8c3eb0887760cde2933f3842443fefbd0e27ba5335d24ade2efe` | 254 / 1,330,910 |

The canonical-port seal is `bbc7f16c956ec19b9b3eedbc82131ca1f315e09f78c54cb7e828f16e3b78b06a`; its author report is `75758cfe09156e66ae521427eed7e19c18ae08b82c136c41c0c31f23c11602f9`. Source custody is bound to immutable base `bb13ad870ae2a8d2fee38d94620783f265171e99`, tree `bbf39d18cae8399c8813636f4f026910e3c03674`, plus the nine explicitly identified canonical paths. Root’s separate documentation overlay was recorded, not mistaken for reviewer changes or required to be absent.

The post-compaction mandatory controller query retained the existing zero-controller discrepancy. The first query inherited a non-repository working directory and returned 128; the same command from the known repository returned `ambiguous controller population: 0`, exit 1. No controller state, resume receipt, route envelope or lifecycle transition was fabricated. `REVIEWER-ATTESTATION.json` records that boundary.

## Source, test and registry findings

`real-sky/native-composition-selection.mjs` is byte-identical to reviewed V3, SHA-256 `f8c8250a003834b827ec7dae114cec1d77909f913f6aa1d0ac6b8c252d325b59`. The publisher remains `794bcfc44694a75f8d7171b7efc70ff11134a706a259b5191674b6d6023d00e1`. The port introduces no further behavior change.

Each test was independently reconstructed from its retained original, rather than accepting the author’s equivalence fields. The whole reconstructed file had to match canonical bytes. This checks helpers as well as test bodies and assertions. Allowed changes were fixed canonical imports, removal of unused import plumbing and unconditional observation-file hooks, exclusion of the exact trailing Q06 block, and one final LF removal in the recovery file. In-memory observations and assertions remain.

| Canonical file under `tests/real-sky/` | Preserved population | Actual result |
|---|---|---:|
| `native-parent-preservation.test.mjs` | P01–P25 | 25 / 25 |
| `native-parent-ownership.test.mjs` | O01–O10 | 10 / 10 |
| `native-parent-publisher-adjacent.test.mjs` | B01–B07 | 7 / 7 |
| `native-parent-capture-custody.test.mjs` | Directed B01 custody follow-up | 1 / 1 |
| `native-parent-admission-boundary.test.mjs` | F01–F08; seventeen modeled scenarios | 8 / 8 |
| `native-parent-reviewer-boundaries.test.mjs` | C01–C03 | 3 / 3 |
| `native-parent-recovery-adjacent.test.mjs` | Original Q01–Q05 | 5 / 5 |
| **Total** | **59 distinct positive cases** | **59 / 59** |

The final recovery file is `38874f2afd37af829cd59855cd9629a3dee88ca7116d2b36ce46fa3fae54671b`. Appending exactly one LF reproduces the earlier port `f63b76430956a238f324b26094e780eeed3bef9ff3a08bdee3792f825ddabbcc`. No broader whitespace normalization was accepted. The independent 59-case execution uses all seven final files, including that correction.

Preserved coverage includes copied selected payload and metadata (P03), the real Moon control and original eligibility (P04), carried recovery support and Moon ownership (P07–P11), original caller clock consumption (P23), recovery reentry (P24), and prepared Moon bounds (P25). Their exact original bodies and helpers survive the port; their current results are in the raw TAP receipt.

The registry change is exactly 21 inserted path lines: each new file once in `real-sky-mjs`’s `argv`, `covers` and `inputs`. Removing only those lines reconstructs the complete bb13 registry byte for byte. All prior ordering, metadata, other commands, modules and exclusions remain unchanged. The pure population/census read returned no errors. The optional product module is outside the instrument-shaped census and needs no reclassification there.

Outside root’s documentation overlay, exactly the nine authorized paths changed. Seventeen protected source, builder, component, host and generated files matched immutable bb13 bytes. The actual hosts and explicit builder lists still contain no reference to the optional parent. The unchanged publisher, cloud-transfer and contract helpers retain their pins. No build or host activation occurred.

## Actual execution and retained negatives

`commands/` contains exact argv, cwd, start time, bounded timeout, runtime and recorder hashes, source hashes before/after, actual exit codes and raw stdout/stderr. Node was **v24.22.3**, binary SHA-256 `acbe4b8d9153b841ed0697cbfc4f93e767386620edb745ab9358306c0a6f31aa`. Python was **3.12.14**, binary SHA-256 `fa67443527ed9647f760d807e2a38f26340757123e643c4639cf273ed15d5ea7`.

The seven-file Node invocation ran once, with `--max-old-space-size=128 --test --test-reporter=tap --test-concurrency=1`. It exited 0: **59 tests, 59 pass, 0 fail, 0 cancelled, 0 skipped, 0 TODO**, empty stderr. The exact 59 names match the retained population in Node’s observed sorted-file order. A preliminary readback assumed invocation-file order; correcting that parser assumption required no test rerun.

The required command was:

```text
python tools/cp9/run_native_regressions.py --output /workspace/scratch/b36a38df86ff/parent-port-review/native-runner-contract --select native-runner-contract --timeout 45
```

It exited 0 and printed **`VERDICT PASS`**. The retained runner log contains 46 actual runner-contract tests. Setup errors and exclusions are empty; `sourceUnchanged` is true. Its working-source identity binds all nine exact final canonical paths. Root held document writes during this gate. No broader regression population or original controls were rerun for this port review.

**Original Q06 remains a failure.** It was explicitly excluded from the new positive-contract file, not rewritten or rescored as passing. Existing V1, V2 and V3 six-case receipts each retain **5 PASS / 1 FAIL**; the later failure is the constructor’s exclusive-owner refusal under the original aliasing assumption. The V2 PR2 seven-case failure (**6 / 1**) and directed custody failure (**0 / 1**) are also retained. Small exact raw copies are under `retained-negatives/`.

The root full-history archive was checked without extracting or replaying it: `parent-source-and-review-history.tar.gz`, SHA-256 `a23bb2028ff511352fae4d0bb46b16b01d4854ef60a0635f442c67fa6d7cb1ee`, 1,404,306 bytes. All 782 members / 5,751,990 uncompressed bytes match their declared hashes and Git blob identities. The copied historical negative receipts also match those archive members. `HISTORICAL-NEGATIVES.json` records this retention check.

## Separate ledger administrative receiving

The ledger base digest is `0de1d22370f703f24ba98ab34dc836b91b301352d7124f3faa36918c794820fa`; the reviewed append is `dafc8cab323a5d7a4e3062e4b0dcba161fe9c4e7dc4f5e6d8c90f8121765efdc`. Removing E17–E20 and their eight new receipts reconstructs the original ledger bytes exactly. All 20 event digests recompute, every new requirement ID exists in the acceptance map, and every new receipt ID resolves.

Six pinned GitHub blob locators were parsed and their exact commit/path bytes read through local immutable Git objects; each byte count and SHA-256 matches. This is not an HTTP availability or remote delivery claim. The two SVG receipts currently identify local paths; both match their recorded bytes, without claiming publication.

The draft’s incorrect ecf publication-report locator and its original negative remain retained. The same bad Git object lookup independently returned exit 128. The corrected locator points to d4. The regenerated draft also refreshes only the four new event timestamps and their digests, and clarifies that the publication document landed at d4. Those are the entire remaining draft differences; original history remains strict and unchanged.

The initial administrative checker incorrectly required a locator-only draft change. Its source and partial reads remain under `ledger/`; a directed reproduction preserves the actual assertion failure in `commands/ledger-checker-assumption.*`. The corrected checker and successful receipt are separate files, with explicit allowed-difference checks. This was a review-instrument assumption, not a product failure. The final administrative result, exact read commands and difference details are under `ledger-final/`. This work performs no independent product replay or new complete-scope acceptance.

## Remaining boundary

The optional parent coordinates through module-local maps. A later installation must give cooperating preview/refined hosts **one canonical module instance**. The existing separate-IIFE bundling topology is still an integration dependency. Source-port tests do not qualify that topology, source-producer joins, backends, native pixels, physical or experiential fidelity, deployment or acceptance. The evidence supports the bounded port and administrative opinions above; no additional authority is inferred.

## Evidence entry points

`PORT-VERIFICATION.json` binds every source transformation and the nine canonical hashes. `RESULTS.json` binds actual current counts and case names. `HISTORICAL-NEGATIVES.json` separates archived failures from current execution. `ledger-final/ADMIN-REVIEW.json` contains the distinct administrative opinion. `COMMANDS.json` indexes the actual execution receipts. `MANIFEST.json` and `SEAL.json` bind the complete review packet.
