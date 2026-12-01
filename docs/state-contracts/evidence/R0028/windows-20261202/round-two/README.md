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
