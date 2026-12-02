# Final registered invocation

```sh
env -u NODE_USE_ENV_PROXY python tools/cp9/run_native_regressions.py --output docs/state-contracts/evidence/r0022-target-epoch/registered-release --select native-runner-contract native-test-glob r0008-timezone r0017-transport r001d-diagnostics real-sky-mjs real-sky-cjs real-sky-native-head-handoff moon-tests-cjs real-sky-r0034-a1-aureole-lattice real-sky-r0035-scintillation
```

Observed runner exit: 3; `VERDICT PASS_WITH_DECLARED_FAILURES (4)`.
The four existing TODO entries are not passes. Disposable child test temporary
directories were removed after the completed receipt; original logs/results remain.
