# R0040 caller contract — independent health-404 delta review

Report state: **FINAL**  
Verdict: **PASS — bounded source delta only**

## Reviewer attestation and frozen identity

- Reviewer identity: ChatGPT delegated non-author reviewer `/root/review_caller`.
- Independence: continuation of this reviewer's own caller reviews; no author reasoning or another new review was supplied or consulted. Author context reuse: **no**. Other-reviewer visibility: **no**.
- Scope: the health-404 module delta and its tests/documentation against published base `c8a13b05b73bd46c4c6912012e838770e4e0bf6f`. Other root documentation/evidence changes are outside this review.
- Observed repository `HEAD`: `c8a13b05b73bd46c4c6912012e838770e4e0bf6f`.
- The base module hashes to `c12b1d3434bd4b6b42f353a7d45bd1006bf5de6adf33fffb7a143b84f855f72c`, matching the previously reviewed F1/F2 correction.
- Packet and all three current files were hashed before reading, and rehashed after execution; all supplied hashes matched both times.

| Frozen artifact | Verified SHA-256 |
| --- | --- |
| `receiving/health404-review-packet.json` | `3a89a1f96d28aeb3e8d3fe576dff3e3c7f831ed1ff88be42a418898f65400828` |
| `tools/qa/r0040/caller-contract.cjs` | `b3673593921205566ae097f9bd91031e357b710a14f4865ec9b558e77f07f6dd` |
| `tests/r0040-caller-contract.test.cjs` | `e1d1c1f03d96ebad4d71fa4546f925fbf803033c391fd4e8f8c55ee2b9a59bd6` |
| `docs/state-contracts/R0040-caller-contract.md` | `f9502ac67c2ec6a573f0538be0e047566f1ce73bd0e0001390024c8799bfa46f` |

The module diff contains 11 added and 2 removed lines. No repository modification, staging, commit, push, external comment, browser/server launch or native acquisition occurred. Scratch outputs are this report and the reusable offline probe. No audit closure, owner acceptance or runtime admission authority is asserted.

## Findings and disposition

**No material gap found in this source delta.** No corrective change is requested within this scope.

The declaration schema permits literal integer 404 as a candidate status, then `documentExpectation` restricts that candidate using the independent trusted expectation. It requires `purpose: 'health'`, a non-main and non-document route, an exact inventory entry with zero bytes and the actual SHA-256 of the empty byte sequence, and an equal route body digest. Main routes and all positive applied-CSS sources explicitly require 200–299. Other declared error statuses remain rejected. Sources: `caller-contract.cjs`, lines 7, 238–243 and 280–303.

The request-comparison path was not changed. Exact status, MIME, body digest, source path, URL, route identity and attempt counts still bind observed requests to the declared route. The pure functions retain the supplied literal negative record without mutation. The permission depends on trusted purpose; changing an observation or terminal purpose cannot grant the exception.

## Independently executed boundaries

I created `receiving/caller-health404-probes.cjs`, using only the earlier generic synthetic fixture before test registration. I did **not** reuse the new `health404Fixture()` helper. The reviewer fixture uses a different route/source identity, `resourceType: 'image'`, an independently calculated empty SHA-256, and an empty 404 in its first document followed by an empty 200 in its second document. Existing positive CSS remains bound to its separate successful stylesheet. It is synthetic data and supplies no real peer source mapping.

All **28 reviewer cases passed**, each invoking both the initial and terminal validator and checking input immutability, continuation behavior, `prototypeOnly: true`, and all four runtime/qualification/acceptance flags remaining false.

| Boundary | Observed result |
| --- | --- |
| Existing product fixture with successful routes | Initial and terminal comparisons still admit |
| Explicit health empty-404 declaration | Initial and terminal comparisons admit; original status remains literal 404 |
| Trusted product purpose, including a receipt relabeled health | Rejects |
| Observation purpose changed from trusted health to product | Rejects |
| Only terminal purpose changed | Initial remains admitted; terminal rejects |
| Missing source inventory mapping, nonzero source bytes, or self-consistent wrong empty digest | Rejects |
| 404 assigned to `mainRouteId`, the main document, or a separate document resource | Rejects |
| 404 used as external or inline positive CSS evidence | Rejects |
| Declared 403, 500, string `"404"`, or fractional 404.1 | Rejects |
| Changed observed status, MIME, digest, source path, URL, or route ID | Rejects |
| Missing or extra empty-404 attempt | Rejects |
| Additional unknown aborted request | Rejects |
| Observed empty 404 replaced by an abort record | Rejects |

I also independently executed all **11 added health-404 tests**, rather than relying on the author's reported full-suite result. These cover the authored two-page, ten-served-request synthetic population with one declared external abort, exact evidence joins, the empty-body restriction, product/document/CSS exclusion, and the wider set of unsupported/coerced status values.

Commands run from `/workspace/scratch/03904059ffe0/salah_widget`:

```sh
node --test --test-reporter=tap --test-name-pattern='health literal empty 404' tests/r0040-caller-contract.test.cjs
node /workspace/scratch/03904059ffe0/receiving/caller-health404-probes.cjs /workspace/scratch/03904059ffe0/salah_widget
git diff c8a13b05b73bd46c4c6912012e838770e4e0bf6f -- tools/qa/r0040/caller-contract.cjs tests/r0040-caller-contract.test.cjs docs/state-contracts/R0040-caller-contract.md
git show c8a13b05b73bd46c4c6912012e838770e4e0bf6f:tools/qa/r0040/caller-contract.cjs | sha256sum
```

Observed test result on Node `v24.22.3`: **11 tests, 11 pass, 0 fail, 0 cancelled, 0 skipped**. The independent probe reported **28 passed**. The previous 106-control population was not broadly rerun or newly claimed by this review; its prior review scope is retained. No change in the module delta touches weather authority, diagnostic bounds, supervision, process identity or terminal witness acquisition.

## Real peer handoff remains separate

The documentation accurately limits the allowance at lines 230–257 and 439–442. It describes the exact empty-404 conditions and retains the separate requirement to establish the real peer fixture's independently verified empty-body inventory mapping. If the frozen peer fixture creates an empty 404 without a corresponding pinned source file, this schema allowance supplies no mapping. No file may be fabricated or manifest silently altered to force a match.

The reviewer's synthetic zero-byte source entry is an in-memory test declaration, not a created source file, real fixture identity or claimed acquisition. Literal 404 retention is evidence comparison only. No actual R003F caller, response observation, source mapping or runtime is admitted here.

## Final decision

**PASS for the exact frozen health-404 source delta.** The exception remains confined to a separately declared empty health resource, preserves exact observed evidence, and cannot satisfy the tested product/document/positive-CSS escape paths. The real peer handoff, runtime qualification, capture admission, root integration and acceptance decisions remain outside this review.
