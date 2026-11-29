# Independent U1 metadata correction review

**Report state: FINAL**  
**Disposition: PASS — narrow source/metadata correction only**

U1 is satisfied by the exact candidate registry. Only the excluded process suite's `reason` and `recipe.protocol` strings change. Both now describe five controls, including the initial-witness case and its time-namespace requirement, without claiming an execution pass.

## Attestation and exact binding

Reviewer: `/root/review_engineering`, GPT-6 Astra Pro, continuing non-author reviewer. Context reuse: **yes**, not a fresh conversation. I did not author or modify the registry, repository, controller or GitHub state. I did not run any project program, runtime test, process fixture, browser, hosted job or selected census. Verification used an independently derived standard-library byte/JSON/AST comparison only.

| Subject | SHA-256 |
| --- | --- |
| `metadata-correction-packet.json` | `7e590f77b6422f6603d344f88eb35eb57edfcc5205b185cdd6cbb88f54bec1fa` |
| Corrected registry, 78,499 bytes | `e2898bd473fc6ec382a301c3dce430ec5d1669d1ed3eac813e67a5c7a259f4fe` |
| Original frozen registry, 78,342 bytes | `4d22054885a97adfeaab8a94da849924e23d55761193affb8a52b3236056ca93` |
| Frozen process-test source, 13,365 bytes | `9a26b61600c01e7d348317a48fd2c044b2f91944fdf4fc317b9376499114dfce` |
| Original union packet | `a045aa1b4fde474605070506168d4b4e58c371fb28194ea6c4b8d2b44e685d81` |
| Original union GAP report | `a2863b5d8d30477b0834008769471f5bf5590dda68e157f45c23182669583463` |

The correction packet and all three members match their declared hashes and sizes. The original packet, GAP report and retained 16 PASS / 1 FAIL static results were separately rehashed and remain unchanged.

## Independent comparison result

The checker independently locates the exclusion for `tools/qa/r0040/capability/test_pidfd_supervisor.py`, rather than accepting the packet's stated changed-field list. Replacing exactly the two serialized JSON string values in the original registry reproduces the candidate **byte for byte**. Structural comparison confirms no other difference.

The correction preserves:

- All 59 current command definitions and their ordering, including the original 58 and the already reviewed pure-control addition.
- All 51 modules and 78 native patterns, with their ordering unchanged.
- All 66 exclusion entries in the same order, with every other exclusion unchanged.
- The corrected entry's path, owner, argv, environment and exclusion status.

AST inspection of the frozen test, without importing it, finds five test methods. Both corrected descriptions declare five. The reason identifies the opt-in initial witness and requires a readable time namespace for that case. The protocol retains the no-browser limitation, treats unsupported platform/time namespace as non-passing, and qualifies initial-witness artifacts with “when obtained.” This describes the test definition and preserves the possibility of a failed or unavailable result; it does not relabel the preserved local execution.

**Observed checker outcome: PASS, exit 0, empty stderr.** No runtime validation was added or inferred.

## Evidence and reproduction

Artifacts are under:

`/workspace/scratch/03904059ffe0/receiving/canonical-union-review/independent-review`

| Evidence | SHA-256 |
| --- | --- |
| `U1-correction-check.py` | `acbd8cb5635e1df0ed27f9441317fdae07b6d00c50f39ff7c375f28841861e8a` |
| `U1-correction-check-results.json` | `a827edc63678ffa94cb8b638c1c4715d8df26420fd2754af4aae6aef71f08ab2` |
| `U1-correction-check.stdout` | `a827edc63678ffa94cb8b638c1c4715d8df26420fd2754af4aae6aef71f08ab2` |
| `U1-correction-check.stderr` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |

From `/workspace/scratch/03904059ffe0`:

```sh
python3 -B receiving/canonical-union-review/independent-review/U1-correction-check.py
```

This source/metadata check reads the frozen inputs and original review evidence. It executes no repository or peer program and edits no repository file.

**Final bounded disposition: PASS for U1 on registry `e2898bd4…`.** The original GAP report remains attached to the original frozen registry. Application of the corrected bytes, the mandatory final selected census and publication are subsequent root-owned steps; no result from those steps is claimed here. This review is terminal and conveys no runtime, whole-R0040 acceptance, readiness or closure authority.
