# R0040 initial supervisor witness — narrow design v2 recheck

**Report state: FINAL**  
**Disposition: PASS**

D1 is resolved at the design level. The supplement explicitly places the bounded lease reader on all required-witness active and cleanup paths and ties witness construction to the exact current parsed/raw sample. No concrete contradiction was found in the added requirements or their relationship to the carried-forward v1 design.

This PASS is limited to the reviewed design clarification. It is not an implementation, test, runtime, acquisition, acceptance, lifecycle, merge, or release verdict.

## Reviewer attestation and exact subjects

| Field | Attestation |
|---|---|
| Reviewer | `/root/review_engineering`, host-designated GPT-6 Astra Pro; no separate runtime identity attestation |
| Context reuse | Yes. This explicitly continues my existing review conversation and my prior D1 design assessment. It is not a fresh review conversation. No authoring role was taken. |
| Other review visibility | No other review reports, agent-list summaries, or author discussions were consulted. The prior report referenced below is my own. |
| V2 design | `/workspace/scratch/03904059ffe0/receiving/supervisor-initial-witness-design-v2.md` |
| V2 bytes / SHA-256 | 7,053 bytes / `0c3caad52931662073a0a0234c5eab7e353f6b3c7ffd8a26398088f9f69071ec` |
| Frozen v1 design SHA-256 | `0dcbcdb8186c1f280081e5f75c7f77eb74ec4920dfd3091031fc220d8c543ccf` |
| Original packet SHA-256 | `b3d8e3bbb96bba90fcb6b99454751786e82a113a01dfcd85505590fd691d07ae` |
| Prior review SHA-256 | `372a2b22b7f4295ce0d4ffcace46259aa87f1ab2761880f3640af32992dfd39d` |
| Canonical source commit / tree | `709914c9a53074b1e23b7346c02be35fdfd493fa` / `5c04e3eeeda68547f7a41abe9c14974bce470327` |
| Canonical supervisor SHA-256 | `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d` |
| Execution boundary | Design comparison and hash checks only. No repository source edits, source tests, process fixtures, browser/server launch, acquisition, GitHub publication, commit or push. Only this separate review report was written. |

Before inspection, I verified the supplied v2 digest, the original packet digest, and the byte count and hash of all six original packet inputs. They remained unchanged. The prior review digest also matches the v2 reference. The canonical repository inputs therefore retain the exact source identities previously checked against commit `709914c9`.

## D1 closure assessment

| D1 requirement | V2 provision | Assessment |
|---|---|---|
| The bounded reader must precede all applicable lease consumption, rather than being an extra later witness check | Required-witness mode is fixed when the tracker is created. Every `read_lease()` on that tracker uses the same descriptor reader, including ordinary ticks, first cleanup census, TERM/KILL ticks, `signal_all()` and final census. | Addresses the earlier active and cleanup access paths. |
| Bind validation and read to the same opened object | Direct open uses `O_RDONLY`, `O_NONBLOCK`, `O_CLOEXEC` and `O_NOFOLLOW`; `fstat` checks the opened descriptor and rejects nonregular objects before reading. The parent path is independently admitted. | Removes the prior path-size/check-then-reopen dependency and explicitly prevents FIFO-open waiting. |
| Bound the actual bytes acquired even if the file grows | Total `os.read` output is capped at 65,536 bytes plus one overflow byte; reading stops at EOF or the cap. Every opened descriptor is closed. | Defines a real byte bound independent of the earlier file size. |
| Parse, hash and retain the same original sample | Parsed value and exact bounded bytes travel together. The witness consumes the successful current active tick's sample without a second path read; the initial lease snapshot is archived before publication. | Eliminates an independent digest/snapshot reopen of the mutable lease path. |
| No stale-sample or legacy fallback | Each tick clears its current candidate. Required-witness reads cannot use the legacy branch; only an explicitly non-witness tracker can reach that branch. | Prevents a failed current read from borrowing an earlier lease or bypassing the bounded reader. |
| Preserve deadline and cleanup behavior on failure | Incomplete non-atomic writes may retry only on later active ticks within the original window. Hard failures remain recorded. Cleanup does not wait for repair or publish an initial witness, and retains invalid/incomplete final evidence as a failure. | Keeps the original start/cutoff and existing descriptor ownership; adds no inner retry budget or grace. |
| Falsify the shared-path behavior | Planned controls cover growth/replacement, short reads and total caps, nonregular inputs, same-byte parse/hash/archive, partial-to-complete reads, active/cleanup routing with a legacy-reader tripwire, and invalid terminal replacement after a valid initial witness. | The proposed controls target D1 rather than only a standalone helper. They still require implementation and execution. |

## Contradiction check

The supplement expressly supersedes only the lease-reading portion of v1 and carries forward the initial-witness schema, retained-role checks, conservative monotonic projection, exclusive publication and terminal identity joins. Its single current parsed/raw pair is compatible with those joins. The immutable initial-lease snapshot remains separate from the rewritten terminal lease, and a genuine `released:true` terminal record is not rejected merely for being terminal.

The direct nonblocking open, fixed byte cap and failure rules do not reset the acquisition clock or add cleanup time to it. They define bounded lease input handling; they do not claim a new hard real-time guarantee for every possible filesystem or scheduler stall.

Legacy compatibility remains an explicit API mode, while required-witness trackers cannot fall back to legacy reads. This is consistent with v1's requirement that a prospective caller-contract route cannot obtain positive acquisition authority through a legacy call or a terminal-only digest.

The plan continues to separate the known post-open FD-lifetime repair from the witness feature and its controls. It also explicitly requires safe distinction between a transferred and unretained descriptor if interrupted during transfer. Source pin updates, registry work and later execution remain assigned to their separate integration boundary.

The supplement's reference to an already executed scratch RED is an author attribution. I did not inspect or rerun that experiment in this narrow recheck, and it is not evidence for this review's PASS. This disposition rests on the design text and its alignment with the exact source seams and D1 requirements.

## Completion boundary

No further design revision is requested for D1. The earlier GAP-REVISE remains the historical disposition of frozen v1; this PASS applies to v2 together with the explicitly carried-forward v1 requirements and the exact source identities above. The bounded reader, positive witness, FD-lifetime repair and integration still require their own implementation review and evidence. No R0040 lifecycle or acceptance obligation is closed here.
