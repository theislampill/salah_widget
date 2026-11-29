# Pages projection API attempt — ADVISORY ONLY

**Disposition: API unavailable; no projection obtained. No Pages payload verdict.**

The requested exact candidate is `64aa930964db59fc4c1daa99b8b826adb394e1ce`, tree `d462d6e768a85942538772be13998c54b52a1175`.

The single read-only GitHub recursive-tree request returned a tool error: `Transport closed`. No tree entries or `truncated` flag were returned. Therefore the API/local path-mode-type-blobSHA equality check could not be performed, and neither candidate nor baseline size projection was calculated. The task's explicit stop condition was honored; no fallback bulk hydration or large artifact/media download was attempted.

## Reducer inspection

The existing `tools/pages_payload.py` source was read without mutation. `config_excludes` parses the configured string-prefix exclusions; `project_listing` applies them plus Jekyll's dot/underscore path-component skips, totals kept/removed source-file bytes and lists protected removals. `project_listing` is explicitly advisory. The normal `tree_listing` path invokes `git ls-tree -r -l -z`; that function was not called. Neither the module nor any reducer was executed by this failed API attempt.

Local Git metadata confirms the same instrument Git blob at candidate64aa9309, baseline70c77 andc8a13b05. Exact commit/tree/blob identities and local program SHA-256 are in [attempt.json](attempt.json).

## Distinct failed attempts and limits

The earlier parent-reported blob-size command attempted `git ls-tree -r -l` and exhausted shared disk while hydrating excluded media. This later attempt used only the GitHub Tree API for sizes and failed before receiving metadata. It is a separate API transport failure, not a successful replacement, a measured budget failure, or a change to source or site behavior.

No recursive local inventory was requested because there was no API population to compare. No source/config/workflow/deployment mutation, tests, browser, build, site read or artifact streaming occurred. Published-source inventories alone cannot supply missing blob sizes. A future successful nontruncated API response, matched to local metadata-only `git ls-tree -r -z`, would permit only the requested source-metadata projection. It would still not establish an actual built-site or delivered-artifact verdict.
