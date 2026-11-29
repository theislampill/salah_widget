# Independent canonical union source review

**Report state: FINAL**  
**Disposition: GAP-REVISE**  
**Scope: root pin/metadata/registry/documentation integration and frozen-input drift**

One metadata correction remains: the excluded real-process suite still describes four cases in two fields, while its exact current source defines five and the current README describes five. All other bounded source checks passed. No project test, peer program, process fixture, browser or hosted workflow was executed.

## Reviewer attestation and binding

Reviewer: `/root/review_engineering`, GPT-6 Astra Pro, continuing non-author reviewer. Context reuse: **yes**, not a fresh conversation. I did not author or mutate the union, repository, controller or GitHub state. I did not read root-authored execution/verdict streams or the separate health review's verdict. The review used the frozen packet, its declared baselines, source/metadata inspection, the health source manifest, and independently authored standard-library checks. Git was used only to read the five declared baseline blobs.

Packet: `/workspace/scratch/03904059ffe0/receiving/canonical-union-review/source-packet.json`.

Packet SHA-256: `a045aa1b4fde474605070506168d4b4e58c371fb28194ea6c4b8d2b44e685d81`.

Base commit: `709914c9a53074b1e23b7346c02be35fdfd493fa`.

All **25 final snapshot files and eight baseline files** match their packet hashes; final-file byte counts also match. The five declared Git-baseline snapshots match their exact base-commit blobs. The current expected-failure ledger remains byte-identical to its declared baseline, SHA-256 `6e952b6b73be6589a8e8433b82420a67666ec11abd4dd159292894a68b34d968`.

## U1 — excluded process-suite descriptions still declare four cases

**Priority: P2. Category: registry/coverage metadata consistency.**

In the frozen `tests/regression-population.json`, the exclusion selected by:

`path = tools/qa/r0040/capability/test_pidfd_supervisor.py`

still contains:

- `reason`: “four synthetic cases”;
- `recipe.protocol`: “verbose unittest, four cases plus retained process journals …”.

The exact `9a26b61600c01e7d348317a48fd2c044b2f91944fdf4fc317b9376499114dfce` test file defines **five** test methods. Its fifth method is the separately reviewed required initial-witness process control. The current capability README also describes five controls. The independently authored source checker parses method definitions without importing or executing the suite and reports both registry counts as four.

The registry therefore describes an obsolete population for the command it actually declares. Preserving exclusion status does not require retaining obsolete case-count or coverage prose. This is a metadata contradiction, not a new execution result or evidence that any of the five cases passed.

**Minimal correction:** update only the two description/protocol strings to describe five controls and the added initial-witness coverage. Preserve the exclusion path, owner, argv, environment, membership and ordering; preserve all existing commands, modules, ledger and other exclusions. No actual process execution is needed to resolve this finding.

**Falsification check:** the corrected exclusion descriptions must agree with the five method definitions while a structural comparison shows no change outside those two strings and the already reviewed registry delta. The currently retained check is RED on this frozen packet and must remain associated with it.

## Supported integration conclusions

### Current pins preserve the received logic

The final caller module and caller test each equal their supplied H1-corrected baseline after exactly one full supervisor-hash replacement. The capability wrapper likewise differs from its Git baseline by that one literal replacement only.

| Component | Received baseline SHA-256 | Final SHA-256 |
| --- | --- | --- |
| Caller module | `5010a65d07aad693e172b0d902feb2c4aebc48da8e769c1f616f22772755d042` | `98439f8a663679ba999e7a84a70ea67a08b7786eeb3727b385aac7807db8a9d5` |
| Caller test | `17851346d8a76c8e1ff29feaf9b0d903e556f560e6b6b6da88bbe306a13b6f06` | `40d69b4e8298a16a3506ee1e472ea972a1f746fea8b9826640fd5364d3887e14` |
| Capability wrapper | `c9f03370dc67a17bf55be0bb29f94152fda950b2ddebda200fb1052ecfad6aec` | `47cd5ac98b4a09c355ca30032ff5dd43c51b25ab8e063c023d3ac41e62f1abc5` |

All three replace the historical supervisor `68dbadbc…` with the exact current `7acf335e…`. This verifies the root integration delta; it does not re-review or inherit a verdict on the independently received H1 logic.

AST inspection finds one wrapper `supervise()` call, without `initial_witness` or a dynamic keyword expansion. The current supervisor's keyword-only default remains `None`. Thus the wrapper remains on the legacy route; updating its source pin does not opt it into required initial witnessing or caller admission.

### Registry delta and ledger are otherwise exact

The registry's complete structural delta is exactly:

