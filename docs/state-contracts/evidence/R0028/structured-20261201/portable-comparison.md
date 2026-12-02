# Final-head portable fixture replay

Final commit: `0024b26ddc7b4ff25829575faf303b19bfe89865`. Ten fresh head commands replayed the exact nine original fixture byte sets plus literal `throw {code:1};`. The ten b4 results were reused from the hash-verified historical receipts; no b4 command was rerun.

| Fixture | Retained b4 verdict | Final-head verdict | Required verdict matched |
| --- | --- | --- | --- |
| F1-bare-error | PASS_WITH_DECLARED_FAILURES (1) | FAIL | True |
| F1-domexception | PASS_WITH_DECLARED_FAILURES (1) | FAIL | True |
| F1-setup-domexception | PASS_WITH_DECLARED_FAILURES (1) | FAIL | True |
| F2-logged-error | FAIL | PASS | True |
| F3-no-newline | INCOMPLETE | PASS | True |
| F4-subtest-parent | FAIL | PASS_WITH_DECLARED_FAILURES (2) | True |
| F5-docfile | INCOMPLETE | PASS | True |
| F6-contradictory-passed | PASS | INCOMPLETE | True |
| F6-publication-failure | PASS_WITH_DECLARED_FAILURES (1) | FAIL | True |
| additional-throw-code-1 | PASS_WITH_DECLARED_FAILURES (1) | FAIL | True |

These are expected-verdict checks: crashing specimens must report FAIL, contradictory counts must report INCOMPLETE, the two declared Python outcomes must remain declared, and valid passing inputs must report PASS.

`comparison.json` preserves original and clone hashes before/after execution, both receipt hashes, retained b4 raw-log provenance, final runner/helper hashes, exact commands, and mappings to final committed control methods. The literal `{code:1}` variant is now present in the committed Node control method.

Original fixture sources and repository sources were unchanged. This bounded replay does not supply an overall population qualification verdict.
