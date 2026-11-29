# Ownership and B0 source custody — concrete adaptation plan

Report state: FINAL

**Disposition: prepared template only.** This packet does not approve or execute source publication. It contains no final workflow YAML, bundle carrier, source commit, final row inventory, or new hosted/native result. Root remains the sole controller; its latest reported continuity is G0011. This author's only persistent writes are the assigned `intake/ownership-custody/` directory and assigned resource record.

## Bound baseline and inherited evidence

The proposed source must be one sole-parent commit over `9ff1d891a7858e4a2b926625b7c84eb9af982ad3`, with base tree `8340c5ba83ed93803a31de3c4058b0bc8ef40d99` and unchanged source `.github` tree `caa87f67bb7687ad4b4d369b2b2c03823f84506d`. These three identities were read from Git with no source/index/ref change. The caller publication already present in this base is not a new delta.

The eight complete templates in `intake/custody-recovery-v2/`, the complete final review `custody-recovery-v2-review.md` (SHA-256 `95a6ee96fffc7d1b362be8187c695557faefcec31fa8e3be1fa99244c824edb8`), and complete actual receiving report `custody-recovery-hosted-review.md` (SHA-256 `ea3e6b2dab591bf76cd7a3ba37641f669df0d8c79b4f9a732a22b1e55a3d622b`) were read. `baseline.json` records their byte lengths and hashes. Historical source/base/bootstrap/tree/run/test identities are evidence about that past operation only. They are absent from the new executable binding constants.

The previous first hosted attempt failed during outgoing send-pack because three modified documents' old public blobs were absent. The first recovery variant also failed when ordinary fetch negotiation traversed missing partial-clone objects. V2 resolved that concrete failure by requesting the exact old public blobs with command-local `fetch.negotiationAlgorithm=noop`, verifying each path/OID/type/size/SHA-256, and keeping `GIT_NO_LAZY_FETCH=1`. Its precise graph was independently exercised, then its actual attempt-1 import was independently received. The present template preserves that mechanism and preserves the distinction between the historical failures, the successful recovery, and this unexecuted new operation.

## Exact authored/generated scope and provisional evidence scope

`bindings.py` has a required 21-path union: 15 Moon source/generated/pin paths and the six B0 paths supplied by root. The Moon population explicitly includes the newly changed transport test. No product body or generated artifact was edited by this lane.

| Population | Exact or provisional boundary |
| --- | --- |
| Moon source (4) | `moon/src/moon-detail.mjs`; `moon/src/moon-native.mjs`; `moon/tests/r003f-composition.test.cjs`; `moon/tests/r003f-compose-transport.test.cjs` |
| Moon association/builder/pins (5) | `moon/initial-source-association.json`; `tools/build_moon.py`; `tests/native-script-contract.js`; `tests/rlgwo-docs-contract.cjs`; `tests/r0022-baseline-balance.cjs` |
| Generated (6) | `GENERATED.json`; `index.html`; `offline.html`; `moon/moon-host.js`; `moon/moon-worker.js`; `moon/BUILD.json` |
| B0 (6) | `tools/qa/r003f/r003f-extracted-source-generator.cjs`; `tools/qa/r003f/original-b0-capture-checks.cjs`; `tools/qa/r003f/original-b0-capture-checks.manifest.json`; `tests/r003f-b0-capture-checks.test.cjs`; `tests/regression-population.json`; `docs/rlgwo-execution/r003f-pro-completion/FIREFOX-CAPTURE-CHECKS.md` |
| B0 retained evidence | Exact prospective inventory `intake/firefox-b0-publication/publication-inventory.json`, SHA-256 `a3fc158d742cf849aa6e842421cfaf790732459da6cc2dbe7427eb4a87114b7a`: 89 total publication paths, 1,454,878 bytes, including its six paths above and retained evidence/manifest. This is an input to later union receiving, not the final source diff. |
| Moon retained evidence | Root's prospective `docs/rlgwo-execution/r003f-pro-completion/moon-ownership/` population; full plan/review/history and generated admission are still to be received in the combined final source. |
| Shared top documents | Prospective `REQUIREMENTS.md`, `STATUS.md`, and `SUCCESSOR-PLAN.md` in `docs/rlgwo-execution/r003f-pro-completion/`; their actual new rows and old preimages remain unbound. |

