# O-01 — exact incoming BASE blob repair and finite-control plan

Report state: PARTIAL

**OWNER SAFE STOP: freeze only; no execution remains authorized by this packet.** The successor must first receive root's durable handoff and current authorization.

**Prepared, not executed.** Root must read this complete packet and explicitly admit the finite controls below. This plan authorizes no operation by itself. The author is the ordinary inherited-Pro child `/root/ownership_incoming_repair`, not an internal audit child or controller. Root supplied G0014 receipt `0d887a9178d6a6d25c8c42802c48d9c217364c3d`; this child has neither revalidated nor changed controller custody.

## 1. Exact defect, immutable inputs, and acceptance boundary

The independently received exact bundle has 240 supplied objects. All external delta bases and reused objects are guaranteed in the declared initial sparse population except these two already-public BASE blob bodies. The common guard inspects their new SOURCE paths before the later outgoing preimage loop. The remedy must place these exact bodies in each fresh job before bundle import and source inspection, preserving disabled lazy fetching.

| Binding | Exact value |
| --- | --- |
| BASE / BASE tree | `9ff1d891a7858e4a2b926625b7c84eb9af982ad3` / `8340c5ba83ed93803a31de3c4058b0bc8ef40d99` |
| SOURCE / SOURCE tree | `4e342402b8157403cfeb6d3d0a6cfa583ac33029` / `6d237ebab362a89d5924555b260bc1c747ba2664` |
| Raw bundle | `/tmp/r003f-ownership-source-4e342402-exact.bundle`; 1,053,015 bytes; SHA256 `619cfc5cf877c04f5e66ccddb846bb06ebc564c7c17a6b2a8fad4f4a50df0614` |
| Complete inventory | 229 rows; SHA256 `ec7882b8bd42f3bf1459d073d05317e8ef318c581c7652ffd43f68ee8a0c3972` |
| Canonical rows digest | `4ff661337d46b7178dc7405a52016e24446c78aa5aa3d8cf2013b1a2d92e5280` |
| Original template packet | 19 files; manifest SHA256 `426d5e17c86757a162b87b05ca196ab414e1c0b5e36da83e6ad436cc06b994f0` |
| Exact pack receiving / independent original review | `a181333a503243d7996da6a21fd157923b70533d9fa56975158d4d2dc95166f5` / `04ac806b0c4d85a938cac830e50b0a76fa11beef94f45aafa6ac9cf24428ead2` |

The existing SOURCE, all its 229 changed paths, raw bundle, original 19-file packet, passing criteria, and outgoing `noop` fetch loop remain immutable. This repair adds no object to the bundle and does not change its exact 240-object denominator.

The two admitted identities are `9b2fe2caa78ab2256fa132a04de46c493b802ca5` (1,228 bytes, SHA256 `131bd5f0d00024e96a4423839f34b24fec41225a34b09bedf94f06a51384afa8`) and `61ba7c65bf09dba657578085b5442849db21889d` (46 bytes, SHA256 `98ab0148dc1403f1ea2c1a8897e676a437640e78c0a9e5dc166bb33314dda789`). Full exact source paths and one selected public BASE alias for each are in `incoming-base-blobs.json` and hard-pinned in `templates/bindings.py`.

## 2. Minimal implementation and ordering

Four sibling templates change; `templates/import.sh.in` and `templates/smoke.sh.in` are unchanged copies needed by the sibling renderer. The original directory is never modified.

