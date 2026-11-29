# CS1 canonical capture correction — author record

The commissioned two-file correction is implemented and frozen for nonauthor review. Author verification is limited to the actual capture/cadence source running against synthetic transport and synthetic observations. This is not independent review, native qualification or the registered project gate.

## Exact subject

Base commit: `ded80791c548ebd19c4e9700a90b656791887192`; base tree: `33425cf4bba63255105ef39778ad82170287ea2c`. No new commit/tree is asserted by this working-tree packet.

Source-only packet: `source-packet.json`, SHA256 `3815a72663e01504a4d137ccaa7cb75329000d094fd450326f8550e43cf341a8`. Its two files are copied under `frozen-tree/`; the packet does not include this author verdict or test results.

| File | Frozen bytes | SHA256 | Git blob SHA1 |
|---|---:|---|---|
| `tools/qa/r0040/capture.cjs` | 32344 | `a1511b930de55562e1c4f9335dbd83d8f4b4a1699be55624c230410958d112e2` | `322914486e5272cc2bb014455bcf9e552663d3a3` |
| `tests/r0040-capture-timing.test.cjs` | 21129 | `1983656e233e8102f90884372f72ba11f6ec05991c22c969bb2833222daa5ebe` | `68c8d9662d1765cf2219be4bcf1f2a9d1387d1e8` |

## Diagnosis and correction

Public CS1 is [#145/7255662802](https://github.com/theislampill/salah_widget/issues/145#issuecomment-7255662802). Before editing, the author read the independent current-source probe and its retained result: probe `20c849862c5403fde03018dd90b9f12b8fadfe04b7d21e38401f14e8f33dcbf8`; result `eb7f892efa081a563c0f5923999311170d77d7062a1d884d08348d3e959eb0e0`. Both hashes were checked against the actual files. That separate RED remains unchanged: eight cases, four PASS/four FAIL, exit 2. No author replay or overwrite of those artifacts occurred.

The two omissions were distinct. Page admission used `Array.every`, which skips missing slots and visits inherited indices. Cadence eligibility compared selected-image and row lengths without requiring every selected image to match an own valid row. The dense duplicate-ID cases confirmed that fixing array density alone would leave a false eligible result.

The correction adds an indexed own-slot predicate for page frame and claim admission. Sparse or inherited slots take the existing malformed-row rejection path, preserving the rejected observation through the existing v8 serialization path after all original PNGs have been written. Cadence matching now requires an integer marker in the row range, an own row at that marker's index, the matching frame ID and a finite row time. Eligibility additionally requires `matched.length === ids.length`.

There is no filling, filtering or renumbering of the source observation. A dense duplicate-ID observation remains visible in `rows` with no collection error, while its unmatched selected image makes cadence ineligible. Existing `missing`, coverage and other diagnostic calculations are retained; an empty `missing` list alone no longer implies complete association. The prior independent probe's sparse-capture expectation of a null collection error is historical RED behavior; current sparse capture deliberately reports malformed-row rejection.

## Actual author RED → GREEN

The identical test source was used for both commands:

`node --test tests/r0040-capture-timing.test.cjs`

| Stage | Capture source | Exit | Tests | PASS | FAIL | Receipt SHA256 |
|---|---|---:|---:|---:|---:|---|
| RED | `9594b7b4c58fe6c99349666efbcf7afa4f8fdfce3e28b4b74b27c794af4e866a` | 1 | 39 | 26 | 13 | `80846e932e8898c5e7a5c97d478ec9838755f87b275a2c8466459c648e6af555` |
| GREEN | `a1511b930de55562e1c4f9335dbd83d8f4b4a1699be55624c230410958d112e2` | 0 | 39 | 39 | 0 | `e882c736dfd769aa113d159e78fc553a24554ef1c2c07f1f04d5f802c28bb0e7` |

RED ran 2026-11-29 13:27:16.565976–13:27:17.871390 UTC; GREEN ran 13:27:44.767632–13:27:46.033252 UTC. Both stdout/stderr originals and execution receipts remain under `red/` and `green/`. RED stdout SHA256 is `116e05979a7ddf07e9ceda60af5178e87c96d3398378e38000be2ca72666c38d`; GREEN stdout is `a1844ed86d0968e3489bd6017d71d8bb5e56571e295a87cdf33df5a317c19ee6`. Both stderr files are empty. The initial RED receipt's TAP-summary extraction returned an empty summary because Node emitted its spec reporter; its original output is complete, and `test-summaries.json` records the counts parsed from that retained output without altering the original receipt.

All 21 prior controls passed both runs. Their original definitions were mechanically reconstructed by removing only the new block, additional import and optional transport observation injection; the result is byte-identical to the old test SHA256 `ee7266f595a0f9d1af2ad84a1e407f73cbbbd80e8cb846af8234c2c6b61b10ae`. The 18 new controls cover:

- Dense own frame/claim admission and complete positive association.
- Sparse and inherited frame/claim slot rejection, original own-slot v8 preservation, exact PNG bytes/order/protocol metadata and the explicit native ceiling.
- A dense duplicate row ID remaining visible while cadence is ineligible.
- Exported reducer cases at both 30 and 3000 ms: dense positive; sparse, inherited, duplicate-ID and nonfinite-time negatives; missing-image controls.

The 13 initial failures were the four frame/claim admission cases, the dense duplicate-ID capture case, and all eight direct invalid-row association controls. They failed on the missing rejection, false eligibility or overcounted match population. The first production correction made those same tests pass. No test assertions were relaxed or changed between RED and GREEN. Capture source and test hashes were identical before/after each command. Test temporary output directories were cleaned by the existing test cleanup; the separate independent RED's original 16 PNGs and v8 artifacts remain retained unchanged.

## Preserved scope and remaining gates

The selected interval, stop/pre-roll/post-stop rules, raw arrival-order PNG retention, rejected v8 path, 60 fps minimum, 25 ms gap/boundary bound, original clock calculations and `point-png-diagnostic` / `nativeScoredPackEligible:false` ceiling are unchanged. No screenshot, page, browser, process-supervisor, physical presentation or human judgment was acquired or fabricated. The synthetic observation's actual browser-transport reachability is not established here.

`git diff --check -- tools/qa/r0040/capture.cjs tests/r0040-capture-timing.test.cjs` exited 0. The exact two-file diff was read. Root owns adjacent instrument/PNG/census checks, independent review, documentation/evidence joins and publication. This author ran no full suite, browser, build or dependency install and made no registry, repository-documentation, GitHub, ref or controller changes. No R0040 phase, whole-work-order, deployment or acceptance closure is claimed.
