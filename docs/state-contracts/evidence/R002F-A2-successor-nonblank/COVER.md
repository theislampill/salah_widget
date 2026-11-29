# Nonblank outcome — durable receiving package

This package preserves the complete sealed inputs and evidence for **one exact V2 diagnostic execution**, together with programs and receipts for checking the archive's bytes. It makes two separate bounded opinions reviewable:

| Opinion | Disposition and meaning |
|---|---|
| Independent V2 instrument-source review | **PASS** for the exact caller/helper/input/runtime tuple at source scope; no pixels or launch authority supplied by that review. |
| Independent receiving of execution 001 | **PASS** for one actual nonblank completed original cloud raster, recorded styled geometry, original capture fence, exact retained pixels, and canonical process/lock closure. |

The actual original source is **144 × 232**, with **9,475 nonzero-alpha pixels** and alpha-byte sum **1,921,154**. Its capture interval is **118.20000000111759 ms**, within the original inclusive 200 ms budget, with **one source copy and zero renewals**. Every retained PNG/RGBA pair decodes byte-identically. The context screenshot begins **231 ms after that interval** and remains a later live-context image.

The two detached legacy pre-mask/masked samples remain **UNQUALIFIED**. Their exact bytes do not qualify the scalar-X projection, unequal-axis/border mapping, selected sky producer, exposure/foreground/gain-one join, native product or S1, physical display, human appearance, or acceptance. The captured original cloud canvas was hidden while the refined canvas was visible; the selected renderer's pixels were not captured as a joined source sample. Timetable and weather inputs are explicitly synthetic; this is no provider, prayer-accuracy, or factual-weather result.

## Complete retained populations

| Archive prefix | Complete sealed population |
|---|---:|
| `nonblank-product-proposal-v2/` | 77 original input files, including its seal and the complete original V1 proposal under `prior-v1/` |
| `nonblank-instrument-review/` | 34 files: the complete original V1 source review, still **GAP-REVISE** |
| `nonblank-instrument-review-v2/` | 39 files: the complete V2 source review, **PASS at source-instrument scope** |
| `nonblank-outcome-review/` | 60 files: the complete sealed outcome review, including all 26 actual run files, five operator records, and operator source |

These populations total **210 source/evidence files and 4,482,990 bytes** before publication metadata or compression. `publication/` contains this cover, the build and receiving programs, an input-receiving receipt, and the payload manifest. All original bytes and seals are retained. Original V1 failures, historical blank/MIME records, controls, stdout/stderr, and reviewer packaging failures keep their original classifications. In particular, the outcome review's first association builder exited 1 after a passed stability receipt; the separately retained metadata-only correction exited 0. No browser execution was retried.

The actual run and operator bytes already exist in the sealed outcome review. `publication/PAYLOAD-MANIFEST.json` explicitly maps their original locations to `nonblank-outcome-review/received/`; it does not duplicate them beneath the V2 input directory. The complete original V1 proposal is similarly mapped to its already-retained V2 `prior-v1/` copy.

## Immutable associations and path meaning

The operator terminal receipt is SHA-256 `0aaf7d1120680b85b851bc996e5b1ee8cf1871b65fdd522acfbff56c86d5aed8`. The original outcome seal is `ed8e95b0101675c82016e5c6c65f38416a9f6633e9086a52e26b6efbd0ff2543`; its report is `3fb1b4489315acb8bcb16056870329f75782a99f95ebb84d4f5f76d0622ef192`.

The 82 runtime assets remain associated with published product commit `ecf996e495dcfd33306dab46635d6a522d571293`, tree `e7e127ccf00b427728e7cf312ff0c0bb3d82da79`, and execution successor `d4b665ae9bffb9c457661b7f51013ec78c42c821`, tree `870681ec4b8cb439eb05809b20c1a8008f2a3e75`. Their exact asset list and the independent per-file SHA-256/Git-blob joins are retained. **The 140,121,960 bytes of runtime assets and the installed runtime/browser executables are not copied into this package.** Packaging does not re-execute those assets or refresh the historical observation's currentness.

Sealed reports, scripts, and receipts retain their original absolute paths and timestamps. Those strings still describe the original workspace and execution; they have not been rebased. Archive-relative mappings are additional receiving metadata, not claims that the original instruments are location independent or directly runnable after extraction. This package is an evidence archive, not a rebuilt worktree or an installed execution environment.

## Deterministic archive and exact receiving

`nonblank-outcome-publication.tar.gz` contains only regular files with safe relative POSIX member names, sorted lexicographically. Its USTAR metadata is normalized to mode `0644`, UID/GID/mtime zero, and empty owner names. Gzip has mtime zero, no stored filename, and compression level 9. The builder generates the archive twice from the same frozen content and compares the second stream byte for byte without retaining a redundant second copy.

The receiving program checks the supplied archive SHA-256, ordinary Git blob ID, and payload-manifest SHA-256; gzip/USTAR structure; complete safe regular-file census; every member's length/SHA-256/Git blob; every original seal and its exact population; and the nonduplicated operator/run/V1 mappings. It **does not extract or execute any archived instrument**. A new receiving receipt can be written to an explicitly selected fresh path. For example, supply the literal digest values from the outer package manifest:

```sh
python3 receive-package.py \
  --archive nonblank-outcome-publication.tar.gz \
  --expected-sha256 ARCHIVE_SHA256 \
  --expected-git-blob ARCHIVE_GIT_BLOB \
  --expected-payload-sha256 PAYLOAD_MANIFEST_SHA256 \
  --receipt FRESH_RECEIVING_RECEIPT.json
```

The actual invocation and result are retained in `RECEIVING-RECEIPT.json` and its terminal record. `BUILD-RECEIPT.json` records deterministic rebuild equality and archive identities. The outer `PACKAGE-MANIFEST.json` binds the archive, cover, programs, payload/input manifests, build/receiving receipts, and terminal evidence. Post-archive hash receipts intentionally remain outer sidecars to avoid a circular archive hash. Publish that complete outer package association with the archive.

No Git/canonical changes, browser/server/lock operations, network access, commit, or publication were performed by the packaging task. Root retains independent receiving and final publication responsibility. This package grants no merge, audit lifecycle, native-gate, or acceptance authority.
