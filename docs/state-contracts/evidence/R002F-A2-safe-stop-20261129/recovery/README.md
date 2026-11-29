# A2 owner safe-stop recovery bundle

This is archival data and a restart inventory, not an implementation release. The active product, tests and registry remain at `4bb53f18fa863e17334e1f66373750e1fedf476e` / tree `1a0ec9ee9a4cf3ce6980def350c89bab43775f19`. The recovery-only first cut is remotely published at `31557cf7c3136f531fc9393a0cf357e2fd2d0f62` / tree `c2cb4ab7a3f1b125d8462f3ff2118c528b495763`. The unpublished local868 commit is not a recovery dependency.

## Complete inventory and stored delta

The index contains 6843 distinct physical file records, 7294 logical file paths and 3321 distinct byte contents across 153 packet/program roots. Relocated workspace and tmpfs copies are coalesced by their actual file location; identical contents across different packets are stored once. Original file sizes, SHA-256, modes, mtimes, identities, source paths and closing manifests/seals are retained. All packet restore paths use portable `workspace/`, `tmpfs/` or `canonical-working-overlay/` namespaces beneath a caller-selected output directory.

Exactly 946 novel byte contents (56065456 bytes) occur once in the delta TAR stream. Its gzip stream is 13842881 bytes split into 5 immutable chunks of at most 2900000 bytes. Every new publication file is below 3,000,000 bytes. The published gate and pin-review archives are referenced, not repeated in these chunks.

Every reused byte locator binds an immutable published commit, exact Git path/blob and, when applicable, exact archive member chain. Allowed refs are the released4bb ancestry listed in `LOCATOR-COVERAGE.json` plus verified31557cf7. No reused blob requires a remote route beyond those refs. The catalog verified actual local Git bytes and complete published archive member contents; root independently verified all37 immutable remote file bodies in31557cf7. A local repository containing those published objects is sufficient; a shallow checkout may need the named historical blobs supplied separately.

## Verify or recover without running any project code

Keep this directory and all `delta/` parts together. With a local repository containing the published object history:

```sh
python3 RECOVER.py --verify-only --repo /path/to/published/salah_widget
python3 RECOVER.py --repo /path/to/published/salah_widget --output /path/to/new-recovery-directory
python3 RECOVER.py --repo /path/to/published/salah_widget --output /path/to/new-packet-directory --prefix workspace/parent-bridge-proposal-v4
```

The helper verifies chunk hashes, the complete novel-object census, raw Git blob IDs, outer archive identities, every recovered content SHA-256 and byte count. It never fetches, mutates Git or executes recovered code/tests. An optional `--blob-map` JSON mapping exact Git blob IDs to available local files can substitute for missing local published objects. Those files are checked against their raw Git IDs.

Restoration writes only to a new/empty output directory. It materializes indexed regular-file logical views and preserves their modes/mtimes. Historical directory/file aliases and borrowed venue links are retained as exact metadata in the index and `RECOVERED-LINK-AND-VENUE-METADATA.json`. Attach borrowed venues explicitly using the recorded canonical relative targets and a received pinned release checkout; no original absolute path is required for byte recovery. Restoring packet data does not authorize recreating an execution environment, adopting a candidate or running qualification.

## Candidate and negative-state boundaries

`CANDIDATE-MAPPINGS.json` names all11 historical helper postimages, all3 uninstalled pin candidates and all8 uninstalled cloud prepared-port paths, with exact source and intended canonical mapping. They are evidence/candidates only. The historical69 PASS, original46 runner INCOMPLETE, later authorized46 PASS and both raw index byte versions are retained. The raw-index transition remains unattributed. No prior negative was relabeled or removed.

The complete bootstrap review, local custody source/reviews and30-operation journal, all four relocation scopes/programs/proofs, bridgeV3/V4 and prepared/actual packets, cloud plan/V1/V2 and full205-file prepared packet, R0040 receiving, failed gate195-file packet and pin88-file review are indexed. The bridge actual packet has118 total files including its manifest/seal, rather than only116 payload files.

Three changing closing drafts were snapshotted as observations; failed old/new census fingerprints remain in `CLASSIFICATION-CHANGED-SOURCES.json`. Root publishes later final launch/state and first-cut publication receipts separately. They supersede draft observations without changing frozen author/review/execution evidence.

## Intentional exclusions and screening

Canonical repository duplication, full Git stores and two full quarantine pack containers are omitted and named in `EXCLUDED-PHYSICAL-CONTAINERS.json`. The retained thinpack carriers, exact source-object bindings and both required raw index snapshots remain recoverable. No bit-exact reconstruction of omitted physical pack containers is claimed. System-owned non-task settings and root's explicitly excluded still-growing publication receipts are not copied.

Credential/private evaluation-key screening found no actual restricted material. The preserved detector flags refer only to a35-byte BEGIN-marker literal in a transport negative control, with no key body; exact findings and disposition are both retained. No credential values are reproduced by the screening report.

This packet has no formal controller, acceptance, adoption or readiness authority. Owner SAFE STOP remains in force; restoration is data recovery only.
