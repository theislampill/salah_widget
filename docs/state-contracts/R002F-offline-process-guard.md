# R002F round 8 — finite regression process guard

**Execution configuration, not acceptance. Refs #96.**

## Historical preparation: observed abnormality

The pre-success sections below preserve the original preparation and failure
observations. Their not-yet-complete statements applied at those checkpoints.
The observed terminal successor later in this file supplies the current T
offline result; the unchanged assertion, process and acceptance guards continue
to apply. No earlier failure or unknown cause is rewritten.

The complete registered population has not yet produced a terminal qualification
on this host. Two full attempts reached the inherited native-group process guard:

| Subject | Actual outcome | Partial observations retained |
|---|---|---|
| `44f1c6570631efc82ce0b1ad24a3d7d31f8ae58a` | INCOMPLETE; outer exit 1; native group exceeded 1800 seconds | Eight assertion failures, later repaired in separately recorded fixture/provenance changes; 86 later groups not started. Explicit 384 MiB V8 old-space setting. |
| `3a5a66a4ba0ed089e415267114d25ff9f1b39c6a`, tree `e250488b7f732409df1ea64b2946534a08bd2288` | INCOMPLETE; outer exit 1; 1807.189 seconds overall; finished 2026-12-01 19:23:07 UTC | Runner contract 46/46, exit 0. Native process exceeded 1800 seconds: marker 124, actual child return code null. Partial TAP contains 1730 `ok` lines including four TODO directives, no `not ok` line and no terminal summary. The other 86 groups were not started. No setup errors; all recorded source inputs stayed unchanged. Explicit 2048 MiB old space, matching the measured ordinary Node heap limit. |

The native partial output does not prove completion, adjudicate the ledger, or
supply a population PASS. A later successful result cannot rewrite these records.
There is no GC profile or other evidence establishing a GC or product cause.

## Cause that can be acted on

The serial native test population did not finish within its inherited aggregate
process guard in either observed attempt on this host. This is an execution-configuration issue
affecting the whole registered command; it is not a finding that a product
freshness, renewal, display or phase deadline should be relaxed. Increasing the
heap to the ordinary measured allocation did not produce a complete run inside
the original guard.

The independent timing inventory at 19:21:14 UTC found 66 remaining cases with
matching historical timings totaling 158.23 seconds. The recent thirty matching
heavy cases had a current/historical ratio of 1.897, giving an approximate total
native duration of 1995 seconds. This is a planning estimate, not an observation
of eventual completion. A disclosed 35 percent host-variation allowance gives
about 2693 seconds before unmatched/new work. The finite new guard is therefore
**3000 seconds**, declared before the next whole-population execution.

R0028 section 11 explicitly defines `nativeTestGlobTimeoutSeconds` as a
manifest-declared process guard, records `boundSeconds`, and distinguishes it
from product criteria. The filed R002F body sets no 1800-second aggregate Node
performance requirement. The round 8 commission authorizes offline instrument
work while forbidding criterion weakening. This change uses the existing
configuration route; it does not alter the runner or add a hidden override.
The generic `--timeout` flag does not supersede the native manifest guard.

## Bounded countermeasure and workflow arithmetic

- Change only `nativeTestGlobTimeoutSeconds` from 1800 to 3000. The population,
  command order, serial Node argv, every case and simulated interval, source,
  frame/call observation, product assertion, per-test/VM bound and expected-failure
  ledger remain unchanged by this configuration change.
- Keep timeout classification as INCOMPLETE with later launches stopped. Keep
  every other command's declared/default bound. A new timeout is not an expected
  failure and receives no acceptance credit.
- The initial countermeasure allowed the hosted suites step 75 minutes and its job 110 minutes. The retained
  parent result's non-native groups took 980.275 seconds (16.34 minutes); a
  35 percent planning allowance is 22.06 minutes. The 75-minute step leaves
  25 minutes after the 50-minute native guard. The job also accommodates the
  existing setup maxima (15 + 5 + 5 + 5 minutes) and five-minute retention step:
  30 + 75 + 5 = 110. Other jobs, security settings, triggers, actions, tool versions,
  verdicts and retention settings are unchanged.
- Run the existing registered runner-contract/census and R002A qualification
  controls, freeze the actual new subject, then execute the whole population in
  a fresh directory. Preserve the real producer exit and all output.

The new numbers are process limits, not promised runtimes or native performance
qualification. A hosted run of the changed workflow is still required. The
existing workflow does not trigger on a PR whose base is the unmerged PR 186
branch; use its supported authorized dispatch after publication or its ordinary
main-targeted trigger at the appropriate integration stage. No hosted action was
performed here.

## Expanded separate-command population before the final freeze

