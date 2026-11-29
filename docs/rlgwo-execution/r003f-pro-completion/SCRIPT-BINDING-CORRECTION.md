# R003F actual-browser binding correction

This increment corrects the optional DOM observer's Playwright callback owner field.
It changes no product renderer, historical capture recipe, masks, thresholds or native
acceptance rule. The old source and failed execution remain historical evidence.

## Actual failure and causal discrimination

The separately reviewed synthetic `health-001` run used Playwright 1.62.1 and an
explicitly identified Chrome headless shell 158.0.8127.88. It launched once and
completed two ordered fresh fixture pages with zero retries. Both pages reached
DOMContentLoaded and load; selected source bytes, delivery events and explicit
fixture execution/error markers were retained. Strict isolation reported 11 requests:
10 local continued requests, one deliberately aborted external request, no permitted
off-loopback request and no proxy/Node-guard refusal. Nine owned process identities
were observed across sessions; no survivor or cleanup signal was observed. This is
finite process sampling, not a complete kernel process-event census.

The result was **OBSERVER_HEALTH_FAIL, exit 2**. Each page rejected five DOM bridge
messages with `binding owner mismatch`; neither accepted a script event. Those
failures are not rescored. They do not establish the cause of the older Firefox
document-loading failures and are not native lunar or physical-display evidence.

The actual installed Playwright client constructs BindingSource with `context`,
`page` and `frame`. Its installed type declaration and the independently fetched
[v1.58.2 type declaration](https://github.com/microsoft/playwright/blob/v1.58.2/packages/playwright-core/types/structs.d.ts)
agree. The [public prose documentation](https://playwright.dev/docs/api/class-page#page-expose-binding)
still names `browserContext`. The original observer and its test doubles used that
prose field. The correction changes only `source?.browserContext` to `source?.context`;
it retains exact context/page/frame/current-frame ownership and every other guard.
It adds no fallback alias.

## Exact source and independent evidence

| Subject | SHA-256 |
| --- | --- |
| Original helper | `3add25f3a761b9e7c230fbc38e1c9d6529a192d8e2600d83c2f174080efd2f7a` |
| Corrected helper | `da4d4ae82039021368cd19bb5665907ec87ba42bf6913c1763382e134f32309d` |
| Reviewed three-file patch | `35132491b3c79d3d7443a678c7b62c444f292d2f1bb8f238424854926cecfea4` |
| Non-author report | `c80d86c0a4440a1e2273e8cc5ba4f03d63df78712dd2b5809674e58fafc49203` |
| Non-author receipt | `45581b355e3532fe0e3edd551487adf052085bdc08bef67ec43ee2e1db3c6bf8` |

The reviewer reproduced the original 49 passing simulated tests, then reproduced
28 PASS / 26 FAIL when the corrected test doubles and five new cases exercised the
old helper. The corrected candidate passes all 54 cases. Seven additional independent
ownership probes execute the actual installed BindingCall class extract with inert
adapters. They cover missing owners, sibling pages, subframes, changed main frames,
foreign tokens/documents and a throwing unused alias. No tests were removed, skipped
or cancelled. Both existing registered test paths remain registered without a new
population exclusion.

One evidence-copy failure is preserved: the initial retained v1.58.2 type file had
one extra terminal LF. A separate exact 2,103-byte appendix independently rehashes to
Git blob `9c621cff35fb8eb20ce6edf6057cfa15fd306796` and SHA-256
`32727845ab5bd8a9ef3e4844c567c09f6d418fcf0f90d381c00652a6f23e7f6e`.
An explicit erratum withdraws exactness of the initial copy; no source/test subject
or contract text changed.

## Scope and next execution

This is a scoped non-author source PASS. Recovery in an actual browser still requires
a separately frozen run bound to the corrected helper and current source identity.
The original health run remains FAIL. DOM load is not proof of successful evaluation;
valid caller identity and a known token cannot authenticate a claimed DOM event.
`bridgeStreamComplete` stays false, `scriptEvaluationSuccess` stays
`NOT_ESTABLISHED`, and `nativeQualified` stays false. These records confer no G-F0,
physical fidelity, human judgment, combined-tree acceptance or delivery claim.