1. Append `tests/r0040-health-fixture-receiving.test.cjs` to the native test list.
2. Append `r0040-pidfd-retention-unit`, using `{python} -B -m unittest discover -s tools/qa/r0040/capability -p test_pidfd_retention_unit.py -v`, `unittest-cases`, and a 60-second timeout.
3. Replace the one supervisor pin in the excluded capability-wrapper recipe.

The 58 original command objects and their order are preserved; there are now 59 commands. All 51 module objects and their order remain unchanged. Native patterns change from 77 to 78, preserving the original prefix exactly. The health test matches one selected native pattern. The supervisor remains one existing module and is not duplicated in the new command's selected inputs.

The new pure file contains 27 test definitions. The actual five-case process suite remains excluded and is not selected by a native pattern, command input or command coverage entry. There are still 66 exclusions. U1 concerns only its stale descriptive counts. The expected-failure ledger is unchanged.

### Current and historical tuples remain distinct

`DEPENDENCIES.json` now names the current wrapper/supervisor hashes, marks the wrapper as not opted into the initial API, and explicitly says the historical runtime receipt does not qualify the current source tuple. Its existing runtime-receipt path, digest and independent-review digest are preserved as metadata; I did not reopen or re-adjudicate those execution/verdict records.

The historical tuple remains capability `f64d654c…`, wrapper `c9f03370…`, supervisor `68dbadbc…`. Historical extraction retains its original parent and extracted identities with byte identity scoped to that original extraction; the changed current supervisor is explicitly marked non-identical. The README separates that history from the unexecuted current browser-capability tuple.

The caller documentation and new initial-process-witness document consistently distinguish producer observations from the pure caller comparison. They state that a separate adapter must receive actual original bytes, establish Node/page clock mappings and observations, perform admission before document two, and join the terminal artifacts. They do not promote a matching hash, legacy wrapper, historical journal, synthetic fixture or source review into actual clock/admission/product authority. No additional documentation contradiction was identified in this bounded integration reading.

### Independently received slices have not drifted

| Frozen subject | Verified SHA-256 |
| --- | --- |
| Supervisor | `7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37` |
| Pure 27-case controls | `b949adcf6f90ba2d4ef50c4cb7c8054188e24bdb93bfe212249397fab079b27c` |
| Five-case process controls | `9a26b61600c01e7d348317a48fd2c044b2f91944fdf4fc317b9376499114dfce` |
| Lane-only hosted workflow | `ab3ac9093527eea58907b6d56f3f08f5d1dcb6049183767a5d27003b3aefb766` |
| Health source packet | `7b26919f055de659d052203b0c11955a97b060576571b481ac5b8f0e31116612` |

All 13 health-file paths, sizes and digests in that source manifest match the final union snapshots. This is a membership/drift check, not a reread of the health verdict or execution of its test. A targeted import/pin scan found no caller-contract/supervisor-pin coupling introduced by the health test; its imports are Node built-ins. The lane-only workflow remains the exact corrected subject from its separate source review, not cumulative engineering or hosted-execution evidence.

## Reproducible checks and limits

Reviewer artifacts:

`/workspace/scratch/03904059ffe0/receiving/canonical-union-review/independent-review`

Actual checker result: **17 static checks, 16 PASS / 1 FAIL**, exit 1. The sole failure is U1. These are source/hash/metadata checks, not regression-suite execution or a registered-population PASS.

```sh
python3 -B receiving/canonical-union-review/independent-review/union_source_checks.py
```

Run from `/workspace/scratch/03904059ffe0`. The checker reads frozen inputs, uses read-only Git blob retrieval for the declared baselines, parses Python ASTs and JSON, and compares bytes and population structures. It imports or executes no repository or peer program. Its result is expected to remain negative against this immutable packet.

| Evidence | SHA-256 |
| --- | --- |
| `union_source_checks.py` | `1405947a275fca79ce244dbf5696ab0efdf56ce68faf1ecb51d8850819cd4641` |
| `check-results.json` | `d20834ce0f8c285cb3584ff2b6bdb2352a170b4730fdb741fe8c9fd4a85155a8` |
| `checks.stdout` | `d20834ce0f8c285cb3584ff2b6bdb2352a170b4730fdb741fe8c9fd4a85155a8` |
| `checks.stderr` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |

No further optional execution was performed after confirming the concrete metadata gap. Prior source dispositions and negative execution evidence remain on their original subjects. This report grants no source-gate/native/browser/physical/human/owner acceptance, readiness, publication or lifecycle closure authority. Return U1 to root for the two-string correction and exact narrow metadata recheck.
