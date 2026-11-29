# Passive composition bootstrap — canonical port author report

**Status: exact authorized port verified; awaiting separate independent port and publication receiving.** This packet records installation onto branch `pro/successor-r002f-a2-20261129`, unchanged HEAD `edcbfec0b6d077f376367290a044f257f2688871`, tree `76f8374ebe80ce3fd62574f9104215ba03fa6c1a`. At the final verification boundary, exactly nine authorized paths differed from the clean baseline. No staging, commit, ref movement or Git object insertion was performed.

## Received authority and immutable subjects

The owner commissioned the bounded passive bootstrap installation. The source proposal manifest is `5db5ffa1f6e57cef3e4b3f99aa467a7ee67e9c4f8908b31c38a0158fda586656`; its independent review manifest is `52db994802aaa88ce66aa9f275a0dccaf9286b82c1c91fbaa9671ef9322a1025`. Both complete seals, exact report hashes and file populations were verified before canonical mutation: 46 author members and 70 review members. The received reports/manifests and source/generated binding records are copied unchanged under `received/`.

The review is a non-author engineering review with inherited team context, not a blind review or formal lifecycle receipt. Its five author and eight adjacent controls are retained as received evidence, not newly executed here. The known zero-controller discrepancy remains. This ongoing commissioned installation creates no controller, continuity receipt, internal audit routing authority or acceptance transition.

The separate host-input helper remains blocked by the current BRI-2 finding and is absent from this port. Older received reports retain their historical BRI-1 wording unchanged. No helper or adapter test, actual host/hook, CI, Moon owner, existing parent/publisher module or other test was changed.

## Exact nine-path mapping

| Canonical path | Installed bytes | SHA-256 |
| --- | ---: | --- |
| `real-sky/native-composition-bridge.mjs` | 6037 | `98f2155593641b8bc2bc79c8afe5f17f5c8ac65a97e30b5a86ceb27ad43bb196` |
| `real-sky/native-composition-bootstrap.mjs` | 788 | `198ac23e0083867b0db43e33443d69514df9219efc0587ba517f66fca68635a0` |
| `tools/build_native.py` | 12898 | `c4f4b363d22c5140f8d9bd74bead28efe09c6e6a8b29ac602cdf178327920298` |
| `tests/real-sky/native-composition-bootstrap.test.mjs` | 1917 | `ed070f7cdffb1924c648f27a6cce52d2edfa92f13b8c5efbdce53b34fb9b078d` |
| `tests/native-composition-topology.test.cjs` | 5676 | `7854546f5f65dad0038abd5fc8c75aec6808449059c9c96261c0c97f3d0ba900` |
| `tests/regression-population.json` | 68572 | `aad72f2dfebfc77c01a6b09724afac95e8b0efd92473b44711e5f1bded1bec4c` |
| `index.html` | 1826908 | `a96a7ea44e04556701f05a36a37e4c43d657a21b2b9682fea324dcb2932b55c9` |
| `offline.html` | 81993086 | `e054a61cfb334f217f6b64e572a1338a5b38a833b5ed94b5273ed774c9abbbf9` |
| `GENERATED.json` | 16650 | `335aa36f814b111ac480a52a33f0e0408a1cc4babf9a014a85a4ca6e3ee2496a` |

The first five source/test files are byte-identical to the reviewed proposal. Both tests retain every assertion, helper and import unchanged. The registry has exactly four inserted lines: the bootstrap MJS test in existing `real-sky-mjs` `argv`, `covers` and `inputs`, and the topology CJS test in `nativeTestGlob`. Removing those four lines reconstructs the entire original registry byte for byte. There are no additional commands, helper classifications or exclusions. `registry.patch` retains the exact edit.

The builder is the reviewed exact source, including its one-line concatenation/install-call change. The new bridge's historical opening comment still describes its earlier uninstalled stage; it was preserved to maintain the reviewed source identity. The actual current state is a passively installed document provider. Neither host enters selected publication mode.

## Source and generated receiving; replacement custody

`BASELINE.json` records all 484 original source inputs and the complete 116-output population, with sizes, SHA-256, independently computed Git blob identities and immutable baseline-tree joins. Every canonical preimage and frozen build binding matched before adoption, and all original inputs, overlays and generated outputs were rechecked immediately before installation. The complete generated inventory was received and reconciled to its exact output set.

