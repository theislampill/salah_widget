# R003B bounded host diagnosis: V1I-03 loopback and R0036 mutant
> Subsequent resource diagnosis: `memory-diagnosis.md` records repeated SIGKILL and a failed 256 MiB old-space containment trial. The loopback startup setting below is a necessary environment correction, but it does not establish a complete-population execution configuration. Further full runs are held pending a supported resource environment.

## Status and scope

Diagnosis of the exact baseline `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3` in `<WORKSPACE>/r003b-baseline`, using Node `v24.22.3`. All shell calls used `/bin/bash`, `login:false`, and an explicit working directory. `AGENTS.md` was read. The repository was read-only for this diagnostician; the parent restored the committed fixture blobs described below. No browser, Windows, GitHub write, build, full-population run, product edit, test edit, ledger edit, or waiver was performed by this diagnostician.

**V1I-03: first actionable cause established with high confidence.** The host enables Node's environment proxy dispatcher before application code. The unchanged guard removes proxy environment variables after that dispatcher has cached proxy URLs. Deleting `NO_PROXY` and `no_proxy` causes the dispatcher to remove the existing loopback exemptions at dispatch time. The request then reaches another loopback port rather than the fixture server. A child-process startup environment of `NODE_USE_ENV_PROXY=0` makes the unchanged four-test isolation instrument pass, including every non-loopback refusal assertion.

**R0036 mutant: original file-level failure not reproduced; root cause remains unclassified.** The unchanged single-mutant harness, with an external observer that preserves its child output, killed the mutant through the expected `R36-14` assertion. The original runner discarded the decisive child TAP and stderr. RAM pressure, a signal, and another child process failure are hypotheses, not findings.

These are bounded diagnostic results. They do not replace the registered runner's complete exact-ledger verdict. The original `baseline-run-003` failure remains retained and cannot be called qualified by these controls.

## V1I-03 observations and controls

The original registered run retained `native-test-glob.log` under `r003b-round8/baseline-run-003/`. It records `V1I-03` failing with `fetch failed` after 5034.9187 ms, alongside five missing R002B receipt errors. The missing receipts and the transport failure are separate causes.

All commands in this section ran from the baseline directory.

| Probe | Exact command / method | Observed result |
| --- | --- | --- |
| Unchanged isolated instrument | `node --test tests/r0036-v1-isolation.test.cjs` | Exit 1; 4 tests, 3 pass, 1 fail, 0 skip. Only V1I-03 fails; 4739.990293 ms for that test, 5093.539693 ms total. Error: `TypeError: fetch failed`, cause `SocketError`, code `UND_ERR_SOCKET`, message `other side closed`. |
| Environment facts | Read only the presence of proxy-related variables and safe booleans; did not print proxy values | `NODE_USE_ENV_PROXY` is present and equals `1`; both case spellings of HTTP/HTTPS/ALL/NO proxy variables are present; `NODE_OPTIONS` is absent. The initial `NO_PROXY` already includes both `127.0.0.1` and `localhost`. |
| Boundary probe | Install the unchanged guard, start an HTTP fixture at `127.0.0.1` on an OS-assigned port, observe `net.Socket.prototype.connect` arguments without changing them, and call `fetch` against the fixture | Fixture received 0 HTTP requests. One socket attempt had a loopback host but a port different from the fixture port. The fetch failed with `UND_ERR_SOCKET` after 4054 ms; recorded remote port also differed from the fixture. Guard refusal count was 0. Proxy values and port numbers were not retained in this probe's printed output. |
| Single-variable startup control | `NODE_USE_ENV_PROXY=0 node --test tests/r0036-v1-isolation.test.cjs` | Exit 0; 4 tests, 4 pass, 0 fail, 0 skipped. V1I-03: 67.722066 ms; total: 504.699178 ms. V1I-02 non-loopback HTTP, fetch, raw socket, and DNS refusal checks all pass. V1I-04 Python isolation also passes. |

The boundary probe used the same server and fetch sequence as V1I-03. Its only added behavior was recording whether each actual socket target matched the fixture and counting fixture requests. It restored the original socket wrapper afterward. The probe's observation was:

