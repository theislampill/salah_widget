# Independent canonical-port and registration receiving

**Disposition: PASS within the canonical-port and regression-registration scope.** No blocking discrepancy was found in the received nine-path overlay. This is an ordinary non-author engineering review by `/root/bootstrap_install_review`, with inherited task context, not a blind review or a formal IMPLEMENTAUDIT lifecycle receipt.

## Subject and preserved history

The reviewed overlay is on `pro/successor-r002f-a2-20261129`, with unchanged HEAD `edcbfec0b6d077f376367290a044f257f2688871` and base tree `76f8374ebe80ce3fd62574f9104215ba03fa6c1a`. It contains exactly nine unstaged paths: the five previously reviewed source/test files, the population registry, and the two generated entries plus inventory. The final byte/scope observation was **2026-11-29T12:23:58.249819+00:00**.

The complete author port packet was independently rehashed: **49 payload members, 6,017,319 bytes**, with manifest `51fb70c933399b1d21c3ff6fbaa2035f33bc8b4ba3413389b8ac3f9079233270` and report `b9f702a530dfae9cc797b2729fd6da95cbf09be68f9f3802cdcbfb12f48a0123`. Its exact file census, seal, copied sources, raw commands, installation journal, and preimage records were checked. An unchanged full copy is retained in `received/port/`.

The earlier proposal manifest `5db5ffa1f6e57cef3e4b3f99aa467a7ee67e9c4f8908b31c38a0158fda586656`, my completed bootstrap-review manifest `52db994802aaa88ce66aa9f275a0dccaf9286b82c1c91fbaa9671ef9322a1025`, and my completed administrative ledger-review manifest `02d969ca16084f665a00e24dac3de9c6ccd73edbd95bf5fcc949cda41daf8026` were fully reverified and remained unchanged. This packet supplements those reviews; it does not replace or broaden their results.

## Byte and custody findings

Each of the five canonical source/test files is byte-for-byte identical to the proposal and to the exact source received in my earlier review. All **484 original build-input associations** were independently rehashed in canonical and frozen views, joined back to the previously independently verified immutable base blob identities, and matched to both packets. The only change within that original input population is the reviewed builder delta. Previously reviewed borrowed immutable asset links were resolved only to their exact unchanged canonical regular-file targets.

All **116 generated outputs, totaling 165,930,631 bytes**, and `GENERATED.json` were independently rehashed and reconciled against the original independent review, the frozen full-build output, the current inventory, and canonical bytes. The generated delta is exactly `index.html`, `offline.html`, and `GENERATED.json`; the other 114 generated files are unchanged. Each entry grew by the already reviewed 39,282-byte passive composition inclusion. No new build was run.

The current non-Git metadata census differs from the author's pre-installation census only at the nine authorized paths. Git reports exactly those paths, with no staged changes. HEAD, tree, branch, index bytes, stored ref-control bytes, and shallow metadata match the pre-port bindings and remained unchanged during this review.

All **18 copy-journal rows** form the nine expected intent/completion pairs in order. Their preimages, source paths, temporary hashes, installed hashes, modes, link counts, and installation summary agree. Old files join the exact base tree and prior independent source/output bindings; the registry preimage also matches the actual base Git blob bytes. New files are absent from the base tree. All replacement temporary paths are absent; generated inventory was the last recorded replacement. These are independently checked records corroborated by current bytes, not a claim that I personally witnessed historical fsync or rename operations.

The nine candidate Git blob identifiers were independently computed from file contents without writing objects. Read-only `cat-file`, with lazy fetching disabled, reported all nine **missing** before and after the controls. This is a bounded observation supporting the future clean receiver prerequisite; it is not the future receiver, commit, publication, or remote readback.

### Exact canonical bindings

| Path | Bytes | SHA256 |
|---|---:|---|
| `real-sky/native-composition-bridge.mjs` | 6,037 | `98f2155593641b8bc2bc79c8afe5f17f5c8ac65a97e30b5a86ceb27ad43bb196` |
| `real-sky/native-composition-bootstrap.mjs` | 788 | `198ac23e0083867b0db43e33443d69514df9219efc0587ba517f66fca68635a0` |
| `tools/build_native.py` | 12,898 | `c4f4b363d22c5140f8d9bd74bead28efe09c6e6a8b29ac602cdf178327920298` |
| `tests/real-sky/native-composition-bootstrap.test.mjs` | 1,917 | `ed070f7cdffb1924c648f27a6cce52d2edfa92f13b8c5efbdce53b34fb9b078d` |
| `tests/native-composition-topology.test.cjs` | 5,676 | `7854546f5f65dad0038abd5fc8c75aec6808449059c9c96261c0c97f3d0ba900` |
| `tests/regression-population.json` | 68,572 | `aad72f2dfebfc77c01a6b09724afac95e8b0efd92473b44711e5f1bded1bec4c` |
| `index.html` | 1,826,908 | `a96a7ea44e04556701f05a36a37e4c43d657a21b2b9682fea324dcb2932b55c9` |
| `offline.html` | 81,993,086 | `e054a61cfb334f217f6b64e572a1338a5b38a833b5ed94b5273ed774c9abbbf9` |
| `GENERATED.json` | 16,650 | `335aa36f814b111ac480a52a33f0e0408a1cc4babf9a014a85a4ca6e3ee2496a` |

