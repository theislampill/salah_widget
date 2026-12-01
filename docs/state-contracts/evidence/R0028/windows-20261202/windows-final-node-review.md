# Final hosted Windows Node evidence — independent readback

## Finding

The final hosted Windows artifact records **all 50 Node runtime controls passing** at
`cf69ab4994e603fb7ccb8cd37d0fd508d5bd62c8`. The three originally reported Node failures now have successful control outcomes:
the sanitized shell retains its descendant exception, clean environments preserve the private observer
and user options, and both runtime-authority mutation seeds have healthy baselines followed by owned
assertion failures. This is a read-only inspection of retained execution evidence; no tests were rerun
and no source was changed for this review.

The enclosing six-command evaluator receipt is **PASS**, with 307 tests, zero setup errors and
`sourceUnchanged: true`. The Node controls are 50 cases within the 127-test outcome-model command;
they are not 50 additional tests. This receipt is a focused evaluator run, not the whole registered
product population.

## Exact source and artifact

| Field | Recorded or checked value |
|---|---|
| Hosted run / job | `46682810466` / `142768546868` |
| Artifact ID | `15507686026` |
| Download inspected | `r28-windows-final.zip` |
| Archive bytes / members | 4,523,627 / 1,752 |
| Archive SHA-256 | `97985fed12ab49d72819fa462287f4e382d5b680af55233cd250915d2d481f96` |
| Source commit | `cf69ab4994e603fb7ccb8cd37d0fd508d5bd62c8` |
| Source tree | `53f5b80044e72dfe31528259b5b47ebbe4d54822` |
| Working overlay | Empty |
| Invocation | `a42bc80e-07c7-40a9-8406-d59b079c5247` |
| Start timestamp | `2026-12-01T15:45:31.577727+00:00` |
| Recorded platform | `Windows-10-10.0.26100-SP0` |
| Python / Node | `3.11.9` / `v24.14.0` |
| Runner SHA-256 in receipt | `91b9eee7d9600bbc1c38d6247c99dc5888ca410acd1c0bb1388d48823bfdb310` |

Run, job and artifact identifiers are the coordinator's download provenance. The archive digest,
commit, tree, host, invocation and results were read or recomputed from the supplied artifact.
The primary member is `receipt with spaces/results.json`; the Node callback outcomes are in
`commands[name=py-test_r0028_outcome_model].output.evidence.cases`, selected by
`module == "test_r0028_node_runtime"`. All 50 selected states are `pass`.
The accompanying member `receipt with spaces/py-test_r0028_outcome_model.log` has SHA-256
`ddc09b5df415fbb784d0e334414cd1ad0caa471657ffd65af30ac68eb872dcd4` and corroborates the callback outcomes.

**Member convention below:** every relative member begins beneath `receipt with spaces/` in this
same archive. Directory prefixes are stated explicitly so a reader can locate the unchanged raw
records without relying on current workspace paths.

## Original Node controls

### Sanitized shell must retain a real descendant failure

Member: `tmp/debug/node/case-3dx5jvqk/1/receipt/results.json`.
Control identity: `tmp/debug/node/case-3dx5jvqk/control.json`.
The executed script is `tmp/debug/node/case-3dx5jvqk/1/child.cjs`.

The parent exited 0 after requiring the descendant's stdout marker and exit 1. The typed launch
records an actual `cmd.exe` invocation with `/d /s /c` and the Windows command quoting. The parent
observed a launched child, code 1 and no signal. Two runtime streams are retained. The descendant's
`uncaught` event is `5ef374d1-83ea-4498-ae31-09e757bb4205:1`, with message
`shell descendant failure`. The fixture runner returns the required **FAIL**, with
`sourceUnchanged: true`. The outer regression control therefore passes: a passing wrapper no longer
loses the deliberately failing descendant in this execution.

### Clean environments preserve both user options and the observer

Prefix: `tmp/debug/node/case-9gzb8np5/1/`.
Read `child.cjs`, `child.log` and the seven members under `events/`.

The fixture uses the Windows spelling `Node_Options` for `--no-warnings` and executes real descendants
through all six APIs: `spawnSync`, `execFileSync`, `execSync`, `spawn`, `execFile` and `exec`.
All seven process streams, including the parent, end with code 0. There are no uncaught/rejection
observations, and `child.log` is empty. The script's stdout, warning-suppression and environment
immutability assertions completed successfully; the outer typed unittest outcome is `pass`.

The related inherited-environment control at `tmp/debug/node/case-m8i4z4gy/1/` has three streams,
all ending at 0, and an empty log. The Windows-valid preload-path control at
`tmp/debug/node/case-j2j0mxep/1/` has two streams, both ending at 0, and an empty log.
These are native Windows observations; the separate POSIX literal-tab filename reproduction remains
in the historical Linux red/green archive.

### Runtime mutation authority

Result member: `tmp/debug/node/case-uh4s9k98/mutations/results.json`.
Its `allPassed` field is true, with both seeds marked `killed`.

| Seed | Healthy baseline exit | Mutant exit | Owned failure callbacks | Error callbacks |
|---|---:|---:|---:|---:|
| `typed-runtime-failure-ignored` | 0 | 1 | 7 | 0 |
| `node-preload-omitted` | 0 | 1 | 1 | 0 |

