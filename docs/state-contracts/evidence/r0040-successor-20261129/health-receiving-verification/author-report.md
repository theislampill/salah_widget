# R0040 health source/route receiving — implementation result

Report state: FINAL  
Disposition: Implementation frozen for non-author review. This is an author
self-check and source receiving result, not an independent review or runtime
qualification.

## Commission and implemented scope

The root commissioned the actual canonical receipt of seven public R003F health
bodies, the unchanged inline fixture and inventory, a source/relocation manifest,
data-only canonical route declarations, a contract document and focused tests.
Only these thirteen new repository files are in the candidate:

- Eleven files in `tools/qa/r0040/fixtures/r003f-health/`: seven exact bodies,
  original inline fixture, original inventory, relocation manifest and route JSON.
- `tests/r0040-health-fixture-receiving.test.cjs`.
- `docs/state-contracts/R0040-health-fixture-receiving.md`.

No canonical caller, supervisor, regression registry, controller, peer source,
generated product file, original branch or main branch was edited. Nothing was
staged, committed, pushed or posted. The root owns regression registration,
non-author review, integration verification and any later publication.

The baseline repository HEAD was independently read as
`709914c9a53074b1e23b7346c02be35fdfd493fa`. The owned paths have no entries in that
HEAD. This baseline is not asserted as the current identity of the new files;
the candidate is bound by the byte inventory in `packet.json`.

## Exact inputs and transformation

Incoming bytes were selected only from the sealed public receiving receipt
`45e0a4870c4fcdefdfd9087adffd6ecb5f9dc92d4ef425ed8ce19950af92e577`.
The root had separately read and replayed that receipt before this commission.
The one-shot receiver, retained here as `materialize_received_inputs.py`, checks
the receipt digest and each selected byte length/SHA-256/Git blob before any
repository write. It uses only Python byte/JSON operations; it does not import
or execute R003F code. It refuses an existing destination.

| Source | Exact original subject | Actual copied population |
|---|---|---|
| Body materialization and original inventory | Commit `b28e699d2fd27e6fc331404d6bb9f752342fbea5`, tree `bc1ef2f68a161edf184bcbf068058e78e29c052e` | Seven body files / 1,002 bytes; unchanged inventory 9,149 B / SHA `81bd99d01abaf9397092a8b403becbd9e89d2f119fbf195793ecdbe629cd8f4f`. |
| Original inline fixture | Commit `7232ab40f4866ffcffbd5b010b30bfd2b745e671`, tree `d9fd2bbd7debeaa558601e8f851da98315578c25` | Unchanged 7,123 B / SHA `2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395`. |

All nine original files total 17,274 bytes. Bodies retain their exact basenames
under local `bodies/`; the two original JSON files retain exact bytes, including
their original path strings and raw expected CSS/page-error/marker data.

The new relocation manifest records original subjects/paths/Git blobs separately
from the relocated paths. Its `sourceFiles` array contains exactly seven canonical
`{path, bytes, sha256}` records. The new route document has `purpose: "health"`,
the original two document identities/URLs and ordered request populations of six and five.
Routes use only the canonical ten fields. Each ID is derived from the original
page ID and request index; `attempts` is 1; `fulfill-local` becomes `serve` and
`abort-declared` becomes `abort`.

| New data artifact | Bytes | SHA-256 |
|---|---:|---|
| `route-declarations.json` | 5,866 | `31bf4f63557a172f3acb86b41bcca90498079753dd64d2d2d2d88744b71fb07c` |
| `source-relocation-manifest.json` | 5,740 | `614bbe1ecd9b86b6ecc8bd844cde701b56acfdd4cd4bd8b8f84d063f3b922e89` |

Page 1, request 4 is the actual zero-byte file, declared 404/text/javascript, empty
SHA `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`.
Page 2, request 4 retains the same URL but its separate 42-byte 200 body/SHA
`5c9982733d7326fe6a5625053216350f166847440c3f6bc3953cfdc5600f2f69`.
The external page 1, request 5 remains a separate abort with explicit null source,
body hash, MIME and status. There is no URL-only collapse or invented response.

## Observed RED and GREEN

The exact test file was written before any of the eleven receiving data files.
Its SHA-256 is unchanged across both runs:

`2854a10b1b760d886754be185a7f718d808adeec1fcd5b9c25ac9e7649ee1934`.

Both runs used the exact same command:

```sh
node --test tests/r0040-health-fixture-receiving.test.cjs
```

| Run | Actual result | Evidence |
|---|---|---|
| Initial RED | Exit 1; one enclosing test failed at the required-files assertion, before its subtests ran. All eleven data inputs were absent. | `baseline.json`, `red.json`, `red.stdout.txt`, empty `red.stderr.txt`. stdout SHA `f73e8318c6b4fe7856e0bfbe2adff43a328b83bc25f4df2311d1eca49b99c4d5`. |
| Receipt GREEN | Exit 0; eight tests passed, zero failed/cancelled/skipped/todo. Seven focused subtests plus the enclosing test. | `materialization.json`, `green.json`, `green.stdout.txt`, empty `green.stderr.txt`. stdout SHA `560e5eb632ba9f907cec524725ddc1ac6432a44d6b8d9d6628e266e0f11d72ee`. |

The output uses Node's human-readable reporter and is retained as `.txt`, not
misrepresented as TAP. The RED is a missing canonical source-custody input, not
a product defect, HTTP 404 observation or browser failure. The GREEN establishes
actual local receipt and declaration consistency.

The checks independently pin all nine original byte sequences and Git blobs;
separate original provenance from the seven serving source files; join every
inventory/inline/body instance; require exact closed route/document/top-level
shapes and ordered unique IDs; check all original method/full-URL/type/status/
MIME/body/source translations; preserve the zero-byte 404 versus same-URL 200 case; and
require explicit null response fields on the sole external abort. No peer
generator/caller, canonical admission function, browser or server was executed.

## Review and integration boundary

`frozen-tree/` contains exactly the thirteen candidate files with repository
relative paths. `packet.json` binds every file's bytes/SHA-256 and the supporting
evidence. A reviewer can run the same Node command with `frozen-tree/` as its
working directory; the focused test imports only Node built-ins and reads only
these contained data files. The packet does not rely on active root author or
reviewer work.

Non-author review should check exact source custody and relocation, per-document
request preservation, the closed canonical route field names/types, the real
zero-byte negative versus later success, the null abort, and the absence of
invented current identity or observed runtime evidence. The root must register
the new instrument in `tests/regression-population.json` and receive the exact
registered-population result before using any broader regression claim. This
author did not run a full suite or claim its verdict.

No complete `CallerExpectation` has been created. Actual public/raw/server joins,
CSSOM, geometry, clock/process/supervisor/lease/lock observations, production
Firefox capability and runtime qualification remain separate work. No native
PNG acquisition, physical-device result, human judgment, G-F0, owner acceptance
or human/physical-resource waiver follows. The earlier missing-source finding,
peer instrument/caller defects and prior receiving reports remain intact.
