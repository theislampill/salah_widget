# Native displayed-state host and worker costs — final clear-resource source

The fresh isolated host run measured warm refined composition medians of **13.463–14.412 ms** with steady weather and **15.160–16.053 ms** during a ready gas transition. Complete cold preview handover cost **96.527–266.461 ms**. These are material main-path costs. The independent worker run keeps full-catalogue preparation off the main presentation path, but preparation latency and endpoint-copy spikes remain material and are reported separately.

These receipts qualify measured Node source/RPC costs for the corrected cross-bundle clear-resource implementation. They do not establish browser frame rate, visual smoothness, whole-device-frame latency, or a universal deadline. Earlier source runs and overlapping attempts are not used below.

## Recorded runs and source binding

Host command: `node tools/qa/bench_native_display_host.cjs 12`; `2026-12-01T11:01:56.609484+00:00` to `2026-12-01T11:02:26.646523+00:00`; 30.037 s; exit 0.
Worker command: `node tools/qa/bench_native_display_worker.mjs 24`; `2026-12-01T11:02:56.882215+00:00` to `2026-12-01T11:03:20.046095+00:00`; 23.164 s; exit 0.

Each window had one team numerical workload, with other team tests/builds/benchmarks stopped. Other host infrastructure was not controlled. The two benchmarks ran separately and must not be treated as one simultaneous browser pipeline.
Environment: v24.22.3; AMD EPYC 9V74 80-Core Processor.

All 71 host-bound inputs and 64 worker-bound inputs were unchanged during their recorded runs and matched again during interpretation. All 60 shared inputs match exactly between receipts. Native source: `7a2036bd6012dbde0d0fa64626f4f02c8bdf359bfe2ce860f46796f5607f8af7`. Host tool: `77bcc2671bd445615c480f78a132bbe70567be817ed5111baace645dafaacdf0`. Worker tool: `768e744c8beeb89b28fc3aa0860e20baccdf04ef320fc415a86d35e3fcd432a7`.

| Artifact | SHA-256 |
|---|---|
| Host raw receipt | `b5cc84a54d9f0e0a4e7d2fda4eed3d67e6fa47b7ef82adf42cca170d91cbf074` |
| Host run metadata | `f56d046806423d1fca608bd5cfb72cb6f953d9630974aecb16e89ef35dfd2609` |
| Worker raw receipt | `b6bf6016909cebe4d9b24b997bdcb38915f7d5c2035bb799d194af5f41c286c5` |
| Worker binding | `e5886df51b6ac7672d0ac01a1761ff28e535e43a56b15efb7e8175a2a6d93366` |

## Refined main-path composition

Times are median / p95 / maximum in milliseconds. Cold is the first call of that path in this process, not an OS-cold process.

| Scene | Cold first compose | Steady median / p95 / max | Transition median / p95 / max | First transition compose |
|---|---:|---:|---:|---:|
| day | 33.342 | 13.463 / 23.158 / 23.158 | 16.053 / 21.602 / 29.420 | 21.998 |
| twilight | 31.980 | 14.412 / 36.264 / 36.264 | 15.395 / 23.544 / 25.363 | 33.822 |
| night | 41.183 | 13.595 / 19.582 / 19.582 | 15.160 / 21.229 / 25.101 | 19.628 |

Each scene made 15 steady compositions and 30 transition compositions. After discarding the first three calls of each operation, the reported populations are n=12 and n=27. All 30 transition compositions built exactly once. Worker completion adds an additional publication opportunity, so the transition has twice the compose count in this scenario; similar per-call cost does not imply equal aggregate work.

Each scene wrote 15 leading-row steady results (3,607,500 bytes total). The transition wrote 30 results, including 16 full frames (14,391,000 bytes total). The prepared-result callback is inclusive of the publication it invokes; its median/p95/max was 16.196 / 21.678 / 21.678 ms (day), 15.462 / 21.343 / 21.343 ms (twilight), 15.632 / 25.189 / 25.189 ms (night). Nested operation timings overlap and must not be added.

