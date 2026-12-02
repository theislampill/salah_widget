# Behavioral mutation seeds for the final coverage review

**19 retained seeds are behaviorally killed: 5 assertion-site seeds, 3 completed-child-scope seeds, and 11 scientific-membership seeds.** The scientific evidence now comes from `inventory/inventory-expansion/mutations/`, replacing the earlier `inventory/mutation-unbound-final/` references.

The final review context is `d247330f32e7f1914a1081e91ccd9c331c6f0e4c` (tree `8f1d3fbc9aee5ecf38bdb201908f4119022b99d8`). These are focused observations retained during development. Their whole-checkout execution commits are not independently recorded, so this document does **not** claim that the older focused invocations executed the final committed checkout. The machine-readable [behavioral-seeds.json](behavioral-seeds.json) preserves every original decision record and adds exact receipt/log paths, SHA-256 identities, assertion evidence, and source qualifications.

## Verified evidence

| Family | Verified observations | Retained basis |
| --- | --- | --- |
| Assertion-site credit and admission | 5 recorded healthy/mutated discriminator exit pairs, each 0/1; the parent control run passed 10 tests | Semantic decision/admission JSON, real fixture observations, typed runtime channels, retained mutant consumers, and `footer-integration/portable-green.log` |
| Completed-child scopes | 3 healthy tests passed; the three mutants produced 1, 2, and 1 assertion failures, respectively | Recorded mutant SHA-256, retained consumer bytes, and separate healthy/mutant unittest logs |
| Scientific membership | The common healthy run passed 9 distinct discriminators; 11 mutants produced 16 assertion failures and no unittest errors, import errors, or syntax errors | `inventory/inventory-expansion/mutations/mutations.json`, all 12 raw logs, seven retained source/test copies, and the exact mutation recipes in the retained test |

The scientific parent control run passed 31 tests in 40.501 seconds. That overlapping controller result is supporting context; it is not another 31 seed trials. Across the scientific and scope seed logs, this audit checked 20 raw assertion-failure traces. The five Node discriminator failures are recorded exit/decision observations; their separate stderr streams were not retained.

## Exact seed population

| Mechanism | Seed | Killing behavioral observation |
| --- | --- | --- |
| assertion-credit | `ignore-runtime-failure` | Ignoring the independent late runtime failure changes a harness refusal into detected credit. |
| assertion-credit | `passing-site-earns-credit` | Counting a passing intended site changes a wrong-assertion refusal into detected credit. |
| assertion-credit | `ignore-exact-loop-members` | Ignoring exact membership changes a coverage refusal into detected credit. |
| assertion-registration | `admit-duplicate-site-id` | The mutated parser admits two registrations with the same intended site ID. |
| assertion-registration | `admit-second-lexical-invocation` | The mutated parser accepts a fixture with a second lexical invocation and allows detected credit. |
| completed-child-scope | `ignore-parent-prefix-digest` | The `prefix-argv` tamper incorrectly returns no verification problem; one assertion fails. |
| completed-child-scope | `freeze-membership-before-reselection` | Added-descendant and duplicate-root variants both incorrectly return no verification problem; two assertions fail. |
| completed-child-scope | `omit-descendant-parent-pid` | The changed parent-PID variant incorrectly remains complete; one assertion fails. |
| scientific-membership | `title-wellformed` | The literal lone surrogate is lost from the exact title paths. |
| scientific-membership | `defining-file-path` | The cross-file leaf loses its parent title path. |
| scientific-membership | `subtest-folded-into-parent` | A skipped subtest incorrectly relabels its executed parent as skipped. |
| scientific-membership | `repeated-python-id-merged` | The collector refuses the merged occurrence identities; the healthy-success assertion sees exit 2 instead of 0. |
| scientific-membership | `successful-subtest-omitted` | The four explicit successful subtest occurrences disappear. |
| scientific-membership | `missing-member-ignored` | A missing member is accepted with exit 0 instead of the required refusal. |
| scientific-membership | `skip-disposition-ignored` | A changed skip disposition is accepted with exit 0 instead of the required refusal. |
| scientific-membership | `reporter-stop-ignored` | The missing-stop channel incorrectly has no reported problem. |
| scientific-membership | `root-plan-ignored` | The changed root plan incorrectly has no reported problem. |
| scientific-membership | `copied-source-binding-ignored` | A stale disposable copy is reported PASS instead of INCOMPLETE. |
| scientific-membership | `unbound-failure-discarded` | Six identity/lifecycle-damage variants lose the required retained unbound failure. |

The repeated-ID seed has a specific boundary: all three captured child commands (`viewer-build`, `scientific-js`, and `scientific-python`) exit 0. The collector then refuses broken subtest-parent and repeated-terminal identities, producing the assertion failure. The evidence therefore shows a behavioral collector refusal rather than a child import or syntax error.

## Source identity and provenance

