# Second-round development evidence

Refs #89. The diagnostic decision and cause mapping are in
[R0028-windows-round-two.md](../../../../R0028-windows-round-two.md).
These archives retain attempted executions, including unsuccessful intermediate
attempts. They are not a substitute for exact-head hosted full-population receipts.

Each `*-members.json` gives the archive's bytes/SHA-256 and every retained regular
member's bytes/SHA-256. All archived members were read back and verified before
publication. Symbolic links, if encountered, are recorded rather than followed.
Paths inside the archives preserve their original attempt-directory names.

| Archive | Evidence and limits |
| --- | --- |
| `local-full-cf69-failed.tar.xz` | Exact cf69 Linux attempt: final `FAIL`, source unchanged, 56 ordinary exits, one `moon-tests-cjs` timeout at its recorded 600-second bound, and 34 rows not started. Native glob includes missing tracked R002B receipts in the sparse checkout and an unchanged loopback guard affected by the host's preexisting `NODE_USE_ENV_PROXY=1`; separate before-start environment controls distinguish that setup issue. R0009 reproduces the missing parent. Two real-sky file processes end by SIGKILL; the reason for those signals is unproved. This is not a completed 91-command qualification. No timeout or product source was changed to turn it green. |
| `launch-red-green.tar.xz` | Registered R0009 missing-parent RED and final ten-case GREEN with retained source/mutation fixtures; the intermediate `r28-r0009-green` still failed census and is not GREEN. Shared native launch controls include actual deletion/type/replacement/owner-marker faults and true linked-worktree identity. Literal-brace RED/GREEN preserves unrelated argv. `r28-launch-green-final` is development evidence with a recorded concurrent runtime-helper change, not immutable qualification. Node code-directory replacement originally allowed all three descendants to run and report PASS; the new process/sync/worker controls refuse them, with INCOMPLETE rather than false success. |
| `scientific-launch-red-green.tar.xz` | Raw scientific prelaunch, reservation, preparation-journal and containment controls. Current producer/direct API controls retain their own invocation and fresh-output rules. Logs identify test methods and observed failures; they do not reconstruct missing original Windows OS errors. |
| `review-red-green.tar.xz` | Mutation bridge missing-receipt RED; intermediate `r28-bridge-launch-green` has two errors and is explicitly not a passing result; final six launch-failure scenarios plus healthy binary stdout/stderr routes PASS. Also retains the existing R002A branch-policy RED and updated workflow-guard GREEN, and reservation binding/claim-contamination/containment review controls. |

The owner report itself is retained one directory above as `owner-second-round.md`.
The report's SHA-256 is
`8687297b7cdd52fae4921b1f047b1ff40438a783b1367832fd185765495d87e4`.
The six-controller cf69 hosted PASS remains separately identified; it never
supplies full-population or symlink-unavailable qualification for this redesign.

## Full hosted attempts at a329a04c

The `hosted-a329/` directory retains the complete Linux artifacts from
[run 46708916363](https://github.com/theislampill/salah_widget/actions/runs/46708916363)
and full Windows artifacts from
[run 46708916438](https://github.com/theislampill/salah_widget/actions/runs/46708916438).
Linux completes all 91 with **PASS_WITH_DECLARED_FAILURES (10)**, exit 3;
its independent readback and the exact implementation blob manifest are beside
the original artifact ZIP files.

Windows baseline `f40a6f1c` remains **FAIL/1** with 14 failed rows; candidate
`a329a04c` remains **FAIL/1** with nine. Both finish all 91 normally and prove
the real linked-worktree/symlink-unavailable profile. Their full artifact member
bytes and supporting logs/readbacks are recompressed without omission in
`windows-full-baseline-f40-failed.tar.xz` and
`windows-full-candidate-a329-failed.tar.xz`, with separate member indexes and
provenance. These are failed checkout-byte attempts, not canonical-byte Windows
qualification. The nine extra failure families and direct-versus-inferred byte
evidence are described in `windows-full-failed-attempts-readback.md` beside them.

## Checkout-byte countermeasure controls

`checkout-byte-controls/` contains the original eight-test RED and the final
25-test GREEN for the real Git raw-byte gate and CI policy, plus a member-indexed
archive for the native-request fixture's independent recipe/bound-source RED
and four-test GREEN. The latter uses real Git and forced Windows text newlines
on Linux. It leaves the existing symlink declaration control and dirty-source
mutations intact. None of these focused controls substitutes for the next actual
full Windows baseline/candidate comparison.

## Full qualification at c4a18fa5

[The c4 record](hosted-c4/README.md) retains the next complete Windows and Linux
artifacts and independent readbacks. Under canonical source bytes, full Windows
reproduces **exactly the original five failures** at f40 and observes candidate
**PASS_WITH_DECLARED_FAILURES (13)** over all 91. Full Linux observes `(10)` over
the same 91. Both source scans agree with independently reconstructed immutable
Git inventories; no earlier failed attempt is replaced by these later results.
The documentation/evidence publication preserves all 626 tested tool, test and
workflow blobs. This remains a hosted source-contract result, with the owner
Windows 11 and acceptance boundaries stated in the parent record.