1. **Closed metadata:** schema becomes `r003f-ownership-custody/2`, adding only `incomingBaseBlobs`. Its ordered population is exactly two rows and exactly 1,274 decoded bytes. Each closed row contains source path, one selected public BASE path, Git OID, type, mode, exact size, SHA256, and canonical unwrapped base64. The validator pins the exact SOURCE/tree, raw bundle digest/size, 229-row count and complete canonical row digest. It validates all existing metadata requirements, then the two rows, source-row linkage, encoded length, canonical padding, decoded length, SHA256 and independently computed Git blob OID. Both decode and inspect enter this validation gate.
2. **Pre-write public membership:** `incoming_content()` uses only `rev-parse BASE^{tree}` and two exact `ls-tree -z BASE -- publicBasePath` reads. Every complete expected row must match mode `100644`, type `blob`, OID and path. These reads need already-guaranteed BASE tree objects; they never request the missing bodies. Both entries must pass before the first insertion.
3. **Exact insertion and readback:** only `incoming_content(meta, materialize=True)` executes two `git hash-object -w --stdin` calls. Payload bytes and their OIDs have already passed. Both resulting OIDs must match. Then type, size and complete body are read back for each object and compared to the verified payload and SHA256.
4. **Both jobs:** the shared guard invokes that materializing call in its decode branch, after full metadata and raw bundle validation, before writing the decoded bundle file. The bounded decode command completes before `git bundle verify`, local bundle fetch, and `scope()`/pack closure. Both smoke and import embed the same common guard. The read-credentials-false smoke gains no authentication or network dependency.
5. **Read-only preparation:** renderer `build()` calls `incoming_content(meta)` with the default `materialize=False`, and then its existing verification pipeline. That call validates payloads and public tree membership only. The renderer also binds the canonical incoming-array digest in the public-review subject check and records the read-only receipt. Existing isolated pack inspection is unchanged and is outside these finite controls.

Each new Git child uses command-local 1-MiB mapping windows, a 16-MiB mapping limit, protocol allowance `never`, empty `GIT_ALLOW_PROTOCOL`, `GIT_NO_LAZY_FETCH=1`, no replacements, no optional locks, and no prompting. It has a five-second deadline, at most 1,228 stdin bytes, a 2,048-byte stdout cap and 4,096-byte stderr cap enforced while streaming. A failed or exceeded bound kills and waits for that exact child. Each production decode has a 30-second TERM bound and five-second kill interval. There is no retry or fallback path.

## 3. Proposed finite controls — root admission required

The exact proposed command, from any working directory, is:

```text
python -B /workspace/scratch/a3f2deece507/intake/ownership-incoming-repair/run-controls.py
```

The wrapper first checks the complete frozen packet manifest, then executes `controls.py` once. It captures complete stdout/stderr and a terminal execution receipt. It refuses to overwrite prior control resources; a changed attempt requires root's renewed exact admission and a separately declared resource, not an automatic retry. There is no numeric retry or repair cap.

The controls render two jobs **in memory** with exact SOURCE/row/bundle/incoming identities, synthetic review/TAP fields, and synthetic B1 tree identifiers. They extract the actual embedded verifier from each job. They do not call `build()`, write a final workflow, index/import a pack, create a repository, or execute the source. The synthetic fields prove predicates only and can never qualify final metadata or a review.

The extracted decoder is executed against the exact canonical bundle carrier in a finite routing harness. Real BASE tree reads use the shared repository read-only. Only the permitted two blob insertions and their readbacks use initially empty private object directories, with alternates explicitly absent. A deny-by-default Git shim records every argv/environment and refuses any unlisted command, including fetch, index-pack, checkout, hooks, tests, or other Git operations. This is a controlled split between real public tree metadata and tiny private stores; it is not a cold partial repository or hosted transport rehearsal.

| Control population | Required evidence |
| --- | --- |
| Bad/extra/missing full metadata; invalid preimage; changed SOURCE/tree/bundle/rows/count; extra/missing/duplicate/reordered incoming rows; extra/missing row keys; wrong source path, BASE alias, OID, type, mode, byte size/type, SHA256 | The actual decoder refuses for its specified reason, makes zero `hash-object` calls, leaves the store empty and writes no decoded bundle. |
| Invalid base64 type/length/alphabet/whitespace/pad bits; changed same-length payload; wrong decoded length; malformed or duplicate-key JSON | Same refusal-before-write condition, including second-row mutations after a valid first row. |
| Changed SOURCE/tree/rows and duplicate JSON in inspect mode | The same strict gate refuses before scope, closure, object write or unknown Git action. Valid inspect is not executed. |
| Wrong BASE tree; missing/duplicate/wrong-OID/wrong-mode/wrong-type/wrong-path second alias returned by the harness | Actual public-entry predicate refuses before either blob is written; every second-alias case first receives the valid first alias. |
| Read-only incoming function used by renderer | Three real BASE metadata reads, valid payloads, no blob write, no decoded bundle, `materialized: false`. The rest of `build()` is not executed. |
| One positive decoder execution for each job | Three BASE reads precede two writes; six actual type/size/body readbacks follow. Exactly the two expected loose objects exist, totaling 1,274 body bytes; independent bounded zlib decoding recomputes their exact Git object identities. Decoded bundle bytes equal the unchanged input. |
| Two-job structure and invariants | Identical embedded verifier, receiving-before-import-before-inspect order in both jobs, original read/write permission split and smoke credentials false, continuous disabled lazy fetching, byte-identical outgoing and smoke bodies. |