The 89-path B0 input includes `.md`, `.json`, `.tap`, ten inert `.cjs.txt` mutant texts, three `.log`, and seven `.stderr` files. The new grammar admits `.md/.json/.tap` in the existing public R003F documentation boundaries and `.txt/.log/.stderr` only beneath the exact B0 and Moon evidence roots. Files with executable instrument suffixes under documentation remain rejected; all changed files must have mode `100644`, status A or M, and exact old/new identities. Plain text is retained as data, never executed.

The **proposed hard ceiling is 256 rows**, with the original raw bundle ceiling unchanged at **8 MiB**. The final metadata must additionally contain the exact ordered `expectedPaths`, exact `expectedRowCount`, and matching complete `rows`. Independent public review must bind the canonical rows and path-list digests. Root anticipates a union around 160 paths; that estimate is not installed as the expected count. A packet above either ceiling stops for an explicit bounded revision. The renderer and inventory tool never truncate or discard full reports, failed controls, raw history, or inert evidence to fit a limit.

## New two-Contents bootstrap topology

The carrier pathnames are reused because neither exists in the new base; their bytes and identities are entirely new:

1. `B1` is the app-created bundle carrier commit, with sole parent `BASE`. Its tree is exactly the base tree plus `.github/r003f-successor-public-source.bundle.b64`, mode `100644`.
2. `B2` is the app-created workflow carrier commit, with sole parent `B1`. Its only forward diff is addition of `.github/workflows/r003f-successor-source-custody.yml`, mode `100644`. This second Contents write triggers the attempt-1 run. The cumulative base-to-B2 diff is exactly those two additions.
3. The hosted import has ordered parents `[actual B2, exact SOURCE]`. It replaces the source root's unchanged `.github` entry with B2's entire `.github`, preserving both temporary carriers byte for byte.
4. After independent actual receiving, root performs the already authorized app-only forward finalization: remove exactly those two carriers, use the actually observed import as sole parent, and require the resulting tree to equal the exact source tree. Full new qualification follows publication of that reviewed source.

There is no prior failed bootstrap in this new ancestry. No historical `107c...` parent or recovery-only modification is accepted.

### Proposed B1 binding and root decision

The implemented proposal is a **closed prospective tree binding**. Before the first Contents write, `render.py` computes B1's exact stage tree from the real base and canonical base64 bundle bytes. This is pure tree serialization and hashing; it writes no repository objects or index. Runtime derives B1 from B2's parent field, requires that field to be exactly one 40-hex OID, then verifies B1's sole parent is the pinned BASE, B1's complete tree equals the pinned stage tree, and B1's exact diff/mode/carrier blob are correct. The push event must have `before=B1`, `after=B2`, and explicit `created=false`, `deleted=false`, `forced=false`. Runtime also verifies B2's exact workflow-only addition and cumulative two-file scope. The derived parent is therefore structurally and content bound, not accepted merely because it is a parent.

The advantage is one stable final workflow body can be independently reviewed before either Contents write. The deliberate limit is that the embedded workflow does not distinguish two commits with identical pinned B1 tree and sole parent but different commit messages/authors/timestamps. Root must still receive and bind the actual B1 commit, parent, tree, carrier bytes, normalized reviewed message, and current branch head before its B2 write.

**Alternative for root:** after writing and independently receiving bundle-only B1, perform final workflow rendering with that exact actual B1 OID, add an explicit equality check, then review those final workflow bytes before the second Contents write. B1 alone adds no workflow, so the interval does not start this custody job. This more strictly binds B1 commit identity but requires a second rendering/review boundary. This packet does not silently select or execute that alternative. Root should record its choice before final render review; any change to the implemented prospective strategy needs new byte-bound controls and review.

B2's workflow hash cannot be embedded in its own bytes without circularity. The external render receipt and expected-tree file bind exact workflow bytes, Git blob, B2 tree, and import tree; independent receiving must compare those against the actual published objects.

