# R0040 caller contract — exact dense-array preflight repair

Status: **implemented; focused verification passed; three source files frozen
for fresh non-author review**. This author report grants no execution,
acquisition, fixture, product, renderer, physical-display or human acceptance.

## Authorized scope and baseline

Root relayed the material array-population finding from issue 145 comments
`7253035988` and `7253227486`. The author did not consult a new reviewer or
another new review. The finding was independently reproduced directly against
the untouched canonical module before production or test changes.

Baseline:

- Commit: `64aa930964db59fc4c1daa99b8b826adb394e1ce`.
- Tree: `d462d6e768a85942538772be13998c54b52a1175`.
- Node: `v24.22.3`.
- Module SHA-256:
  `b3673593921205566ae097f9bd91031e357b710a14f4865ec9b558e77f07f6dd`.
- Test SHA-256:
  `e1d1c1f03d96ebad4d71fa4546f925fbf803033c391fd4e8f8c55ee2b9a59bd6`.
- Contract document SHA-256:
  `f9502ac67c2ec6a573f0538be0e047566f1ce73bd0e0001390024c8799bfa46f`.

Only these existing repository files were changed:

1. `tools/qa/r0040/caller-contract.cjs`
2. `tests/r0040-caller-contract.test.cjs`
3. `docs/state-contracts/R0040-caller-contract.md`

No staging, commit, push, external comment, browser/runtime launch, registry/CI
edit or other repository write was performed.

## Reproduction before any production change

The existing literal synthetic fixture was extracted from the test file before
its first test-registration loop. Only the fixture constructor and the pure
canonical validator were used. The probe preserved array length 2, deleted
document index 0, index 1, or both, and inserted an equal number of null-valued
properties named `'4294967295'` and `'4294967296'`. Those decimal-looking names
are not array indices and do not restore the missing entries.

Full actual output is retained in:

```text
/workspace/scratch/03904059ffe0/receiving/caller-dense-array-repro-red.json
```

The output records Node version, the untouched module hash, every case's
length, own-index membership, complete own-key population and full validator
result. The standalone probe exits 0 because it records behavior; the subsequent
regression test command exits 1 on the demonstrated bad results.

| Removed indices | Own indices 0/1 | Own keys | Untouched result |
|---|---|---|---|
| none | true / true | `0`, `1`, `length` | `schemaValid=true`, `admitted=true` |
| 0 | false / true | `1`, `length`, `4294967295` | **`schemaValid=true`, `admitted=true`**, no errors |
| 1 | true / false | `0`, `length`, `4294967296` | **`schemaValid=true`, `admitted=true`**, no errors |
| 0 and 1 | false / false | `length`, `4294967295`, `4294967296` | **`schemaValid=true`, `admitted=true`**, no errors |

The no-document case was therefore admitted with no real document entries.
The explicit runtime/native/physical/human flags remained false; those
limitations did not make the erroneous evidence admission acceptable.

## Root cause and minimal repair

The old array preflight checked only:

- own-key count equals `length + 1`; and
- every non-length key matches a decimal-digit regular expression.

Those conditions did not establish the presence of any real index. Replacing
a missing index with a decimal-looking non-index key preserved both conditions.
The later terminal `forEach` loops skipped array holes, allowing omitted
observations to escape semantic validation.

The repaired preflight requires the existing exact own-key count **and** an
own property at each canonical index string from `'0'` through
`String(length - 1)`. Array `length` is itself an own property, so the required
index population plus the exact count leaves no room for any extra,
noncanonical or out-of-range property. An empty array can have only `length`.

The production change is confined to this guard: seven inserted lines and
three removed lines, including its explanatory comment. The later descriptor
checks still require each index to be an own enumerable data property.
Accessor/proxy/custom-prototype rejection and the existing key, array, depth,
node and diagnostic bounds remain in place. The membership loop runs only
after the existing 10,000-array-member bound.

No semantic traversal, HTTP status policy, health-404 allowance, product
criterion, authority-clock rule, cleanup rule, return schema or qualification
flag was changed. No broader HTTP503 or inline-fixture representation was added.

## New tests and RED/GREEN evidence

All commands ran from:

```text
/workspace/scratch/03904059ffe0/salah_widget
```

Eleven new tests were written before the source correction:

- Three terminal cases omit index 0, index 1 or both while preserving length
  and total key count with non-index names.
