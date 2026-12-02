# Native displayed-state host cost — exclusive final source receipt

The final isolated Node run measured warm refined composition medians of **12.588–15.034 ms** for steady weather and **14.205–18.408 ms** during a ready gas transition. The complete cold preview handover was **97.697–314.770 ms**. These are material main-path costs; the small scalar acknowledgment cost does not represent the full handover. This receipt supports source-cost analysis, not a browser frame-rate or whole-device-frame claim.

Measured command: `node tools/qa/bench_native_display_host.cjs 12`.
Recorded window: `2026-12-01T10:19:20.147148+00:00` to `2026-12-01T10:19:50.472476+00:00`; 30.325 seconds; exit 0. Root ran the only team numerical workload during this interval. Other host infrastructure was not controlled.

Environment: v24.22.3; AMD EPYC 9V74 80-Core Processor.
All 71 bound authored/runtime/tool/fixture files stayed unchanged during the run and matched again at interpretation. Native source SHA-256: `7a2036bd6012dbde0d0fa64626f4f02c8bdf359bfe2ce860f46796f5607f8af7`. Benchmark tool SHA-256: `77bcc2671bd445615c480f78a132bbe70567be817ed5111baace645dafaacdf0`.

Raw receipt SHA-256: `b43bb91dadaec537e515b5a684f7f8b8923ea2c85fa740f1d3b14ac6a4952ebb`. Run metadata SHA-256: `642c6e814a31ae2926c4d62fe4695fa15c9372115eb8f66c4d1a359c1d55e733`. Earlier candidate measurements and the overlapping timing attempts are not used in the tables below.

## Refined composition

| Scene | Cold first compose (ms) | Steady median / p95 / max (ms) | Transition median / p95 / max (ms) | First transition compose (ms) |
|---|---:|---:|---:|---:|
| day | 32.695 | 12.588 / 28.995 / 28.995 | 18.408 / 31.729 / 42.074 | 33.737 |
| twilight | 50.621 | 15.034 / 16.259 / 16.259 | 16.757 / 28.699 / 32.015 | 66.784 |
| night | 27.302 | 13.688 / 28.761 / 28.761 | 14.205 / 20.809 / 23.416 | 27.638 |

Each scene made 15 steady compositions and 30 transition compositions. The operation statistics discard the first three calls, giving n=12 and n=27. All 30 transition compositions built exactly once; the tool rejects the previous double-build failure. Worker completion adds a publication opportunity, so transition work includes twice the compose count in this scenario. Similar per-call cost does not imply equal aggregate work.

Each scene wrote 15 leading-row steady results (3,607,500 bytes total). Transitions wrote 30 results, including 16 full frames (14,391,000 bytes total). The prepared-result callback is inclusive of the publication it invokes; its median/p95/max were respectively 18.473/31.814/31.814 ms (day), 16.807/32.100/32.100 ms (twilight), and 14.658/20.884/20.884 ms (night). These nested spans must not be added to compose timings.

Cold means the first call of that path in this process, not an OS-cold run. The retained samples are small: the reported p95 for n=12 and n=5 is the sample maximum under the tool’s nearest-rank calculation. These observations do not establish a percentile or responsiveness guarantee.

## Submission and transport

| Scene | First 12.402 MB endpoint clone (ms) | 4.823 MB handover endpoint clone (ms) | Endpoint clone amortized over 16 prepare packets (ms) | Small request median / p95 / max (ms) | Boot clone min / max (ms) |
|---|---:|---:|---:|---:|---:|
| day | 25.318 | 1.203 | 1.658 | 0.039 / 0.104 / 0.104 | 2.628 / 2.932 |
| twilight | 5.866 | 1.555 | 0.464 | 0.036 / 0.121 / 0.121 | 5.660 / 49.945 |
| night | 13.448 | 1.549 | 0.937 | 0.034 / 0.038 / 0.038 | 8.304 / 13.196 |

Every scene sent two endpoint packets, once per worker/epoch/revision, and 14 small prepare-request packets. The tool asserts endpoint-key uniqueness. Structured clone remains main-thread transport work. A worker-ready callback may dispatch the cold endpoint packet outside the first measured host compose span, so the separate clone table is necessary; it cannot be assumed to be included in every cold compose number. The twilight boot-clone maximum was 49.945 ms. Its cause was not profiled and is not attributed to GC or scheduling.

Worker preparation uses the actual display-worker handler on a controlled queue. An assertion prevents worker computation from running inside a measured host span. Each scene completed 15 preparations and recorded seven full 8,921-source catalogue samples outside the host spans. The main preview catalogue contained 921 sources. The handover-cold phase performed one measured bright-catalogue render; the warm handover phase performed no fresh bright-catalogue render. This is a count of the instrumented phases, not an inventory of every producer call during fixture setup.

## Preview handover

| Scene | First complete update (ms) | Numerical preview inside it (ms) | Bright 921-source render (ms) | First borrowed-raster view (ms) | First hydration (ms) | Warm complete update median / p95 / max (ms) |
|---|---:|---:|---:|---:|---:|---:|
| day | 287.963 | 229.137 | 10.830 | 12.862 | 0.335 | 7.915 / 8.104 / 8.104 |
| twilight | 314.770 | 221.063 | 29.118 | 20.618 | 0.339 | 8.111 / 8.206 / 8.206 |
| night | 97.697 | 22.036 | 18.833 | 12.866 | 0.329 | 17.146 / 55.071 / 55.071 |

