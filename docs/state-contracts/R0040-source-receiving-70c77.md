# R0040 exact-base hosted qualification receiving

Received [run 46214420078, attempt 1](https://github.com/theislampill/salah_widget/actions/runs/46214420078)
for `pro/completion-r0040` commit
`70c77f69191153cd6da2d63280936c67e8a1c3f6`, tree
`1e8080e1b3d8f212d50fc2e4827571af941b8ad1`. This closes the previously pending
receiving of that source run. It does not qualify later successor changes.

**Literal verdict: `PASS_WITH_DECLARED_FAILURES (10)`, runner exit 3.** The
population is 87 groups: 82 PASS, 5 PASS_WITH_DECLARED_FAILURES, 0 FAIL and 0
INCOMPLETE. The declared exceptions remain visible; this is not an unqualified
PASS.

| Gate | Actual observation |
|---|---|
| J1 parity | PASS; two builds each wrote 0, removed 0, retained 117 unchanged outputs |
| J2 node/docs | PASS_WITH_DECLARED_FAILURES (9); 57 groups |
| J3 Python | PASS_WITH_DECLARED_FAILURES (1); 30 groups |
| J4 V1 | PASS, including negative control and Pages inclusion preflight; no deployment check |
| J5 pins | PASS; documentation pins and installer blobs equal |
| Capability admission group | Seven source controls passed; no native acquisition |

The receiver independently reconstructed all 87 ordered group names and argv
vectors from pinned source, compared planned and executed populations, and
verified all four downloaded ZIP sizes and SHA-256 digests against GitHub metadata
and their upload logs. All 103 extracted members matched the original ZIP bytes.
The independent receiving verifier returned `verified: true`; the root repeated
that reduction. Both source-unchanged observations hold. Setup errors, unexpected
failures, unexpected nonexecution, unexpected passes and unadjudicated rows are
empty. No case-insensitive `SELECTION.json` exists in the exact recursive source.

| Retained declared entries | Disposition |
|---|---|
| R28-L01–L04 | Four native-glob TODO cases |
| R28-L08/L09 | Two unexecuted lunar-consumer snapshot cases |
| R28-L10 | Declared mutation-control failure |
| R28-L15/L16 | Two declared direct lunar-consumer failures |
| R28-L13 | Declared scientific exact-bit fixture failure |

This is four failing cases and six declared unexecuted cases across five groups.
Conditional R28-L12/L14/L17 entries were inert because symlink support was present
and their cases passed. No expected-failure entry was added or altered.

The [public evidence subset](evidence/r0040-successor-20261129/qualification70c77/)
contains the exact receiving receipt, four original ZIP archives and a separate
subset manifest. Archive hashes are:

| Artifact ID | Bytes | SHA-256 |
|---|---:|---|
| 15291420727, parity | 1,760 | `5e4892d5981c581ba8f2309dfa788bf767bad1d4cb42854b4380c9179b6c3e7e` |
| 15291942109, suites | 253,464 | `da3787082e37256161e3264af049374a0f672e555f388e850870a5007144342b` |
| 15291680129, V1 | 1,091 | `e9eb6cf7b854c5dfc98f529b146950fc1c0109d99f0e582ce936b44763aba1e8` |
| 15291072041, pins | 1,119 | `58ae405604bd39a260de0051d1b173c819a49fa7a0711cbcbaba54ecd648788a` |

The receiving receipt SHA-256 is
`22671f2d56064958b3e9a876e3bb9240e7d3954da0750747ff884ac507e0b04d`.
Its paths refer to the receiver's complete collection, including decoded job
logs and source snapshots; that full collection is not all published here.
The original ZIPs contain the public case logs and result files. Extract each
archive into `artifacts/<artifact-id>/` to resolve its artifact-member references.
The subset manifest deliberately describes only the retained public files; it
does not assert that missing job-log or source-snapshot references were published.

Parent `5c6864ff` retains its separately scoped 86-group result, 81 PASS and five
declared groups. Earlier failed/incomplete runs remain historical negatives.
Neither source result establishes browser, native cadence, physical-device,
human, production adoption, merge, delivery or whole-work-order completion.
