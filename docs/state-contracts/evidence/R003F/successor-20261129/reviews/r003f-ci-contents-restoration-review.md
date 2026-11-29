# R003F CI Contents restoration — independent static review

**PASS for the exact three sequential forward Contents commits below, with the stated file-guard limitation and mandatory receiving.** Reviewer: `/root/protocol_revision_review`. This is a new, bounded restoration transport review; it does not broaden the previous activation review or certify a hosted outcome.

## Received activation and run

Fresh independent GitHub REST reads confirm the successor ref is `1b985855c5d4b770c1b74b935610be836e103ac8`, with tree `168393de005b7c43d118c77059bda394a25326c9` and sole parent `83d943e0c299ae664f07a63963a8c2c7306f3f9d`. Independent parent reads confirm the complete activation ancestry:

`42d87b8e7d26aad9e4eb7ab9eb20212c385fb44e` → `9e4ca5695847684cbfa681cfdacc2df8de19aabe` → `83d943e0c299ae664f07a63963a8c2c7306f3f9d` → `1b985855c5d4b770c1b74b935610be836e103ac8`.

The required actual-run prerequisite is satisfied by [run 46257762450](https://github.com/theislampill/salah_widget/actions/runs/46257762450), attempt 1: name `Qualification gate`, workflow ID `417211232`, path `.github/workflows/qualification.yml`, event `push`, repository `theislampill/salah_widget`, branch `pro/successor-r003f-20261129`, head SHA `1b985855c5d4b770c1b74b935610be836e103ac8`, head tree `168393de005b7c43d118c77059bda394a25326c9`. Its observed status is `in_progress`, conclusion null. This proves receipt of the exact run, not successful qualification.

The source identities remain bound to manifest `ci3-contents-fallback.json`, SHA-256 `d98981983a966eee619edc1e9399d44552a29127528154b70204766c34e8ecf4`, original milestone review `a124810e21ef97ab30c156fbb9ddacec2b4f981c18db99b573c456ab49b747af`, and activation fallback review `e80547796330102ca65999073bd29aded21ddff17c7a05ffc804a85d67f96232`. Those reports are unchanged.

## Exact restoration sequence

Each row is one new forward commit on the explicitly named successor branch. The first commit's sole parent must be the received activation SHA; each later commit's sole parent must be the verified returned commit from the preceding row. No historical commit or protected baseline branch is rewritten.

| Order and only changed path | Contents current-file guard | Exact restored Git blob | Required complete tree |
| --- | --- | --- | --- |
| 1. `.github/workflows/qualification.yml` | `c51feb95223ec3c2fd863fdfa03c1d6e31f532bd` | `a2603ff7b6f6d589748c3ff0e0844e895149e6c8` | `4652bc0f50ad40709bef37a0e6b19aa7c5e30bdb` |
| 2. `docs/state-contracts/R002A.md` | `62ad58c79a04e54bce3a4f3ad7c8347b982452d5` | `b356285f3395317416701a4dd11344ac37c71f58` | `75f884a6fef7f7cee9e757c6d7ba103614bde58a` |
| 3. `tests/test_r002a_qualification.py` | `e628ce7aaa16b9fdb3f21d631ff4ad74e9f078d7` | `3f0819d4cd9267c6c2e7ff634ca00177a80bb76a` | `d59cce690e70761fbcd64e3a8a47b15bcd56d5b2` |

The restored file SHA-256 values, in row order, are `c967d9f04203f0c19d13e7ca50cba9a31f840b4882e139c68780eafb5d1dedad`, `4101048780e2afc4c48b41cb2d74e2ed7f07581d7ef367fd36ed4c6e97fbb518`, and `d4e68438abcb64fc6a549312aa7f57ad644c59c0253574afef779a5215a5e617`.

This review reuses the earlier independent reconstruction of all 18,312 leaf entries, since the exact four trees and six file blobs are unchanged. New read-only `git diff-tree` checks confirm each reverse edge changes exactly its listed path, preserves mode `100644`, and reaches the listed tree. No source tests were repeated. These are the already-reviewed original bytes; the final engineering tree equals the published source tree exactly.

## Why workflow-first is the correct reverse order

Fresh reads of the activation and original workflow blobs reconfirm that their sole behavioral difference is inclusion of this successor branch in the push filter. Restoring that workflow first removes this branch from subsequent push admission while preserving the workflow, main/original-completion triggers, dispatch, jobs, permissions, ledger and scientific criteria. The two transitional support-file states are not independent qualification subjects. PR 169 targets the successor integration branch, outside this workflow's PR filter for `main`.

The activation workflow binds push `GATE_SHA` to `github.sha`; all four jobs explicitly check out that SHA. Its concurrency group includes the push SHA and `cancel-in-progress` is false for pushes. Consequently these forward branch changes do not alter the existing run's source identity or request cancellation of that run. This is a source-level inference, supported by GitHub's [push-event](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#push), [context](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#github-context), and [concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency) contracts. Root must still receive actual post-restoration run state and any extra runs before making execution claims.

## Preconditions, transport limitation and postchecks

Contents guards the replaced file blob, not the complete branch head. Fresh reads cannot prevent an external writer racing between check and effect. This PASS therefore depends on the stated single root writer, serial effects, and exact post-state receiving; it does not grant an atomic whole-branch lease. GitHub documents the blob SHA, branch and serial-operation semantics in its [Contents API](https://docs.github.com/en/rest/repos/contents?apiVersion=2022-11-28#create-or-update-file-contents).

Before each effect, freshly verify the intended predecessor head and all three stage-appropriate file identities. Supply exact original UTF-8 content through the supported tool, the row's current blob guard, repository `theislampill/salah_widget`, and explicit branch `pro/successor-r003f-20261129`. Freeze other root writes through receiving. After every effect, verify the returned commit/blob, actual ref, sole parent, one-path delta, unchanged modes and full expected tree. Any mismatch or unexpected writer stops further effects and requires receiving the actual intervening state. An uncertain tool result must be resolved by reads before any retry. A raced write may already have occurred; preserve it honestly rather than treating the postcheck as prevention or overwriting other work.

Root reports three prior Git Data ref transport failures, including the two-file intermediate, with unchanged ref and no runs at those failed objects. These observations support choosing the already-supported Contents transport directly; no fourth failing ref attempt is necessary. This is not a permission, approval or access-control bypass. The failed activation object `ecb5531c45fd5d27e49e3aba7309003813cc034d` and failed intermediate identified by root as `13a161…` retain their original unpublished/no-received-run dispositions. No failed attempt is relabelled as this activation or restoration.

After the final restoration, receive its tree as exactly `d59cce690e70761fbcd64e3a8a47b15bcd56d5b2` and retain all three new commit identities and full forward ancestry. Re-read run `46257762450` and verify its head remains the activation SHA. Let it reach its actual terminal verdict and retain failures, incomplete outcomes and artifacts. No cancellation, workflow disablement, settings change, ledger change or criterion change is included.

## Acceptance boundary

**The hosted result belongs to activation commit `1b985855c5d4b770c1b74b935610be836e103ac8` and tree `168393de005b7c43d118c77059bda394a25326c9`, not the later restored head.** The restoration establishes source-tree equality only. Future Moon ownership changes, combined trees, native qualification and owner evidence retain their separate applicable gates. Reviewer performed read-only GitHub/source inspection and wrote only this intake report; no repository/app mutation or test execution occurred.