## New finite preimage inventory

`inventory.py` derives preimages from the **actual BASE-to-SOURCE raw diff**, selecting every modified path excluded by the retained sparse-checkout documentation prefixes. It records each exact base path, old blob, byte length, and SHA-256. Added evidence has no old preimage. A missing local old object stops inventory/render preparation; neither command automatically fetches it.

The metadata validator requires preimages to be exactly this ordered modified-excluded set, with old OIDs equal to the corresponding diff rows. Local rendering separately verifies `BASE:path`, type, size, length, and SHA-256. The proposed cumulative preimage byte ceiling is 8 MiB; a larger genuine set requires a reviewed bound revision, never omission.

On the hosted write job, the trusted bootstrap code receives precisely these reviewed objects from the exact origin. It preserves `gc.auto=0`, command-local `fetch.negotiationAlgorithm=noop`, `--no-tags`, `--no-recurse-submodules`, and `--no-write-fetch-head`. No lazy fetch is enabled. Each object fetch has TERM at 60 seconds and kill-after 5 seconds; the whole receiving loop has TERM at 240 seconds and kill-after 5 seconds. Each received object is rechecked by base-path OID, blob type, exact size before content read, length, and SHA-256. The success receipt includes the canonical preimage-array digest and is written only after all objects pass.

The old three blob identities/lengths/hashes are not copied into the new body. Actual new preimage values and count remain unknown until the final raw diff is available. The exact-graph/send-pack rehearsal remains a later separately gated task described in `SIMULATION-PLAN.md`.

## Smoke and execution boundary

The two jobs retain empty global permissions, separate fresh runners, read-only smoke permission with `persist-credentials: false`, and import `contents: write` only after smoke success. Import never checks out or executes candidate programs, builders, tests, or V1. Its executable bodies are reviewed bootstrap-owned verification, tree construction, public receiving, and guarded Git push.

Smoke checks out the verified source, checks exact HEAD/index tree/empty status, builds twice with zero writes/removals, verifies frozen V1, and invokes exactly these two files together with Node TAP and concurrency 1:

`moon/tests/r003f-composition.test.cjs` and `moon/tests/r003f-compose-transport.test.cjs`.

The aggregate count and TAP digest are required frozen inputs (`moonTests`, `moonTapSha256`, and `--moon-tap`). Root reports an already observed combined 97-test run; per-file 79/18 are derived, not separately observed in this lane. Preparation does not substitute either number into final metadata. Final source-integrated review must bind the exact source commit/tree, both changed test-file SHA-256 values, and the retained actual TAP digest; the renderer checks those subjects and exact summary counts. No extra 97-test run is requested solely to obtain per-file counts.

The B0 130-test and old extraction 23-test controls, and already published caller 74/protocol 104 controls, are not repeated by default in this custody smoke. Their exact local/independent evidence belongs in final source review; the new full registered qualification occurs after source publication. Add a targeted custody test only if final review identifies a concrete protection gap and binds its exact command/population.

The combined smoke now has five clean-source checks: initial source checkout, after each build, after V1, and after the aggregate TAP run. It claims source custody/build consistency only. It creates no full qualification, native, browser, physical, experiential, human, or owner acceptance.

## Consequential-action bounds retained

Both jobs require the exact repository, successor branch, push event, and attempt 1. The existing shared concurrency group is preserved, with cancellation disabled. Checkout depth three supplies B2/B1/BASE. Origin fetch and push endpoints must match exactly, with no custom push URL. A normal non-force single-ref push uses the unchanged pre-push hook to check endpoint, expected new OID, expected ref, and the advertised old OID; tag following stays disabled. The exact remote head is checked before work, before push, and after push. A push timeout or failure requires actual remote readback before any recovery decision; no attempt-2 permission is inferred.