All seven retained scientific files below match the immutable final-source manifest by SHA-256. The healthy and mutant logs name the retained copied test driver. The mutation loop restores each consumer after its run, so the JSON labels per-seed mutant hashes as **reconstructed** from the preserved exact recipe, not execution-time hashes.

| Retained source path | SHA-256 |
| --- | --- |
| `tests/test_r0028_scientific_inventory.py` | `388f218c7c56b0ffacae7b7a259e3e19fc7c4c65601596ed603827550be5ca0e` |
| `tools/cp9/node_runtime_evidence.cjs` | `27a703af32def7dcac6b247dab2532b9dfc7cc1f4db39a3bab7dafe500c00e9d` |
| `tools/cp9/node_test_reporter.cjs` | `a799b6ff1c41259ee9e8d6c545573ab450641c30d40563548768cbe297e96987` |
| `tools/cp9/python_runtime_evidence.py` | `7e577a9a96bcd114f59a33b67d6377dae8730b8eca27bd38ef56ca80dbefd3e8` |
| `tools/cp9/run_scientific_regressions.py` | `429a7245ea9cb76daadd92df0315b1d33246732863a9c8ede434be0782ec782c` |
| `tools/cp9/runtime_evidence.py` | `3f59734262d0fb067a4152bf0a200587494a6cc80f8406cb9c5e7eafeba89302` |
| `tools/cp9/scientific_inventory.py` | `61462eb798bb8391581f5af739332705035024978390c61d519cf1cdf8418b45` |

Each of the three retained scope mutants differs from the matching final `runtime_evidence.py` consumer by exactly its one seed edit, and each retained file matches the mutant hash in the original receipt. Reversing the one explicit edit in each of the five assertion-site mutants reconstructs these final consumer hashes:

| Consumer | Reconstructed baseline SHA-256 |
| --- | --- |
| `tools/cp9/mutation_credit.cjs` | `606d59707a0da10997daba5f26f4bbf0b73916319a97b79e2e05dc38e8493a74` |
| `tools/cp9/assertion_site_inventory.cjs` | `6c1d99235993eb73f9ef7bb2f11bd8d8ddd2c69fc3e1df8f6515180620bc1f28` |

That establishes component byte continuity. It does not manufacture a commit identity for the older focused runs. The JSON also verifies all 18 raw `runtime.sources` bindings in the six relevant assertion-site fixture channels. Where a lexical helper path was deliberately overwritten between the healthy and mutated captures, both its recorded healthy hash and its current mutant hash remain explicit.

## Primary receipt identities

| Retained receipt | SHA-256 |
| --- | --- |
| `footer-integration/portable-green/test_behavioral_mutation_seeds_fail_the_real_child_discriminators/behavioral-mutations.json` | `7dc4b6c94b7ebed3f358e3594608a3fd0ae5d6faf13c652beb51a7afdda859ea` |
| `footer-integration/portable-green/test_source_registration_mutation_seeds_change_real_admission/registration-mutations.json` | `cbcdac3790f7a4072d88f3ee44ce06bba5e413d50bce8baf22d02290e1d1a9f6` |
| `scopes/mutations/mutations.json` | `2878119418e4a4d2c93b8df67ba66ab21dff1be197f1b87ec53ccef4c24d9a39` |
| `inventory/inventory-expansion/mutations/mutations.json` | `19791562b589c454ad7d165ea7640a4c62ec48e8fb8152b04ebb09383c9293cf` |

## Qualification limits

- implementationCommit is the final review context, not an assertion that these older focused invocations executed that committed checkout. No focused packet here independently binds the entire run to d247330; executionCommit remains null.
- The seven scientific source/test copies match the immutable final-source manifest. The five assertion-site and three scope mutant consumers reverse through their single explicit seed edits to matching final consumer bytes. This is component byte continuity, not a whole-population replay verdict.
- Five assertion-site seeds retain semantic decision/admission records, healthy/mutated discriminator exits 0/1, and a passing parent-control log. Standalone discriminator stderr was not retained, so no separate raw AssertionError trace is claimed for those five. The duplicate-ID seed exercises source-inventory admission.
- Scientific mutation runs retain combined stdout/stderr and the exact test/helper copies. Their runner clears the inner fixture-retention variable and restores each mutated source after execution. Individual inner /tmp receipts and execution-time hashes of each mutant are not retained; reconstructed mutant hashes are explicitly labelled.
- Scope seeds retain each mutant consumer, its recorded hash, and healthy/mutant unittest logs. Their inner temporary fixture channels and execution-time test-driver hash are not independently retained by this seed packet.
- The late runtime exception in ignore-runtime-failure is an intentional specimen obligation preserved in its raw channel, not an unexplained control error.
- These 19 seed trials supplement the retained PR184 population. Shared healthy/control logs overlap the registered controller population and are not additional population credit. The active replay-004 directory and driver companions were not read; its eventual whole-population result is separate.

No new test run, product mutation, Git operation, API operation, or active full-replay read was performed for this evidence update.
