# Independent H1/H2 workflow correction review

**Report state: FINAL**  
**Disposition: PASS — narrow source correction only**

The exact v3 workflow corrects H1 and H2. Its artifact step now includes hidden members within the same isolated evidence directory, and its classifier requires one coherent five-case terminal ending in an exact standalone OK line. Both original failing controls pass against the correction. No new finding was established in the reviewed delta or focused boundary checks.

This report does not retarget the prior GAP review or establish an uploaded artifact, hosted execution, Linux process result, source-gate acceptance, cumulative integration or closure. The separate root pin/registry/docs union remains outside this review.

## Reviewer attestation and input binding

Reviewer: `/root/review_engineering`, GPT-6 Astra Pro, continuing non-author reviewer. Context reuse: **yes**; not a fresh conversation. I did not author or edit the candidate correction, repository, GitHub or controller state, consult peer private work, dispatch a hosted job, or run the target process suite. The only executable verification was the independently authored mocked inline probe in a new reviewer directory; every subprocess boundary remained mocked, with a Popen tripwire against real launches.

The correction packet and all six listed input sizes/digests matched before and after probing. The exact Python extracted from the YAML block is byte-identical to the supplied 6,728-byte inline file. Source inspection confirms that the v2-to-v3 workflow delta is confined to the H1 upload input and H2 terminal parser; action pins, branch, permissions, source pins, sparse paths, budgets, output location and upload-always behavior are unchanged.

| Subject | Bytes | SHA-256 |
| --- | ---: | --- |
| `hosted-workflow-correction-packet.json` | — | `e75c5d3f10f19bde01beb9686d5d8141e2a0d3a01a23d858d86586834c4eedcb` |
| `hosted-workflow-source-v3.yml` | 9973 | `ab3ac9093527eea58907b6d56f3f08f5d1dcb6049183767a5d27003b3aefb766` |
| `hosted-inline-source-v3.py` | 6728 | `b4a2eb8aac1676bc699b9870980e50c4bd11e3c4000eba81e7cdbf44d74da37d` |
| Prior `hosted-workflow-source-v2.yml` | 9716 | `6fc4c47252f8037c89434443db36a2b7aea86e49a06bd4bcc9fb38b5dd513141` |
| Prior `hosted-inline-source-v2.py` | 6538 | `b80c4c65ecca1938ca741a44445ca3590a3888f0923cd0421fd9ad1b20e02a25` |
| Prior `hosted-workflow-independent-review.md` | 11888 | `4926630febb62397447a1b2f169607928abf628330519428360e6e9bbf956d26` |
| Original independent probe | 10558 | `f5efced3114471f1254647fe10306bf9c30def8e93bf3a953af429cebd5cd0f0` |

The probe's unchanged fixture source inputs also retain the reviewed supervisor hash `7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37` and five-case test hash `9a26b61600c01e7d348317a48fd2c044b2f91944fdf4fc317b9376499114dfce`. Neither fixture was executed.

## Findings disposition

### H1 — satisfied in configuration

The upload step now explicitly sets `include-hidden-files: true`. Its path remains the isolated `runner.temp/r0040-process-controls/` evidence root. The local manifest still contains the exact workflow at `source/.github/workflows/r0040-process-controls.yml`; the corrected setting now includes that member under the previously verified pinned action contract. It does not broaden upload to the checkout or runner home.

The original configuration discriminator passes without changing its required-path assertion. This establishes the corrected source configuration, not actual artifact delivery. A future independently received archive must still be checked against the complete manifest and reviewed source identities.

### H2 — satisfied for the specified terminal contract

The parser now collects all test summaries and accepts a method count only when there is exactly one. Its positive branch requires an end-anchored five-case summary, the normal blank separator, one standalone OK, no contradiction banner, and no skipped/expected-failure/unexpected-success marker. Timeout precedence and nonzero-test handling are unchanged.

