# Raw PNG receiving contract

This shared QA increment answers R003F's [decoder/dependency request](https://github.com/theislampill/salah_widget/issues/145#issuecomment-7247736587).
It changes no product, capture recipe, image, photometric threshold or accepted
evidence. The older `tools/qa/r0041/png.cjs` remains a separate diagnostic reader.
No Pillow dependency or new wheel is added to qualification.

## Interface and admitted file subset

The canonical `tools/qa/r0040/shared-instrument.cjs` entry exports
`decodePng8(buffer, options)`, implemented in `tools/qa/r0040/png.cjs` with the
repository's pinned Node 24.14.0 and built-in `zlib`/`crypto`. It decodes only
noninterlaced, static, 8-bit RGB/RGBA PNGs. It is **not a general PNG-conforming
decoder**. Unsupported input is rejected; it is never converted to this subset.

The permitted chunks are `IHDR`, consecutive `IDAT`, terminal `IEND`, and at most
one each of `sRGB`, `gAMA`, `cHRM`, `pHYs` before image data. Every chunk has its
full bounds, type/reserved bit, CRC, length and order checked. Metadata integers
retain PNG's unsigned 31-bit limits. `sRGB` rendering intent and `pHYs` units are
validated; `sRGB` with contradicting `gAMA`/`cHRM` is rejected by this strict
profile. Missing header/data/trailer, trailing bytes, invalid zlib framing,
truncation, concatenated/trailing compressed data, excess/missing decoded bytes
and undefined scanline filters are rejected.

All five PNG filters are reversed at the original byte depth. RGB receives its
format-defined opaque alpha; RGBA alpha remains unassociated and byte-exact,
including RGB values under zero alpha. No gamma conversion, colour transform,
rescaling, interpolation, premultiplication, flattening or normalization occurs.
Sixteen-bit, palette, greyscale, interlaced, animated and other profiles are
unsupported. This deliberately rejects `tRNS`, ICC/CICP/HDR, `sBIT`, EXIF,
palette/text/unknown chunks rather than ignoring their possible meaning.

Options may only lower the resource ceilings: 64 MiB input, 16,777,216 pixels,
and 4,096 chunks. Declared dimensions are checked before decoded allocation;
inflate output is limited to exactly the declared scanline byte count.
`requireOpaque: true` adds the explicit requirement that every alpha byte equals
255. Without it, transparent input is returned honestly. Opacity is not repaired.

## Colour is a separate admission

The returned `color.encoding` is `srgb-chunk` only when the file actually declares
`sRGB`; otherwise it is `unlabelled`. Gamma/chromaticity integers are separately
reported even when they resemble sRGB values. No profile is inferred from a
filename, browser name or the absence of metadata. The decoder does not certify
chromaticity physics or the fidelity of an embedded colour declaration.

Every return includes `nativeQualified: false`. A decoded file or `sRGB` declaration
does not prove the browser/source/scene/variant, screenshot membership, actual
displayed geometry, time/clock association, exterior/network guards, physical
display, or a lane's native acceptance. A trusted capture contract must separately
admit colour interpretation. In particular, treating unlabelled browser PNGs as
sRGB needs the original lane's explicit, bound acquisition evidence; this module
does not introduce that policy. R003F's hidden-sky tolerance, G-F0 and reserved
visual gates are unchanged.

## Raw output for Python consumers

```sh
node tools/qa/r0040/png.cjs --input capture.png --out NEW_DIRECTORY --require-opaque
```

The CLI creates a fresh directory containing `pixels.rgba` and `receipt.json`.
The receipt records width/height, original type/depth, raw byte counts, complete
PNG/RGBA SHA-256, colour declarations, decoder SHA-256, Node version and the
opacity precondition. It never overwrites an earlier reduction. A failed command
is not an admitted result; a partial output directory must be retained as failed.
The input must be a regular file within the byte bound. The consumer should pin
the expected PNG/decoder identities externally, then read exactly
`height * width * 4` uint8 bytes (for example, with already-declared NumPy).
Self-reported hashes are not independent receipt authority.

Descriptor acquisition requires the platform's nonblocking file-open support;
the same descriptor is then checked as a regular file. This rejects a POSIX FIFO
with no writer without blocking before the check, and avoids a path-stat/open
replacement race. The actual CLI regression covers Linux directories and FIFO
inputs; unsupported platforms fail explicitly and may use the Buffer API on
independently admitted bytes. This does not promise a universal filesystem I/O
deadline. The original blocking revision and independent PNG-1 probe are retained.

The library return's `data` is the same raw RGBA Buffer. PNG and RGBA hashes bind
the bytes read, not a prospective path or a mutable browser canvas. The caller
must retain its original image/receipt association and failed artifacts.

## Validation and specification

`tests/r0040-png.test.cjs` exercises known RGBA and RGB samples across all five
filters, split IDAT, alpha preservation, explicit metadata, corruption/ordering,
31-bit bounds, unsupported depth/colour profiles, incomplete/extra zlib data,
resource limits and the actual fresh-output CLI. It imports the canonical shared
entry. Synthetic fixtures are not acquisition evidence. Private native-image
readback comparisons, when reported, retain their exact source population and
remain separate from this public synthetic regression suite.

Format references: [W3C PNG Third Edition, 2025](https://www.w3.org/TR/2025/REC-png-3-20250624/),
sections 5, 7.1, 9, 10 and 11; [Node 24.14.0 zlib API](https://nodejs.org/download/release/v24.14.0/docs/api/zlib.html).
This strict receiving profile intentionally refuses several valid general PNG
features. Supporting another feature requires an explicit reviewed increment;
it is not a reason to relax a registered image-admission criterion silently.
