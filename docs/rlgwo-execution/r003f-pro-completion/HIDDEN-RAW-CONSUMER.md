# R003F raw hidden-control consumer and Moon transport

This increment advances source qualification under [issue 140](https://github.com/theislampill/salah_widget/issues/140). It does not accept a lunar variant, change the photometric criterion, qualify a physical display, or close a native or human gate.

## Canonical raw-input consumer

`tools/qa/r003f_hidden_raw.py` now consumes the exact R0040-owned PNG CLI at [70c97dbb49bea26580d9ddec65640f90a11ec516](https://github.com/theislampill/salah_widget/commit/70c97dbb49bea26580d9ddec65640f90a11ec516). The received `tools/qa/r0040/png.cjs` is unchanged: SHA-256 `9d8209913ff7b4fdeb0aed737932391c0b215645017a693acb4222917036e567`, Git blob `dba8f1fb7bb0177fab99b452498b9565df2d2bb9`. The integration coordinator must deduplicate this dependency with the owner's increment. This lane has not introduced another PNG decoder.

The consumer checks externally expected PNG and decoder identities, invokes the real owner CLI, retains its process and reduction evidence, checks stdout/file receipt identity without conflating JSON types, verifies raw lengths and hashes, and requires every alpha byte to be opaque. R003F additionally retains its narrower static 8-bit RGB/RGBA, noninterlaced, 325×530 or 650×1060, IHDR/IDAT/IEND/optional-sRGB policy. The shared decoder's otherwise valid gAMA, cHRM and pHYs inputs remain inadmissible here. Untagged inputs retain the explicit P1 sRGB assumption; successful decoding does not establish native colour transfer.

The new pure core copies all 19 retained numerical and receipt definitions byte for byte from the frozen historical helper, SHA-256 `d102a46bffe2781e1f16742c5078c53b6be938804b6139e0d43e63f393e51029`. Its former image decoder is omitted. Masks, G0, clipping, annulus and fallback rules, minimum sample counts, optional-control semantics and the literal ±1 L* criterion are unchanged. The new consumer requires NumPy and Node; it has been exercised with Pillow genuinely unavailable. This is not a claim that unrelated repository tools no longer require Pillow.

The CLI requires a fresh reduction directory and retains failed decodes:

```sh
python tools/qa/r003f_hidden_raw.py /absolute/path/inputs.json \
  --reductions /absolute/path/new-reduction-directory
```

The input schema is `r003f-hidden-raw-inputs/1`. Required roles are `base`, `hidden`, `reference` and `offset`; each explicitly names its session, metadata JSON and original PNG. Optional same-page/context controls remain optional and report `NOT_OBTAINED` when absent. All participant metadata is admitted before starting pixel reduction. Direct API temporary scratch is distinct from durable CLI retention.

## Independent review and preserved negatives

Frozen R4 source manifest: `15834c5241ab131e96814942cb4bfda1842d8a4e6bf6f48fee48cae733745b73`. Non-author R4 receipt: `af1cdd1992b101df13a56035bc790b9a4b5e2dfdafc4a31ec949434c3080dd8b`; report: `0d78399c8bd924c1ce40c800d0bc6722fa3fc64fb144d831d3925d48e72f1272`.

- All 77 previous test case names are retained; 12 boundary cases and one receipt-type regression bring the registered population to 90. Author R4 runs passed all 90 in normal and optimized Python.
- Independent R3 receiving passed 89 cases in each mode, actual six-role reductions at both DPRs, eight process fault probes and 36 malformed-container cases. It nevertheless returned **GAP** because Python receipt equality accepted `true` as equal to `1`. Its receipt `4393fb65f60e5e53b8b2391108a32fbc31ca447aef5b87c94f5bfb7c45bf50d9` and actual failed witness remain unchanged.
- R4 changes only the receipt comparison and one test. Independent receiving ran 46 bounded checks across normal and optimized modes: the complete changed boundary module, the original witness with only its import path changed, and additional typed-JSON/process/raw-integrity probes. All returned their required dispositions. The unchanged R3 evidence carries forward through exact file identity; it is not relabelled as a fresh independent full R4 run.
- Actual old/new reductions retain the same diagnostic delta, −1.1523725286367252 L*, and both fail the original ±1 criterion. Successful tool execution is distinct from a passing scientific result. The original Chromium +2.8540091560 L* failure and all historical native failures remain unresolved at their original scope.

The new `r003f-hidden-raw` registry entry covers the exact five test modules and ten inputs with `timeout: 180`. Existing groups, exclusions, declarations and time bounds are retained. The earlier unapplied `timeoutSeconds` proposal and dependency/setup negatives remain in private evidence custody.

## Optional Moon composition transport

The separate reviewed Moon source is [929c3a183aed43b07d80dc4b7e1c63c2e78537fe](https://github.com/theislampill/salah_widget/commit/929c3a183aed43b07d80dc4b7e1c63c2e78537fe), tree `7851b6032cc8426f8440ca23ccceddd021e6fd42`, sole parent `68f6839d54cacf62923fa672a186d84cd0f4bdd1`. Exactly eight source, test, registry and generated paths change. The wrapper forwards an opaque third composition argument when present while preserving two-argument calls, explicit `undefined`, method arity, receiver, ordering, return values, exceptions and retirement behavior.

This transport does not create captured fields or establish atomic frame publication. A2 owns the exact selected-frame, cloud, lunar-material, authority and retirement producer; R0035 owns its stellar consumer. Those interfaces still require coordinated integration and qualification.

The registered Moon group passed 260/260 after restoring three exact missing public r114 fixtures. The earlier 257 PASS/1 FAIL import result and incomplete parser disposition remain preserved. That 260 result belongs to its actual earlier-base-plus-overlay source; independent receiving established applicability to 929c through identical Moon inputs. Fresh independent checks at 929c passed two builds with zero changes, V1 and all 12 focused tests. [Hosted custody run 46214502311](https://github.com/theislampill/salah_widget/actions/runs/46214502311) independently repeated those bounded checks and imported the exact source. The final owned-branch commit is [12dd85e59e14ccafb40db2a1a81d1ad3e8bb80e4](https://github.com/theislampill/salah_widget/commit/12dd85e59e14ccafb40db2a1a81d1ad3e8bb80e4), with exactly that reviewed tree and both temporary transport files removed. Independent final remote receipt: `35bd526c526f5466877579ea1541dc3617a25a42422a7954a229443cd9183394`. Its 5,673-byte hosted artifact has SHA-256 `c78703635ee253a42eafe8750dfd9d56ad32eb8c55824aa6919ac82e4e562245`. These are source/build results, not physical-device observations.

## Acquisition and integration frontier

Chromium synthetic observer health002 passed 39 checks on each page and nine top-level checks, with strict isolation and observed cleanup independently received under receipt `358f97a629e18c2c3bb4f68c42391a041d9c8795071787e9bafbec9b56e9da13`. The preceding health001 failure is unchanged. No product image or native acceptance came from these synthetic pages.

Firefox1538 synthetic health001 remains **FAIL**: 38/39 normal-page and 33/39 error-page checks. Both initial about:blank and target lifecycle events were retained; the 404 script had two distinct observed requests. Their causal mechanism remains under investigation. Strict isolation and finite observed cleanup passed at that run's scope. It neither diagnoses nor retries the original Firefox1522 campaign. A separate prospectively admitted raw-protocol diagnostic then returned 38/39 checks on each page: the lifecycle count still failed, but the duplicate 404 did not recur. It retained 239 protocol records, 10 local requests and no stream overflow; subresource requests exposed their preload causes. That new observation does not identify the prior duplicate cause. Its result remains FAIL, with strict isolation and observed cleanup true. Independent actual-result receiving is pending. Any successor diagnostic needs a separate admitted source, finite population and unchanged historical disposition.

R0035 owns the sole `pro/integration-four-lane` path. Receive the four-path DOM correction at 68f6 separately, exclude the lane-only a49 CI trigger, deduplicate the exact R0040 decoder, and regenerate the combined candidate after the product transport joins. The exact A2 producer and shared admitted acquisition interface remain pending. The two requested original Chromium reference/offset PNGs remain the smallest input dependency for historical hidden-control validation. G-F0 is unmet; G-F1/G-F2 are reserved; G-F3's existing conditional disposition is unchanged.
