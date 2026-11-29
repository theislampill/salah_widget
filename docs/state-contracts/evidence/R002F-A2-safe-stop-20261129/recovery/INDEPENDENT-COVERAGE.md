# Independent recovery coverage

This is read-only inventory evidence for OWNER SAFE STOP. No engineering, tests, browser, Git mutation or remote action was performed.

## Packet completeness

All 21 available top-level payload manifests in the 23 key packet roots were checked against their listed file bytes and sizes. No listed member was absent or mismatched; no regular supplemental member was found outside those payload lists plus their closing manifest/seal files.

Headline payload counts exclude closing files. Preserve 118 total files for the actual bridge execution packet (116 payload + MANIFEST/SEAL), 205 for the cloud prepared port (203 + MANIFEST/SEAL), 104 for bootstrap production review (102 + MANIFEST/SEAL), and 88 for the pin review (86 + MANIFEST/SEAL). The failed gate contains 195 files, including its self-excluded output manifest.

The actual bootstrap-local-custody packet has no standalone manifest: preserve all 19 regular files. Its operation journal contains 30 completed operations. R0040 root observation likewise has no standalone packet manifest: preserve all 8 files, alongside all 64 files of the independent receiving packet.

## Candidate mappings and authority

RECOVERY-COVERAGE.json records exact source paths, bytes, SHA-256, modes, and intended canonical mappings for the 11 prepared/helper execution postimages, 8 cloud prepared paths, 3 pin candidates, and historical runtime-source proposals. Exact prepared file bytes were checked against PORT-MAP records. Historical execution is retained as history; recovery publication is evidence/candidates only. It does not adopt these paths into the active product, tests, or registry.

All 11 preupload files matched their specified size, SHA-256 and raw Git blob ID. They total 4,995,563 bytes and remain uploaded-but-unreferenced evidence at this observation. Both gate and pin archives were opened and every member compared to the original packet: complete 195- and 88-file censuses, including closing manifests/seals. No archive bytes need duplication in the delta recovery bundle.

## Negative and supplemental evidence

Keep the original bridge 46-case invocation INCOMPLETE despite its passing child, alongside the 69-case PASS and later 46-case PASS. Keep the precheck refusal, source-census timeout/diagnosis, separate index reconciliation, and supplemental readback. The sealed manifest already includes these records. Preserve all earlier cloud red/repair states, bootstrap production size/receiving negatives, v1 local-custody HOLD review, failed hosted gate and receiver preparation negatives, and pin review preparation negatives via their complete packet manifests.

## Specific unresolved recovery question

The bridge packet retains the later 3,141,343-byte raw index at index-read-only-reconciliation/before-index.bin, SHA-256 826fcf84b3534d6cdcae252ac9d68f5777fd6e5b295bc984ca6f45c496dc97f2. Its earlier index SHA-256 2c4950b0e84a2b09754d4a07297ec8e642ab7cfc3b5b01e4a56108af82a2e62f is documented, but this bounded key-packet inspection did not locate those earlier raw bytes. The global inventory must either locate them by hash or retain this as an explicit gap. The transition remains unattributed; no new diagnosis or qualification was attempted.
