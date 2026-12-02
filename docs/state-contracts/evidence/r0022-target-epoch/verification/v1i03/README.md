# V1I-03 loopback fetch: inherited Node proxy dispatcher

The unchanged V1I-03 test fails on both the candidate and clean exact `8fb2ed0ed200161a5aedc33a7aa66d145c660c3f` under the inherited environment. Both pass when the launched Node process omits only `NODE_USE_ENV_PROXY`. This is a reproducible interaction between the existing isolation guard and this runtime's proxy bootstrap, rather than an epoch-product regression.

## Exact outcomes

| Source | Inherited startup environment | Only `NODE_USE_ENV_PROXY` omitted |
| --- | --- | --- |
| Candidate | 0 pass / 1 fail, `TypeError: fetch failed` | 1 pass / 0 fail |
| Exact clean 8fb2 | 0 pass / 1 fail, `TypeError: fetch failed` | 1 pass / 0 fail |

The test and guard are byte-identical between sources:

- `tests/r0036-v1-isolation.test.cjs`: SHA-256 `010c5708c06c20b33776fc78c4ba8484826206465269790a6e0d720849963376`.
- `tools/qa/v1_net_guard.cjs`: SHA-256 `2b00cb52a72384862156f7ba771bc5daedcb420780b05b84cf8366962b4affab`.

`RECEIPTS.json` records the commands, runtime versions, file identities and log hashes. All four TAP files contain complete one-test invocations. No broader tests were run for this diagnosis.

## Observed cause

The runtime is Node `v24.22.3`, with bundled Undici `7.30.2`. The inherited environment contains the proxy variables and `NODE_USE_ENV_PROXY`; it has no `NODE_OPTIONS` override.

Node's builtin `internal/process/pre_execution` calls `setupHttpProxy()` before application code. When its normalized `--use-env-proxy` setting is enabled, it constructs an `EnvHttpProxyAgent` and installs it as the global fetch dispatcher. The agent captures the proxy endpoint during construction. Deleting the environment variables later does not replace that dispatcher or discard its proxy agent.

The unchanged test installs `v1_net_guard.cjs`, which deletes proxy variables, including `NO_PROXY` and `no_proxy`, and then enforces loopback-only destinations. Undici's existing agent rereads the no-proxy environment when it changes. Once those entries are empty, its `shouldProxy` path returns true for the loopback URL. The two runtime-source excerpts in this directory show the bootstrap and routing behavior directly; no runtime implementation was changed to obtain them.

The passive diagnostics-channel trace makes the route concrete:

1. The test server listens on `127.0.0.1:45923`.
2. Fetch creates the intended GET for that address.
3. Its inherited proxy dispatcher sends CONNECT through a different local endpoint, `127.0.0.1:39017`.
4. The underlying socket remains connected to port 39017 and closes with `UND_ERR_SOCKET`, message `other side closed`.
5. The fixture server observes **zero connections and zero requests**.

These ports belong to that one diagnostic run and are not fixed configuration. The guard reports **zero refusals**: both the requested fixture and inherited proxy are loopback addresses. A separate unchanged-guard `http.get` control reaches its fixture directly and receives `200` with body `ok`. Thus ordinary loopback serving works; the failure is the preexisting fetch proxy route, not a refusal of loopback by the guard.

## Reproduction and controlled invocation

Run the same command from each source tree:

```sh
node --test --test-reporter=tap --test-name-pattern='V1I-03' tests/r0036-v1-isolation.test.cjs
```

The explicit startup control is:

```sh
env -u NODE_USE_ENV_PROXY node --test --test-reporter=tap --test-name-pattern='V1I-03' tests/r0036-v1-isolation.test.cjs
```

Only Node's pre-bootstrap automatic proxy flag is removed for that launched process. The remaining inherited proxy/security environment is supplied unchanged; the test's existing guard still installs and performs its own intentional environment cleanup and loopback-only checks. No test assertion, guard implementation, proxy endpoint, permission, ledger or security policy was modified. The direct controlled reruns passed on both sources.

The integration owner can use the same explicit prefix for the offline registered runner so its child Node processes start under this documented control:

```sh
env -u NODE_USE_ENV_PROXY python tools/cp9/run_native_regressions.py <the-existing-runner-arguments>
```

That broader run is separate evidence; the one-case controls here do not assert its result.
