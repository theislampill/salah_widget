# R003F CI activation Contents fallback — static review

**PASS for the bounded 2+1 route and its conditional three-sequential-Contents alternative, with the explicit file-lease limitation and receiving prerequisites below.** Reviewer: `/root/protocol_revision_review`. This changes transport/topology only; final source, permissions and qualification criteria remain the previously reviewed subject. No repository/app mutation or source-test execution was performed here.

## Bound subject and preserved failure

Base commit is `42d87b8e7d26aad9e4eb7ab9eb20212c385fb44e`, source tree `d59cce690e70761fbcd64e3a8a47b15bcd56d5b2`. Manifest `ci3-contents-fallback.json` has SHA-256 `d98981983a966eee619edc1e9399d44552a29127528154b70204766c34e8ecf4`; its CI file bytes remain those in the earlier review `a124810e21ef97ab30c156fbb9ddacec2b4f981c18db99b573c456ab49b747af`.

Root reports two GraphQL ref-update transport errors. Independent REST receiving now confirms the successor ref still equals42d87b8e, failed-ref commit `ecb5531c45fd5d27e49e3aba7309003813cc034d` exists with tree168393de and sole parent42d87b8e, and the push-run lookup for ecb returns zero. Ecb therefore remains an existing unpublished activation object with no received run; the fallback must not relabel it as published or executed. This review does not diagnose the GraphQL error or assert additional permissions.

## Exact possible sequence

| Stage | Change from verified predecessor | Required tree |
| --- | --- | --- |
| Base | Published protocol/source | `d59cce690e70761fbcd64e3a8a47b15bcd56d5b2` |
| Preferred intermediate | Only test and R002A document postimages, through Git Data | `4652bc0f50ad40709bef37a0e6b19aa7c5e30bdb` |
| Conditional alternative first step | Only `tests/test_r002a_qualification.py`, through Contents | `75f884a6fef7f7cee9e757c6d7ba103614bde58a` |
| Conditional alternative second step | Only `docs/state-contracts/R002A.md`, through Contents | `4652bc0f50ad40709bef37a0e6b19aa7c5e30bdb` |
| Final activation in either route | Only `.github/workflows/qualification.yml`, through Contents | `168393de005b7c43d118c77059bda394a25326c9` |

The alternative applies only after a failed two-file Git Data ref update has been received with the branch still at the base. If an ambiguous call actually achieved the intermediate, receive that state and continue from it; do not replay both routes. Each successful commit must have exactly the intended sole predecessor.

Independent in-memory reconstruction of all18,312 leaf entries reproduces every listed tree. Preferred intermediate changes exactly two files; final activation changes exactly the workflow. The alternative first step changes only the test. Every other leaf/mode remains identical. All three postimages and their prior static review remain unchanged; no repeated source test is needed for a transport-only decision.

Both intermediate shapes retain the old workflow branch filter, so they do not admit a successor push run. They are explicitly transitional: the updated test assertion and document precede their matching workflow line. They are not independently qualified milestones. Workflow publication must be last; PR169's integration target remains outside this workflow's `pull_request: branches: [main]` filter.

## Contents guard and required receiving

The supported `github_update_file` tool replaces UTF-8 text via the Contents API, accepts a current file blob SHA and explicit branch, and returns the commit/blob identities. Its wrapper encodes the supplied text; supply the exact literal UTF-8 postimage, not already encoded content. GitHub documents the file SHA and branch parameters and serial update requirement: [Contents API](https://docs.github.com/en/rest/repos/contents?apiVersion=2022-11-28#create-or-update-file-contents).

**A Contents file SHA is not a whole-branch compare-and-swap.** A fresh branch read cannot eliminate an external writer racing between read and write. This route is acceptable under the stated single root writer and sequential effects, with exact post-state receiving; it must not be described as having the same atomic branch lease as `update_ref(expected_sha)`.

Before each effect, freshly verify the intended predecessor branch head and all three stage-appropriate file identities. Explicitly name repository `theislampill/salah_widget` and branch `pro/successor-r003f-20261129`; never use the API's default branch. Freeze other root writes until receiving completes. The workflow replacement must use old blob `a2603ff7b6f6d589748c3ff0e0844e895149e6c8` while the test/document already match their reviewed postimages.

After each effect, receive the returned commit/blob, sole parent, exact changed-path set, modes, full expected tree and actual ref. Stop further effects on any mismatch or unexpected concurrent change. Do not infer success or retry an uncertain write from an error string; receive actual state first. A raced final write may already have published before its postcheck: retain that fact and any run as a new, unaccepted subject instead of claiming tree168 or automatically repairing over other work.

This is an ordinary supported API alternative for the same authorized files. It grants no credential, permission, branch-protection or approval change. A subsequent explicit access/approval denial is not a transport condition this review authorizes bypassing.

## Run and restoration boundary

Only the final Contents commit can become the new activation identity. Verify its sole parent is the received intermediate and its complete tree is exactly168393de. Then receive an actual `Qualification gate` push run with `head_sha` equal to **that returned commit**, correct repository/branch/workflow, and retain run ID/attempt/status. Neither ecb's existence nor a successful Contents response is evidence of dispatch.

Only after that exact run exists may root perform the previously reviewed three-file forward restoration. It must restore only the original CI3 blobs, preserve ancestry and all other source, and return tree d59cce69. Receive its remote tree/parent and the original run's unchanged activation SHA. If the restoration transport also fails, preserve the observed state and receive a new bounded fallback; this report does not approve an unexamined recovery sequence.

All original failures remain. The eventual gate result belongs to the actual activation commit/tree168 and literal received verdict. This review grants no native acceptance, future Moon-ownership qualification, combined-tree qualification or general exemption from rerunning an applicable gate.
