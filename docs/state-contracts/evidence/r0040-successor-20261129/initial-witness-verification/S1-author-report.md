# R0040 S1 terminal artifact-integrity correction

The corrected source and tests are frozen for narrow non-author re-review.
This replaces the `39b5aa64…` supervisor candidate while preserving the
original packet, independent GAP-REVISE and prior RED evidence unchanged.

| Frozen member | Bytes | SHA-256 |
| --- | ---: | --- |
| `pidfd-supervisor.py` | 35,749 | `7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37` |
| `test_pidfd_retention_unit.py` | 25,582 | `b949adcf6f90ba2d4ef50c4cb7c8054188e24bdb93bfe212249397fab079b27c` |
| `integrity-fix.diff` | 7,481 | `8878e075bb17815aa2646283460ead42d33cdfbe5907cb6291bdbd233c72f5b7` |
| `receipt.json` | 4,475 | `21e3da86885144b02a51a64230b76e89acfb464807ce00d640763ac711da060a` |

## API correction

Required-mode `supervision.json` now retains `initialLease` alongside
`initialWitness`, both as the original issuance file identities
`{path,bytes,sha256}`. They are `null` if the completed witness was not issued.
The fixed output filenames, witness schema, lease schema, caller request,
clock semantics and `initialWitnessStatus` are unchanged.

After automatic cleanup closes the retained descriptors, the supervisor reads
back **both** original artifact paths before computing `cleanTerminal`. It
uses the existing descriptor-based no-follow, nonblocking, regular-file reader
with each original byte count as its specific limit. An extra byte or any
length/digest mismatch becomes `ContentMismatch`. Nonregular objects yield
`NonregularArtifact`. Missing and unreadable paths retain the specific error
type. Failures use stages `initial-witness-integrity` or
`initial-lease-integrity`. They make the required-mode result negative while
retaining the original issuance identities and any damaged bytes. Nothing is
reissued or repaired. The legacy mode still has neither terminal field nor
this readback.

The terminal check attests the bytes read at that stage. It does not establish
perpetual filesystem immutability or authenticate a hostile same-UID writer.
The prospective adapter's independent initial and terminal receipt obligations
remain in force.

## Verification

From the repository root, both the RED and GREEN used:

```sh
python3 -B -m unittest discover -s tools/qa/r0040/capability -p test_pidfd_retention_unit.py -v
```

| Run | Actual result |
| --- | --- |
| S1 RED on frozen `39b5aa64…` | Exit 1. 19 pass, 8 fail on `cleanTerminal: true` after each artifact was changed, removed, replaced by a directory or made unreadable to the controlled reader. The intact positive remained green. Test snapshot `test-unit-red.py` is preserved. |
| Corrected frozen pair | Exit 0, **27 passed**. The eight negatives check both original identities, retention of damaged state, correct artifact-specific failure and exact one-time close of both mocked retained descriptors. |
| Root's existing counterexample, author replay | Exit 0. Healthy case clean. Both rewrite cases and both unlink cases negative. Original probe bytes used. |
| Reviewer's existing eight-case probe, author replay | Exit 0, 8 passed. The probe was copied to a fresh folder and only its two subject hash literals were rebound. Both former S1 negatives and the two legacy comparisons passed. This is author verification using the reviewer's prior assertions, with no new non-author verdict. |

The receipt binds exact argv and stream hashes for these four runs. The diff
starts from the preserved supervisor and test pair in `../supervisor-implementation/`.
AST and whitespace checks passed. No real process, PID fd, signal, browser,
socket or acquisition was invoked. Pin/registry integration and non-author
source re-review remain root-owned.
