# Independent source review — canonical initial supervisor witness

**Report state: FINAL**  
**Disposition: GAP-REVISE**  
**Reviewer: `/root/review_engineering` — GPT-6 Astra Pro, non-author engineering reviewer**

One source-level finding remains: required-witness mode can report `cleanTerminal: true` after the original witness file has changed or the captured initial lease file has disappeared. The supplied controls pass, and independent controls support the descriptor transfer repair, required-mode reader routing, role refusal, and bounded legacy compatibility. The disposition concerns the packet's source and deterministic controls only.

## Reviewer attestation and authority

- This is the same continued reviewer context used for the earlier capture and supervisor-design reviews. Context reuse: **yes**. This is not a fresh-conversation review.
- Candidate implementation authorship: **none**. I wrote the independent probe and this report only; I did not edit repository source, tests, registration, or the supplied packet.
- Other reviewer visibility or consultation for this assessment: **none**. I did not read another reviewer's report, an author implementation report, agent-list summaries, or author discussions. The frozen design documents were reviewed as the specification.
- Base commit: `709914c9a53074b1e23b7346c02be35fdfd493fa`.
- Packet: `/workspace/scratch/03904059ffe0/receiving/supervisor-implementation/review-packet.json`.
- Packet SHA-256: `9d3d9e3caa5348661b7175672ba1459d468a92e866e8f45e1b49684d23f04d56`.
- I verified the packet digest and every listed byte count and digest before testing, then reverified all eight inputs at completion. The three baseline snapshots also matched their declared Git objects byte for byte. The candidate was copied without modification into the reviewer scratch directory before executing controls.
- No real supervised child, browser, socket, PID-fd signal, acquisition, Actions run, or publication occurred. Process enumeration, spawning, reaping, signaling, role links, readiness, and clocks were mocked. Temporary regular files and the supplied FIFO refusal control exercised filesystem behavior. Importing the supervisor launched nothing.
- This report does not establish runtime qualification, product success, human/native/physical evidence, readiness, acceptance, lifecycle state, or closure. Root's pin/metadata integration and the independently changing caller contract are outside this packet. Only its frozen baseline CJS snapshots were consulted.

## Verified inputs

Paths are relative to `/workspace/scratch/03904059ffe0` in this table.

| Input | Bytes | SHA-256 |
| --- | ---: | --- |
| `salah_widget/tools/qa/r0040/capability/pidfd-supervisor.py` | 34684 | `39b5aa64c90eadf7637092292c618216ed8243bfbfa62a27815e458223c66920` |
| `salah_widget/tools/qa/r0040/capability/test_pidfd_retention_unit.py` | 21784 | `e71f6cd91c2d36f724cd1107df9cc4a6d3ad2ccb054722faea1191b2340fc31d` |
| `receiving/supervisor-initial-witness-design.md` | 19457 | `0dcbcdb8186c1f280081e5f75c7f77eb74ec4920dfd3091031fc220d8c543ccf` |
| `receiving/supervisor-initial-witness-design-v2.md` | 7053 | `0c3caad52931662073a0a0234c5eab7e353f6b3c7ffd8a26398088f9f69071ec` |
| `receiving/supervisor-implementation/baseline-supervisor.py` | 16633 | `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d` |
| `receiving/supervisor-implementation/baseline-caller-contract.cjs` | 32054 | `d8190b1e7bade2138cd815ec2948bedace64f90460e8c8be49eaecc5aa3f4637` |
| `receiving/supervisor-implementation/baseline-capability-smoke.cjs` | 9670 | `f64d654c76f53b687c269726d4ce651d39a343faf1f7a562c68bb371bb504d4b` |
| `receiving/supervisor-implementation/source-review.diff` | 28245 | `614456ce628fddc1b2339222f71a7e0988499bc6919ff6a580d61172d8037cae` |

The independently checked base snapshots are the source paths and commit declared in the packet. The current root-owned caller-contract bytes are not an input to this disposition.

## S1 — required-mode terminal success does not verify original file custody

**Priority: P1. Category: source / producer evidence integrity.**

### Observed behavior and source location