- One table rejects canonical-looking out-of-range names and noncanonical
  forms, including `01`, signed, decimal and exponent forms, both reported
  32-bit boundary names and large integer strings.
- One control rejects extra nonenumerable keys on dense and allowed-empty
  arrays.
- Four controls apply the same preflight through both APIs at expected
  documents, expected routes, observed requests and observed matched rules.
- One positive preserves valid singleton document populations and explicitly
  allowed empty health/CSS/cleanup arrays.
- One control preserves accessor, nonenumerable-index and altered-prototype
  rejection, confirming that index getters are never invoked.

Exact targeted command:

```sh
node --test --test-reporter=tap --test-name-pattern='dense array preflight' tests/r0040-caller-contract.test.cjs
```

Before the source correction:

- Output: `receiving/caller-dense-array-red.tap`.
- Result: **11 tests, 3 pass, 8 fail**, exit 1.
- The module still hashed to the untouched `b3673593…6dd` identity.
- The three controls already passing preserved existing extra-key rejection,
  valid empty/singleton behavior, and descriptor/prototype safeguards.

After the minimal source correction:

- Output: `receiving/caller-dense-array-green.tap`.
- Result: **11 tests, 11 pass, 0 fail**, exit 0.
- No skips, cancellations or todos.

Complete caller suite:

```sh
node --test --test-reporter=tap tests/r0040-caller-contract.test.cjs
```

- Output: `receiving/caller-dense-array-full-green.tap`.
- Result: **128 tests, 128 pass, 0 fail, 0 skipped, 0 cancelled, 0 todo**,
  exit 0.
- The preserved 117 tests include the original authority/bounds repairs and
  the literal health-404 controls.

Additional verification, each exit 0:

```sh
node --check tools/qa/r0040/caller-contract.cjs
node --check tests/r0040-caller-contract.test.cjs
git diff --check -- tools/qa/r0040/caller-contract.cjs tests/r0040-caller-contract.test.cjs docs/state-contracts/R0040-caller-contract.md
```

## Actual repaired reproduction

The same standalone probe was rerun against the corrected module. Its complete
output is retained in:

```text
/workspace/scratch/03904059ffe0/receiving/caller-dense-array-repro-green.json
```

The healthy population still yields `schemaValid=true` and `admitted=true`.
All three omission cases now yield:

```json
{
  "schemaValid": false,
  "contractValid": false,
  "admitted": false,
  "errors": [
    {
      "kind": "schema",
      "path": "receipt.documents",
      "code": "DENSE_ARRAY_REQUIRED"
    }
  ]
}
```

The full retained results also preserve the explicit false runtime/native/
physical/human flags and the prototype limitation.

## Frozen exact identities

| Corrected repository file | SHA-256 |
|---|---|
| `tools/qa/r0040/caller-contract.cjs` | `d8190b1e7bade2138cd815ec2948bedace64f90460e8c8be49eaecc5aa3f4637` |
| `tests/r0040-caller-contract.test.cjs` | `9ceb51168820f2c1e1a96612685b7c5c9573b8082e18cde548208dee99566876` |
| `docs/state-contracts/R0040-caller-contract.md` | `47985cd1011292c28ccf6a2a28e663a302b7c270c901bea8b9489f9111d2f15e` |

The fixed capability source hashes were rechecked and remain:

| Source | SHA-256 |
|---|---|
| `pidfd-supervisor.py` | `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d` |
| `run-capability.py` | `c9f03370dc67a17bf55be0bb29f94152fda950b2ddebda200fb1052ecfad6aec` |
| `capability-smoke.cjs` | `f64d654c76f53b687c269726d4ce651d39a343faf1f7a562c68bb371bb504d4b` |

Only the three assigned repo paths were modified at the final status check.
They are frozen at these hashes for root's fresh non-author review.

## Limits and remaining integration

This repair closes the reproduced in-memory array-representation bypass at
the pure data boundary. It does not authenticate an observation, make a raw
request log complete, establish real source/lease/cleanup custody, enforce a
caller's runtime ordering, or admit an actual fixture/runtime/product.

The previous full gate for commit `64aa9309` cannot close this newly demonstrated
bug. Root owns publication of a fresh reviewed increment and its exact new
registered/hosted verification. This author reports focused evidence only and
does not claim that the pending non-author review or new full gate has passed.