There were **zero full 8,921-source numerical samples inside the measured main host spans**. An assertion keeps actual display-worker preparation outside those spans; the controlled host run recorded seven full-catalogue worker-handler samples per scene. The main preview catalogue contains 921 sources. This does not mean zero main-thread work: existing preview atmosphere production, bright-source work, foreground joins, encoding, publication, and transport remain explicit costs. Accepted baseline producer setup is outside the timed host span.

The sample sizes are small. Under nearest-rank reporting, p95 at n=12 or n=5 is the sample maximum. These observations are not percentile or responsiveness guarantees.

## Host submission and clone costs

| Scene | First 12.402 MB endpoint clone | 4.823 MB handover endpoint clone | Endpoint clone amortized over 16 requests | Small request median / p95 / max | Boot clone min / max |
|---|---:|---:|---:|---:|---:|
| day | 34.285 | 2.191 | 2.280 | 0.037 / 0.071 / 0.071 | 4.218 / 16.119 |
| twilight | 5.836 | 1.072 | 0.432 | 0.038 / 0.073 / 0.073 | 15.438 / 16.051 |
| night | 3.036 | 3.114 | 0.384 | 0.036 / 0.043 / 0.043 | 2.659 / 3.047 |

Each scene sent two endpoint packets, once per worker/epoch/revision, plus 14 small prepare-request packets. The tool asserts endpoint uniqueness. The maximum observed initial endpoint clone was **34.285 ms**. Its cause was not profiled. Clone cost remains main-thread transport work; a worker-ready callback may dispatch it outside the first compose span. It must not be assumed included in every cold compose number or hidden by amortization.

## Complete preview handover and hydration

| Scene | Cold complete update | Numerical preview inside it | Bright 921-source render | First borrowed-raster view | First hydration | Warm complete update median / p95 / max |
|---|---:|---:|---:|---:|---:|---:|
| day | 266.461 | 201.094 | 10.392 | 13.422 | 0.434 | 8.614 / 12.082 / 12.082 |
| twilight | 202.659 | 135.155 | 13.781 | 12.261 | 0.353 | 8.193 / 10.674 / 10.674 |
| night | 96.527 | 30.117 | 19.888 | 13.323 | 0.253 | 8.770 / 8.898 / 8.898 |

| Scene | Warm borrowed view median / p95 / max | Warm hydration median / p95 / max |
|---|---:|---:|
| day | 0.011 / 0.019 / 0.019 | 0.006 / 0.010 / 0.010 |
| twilight | 0.009 / 0.014 / 0.014 | 0.003 / 0.004 / 0.004 |
| night | 0.012 / 0.019 / 0.019 | 0.005 / 0.005 / 0.005 |

Preserved preview cadence produced eight warm updates per scene, with five retained observations after the first three were discarded. Cold handover performed one measured bright-catalogue render per scene; the warm phase performed none. Hydration registers existing arrays and source associations and is only a small part of the complete update.

Borrowed raw full/gas raster conversion occurs once per immutable raster; the tool asserts that warm handover does not repeat a full-frame encode. Current foreground regional encoding still occurs. Warm handover made 16 canvas writes, including eight full frames, so no repeated full-frame encoding does not mean no full-frame writes.

## Actual displayed-wind acknowledgment

The main steady/gas comparison keeps cloud wind constant. A separate section measures the actual native scalar admission/acknowledgment owner, compatible-scene identity, and original motion integrator with alternating wind/speed targets. Each of 15 acknowledgments per scene changes displayed velocity and closes a positive 37 ms interval using the previous displayed velocity before installing the new record. Independent phase assertions check that ordering. Three initial calls are discarded, leaving n=12.

