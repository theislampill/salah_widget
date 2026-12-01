# Research verification

Baseline: `004339e4741a4478c49dc963489f4ad50f3cf20d`.
Scope: this evidence directory only. This is not a product qualification or an acceptance-row disposition.

## Reproduced results

- A fresh `astronomy/independent_series.py --output <scratch-file>` run reproduced `astronomy/series_results.json` exactly, including all 25 extrema, numerical brackets, example/checkpoint checks and three February witnesses.
- A fresh `astronomy/check_horizons.py` run completed successfully using the retained raw DE441 responses. Maximum root discrepancy was 13.504895567893982 seconds and RMS was 7.14573452128797 seconds.
- `census/compare.mjs` and `census/compare.mjs --jpl` completed successfully. A separate source reviewer independently checked all 525,600 minute bins and exclusion-band totals against the retained census.
- A fresh `cache/cache-policy.cjs` run completed successfully for all 24 rows. Submission counts match recorded requests; adoption counts match completion events that increased the unchanged host's render counter. The script's ordinary-control request-time/numeric-scene equality assertion passed.
- The cache investigator also reran `cache/replay.cjs` and `cache/diagnostics.cjs`, and syntax-checked all three cache JavaScript programs. Numerical results and fixture sensitivities are retained in that directory.
- A separate source reviewer checked the cache instrumentation, source map, and report. The reviewer confirmed the limited VM interpretation and identified the forecast, prospective-target, regime-transition, and pixel-scope limits now stated in the report.

## File and publication scope

- Product source, existing tests, generated widget output, the existing contract, and repository instructions are unchanged. All new files are under this evidence prefix, already excluded from Pages by the baseline `_config.yml`.
- The official VSOP87D Earth file remains byte-preserved: SHA-256 `8b160c859136d467f2be7fc29efa8a9652e95516dfbde00e4c739d7ddc90ca91`.
- Raw coefficient and Horizons-response files preserve their original trailing spaces. An unrestricted `git diff --check` reports those spaces; the check excluding only these retained raw inputs passes for authored source, documentation and generated result files. Generated CSV line endings are LF.
- The repository's Pages payload instrument was inspected. A whole-tree projection was stopped because it required materializing unrelated blobs in the partial checkout. No build/artifact payload verdict is claimed. The unchanged exclusions and evidence-only diff establish that this branch adds no intended published path.

## Limits

No production direction function or scheduler was installed. The forecast uses known future replay values. No browser pixels, real worker latency, continuous presentation guarantee, taper-support handoff, reconvergence bound, complete R41-CTL/LE-2 matrix, Safari result, or human visual assessment is claimed. The 60-second astronomical allowance is empirically calibrated for these 2026 roots, not a rigorous global physical-error theorem. No unmet acceptance row is proposed as a residual pass.
