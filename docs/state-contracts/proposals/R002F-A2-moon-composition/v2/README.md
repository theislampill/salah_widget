# Exact Moon composition V2 transfer for R003F

This directory is a public source-and-test projection of the independently reviewed Moon composition proposal. It supplies the exact inner consumer, the R003F-owned producer operation, the API contract and reproducible bounded controls. **It is ready for scoped canonical receiving; it is not an integrated or accepted production candidate.**

No reviewed source, patch, contract or test body was changed to make this transfer. `PUBLIC-MANIFEST.json` binds every payload file to its original packet member and SHA-256. `PUBLICATION-DELTA.md` describes the projection. There is no replacement third-argument transport, source-association update, build-pin change or generated output here.

## Exact receiving identities

| Item | Identity |
|---|---|
| Reviewed V2 subject manifest | `8279b04830783c7c45703f0b88faa7b17b35d1fbcc214261e0a6d0ee20d4c05a` |
| Independent review manifest | `d478f632818ef155bc2bb6656f0a9f508f758b52e15016f369647282c1e0a3ff` |
| Independent review report | `382e542896bad0a305ab68b6fff87572fc205b9b2fb53a64aaaa25a93c63f356` |
| Complete proposed `moon-detail.mjs` | `6eb55cfa74c6abc0f18f7c37eb272a7368c13680581fe94fafd23b06b9cdae9b` |
| Producer operation | `759e40b47d1b31e150e3dc1389bbe344106e9da13dfa810b60eccfe4c93908b5` |
| Full baseline-to-V2 detail patch | `a14649bb8299ddbabd993e536648ef1d4b441cc6fba23bc0cf9755001152684f` |
| Public control-input commit | `40057379c83b5a2d3f6c14b7b2da90356c0a0a7e` |
| Public control-input tree | `f66a374abd83d4fed7b29565d517d214cffbd5a9` |

`API.md` is the exact earlier reviewed contract. Its historical banner says fresh review was pending, and its historical evidence paths refer to the original sealed packet. The later review and current scoped receiving status are recorded above and in `EVIDENCE-SUMMARY.md`; the contract was deliberately not edited after review. No private raw logs or media are included.