| Scene | Warm borrowed view median / p95 / max (ms) | Warm hydration median / p95 / max (ms) |
|---|---:|---:|
| day | 0.012 / 0.016 / 0.016 | 0.005 / 0.009 / 0.009 |
| twilight | 0.008 / 0.013 / 0.013 | 0.003 / 0.003 / 0.003 |
| night | 0.011 / 0.466 / 0.466 | 0.005 / 0.316 / 0.316 |

Preserved preview cadence produced eight warm updates per scene, with five retained observations after discarding the first three. The small hydration cost only registers already-owned arrays and sparse-source associations. It is not the complete preview update. The borrowed raw full/gas raster is converted once per immutable raster; the tool asserts that warm handover does not repeat a full-frame encode. Current foreground regional encoding still occurs. Warm handover made 16 canvas writes, including eight full frames, so absence of full-frame re-encoding does not mean absence of full-frame writes. The night warm update maximum was 55.071 ms; no cause was profiled.

## Displayed-wind acknowledgment

Primary steady/gas measurements deliberately retain constant cloud wind. A separate measured section executes the actual native scalar admission/acknowledgment owner, compatible-scene identity, and the same native motion integrator with alternating wind/speed targets. Every one of its 15 acknowledgments per scene changes the actual displayed velocity. Each closes a positive 37 ms interval using the previous displayed velocity before installing the new record; independent phase assertions check that ordering. The first three calls are discarded, leaving n=12. Native puff rasterization is excluded.

| Scene | First changed-wind acknowledgment (ms) | Warm median / p95 / max (ms) | Actual changed acknowledgments |
|---|---:|---:|---:|
| day | 0.023666 | 0.005859 / 0.012409 / 0.012409 | 15 |
| twilight | 0.056876 | 0.006319 / 0.029795 / 0.029795 | 15 |
| night | 0.010296 | 0.005658 / 0.028253 / 0.028253 | 15 |

This small, separately warmed control measures the newly added interval-closing path. It is not subtracted from, or added to, the inclusive host totals. Ordinary transition acknowledgments in the host span had median/p95/max of 0.024206/0.073160/0.149836 ms (day), 0.026280/0.071999/0.093681 ms (twilight), and 0.022794/0.028043/0.029384 ms (night). The ordinary and separate sections have different call/JIT/allocation contexts; their individual microtimings should not be used to infer a cost improvement from changing velocity.

## Allocation and copy boundaries

At 325×530, one Float64 RGB plane is 4,134,000 bytes and one RGBA plane is 689,000 bytes. The controlled 185-row foreground uses 1,443,000-byte RGB planes and 240,500-byte RGBA planes.

- Each refined composition allocates one 1,443,000-byte calendar-region RGB result and one 1,443,000-byte foreground RGB result, plus a 481,000-byte calendar mask. Cloud/Moon captures each provide 240,500 RGBA bytes at the controlled capture boundary.
- A steady unchanged full sky allocates and writes only the 240,500-byte leading RGBA result. A changed prepared full sky allocates 689,000 output bytes, encodes the leading rows, and copies the 448,500-byte already encoded tail. It does not re-encode or numerically sample the full star plane in that presentation path.
- A borrowed held/fresh pair can require another leading cloud RGBA copy during composition. Endpoint-array cloning is once per worker/epoch/revision, not once per presentation.
- Preview hydration registers existing raster/source objects. One-time conversion of borrowed raw full/gas raster creates encoded planes; later metadata views reuse them. Full-frame canvas writes still occur as counted above.
- Native publication copies 14 numeric scalar values. Its scene/velocity admission and actual acknowledgment are measured; the scalar producer sample is prepared outside the primary host span, and the scalar owner never copies a cloud raster.

Inline typed-array counters cover authored host allocations/copies; imported numerical operators report result sizes separately. Plain scalar-array copies and the JavaScript heap allocator are not comprehensively profiled. Zero in an inline byte counter does not mean the whole operation allocates nothing.

## Scope and exclusions

Actual authored host bodies are compiled in the Node realm with lexical fixture bindings, avoiding contextified-VM global-proxy lookup distortion. The source algorithms remain the authored algorithms. Scene/time, accepted-frame production, foreground capture, canvas writes, mask readiness, and worker transport are controlled boundaries. The native scalar owner, presentation identity, and motion integrator are actual authored functions with controlled inputs.

Excluded: browser paint/compositing, GPU upload/readback, CSS-mask PNG encode/decode, native cloud puff rasterization, browser worker process startup/scheduling, and device-resolution Moon composition. Selected-cloud Moon upload/projection is therefore excluded. Producer setup and actual worker compute outside host spans are not hidden inside the host timing claim. The separately bound actual-worker receipt supplies worker-cost evidence.

No browser FPS, visual smoothness, numerical correctness, or end-to-end deadline is established by these timings alone. The source-bound functional and mutation suites establish their own stated behavior, independently of this cost receipt.