```json
{
  "serverRequests": [],
  "socketAttempts": [{"hostIsLoopback": true, "portMatchesFixture": false}],
  "fetch": "FAIL",
  "error": {
    "name": "TypeError",
    "message": "fetch failed",
    "causeName": "SocketError",
    "causeCode": "UND_ERR_SOCKET",
    "remotePortMatchesFixture": false
  },
  "elapsedMs": 4054,
  "guardRefusedCount": 0
}
```

### Mechanism, supported by the exact runtime and guard source

`tools/qa/v1_net_guard.cjs` imports Node network modules and its `install()` removes nine variables: `HTTP_PROXY`, `HTTPS_PROXY`, `ALL_PROXY`, `http_proxy`, `https_proxy`, `all_proxy`, `NO_PROXY`, `no_proxy`, and `NODE_USE_ENV_PROXY`. It then wraps raw sockets, TLS, DNS, HTTP/HTTPS, fetch, and WebSocket. Non-loopback requests are refused; loopback connections remain permitted.

The exact running Node runtime's embedded source was inspected read-only with `process.binding('natives')`, without printing environment values:

1. `internal/process/pre_execution` contains `setupHttpProxy()`. If the normalized `--use-env-proxy` option is enabled and HTTP or HTTPS proxy variables exist, it constructs `new EnvHttpProxyAgent()` and calls `setGlobalDispatcher(envHttpProxyAgent)` before user code.
2. `internal/deps/undici/undici` shows that `EnvHttpProxyAgent` reads the proxy URLs in its constructor and stores proxy agents.
3. That class rechecks `#noProxyChanged` before dispatch; `#noProxyEnv` reads `process.env.no_proxy ?? process.env.NO_PROXY ?? ""`. When the guard deletes both variables, it reparses an empty exemption list. With no exemptions, `#shouldProxy()` returns true. The earlier proxy-agent objects remain alive.
4. `node --help` exposes `--use-env-proxy` as the supported Node option for applying proxy settings to global clients. Runtime source states that `NODE_USE_ENV_PROXY` is normalized to this option.

This explains all observed facts: the guard installed successfully, refused its non-loopback negative controls, did not refuse this target because the proxy endpoint itself was loopback, and the fixture never received the request. Removing the environment variables late did not remove the already created dispatcher. Adding more loopback names to `NO_PROXY` at shell startup would not address this sequence because the guard deletes that variable before dispatch.

### Countermeasure and local versus systemic disposition

For the next authorized offline full population, the parent will set **child environment `NODE_USE_ENV_PROXY=0` before Node startup**, with the restored exact committed fixtures. The existing test guard continues to own the isolation instrument's network policy, and all its refusal assertions remain active. No external platform network control, shared shell environment, proxy server, or repository source is modified. This diagnosis does not recommend or authorize external requests that evade platform controls.

The demonstrated cause is local to the startup configuration and the guard/dispatcher interaction on this host. It reproduces on the unchanged baseline, before any R003B candidate qualification credit. The interaction can affect any identical process started with that proxy configuration, so it is a systematic environment setup issue for repeated runs on this host. No broader platform or product defect is inferred. The control proves only that this instrument can run with its intended loopback isolation under the scoped child setting. Baseline, S1, and S2 still need the complete registered population and their exact ledger verdicts under the declared environment; no gate is waived.

## Sparse checkout fixture dependencies

Read-only searches covered repository `tests/` and `tools/` source references to the excluded evidence trees, the registered population entries, the R002B direct receipt reads, the R0007 delivery-template import, and the V1-pages test setup. The parent restored the following 18 exact committed JSON blobs across baseline/S1/S2. This diagnostician independently checked the baseline's on-disk bytes against its Git index using Git blob SHA-1. Every listed baseline blob matched. This independently verifies baseline presence and identity; the parent's S1/S2 restoration is not re-attested here.