| Scene | First changed-wind acknowledgment | Warm median / p95 / max | Actual changed acknowledgments |
|---|---:|---:|---:|
| day | 0.020742 | 0.006050 / 0.011978 / 0.011978 | 15 |
| twilight | 0.093111 | 0.005728 / 0.018248 / 0.018248 | 15 |
| night | 0.010206 | 0.005568 / 0.007021 / 0.007021 | 15 |

The scalar acknowledgment copies 14 numbers, not a raster. Native puff rasterization is excluded. This separately warmed microtiming is not added to or subtracted from inclusive host totals, and its different JIT/allocation context does not establish that changing wind is cheaper than unchanged wind. Ordinary transition acknowledgment median/p95/max was 0.021322 / 0.084517 / 0.107843 ms (day), 0.024246 / 0.032700 / 0.044487 ms (twilight), 0.026420 / 0.037256 / 0.076626 ms (night).

## Actual worker-thread latency

The worker benchmark uses real Node worker threads and the pinned full catalogue. Each scene runs 24 hold requests and 24 ease requests, awaiting each response. Accepted UTC advances by a controlled 50 ms step; this is not a 20 FPS wall-clock load test. No initial samples are discarded in this benchmark. The hold phase includes the first request and worker startup. The client uses one active request and one newest pending request; this serial benchmark does not measure sustained overload or coalescing throughput.

| Scene / phase | Main request median / p95 / max | Round trip median / p95 / max | Requests |
|---|---:|---:|---:|
| day / hold | 0.071 / 0.136 / 0.268 | 35.524 / 149.683 / 1001.520 | 24 |
| day / ease | 0.071 / 0.096 / 0.113 | 33.968 / 150.279 / 367.565 | 24 |
| twilight / hold | 0.059 / 0.102 / 0.131 | 25.790 / 132.142 / 865.558 | 24 |
| twilight / ease | 0.058 / 0.117 / 0.177 | 34.892 / 165.543 / 166.342 | 24 |
| night / hold | 0.059 / 0.092 / 0.124 | 19.978 / 126.800 / 749.001 | 24 |
| night / ease | 0.076 / 0.112 / 0.139 | 32.838 / 141.642 / 149.953 | 24 |

The cold-containing hold maxima were 1,001.520 ms (day), 865.558 ms (twilight), and 749.001 ms (night). These are complete response latencies, not main-thread blocking durations. The benchmark does not separately attribute their startup, compute, and scheduling components. Ease round-trip p95 values remain 150.279 / 165.543 / 141.642 ms; moving computation off the main thread does not remove the latency.

| Scene / phase | Fresh full sample + compose: n; median / p95 / max | Cached-stars compose: n; median / p95 / max |
|---|---:|---:|
| day / hold | 2; 145.864 / 618.074 / 618.074 | 22; 33.415 / 72.795 / 78.926 |
| day / ease | 10; 107.673 / 365.071 / 365.071 | 14; 28.655 / 37.801 / 37.801 |
| twilight / hold | 2; 129.947 / 561.228 / 561.228 | 22; 23.338 / 57.549 / 61.155 |
| twilight / ease | 10; 127.768 / 163.410 / 163.410 | 14; 31.529 / 35.063 / 35.063 |
| night / hold | 2; 124.881 / 495.415 / 495.415 | 22; 18.345 / 54.754 / 54.882 |
| night / ease | 10; 102.789 / 147.936 / 147.936 | 14; 29.003 / 39.307 / 39.307 |

Every scene performed two fresh full-catalogue samples during hold and ten during ease: 12 actual samples across 48 requests, with cached stellar planes used for the other 36 responses. Those engine timings include the associated numerical gas/plane composition. They exclude client-side final foreground/publication and do not themselves include the complete RPC round trip.

| Scene | Worker postMessage median / p95 / max | Result handler median / p95 / max | Endpoint packets / requests | Largest 2 ms heartbeat gap |
|---|---:|---:|---:|---:|
| day | 0.043 / 0.072 / 19.307 | 0.053 / 0.163 / 0.227 | 1 / 48 | 20.102 |
| twilight | 0.038 / 0.090 / 20.346 | 0.031 / 0.050 / 0.222 | 1 / 48 | 22.373 |
| night | 0.046 / 0.089 / 1.874 | 0.033 / 0.057 / 0.124 | 1 / 48 | 4.860 |

