# R0040 receiving contract for the A2 portable capture source

R0040 receives the reviewed R002F-A2 V4 public payload as prospective instrument
source under `tools/qa/r0040/lifecycle/r002f-a2/`. R0040 owns the shared recorder,
host reservation, acquisition schedule and evidence custody. This receipt covers
source identity and placement. Capture admission remains pending.

## Source and destination

The source is commit `b3edb2a52f7f3a18202e534f9953f69aff258997`, directory
`docs/state-contracts/proposals/R002F-A2-portable-capture/`. The reviewed
[public manifest](../../tools/qa/r0040/lifecycle/r002f-a2/PUBLIC-MANIFEST.json)
has SHA-256 `7455a2d3e30733e23abdb299eab7b4fc290f7605e9aba5ffec51373a519308c8`.
Every relative path in the table maps from that source directory to the identical
relative path under the canonical destination. The original Git blob bytes, file
modes and manifest are preserved for all 18 files. The shim is mode `0755` and
the other 17 files are mode `0644`.
[Independent V4 receiving review](https://github.com/theislampill/salah_widget/blob/b3edb2a52f7f3a18202e534f9953f69aff258997/docs/state-contracts/R002F-A2-portable-capture-review.md)

| Relative path in source and destination | Role |
|---|---|
| `PUBLIC-MANIFEST.json` | Reviewed inventory of the 17 other members |
| `ADOPTION-CONTRACT.md` | Original caller interface, invariant and custody reference |
| `EXECUTION-CONTROL-PLAN.md` | Historical plan retained with its original status |
| `README.md` | Historical proposal and review status |
| `instrument-provenance.json` | Original and proposed identities for the 12 instrument and fixture files |
| `runtime-assets.json` | Historical 82-file subject binding |
| `a2-transition/after-cutoff-v7/run-capture-v7.py` | After-cutoff wrapper |
| `a2-transition/after-cutoff-v7/observer-linux-v7.cjs` | After-cutoff observer |
| `a2-transition/after-cutoff-v7/optics-sidecar-v7.cjs` | After-cutoff optics source guard and sidecar |
| `a2-transition/after-cutoff-v7/decode-mask-v6.py` | After-cutoff decoder for +7100/+7200 ms |
| `a2-transition/after-cutoff-v7/historical-prayer-fixture.json` | Observer-local prayer fixture |
| `a2-transition/before-cutoff-early-v5/run-capture-early-v5.py` | Before-cutoff wrapper |
| `a2-transition/before-cutoff-early-v5/observer-linux-early-v5.cjs` | Before-cutoff observer |
| `a2-transition/before-cutoff-early-v5/optics-sidecar-early-v5.cjs` | Before-cutoff optics source guard and sidecar |
| `a2-transition/before-cutoff-early-v5/decode-mask-v6.py` | Before-cutoff decoder for +100/+200 ms |
| `a2-transition/before-cutoff-early-v5/historical-prayer-fixture.json` | Observer-local prayer fixture |
| `a2-transition/score-linux-capture-v7.py` | Shared scorer and explicit relocation interface |
| `a2-transition/webkit-with-local-libs.sh` | Shared WPE loader shim |

Each wrapper selects its adjacent observer and the parent directory’s shim.
Each observer selects its adjacent optics sidecar and prayer fixture. Each
sidecar binds its adjacent decoder by path and SHA-256. The after-cutoff decoder
SHA-256 is `dce59a7d82ea4a5b0977172f3c92e3a932ab0817ac6ad026fdd9af978e516c2b`.
The before-cutoff decoder SHA-256 is
`938b16edf4d1e5ed9a21fc13c1e0544c4ba052f01edaee8148109eea17bba55a`.
The scorer stays beside the shim and both case directories. Relocated scoring
still requires the observer hash from the original terminal receipt, the exact
runtime and served-index bytes, and an authenticated frame inventory.
[Original argument and relocation contract](../../tools/qa/r0040/lifecycle/r002f-a2/ADOPTION-CONTRACT.md)

Run `node --test --test-reporter=tap tests/r0040-a2-receiving.test.cjs` from the
repository root to compare the installed payload with the pinned manifest. The
offline test checks the full inventory and relative paths, and rejects changed
bytes, a missing shim, an extra file, and a decoder installed in the wrong lane.
On POSIX it also checks file modes and rejects a symlink substituted for a regular
file. Its temporary copies exercise the receiving check without running an
A2 capture program.

## Historical evidence

The unchanged wrapper preserves its clock, provider and control bindings and
300-second child deadline. The scorer preserves whole-card 325×530 RGB,
float32 Rec.709 luma, 81 frames at 100 ms intervals over 0–8000 ms and all 80
adjacent pairs. A value strictly greater than `3.0` retains the `FAIL` verdict.

| Retained after-cutoff result | Adjacent pairs | Maximum S1 | Verdict |
|---|---:|---:|---|
| Normal motion | 80 | `2.8824164867401123` | `WITHIN_CEILING` |
| Reduced motion | 80 | `3.400050401687622` | `FAIL` |

The failed or incomplete early batch retains that status. The V4 review records
68 author controls, 17 independent focused controls and 31 independent V4
metadata checks from the upstream source review and historical replay. This
receiving step contributes offline source checks only. The Linux x64 headless
WPE recipe has a software observation scope. Native compositor cadence, Safari,
original Windows, physical output, human acceptance and release decisions require
their own evidence.
[Independent V4 receiving review](https://github.com/theislampill/salah_widget/blob/b3edb2a52f7f3a18202e534f9953f69aff258997/docs/state-contracts/R002F-A2-portable-capture-review.md)

## Prelaunch prerequisites

1. Bind the exact integrated runtime before acquisition. Join its source
   commit/tree, immutable served root, all 82 path/size/SHA-256 entries, and the
   raw and exact three-link-transformed served index. Enforce the complete
   manifest before launch. The inherited scorer’s optional full-runtime mismatch
   report is observational. The retained asset manifest names historical commit
   `0e1794df9e2e189cf65ba372fa5de6c81b8b300b`, tree
   `ab94dfbb7dd7de4ce899aef3fcdfeb39679d5f00`, and 140,067,564 bytes.
   [Historical subject manifest](../../tools/qa/r0040/lifecycle/r002f-a2/runtime-assets.json)
2. Admit the current served source with both optics guards before running either
   observer. On the R0040 `70c77f69191153cd6da2d63280936c67e8a1c3f6` checkout,
   77 of the 82 historical assets match. The differing files are `index.html`,
   `moon/moon-host.js`, `real-sky/native-sky.css`, `real-sky/native-sky.js` and
   `real-sky/native-worker.js`. Both read-only sidecar checks rejected the
   transformed current index. The `foreground`, `solar`, `preview` and
   `nativeScalar` pins and the `effectiveSlice` call-site check failed. The
   inherited observer uses this gate to mark optics evidence `NOT_OBTAINED`, so
   the canonical caller must enforce the gate before any launch. A revised
   binding would require a separately reviewed instrument identity and source
   contract. Historical source pins remain in the received payload.
3. Admit an engine-specific Linux x64 headless WPE WebKit 26.5/revision 2336
   recipe. Bind the exact Playwright package, MiniBrowser and support libraries,
   fonts, Node and Python/Pillow/NumPy identities. The wrappers check path kinds
   and permissions. The capability receipt for Chrome headless shell binds only
   that Chrome executable and recipe.
   [Canonical capability contract](../../tools/qa/r0040/capability/README.md)
4. Bind the acquisition to the common host reservation and shared PIDfd guard.
   A WebKit caller must record the observed owned browser PID, start identity
   and executable for the guard’s lease, preserve the acquisition deadline and
   release the matching reservation after terminal process closure. The legacy
   wrappers launch a new session and signal numeric process groups on timeout.
   The observers call Playwright `launch()` without publishing the guard’s
   `browserPid` lease. The current Chrome capability wrapper launches its own
   dedicated driver. A reviewed WPE acquisition adapter must resolve these
   dependencies before a wrapper can be used for acquisition.
   [Canonical process supervision](../../tools/qa/r0040/capability/pidfd-supervisor.py)
5. On admission, bind the output label, argv and environment to the exact engine
   and case. Preserve the isolation and original provider/clock/window controls,
   terminal and case receipts, incomplete status, and authenticated frame and
   pixel identities. The historical payload contains source, fixtures and
   manifests. New receipts and any public projection of them have a separate
   custody decision.
