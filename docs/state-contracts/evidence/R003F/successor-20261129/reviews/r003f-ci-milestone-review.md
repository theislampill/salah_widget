# R003F one-time CI milestone — independent static review

**PASS for the exact activation and forward-restoration design, subject to the actual-run and exact-postimage prerequisites below.** Reviewer: `/root/protocol_revision_review`. This is static source/identity receiving, not an observed hosted result or a gate waiver. No tests, workflow run or remote mutation were performed by this reviewer.

## Frozen subject

The received `ci3-protocol-milestone.json` is SHA-256 `dd4362b11a42ad6cb5b8a67dff166ed8587732d947f8f39f861638046fedc056`.

- Reviewed source/protocol tree **P**: `d59cce690e70761fbcd64e3a8a47b15bcd56d5b2`.
- Proposed activation tree **A**: `168393de005b7c43d118c77059bda394a25326c9`.
- Exact three-file restoration tree **R**: `d59cce690e70761fbcd64e3a8a47b15bcd56d5b2`, equal to P.

Commit identities are still to be received; these letters name roles, not invented commits or run IDs. The protocol/source publication must be independently accepted and durably published before the activation commit is created.

| Exact path | Activation SHA-256 | Required restoration Git blob |
| --- | --- | --- |
| `.github/workflows/qualification.yml` | `012fc21bf32a9e3714761be355310ca03d48cf77c38ae84dc4665a6780a1824b` | `a2603ff7b6f6d589748c3ff0e0844e895149e6c8` |
| `tests/test_r002a_qualification.py` | `6a4935c6636e662671b1d05685284be5d88aa0a8b00e0d568d9035d361aea310` | `3f0819d4cd9267c6c2e7ff634ca00177a80bb76a` |
| `docs/state-contracts/R002A.md` | `0906970584a9881e1de6f39723497b86c0c6cd074061ff0d04f7fe61063e621d` | `b356285f3395317416701a4dd11344ac37c71f58` |

All three activation files equal their previously reviewed bytes. Prior independent admission report `moon-admission-review.md`, 22,468 bytes, SHA-256 `c38edd28ed1dce0d75a51a8b2b8b1590957be0b5903e1aef687aa2326b9b1357`, gave them a separate static PASS and retained the actual four WorkflowGuards result. That old result is received at its stated scope; it was not rerun or relabelled here.

This reviewer checked all 18,312 leaf entries in the two frozen trees, their exact three changed paths, `100644` modes and before/after blob bytes. An independent in-memory Git-tree reconstruction reproduces P and A; substituting precisely the three before-blobs reconstructs R=P. Every other leaf is unchanged. No tree, index or ref was written during this proof. The restoration SHA-256 values are, in table order, `c967d9f04203f0c19d13e7ca50cba9a31f840b4882e139c68780eafb5d1dedad`, `d4e68438abcb64fc6a549312aa7f57ad644c59c0253574afef779a5215a5e617`, and `4101048780e2afc4c48b41cb2d74e2ed7f07581d7ef367fd36ed4c6e97fbb518`.

## Why the active run remains bound

The actual workflow sets `GATE_SHA` to `github.sha` for a push. Every one of its four jobs checks out that value explicitly. Its receipt producer records checked-out HEAD/tree, event SHA, event, run ID and attempt; artifacts include GATE_SHA/attempt. There is no later branch-tip checkout or fetch in `qualification_gate.py`. Advancing the branch does not change the activation event identity or the commit passed to those checkouts.

For pushes, concurrency resolves to `gate-<ref>-<activation SHA>` and `cancel-in-progress` resolves to false. A later distinct commit has a distinct group. Pull-request concurrency is different, but this workflow's PR filter targets only `main`; draft169 targets the successor integration branch. The proposed restoration makes no concurrency, permissions, action, job, timeout, artifact, suite, ledger or scientific-criterion change.

GitHub's current primary documentation confirms that a push run's SHA is the pushed tip, branch filters select pushes, `github.sha` is the triggering commit, and cancellation of running work requires the configured cancellation condition. These facts support the source-level inference above; actual API/log/artifact receiving remains required. Sources: [push events and branch filters](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#push), [GitHub context](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#github-context), [concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency).

After exact restoration, the successor branch is absent from this workflow's push list, as it was in P. Therefore later ordinary successor pushes are outside that push trigger. This is a branch-local, recorded scheduling choice; it neither disables the workflow nor changes repository settings. Main/original completion/dispatch behavior remains as before. Check the actual subsequent run census before claiming no extra run occurred.

## Required effect ordering and readback

1. Receive the final published source commit with tree P. Publish a direct-child activation commit with tree A, only the three exact activation postimages, then verify its remote commit/tree/parent and leased nonforce branch update.
2. **Before restoration, receive an actual GitHub workflow-run record** for `.github/workflows/qualification.yml` / `Qualification gate`, repository `theislampill/salah_widget`, event `push`, branch `pro/successor-r003f-20261129`, and `head_sha` exactly equal to that activation commit. Retain run ID, attempt, URL and returned status. A successful ref update, expected event or workflow badge is not this receipt. If no exact run is visible, preserve the activation and resolve dispatch receiving before restoration; do not assume it ran.
3. Make restoration a forward direct-child commit of that activation commit, with only the three exact before-blobs and tree R=P. Verify path set, modes, blob identities, parent and full tree; update only the successor ref with an exact expected-head lease and `force:false`. If that lease no longer matches, rereceive the intervening state instead of overwriting it. Keep the activation ancestor reachable.
4. Read back the restored remote identity and the original run's unchanged activation SHA. Let the actual run reach its terminal outcome; preserve every failure, timeout, skipped/incomplete result and original artifact. Do not cancel/relabel a failed run or modify the expected-failure ledger to make this scheduling transition pass.

The existing run may continue while R is published; waiting for terminal success is not a prerequisite to this exact restoration. Conversely, restoration is not evidence of successful execution. The required record in step2 is a real run, and its actual execution/terminal disposition still needs receiving.

## Acceptance boundary

The eventual hosted receipt names the **activation commit and tree A**, not the later branch head. R's engineering tree equality to P and its exact three-file difference from A may be reported as identity facts; they do not rename the tested full tree. This run covers the published milestone it actually checks out. Later Moon ownership changes, other source changes, future combined trees and native/owner gates require their own applicable qualification. No result may be carried forward merely because the branch name is unchanged.

The activation/restoration commits and this review should be linked in the milestone's public receiving record so the temporary successor trigger and exact tested identity remain explicit. The separate CI3 exclusion from the coordinator's engineering union remains in force. No broader exemption from source qualification or acceptance is created.