The actual-thread transport submits its endpoint pair once per scene and carries request metadata on later messages. postMessage maxima were 19.307 / 20.346 / 1.874 ms; small main-request medians do not erase these dispatch spikes, including dispatch initiated by worker readiness. The heartbeat runs without concurrent host composition, DOM or device-Moon work; its gap is not a browser responsiveness or FPS result.

## Memory and copy boundaries

At 325×530, one Float64 RGB plane is 4,134,000 bytes and one RGBA plane is 689,000 bytes. A 185-row foreground uses 1,443,000-byte RGB planes and 240,500-byte RGBA planes.

- Each refined composition allocates a 1,443,000-byte calendar-region RGB result and a 1,443,000-byte foreground RGB result, plus a 481,000-byte calendar mask. Controlled cloud and Moon captures each provide 240,500 RGBA bytes.
- A steady unchanged full sky allocates/writes the 240,500-byte leading RGBA result. A changed prepared full sky allocates 689,000 output bytes, encodes the leading region, and copies the 448,500-byte already encoded tail. A borrowed pair can require another leading cloud-RGBA copy. There is no repeated full-catalogue sampling in this presentation path.
- Main endpoint submission clones flat numerical arrays once per worker/epoch/revision. The worker validates/copies two gas endpoints, precomputes their light planes once, and retains current target diffuse data and one cached direct-star plane. No recursive old frame/transition ancestry is retained by these endpoint slots.
- Worker preparation allocates current gas, full linear output, and (when diffuse light is present) combined background planes, then two encoded RGBA planes. In the measured diffuse case, these per-result planes account for 13,780,000 bytes. The worker transfers their buffers. It copies/transfers one additional 4,134,000-byte stellar plane only when the stellar sample changes; cached replies reuse the client’s previous stellar plane. Target diffuse remains available through the client’s endpoint reference.
- The measured maximum unique typed-array bytes reachable from one returned raster was **22,048,000 bytes** in every worker phase. That includes reused target diffuse and cached stellar planes. It is neither 22 MB freshly allocated per reply nor a bound on process peak memory. Catalogue objects, source lists, validated endpoints, worker caches, host records, in-flight transfer overlap, and garbage-collection retention are outside that metric.
- Source structure retains two endpoint gas/light pairs, one target diffuse plane, and one direct-star plane in this diffuse worker scene: six RGB planes, or 24,804,000 bytes, before transient result arrays and non-raster data. Validation temporarily constructs replacements before discarding old endpoints. No heap/RSS high-water mark was measured.
- Preview hydration registers existing planes and source associations. Inline host counters observe authored typed-array allocations/copies; imported numerical operators report result sizes separately. They are not a complete heap profile, and a zero inline counter does not mean an entire operation allocates nothing.

## Scope and exclusions

Actual authored host bodies run in the Node realm with lexical fixture bindings to avoid contextified-VM global-proxy lookup distortion. Numerical algorithms are the authored implementations. Scene/time, accepted-frame production, foreground capture, canvas writes, mask readiness, and worker transport are controlled host boundaries. The host uses the actual display-worker handler on a queue and asserts preparation is outside measured host spans. The separate worker run uses real Node worker threads.

Excluded from host timings: browser paint/compositing, GPU upload/readback, CSS-mask PNG encode/decode, native cloud puff rasterization, browser worker startup/scheduling, and device-resolution Moon composition including selected-cloud upload/projection. The worker timing includes Node thread startup in the cold-containing phase, but not browser worker behavior. Neither receipt includes simultaneous actual browser host/worker/device-Moon contention.

The bounded ownership and correctness claims rely on their separate functional and mutation evidence. These measurements add cost observations; they do not qualify pixels or prove a universal browser deadline.
