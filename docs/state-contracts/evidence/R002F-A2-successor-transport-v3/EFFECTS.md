# V3 static effect assessment at the exact successor base

**Scope:** source inspection for three prospective push events. This document records eligibility and mechanism effects; it does not claim that a workflow has run or authorize a production payload.

Base commit: `edcbfec0b6d077f376367290a044f257f2688871`.

Base tree: `76f8374ebe80ce3fd62574f9104215ba03fa6c1a`.

Literal destination: `refs/heads/pro/successor-r002f-a2-20261129` in `theislampill/salah_widget`.

The 36 exact base workflow sources are retained in `inputs/workflows/`, with path/byte/SHA-256/event/permission bindings in `evidence/workflow-effects.json`. The expected product delta remains constrained by `product_path()` and by the later separately reviewed exact path list. No product path in this mechanism may change `.github`.

## Three-event matrix

`B` is the exact fixed base above. `S`, `I` and `F` are **future observed identities**, not proposed SHA values. `D` is the later actual reviewed complete product delta.

| Event | Required ancestry and path difference | Qualification workflow | New transport workflow |
|---|---|---|---|
| Connector bootstrap | `S` is a sole child of `B`; exactly four carrier additions | Eligible: literal branch match, no path filter | Eligible only if `event.before == B`, attempt 1, exact branch/repository/path and pinned verifier/manifest |
| Hosted intermediate | `I` is a sole child of `S`; exact `D`; all four carriers remain unchanged | Eligible under its declared push rules | Ineligible: `D` contains no workflow path and prior head is `S`, not `B` |
| Connector finalization | `F` is a sole child of observed `I`; exactly four carrier deletions; tree equals reviewed target | Eligible under its declared push rules | Absent from resulting tree; even considering its prior definition, `event.before == I` fails the `B` guard |

The hosted job's checkout token may affect actual downstream event creation, but no suppression assumption is used in this matrix. Receive actual run identities and terminal outcomes independently. Do not cite green/absent checks as substitutes for the exact content and ref readbacks.

## Existing workflow population

| Classification at each specified push | Count | Evidence |
|---|---:|---|
| Eligible | 1 | `qualification.yml` explicitly lists the successor and has no path condition |
| Branch excluded | 32 | Each exact branch differs, or each wildcard prefix is in a disjoint branch namespace |
| No push event | 2 | `r0017-pages-payload.yml` declares pull_request/main; `r0017-windows-qualification.yml` declares workflow_dispatch |
| Path excluded | 1 | `installer-preview-docs.yml` watches five literal files that intersect neither the carriers nor any admitted product path |

The broad docs-preview workflow watches `.github/workflows/installer-preview-docs.yml`, `tools/qualification/installer_preview_docs.cjs`, `README.md`, `src/native/builder.html` and `src/native/config.js`. The verifier rejects all five as product changes, and none is a carrier. Therefore its exclusion does not depend on guessing which later eligible docs/evidence paths are used.

The existing `qualification.yml` is SHA-256 **`c5d000ce9c8a5b0440162f3fbce33fe09301ad5f3b1621f8938cdc585fb3aea8`**. Its current presence is the material difference from the old transport effect packet, where the successor was not yet listed. The old “none eligible” conclusion is retained on its old source and must not be applied to this base.

## Permitted automatic work exposed by qualification

The workflow has `contents: read`, no conditional job suppression, and `persist-credentials: false` on each checkout. Its four jobs are:

- `parity`: build the exact checked-out source twice and require a clean generated tree.
- `suites`: install the two hash-locked scientific dependencies and run the registered source population with the exact ledger and historical-object precondition.
- `v1`: verify the frozen compatibility population and its negative control.
- `pins`: check documentation/installer pin coherence.

All retain receipt artifacts. The workflow uses pinned checkout/setup/upload actions and repository qualification commands; it declares no push, deployment, PC, Codex quota, Fable or Opus action. It does execute repository code, including later changed source/tests, so review of the actual candidate and those tests remains necessary before publishing that payload. This static mechanism report cannot certify unpublished test bodies.

The separate transport job retains `contents: write` for its one guarded normal ref update. Its action pin, checkout depth, timeout and verifier algorithm are unchanged from v2. It does not execute the candidate product, builders or tests, does not dispatch another workflow, and does not edit workflow bytes on the hosted side. The connector creates and later removes the four transport files; the helper preserves the entire bootstrap workflow subtree.

## External and non-push boundaries

Before a real bootstrap, recheck the literal remote ref, actual workflow-file rights, branch policy and runner state. No such capability is inferred from these files. Each uncertain or refused operation requires observation and reconciliation rather than replay or force.

The repository also contains pull-request/main and page-build event declarations. This assessment does not invent absence of PR synchronization or page-build events: the later external preflight must reconcile whether any applies to the actual publication. The three proposed branch updates do not themselves change main, Pages settings or PR base metadata. Current user prohibitions and the separate exact-payload effect review remain binding.

No actual target tree, changed-path list, pack, hosted run, remote update, product qualification or lifecycle receipt is supplied here.