In the candidate `pidfd-supervisor.py`, publication creates a complete captured lease and witness, then stores only the witness file descriptor object (`path`, byte count, digest) in `report['initialWitness']` (lines 493–519). The required-mode terminal branch checks that this in-memory object is non-null and that the separately read final lease is released (lines 677–681). It does not re-open and compare the published witness or its captured initial lease. `cleanTerminal` therefore becomes true when process cleanup and the final mutable lease succeed, even though the original file custody no longer matches the report (lines 693–698).

Two independent full-`supervise` probes demonstrate the issue against the exact candidate. Both begin with an intact, successful initial publication. The fault is placed after the simulated active attempt ends and before its cleanup/final censuses. The driver then returns zero, both owned roles are absent, the separate mutable terminal lease is valid and released, and both synthetic retained handles are closed exactly once.

| Fault after publication | Actual result |
| --- | --- |
| Replace `initial-witness.json` with different complete regular-file bytes | `cleanTerminal: true`, `failures: []`; the report still carries the digest of the original witness, which does not match the final path bytes. |
| Remove `initial-lease.json` while keeping the witness and final released lease intact | `cleanTerminal: true`, `failures: []`; the witness's original captured-lease path no longer exists. |

These are two discriminators for the same missing terminal custody check, not two unrelated findings. The intact positive counterpart passes, so the probes discriminate file damage from ordinary successful completion.

### Governing contract and consequence

The frozen v1 design's “Timing and evidence custody” section, lines 132–144, requires immutable additive output, a terminal link to the exact initial witness, retention of the original justifying snapshot after later failure, and no clean required-witness acquisition when the witness is absent or integrity fails. The v2 supplement carries that publication/terminal contract forward and requires exact archived initial bytes to remain distinct from the mutable terminal lease (lines 3–6 and 39–46).

The implementation verifies complete-file publication and retains the original digest, but it does not establish that those original artifacts remain available at the terminal paths it reports. A caller inspecting terminal success and those paths can therefore receive a clean producer result with missing or conflicting receipt bytes.

This finding does not claim that a checksum readback would authenticate the supervisor against a malicious same-UID writer. The design explicitly leaves that stronger boundary to trusted caller behavior and independent raw custody. Nor does the probe disprove the original process observation: the original witness was valid at issuance. The gap is the required producer's undetected, observable loss of its promised terminal artifact custody. An adapter's independent copies and admission checks remain necessary and separate.

### Minimal correction

Retain both original file identities at issuance. Before computing a clean required-mode terminal result, use bounded, no-follow, regular-file reads to verify that both published paths still have the exact recorded byte counts and digests. Missing files, changed bytes, nonregular objects, and read failures must add a sticky terminal failure. Preserve the originally recorded identities and any already retained original bytes; do not rewrite a damaged final path, recompute the claimed original identity from replacement bytes, or silently fall back to the mutable terminal lease. Keep the legacy non-witness path unchanged.

This is a terminal readback requirement at the producer boundary, not a claim of perpetual filesystem immutability. If a different custody owner is intended, that would require an explicit design change and independent evidence for that owner; it is not established by this packet.

### Substantive falsification control

Run the two failing tests in `independent_probe.py` against the corrected exact source. They must return a negative terminal result, retain the original witness digest, and close both retained handles once. The intact control must still pass. Add equivalent rejection for a changed captured-lease file and bounded refusal of a nonregular replacement so the correction does not introduce a new blocking read in finalization. Required-mode negative behavior must not change the two legacy comparison results.

## Supported source conclusions

The following conclusions are bounded by source inspection and the controls actually executed:

