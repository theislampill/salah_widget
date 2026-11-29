# R0040 receiving of R0035 independent controls

The receiving suite exercises the canonical `score` and `outputMode` exports in
[`shared-instrument.cjs`](../../tools/qa/r0040/shared-instrument.cjs), with the
real `analyseCadence` callback from [`capture.cjs`](../../tools/qa/r0040/capture.cjs).
[`r0040-shared-received-controls.test.cjs`](../../tests/r0040-shared-received-controls.test.cjs)
uses fixed imports and synthetic inputs. The [shared instrument contract](R0040-shared-instrument.md)
defines the production behavior and acquisition boundaries. R0040 requires
application and native cadence at least 60 Hz, and the portable X11 parser
requires one active selected-output rate strictly greater than 60 Hz.

## Historical source custody

The [exact R0035 transfer at `25495c2773ce1a0b96a061ca95bc3778f5818bad`](https://github.com/theislampill/salah_widget/tree/25495c2773ce1a0b96a061ca95bc3778f5818bad/docs/state-contracts/proposals/R0035-independent-controls)
records the original independent 40/40 endpoint and 45/45 parser results. The
endpoint program ran ten arrangements across two durations and two frozen
cadence versions. The parser program compared the original and revised wrappers
on 45 inputs and included two mutation discriminators. These counts belong to
the original runs. The new receiving suite executes only the canonical functions.

The transfer manifest SHA-256 is
`f21ea6888e226bd73aae8cc7602303cae9d1c67552006a59a425193a3c782f08`.
Its three members, including the source envelope SHA-256
`7c0bdae3d389079539c2cab689b4c1305659c6a3c5b8dec42eaf2048850052b1`,
and all 11 embedded bodies (193,135 decoded bytes) matched their declared
lengths and hashes on scratch extraction. The transfer README lists every source
and receipt identity. The primary program and receipt identities are:

| Original artifact | SHA-256 | Recorded result |
| --- | --- | --- |
| `capture-endpoint-probes.cjs` | `50d6f28763d6ed81f4dda1d4317ed1d838344f6fa60103f1bed5a38b9bbc1eb0` | Endpoint program |
| `capture-endpoint-results.json` | `a32912259d9330bb9ffd04d68db6084aecc6c07a992fb1ed8c05e8b3c17e2b1b` | Historical 40/40 |
| `review-active-mode-crlf.py` | `fd49e76478e8a19d71d46abf5e2d05760b78f6973611bdd31643319819d991df` | Parser program |
| `active-mode-crlf-review-receipt.json` | `038fa52a922fac8bca9383fadbad19e8a8e72c31ac9e659b022eedc1eb0dbf1c` | Historical 45/45 |

Both proposal bodies decoded from the public envelopes at
`a0307055d71bdaf75dd0c2dab16bc7e4a550bcb0` and matched the external pins. The
revised portable wrapper was reconstructed by applying terminal-CR normalization
to the exact initial proposed wrapper. Reverse application of the exact CRLF
patch recovered the original portable wrapper. Both wrappers matched their full
body pins, and the repaired `outputMode` function matched the canonical function
byte for byte. The two historical pilot bodies are recorded here by their
external pins.

| External input | SHA-256 | Receiving check |
| --- | --- | --- |
| Original `display-pilot.cjs` | `632ad26ab25ca75b28006c413ba3f6020b47ec2b6f2257a5a525d6db749848ce` | Manifest pin |
| Proposed `display-pilot.cjs` | `aa9c98a913729ac7cb0d20555db4d04058d2e58d73640946c1e7d30a671dd1df` | Manifest pin |
| Positive-bracket patch | `92a11530823694110dca902771962d22eb79c46f90b223acad15cc96ad057c71` | Decoded body matched |
| Original portable wrapper | `cdd63e872f19d0a3a3d1fa6eddb929a0f93c8157252ec0fd89c8581542547fdf` | Reconstructed body matched |
| Revised portable wrapper | `820cd366d1d708c33e3c38b629398bd8c8578766354056031df7e19f82036a32` | Reconstructed body matched |
| Unique-active-mode and CRLF patch | `2a95c5e6b4266ed7b0920b885b8ca391b98777836ff5554358314b6f0bf904c3` | Decoded body matched |

The historical receipt hashes above are retained attributions from the transfer.
The historical programs were read as text. The author’s custody-only controls
and synthetic media receipt retain their original transfer roles.

## Mapping to canonical behavior

The receiving suite contains **35 tests**, comprising 17 cadence tests and
18 parser tests. The previously reported 22 fixtures had no published bodies.
The new counts describe the fixtures present here.

| R0035 endpoint discriminator | Canonical fixture | Tests |
| --- | --- | ---: |
| Correct ordering at 3 and 15 seconds | Eligible 64 Hz cadence at both durations, with exact first and last evaluated ordinals and external bracket ordinals | 2 |
| Positive start and end brackets | Omit each external bracket independently with full application coverage. Also omit the declared end marker while providing a later marker within 21.25 ms of the final native interval sample | 3 |
| `pre_gap_31_25ms`, `post_gap_31_25ms`, `both_gaps_31_25ms` | Pin each end at 25.000 ms and one native tick beyond it at 25.001 ms. A large timestamp origin checks exact tick subtraction at the pre-start boundary | 4 |
| `zero_pre_gap`, `zero_post_gap`, `zero_both_gaps` | Duplicate PTS at each end independently and assert the canonical whole-stream PTS rejection | 2 |
| `pre_reversed_only`, `post_reversed_only`, `both_reversed` | Keep native PTS increasing, move markers out of order at each end separately and together, and assert the canonical whole-stream marker rejection | 3 |
| Historical portable and nominal verdict comparisons | Exercise R0040's own cadence floor with exact 60 Hz on both clocks, native `60000/1001` alone, and application cadence just below 60 Hz alone | 3 |

The canonical scorer's whole-stream ordering check already intercepts the
historical reversal inputs. Missing-bracket witnesses therefore exercise
endpoint admission independently of chronology. Existing instrument tests
exercise every-marker clock agreement and incomplete exact-clock metadata.

| R0035 parser discriminator | Canonical fixture | Tests |
| --- | --- | ---: |
| Valid LF, CRLF, signed geometry and rates strictly above 60 Hz | Healthy LF just above 60 Hz and healthy full CRLF with signed origin | 2 |
| Other-output isolation, mixed endings and section termination | Valid target before and after ambiguous neighboring output in mixed-ending streams, plus a disconnected neighbor | 3 |
| False association from a neighboring output | Exact mixed-ending minimal witness and all-LF control, with a preferred but inactive target rate | 2 |
| Exact selected name and connection state, active geometry required | Similarly named output, disconnected target and absent rectangle | 3 |
| Adjacent and repeated active tokens, same-line and across-line ambiguity | One space at EOF, duplicate rate with two spaces, tab with CRLF, nonbreaking space and two active rows | 5 |
| No separator between active-looking tokens | Reject concatenated strings | 1 |
| Floor preserves the strict output precondition | Reject 60.00 and 59.94 Hz | 2 |

The table maps discriminator families. It does not reproduce the historical
cadence-version matrix, every whitespace/line-ending permutation or the
historical verdict and wrapper comparison paths. Bare-CR and arbitrary malformed
parser formats remain outside the tested transfer scope.

## Verification

```sh
env -u NODE_OPTIONS -u NODE_PATH -u R0040_SHARED_INSTRUMENT node --test \
  tests/r0040-shared-instrument.test.cjs tests/r0040-instruments.test.cjs \
  tests/r0040-shared-received-controls.test.cjs
```

Node `v24.22.3` exited 0 with 55 passing tests, including all 35 new fixtures.
The new suite also rejected 16 one-change variants in disposable copies of
the canonical source:

- Twelve scorer and cadence variants made either bracket optional, accepted a
  later post-window marker, made either endpoint gap limit exclusive or removed
  either limit, dropped marker chronology, used floating-point PTS differences,
  rejected exact native 60 Hz, or used a nominal floor for either clock.
- Four parser variants admitted exact 60 Hz, consumed the separator between
  adjacent active tokens, skipped CR normalization, or allowed a second active
  row for the selected output.

These are synthetic score and text-parser results. Native capture, physical
display, human evaluation and product acceptance remain separate evidence gates.