The original zero-exit stream with OK followed by FAILED now yields **INCOMPLETE / wrapper exit 1**. The complete ordinary five-case OK counterpart remains **PASS / exit 0**; the complete nonzero failure remains **FAIL / exit 1**.

Focused probes additionally reject duplicate summaries, duplicate standalone OK lines, preceding FAILED/ERROR/FAIL banners, expected-failure/unexpected-success markers, and non-whitespace text after OK. A standard OK line followed by extra blank or whitespace-only lines remains PASS. The classifier deliberately requires the exact standalone OK line and ordinary separator: horizontal characters added to that line or a missing separator are refused as nonstandard terminals. This is consistent with the pinned unittest invocation's normal output; no relaxed or reconstructed positive result is inferred.

## Executed verification and preserved negatives

The original probe was copied, rebound only to the new workflow/inline filenames and hashes, and run from a fresh output directory. Its helper, subprocess mocks, original ten assertions, exact-log checks and manifest readbacks were retained. Four focused test methods add the adjacent parser cases above; the precise changes are saved in `probe-rebinding-and-focused-controls.diff`.

**Observed result: 14 test methods PASS, exit 0**, covering 22 mocked scenario results including subtests. No broad target-suite or hosted test was run.

| Evidence boundary | Result |
| --- | --- |
| Both original H1/H2 controls | PASS on v3 |
| Duplicate and contradictory terminal controls | INCOMPLETE, nonzero wrapper exit |
| Standard terminal plus trailing blank/whitespace-only lines | PASS |
| Ordinary five-case success/failure | PASS / FAIL respectively |
| Skip, missing terminal, source change | INCOMPLETE |
| Outer timeout | INCOMPLETE; original partial streams retained; no test exit code or cleanup proof invented |
| Wrong HEAD or Git blob | INCOMPLETE before any mocked target call |
| Exact source, stdout/stderr and local manifest readbacks | PASS |

The original v2 evidence remains **8 PASS / 2 FAIL**, unchanged. Its stdout SHA-256 remains `47e6ae765dd757b2ca632b0376243d2677466c5b389523fbcbda4bb8df25db92`; its stderr SHA-256 remains `da808e9c00f7b3b322539525c8904b24856791906ddad39efdabe770d300a890`. The prior report, packet, rejected workflow and probe also remain hash-bound to their original subjects.

## Reproduction and evidence

New evidence directory:

`/workspace/scratch/03904059ffe0/receiving/root-live-initial-control/hosted-correction-independent-probes`

Run observations: `runs/review-xhm06hp2`. They retain original mocked streams, inline printed results, invocation/terminal receipts, source copies, file manifests and the corrected artifact-selection observation. `verified-inputs.json` and `final-verification.json` record the initial/final bindings and preservation of the old negative evidence.

| Evidence | SHA-256 |
| --- | --- |
| Rebound `independent_inline_probe.py` | `483aa26b77a5b34083d9f45d7cb95a9e521ace1015c44292b443a20cbefab51b` |
| `probe-rebinding-and-focused-controls.diff` | `9eb10e98a7f95577fd0afc7624e139219903a8d9a962dfd977e11b36f2ca264c` |
| `probes.stdout` | `23f3ea4f8e5aa916e40f4e040c56b2644f9a99dc1ac5ee8a3f0fa395939c195c` |
| `probes.stderr` | `5d3e45fa77e5d8585fe18775dea19100bd222659f3dcad639dfb57a9a28c7d02` |

From `/workspace/scratch/03904059ffe0`, reproduce only the mocked controls:

```sh
python3 -B receiving/root-live-initial-control/hosted-correction-independent-probes/independent_inline_probe.py
```

Each invocation creates a fresh run directory. No actual Git or target subprocess is called by the probe.

**Final bounded decision: PASS for this exact H1/H2 correction.** The prior real local run remains 4 PASS / 1 FAIL, and no hosted outcome is established here. The review is terminal and returns to root for its separately commissioned integration review; it transfers no acceptance, readiness, publication or closure authority.
