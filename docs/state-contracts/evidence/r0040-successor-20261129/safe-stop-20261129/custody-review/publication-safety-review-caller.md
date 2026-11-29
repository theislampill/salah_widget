# Publication-safety and custody check

**State: FINAL — no publication-sensitive blocker found.**

Direct exact-byte Git publication of the two completed packet directory trees **as evidence** is supported by this bounded content and custody check. Preserve the complete existing packets and their manifests. This is not an execution, source-acceptance, owner-acceptance or lifecycle decision.

## Scope and unchanged custody

Receiver: `/root/review_caller`, continuing reviewer context. Only `hosted-process-3285c0f3/` and `r003f-9ff-receiving/` were inspected. No network, peer code/tests, browser, repository/ref/comment/controller operation, or investigation beyond these directories occurred. Both packet populations and every manifest-listed byte still match their finalized identities; no packet was modified.

| Packet | Files, including its manifest | Logical bytes, including its manifest | Final manifest SHA256 |
| --- | ---: | ---: | --- |
| `hosted-process-3285c0f3` | 48 | 327,603 | `2f34cfc70601dbdde982263d302e18d2a0893d36f0f63a988bd7cea1cf567d09` |
| `r003f-9ff-receiving` | 65 | 1,213,146 | `cf9219677bcbd690dc91a00a88fc7a02e6e3d56f18b0dc80fab0794ceafc7a65` |
| **Combined** | **113** | **1,540,749** | — |

The one binary file is the 30,512-byte original process artifact ZIP. Its CRC checks pass, and all 29 members exactly match the already inspected extracted files. The remaining 112 files are UTF-8 text. No symlinks or unlisted files are present.

## Publication-sensitive material

No private-key material, unmasked credentials, signed download URLs, credential-bearing filenames, or restricted participant material was identified. Checks covered private-key headers, common GitHub/AWS token forms, JWT-like strings, authorization/credential fields, credential-bearing or signed URL parameters, and restriction markers, with review of the flagged contexts.

The hosted job log has three credential-field occurrences at lines 46, 104 and 182. Their values are fully masked; no secret contents are reproduced here. References to signed URLs in the report/transport description state that those URLs were not retained; no signed URL is present in the packet.

Public GitHub API identity metadata, exact source, synthetic process IDs/boot identities/owner text, review records, and historical workspace/interpreter paths are present as intended evidence. The restored R003F paths are recoverable from the already published transcription mappings. These are not classified as credentials or restricted participant records merely because they describe an execution environment. No actual participant media or raw product/media payload appears in this file population.

## Duplicate custody copies

There is no unnecessary duplicate repository checkout, dependency/cache tree, or media subtree to remove. The observed duplication is deliberate and bound by the existing reducers/manifests:

- Process: original ZIP plus its complete extraction; three independently fetched source files duplicate the archive's source subtree (59,087 bytes); first/replay receipts are identical (13,560 bytes each). Seven empty stream files preserve distinct recorded roles.
- R003F: nine published/recovered-original pairs are byte-identical (153,432 bytes for one copy of those nine). The other eleven recovered originals differ only through the declared reversible path substitutions. First/replay receipts are identical (93,998 bytes each). Canonical preimages are distinct source witnesses, not redundant copies of the repaired files.

The replay receipts are computationally reproducible, but they are intentional completed-verification records. Deleting or deduplicating paths would alter the frozen payload and break its existing census/replay expectations. **No deletion, redaction or tree restructuring is recommended for these exact packets.**

## Check limit

This is a bounded inspection of the completed bytes, not a guarantee about unknown secrets outside the packets or a review of a future transformed publication payload. Root retains publication and any separate exact-payload review. The existing source/runtime qualification limits in both reports remain unchanged.
