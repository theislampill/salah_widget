# Closure index (append-only)

Repository-side index of the closure authority that lives in GitHub issue comments (R0028, ISM-BLD-005).
It records, per certificate-bearing work order, the FINAL certificate and its bound commit, withdrawals,
corrections and reopenings, contract lines that a later certificate supersedes, and acceptance bases that
are not fresh observations. Historical contract text is never edited; the supersession is stated here.

Rules:

- Append rows; never edit or delete an earlier row. A wrong row is corrected by a later row that names it.
- `Marker` is the exact start of the comment's first line, and `Bound commit` the SHA it carries (if any).
  `tools/qa/r0028_closure_readback.py` re-reads each cited comment read-only and compares both.
- `tests/r0028-closure-index.test.cjs` checks this file structurally: every contract line that says
  `wholeContractComplete` remains false, in a contract whose work order has a FINAL certificate here, must
  have a supersession row quoting that exact line; every quoted line must still match its contract.
- This index grants no authority and certifies nothing. The certificates do; this file only points at them.

## Certificates

| WO | Issue | Kind | Comment | Marker | Bound commit | Contract |
|---|---|---|---|---|---|---|
| R0003 | #3 | CLOSE | 6182373378 | `# CLOSE-R0003` | - | docs/state-contracts/R0003.md |
| R0003 | #3 | FINAL | 6805636415 | `<!-- R0003-FINAL-CERTIFICATE:` | a4766a1b25d6fa0cc74a989a78384035881b543f | docs/state-contracts/R0003.md |
| R0007 | #7 | CLOSE | 6162239043 | `# CLOSE-R0007` | - | docs/state-contracts/R0007.md |
| R0007 | #7 | FINAL | 6787290418 | `<!-- R0007-FINAL-CERTIFICATE:` | dbf3370f39d569936ae74ad795638525b53ccd98 | docs/state-contracts/R0007.md |
| R000B | #11 | CLOSE | 6178041776 | `## CLOSE-R000B` | - | docs/state-contracts/R000B.md |
| R000B | #11 | FINAL | 6788969371 | `<!-- R000B-FINAL-CERTIFICATE:` | da12688033c9481a3fea12e6aeed68b23a385694 | docs/state-contracts/R000B.md |
| R000D | #13 | CLOSE | 6183596140 | `**CLOSE-R000D` | - | docs/state-contracts/R000D.md |
| R000D | #13 | FINAL | 6791942315 | `<!-- R000D-FINAL-CERTIFICATE:` | 645b53cc5d04d35444f6da0e27bf5a5b6b11ce67 | docs/state-contracts/R000D.md |
| R000F | #15 | FINAL | 6806041365 | `<!-- R000F-FINAL-CERTIFICATE:` | 32f97b06b373bb9fd2801295529b078f5100cd24 | docs/state-contracts/R000F.md |
| R0013 | #19 | FINAL | 6814244464 | `<!-- R0013-FINAL-CERTIFICATE:` | a1072ae1ede1fd3f7a666bb6992c749df44bc67b | docs/state-contracts/R0013.md |
| R0015 | #21 | FINAL | 6828391831 | `<!-- R0015-FINAL-CERTIFICATE:` | 363c3e536c8004935ef80230e43f7712e339e3a5 | docs/state-contracts/R0015.md |
| R0016 | #22 | FINAL | 6828374683 | `<!-- R0016-FINAL-CERTIFICATE:` | e4dbf91be91f7539b36297e030f86e2a0e99f54d | docs/state-contracts/R0016.md |
| R0017 | #23 | CLOSE | 6181111816 | `# CLOSE-R0017` | - | docs/state-contracts/R0017.md |
| R0017 | #23 | FINAL | 6785616297 | `<!-- R0017-FINAL-CERTIFICATE:` | 539c13665797ee9052ea1c09d639155ade52a8b0 | docs/state-contracts/R0017.md |
| R0021 | #33 | CLOSE | 6326407465 | `<!-- CLOSE-R0021:v1:PR67:` | f71fef6ccf7e4efcb57b5a26688d2360461a3253 | docs/state-contracts/R0021.md |
| R0021 | #33 | FINAL | 6809435795 | `<!-- R0021-FINAL-CERTIFICATE:` | 5279958a086710eec15a427bab86d8e81b59d9bc | docs/state-contracts/R0021.md |
| R0026 | #68 | FINAL | 6804824819 | `<!-- R0026-FINAL-CERTIFICATE:` | 7f2e8d1614d6af4ced8366ac2300d8b481b01e72 | docs/state-contracts/R0026.md |
| R0027 | #69 | FINAL | 6810490146 | `<!-- R0027-FINAL-CERTIFICATE:` | 546d88281c4bdd0ae0a54d0b6ec5f9e5310c7c3a | docs/state-contracts/R0027.md |
| R0037 | #104 | FINAL-DELIVERED | 6844814360 | `<!-- R0037-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R0037.md |
| R002B | #92 | FINAL-DELIVERED | 6844979120 | `<!-- R002B-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R002B.md |
| R002D | #94 | FINAL-DELIVERED | 6845125534 | `<!-- R002D-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R002D.md |
| R002C | #93 | FINAL-DELIVERED | 6859282902 | `<!-- R002C-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R002C.md |
| R002A | #91 | FINAL-DELIVERED | 6860164878 | `<!-- R002A-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R002A.md |
| R0029 | #90 | FINAL-DELIVERED | 6860166513 | `<!-- R0029-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R0029.md |
| R002E | #95 | FINAL-DELIVERED | 6861511641 | `<!-- R002E-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R002E.md |
| R0039 | #106 | FINAL-DELIVERED | 6862449283 | `<!-- R0039-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R0039.md |
| R0034 | #101 | FINAL-DELIVERED | 6889716103 | `<!-- R0034-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R0034.md |
| R0030 | #97 | FINAL-DELIVERED | 6889975516 | `<!-- R0030-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R0030.md |
| R003A | #124 | FINAL-DELIVERED | 6892806875 | `<!-- R003A-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R003A.md |
| R0038 | #105 | FINAL-DELIVERED | 7119129445 | `<!-- R0038-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R0038.md |
| R0033 | #100 | FINAL-DELIVERED | 7119252340 | `<!-- R0033-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R0033.md |
| R0028 | #89 | FINAL-DELIVERED | 7350017954 | `<!-- R0028-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R0028.md |
| R003C | #126 | FINAL-DELIVERED | 7380629435 | `<!-- R003C-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R003C.md |
| R0041 | #143 | FINAL-DELIVERED | 7435870675 | `<!-- R0041-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R0041.md |
| R0042 | #183 | FINAL-DELIVERED | 7444873832 | `<!-- R0042-FINAL-CERTIFICATE -->` | - | docs/state-contracts/R0042.md |

