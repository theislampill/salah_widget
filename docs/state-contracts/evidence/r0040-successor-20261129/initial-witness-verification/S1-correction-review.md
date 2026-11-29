# Independent S1 correction review

**Report state: FINAL**  
**Disposition: PASS**  
**Scope: source-only S1 correction and concrete adjacent regressions**

The exact `7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37` supervisor corrects S1. Required-mode finalization now checks the original witness and captured initial lease against their issuance byte counts and digests. The independent replays that fail on the prior `39b5aa64…` source pass on this candidate. Both file roles, negative-state retention, descriptor ownership and the exercised legacy behaviors pass the bounded checks below. No new revision finding was established within this correction scope.

This does not replace or retarget the earlier full review. That report remains a FINAL GAP-REVISE on its original `39b5aa64…` candidate. This PASS applies only to the exact correction packet and claims stated here; it is not runtime qualification, a whole-source re-review, whole-R0040 acceptance, or lifecycle closure.

## Reviewer attestation

- Reviewer: `/root/review_engineering`, GPT-6 Astra Pro, continuing non-author engineering reviewer.
- Context reuse: **yes**. This is the existing reviewer context, not a fresh conversation. I previously authored the S1 finding and its probes; I did not author or edit the candidate correction.
- Other reviewer visibility or consultation: **none**. I did not read peer private work or author README/results before reaching this conclusion. The supplied source, tests, diff, frozen designs and my own original report were the review inputs.
- No repository, GitHub, controller or candidate-source mutation occurred. Only isolated copies, reviewer probes, streams and this report were written under the commissioned receiving directory.
- No real supervised child, browser, socket, PID-fd signal or acquisition was launched. The supplied fixture mocked process census, Popen, reaping, signals, clocks, role observations and PID-fd operations. Ordinary temporary files, symlinks and FIFOs exercised file checks.
- The separately proposed real-Linux process test and its later packet were not read or executed for this disposition.
- No readiness, acceptance, runtime, product, human/native/physical result or closure authority is claimed.

## Packet and exact subjects

Packet path: `/workspace/scratch/03904059ffe0/receiving/supervisor-integrity-fix/independent-correction-packet.json`.

Packet SHA-256: `1e5e98e8628cce1af279b2c065a36ac29d833ab9338ef76f89501f18918e9cf6`.

All eight input sizes and digests were verified before testing and again at completion. The supplied diff was also regenerated from the exact prior/candidate Python and test bytes and matched in full. The three source changes are confined to retaining `initialLease` beside `initialWitness`, defining the bounded integrity check, and calling it before `cleanTerminal` is computed. The remaining diff adds the corresponding controls.

Paths below are relative to `/workspace/scratch/03904059ffe0/receiving`.

| Input | Bytes | SHA-256 |
| --- | ---: | --- |
| `supervisor-integrity-fix/pidfd-supervisor.py` | 35749 | `7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37` |
| `supervisor-integrity-fix/test_pidfd_retention_unit.py` | 25582 | `b949adcf6f90ba2d4ef50c4cb7c8054188e24bdb93bfe212249397fab079b27c` |
| `supervisor-integrity-fix/integrity-fix.diff` | 7481 | `8878e075bb17815aa2646283460ead42d33cdfbe5907cb6291bdbd233c72f5b7` |
| `supervisor-implementation/pidfd-supervisor.py` | 34684 | `39b5aa64c90eadf7637092292c618216ed8243bfbfa62a27815e458223c66920` |
| `supervisor-implementation/test_pidfd_retention_unit.py` | 21784 | `e71f6cd91c2d36f724cd1107df9cc4a6d3ad2ccb054722faea1191b2340fc31d` |
| `supervisor-implementation/independent-source-review.md` | 14620 | `2bc98aa8e2d1f0c82864fdb9784e935180d2a656669926a0478e1405c9d8ecfb` |
| `supervisor-initial-witness-design.md` | 19457 | `0dcbcdb8186c1f280081e5f75c7f77eb74ec4920dfd3091031fc220d8c543ccf` |
| `supervisor-initial-witness-design-v2.md` | 7053 | `0c3caad52931662073a0a0234c5eab7e353f6b3c7ffd8a26398088f9f69071ec` |

The earlier full review's Git base remains `709914c9a53074b1e23b7346c02be35fdfd493fa`. The immediate correction comparison here is the packet's exact `39b5aa64…` predecessor, not changing live repository bytes.

## S1 disposition and source reasoning

**S1: satisfied for the reviewed correction.** The v1 design requires absence or integrity failure to prevent a clean required-witness acquisition result; v2 carries that custody contract forward while requiring bounded descriptor reads.

At issuance, the candidate stores the witness's original `initialLease` identity in the terminal report alongside the already retained `initialWitness` identity. `_check_initial_artifact_integrity()` reads each declared path through the existing `_read_regular()` boundary using the recorded byte count as its cap. It compares the resulting identity with the original object. Missing or unreadable paths, nonregular targets, extra bytes and changed contents append an artifact-specific failure. A failed first artifact does not skip the second. The verification does not rewrite either artifact or substitute a new digest.

The call runs after tracker teardown and collection of tracker errors, and before the final clean-status expression and `supervision.json` write. Thus an integrity failure or an earlier descriptor-close failure remains in the final failure population. Required mode with no issued witness still follows its existing negative path. Legacy mode does not invoke the new check or acquire the new report fields.

Independent observations support each part of that source reading:

