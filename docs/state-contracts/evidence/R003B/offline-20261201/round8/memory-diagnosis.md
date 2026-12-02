# R003B bounded memory diagnosis — qualification remains resource-blocked

## Decision

**No supported complete-population memory configuration has been demonstrated on this host. Hold further full-population retries.** The registered real-sky command already uses `--test-concurrency=1` and its 900-second timeout is unchanged. A single unchanged native-engine test file reproduced a child `SIGKILL`; one bounded containment comparison with `--max-old-space-size=256` also reproduced `SIGKILL`. Neither probe reported an individual test-case result. The cap was proved active in both the supervisor and test child.

The host's aggregate OOM-kill counter increased during both probes and again after the probes. This is strong evidence of active host memory pressure concurrent with the failures. Direct attribution of a particular kill to a particular OOM event is unavailable because cgroup controllers/events, PSI, and kernel kill records are not exposed to this task. An uncaught assertion or test timeout is not what the retained TAP reports. The report does not assert that a full rendering test intrinsically requires more memory than this host can provide, because neither probe completed and the uncapped child was not successfully measured.

The owner stopped `baseline-run-003` at 84 of 88 registered commands after the repeated resource-failure family and retained its failures and interruption record. That status is parent-reported; this diagnostician did not mutate or stop the full run. It is not full qualification. No test timeout, tolerance, case count, assertion, fixture content, expected-failure ledger, product source, or platform network control was changed here.

## Scope and source inspection

Baseline: `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3`, `<WORKSPACE>/r003b-baseline`. Runtime: Node `v24.22.3`. Shell calls used `/bin/bash`, `login:false`, explicit workdir. The repository remained read-only. Diagnostics and logs are external under `r003b-round8/`.

The registered `real-sky-mjs` command in `tests/regression-population.json` is explicitly serial across files (`--test-concurrency=1`). The original retained `real-sky-mjs.log` reports file-level `SIGKILL` for eight files: `native-engine`, `native-first-paint`, `native-preview`, `native-star-preview`, and `spectral-fit-cache-generated`, `spectral-fit-cache-mutations`, `spectral-fit-cache-oracle`, `spectral-fit-cache-state`. The original native-engine file-level failure duration was 9307.504408 ms. Serial scheduling is not a proposed missing fix.

Before executing the diagnostic, these sources were inspected:

- `tests/real-sky/native-engine.test.mjs`: eight tests use the actual retained catalogue and diffuse map. They cover admission, geometry at changed times/locations, physical rendering, explicit fallback, hash rejection, and estimate rejection. The geometry test retains three successive render results before comparison. Engine instances are disposed by the authored test where applicable.
- `real-sky/native-engine.mjs`: constructs the existing diffuse store and resilient bridge, renders a job, derives projected source records, and disposes its store and references. It does not launch additional native-engine test files.
- `real-sky/native-contract.mjs`: the tested view is 325 by 530, with DPR 1 and an 8-CSS-pixel background step. One full RGB Float64 raster plane has 4,134,000 payload bytes before object and allocator overhead. Several planes and intermediate arrays may coexist; this plane size is not a whole-process bound.
- `real-sky/core/src/spectral.mjs`: inner exact-B-V fit cache is bounded at 12,000 entries; spectrum samples have 95 values. These are retained source bounds, not a proof of a live memory ceiling for the whole renderer.

Fixture text sizes read from disk: catalogue 5,511,897 bytes, manifest 1,113 bytes, diffuse map 3,705,048 bytes. These sizes and the source structure justified testing an earlier-GC memory containment hypothesis; they do not prove that 256 MiB is sufficient for complete execution.

## Host constraints observed

Before the isolated probes:

- `/proc/meminfo`: total RAM 10,451,398,656 bytes; available RAM approximately 1.1–1.2 GB; swap total and free both zero.
- Node default `v8.getHeapStatistics().heap_size_limit`: 2,348,810,240 bytes. This exceeds the contemporaneous host-available reading, so the default heap limit does not reserve enough physical headroom for this shared host.
- `process.constrainedMemory()`: 0. This is lack of an exposed Node-detected constraint, not evidence of unlimited physical memory.
- `/proc/self/cgroup`: `0::/`; no cgroup mount line was exposed in `/proc/self/mountinfo`.
- `/sys/fs/cgroup/memory.max`, `memory.high`, `memory.current`, `memory.peak`, swap controls, memory events, and memory pressure were unavailable; `/proc/pressure/memory` was also unavailable.
- Address-space and data `rlimit`s were both unlimited (`-1`). These do not bound host-level available RAM.
- `/proc/vmstat` exposes the cumulative aggregate `oom_kill` count, but no PID attribution.

