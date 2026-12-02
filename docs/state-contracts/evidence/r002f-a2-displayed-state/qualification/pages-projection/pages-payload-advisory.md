# R002F-A2 advisory Pages source projection

The complete Git-tree projection is **341,675,770 bytes across 1,153 included files** at local delivery commit `c2f1a8e8dfab38e20034a3855b9147bc083174d0`. The preferred base projects **340,308,650 bytes across 1,124 files**. The delivery adds **1,367,120 bytes and 29 files**, with no included path removed.

This is an exact source-input projection under the repository's existing inclusion policy. It is **not a Jekyll build, a Pages artifact measurement, a deployment result, or an R002B within/exceeds verdict**.

## Bound identities

| Input | Commit | Tree | Included files | Projected bytes |
|---|---|---|---:|---:|
| Preferred base | `1ca9cc10358a4545bb4f4be401ff5ec913d98544` | `597afd1198f2d3e2b1d5ca47ffe15c101de2f5b9` | 1,124 | 340,308,650 |
| Local delivery | `c2f1a8e8dfab38e20034a3855b9147bc083174d0` | `f53a287e92ab632becbeb429fa5ad84039335e2a` | 1,153 | 341,675,770 |

The base and delivery use the same `_config.yml`, with no additional exclusions. The policy functions were executed directly from `tools/pages_payload.py`, SHA-256 `c1946826919dbd0e92dac4db5c7b79166a4889558b44863634e2fedae73a393c`. They exclude components starting with `.` or `_` and apply the configured string prefixes. The retained R002F-A2 evidence packet falls under `docs/state-contracts/evidence`, so its files are excluded by the existing policy. The main evidence report remains included.

## Measurement method and completeness

All **86** nonrecursive GitHub Git-tree GETs returned untruncated listings. Every one of their **1,220** immediate path/mode/type/blob-or-tree identities matched the local base's `git ls-tree` records. Only included directories were traversed; excluded evidence subtrees were not fetched.

The **1,124** base file sizes came from the immutable tree metadata. For delivery, **1,064** files retained the same path/mode/blob and reuse those metadata sizes. The other **89** files were sized locally, and their actual bytes were checked against their delivery Git blob identities: **60** changed existing paths and **29** new paths. There are **no missing metadata records, no removed included paths, and no removed protected paths**. No blob body was downloaded for this calculation, and no `git ls-tree -l` operation was used.

The projected total is 341.675770 decimal MB, or 34.167577% of the policy's 1,000,000,000-byte reference bound. Subtracting the projection leaves 658,324,230 bytes. Those are arithmetic comparisons of the source projection; rendering and build-generated files were not measured.

## Retained receipts

- [Machine-readable advisory receipt](pages-payload-advisory.json): SHA-256 `2d0d03aac2611f75c8d7109116c1cccf347649b72fa3f125e71f8c5bbba5efb8`.
- [Complete included-file manifests](pages-payload-advisory-manifest.json): SHA-256 `32cf5998b664a51e5f47e15fa83fa7377bef526da240ae0b3a84ebb72a7f74a6`.
- [Raw nonrecursive tree response metadata](pages-projection-remote-tree-metadata.json): SHA-256 `2c70eabfaef2232a1f23dc6e979e54b6f443c89abb8c82fa87742e2a04a062d7`. The receipt separately records every raw response digest.

The policy's source-input digest, which also includes `_config.yml`, is `f83ef32fc19df09a9de716bbba8b36e88a0411ee2e8178b836926c02e5d63f5e` at the base and `b336aa654f02a88a18bb9bb8856ee096b8002bf48b54b856c6da11b3af57c721` at delivery. These identify projected source inputs; they do not assert a remote delivery branch or a hosted build.

Excluded archive-removal totals are deliberately not reported because their subtree sizes were not requested. This read-only analysis did not modify the repository, run tests or builds, or create any remote object or ref.