| Repository-relative fixture | Bytes | Git blob SHA-1 | Matches baseline index |
| --- | ---: | --- | --- |
| `docs/state-contracts/evidence/R002B/hosted-43366170074/RUN.json` | 1136 | `dd006480df6585ccecaa3dc7a799d7c2069541ad` | true |
| `docs/state-contracts/evidence/R002B/hosted-43366170074/base-payload.json` | 3287 | `3ecc3b634dade657210cdad9340c200f5a9d5c27` | true |
| `docs/state-contracts/evidence/R002B/hosted-43366170074/candidate-payload.json` | 2841 | `d9748f6d667cf37c31987c64da272d4487ded584` | true |
| `docs/state-contracts/evidence/R002B/hosted-43366170074/published-diff.json` | 525 | `6588654d33fcacead61f730a120829c4d02e8d03` | true |
| `docs/state-contracts/evidence/R002B/hosted-43366170074/candidate-source.json` | 502 | `e23e9d4f2e31a231cb09120ae2f65259a419064a` | true |
| `docs/state-contracts/evidence/R002B/hosted-43366170074/base-source.json` | 378 | `93a429a31dbe629f6381581dde8aa01ca51c5fa4` | true |
| `docs/state-contracts/evidence/R002B/hosted-43368101308/RUN.json` | 1246 | `0bfbb2533b0d578402949f512bc5641974a24c3b` | true |
| `docs/state-contracts/evidence/R002B/hosted-43368101308/base-payload.json` | 3287 | `44f71df8d81cb614db4dd111e6621f63f9d1f53d` | true |
| `docs/state-contracts/evidence/R002B/hosted-43368101308/candidate-payload.json` | 2841 | `49dc800247e8cb30b83936aaaff184e4d65742c0` | true |
| `docs/state-contracts/evidence/R002B/hosted-43368101308/published-diff.json` | 525 | `5bc8ffab6f0d874b3b71479b9fb2ef77f362641f` | true |
| `docs/state-contracts/evidence/R002B/hosted-43368101308/candidate-source.json` | 488 | `7f6ff40b934c38e7edc1ef241c683340bd60710c` | true |
| `docs/state-contracts/evidence/R002B/hosted-43368101308/base-source.json` | 368 | `9e36746ff08b54176d185bfba969719607c01409` | true |
| `docs/state-contracts/evidence/R002B/config-e11bdd3d/ci-build-pages-payload.json` | 25178 | `31668b6f79c059b659c85547141140a6989399ab` | true |
| `docs/state-contracts/evidence/R002B/m1-c696b39f/m1-deployed-artifact.json` | 32534 | `0766ef9153e2cea3c20f7037637791eb9ca1d258` | true |
| `docs/state-contracts/evidence/R002B/m1-c696b39f/g02-m1-m2.json` | 2662 | `f347957d49c7ce43d98f912773088dc4b0939fc9` | true |
| `docs/state-contracts/evidence/R002B/stage1-deployed-envelope.json` | 1703 | `3644747f38836a0dc0a6d681f3c878b23456d6a4` | true |
| `docs/state-contracts/evidence/R0007/delivery/request.template.json` | 1909 | `520988e42d91ea9e36b4a6a269d0d65065703d06` | true |
| `docs/state-contracts/evidence/R0037/config-0f846f7e/deployed-pages-payload.json` | 45689 | `666da03e35723e6c1e1192f53d6785799a5ee1a8` | true |

`tests/r002b-pages-payload.test.cjs` directly consumes the 16 R002B receipts, including six files in each hosted-run directory. `tests/test_r0007_public_delivery.py` imports `R0007/delivery/request.template.json` before running its pure mocked controls; it is required by registered command `py-test_r0007_public_delivery`. `tests/test_verify_v1_pages.py` copies both the current R002B configuration receipt and historical R0037 deployed receipt during every test setup; the R0037 file is required by registered command `py-test_verify_v1_pages` even though the current root `_config.yml` uses the R002B digest.

Two additional omitted paths were found in the legacy helper `tools/verify_r0017_pages_payload.py`: `docs/rlgwo-execution/20261014/R000C/README.md` and `docs/rlgwo-execution/20261014/R0017_READINESS.md`. They are absent in baseline. The registered R002B test reads that helper as source to reject assert-based guards; it does not execute the helper against the checkout. No registered command invoking that legacy verifier was found. Therefore these two paths are not established required fixtures for the registered population and were not requested for restoration. References to other evidence trees in provenance strings, mocked test data, and excluded native recipes were not treated as live file dependencies.

No further absent committed evidence fixture required by the registered source paths was identified in this bounded static check. The complete runner remains the executable check for any dependency missed by static inspection.

## R0036 single-mutant follow-up

