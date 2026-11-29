# R002F-A2: exact source admission and historical fixture correction

This increment repairs four test/fixture inputs after the complete local registered run on `928aa49048bd6abf479b282171f2ed2f219a118b` / tree `54d2464faa601fba2b4468276cc4fb3490d8b2b3`. **The retained full result is FAIL: 75 PASS, 4 FAIL, 2 INCOMPLETE, 4 PASS_WITH_DECLARED_FAILURES. All 85 groups ran, source unchanged.** Raw result SHA-256: `974f90fddf666ae4301a45b2bfb16adff10226b19fe5ca7f2af8e05941e190ed`. Runtime differences from the hosted gate remain recorded in the companion receipt.

The updated `native-script-contract.js`, `r0017-transport.cjs` and `rlgwo-docs-contract.cjs` add only exact independently reviewed authored/generated/structural/body bindings. Every historical binding and admission function remains. These additions enable existing assertions to run on the already-built candidate; they do not grant runtime qualification.

The updated `r0011-fixture.cjs` loads A2's actual unique initializer when the admitted runtime mentions it. The explicitly admitted historical `fd2972ba…` page predates A2 and receives no synthetic flag. Missing/duplicate declarations in the current source, unknown complete documents, changed prerequisites and source mutations keep their original rejection semantics.

## Verification and independent review

Author execution passed 16 actual A2 binding/projection controls, 38 affected startup/admission cases and seven complete selected registered groups. Fresh non-author review independently verified the exact identities and source scope, then executed 38 differential controls, all 31 R0023 metadata cases (including the five real historical consumers), all 32 transport cases and all 71 docs-contract cases. Its disposition is **no blocking engineering finding in the exact correction**. Review manifest: `c3357cc9d5fe8129331dc50ae3eacb89f76b066322cbc5e81724c9371f5e4286`.

The review preserves its own first failed attempt: 37/38 controls passed, with the remaining failure caused by an invalid reviewer scope flag lacking the required reuse manifest. A separate diagnostic reproduced that cause; removing only the reviewer flag allowed the actual full callbacks to pass. No source assertion or evidence result was rewritten.

The [sanitized verification receipt](R002F-A2-admission-correction.json) binds all four changed files, every baseline group, the exact product digests, author and independent results, and private evidence identities. The source changes no product, generated file, population, expected-failure entry or criterion. The earlier canonical build/repeat remains applicable to the identical product bytes; no new build is claimed.

## Remaining boundary and integration

A new full registered result against the resulting durable commit is still due. All historical and declared failures remain. This increment supplies no native pixels, physical/human qualification, performance acceptance, merge, delivery or closure.

R0035 coordinates the sole `pro/integration-four-lane` path. The three digest tables overlap other lanes; the combined source must receive newly derived and independently checked exact bindings. An individual lane's old digest cannot qualify that combined tree. The shared composition interface and R0040-owned portable capture adoption remain separately unqualified work.