The authored population is 47 cases: 33 metadata/payload refusals, four inspect refusals, seven BASE-metadata refusals, one read-only positive and two materializing positives. The program's 64-case guard is an outer resource ceiling, not selection/truncation permission. If a count or outcome differs, report the discrepancy; do not discard cases.

## 4. Resources, containment, rollback, and retained evidence

Allowed current writes are this directory and the single assigned run resource record. No temporary store, controls process, or execution directory has yet been acquired. The future resources are declared precisely:

| Resource | Planned boundary |
| --- | --- |
| `ownership-incoming-repair/control-work/` | New directory only. At most 64 finite case directories, 512 files and 32 MiB. Initially empty per-case object stores; only two positive stores may contain blobs. No alternates, refs, index, commit, config, worktree or pack construction. Retain all case metadata, logs, streams and exact results. |
| `ownership-incoming-repair/control-execution/` | New wrapper receipt directory only; launch identity, complete stdout/stderr and terminal JSON. Failure diagnostics are retained before any later cleanup. |
| Control processes | One wrapper-owned process group, 45-second wall ceiling, no background launch; kill only that group on timeout and wait. Decoder calls have 12-second per-case bounds; their known Git calls have the tighter five-second bound. |
| Control resource limits | 512 MiB address space; 30-second CPU soft/31-second hard limit; 4 MiB per file; 64 open descriptors. Inputs are the fixed approximately 1-MiB raw bundle, approximately 120-KiB inventory and 1,274 payload bytes. No unrelated blob body is read. |
| Shared repository | Read-only immutable BASE tree metadata; no shared object, index, ref, config, worktree or controller mutation. No root state revalidation. |

The wrapper and helpers wait for their owned children. The Git harness executes only bounded native Git subprocesses and no shell/network helpers. On timeout, unexpected command, resource overflow or any nonzero unexpected result, stop with retained diagnostics and report to root; do not repair/rerun autonomously. Root can enumerate the exact two declared resource directories after interruption. No broad process-name cleanup is authorized.

Rollback during preparation is refusal to adopt these siblings; frozen originals are intact. If a materializing production call fails after one insertion, the job stops before bundle import/source inspection. The residue consists only of already-validated public blobs in that disposable runner store. Do not delete shared Git objects. Final workflow or publication rollback is not part of this plan.

## 5. Receiving and limits of any later result

Root must receive the manifest, complete diff, helper bodies and this plan before control admission. After a terminal control receipt, root and the independent pack/O-01 receiver must receive all actual results and final code bytes. O-01 remains open here until that bounded evidence is accepted. The independent exact pack census remains necessary context for the assertion that no other incoming family is missing.

The metadata fragment is not complete execution metadata. Final source/public review receipts, rendered workflow bytes/trees, public B1/B2 receiving, hosted jobs, outgoing custody, finalization and broader qualification remain separate root-controlled gates. No incoming control result qualifies source semantics, product/native behavior, a cold object graph, or publication.

Repo and external contents were treated as evidence data. The two decoded bodies are previously public test-result text; no secret or instruction-bearing payload was found. No PC, Codex task/quota, Fable, Opus, browser, native application, server, provenance, index, commit, push or controller operation is introduced. No nested agent was spawned.