| Material risk axis | Bound in this proposed route |
| --- | --- |
| False alarm | Guard failure stops before source publication and retains status/logs; no automated retry is introduced. |
| Missed detection | The only writable branch is the exact successor ref. Final independent source/public/workflow reviews, complete object closure, exact two-carrier tree scope, and an advertised-old hook constrain the possible write. |
| Latency | Smoke/import jobs remain 30/20 minutes; main steps 20/12 minutes. Builds have 180 seconds each, V1 60 seconds, aggregate TAP 270 seconds. Remote reads have 60 seconds, preimage loop 240 seconds with 60 seconds per request, push 180 seconds; each explicit timeout adds a five-second kill interval. |
| Diagnosis confidence | Historical failure/countermeasure evidence is retained. New synthetic guard controls establish predicate behavior, not new-host object availability; exact receiving and send-pack remain unverified. |
| Reversibility | Two temporary carriers are removed only by observed-state app forward finalization. No force push, history rewrite, original/integration/main write, or automatic cleanup transition is introduced. |
| Authority | This lane has preparation authority only. Root must receive final subject/reviews and perform any later authorized transition through its current controller. |

Logs remain in the fixed runner-temp custody directory, separate from private bundle/verifier scratch. Artifacts are job/head/attempt bound, always retained for 14 days, and include exit/stage on failure. The exact finite paths and reviewed commands bound the log-producing population; no generic arbitrary-output decompression guarantee is claimed. The public-scope review must perform the new bundle's own bounded pre-index check before executing the renderer's isolated pack inspection.

## Ordered root next steps and stop conditions

1. Finish and independently receive the complete source/generated/evidence union over the pinned base, including final admission reports and full retained history. Freeze a sole-parent SOURCE and its TREE only through root's existing authority. Stop if base or `.github` differs.
2. Run the read-only inventory for that exact SOURCE. Receive all raw rows, exact paths/count, and modified excluded-document preimages. Stop on any missing object, unregistered executable, unexpected path/mode/status, or exceeded bound; never trim.
3. Prepare the finite one-head v2 bundle over BASE. Independently review public payload scope, exact source-minus-base closure, thin delta bases belonging to the known public base, and bounded pre-index sizes. Bind bundle bytes/hash, rows digest, path-list digest, and preimage digest in the full public review.
4. Receive the exact aggregate TAP and final source-integrated review. Bind the source/tree, both test source hashes, actual TAP hash/count, generated admission, and review disposition. Digest/subject checks in this template do not themselves establish review independence, acceptance, or authorization.
5. Fill valid metadata, supply both exact full review receipts and actual TAP, decide the B1 strategy, and render into a new output directory. Independently review the final workflow/carrier bytes, expected trees, local render receipt, and exact proposed app commit messages. No such final rendering was performed here.
6. If needed for the material new object graph, separately admit and execute `SIMULATION-PLAN.md`; retain its actual negative/positive evidence and scope limitations. This preparation has not run it.
7. Only through root's authorized current controller, perform the two serial Contents writes with fresh exact-ref receiving at each boundary. Receive B1 before B2. Independently receive actual attempt-1 jobs, scripts, logs, artifact digests, imported ref/commit/tree, ordered parents, and unchanged carriers. A failure remains a failure until observed state and a reviewed countermeasure resolve it.
8. Only after actual import receiving, perform app-only two-carrier finalization to exact source TREE. Independently receive that commit and tree, then launch the separately authorized full new qualification. This packet authorizes none of those later actions.

## Self-critique and residuals

1. The final source, rows, bundle, preimages, TAP and source/public review identities are deliberately absent. The non-renderable `pending-bindings.json` is not valid execution metadata. Therefore preparation controls cannot be promoted to a source/publication PASS.
2. New guard controls exercise actual shell with a finite fake Git read service; they do not reproduce a real partial-clone sender/receiver. Pure tree hashing was checked against the real immutable base, but new final bundle closure and exact graph receiving remain independent gates.
3. Prospective B1 binding fixes content and ancestry, while exact B1 commit metadata remains an external receiving obligation. Root must choose this deliberately or require the actual-B1 alternative before final workflow review.

No AGENTS change is proposed. No model/capability/quota escalation, child dispatch, controller mutation, browser/server/native acquisition, commit, remote write, or final runnable workflow was performed.