The only installed generated files are `index.html`, `offline.html` and `GENERATED.json`, copied from the frozen actual complete build at `/dev/shm/a2-passive-bootstrap-build-edcb-02ukmisr`. The existing successful pair of complete native/Moon builds is received historical evidence. No build was rerun and no generated text was edited. Both entries gain exactly 39,282 bytes; all 114 other generated outputs remain identical to baseline.

`INSTALLATION.json` and `receipts/replacements.jsonl` retain every source, destination preimage, verified temporary copy and final hash. Installation used sequential copies beside their targets, file fsync, atomic replacement, directory fsync and immediate final-byte readback. `GENERATED.json` was replaced last. Changed generated sources and destinations were regular, non-symlink files with link count one. The frozen build venue was only read.

The capacity requirement was strictly checked before installation: 171,118,592 free bytes exceeded 83,836,644 changed generated bytes plus the 16,777,216-byte reserve. Each individual replacement also checked its required temporary-copy capacity. The final verification observed 167,591,936 free bytes. Large generated files are bound externally rather than duplicated into this evidence packet.

## Actual canonical verification

| Execution | Observed result | Evidence |
| --- | --- | --- |
| Preflight/source/generated/preimage receiving | Exit 0; no stderr; canonical inputs unchanged | `commands/preflight.*`, `BASELINE.json` |
| Sequential atomic installation | Exit 0; nine replacements; inventory last | `commands/install.*`, `INSTALLATION.json`, replacement journal |
| Exact two new canonical test files, run once | 5 tests, 5 pass, 0 fail/cancelled/skipped/TODO; exit 0 | `commands/canonical-five.*` |
| Required selected whole-tree runner census | `VERDICT PASS`; 46 cases; no setup errors; source unchanged | `commands/native-runner-contract.*`, `native-runner-contract/results.json` and child log |
| Final exact-copy, registry, source/output, scope and Git readback | Exit 0; no stderr; all bindings pass | `commands/final-verification.*`, `VERIFICATION.json` |

The actual test command was `node --max-old-space-size=128 --test --test-reporter=tap --test-concurrency=1 tests/real-sky/native-composition-bootstrap.test.mjs tests/native-composition-topology.test.cjs`. It executes two source cases and three controls against the actual generated first-paint/refined programs in the explicit Node VM fixture. The selected gate command was `python -B tools/cp9/run_native_regressions.py --output /workspace/scratch/b36a38df86ff/bootstrap-canonical-port/native-runner-contract --select native-runner-contract`.

All command argv, environment controls, raw stdout/stderr, exit status, input hashes and timeout state are retained. Python bytecode creation was disabled, outputs and temporary work stayed outside canonical, and no command timed out. No new failing execution occurred. Original proposal negatives and their correction history remain in the sealed original packets and are not rescored. The selected gate binds the exact nine-path working overlay and the changed registry digest. No broader regression population was executed or claimed.

Final metadata census and read-only Git status found exactly the nine paths above. Read-only `git diff --check` passed. Git HEAD, index and ref-control bytes were unchanged from preflight through final verification. All nine prospective target blob IDs were absent from the canonical object database both before installation and at final verification; blob IDs were computed without object writes. Root's subsequent staging/publication is a later action. The root held all canonical writes through this boundary. A requested author-side advisory follow-up was unavailable because the agent thread limit was reached; it performed no work and supplies no review claim.

## Installation meaning and remaining boundary

The generated first-paint program now contains the exact parent, bridge and bootstrap blocks and the reviewed installer call. It exposes one retained frozen document-lifetime provider following the existing bootstrap admission. The refined bundle and worker have no added parent module. Re-evaluation controls establish retention of the first public provider and counter, not a claim that arbitrary JavaScript evaluation happens only once.

Future cooperating selected hosts must use that exact retained provider and complete their own selection, refusal, custody, cleanup, clock and effect obligations. Actual selected host installation, the blocked host-input helper, cloud producer/backend and Moon publication ownership remain separate work. Existing astronomy/weather authority, visual assets and presentation inputs are unchanged.

**Physical fidelity: not assessed. Experiential fidelity: not assessed.** These source/VM controls do not establish real DOM layout, browser callbacks, assets/network execution, native platforms, rendering, timing or human acceptance. The added parse/installation cost remains unqualified. No browser, native process, network, deployment, PC or Codex-quota operation occurred. Separate independent port receiving and exact publication transport/payload receiving remain required before root's authorized publication.
