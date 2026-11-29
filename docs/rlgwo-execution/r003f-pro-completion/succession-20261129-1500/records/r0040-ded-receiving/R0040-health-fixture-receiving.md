# R0040 — received R003F health source and route inputs

## Scope and ownership

`tools/qa/r0040/fixtures/r003f-health/` contains actual received source bytes and
data-only route declarations for the original two-document R003F health fixture.
R0040 owns this canonical receiving directory and the translation into canonical
route fields. R003F remains the owner of the original fixture and body
materialization. The original source identities and relocated paths are recorded
separately; relocation does not create a new peer source identity.

This is a source/route input to the canonical caller. It is **not a complete
`CallerExpectation`**, an HTTP observation, a production Firefox adapter, a
runtime permission, or a successful call to `admitDocument`. The data does not
invent a current source commit/tree, CSSOM, geometry, navigation event, process,
clock, supervisor, lease, lock, or native image observation. The shared recorder,
PNG and process/caller ownership remain unchanged. There is no product or
presentation behavior change.

## Exact received sources

The seven body files and unchanged body inventory were received from
[R003F b28e699d2fd27e6fc331404d6bb9f752342fbea5](https://github.com/theislampill/salah_widget/commit/b28e699d2fd27e6fc331404d6bb9f752342fbea5),
tree `bc1ef2f68a161edf184bcbf068058e78e29c052e`. The unchanged inline fixture was
received from
[7232ab40f4866ffcffbd5b010b30bfd2b745e671](https://github.com/theislampill/salah_widget/commit/7232ab40f4866ffcffbd5b010b30bfd2b745e671),
tree `d9fd2bbd7debeaa558601e8f851da98315578c25`.

| Received item | Original path or population | Bytes | SHA-256 |
|---|---|---:|---|
| Inline fixture | `tools/qa/r003f/r003f-firefox-health-fixture.json` | 7,123 | `2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395` |
| Body inventory | `tools/qa/r003f/firefox-health-bodies.inventory.json` | 9,149 | `81bd99d01abaf9397092a8b403becbd9e89d2f119fbf195793ecdbe629cd8f4f` |
| Seven bodies | `tools/qa/r003f/firefox-health-bodies/*` | 1,002 total | Individual byte lengths, SHA-256 values and original Git blob IDs are in the relocation manifest. |

The two JSON files retain their original filenames and exact bytes in the
receiving directory. Their original paths inside the JSON deliberately remain
original paths. The seven bodies retain their basenames under the local `bodies/`
subdirectory. No peer JSON was rewritten to suggest that the peer published the
relocated paths.

`source-relocation-manifest.json` records each of these nine files with its
original source subject, original path/Git blob, exact length/hash and relocated
repository path. Its separate `sourceFiles` array has exactly the seven body
records in canonical `{path, bytes, sha256}` form. The inventory and inline
fixture are provenance inputs, not served response bodies. The manifest also
binds the exact `route-declarations.json` bytes/hash. It is 5,740 bytes, SHA-256
`614bbe1ecd9b86b6ecc8bd844cde701b56acfdd4cd4bd8b8f84d063f3b922e89`.

These files are the peer's newly reviewed materialization. They do not recover
unknown historical private files or change the separate frozen product-eight
serving manifest. R003F's earlier source/instrument findings remain on their
original subjects.

## Data-only canonical route declarations

`route-declarations.json` is 5,866 bytes, SHA-256
`31bf4f63557a172f3acb86b41bcca90498079753dd64d2d2d2d88744b71fb07c`.
Its closed outer shape is `{schema, purpose, documents}`, with schema
`R0040/health-route-declarations/1` and `purpose: "health"`. Each document has only
`id`, `url`, `mainRouteId` and `routes`.

The two documents retain their original order and identities `new-health-1` and
`new-health-2`. Route order retains the original request order. Each route ID is
`<original-page-id>-request-<original-zero-based-request-index>`; the main route is
request 0. All route IDs are distinct, including repeated URLs in different
documents. The first document has six routes and the second has five: ten local
serving instances and one external abort.

Each route has exactly these canonical input fields:

```text
id, url, method, resourceType, attempts, disposition,
sourcePath, bodySha256, responseMime, responseStatus
```

`attempts` is 1. Original `fulfill-local` becomes `serve`; original
`abort-declared` becomes `abort`. URLs retain their complete original spelling,
including main-document queries and the loopback origin/port. Method, resource
type, declared status/MIME and body digest are copied without reinterpretation.
A serving route's `sourcePath` identifies the corresponding relocated body.
Original terminal/error/style expectations stay in the original peer JSON;
they are not added as new fields to the closed canonical route shape.

| Original request | Canonical source/response declaration |
|---|---|
| `new-health-1`, request 4, GET/script `http://127.0.0.1:43991/real-sky/native-data.js` | `serve`; `bodies/native-data-404.empty`; status 404; `text/javascript`; **0 bytes**, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. The file has no newline. |
| `new-health-2`, request 4, same URL/method/type | A separate route and `bodies/native-data-200.js.body`; status 200; `text/javascript`; **42 bytes**, SHA-256 `5c9982733d7326fe6a5625053216350f166847440c3f6bc3953cfdc5600f2f69`. |
| `new-health-1`, request 5, GET/fetch `https://r003f-health.invalid/declared-negative` | `abort`; `sourcePath`, `bodySha256`, `responseMime` and `responseStatus` are all explicitly null. No response body or source file is invented. |

The empty health 404 is a non-main script response declaration. It is not positive
CSS evidence, a successful product response or a generic allowance for 404s.
The original fixture expects `requestfinished` for it and `requestfailed` for
the separate external abort. The same URL's page 2 success must not be collapsed
into page 1's negative case by a URL-only map.

## Expected fixture data is not observed evidence

The original inline fixture still contains its raw `style`, `pageErrors` and
marker expectations: `#r003f-health`, absolute position, left 3px/top 4px;
`R003F_EXPECTED_HEALTH_ERROR`; config/native markers on page 1 and the additional
data marker on page 2. Copying those bytes does not establish measured CSSOM,
actual page errors, marker execution, rendering or geometry. No synthetic
replacement observation is provided to make a complete expectation appear
admissible.

A future complete caller must receive and bind its actual current source
identity, runtime capability and document identity. It must obtain the actual
public/raw/server request joins, response body hashes, HTTP status and actual
Content-Type, including parameters; the declarations here are expected values.
It must satisfy the applicable CSS, page, clock, persistence and process/lease/
lock witness requirements. The received source inputs do not confer permission
to launch a browser, serve these files or acquire native PNGs. No native,
physical-device, perceptual or human result follows from this receiving.

## Verification boundary

The focused source check is:

```sh
node --test tests/r0040-health-fixture-receiving.test.cjs
```

It reads only the local received data using Node built-ins. It checks all nine
original file lengths/SHA-256/Git blob identities; the exact relocation and
seven-body source population; each inventory/inline/body join; closed route
shapes and ordered unique IDs; all request translations; the zero-byte 404 versus
same-URL 42-byte 200 distinction; and the abort's explicit null response fields.
It executes no peer caller/generator, canonical admission, browser, server or
process adapter.

The initial RED is missing canonical receiving input, a source-custody gap—not
a product defect or failed HTTP run. The succeeding GREEN establishes receipt
and declaration consistency only. Focused source checks do not substitute for
the root's registered exact-population regression verdict, independent review,
runtime qualification or owner acceptance.
