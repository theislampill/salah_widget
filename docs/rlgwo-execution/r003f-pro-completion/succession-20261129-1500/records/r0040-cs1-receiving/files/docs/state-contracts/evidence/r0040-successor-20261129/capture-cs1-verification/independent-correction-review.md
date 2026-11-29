# CS1 — narrow independent correction review

**Report state: FINAL**  
**Disposition: PASS — source-only CS1 correction**

## Attestation and scope

Reviewer: `/root/review_engineering`, GPT-6 Astra Pro. This is continuing non-author reviewer context, not a fresh conversation. I previously reviewed capture E1/E2/E3 corrections, other supervisor/workflow/root-union units, and independently diagnosed CS1 on the original source. I did not author either corrected file. The prior public peer comment informed the CS1 commission; this correction verdict is based on the exact source diff and my own executions. I read the author's source-only packet, not author execution/verdict streams. Parent summaries of separate checks are not used as evidence for this disposition.

The review covers only sparse/inherited row admission, complete selected-image/validated-row association, and preservation of directly affected evidence behavior. No browser, server, native acquisition, supervisor, product, full regression suite, or hosted route was executed. No repository source, docs, registry, controller, or GitHub object was modified. All review outputs are separate from the sealed original RED collection.

## Verified identities

| Subject | SHA256 |
| --- | --- |
| Author source-only packet, copied as `received-source-packet.json` | `3815a72663e01504a4d137ccaa7cb75329000d094fd450326f8550e43cf341a8` |
| Corrected `tools/qa/r0040/capture.cjs`, 32,344 bytes | `a1511b930de55562e1c4f9335dbd83d8f4b4a1699be55624c230410958d112e2` |
| Corrected `tests/r0040-capture-timing.test.cjs`, 21,129 bytes | `1983656e233e8102f90884372f72ba11f6ec05991c22c969bb2833222daa5ebe` |
| Original capture | `9594b7b4c58fe6c99349666efbcf7afa4f8fdfce3e28b4b74b27c794af4e866a` |
| Original timing tests | `ee7266f595a0f9d1af2ad84a1e407f73cbbbd80e8cb846af8234c2c6b61b10ae` |
| Own frozen source/dependency manifest | `5a395d26bfff8506a4ccf8e175c6c816821953646b51d89c7e1811833ff45348` |

The comparison baseline is commit `ded80791c548ebd19c4e9700a90b656791887192`. Corrected working bytes are bound by hashes, not represented as committed at that baseline. The retained probe's `head` field names that comparison baseline; its separate source hash identifies the corrected bytes. Both source-only packet files and Git blob hashes were checked against my own frozen copies. Frozen inputs were verified before execution and afterward; live candidate hashes still matched at final verification.

All paths below are relative to `/workspace/scratch/03904059ffe0/receiving/capture-cs1-correction` unless explicitly qualified.

## Source conclusion

No remaining finding was demonstrated in the commissioned CS1 scope.

At `capture.cjs:174–182`, `everyOwnRow` inspects every numeric index with `Object.hasOwn` before validating its value. Its use at page-clock admission covers both `frames` and `claims`, including claim validation in the expiry-observation path. A hole or inherited index now raises the existing malformed-row error and uses the existing rejected-observation sidecar. Input arrays are neither filled nor compacted.

At `capture.cjs:184–210`, matching now requires a positive in-range integer image ID, an own indexed row, an agreeing row ID, and a finite row timestamp. Eligibility additionally requires `matched.length === ids.length`. Together with the preserved equal image/row lengths and no-duplicate rule, this prevents a plausible matched subset from qualifying an unmatched selected image. The dense duplicated-row-ID counterexample is ineligible even though its original `missing: []` remains visible. Retaining that field is honest evidence of the calculation; eligibility no longer relies on that field alone.

The complete source diff has only the density helper/admission changes and the association changes. I also compared the acquisition/raw-write/selection region, numeric thresholds and coverage calculation, and the entire remainder after `JSON.stringify(observed)` against the original. They are unchanged. This preserves the 60 fps and minimum-frame requirement, 25 ms gap/boundary limits, duration/coverage conditions, original raw and selected ordering, rejection persistence, cleanup behavior, and native qualification ceiling. The original native-cadence helper is unchanged in the frozen dependency set.

## Actual verification

| Independently executed population | Result |
| --- | --- |
| Exact supplied capture timing test file | **39/39 PASS**, exit 0; no skips/cancellations |
| Adapted copy of original independent eight-case probe | **8/8 PASS**, exit 0 |
| Focused independent density/claim controls | **4/4 PASS**, exit 0; also checks exported cadence rejects inherited frame slot |