No other task's private paths or process command lines were read. Process measurements used owned PIDs only; aggregate host memory and OOM counters were permitted by the bounded diagnosis.

## Probe design and exact results

External supervisor: `r003b-round8/monitor-native-engine.py`. It starts only the single test file, samples host memory and owned-process `/proc/<pid>/status` at 100 ms intervals, retains stdout/stderr, and records the child return code. A diagnostic-only 120-second wall bound and a low-headroom stop (host available below 256 MiB while observed owned-tree RSS exceeds 512 MiB) protect the diagnostic. Neither stop fired. These limits do not change any test timeout and would produce an interrupted diagnostic, never a passing test verdict.

Both probes use child environment `NODE_USE_ENV_PROXY=0` from the separately established loopback countermeasure. This file does not make external provider requests. The second probe additionally supplies a task-owned PID-log path to a preload that records only its own PID, PPID, initial memory, and V8 heap limit. It leaves the tests, assertions, imports, and computation unchanged.

| Observation | Default heap probe | 256 MiB old-space probe |
| --- | --- | --- |
| Monitor command | `python r003b-round8/monitor-native-engine.py --label default` | `python r003b-round8/monitor-native-engine.py --label cap256 --old-space-mib 256` |
| Node argv | `node --test --test-reporter=tap --test-concurrency=1 tests/real-sky/native-engine.test.mjs` | `node --max-old-space-size=256 --require <WORKSPACE>/r003b-round8/register-native-engine-pid.cjs --test --test-reporter=tap --test-concurrency=1 tests/real-sky/native-engine.test.mjs` |
| Node supervisor exit | 1 | 1 |
| Retained TAP | File-level `SIGKILL`, no individual test-case results | File-level `SIGKILL`, no individual test-case results |
| TAP file failure duration | 2832.566556 ms | 3815.589769 ms |
| Monitor duration | 3.025 s | 4.116 s |
| Diagnostic stop | None | None |
| Stderr | Empty | Empty |
| Host available at start | 1,221,419,008 bytes | 1,079,369,728 bytes |
| Lowest sampled host available | 1,005,035,520 bytes | 1,071,570,944 bytes |
| Host available after | 1,017,569,280 bytes | 1,413,062,656 bytes |
| Aggregate `oom_kill` counter | 170 → 172 | 179 → 185 |
| Observed test-child peak RSS | Not measured: child discovery unavailable | 280,821,760 bytes (267.81 MiB), sampled `VmHWM` also 280,821,760 |
| Observed owned-tree peak RSS | Supervisor only: 33,419,264 bytes; not a tree peak | 311,615,488 bytes (297.18 MiB) |

### Measurement correction

The first monitor attempted recursive own-child discovery through `/proc/<pid>/task/<pid>/children`, but the sandbox did not expose the Node test child there. Its nominal tree measurement therefore contains only the Node supervisor. The uncapped child's memory demand is **unknown**, and the 33.4 MB figure must not be attributed to the renderer.

The second probe fixes only that observation gap through an external preload. It registered supervisor PID 3 (PPID 2) and test child PID 9 (PPID 3); those exact owned PIDs were sampled. Both recorded a V8 total heap limit of 469,762,048 bytes under `--max-old-space-size=256`. The total heap limit includes spaces beyond old-space and is not a total-RSS cap. This verifies that the requested old-space limit reached the actual test child. At the largest observed sample the supervisor RSS was 30,793,728 bytes and child RSS was 280,821,760 bytes. Samples are 100 ms apart, so an unobserved final allocation peak remains possible.

No V8 heap-out-of-memory diagnostic or JavaScript assertion was retained. The test runner explicitly reports the child signal as `SIGKILL`. The cap did not establish a passing or stable single-file configuration; it must not be promoted to the complete population.

## Shared pressure versus intrinsic test demand

### Established facts

