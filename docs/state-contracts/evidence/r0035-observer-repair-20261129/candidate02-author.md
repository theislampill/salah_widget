# R0035 observer candidate02 repair packet

**Frozen implementation; focused pure controls pass. Independent receiving and actual Chromium behavior remain separate.**

Root authorized this second repair after independent receiving identified two material gaps in candidate01: missing or contradictory PW terminal outcomes could still join an actual empty 503 body, and the rejecting proxy retained 1,200 raw denied attempts without a population bound. Candidate01 remains preserved as the reviewed failing subject. This packet does not relabel its earlier green controls as sufficient acceptance.

Work continued under root-owned continuity receipt `refs/implementaudit/continuity-receipts/salah-successor-20261129/G0007@cfd58e9a4b032378d86e38e8ef4ac9df187f80ab`. This author changed only the four assigned caller/test files. Root retains registry, documentation, plans, commits, publication, integration, browser execution and acceptance. No browser, supervised process, listening server or network request was launched by these controls. Pure callback tests create an unbound HTTP server object and invoke its actual registered handlers.

Final private readback/manifest preparation resumed under root-verified `G0008@679c440c6e61f2ade4203970b364fbc5835de1f1` after a root checkpoint changed bound continuity-state bytes. The frozen source did not diverge and the suites were not rerun for that gate.

## Exact source and test result

Complete actual source/test/dependency bytes were saved **before** the green execution in `check-02a/subject/`. Its manifest SHA-256 is `f8931d77d859cf38dcc05a2886bfc6edad5833ee72a63fe40677759da4196fad`. Source post-readback is unchanged.

| Path relative to `r0035/` | Bytes | SHA-256 |
|---|---:|---|
| `tools/qa/r0035-observation-driver.cjs` | 46032 | `5406bae4cd7eba0a29e2d1ebc09d8b768ce88407d27b8f3434705d82ebdbab10` |
| `tests/r0035-observation-driver.test.cjs` | 33469 | `a7513525dbb095fcaefcde24db7085becff76715c6a0fb09438e2781524bb4fd` |
| `tools/qa/run-r0035-observation.py` | 37609 | `ead87829161dfdab217f6657174cd78911b88221b8ab94982085360998c700bf` |
| `tools/qa/test_r0035_observation_wrapper.py` | 28141 | `3062daddca7c0d3560bec4b4299cc065bc1a74c1d464714feb0f9373fab6fcb5` |

| Actual execution | Result | Evidence |
|---|---|---|
| `node --test --test-reporter=tap tests/r0035-observation-driver.test.cjs` | **46 PASS**, no failures, cancellation, skip or TODO; exit 0 | `check-02a/driver.stdout.log`, stderr and execution JSON |
| `python3 tools/qa/test_r0035_observation_wrapper.py -v` | **32 PASS**, exit 0 | `check-02a/wrapper.stderr.log`, stdout and execution JSON |
| Actual observer kernel, PW callbacks and proxy callback to actual parent validator | Finished and allowed-failed 503 cases both return **errors=[]**, both processes exit 0 | `observer-kernel-witness.json`, `observer-parent-receiving.json`, scripts and execution JSON |
| Four-file whitespace check and final source readback | Exit 0; frozen sources match | `source-readback.json` |

Node was `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node` with `NODE_OPTIONS` and `NODE_PATH` absent. The Python executable and exact argv are retained in each execution JSON. The controls are browser-free and do not acquire PID-fds; existing filesystem controls require ordinary symlink support. This is not a full registered source-population regression result.

## Narrow changes

### Explicit terminal agreement

The actual context `requestfinished` and `requestfailed` callbacks now append an explicit bounded `pwTerminals` record for each actual PW request identity. One terminal is required. Absence of a failure field cannot stand in for a finished event.

The observer requires the PW and auxiliary states to match. If both failed, the terminal error text, PW row diagnostic and auxiliary diagnostic must match exactly. Only the existing declared zero-byte 503 fixtures may qualify as failed; actual same-session 503 body receipt is still mandatory. Source and prayer failures remain disqualifying. Error text is bounded at 4,096 characters.

Duplicate or conflicting terminals, a missing terminal, an event during close, an event at or beyond the deadline, truncated diagnostics, or mismatched states/text prevent admission. The first two observed terminals are retained; further duplicates set an explicit truncation marker. Event handlers remain active through ordered cleanup. The parent independently validates this receipt structure, census, timing and agreement; it does not independently re-acquire any body.

### Combined bounded attempt ledger