The original eight-case probe remains unchanged. Its adapted copy differs by one expectation argument: sparse capture admission now requires `expectedError: true` instead of false. Its directory-relative source/output paths bind it to this new correction directory. No input, eligibility expectation, threshold, PNG generator, association case, or other check changed. Original and adapted probe hashes are respectively `20c849862c5403fde03018dd90b9f12b8fadfe04b7d21e38401f14e8f33dcbf8` and `af4d8236d8066fb4829c39bc4a5c484c12a08d6adf6dd728eea8fa2821660943`.

| Original case | Original result | Corrected result |
| --- | --- | --- |
| Dense 30 ms actual capture | eligible true | eligible true |
| Sparse 30 ms actual capture | eligible true; no collection error | **eligible false; malformed-row collection error** |
| Explicit-null capture row | ineligible; original rejected observation retained | same |
| Dense duplicated row ID, 30 ms capture | eligible true despite 3 images/2 matches | **eligible false**, same raw rows and 3/2 association retained |
| Dense 3000 ms exported cadence | eligible true | eligible true |
| Sparse 3000 ms exported cadence | eligible true despite 360 images/359 matches | **eligible false**, same 360/359 diagnostic counts |
| Dense duplicated row ID, 3000 ms cadence | eligible true despite 360/359 | **eligible false**, same 360/359 diagnostic counts |
| Missing image, 3000 ms cadence | ineligible, missing frame 181 | same |

The focused controls independently retain a positive nonempty claim array, reject a sparse claim index, reject an inherited claim index, and reject an inherited frame index. Rejected sidecar bytes equal independent `node:v8.serialize` bytes; their hash, length, own slots and holes are checked after deserialization. Custom JavaScript prototypes are not portable V8 snapshot identity: the focused input descriptor separately records the injected inherited value, and no claim is made that V8 preserves the prototype. Inherited values are never promoted into own observed rows.

Across the two independent probes, all 32 received PNG bodies were retained byte-for-byte in original order, including stop markers. Selected IDs remain `[1,2,3]`. Every actual capture result retains `nativeScoredPackEligible: false` and `evidenceScope: point-png-diagnostic`.

## Retained evidence and reproduction

| Artifact | SHA256 |
| --- | --- |
| `supplied-39.stdout` | `925f7b0a1342bd83b9ee914ecc5f6e27786e22cbbc85de9acf3e11f5b22e2347` |
| `supplied-39-receipt.json` | `dde078560da05cde5201435f8e9928e032b1b5394af970352d813228730ecfff` |
| `run-1/result.json` / identical `independent-8.stdout` | `f073de98cc69c1f9914f17c49e6ef27da75037755a6ae65055d33964544452f6` |
| `independent-8-receipt.json` | `517e6dcf05fb99a203c6c52aeb1fc75fb9a3171f569572466151a09f89e3087d` |
| `focused-own-slots.cjs` | `d4d8f7cea573de226fe1c9f09c64144709de4607ebd23458fb527985c3f978b7` |
| `focused-1/result.json` / identical `focused.stdout` | `8cea113491ac2075e42ae31ef0b7386b7c8849aea75df4e9527b309c0c51fd3b` |
| `focused-receipt.json` | `cae3ff0fa243164a7c2fb93ccd0d4b1c5c2e114c382bcd0bcdd538172a3eba63` |
| `comparison.json` | `9d9e2efce13aaaf76bb162e95e57b820a45023e05078320544989b47f917a61d` |
| `evidence-manifest.json` — 116 pre-report files | `ee497cad8fca58b577962b5bf21aad24bd4956e0a397176c899f0a94899a1fb7` |

All three stderr files are empty, SHA256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. Exact argv, exit codes and streams are retained. The main probe can be replayed with a fresh output directory:

```sh
node /workspace/scratch/03904059ffe0/receiving/capture-cs1-correction/independent-probe.cjs /workspace/scratch/03904059ffe0/receiving/capture-cs1-correction/replay-new
node --test /workspace/scratch/03904059ffe0/receiving/capture-cs1-correction/source/tests/r0040-capture-timing.test.cjs
```

The original CS1 collection remains immutable: all 68 original manifest entries were rehashed, as were its manifest and report. Original result SHA256 `eb7f892efa081a563c0f5923999311170d77d7062a1d884d08348d3e959eb0e0` still records **4 PASS / 4 FAIL, exit 2**, and original report SHA256 remains `913f725ae12327f20ffbf76737a83c2fe2ad8cc854ed80bed228c8c313749174`. It was not rewritten or replaced by this correction evidence.

## Disposition limit

PASS applies to this exact two-file source correction and the bounded synthetic controls above. It does not establish real transport reachability, browser/native/physical capture quality, product or caller behavior, whole-R0040 acceptance, publication authority, or lifecycle closure. No broader execution or review is implied.