- **Local descriptor ownership:** the map membership test in the new `record()` `finally` closes an untransferred descriptor and leaves a transferred descriptor with the tracker. Independent probes cover an exception after open and an interrupt immediately after dictionary insertion. In both cases there is exactly one eventual close, with no premature close after transfer. Supplied controls cover disappearance, reused identity, matching retention, and continued teardown after one close error.
- **The v2 shared-reader requirement is implemented:** required `read_lease()` uses a single opened descriptor, checks file kind before reading, caps total bytes at 65,537, and returns the same parsed/raw pair used for the initial snapshot. Required-mode ticks reached through active collection, cleanup, and `signal_all()` retain that mode. The supplied tests exercise growth after `fstat`, short reads, FIFO flags/refusal, nonregular active and final inputs, and cleanup with a legacy-reader tripwire. Hard errors remain sticky; active incomplete writes can recover without resetting the original start.
- **Role and owner joining:** publication requires distinct retained role handles, non-ready readiness results, current process identity/state, driver session relationships, direct browser parentage, matching executable/time namespace, and an actual owner-file byte/hash/PID join. Independent probes refuse an exit-ready descriptor and changed owner bytes. The supplied suite refuses a missing browser descriptor, a different time namespace, contradictory lease owner, and changed terminal run ID. These are mocked source controls, not evidence about live PID-fd availability or real process timing.
- **Clock and complete-file publication:** the source preserves the original pre-spawn monotonic start and elapsed timeout. Rational arithmetic projects the lower bound upward and upper bound downward, with raw and projected window checks. Same-directory temporary bytes are flushed before exclusive linking. The supplied controls distinguish ordinary publication, expiration during preparation, late visibility after linking, and collision without replacement. Later malformed terminal leases retain already published bytes and fail. S1 concerns subsequent damage to those published artifacts, which the supplied suite does not cover.
- **Bounded legacy compatibility:** independent full-supervision comparisons against the exact `709914c9` supervisor give the same material terminal fields for an ordinary clean attempt and for a malformed terminal lease. The candidate adds no `initialWitness` fields in either legacy case. This supports those two explicit compatibility behaviors; it is not a claim that every external caller or live process path was exercised.

No second blocking finding was established in the reviewed source scope. Root's coordinated pin/metadata union, current CJS changes, future runtime adapter, and actual acquisition qualification remain separate.

## Executed controls and reproducibility

All evidence is under:

`/workspace/scratch/03904059ffe0/receiving/supervisor-implementation/independent-source-probes`

| Execution | Result | Retained stream |
| --- | --- | --- |
| Hash-verified supplied unit file against the unchanged isolated candidate | 19 tests, 19 PASS, exit 0 | `supplied-tests.stdout`, `supplied-tests.stderr` |
| Independent probe, final reproducible version | 8 tests, 6 PASS, 2 FAIL, exit 1 | `independent-probes-final.stdout`, `independent-probes-final.stderr` |

The two failures are the S1 desired-contract assertions, with the actual candidate behavior and full journals retained. The independent probe uses the supplied mocked orchestration helper but independently defines fault placement and result assertions. It also imports and verifies the frozen baseline supervisor for the legacy comparisons. All process and signal boundaries stay mocked. It creates a fresh observation directory on each invocation, so it can be rerun without deleting evidence.

Final-run observations, including original pre-fault witness bytes, replacement bytes and supervision journals, are in:

`/workspace/scratch/03904059ffe0/receiving/supervisor-implementation/independent-source-probes/observations/run-1249kg1h`

The earlier non-prefixed observation folders and first streams are retained probe-development artifacts. Use the final streams and the run directory above for this disposition; the final probe also identifies each legacy summary's actual baseline/candidate source digest.

Reproduce from `/workspace/scratch/03904059ffe0`:

```sh
python3 -B -m unittest discover -s receiving/supervisor-implementation/independent-source-probes -p test_pidfd_retention_unit.py -v
python3 -B receiving/supervisor-implementation/independent-source-probes/independent_probe.py
```

The second command is expected to return exit 1 against this packet, for the two documented assertions. It does not launch real supervised children.

| Evidence member | SHA-256 |
| --- | --- |
| `independent_probe.py` | `164ae03a46b6f9f4170f9982026144cb6be8510c49a521b6fdad898d60241e80` |
| `supplied-tests.stderr` | `e31ce845ee52caddeac122c8d9a416f112d9f5e0dfe30fd4fc489b1665793ba9` |
| `independent-probes-final.stderr` | `d1500e73092bfb22ae99b4159faa3144e491569a8ad6301793796788f222c4d7` |

`verified-inputs.json` records the initial packet binding. `final-verification.json` records the final eight-input recheck and evidence-stream hashes. This report returns the bounded source finding to root for independent reconciliation and any subsequent correction/review; it grants no acceptance or closure authority.