The A/B/C/D presentation repairs add separately registered commands after the
initial process-guard calculation. Retained successful scoped timings are A
9.150 seconds, B 62.269 seconds, C 7.984 seconds, the C.4 model 1.472 seconds and
D 121.937 seconds. Their sum is 202.812 seconds. Adding that deliberately
conservative allowance to the older complete non-native duration of 980.275
seconds gives 1183.087 seconds; the same disclosed 35 percent host allowance is
1597.167 seconds, or 26.619 minutes. This is planning arithmetic, not a new
whole-population measurement or a claim that the scoped subjects are identical.

The final declared suites step is therefore **80 minutes**, leaving 30 minutes
after the unchanged 50-minute native guard. The job is **115 minutes**:
30 minutes setup + 80 minutes suites + 5 minutes retention. The former 75/110
configuration remains a recorded earlier preparation. No new timeout failure
caused this adjustment; the expanded population was accounted for before its
first final execution. Native guard 3000 seconds, all product/test deadlines,
every assertion, the exact ledger and stop-on-timeout semantics are unchanged.
The final whole run must supply its actual duration and census, and the hosted
workflow still needs its own observed result.

## Historical preparation: acceptance boundaries

The expected-failure ledger remains exact. No assertion, freshness allowance,
request limit, preparation deadline, motion rule or owner decision changes.
The declared finite guard is recorded in the runner receipt. A configuration
change creates a new qualification input identity: the earlier 64/121/3-case
independent receipts retain their actual e222/3a5a execution subjects and can
supply only the explicitly verified unchanged-input scope.

The next full result and independent review must be appended with their actual
subject, census, ledger and non-passes. No current complete-run, hosted, Windows,
browser, owner or delivery success is asserted by this document. If the bounded
countermeasure fails again, stop and diagnose the remaining cause; this is not
authority for repeated guard escalation or smaller test populations.

## Observed terminal successor; previous attempts remain historical

On `de579e9dcfb9f282744c0edf49c9da7fd792d7ab` / tree `9934cf34aa7bf24986cc350eb649984e821b7263`, the subsequent complete Linux invocation returned
actual exit 3 and literal **PASS_WITH_DECLARED_FAILURES (10)** after 2742.061
seconds. All 93 commands returned: 88 PASS and five declared-failure groups,
with exactly the ten actual IDs listed in the [offline checkpoint](R002F-offline-qualification-de579e9.json).
There were no unexpected FAIL/INCOMPLETE rows or setup errors; all 19 recorded
source inputs stayed unchanged. The manifest's 3000-second native-group guard
and 600-second aureole diagnostic guard were used without a per-run override.
The runtime used 768 MiB V8 old space and the separately retained native Linux
terminal launch route. This is an observed complete successor, not a cause
finding about earlier signals, timeouts or the lost session.

Raw result SHA-256: `d65f0773984344d78a0f5e1927cbf9e8df6a308bc55a9f95901af708fe883e9c`; raw process receipt:
`fb2f4459e142fd3ebdae99464217944e71c94093feeab452e83b0d3e7bd4528d`. Complete independent terminal receiving:
`e7256d0030a3dee6759831a6f2080fa8bfea90d23c1446a6484544d0db38f965`. Earlier raw outcomes remain unchanged:
the two 1800-second INCOMPLETE attempts; the 3caee9 failed run and timed-out
tail; the de579e9 384-MiB failed run; the lost 768-MiB route with no terminal
exit; and the first native-terminal run's weather-file SIGKILL. The latter
completed 14 of 17 weather cases before the signal; its later three cases
were unobserved in that attempt. The unchanged isolated 17-case diagnostic
and this new whole run have their own successful receipts. No signal cause
has been established or inferred from those later outcomes.

The opening not-yet-complete statement and earlier planning arithmetic above
describe their historical checkpoints. Actual hosted, Windows, browser and
owner acceptance remain separate outstanding observations. The run's source
identity remains T when later documentation/evidence commits are assembled;
their exact changed-input checks must be recorded separately.

## Public copy and record boundary at this composition

The exact current345 package has actual normalization, copy, union and independent receiving. The [public association inventory](evidence/R002F/current-M-01/derived/public-evidence-associations.json) names each actual copied occurrence and its distinct raw/normalized digest and manifest. The [complete normalized proof index](evidence/R002F/current-M-01/derived/registered-proof-index.json) is reconstructed from all80 qualified parts plus the complete reconstruction manifest; it is not a monolithic privacy-pass claim. Current345 uses its actual V11 helper; original794 remains its separately qualified V10 package.

This is the record-composition checkpoint. The later actual containing commit establishes Git retention; its precisely affected checks, final qualification envelope and delivery/receiver/seal have their own receipts. A detached final delivery reconciliation may resolve those common gates without rewriting this checkpoint. The actual tested product subject remains T; no future containing commit, widget-browser observation, owner decision or remote acceptance is asserted here.
