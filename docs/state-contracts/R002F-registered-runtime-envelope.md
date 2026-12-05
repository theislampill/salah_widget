# R002F registered diagnostic execution allowance

Refs #96. This is a proposed bounded qualification correction, not product, visual or order acceptance.

## Observed cause

The newly integrated main-tree R0022 aureole diagnostic contains 89 original cases, including real numerical scenes, invalid-input controls, independent whole-receipt comparisons and deliberate source defects. It had no explicit per-command timeout in `tests/regression-population.json`, so the runner applied its generic 180-second default.

Two unmodified registered invocations ended at that default with `INCOMPLETE`: the original full run at `3caee9dc7c744e0132f14bc3e15aac54acb9f2ed` and the focused tail at `fdaacc59ce668676d5b2fa9b69708c2d27b72e3b`. Their only emitted TAP text was the version header. The runner's 124 is its timeout classification; neither receipt observed a terminal child return code. Those results are preserved as incomplete.

Bounded probes on the same authored inputs established import cost of 0.114 seconds, two original first cases in 1.268 seconds and the original public-scene case in 5.345 seconds, all with actual exit 0. A separately declared diagnostic invocation using the supported `--timeout 600` option then completed the unchanged full aureole instrument: 89/89, actual child exit 0, in 193.045 seconds (TAP duration 192.893 seconds). Its 89 individual durations sum to 192.654 seconds; the largest is the original equivalent-UTC/invalid-instant case at 30.881 seconds. This identifies aggregate legitimate case cost beyond the generic allowance, rather than an observed assertion failure or blocked case. It does not rewrite either earlier incomplete result.

The same diagnostic invocation continued into the two previously unstarted commands. R0034 aureole lattice passed 7/7 in 3.075 seconds. R0035 scintillation failed 2 of 72 cases because two mutation source anchors no longer matched the current contribution expression. That genuine integration defect is separate and must be repaired and requalified; the diagnostic invocation's overall verdict is `FAIL`, actual outer exit 1.

## Narrow countermeasure and preserved criteria

Declare `timeout: 600` only for `real-sky-r0022-aureole-diagnostic`. This finite execution allowance has about 3.1 times the observed complete Linux command duration, retaining room for host variation and its fresh subprocesses. Other command allowances and the runner's default, timeout classification, stop-after-noncompletion behavior, output parsers and expected-failure ledger are unchanged. No assertion, scene, case, numeric threshold, mutation or input is removed, shortened, cached away or weakened. The diagnostic's scientific outputs and the product's timing/continuity obligations are untouched. This is an execution allowance for completing the full acceptance population; it grants no physical, visual or responsiveness PASS.

The exact test source remains SHA-256 `19af5fd62af89b53721c4f7f68d09bb8abf458a221b4f8e91aa30c9e03253344`; the diagnostic source remains `339bcefc63408eae48ba3b26a6f60392c26bac777913712fdd42c7b6f81b7be5`. The 89-case diagnostic log is SHA-256 `3762850032f7d2a51213c532d26049a8f787b973bf0acca66f1527afe77efe7b`. Source and producer bindings are retained with the final evidence; the diagnostic observation is not silently substituted for the mandatory final registered population.

## Required follow-through and limits

Independently review this exact declaration and its observed basis. Run the final ordinary registered command without a global timeout override, then the full population on the final stable candidate. Preserve the actual literal verdict, original and new failures, source identity and complete output. A future timeout still means `INCOMPLETE`; it never becomes a passing case or an accepted residual. Windows and hosted completion remain unobserved until their entitled executions occur.