Kind `FINAL-DELIVERED` marks a final certificate whose first line carries no commit SHA (the rows
above, work orders closed after the R0028 population was drafted). Its bound commits, pull requests and
trees are stated in the certificate's own "Source" section and copied into the next table. The test and
the readback tool still require a SHA in the first line for kind `FINAL` only, so these rows are checked
for marker and comment id, not for a SHA. The per-issue certificates remain authoritative; this index
points at them.

## Merged delivery of the FINAL-DELIVERED certificates

Copied from each certificate's "Source" section; every commit and tree below was checked to exist with the
stated tree in the repository. "Main commit" is the merge commit on `main` that the certificate binds.

| WO | Pull request(s) and reviewed head | Main commit | Tree of the main commit |
|---|---|---|---|
| R0037 | #109 `7f3fae791e39cc196770cefa635bded6872c2dd9` (slice 1) | `f840527dbf4113626b9276cfbe3020d602df363e` | `092984ebb33e60bb33adbc50c40006cfff793e1f` |
| R0037 | #110 `dd41a6f9322b0057462411d371ddebde4db911b7` (slice 2) | `eacc3ad6355435a2bbeb50e45724469cbc133cca` | `c8d6a5bd032ede13b03ceddadb7383cd86c764e3` |
| R002B | #111 `09bebc0e737f4e9c3f5ef9b206acfc0cfdbf6754` | `559e1d59148e58199f5ce707644e081bcceb621f` | `0c390c17d8921617135fd2b45a522063050428d9` |
| R002B | #112 `e485f8f12425c24a2263de4d930ae2a9c1e657ca` (evidence and ledger only) | `8960cd7cd9bae4f5026f6f532ba8fd5da90c83fe` | `b3b02f24411a5f41070c8e560dd0bac606dff736` |
| R002D | #113 `dc967a723ab3c602edfea0cb79c58d118b66870b` | `e10da4811348ca883c30b8e6eae6dce2a67a8423` | `ec2e498a80d7424b8f937036840af4a1db90a7f9` |
| R002C | #116 `913887c23184b598e2ffab8a851e2b20e0f7e91f` | `885d5a31621733fe9025ffb36f91595ef7ae48f5` | `b640bb8b88db9e44a92eb607d8147053878d4417` |
| R002A | #117 `9cf6aec26e8319ad123ef1fcae9c923417bb4d91` | `846952ba305edcc6cf373e9a406b8fdac33fcbde` | `27e4a3774ff0ca58f6cbf3c6bfe42c05d07f4fa1` |
| R0029 | #108 `1f22c96dfe04f953fa0dce4d699ce9b6b9dcd666` | `c696b39ff1a3481c3b3dcf763fae0a6f62deb555` | `0d95d9bf9df292ae8c47cf64905fa653b99ab221` |
| R002E | #118 `b9ba16044aa144f11a021ae125f870da9c9134cd` | `cb603de4f8b5250cc3bbf8e7befa224e1541a90e` | `cfa8f1c1462dba10a27e2829b2c1d935e0939357` |
| R0039 | #119 `60431d5e2ea3a8050c22d1d79900b8b27aa9cfd8` plus one documentation-only commit, merged head `c71406affe05dc94c7b5d97f4918660f71f0b36d` | `664ebe22720a64a6e6e0014cee4c2dc22774b3c7` | `f8b3e1b977d003ddfdfb9d00b0017d0de35e1cae` |
| R0034 | #121 `fc2084762d5eda9c0cb472659b847c39ce1b5b9f` | `bf79d00f11f8837dd9a13456ffcdb68a0ae5f196` | `9e1db9967e043d750802ed69861c8005b7232f1c` |
| R0034 | #122 (documentation: sky-physics registry) `5f60152a3bf74136b817e7de0849d6bc950b1565` | `516d8cc8a79ff2b4e3f24fd77f00d962d28278c9` | `4616726cdeeecef78400435c1de1dfe756fae872` |
| R0034 | #132 (amendment R0034-A1) reviewed head `cb41e59863699a4dd40967f5f2ad7bcc750ef01c`; merged head `cf5d25cf5115615225a7f1fdaa0cff98539b197e` (runner-only delta, independently confirmed) | `90cccd2f29ff779838631493c1cb7f3ff9b8cbc6` | `0fe3df8aeaecfb5c24c8434562e1422124c4c2c8` |
| R0030 | #129 reviewed head `9f428524`; merged head `126620c737874e7d831eeb5ad97d8601c18349d2` (merge-only delta plus contract wording, independently confirmed) | `2722590f8352931d13272e2a11bdf81374d7ff08` | `762ef9db62558a596c760983198596590a876480` |
| R003A | #135 reviewed head `6f2a7290`; merged head `a96ebae3c63ccdd0a2b80d9504b863d02e92bfdf` (merges of `main` and three added tests, independently confirmed) | `ebb2704eb35ea2427df4ad6508b459719ff4e6a2` | `a8d6dcaf5cfe47366cafff6544e116945a8e23c4` |
| R0038 | #141 `18cc1cdcba5020dd06f9bf01fd26b2ab05bb416a` (census) | `47608f15302f09ec441263476514a2e7b2b23fb8` | `9fcd8da9fa62f48f26fcfa4088198f860058711e` |
| R0038 | #146 reviewed head `a239667f`; merged head `d9692636876dbe22b9d3feabbc1a9f127e58a95b` (row R38-X1; review text corrections) | `13f752a3f435cf8ae5aecbd4654f0e4d9e005500` | `8cb6e14ea1c6bffc79771c81c856acbad4f64c78` |
| R0038 | #152 `362b7e42c7fdfb80a243f9163a481ac2fbbc20de` (F-1 and F-12 tests) | `d33adfa050d0cc0bfa0b74d2a9059d3f75c94ba5` | `1336e464a005af9c6cc5a8aae51e0f395cd0e729` |
| R0038 | #153 `62ad032d81dfc485ea002106e3240e88624895ed` (closure reconciliation, documentation and registry) | `0bde96591b0bb415df31050eb179a5fad4bc8abe` | `0a1b020edcd167594a7f832403a332515b2f4231` |
| R0033 | #139 `95703e5a399b0ea811e3db97cd65eb03002666d5` | `a196351b401c73094f07f19fb1f6096942904f14` | `e327bfc9aeadd9d1278d33078c857cfb07d2fef9` |
| R0033 | #147 `1fa6123ae36914d70daa3e049f88a3d086bef2bd` | `a589cdf6e49bc92d7eb15191cccf25804e63c262` | `696040f6962563c785da61ff7b3dcf96f27217b2` |
| R0033 | #148 `2b160825768d68c6f2edada3a022ff646788e3fc` | `88a6cebe34692d838a7c2e157a306fc247a777b0` | `58fe4d72d45c7527a961f726ccc561ea2bd4b6c1` |
| R0033 | #150 `0c9cf063afbc9b1e929c8a9071c470891317e442` (test-only) | `50a46a4d2647b029e99b4f878f6cf04854d0b898` | `030af3861e8f8ad46f2f3a07451803f31877ce04` |
| R0033 | #149 `ce3989144a14a8aa53407042858ce9f8fe676914` (evidence and QA tooling) | `1db21c5863ca59a8323935ebd475c59ec05e2656` | `96527a1b1235b40ea2fcdcf2b00474d4d1d558dd` |
| R0033 | #151 `45789d786308edcb15c1814229f673854007839c` (documentation only) | `ff4d83d62b7077c441ee3b3e8103c27cf2647e17` | `bd697175bf4e9618492a66d825ae5cc9211189d6` |
| R0028 | #189 reviewed and merged head `e8b20122e7dbabf91ee97e21db5ae82f87d050da` | `81ad3fbbc1e6159aaba1d581e2c7872be19c29db` | `8aaed420f9117e6a007fe8459acd78e0142b611a` |
| R003C | #203 `8c4f077b7f9f5d41281faa661ce2ab26f1698c6b` | `f85bfa29363b7a2f24fe77323b199cbe937b2a18` | `395741dd1a881366108480828144cb34c4f58892` |
| R003C | #204 `5201da13ac6daeb9738f7c945b085ac485cc01a9` | `0ec8bc56f32975a35ad8f8a5a95d81e2928cdcc4` | `69a216e221c1e07c1f75dad43b007648a3880f30` |
| R0041 | #198 reviewed head `ade3b60aab8f24ecc48e1cb06566447519d455bc`; merged head `fc2a936fe5d7b5d1391458a5ce3d7eea9bd6501c` | `91239db6cdf4f48cb2e2a5661d7695c326280c89` | `60ceee9606c66b7e07f1a52427897fb402ba4dd8` |
| R0042 | #201 reviewed and merged head `5296df23414b714aec4a1cea57c2075e9e69aeb4` | `bd9dbf1e2d5533b74323c1ff5d40c9acbce3b1a5` | `8a74be34d166fec1140ee4212ca7ce6c0cc6670e` |