Original evidence: `r003b-round8/baseline-run-003/r0036-mutations.log` records `geo-current-ignores-supersession` as `SURVIVED`, child exit 1, with only the absolute `tests/r0036-diagnostic-purity.test.cjs` filename in `failed`. It does not contain the named `R36-14` discriminator. The other 27 rows were reported successful by the parent. The unchanged harness derives `failed` only from child stdout lines beginning `not ok`, records no raw stdout/stderr/signal/error, and deletes the disposable copy. Consequently the original receipt cannot establish why that file-level result occurred.

The one isolated diagnostic command, with the original inherited proxy environment unchanged, was:

```bash
node --require ../r003b-round8/capture-r0036-child.cjs tests/r0036-mutations.cjs --work ../r003b-round8/r0036-isolated-work --only geo-current-ignores-supersession
```

Working directory: `<WORKSPACE>/r003b-baseline`. Stdout was retained as `../r003b-round8/r0036-isolated-mutant.json`. The external preload wraps `child_process.spawnSync`, calls the original with the exact arguments, records its returned output and metadata, and returns the original result unchanged. It changes no repository byte, test assertion, child argv, or child environment. The official harness's `--only` path intentionally omits its four unmutated controls; this is a diagnosis, not the registered mutation gate.

Observed outcome:

- Harness exit 0: one row, one mutant `KILLED`, zero survived, zero setup errors.
- Child argv: `node --test --test-reporter=tap <WORKSPACE>/r003b-baseline/tests/r0036-diagnostic-purity.test.cjs`.
- Child exit 1, signal null, spawn error null; stdout 3924 bytes, stderr 0 bytes.
- TAP: 10 tests, 9 pass, 1 fail, no skip/cancel/todo; duration 5543.177002 ms.
- The failed test was exactly `R36-14 geolocationLastErrorCurrent is true only while the erroring GPS attempt still owns the location intent`; assertion `true !== false`, code `ERR_ASSERTION`.
- Parent-process available-memory snapshots were 1450799104 bytes before and 1202757632 bytes after the child. They describe this later isolated run only and cannot establish memory state or a kill in the original run.

Retained diagnostic evidence, all outside the checkout:

- `r003b-round8/capture-r0036-child.cjs`
- `r003b-round8/r0036-isolated-mutant.json`
- `r003b-round8/r0036-isolated-child.json`
- `r003b-round8/r0036-isolated-child.stdout.log`
- `r003b-round8/r0036-isolated-child.stderr.log`

**Actionable finding:** the original mutant result lacked the named assertion because the child produced only a file-level failure entry; the original observation channel discarded the facts needed to classify that failure. The later isolated run demonstrates that the unchanged mutant and discriminator still behave as expected in that run. It does not establish the original child failure's cause. A Node child crash, signal, initialization exception, or resource pressure cannot be selected among without raw original output. Do not relabel `SURVIVED` as a product escape or an OOM event based on this receipt alone.

If the issue recurs in the next complete run, preserve the affected child TAP, stderr, status, and signal using an external observer and diagnose that recorded failure. The supplied observer uses one fixed output prefix and is intended for this one isolated harness invocation; do not preload it across the full population where records could overwrite one another. The registered rerun must still report its own complete verdict.

## Source identity and completion boundary

| Baseline source | SHA-256 |
| --- | --- |
| `tests/r0036-v1-isolation.test.cjs` | `010c5708c06c20b33776fc78c4ba8484826206465269790a6e0d720849963376` |
| `tools/qa/v1_net_guard.cjs` | `2b00cb52a72384862156f7ba771bc5daedcb420780b05b84cf8366962b4affab` |
| `tests/r0036-mutations.cjs` | `ad2aec8cb50c35cd587427a97503de4d8b533a4ae539df99d669b3184f9367db` |
| `tests/r0036-diagnostic-purity.test.cjs` | `d774638482b47abcf7454f1b0a19526199829a110de823884576988c725e5148` |

No product or test edits were made. The original failing run remains retained. This report grants neither full-population PASS nor readiness/closure authority. Its supported recommendation is the scoped offline child startup setting, exact fixture restoration, and a new complete registered qualification run. The R0036 original file-level failure remains explicitly unclassified pending complete-rerun evidence.