| Boundary | Observed result |
| --- | --- |
| Original S1: replaced initial witness | Prior source incorrectly returns clean; correction reports `initial-witness-integrity / ContentMismatch` and remains negative. |
| Original S1: deleted captured initial lease | Prior source incorrectly returns clean; correction reports `initial-lease-integrity / FileNotFoundError` and remains negative. |
| Reverse pair: deleted witness and changed captured lease | Both respective roles are rejected; checking one filename cannot satisfy the probes. |
| Both artifacts missing | Both failures are recorded; the first failure does not prevent the second check. |
| Either file grows after issuance | Only original length plus one overflow byte is read; the added bytes remain present and final status is negative. |
| Either file becomes a symlink to byte-identical controlled content | `O_NOFOLLOW` refuses the replacement; the symlink and its target are untouched. |
| Either file becomes a FIFO | Open flags include `O_NONBLOCK`, `O_CLOEXEC` and `O_NOFOLLOW`; the nonregular object is rejected before any read, and the FIFO remains present. |
| Read failure after opening either artifact | The opened descriptor is closed once; the other artifact is still checked; original identities and file states remain unchanged. |
| Intact required-mode attempt | Remains clean; both original identities agree with retained original bytes. |
| Descriptor-close failure predating readback | Remains a terminal failure; the other retained handle closes and both artifacts are still checked. |
| Interrupt immediately after retained-map insertion | The local cleanup does not close a transferred handle; tracker teardown closes it exactly once. |
| Legacy positive and malformed-terminal comparisons | Material terminal fields match `39b5aa64…`; no `initialWitness` or `initialLease` report field appears. |

Across the filesystem fault cases, the independent probe checks the damaged state after `supervise()` returns against the state immediately after fault insertion. It also compares the report's original identities with pre-fault bytes, checks both synthetic retained handles close once, and checks no signal was sent. Regular original/damaged bytes and nonregular state observations are retained in the evidence directory. The later fixture teardown is distinct from producer behavior.

The 21 retained on-disk `supervision.json` receipts from candidate/prior scenarios were additionally compared with their returned report objects. Every written receipt matched. Where an original file identity was reported, its byte count and digest matched the independently retained pre-fault bytes. The final mutable lease is retained separately from the captured initial lease in the scenario evidence.

### Limits of this PASS

This is a terminal readback at a defined source boundary. It does not promise perpetual filesystem immutability or authenticate the producer against a malicious same-UID writer that restores content before verification. Those limitations were already explicit in the design. The trusted runtime adapter's independent receipt custody, original-clock admission and final joins remain separate responsibilities.

The correction does not change role observation, clock projection, issuance timing, PID-fd acquisition/transfer, lease-reading mode or the original process cleanup bounds. The supplied controls continue to exercise those existing source paths, but this narrow disposition does not reissue the earlier full review on a new subject or establish actual Linux/browser behavior. Pins, current caller integration, the separate process test, and whole-R0040 acceptance are excluded.

## Executed evidence

All reviewer artifacts are under:

`/workspace/scratch/03904059ffe0/receiving/supervisor-integrity-fix/independent-review`

| Run | Actual result | Streams |
| --- | --- | --- |
| Supplied controls against isolated corrected source | 27 tests, 27 PASS, exit 0 | `supplied-controls.stdout`, `supplied-controls.stderr` |
| Independent correction probes against isolated corrected source | 12 test methods, all PASS, exit 0; artifact-specific subtests cover both files | `independent-candidate.stdout`, `independent-candidate.stderr` |
| The two original S1 discriminators against isolated prior source | 2 tests, both FAIL at the desired negative-status assertion, exit 1; actual prior status remains clean | `independent-prior-red.stdout`, `independent-prior-red.stderr` |

The independent probe uses the supplied fixture as a mocked orchestration helper; fault placement, artifact-I/O observations, preservation assertions, descriptor-transfer interruption and legacy comparisons are independently authored. Both subject and fixture hashes are asserted before imports are exercised. Each invocation creates a new evidence directory without overwriting earlier results.

Candidate observations: `observations/candidate-17ilgcrd`.

Prior RED observations: `observations/prior-998h7pb4`.

`verified-inputs.json` records initial verification and exact-diff agreement. `final-verification.json` records the final input recheck and hashes for the probe, streams and retained observations. `actual-receipt-check.json` records the 21 comparisons of written receipts and original bytes.

Reproduce from `/workspace/scratch/03904059ffe0`:

```sh
python3 -B -m unittest discover -s receiving/supervisor-integrity-fix/independent-review/candidate -p test_pidfd_retention_unit.py -v
python3 -B receiving/supervisor-integrity-fix/independent-review/independent_probe.py --subject candidate
python3 -B receiving/supervisor-integrity-fix/independent-review/independent_probe.py --subject prior CorrectionProbes.test_original_witness_replacement_is_rejected CorrectionProbes.test_original_lease_deletion_is_rejected
```

The final command is intentionally RED on the frozen prior source. No command launches a real supervised child or browser.

| Evidence member | SHA-256 |
| --- | --- |
| `independent_probe.py` | `6a1e89bb00505597730a37f067d09efef16aa9ba0a6c37fc0abfcb9a2be2957b` |
| `supplied-controls.stderr` | `b2eeee67af0f748d9c1c45cfb45cefcbe3e2716a2f2f12f9fb560a6358b3cce4` |
| `independent-candidate.stderr` | `4ab9af88c73ebe8d0dc204e7d917fbfa79cce6bc3ef12aba97e99d93c36b8e16` |
| `independent-prior-red.stderr` | `f4dd3436e8bc74aad858102b3348ef42369181b9ed82abc9fb18fb843412cdec` |

**Final bounded decision:** PASS for this exact source correction and the stated adjacent behaviors. Return to root for independent reconciliation and any separately commissioned work; no acceptance or closure authority is transferred.