The R0034 certificate is dated 2026-11-15; the two Pages readback runs it cites are 43598595161 (`bf79d00f`) and
43679602224 (`90cccd2f`), each `VERDICT identical`, 128 served files. Its contract text is updated in
`docs/state-contracts/R0034.md` and `docs/state-contracts/R0034-A1.md` in the same documentation change.

## Withdrawals, corrections and reopenings

| WO | Issue | Kind | Comment | Marker | Effect |
|---|---|---|---|---|---|
| R000B | #11 | CORRECTION | 6178186713 | `## CLOSE-R000B — corrected` | Corrected the 2026-10-14 qualification and delivery certificate 6178041776. |
| R000D | #13 | CORRECTION | 6792330574 | `## R000D — post-closure correction` | Post-closure correction to FINAL 6791942315: its regression scope was narrower than the registered suites. |
| R0013 | #19 | CORRECTION | 6813339770 | `## R0013 lexer correction` | Lexer correction before FINAL 6814244464. |
| R0015 | #21 | REOPENED | 6816192574 | `Reopened immediately after an unintended automatic closure.` | Auto-closed by a closing keyword and reopened; FINAL 6828391831 followed. |
| R0017 | #23 | WITHDRAWN | 6703510170 | `# WITHDRAWN — R0017` | Withdrew whole-contract completion claimed by CLOSE-R0017 6181111816. |
| R0017 | #23 | CORRECTION | 6713121284 | `# R0017 corrective status` | Corrective status: OPEN, acceptance withdrawn; replaced by FINAL 6785616297. |
| R0026 | #68 | CORRECTION | 6700145812 | `<!-- SW-EXPLICIT-STATE-20261106:PUBLICATION-CORRECTION` | Publication correction and common contract, before FINAL 6804824819. |
| R0029 | #90 | CORRECTION | 6860222361 | `**Evidence pointer correction to the R0029 certificate` | Corrects the evidence pointers of row G-08 in FINAL-DELIVERED 6860166513: primary evidence is run 43470981217 on main 846952ba; run 43419734052 is the earliest Linux observation. The row's conclusion stands. |