One shared ledger now owns unique PW request identities and **every raw proxy attempt**. The total ceiling is 512: PW identities plus raw HTTP/CONNECT proxy attempts. The auxiliary population is the complete join of PW identities and is not counted again. Repeated proxy attempts each consume one count; they are not deduplicated.

Both actual HTTP and CONNECT callbacks use the same bounded recorder. Method strings are limited to 32 characters and URL strings to 8,192 before retention. Population overflow and oversized strings are counted, retain failure/truncation markers and prevent a positive result. At most the allowed raw population is appended. The ledger also prevents a later new PW identity from bypassing a budget already consumed by proxy attempts.

The parent requires the exact attempt-ledger schema, limits, complete PW/proxy/retained/total counts, no overflow/truncation/errors, and only the declared denied font CONNECT destinations. Its count checks include the combined 512 boundary. A proxy refusal is not claimed to be a fulfilled product response or process-wide network isolation.

The source/body hashes, actual body custody, finite CDP session/command/body limits, explicit Celsius fragment, original PNG decoding, generated-input posthash, exact common lock owner and unchanged supervisor/process cleanup requirements remain required. No product, generated renderer, admission core, canonical PNG, capability or supervisor source was edited.

## Actual red-before-green evidence

`red-02a/subject/` contains full actual pre-execution copies of all four files and their three declared dependencies. Its manifest SHA-256 is `3fc265f43ac0aa3576d10c9f27fec745ebf0df425ac21b2100239ed524e908e6`.

The new tests ran against candidate01 production: driver `33240defeb1542a3909e1d622c275bd1a6ca3a6229aee64f32c880b7ab1f105d` and parent `151230549abeb7bb1468fe488f14394c24c9f548fea2a32e55b1e236293787de`.

- Driver red execution: **33 passed / 13 failed**. Six terminal-conflict cases failed with “Missing expected rejection.” The callback/ledger controls failed because the required production APIs were absent. These API failures are not misrepresented as prior executions of nonexistent callbacks.
- Parent red execution: **25 passed / 7 failed**. It accepted absent/conflicting terminal evidence and invalid combined proxy counts/retention. The matching finished and allowed-failed cases already passed.
- The same test bytes then passed against repaired production: **46 driver / 32 parent**, with complete input copies and unchanged post-readback. No earlier output was replaced or manufactured by a rerun.

Independent reviewer probes and their original outputs were copied intact into `independent-review-01/`; its acquisition manifest SHA-256 is `125f7331155cef103b696e19717fe6c184248561ab2cc66ec26a9485050e2c48`. They are attributed to the independent reviewer and are not included in this author's test counts. Their recorded candidate01 terminal counterexamples and 1,200-proxy observation remain preserved.

The earlier implementation's intermediate WIP preimage limitation remains unchanged: its execution logs/digests were retained, but some complete intermediate source/test files were not. Root's partial read of the earlier `88cae02a…` driver did not recover that whole subject. The published `407d8f999da25a94830b20f1283d1c3b6faf2af5` preimages and candidate01's complete final copies remain in `../r0035-observer-repair-407/`; this second repair has complete pre-execution snapshots for both its red and green runs.

## Dependencies and remaining limits

The unchanged actual-config test input is `config.js`, SHA-256 `685bb0f001502dc9f1afbf03b4eb173a8a5b4aaf35f4b85c16e1565a1335159f`. Captured dependency identities also include the existing core `072f8794592c951968026d8254f63f6527b888e50deef6b7520432646c364384` and canonical PNG decoder `9d8209913ff7b4fdeb0aed737932391c0b215645017a693acb4222917036e567`. Root owns their registry binding and source-gate result.

The actual receipt seam uses three synthetic source resources, one declared empty 503 and one raw denied font proxy attempt in each of two cases. It executes the real kernel, real PW terminal callbacks, real proxy callback and real parent receiving validator. Only transport/request/socket boundaries are doubled. It is not product or browser evidence. Its original witness SHA-256 is `39f4c463dff32d0a3b7fbf47a59bafc538f22f9b694c64713aa9a1eaef364c23`.

Exact CFT nonflattened worker transport, coexistence with Playwright's holds, actual target request correlation, large-body availability and aborted 503 body availability remain unverified. Strict terminal disagreement or unavailable 503 bodies will fail the prospective acquisition. No normalization, fallback body, replay or relaxation is introduced. CDP suspension/resume, buffering and hashing remain declared diagnostic effects; no native startup performance, exact compositor publication, physical/perceptual fidelity or owner acceptance is claimed.

The initial ordinary01 failed receipt and original plans remain unchanged. The next action is root-owned independent receiving of these exact four files, followed by root's source/recipe/plan reconciliation and any separately authorized bounded actual experiment.