R003F owns receiving the producer operation into its actual wrapper. The peer transport commit is [`929c3a183aed43b07d80dc4b7e1c63c2e78537fe`](https://github.com/theislampill/salah_widget/commit/929c3a183aed43b07d80dc4b7e1c63c2e78537fe), tree `7851b6032cc8426f8440ca23ccceddd021e6fd42`; its final custody commit `12dd85e59e14ccafb40db2a1a81d1ad3e8bb80e4` has that same tree. The observed peer receiving tip is [`41d8a5f434c5fc4227beb231296c381cd9fe6387`](https://github.com/theislampill/salah_widget/commit/41d8a5f434c5fc4227beb231296c381cd9fe6387), tree `5cf3727b1527305da321980a2212da04e0cdda92`. These target identities were supplied by the coordinating executor's independent GitHub readback. The bounded controls below used the pinned original source, not those later peer identities. Any actual receiving change needs its own exact source identity and verification.

## Files and ownership

- `proposed/moon/src/moon-detail.mjs` and `moon-detail-proposal.patch`: exact reviewed R003F inner consumer; the patch expects the original detail SHA `c5f336a5f42e3774866d66215e2944b2cde7afad05db801868980121fa70a8b8`.
- `moon-producer-adapter.snippet.js`: complete proposed object operation, not a standalone module or a replacement `moon-native.mjs`. R003F must receive it where the real wrapper owns the named lexical variables. Its acting capture and returned pure observer have distinct roles.
- `proposal-controls.mjs`: unchanged original author21 body. `retained-review-controls.mjs`: the original independent12 with only documented V2 identity-pin/comment changes; `retained-review-control-pin-diff.patch` preserves that exact difference. `additional-controls.mjs`: author32. `independent-controls-v2.mjs`: fresh independent19.
- `history/v1/`: the exact rejected V1 consumer, producer and original independent12 program. These retain reproducible negative evidence; do not receive them as the candidate.
- `v1-to-v2-detail.patch` and `v1-to-v2-producer.patch`: exact repair deltas for reviewing the two reproduced findings.
- `PUBLIC-INPUTS.json`: all 50 public source/reference identities, including the 35 executed import modules. The historical module tree is not duplicated here.

## Reconstruct the unchanged controls

Use a separate checkout at the exact public input commit. Keep the proposal files in the relative layout supplied here. Node `v24.22.3` was used in the recorded runs. The commands below are a reconstruction recipe, not a claim that this projection ran a new test population.

From this transfer directory:

```sh
MOON_TRANSFER="$(pwd)"
test ! -e ../moon-source-input
git init --initial-branch=moon-review-input ../moon-source-input
git -C ../moon-source-input remote add origin https://github.com/theislampill/salah_widget.git
git -C ../moon-source-input fetch --no-tags --depth=1 --filter=blob:none origin 40057379c83b5a2d3f6c14b7b2da90356c0a0a7e
git -C ../moon-source-input update-ref refs/heads/moon-review-input 40057379c83b5a2d3f6c14b7b2da90356c0a0a7e
MOON_INPUT_SOURCE="$(realpath ../moon-source-input)"
```

The isolated input repository is intentionally not checked out in full. The verifier below materializes only the 50 pinned public input files and the one baseline file used beside author21; it does not acquire bulk historical evidence or generated archives. Reuse already verified public Git objects when available. This sparse input directory is a control fixture, not a clean production checkout.

Verify every published payload and the input tree, then materialize only those pinned source files:

```sh
python - "$MOON_TRANSFER" "$MOON_INPUT_SOURCE" <<'VERIFY'
from pathlib import Path
import hashlib, json, subprocess, sys
transfer, source = map(Path, sys.argv[1:])
sha = lambda b: hashlib.sha256(b).hexdigest()
manifest = json.loads((transfer / 'PUBLIC-MANIFEST.json').read_text())
for entry in manifest['entries']:
    data = (transfer / entry['path']).read_bytes()
    assert len(data) == entry['bytes'] and sha(data) == entry['sha256'], entry['path']
inputs = json.loads((transfer / 'PUBLIC-INPUTS.json').read_text())
git = lambda *args: subprocess.check_output(['git', '-C', str(source), *args])
assert git('rev-parse', 'HEAD').decode().strip() == inputs['commit']
assert git('rev-parse', 'HEAD^{tree}').decode().strip() == inputs['tree']
for entry in inputs['entries']:
    data = git('show', inputs['commit'] + ':' + entry['path'])
    assert len(data) == entry['bytes'] and sha(data) == entry['sha256'], entry['path']
    assert git('rev-parse', inputs['commit'] + ':' + entry['path']).decode().strip() == entry['gitBlob']
    target = source / entry['path']
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists():
        assert target.read_bytes() == data, entry['path']
    else:
        target.write_bytes(data)
for entry in inputs['reconstructWithinTransfer']:
    target = transfer / entry['path']
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(git('show', inputs['commit'] + ':' + entry['sourcePath']))
print('Payload and public inputs verified; author21 baseline reconstructed.')
VERIFY
```

The public manifest binds payload files; it cannot contain its own digest. Obtain its digest from the publishing commit/coordination receipt, and verify that first. Newly reconstructed `inputs/` and any output logs are not public payload members.

Run each control population separately with its own 45-second bound and 128 MiB heap limit, retaining terminal status and both streams:

```sh
timeout 45s node --max-old-space-size=128 "$MOON_TRANSFER/proposal-controls.mjs" "$MOON_INPUT_SOURCE"
timeout 45s node --max-old-space-size=128 "$MOON_TRANSFER/retained-review-controls.mjs" "$MOON_INPUT_SOURCE" "$MOON_TRANSFER"
timeout 45s node --max-old-space-size=128 "$MOON_TRANSFER/additional-controls.mjs" "$MOON_INPUT_SOURCE" "$MOON_TRANSFER"
timeout 45s node --max-old-space-size=128 "$MOON_TRANSFER/independent-controls-v2.mjs" "$MOON_INPUT_SOURCE" "$MOON_TRANSFER"
```

The scripts are exact, so a local rerun has the runner's actual authorship and environment; it does not inherit the recorded independent reviewer identity. A timeout or incomplete population is not PASS. Recorded historical command custody and per-population identities are summarized in `EVIDENCE.json`; no renderer-performance inference follows from durations.

For the retained V1 negative reproduction, keep the original assertions and candidate pins:

```sh
timeout 45s node --max-old-space-size=128 "$MOON_TRANSFER/history/v1/independent-controls.mjs" "$MOON_INPUT_SOURCE" "$MOON_TRANSFER/history/v1"
```

The recorded result is **5 PASS / 7 FAIL, exit 1**. The four cache failures concern new valid selections after structural raster/field replacement; three absence failures concern epoch, original clock and native admission. V2's passing replay is a different candidate. Do not change expectations to turn the historical negative into a pass.

All source/program inputs necessary for these controls are public in this transfer or the pinned repository commit. Complete historical review packets, native captures, launch records and raw execution logs are not republished; their digests identify retained evidence rather than a public re-execution proof.

## Receive through the actual owners

1. R003F verifies the target detail base, receives the consumer and producer into its already published transport, and checks real queued adoption, hide/resume, withdrawal, fallback, retry and disposal. No duplicate transport patch is supplied.
2. A2 supplies one immutable original-resolution cloud capture and explicit screen-space filter/mask/geometry contract for both logical sky and device-pixel lunar samples. It supplies the complete selected frame and a pure currentness predicate. Native display weight and the return factor remain separate; the factor applies once.
3. R0035 binds matching atmosphere, stellar, diffuse, catalogue/exclusion and exposure inputs from the actual selected blend. Scientific arrays remain immutable or the owning receipt revokes; changed references are handled by the reviewed caches. Original UTC, cadence, overlay and reduced-motion fences remain.
4. A2 publishes the stable mask and displayed record, commits actual visible handoff, and retires the outgoing owner/class before activating the combined receipt. A Moon stage commit is only a Moon write. Partial writes retain ownership of touched rectangles; restoration requires original authority and must not repaint a successor.
5. R0040 receives factual weather authority, condition state, actual visual permissions and the original minimum-expiry boundary separately from display weights.
6. The exact integrated Moon pair needs reviewed source association, builder pins/generated outputs and registered tests. The actual combined candidate then needs ordinary-time liveness, native/physical/experiential and all reserved owner qualification.

The existing 200 ms foreground budget applies only where already registered; the original 30 s sky budget and return deadlines remain. Exact up/opacity equality can reject pending work during continuous native changes: successful publication through real asynchronous readiness remains unqualified. No epsilon, replacement clock or extended deadline is authorized by this transfer. The earlier `ADVANCING=true` held-state diagnostic omitted native producer admission and cannot establish a production path; new full-path controls must use reachable native states.