## Superseded contract lines

| Contract | Line | Quoted line | Superseded by |
|---|---|---|---|
| docs/state-contracts/R0015.md | 221 | `` `wholeContractComplete` remains false. This section claims no completion, `` | R0015 FINAL 6828391831 (363c3e53): ES15-18 and every open row recorded as met |
| docs/state-contracts/R0015.md | 335 | `` `wholeContractComplete` remains false. No completion, approval or closure is `` | R0015 FINAL 6828391831 (363c3e53): ES15-18 and every open row recorded as met |
| docs/state-contracts/R0015.md | 450 | `` The recorded follow-ups above remain NOT DONE. `wholeContractComplete` remains false. `` | R0015 FINAL 6828391831 (363c3e53): ES15-18 and every open row recorded as met |

## Acceptance bases that are not fresh observations

| WO | Rows | Basis | Authority | Locator |
|---|---|---|---|---|
| R0007 | `recovery12`, `wall-ordinary-control` and the mutants `mut-wall-spring`, `mut-wall-fall`, `mut-remove-next-dirty` (hosted Firefox run 42953929662, which stays FAILURE/PARTIAL) | owner-approved bounded cross-run evidence reuse of earlier accepted runs of the unchanged selector code; not a fresh observation | owner, at the reviewed scope | FINAL 6787290418; docs/state-contracts/R0007.md line 240 ("a stated judgment, not a fresh observation") |
| R003C | S3-07 and S3-10 | B-only decision on the independently reproduced source failure. The literal withdrawal row remains NOT MET and viewing was not obtained. | Dec 3 direct owner amendment | [FINAL-DELIVERED](https://github.com/theislampill/salah_widget/issues/126#issuecomment-7380629435) |

This is a disclosure index, not a certificate defect: both the certificate and R0007.md already state the
reuse. R0007 is not reopened by this row.

## Drafts awaiting delivery

| WO | Issue | Contract and disposition | Admission required |
|---|---|---|---|
| R0028 | #89 | [Re-anchored evidence and draft frontier](R0028.md#13-post-landing-reconciliation-and-closure-draft). The R0015 supersession and R0007 reuse entries above remain the controlling records for those subjects. | Exact-candidate G-01–G-18 evidence, independent review, owner-approved merge, Pages readback and a posted FINAL with its comment ID and bound commit. |
| R0028 | #89 | The earlier draft is succeeded at the bounded scope by FINAL-DELIVERED 7350017954, source main `81ad3fbbc1e6159aaba1d581e2c7872be19c29db`. The line dispositions above retain the false field. | Owner acceptance and exact comment readback on the admitted certificate. GitHub issue #89 remains open. |

## Proposed G-14 certificate scope witnesses

These two tables implement the recommended G-14 policy pending the owner's decision. They confer no acceptance.
They extend the historical marker-only and FINAL-only rules above. The readback checks each excerpt in its
identified certificate. It compares each delivered PR, main commit, merged head and tree with the certificate's
Source section and GitHub's PR and Git objects. Historical Source omissions are explicit: PRs 109 and 152 omit
the main tree, and PR 122 omits the merged head and main tree. A short SHA is corroborated against the complete
object identifier. A missing Source value is reported as Git corroboration only.

SUPERSEDED applies to candidate-time wording only at the scope actually accepted by the cited certificate.
RETAINED-BOUNDED keeps the false field in force. Review, merge, delivery or certificate issuance can supersede
a dated pending statement alongside that field. In particular R0033 and R0038 expressly withhold the field, even
in the lines describing earlier phases. R0034, R0030 and R003A say in their delivered status why the field is
still false. Their certificate excerpts identify the limits. No disposition sets the field to true.

| WO | Final comment | Disposition | Certificate excerpt |
|---|---|---|---|
| R0037 | 6844814360 | SUPERSEDED | `` R37-01 through R37-16 (including 03b and 11b), as amended by R0037-A1: met `` |
| R002B | 6844979120 | SUPERSEDED | `` Stage 1 and G-01 through G-10: met `` |
| R002D | 6845125534 | SUPERSEDED | `` Acceptance rows D-01 … D-17: met `` |
| R002C | 6859282902 | SUPERSEDED | `` R2C-01 … R2C-12, R2C-16 and R2C-17: met `` |
| R002A | 6860164878 | SUPERSEDED | `` post-merge delivery accepted, including the reviewer's own readback `` |
| R0029 | 6860166513 | SUPERSEDED | `` Acceptance rows G-01 to G-12: met. `` |
| R002E | 6861511641 | SUPERSEDED | `` E-07b: not applicable (no precedence change was made). `` |
| R0039 | 6862449283 | SUPERSEDED | `` C1 to C6: not applicable under DG-I1 = A. `` |
| R0034 | 6889716103 | RETAINED-BOUNDED | `` A1-07 and A1-16: partly `` |
| R0030 | 6889975516 | RETAINED-BOUNDED | `` No pixel identity is claimed. `` |
| R003A | 6892806875 | RETAINED-BOUNDED | `` it was not observed in a natural scene. `` |
| R0038 | 7119129445 | RETAINED-BOUNDED | `` `wholeContractComplete` is not asserted. `` |
| R0033 | 7119252340 | RETAINED-BOUNDED | `` `wholeContractComplete` is not asserted. `` |
| R0028 | 7350017954 | RETAINED-BOUNDED | `` The R0028 record retains `wholeContractComplete: false`. `` |
| R003C | 7380629435 | RETAINED-BOUNDED | `` The original S3-07 one-frame criterion remains NOT MET. Native first-frame timing and the CSS transition were not observed. `` |
| R0041 | 7435870675 | RETAINED-BOUNDED | `` `wholeContractComplete` is not asserted; all literal adverse verdicts, instrument/sampling/provenance limitations, and approved exceptions below are permanently preserved. `` |
| R0042 | 7444873832 | RETAINED-BOUNDED | `` `wholeContractComplete` is not asserted; the distinction between **192/192 independent bounded credits** and **173 latest raw positive / 19 raw non-PASS outcomes**, plus all literal adverse verdicts, instrument/sampling/provenance limitations, and reviewer-corrected interpretations below are permanently preserved. `` |

## Reopened bounded research closures (2026-12-04, no product adoption)

The two bounded research closures below were accepted and formally closed by the owner on 2026-12-04 without merging their experimental research branches or changing any served product artifact:

- **R003C (`#126`):** Reopened bounded S3 research closed on 2026-12-04 ([reopened final certificate `7416141045`](https://github.com/theislampill/salah_widget/issues/126#issuecomment-7416141045); [docs/state-contracts/R003C.md](R003C.md); [docs/state-contracts/R003C-S3.md](R003C-S3.md); evaluation branch records [PR #190](https://github.com/theislampill/salah_widget/pull/190) `71ad6acd`). Retains hidden **B**, unchanged Gate C, `S3-07 NOT MET`, `S3-08`, completed `S4 V0`, literal `INCONCLUSIVE` outcomes, owner negative perceptual observation, explicit disposition of unperformed broader matrix and five-skeptic panel, and no product adoption.
- **R003D (`#127`):** Reopened bounded research closed on 2026-12-04 ([§9 reopened final certificate `7412837654`](https://github.com/theislampill/salah_widget/issues/127#issuecomment-7412837654); [docs/state-contracts/R003D.md](R003D.md); evaluation branch records [PR #193](https://github.com/theislampill/salah_widget/pull/193) `a1f00f47`). Retains `OD-1 HELD`, `M13`/`M38`/`M42` as explicitly dispositioned limitations, `E1`/`E2` `D-10` numeric `FAIL`, owner observations (`a8e9608b…`), existing glass presentation, prohibition on experimental product adoption, and no new PBR research.

## Proposed G-14 contract line dispositions

For a declaration on one physical line, record its line number and quote that entire line. If the completion field
and its false value cross a line break, record the inclusive range `N-M` from the field to the value. In the
double-backtick quotation, encode the complete physical lines of that range as a JSON array of strings in source
order, preserving indentation and punctuation. LF and CRLF delimit the same source lines.

| Contract | Line | Quoted line | Disposition | Final comment |
|---|---|---|---|---|
| docs/state-contracts/R0037.md | 5 | `` `wholeContractComplete: false`. `` | SUPERSEDED | 6844814360 |
| docs/state-contracts/R002B.md | 6 | `` `wholeContractComplete: false`. Every acceptance row is MET (section 7) except the FINAL certificate, which `` | SUPERSEDED | 6844979120 |
| docs/state-contracts/R002D.md | 4 | `` Status: engineering candidate. Not merged, not delivered, not independently reviewed. `wholeContractComplete: false`. `` | SUPERSEDED | 6845125534 |
| docs/state-contracts/R002D.md | 97 | `` Totals: MET 17 of 17 on the pre-merge candidate. Remaining for whole-contract completion: independent review confirmation of the final head, owner-approved merge, Pages delivery and deployed-byte readback, and the closure evidence comment (`wholeContractComplete: false`). `` | SUPERSEDED | 6845125534 |
| docs/state-contracts/R002C.md | 7 | `` Status: engineering candidate. Not merged, not delivered, not independently reviewed. `wholeContractComplete: false`. `` | SUPERSEDED | 6859282902 |
| docs/state-contracts/R002A.md | 6 | `` `wholeContractComplete: false`. Pre-pull-request hosted rows are complete (section 8). The pull-request run, the independent review (G-12), an owner-approved `` | SUPERSEDED | 6860164878 |
| docs/state-contracts/R0029.md | 11 | `` `wholeContractComplete: false` `` | SUPERSEDED | 6860166513 |
| docs/state-contracts/R002E.md | 6 | `` Status: engineering candidate. Not merged, not delivered, not independently reviewed. `wholeContractComplete: false`. `` | SUPERSEDED | 6861511641 |
| docs/state-contracts/R0039.md | 7 | `` `wholeContractComplete: false` (pre-merge: R39-12 delivery remains). `` | SUPERSEDED | 6862449283 |
| docs/state-contracts/R0034.md | 14 | `` ratio 1.5, headed Firefox and the full registered runner) apply here. `wholeContractComplete: false`: the `` | RETAINED-BOUNDED | 6889716103 |
| docs/state-contracts/R0030.md | 9 | `` `wholeContractComplete: false` — the certificate does not assert the field and declared residuals remain (§9, "Declared `` | RETAINED-BOUNDED | 6889975516 |
| docs/state-contracts/R003A.md | 15 | `` 128 served files byte-identical to `ebb2704e`. `wholeContractComplete: false` — the certificate does not assert the `` | RETAINED-BOUNDED | 6892806875 |
| docs/state-contracts/R0038.md | 6 | `` `wholeContractComplete: false`. `` | RETAINED-BOUNDED | 7119129445 |
| docs/state-contracts/R0038.md | 29 | `` `wholeContractComplete: false`. `` | RETAINED-BOUNDED | 7119129445 |
| docs/state-contracts/R0038.md | 413 | `` `wholeContractComplete: false` until the independent review, the owner merge and the delivered read-back hold. `` | RETAINED-BOUNDED | 7119129445 |
| docs/state-contracts/R0038.md | 548 | `` `wholeContractComplete: false`. `` | RETAINED-BOUNDED | 7119129445 |
| docs/state-contracts/R0038.md | 700 | `` 7. "`wholeContractComplete: false` until the independent review, the owner merge and the delivered read-back hold." `` | RETAINED-BOUNDED | 7119129445 |
| docs/state-contracts/R0033.md | 7 | `` reviewed, not merged, not delivered. `wholeContractComplete: false`. `` | RETAINED-BOUNDED | 7119252340 |
| docs/state-contracts/R0033.md | 15 | `` was started on this branch. `wholeContractComplete: false`. `` | RETAINED-BOUNDED | 7119252340 |
| docs/state-contracts/R0033.md | 30 | `` `wholeContractComplete: false`. `` | RETAINED-BOUNDED | 7119252340 |
| docs/state-contracts/R0033.md | 40 | `` (issue 100, comment 7119252340, 2026-11-24). `wholeContractComplete: false` — the certificate does not assert the `` | RETAINED-BOUNDED | 7119252340 |
| docs/state-contracts/R0033.md | 850 | `` R0033 row; one is appended there when a certificate comment exists. `wholeContractComplete: false`. `` | RETAINED-BOUNDED | 7119252340 |
| docs/state-contracts/R0028.md | 8 | `` `wholeContractComplete: false` — merge, delivery readback, independent review (G-18), the native G-12(b) `` | RETAINED-BOUNDED | 7350017954 |
| docs/state-contracts/R0028.md | 293 | `` `wholeContractComplete: false`. `` | RETAINED-BOUNDED | 7350017954 |
| docs/state-contracts/R0028.md | 368 | `` `wholeContractComplete: false`. D01–D09 depend on later work orders, and delivery and the certificate are pending. `` | RETAINED-BOUNDED | 7350017954 |
| docs/state-contracts/R0028.md | 453 | `` `wholeContractComplete: false`. D01–D08 depend on R002F, R002E and R0033. L13 and L12/L14/L17 are routed. Delivery and the certificate are pending. `` | RETAINED-BOUNDED | 7350017954 |
| docs/state-contracts/R0041.md | 13 | `` review. No merge or final acceptance is authorised. `wholeContractComplete: false`. `` | RETAINED-BOUNDED | 7435870675 |
| docs/state-contracts/R0041.md | 19 | `` No R0041 production merge is authorised. `wholeContractComplete: false`. (Dated note, 2026-11-24: conditional merge `` | RETAINED-BOUNDED | 7435870675 |