1. Eight serial file children in the original run reported `SIGKILL`, and the single-file default probe reproduced that signal.
2. The one permitted old-space containment comparison also reproduced it, despite verified cap propagation and an observed child peak near 268 MiB.
3. The aggregate host OOM-kill count rose during both probes, with no swap available.
4. A post-probe snapshot at 2026-12-01T16:45:15.273362Z recorded `oom_kill=190`, up from 185 at the end of the cap trial, while this diagnostician launched no further test. The owner had reported stopping its heavy full-run work. This demonstrates continuing aggregate OOM events after the diagnostic child had gone, without identifying the other affected processes.
5. No exposed cgroup or kernel record permits per-event attribution. Aggregate MemAvailable remains around a gigabyte despite concurrent OOM events; it is not an enforceable task memory budget.

### Inferences and limits

The combination strongly supports a resource-constrained shared-host execution problem and explains why an earlier-GC flag alone is insufficient evidence of containment. Direct OOM attribution for this particular test child is not proven, because `SIGKILL` can have other senders and the aggregate counter names none. Hidden or external memory constraints may differ from the visible host MemAvailable reading; the unavailable cgroup data prevents resolving that mechanism.

Actual memory needed to complete all eight native-engine tests is not established. The measured 268 MiB is a lower bound on an interrupted execution's observed RSS, not a successful-completion budget. Source sizes, the absence of extra test-file concurrency, and the lower capped RSS do not justify claiming a large live-data leak or a fixed minimum host RAM requirement.

## Countermeasure disposition

- **Rejected as demonstrated countermeasure:** `--max-old-space-size=256` alone. It was tested once and did not prevent the child SIGKILL.
- **Established prerequisite only:** the earlier `NODE_USE_ENV_PROXY=0` child setting and exact fixture restoration remain necessary for their separately diagnosed failures. They do not resolve this resource block.
- **Supported next action:** move or resume qualification only on an execution host with a stable, enforceable memory allocation and observable resource limits/events, or obtain equivalent resource isolation from the platform. Establish the actual successful single-file budget there before promoting a resource configuration to the registered population. Adequate headroom must be based on a completed measured run, not a momentary free-memory reading.
- **Current local disposition:** resource-blocked; no further full retry or speculative cap sequence is warranted under this diagnostic authorization. Preserve the original failures and interrupted runner state. Keep every registered command, expected-failure ledger, timeout, assertion, and case inventory unchanged.

This is an environment block and a concrete failed-containment result, not a source fix or qualification waiver. A complete registered-population verdict is still required once an executable environment is established.

## Retained evidence

All paths below are relative to `<WORKSPACE>/`:

- `r003b-round8/monitor-native-engine.py`
- `r003b-round8/register-native-engine-pid.cjs`
- `r003b-round8/native-engine-memory-default.json`
- `r003b-round8/native-engine-memory-default.stdout.log`
- `r003b-round8/native-engine-memory-default.stderr.log`
- `r003b-round8/native-engine-memory-cap256.json`
- `r003b-round8/native-engine-memory-cap256.pids.jsonl`
- `r003b-round8/native-engine-memory-cap256.stdout.log`
- `r003b-round8/native-engine-memory-cap256.stderr.log`
- `r003b-round8/native-engine-memory-post-probe.json`
- Original: `r003b-round8/baseline-run-003/real-sky-mjs.log`
- Prior independent cause: `r003b-round8/loopback-diagnosis.md`

## Source identity

- `tests/real-sky/native-engine.test.mjs` — SHA-256 `e295994a6e3dc13d2760c358849973b8fb4fcc02f4b84106e19802539a65c0a9`
- `real-sky/native-engine.mjs` — SHA-256 `3329d6ba031a757c9fa08a5d2af05d1954c919f966d7d97b47ca70d4dbfaa3bb`
- `real-sky/native-contract.mjs` — SHA-256 `571d5ae80de8917cbc981b8ed0aeb1f05458a21a634b619e026799a084514092`
- `real-sky/core/src/spectral.mjs` — SHA-256 `4fcda07d1fc5a210d7d748a4c33518ed3068dbbf25eacf7415fa10abaad14489`
- `tests/regression-population.json` — SHA-256 `497e3b79aa8cf3fa51053300f7326375ef7bcda10a77de358743264e7f2b110f`
