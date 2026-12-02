# Independent Moon selected-cloud source-association review

**The exact reviewed change preserves retained initial-receiver custody.** The prior association correctly rejects the new whole-file detail hash and needs an exact successor association. No original-manifest rewrite or validator exception is justified.

The authoritative source-bound record is [moon-selected-cloud-source-review.json](moon-selected-cloud-source-review.json), SHA-256 `e46564c49e5dd527c8a57edcaa8bbba28b7b08d1160fcc2388dcc4c7957d9816`. It records the full source identities, independent byte comparisons and the existing validator's expected rejection. The comparison base is `1ca9cc10358a4545bb4f4be401ff5ec913d98544`. This is an independent source review, not a new rendering, timing, browser or release qualification.

## Exact findings

| Boundary | Finding |
| --- | --- |
| Original manifest | Exact SHA-256 `f1184150163bb992279fe7a4f031917cd71d8558b2951b1997bf8dd67a3705f5`; bytes unchanged. |
| Original detail source | The retained pre-cache fixture exactly matches the original manifest's `3cfa1498918706adf21a5f8462f27f9919bed9402f179b03ae3e932500c5cba0` source. |
| Helpers outside `startMoonDetail` | Prefix **2896 bytes** and suffix **558 bytes** are identical in the original, preferred base and current source. This includes all six helper functions listed in the JSON. |
| Ordinary raw-cloud sampling | The complete **758-byte** block is unchanged from the preferred base. The added enclosing `else` does not alter that block. |
| Selected-cloud change | All detail changes are inside `startMoonDetail`: optional input, one reusable canvas/reference, selected-plane mapping, and cleanup. Reversing exactly those enumerated edits reproduces the base file byte for byte. |
| Native wrapper | Only forwarding of the optional third argument and the explanatory custody comment changed; reversing them reproduces the base file exactly. |
| Other receiver sources | Four sources remain exact original bytes. The engine and digest sources remain exact predecessor-associated bytes. Receiver binary, parent asset manifest and WASM identities remain pinned. |
| Existing validator | Scoped invocation rejects `moon/src/moon-detail.mjs` with `Initial receiver source drift`, as required before a successor association is pinned. No full build or test suite was run for this review. |

The unchanged derivative builder returns `MoonEngine` and `canonicalScene`, invokes `create` and `canonicalScene`, and then uses the pinned WASM directly. It never calls `startMoonDetail` or `MoonEngine.render`. The new selected-plane branch therefore does not change receiver derivation or the retained compact approximation.

Selected clouds are already filtered and masked. The new branch samples their logical sky rectangle into the current device-resolution Moon footprint without applying either operation again. The ordinary null-input route remains available. Source equality supports custody; separate publication, Node Canvas and browser evidence must establish the applicable output and rendering claims.

## Exact association recommendation

Keep `moon/initial-manifest.json` untouched and preserve every `originalSha256`. Change only the detail pair's current hash to `bb7cc615c484cc1a503badc9ac9e47db35819759d9177c9c12f269d81dc28b4b` and update its reason for the optional selected-cloud path. Keep the engine and digest pairs unchanged. Use the JSON review hash above for `independentReviewSha256`; link the predecessor association `48ca605daaefdc836adfb4a7da6b85114a4a0d9d144f5b4e056a7857b1cfd00f` and its independent review `e17ea5d85f7246c39b9a213b87addf4d3e74a369ca994150e10ba485f4764f38`.

`moon-native.mjs` needs no new allowed pair because it is absent from the original manifest's source set and the derivative builder's loaded units. Record the preferred comparison base explicitly. Once the successor association is serialized, pin its exact hash in `tools/build_moon.py`; preserve the original manifest pin and the current exact-match validation behavior.