## Registry and canonical controls

The registry has exactly four inserted lines: one `tests/native-composition-topology.test.cjs` entry in `nativeTestGlob`, and one `tests/real-sky/native-composition-bootstrap.test.mjs` entry in each of the existing `real-sky-mjs` command's `argv`, `covers`, and `inputs` arrays. Each occurs exactly once in its required array. Removing those four lines reconstructs the old registry **byte-for-byte**; removing those four array elements also reconstructs the entire old JSON structure. No previous population, command, exclusion, module, or ownership entry changed. The independent patch is `registry-independent.patch`.

Author raw command metadata and output were checked, including source overlays, registry SHA, exact named tests, terminal counts, exit codes, and stderr. I then independently executed only the two controls necessary for this new canonical namespace and registry receiving:

| Control | Actual result | Scope |
|---|---|---|
| Canonical bootstrap and generated topology tests | **5/5 PASS**, exit 0; no failures, skips, TODOs, cancellations, timeout, or stderr | Two module controls and three Node VM controls using the actual generated programs |
| Selected `native-runner-contract` | **46/46 PASS**, exit 0; no setup errors, no selected-case exclusions, no unexpected result ledger entries, `sourceUnchanged: true` | The required regression-runner contract population against the exact current nine-file overlay and registry |

The five-case run began at `2026-11-29T12:23:49.977861+00:00`; its raw output SHA256 is `92ab297fec706f3e459c9e1d94443c169717fb5f1d3a8e3e72ad092f2071ed42`. The 46-case run began at `2026-11-29T12:23:50.646421+00:00`; its complete results SHA256 is `75720c88931f340781d7e37e3e519aa3d3a9f965e3e3cdf5c000e6381afaeee5`. Command records, raw streams, actual 46-case log, and source identities are included. The final receiving check rehashed source and generated bindings again and confirmed canonical metadata, Git controls, the frozen view, all four prior packets, and all nine candidate-object absence observations unchanged.

## Preserved negative and limitations

The first receiving-program attempt stopped **before any product test** because my digest helper initially required the frozen input path itself to be a regular file. `moon/assets/colour.bin.gz` is a previously reviewed borrowed immutable symlink to the exact canonical asset. The old independent census records `borrowed_immutable_input`, and the author baseline records `frozenIsSymlink: true`. The correction permits only those exact predeclared borrowed paths, their exact canonical regular-file targets, and the original byte bindings. The failed program, raw traceback, and classification are preserved as `receive-attempt1.py` and the `receiving-attempt1*` records. This is a reviewer instrument/preparation failure, not a product failure. The corrected receiving completed successfully; neither test control was repeated.

Existing author preparation negatives, old fixture/launcher observations, and the earlier nonblocking bridge-comment observation remain in the unchanged prior packets. The separate host-input helper remains outside this installed overlay and outside this verdict; the port report's BRI-2 context is preserved. Only the reviewed passive bootstrap/bridge inclusion and its test registration are installed. No adapter, selected-host activation, hook, CI, Moon, existing-parent, or publisher source change was added in this port.

Actual generated-program execution in Node VM does not establish browser/native qualification, physical-device evidence, geometry or styled-publication suitability, visual/scientific acceptance, real host-input integration, performance, owner judgment, whole-RLGWO acceptance, merge, delivery, or closure. The earlier hosted gates retain their original subjects and results; this review does not rebind them to the nine-path overlay.

Controller discovery again returned exit 1, `claim-run.sh: ambiguous controller population: 0`. No controller or formal audit receipt was created. I performed no build, browser/native execution, canonical write, Git staging/object insertion/commit/ref movement, network publication, or external comment. Review outputs are confined to this separate packet. The canonical-port receiving window is complete; subsequent publication or changes require their own correctly bound evidence.
