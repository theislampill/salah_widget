# R0040 shared capture instrument

This receiving interface reconciles the source contributions recorded on
[R0040 issue 145](https://github.com/theislampill/salah_widget/issues/145),
[R0035 issue 102](https://github.com/theislampill/salah_widget/issues/102) and
[R003F issue 140](https://github.com/theislampill/salah_widget/issues/140).
It is an instrument increment. No renderer, native population, physical display,
human evaluation or combined product is accepted by publishing it.

## One canonical entry

`tools/qa/r0040/shared-instrument.cjs` exports the functions below. The native
pack verifier consumes its `score` export. The original cadence owner and
straight-RGBA decoder remain unchanged. Platform receivers must use this entry
prospectively and bind its dependency hashes before acquisition; an old
capture-time instrument hash cannot be replaced retroactively.

| Export | Behavior and owner |
|---|---|
| `installMarker` | Original R0040 off-card 16-bit marker, monotonic rAF history, original ordinals and armed interval; browser-context function |
| `score` | Existing R0040 `native-cadence.cjs`: positive brackets, whole-stream marker order, exact native PTS tick differences, every-marker clock agreement, original strict cadence guards |
| `outputMode` | R0035 reviewed X11 output parser: isolated selected output, one active rate including adjacent tokens, terminal CR normalization and the original greater-than-60 physical-output precondition |
| `readHiddenMaskPath` | Exact R003F R2 pure observation helper: one `.observe()` call, no adopting getter, unknown current/detail states retained, observation errors propagated |
| `validateLunarBracket` | Both PNG-side observations must contain Boolean flags and the correct current-and-available conjunction, against an independently supplied recipe hash and explicit expected detail state |
| `decodePng8` | Strict raw static 8-bit RGB/RGBA PNG capture subset, with explicit metadata and optional opaque-alpha precondition; no colour conversion or native admission |

The marker is an application timing label. It is not evidence that the associated
product paint reached a physical display. The decoder must independently bind
ordered native window/crop pixels, original timestamps and the associated marker.
Keep source and delivered media, original ordinals, raw clock domains, full stop
bytes and failed streams. PNG diagnostics and complete FFV1 capture populations
retain their distinct admission criteria.

The [raw PNG receiving contract](R0040-png-receiving.md) supplies byte-preserving
readback and a fresh-output CLI without an undeclared image-library dependency.
Unlabelled colour data remains unlabelled; lane colour/admission policy is separate.

## Exact received source and dispositions

| Contribution | Exact identity | Disposition |
|---|---|---|
| R0040 seven-file correction | Public source `2eb3a5da46f881938fabc1c458c6bb953a64aa49`, tree `802a9e776d8d559bc26c7e3201e4130f648918dc` | Keep stronger canonical cadence/clock/RGBA implementation |
| R0035 positive-bracket proposal | Patch SHA-256 `92a11530823694110dca902771962d22eb79c46f90b223acad15cc96ad057c71`; proposed legacy pilot `aa9c98a913729ac7cb0d20555db4d04058d2e58d73640946c1e7d30a671dd1df` | Required invariant already present in canonical cadence; do not install the older duplicated scorer |
| R0035 active-mode/CRLF proposal | Patch SHA-256 `2a95c5e6b4266ed7b0920b885b8ca391b98777836ff5554358314b6f0bf904c3`; proposed wrapper `820cd366d1d708c33e3c38b629398bd8c8578766354056031df7e19f82036a32` | Exact repaired `outputMode` function received into the shared owner; historical wrapper/source pins stay historical |
| R003F observer | Commit `c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f`, tree `320d140fbb28fdf185978243df0bebb5b2f4c0de`; recipe SHA-256 `bef7d68f46112993d3790e6fa9538668c891ed6d6e694b2553a40a63acfcf662` | Exact `readHiddenMaskPath` function received; original recipe and fixed-SHA Python validator remain immutable |

The marker function is copied byte-for-byte from the recovered pilot with SHA-256
`632ad26ab25ca75b28006c413ba3f6020b47ec2b6f2257a5a525d6db749848ce`.
The received function hashes are:

- marker: `5f5d0aaf4277ab2f0d390522366fe5e9ae0f9ecbf3df2827f1b66e0857945782`;
- X11 parser: `b785c6cfcd1504bc57ffa9f815f9e064f734e2724b29140ab50744f9d5d3a1aa`;
- lunar observer: `3e7c6eac83bcf9baea8d449bce6d87676a22119fbca6d1c2a9e569b57738ddbe`.

The R0035 portable wrapper still pins its historical mature source and separate
acquisition dependencies. Receiving its parser does not authorize that wrapper
to capture a newly combined product. Its owner must prospectively bind the exact
source, shared tools, browser, output mode, heartbeat and loaded arm. R0040's
strict >=60 requirement, the portable route's >60 output precondition and
R0035's separately authorized nominal-60 compositor floor of 60000/1001 are
distinct. This module introduces no threshold option or nominal-60 exception.

## Lunar receiving seam

For an exact future recipe, a caller can use:

```javascript
const {readHiddenMaskPath, validateLunarBracket} = require('./shared-instrument.cjs');
const beforePng = await page.evaluate(readHiddenMaskPath);
// The recipe performs and retains its original native PNG acquisition here.
const afterPng = await page.evaluate(readHiddenMaskPath);
const schema = validateLunarBracket(receipt, {
  recipeSha256: trustedRegistry.recipeSha256,
  expectedDetailEnabled: trustedRegistry.expectedDetailEnabled,
});
```

The recipe must place those actual observations in exactly one `hiddenMaskReceipt`
or `visibilityHideReceipt` wrapper. This example does not create the PNG, receipt,
registry or evidence association. A self-declared receipt hash is not the trusted
registry. The validator returns `nativeQualified: false` even on success.

This Boolean schema precondition does not establish image membership/digests,
source/variant/binary/settings/DPR/raster identities, accepted frame/time/tier/
geometry, same-session B0/offset/reference/hidden relationships, exterior guards,
timing or isolation. Those observations and original R003F criteria remain
required separately. In particular it does not resolve the failed +/-1 L* hidden
sky control, G-F0, or reserved owner visual gates. R003F's 51/max16 marker class
and R0040's 16/max5 header class remain separate; this entry does not convert them.

## Integration boundaries

The R0035 coordinator designated `pro/integration-four-lane` as the sole intended
combined integration/qualification branch. R0040 supplies this source increment
for its exact combined review; consumer-side adoption and peer acknowledgement
must be recorded. PR161's lunar capture tool and R003F's recovered tool have
different APIs despite sharing a pathname. They require distinct namespaces,
not a filename overlay. Regression registrations must be unioned with IDs,
ordering, multiplicity, inputs and failure dispositions preserved.

A2 owns factual expiry and precipitation permission. Decorative cloud/palette
holds cannot authorize new rain or extend the original deadline. Calendar Moon
display brightness supplies no physical lunar-light authority. Existing rain,
stars and Moon acceptance criteria remain distinct on the combined candidate.

## Verification scope

`node --test tests/r0040-shared-instrument.test.cjs tests/r0040-instruments.test.cjs`
exercises the actual shared functions and existing native-pack consumer. It
includes adjacent/cross-line active-mode ambiguity, mixed LF/CRLF output
isolation, strict output floor, queued lunar state, unknown/malformed flags,
both PNG sides, independent recipe binding, original marker ordinals and reversed
endpoint markers. Synthetic fixtures are not native acquisition. Full FFV1
readback controls and the registered repository suite remain separate checks.

## Canonical platform capability recipe

The shared [Linux Chrome capability source](../../tools/qa/r0040/capability/README.md)
provides an explicitly bounded empty-page launch, genuine host reservation,
PID-file-descriptor cleanup and sanitized actual runtime receipt. Its fixed
Chromium/headless-shell route does not admit Firefox or WebKit through a changed
executable argument. The seven Node controls are registered; the eight wrapper
and four process controls have separate Linux-only recipes and results.
Neither a capability pass nor a registered exclusion establishes product
capture, R40-L1, physical-display or human acceptance. The existing recorder and
all acceptance predicates remain unchanged.
