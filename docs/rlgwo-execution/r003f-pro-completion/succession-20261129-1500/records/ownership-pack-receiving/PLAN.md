# Exact ownership pack inspection plan

State: PREPARED — not yet bound or executed.

## Purpose and authority

Answer O-01 and receive the exact raw pack's resources and object closure using
local read-only object inspection. This plan does not authorize candidate code,
Git object/index/ref/config mutation, a real diagnostic repository, network,
publication, hosted execution, or changes to the custody templates. Any further
rehearsal requires a separately admitted exact plan.

Root's dispatch is the authority for preparation only. Execution starts only
after root supplies and admits the exact SOURCE/tree, bundle bytes/SHA256, row
inventory bytes/SHA256, and the helper's final bytes/SHA256. The report binds
the final rendered workflow later by an acyclic external receiving statement;
it must not create a review/workflow digest cycle.

## Read-only algorithm

1. Require exact non-placeholder SHA values, sole BASE parent, source/tree,
   unchanged `.github`, bundle v2 header/head/prerequisite, raw length/SHA256,
   PACK header and checksum. Receive the complete exact inventory, not a subset.
2. Recompute exact source-minus-BASE reachability and object type/size population
   using existing local immutable Git objects. Reject missing objects without
   fetching. Compare the raw diff and every postimage with the inventory. Record
   canonical row/path/preimage digests.
3. Before any index/fetch, parse every pack entry and compressed stream with
   65,536-byte output chunks, exact declared lengths, finite varints, and all
   pack bytes consumed. Full object OIDs are computed from their bytes. Delta
   base/result lengths and every copy/literal instruction are checked.
4. Reconstruct each delta's Git object hash in bounded chunks, using a local
   base whose type/size and Git OID are checked. In-pack source bases may be read
   as an immutable comparison oracle, but every such OID must also be supplied
   by the raw pack and the resulting dependency graph must be acyclic. This is
   mathematical raw-pack reconstruction, not a claimed cold Git import.
5. Require every reconstructed object OID exactly once, with set equality to
   SOURCE-minus-BASE closure. Every external base must be the exact BASE commit
   or an object in the complete current BASE tree; public ancestor reachability
   alone does not satisfy the template's external-base rule.
6. Map each external base and each source tree/postimage omitted from the pack
   to the initial depth-3, `blob:none`, non-cone sparse population. BASE trees and
   BASE commit are available from the filtered BASE/B1/B2 graph. A BASE blob is
   guaranteed only when at least one unchanged BASE path with that same OID is
   sparse-included. All other dependencies are explicit unavailable/unproven
   rows. Include historical BASE-reachable objects absent from BASE's current
   snapshot, and include empty-file same-OID aliases.
7. Bind this deterministic availability result to the exact pack, inventory,
   checkout patterns and frozen guard/import templates. Final workflow review
   must confirm those checkout settings/topology and the ordering remain exact.
   The outgoing preimage receipt is a separate later-stage obligation.

No `index-pack`, bundle fetch, checkout, worktree, update-index, update-ref,
hash-object write, config write, or diagnostic `git init` occurs. This helper
does not import the candidate or invoke `verify.py:closure()`, which indexes.

## Finite ceilings

The run binding may lower these ceilings; increasing them needs a revised plan.

| Resource | Ceiling |
| --- | ---: |
| Raw bundle | 8 MiB |
| Inventory JSON | 2 MiB |
| Changed rows | 256 |
| Supplied pack objects | 1,024 |
| One reconstructed result / locally read base | 128 MiB |
| All reconstructed result bytes | 256 MiB |
| One inflated representation | min(128 MiB, 8 × largest result + 20) |
| Aggregate inflated representations | min(256 MiB, 8 × total result + 20 × count) |
| Total local base bytes read for delta reconstruction | 512 MiB |
| Metadata output from one Git read | 16 MiB |
| Git stderr | 64 KiB |
| Inflate/hash/copy chunk | 65,536 bytes |
| Delta dependency depth | 50 |
| Process address space | 768 MiB |
| CPU time | 45 seconds |
| Wall deadline / outer command | 50 / 55 seconds |
| One Git child | remaining deadline, at most 15 seconds |

Exact object count/sum/max and actual resource consumption are recorded. The
source inventory is an identity oracle, never a reason to decompress beyond
the declared/hard bound. An exceeded bound is a truthful refusal requiring root
disposition, not permission to silently increase a limit or select a subset.

## Evidence and terminal behavior

Record the exact command, started/finished UTC, exit, stdout/stderr, helper hash,
binding hash, result file hash, all input before/after identities, and resource
limits. Partial/failure evidence remains retained. A source-only or pack-only
PASS does not authorize publication or qualify browser/native behavior.

No real partial-object rehearsal is currently proposed for execution. If exact
availability cannot be established, return its missing object family and the
smallest separately admissible discriminator to root. Do not broaden fetching
or invoke old historical cold helpers.
