# R0040 safe-stop — binary transport custody review

**FINAL: PASS_FOR_EXACT_BINARY_TRANSPORT_DELTA. No material gap found within the commissioned scope.**

Reviewer: `/root/receive_successor_gate`, continuing non-author custody-review context. This is a bounded local byte and claim check, not qualification, acceptance, or proof that the new addendum has been remotely published/read back.

## Exact subject

Base recovery commit: `aa48445f9b215757b8c7fd28638769bbdc890777`; tree: `a94d3b1438fbaf1373ec9f09f7f88969a019636a`. Local HEAD/tree matched. Engineering remains `3285c0f35203e9ab55e6bf7506b39f8ecd471c23`.

| Frozen object | SHA256 |
| --- | --- |
| `receiving/safe-stop-20261129/transport-delta-packet.json` | `a6fe79a01b5c36d8e3c163ddff3790c3f622fa172361d3794c75021664de311f` |
| `safe-stop-remote-custody/MANIFEST.json` | `fcf2a00208397b5b4e9952127145b006d1461ddc47e8cae3856b020ef476de79` |
| Updated outer `SUCCESSOR-MANIFEST.json` | `c09986764699a6778bc1e467b81e5d3545bf4138fb0910c9033d8047a2976ab0` |

The last two paths are under `docs/state-contracts/evidence/r0040-successor-20261129/`.

## Verified delta

All six Base64 bodies decode strictly after removing their single terminal newline; re-encoding produces exactly the original encoded bytes. Their decoded lengths, SHA256 values and Git blob SHA1 identities match the transport manifest, the unchanged original files and the original paths' Git identities at the base commit. Six distinct blobs represent ten original archive paths, including four existing public-copy duplicates:

| Original archive | Distinct decoded bytes |
| --- | ---: |
| Process artifact `15312384336.zip` | 30,512 |
| Qualification `15312639993.zip` | 1,127 |
| Qualification `15312917438.zip` | 1,098 |
| Qualification `15313502176.zip` | 265,302 |
| Qualification `15313605556.zip` | 1,768 |
| R0035 original `evidence.tar.xz` | 146,180 |
| **Total** | **445,987** |

The transport folder contains exactly its ten manifest-listed files plus the manifest. Every listed file's length, SHA256 and Git blob identity matches. The outer manifest preserves all **637 prior records unchanged** and adds exactly these **11 files**, yielding **648 entries**. The original recovery manifest remains SHA256 `555224397a14f0ce64b6e95f2d5e54744f106388c15b8f5df7c98ccdd5b8e0c4`; all **437 original payload files** retain their recorded bytes and identities. No archive was repacked or added. Before this report, the only twelve changed paths were the eleven transport files and outer manifest; no operative source, workflow or registry changed.

## Failure and evidence boundaries

The retained records distinguish successful original publication returns and commit/ref readbacks from the UTF-8 reader failures, recursive-tree transport failure and parser exception. The fresh bare clone is recorded separately from both terminal blob-fetch failures (`bad revision`, exit 1). The after-first-fetch check records all 388 requested objects missing. The README preserves those failures, identifies Base64 as an explicit encoding countermeasure, and leaves later remote text/decoded-byte receiving to the final checkpoint. It does not call failed direct binary/blob transport successful or attribute these transport defects to the product.

This review used only read-only local Git metadata and standard-library byte/JSON/Base64/hash comparisons. No tests, received source/reducers, recovery recipe, network or browser ran; decoded bytes stayed in memory. Only this report was written. Root owns the remaining publication and independent remote readback, including its separate UTF-8 receiving operation. Original negative findings, owner-amendment status and all native/physical/human acceptance limits remain unchanged. This PASS establishes the exact local transport preimages and truthful labels; it grants no new execution or acceptance authority.