Each baseline and mutant has one started witness test, complete runtime and unittest evidence,
matching witness identity, owned outcomes and unchanged witness source. Baselines have zero failure
callbacks. The failures counted as kills are assertion callbacks, not import/setup errors or a
printed footer. The selected source SHA-256 is
`d2a1ba211ca3241589f7d3589235c94c0c3f3c52d95a447e24e59cfa445bce13`;
the witness source SHA-256 is
`e638951312ab8309896556d51cb18a64562f1b33e4af26eaa742b4a3e14c63e3`.

| Seed | Baseline witness member | Mutant witness member |
|---|---|---|
| `typed-runtime-failure-ignored` | `tmp/m-rqgy9ail/rb/witness.json` | `tmp/m-rqgy9ail/rm/witness.json` |
| `node-preload-omitted` | `tmp/m-xodo7jcm/rb/witness.json` | `tmp/m-xodo7jcm/rm/witness.json` |

The four raw logs are `baseline.log` and `mutant.log` beneath each of these exact prefixes:

- `tmp/debug/node/case-uh4s9k98/mutations/typed-runtime-failure-ignored/`
- `tmp/debug/node/case-uh4s9k98/mutations/node-preload-omitted/`

All four log digests and four witness-file digests were recomputed and match their result records.

## Additional descendant and debug controls

The misleading-preload-title control at
`tmp/debug/node/case-angvmno7/1/receipt/results.json` records the required **FAIL**, parent exit 0,
child exit 1, two streams and typed `user-option descendant failure`.
The real Windows `.cmd` shim control at
`tmp/debug/node/case-ij9n7oag/1/receipt/results.json` likewise records **FAIL**, parent 0,
child 1, two streams and typed `shim descendant failure`. Both outer controls pass.

### Debug keeps JSON protocol output unchanged

The four receipts are under `tmp/debug/node/case-_0ac4l30/<number>/receipt/results.json`:

| Number | Protocol | Debug | Fixture verdict / exit |
|---|---|---|---|
| `1` | `json-cases` | Off | PASS / 0 |
| `2` | `json-cases` | On | PASS / 0 |
| `3` | `json-lines` | Off | PASS / 0 |
| `4` | `json-lines` | On | PASS / 0 |

Each receipt's raw command log is its sibling `probe.log`. The off/on fixture scripts and raw
command logs are byte-identical within each protocol pair. No command log contains the debug prefix.
The enabled runs retain one diagnostic JSONL file each, outside the runtime event directory:

- `tmp/debug/node/case-_0ac4l30/2/receipt/runtime/probe/diagnostics/776d2740-a3b4-4372-bd8b-28a7f98dd8e0.jsonl`
- `tmp/debug/node/case-_0ac4l30/4/receipt/runtime/probe/diagnostics/ea48b0ba-fd86-47b2-890c-03945724612e.jsonl`

### Child keys, channel and preload are recorded separately

Prefix: `tmp/debug/node/case-df4vdnni/1/`.
The raw `child.log` is empty. Four process streams end at 0 without an uncaught/rejection event.
Two diagnostic files contain three launch records, covering the parent's direct and shell launches
and the descendant's own child launch:

- `diagnostics/3b402518-f751-4d4a-b65a-d308f790fdef.jsonl` — two records; SHA-256
  `e55413aa800ec7eb794eda7b7f30f006b01dcbd732dccde18e6f953fbfb77afd`.
- `diagnostics/55aa96b3-5409-47d0-817b-28dadaca7989.jsonl` — one record; SHA-256
  `f4820e4064748aed5cbb54b13d90f6d98b689505016070577c6f42818c365163`.

Every record names the expected private event directory and the loaded
`tools/cp9/node_runtime_evidence.cjs` path. Each `environmentKeys` array contains `NODE_OPTIONS`,
`SALAH_EVIDENCE_DIR`, `SALAH_EVIDENCE_TOKEN`, `SALAH_EVIDENCE_NODE_PRELOAD`,
`SALAH_EVIDENCE_DEBUG_DIR` and the fixture's `RUNTIME_PRIVATE_VALUE`. No fixture sentinel value is
present. The shell command string is omitted (`executable: null`); the two direct-launch records
name the actual Node executable. The descendant file demonstrates propagation through a sanitized
environment, without mixing optional diagnostics into either output or the evidence event channel.

## Integrity checks and limits

This review compared **92 selected extracted files** byte-for-byte with their exact ZIP
members. The archive digest matches the coordinator's download digest. Selected command-log,
producer/event-source and mutation witness/log digests match their captured records.

The copied Windows Node observer has SHA-256
`645b0b91ce4d8002aa025aef99db6232b00b6bd7934175a1eb726af0c0205227`. Removing only its 641 CRLF line endings
produces byte-for-byte the Node source at the stated commit, SHA-256 `5b790ab4dc374a01ed9cb43ff194cb1e56498e4e6ccbf8bd1b95d00391f9e656`.
The comparison explains the platform byte difference; the receipt itself continues to bind the
actual Windows bytes.

This review confirms the selected behavior at the exact hosted commit and tool versions. It does
not establish the cause of every earlier user-reported PR187 failure, certify all Windows versions,
qualify the whole registered product population, supply native visual evidence, or authorize merge,
deployment, acceptance or closure. The coordinator's separately recorded whole-population Linux
execution and other work-order obligations retain their own evidence boundaries. No test execution
or source mutation was performed during this readback.
