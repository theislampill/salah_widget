# R0028 draft: typed runtime evidence before ledger credit

This document specifies the structural contract for the successor evaluator. Its changes are limited
to tests, qualification tools and their records. It does not close R0028 or establish a current-head,
full-product or native qualification verdict. Integration and replay evidence must identify the bytes
actually exercised; the historical results below do not qualify the successor.

The assessed head `b4b00265fca7aaa003653f5d97cbc3ad210b6df7` is **rejected**. Its text-based unittest
grammar still refused supported standard runs: progress without a newline, a subtest followed by its
parent's own failure, and a stock `doctest.DocFileSuite`. Extending a list of diagnostic strings does
not repair the shared cause. This contract replaces that grammar and crash-text attribution with
invocation-bound runtime observations. It also retains the conservation and atomic-credit design
introduced after the rejected `abbe2efd` head and subsequently assessed at `2ccc8d5f`; see
[R0028 §14](R0028.md#14-draft-outcome-model-after-the-r4-assessment).

The owner's supported-workflow rule applies to real product bytes, ordinary mistakes, stale or
inconsistent evidence, valid alternative syntax, crashes and interruption. A small handmade fixture
can expose an in-scope defect. A wrong verdict, lost observed failure or refusal of supported valid
input remains a blocker; a historical green control does not exempt the mechanism.

## Evidence authority

Runtime failure authority comes from typed observations and actual process facts. Human output has
**no crash authority**. Printed tracebacks, JavaScript-looking stacks, `Error:` or `FAIL` diagnostics,
logging calls, descriptions and progress text cannot establish or erase an uncaught exception.
There is no crash-text fallback when a required runtime channel is absent or malformed.

Declared reporting protocols still carry their own case facts: TAP, named JSON, JSON-lines and
explicit case-line reports are decoded under their registered protocol. Their case and suite
outcomes must reconcile with process evidence. For unittest, even reporter-looking text is only a
retained diagnostic: identities, starts, outcomes and completion come from callbacks. The scientific
JavaScript child uses official typed Node reporter events for outcomes and inventory membership;
its human TAP is retained diagnostics. Unbuffered Python output helps inspection but is not a
correctness precondition for those callbacks.

`conserve_output()` composes protocol facts, and `conserve_runtime()` adds the independent runtime
obligations before credit. One event observed by both the unittest adapter and the common collector
has one `eventKey` (`stream:seq`); it is not duplicated as a second failure. Distinct events remain
distinct even when their messages are equal. An unreadable, missing or invalid human log withholds
credit but must not suppress a failure already captured in the private channel.

## Invocation-bound runtime channels

`runtime_evidence.py` owns launch binding and capture. Each independently launched recognized Node
or Python command receives a newly created private directory, fresh token and copied producer bytes.
Inherited `SALAH_EVIDENCE_*` bindings are cleared before a new independent launch. A nested evaluator
invocation therefore cannot borrow its caller's channel. Python uses an explicit launcher; this is
not a global rewrite of Python subprocess creation. Scientific children are instrumented explicitly.

The channel descriptor has schema `salah-runtime-channel/1`. Each process or Node Worker writes its
own JSONL stream with schema `salah-runtime-events/1`:

| Field | Binding |
|---|---|
| `token` | The current command's token, supplied through `SALAH_EVIDENCE_TOKEN`. |
| `runtime` | `python` or `node`. |
| `stream` | Fresh stream identity, also the JSONL filename stem. |
| `pid`, `ppid` | Producer process and parent process identities. Node Worker identity also uses `threadId`. |
| `seq` | Per-stream sequence beginning at zero, without missing or repeated positions. |
| `event`, `data` | Typed lifecycle or outcome observation and its validated fields. |

`SALAH_EVIDENCE_DIR` names the private event directory. A stream begins with `start` and normally ends
with one final `exit`; the terminal code must agree with the parent's actual execution record. An
independent root has no `parentStream` and must be the current runner child. A deliberately linked
child carries its parent's stream and launch identity. Node child launch, termination and completion
facts must agree with that lineage. The explicit Worker termination rule below is the bounded
exception to requiring the child's own final `exit`.

Missing producers or streams, invalid JSON, duplicate keys, non-finite values, truncated records,
unsupported events, identity or sequence disagreement, unfinished lifecycles and changed source
bytes deny completion. Semantic fields are validated before use as identities or lookup keys. A
malformed member must produce a bounded integrity issue while preserving independently valid failed
siblings; it must not crash the collector or turn the entire channel into an empty success.

## Evidence record

Every adapter supplies `output.evidence`, schema `salah-command-outcomes/1`:

| Field | Meaning |
|---|---|
| `protocol` | The selected case protocol and its decoded format. |
| `cases` | Exact `name`, `state`, first failure `message`, observation `kind`, and `source`. TAP records retain `failureType`; unittest records retain occurrence and parent identities. |
| `ambiguousTitles` | Repeated TAP/unittest display titles. Distinct case occurrences are retained; a flat ledger title cannot cover more than one occurrence. |
| `complete` | Whether the population and corroborating sources reconcile, independently of whether failures were observed. |
| `issues` | Independent obligations: stable `code`, `kind` (`failure`, `integrity`, `incomplete`), `message`, `source`, and `discharge` (normally null). |
| `barriers` | Explicit whole-command setup messages, retained exactly. |
| `sources` | Digests of captured command output, runtime producers and streams, and any scientific receipt/log snapshots. |
| `suiteOutcomes` | TAP suite facts and whether a failure is demonstrably derived from failed children. |
| `claims` | Explicit outer JSON state claims; they corroborate rather than replace outcomes. |
| `events`, `summary` | Typed unittest observations and their reconciled start/outcome counts. Human descriptions, diagnostic lines and footers do not supply these events. |
| `runtime`, `runtimeChildren` | Captured current root channel and, for scientific commands, separately bound child channels, with their records, source identities and integrity issues. |
| `runtime.evaluations` | Source-bound negative-specimen evaluations: pre-launch contract, exact observed event identities, retained failed subject status and settlement. Only a unique passing ordinary TAP owner can account for the specified events. |
| `ownedLines` | Ownership within a textual case protocol, such as TAP diagnostic blocks; it supplies no runtime crash authority. |
| `invocation` | Parent-generated correlation token for a newly launched scientific command. |
| `boundEvidence` | Retained scientific receipt and child-log byte snapshots used for reconciliation. |

Case states are `pass`, `fail`, `not-executed`, `incomplete`, or `cancelled`. Kinds distinguish ordinary
cases from fixtures, hooks and process observations. The enclosing command row independently retains
setup, execution state, observed return code, raw log digest, scope reconciliation and interruption.

Top-level assertion records in a registered textual protocol remain case evidence, including those
before or after the principal TAP/JSON report. TAP process failure types remain independent evidence
even when the reporter assigns a test name. A suite failure is discharged by failed children only
when it is demonstrably their rollup; cleanup and hook failures remain independent observations.

JSON object decoding rejects duplicate keys. JSON-lines requires one summary, a positive population,
unique identities, matching counts, and no case after its
terminal; incomplete, unknown or non-object JSON records cannot disappear. A malformed JSON-case
member withholds completion without erasing valid failed siblings. Explicit outer states must agree.

The original receipt schema `salah-native-regressions/2`, verdict strings and CLI exits remain.
`output.complete: false` may coexist with `output.status: FAIL`: an incomplete run does not erase an
observed failure. Counts remain descriptive; they do not supply a different population from the cases.

## Single reconciliation and atomic credit

`reconcile_outcomes(row, applicable_entries)` is the only ledger-credit owner. It performs a pure
calculation over captured facts. Its sequence is:

1. Preserve all observed failures, including independent protocol and process failures.
2. Require consistent completion, valid setup/scope/identity, no interruption, and an ordinary process exit.
3. Check that the process exit agrees with the completed outcomes. Exit 1 is corroboration only.
4. Build exact, unique case matches and detect active entries whose case passed or disappeared.
5. Return the entire status/reason/report decision; the caller commits it once.

`adjudicate()` checks that retained raw logs, runtime producer bytes, stream bytes and channel
membership still match their captured snapshots, including nested scientific sources, then commits
the returned decision. It does not reconstruct case outcomes by reparsing a human log. Source
disagreement refuses credit while retaining the earlier observed failure facts. A catchable
interruption discards every partial match, retains the exit and failure facts, persists an
interrupted row, clears its scope award and
prevents later launches. Forced termination or interruption while writing the receipt still has the
previously documented durability limit; it cannot produce a new passing receipt.

## Declaration semantics

| Kind | May discharge | Cannot discharge |
|---|---|---|
| `case-fail` | One unique completed ordinary case with exactly equal title and matching first-message prefix, after all completion and ordinary-exit guards. | Another identity/cause, hook or fixture error, builder/process error, cancellation, missing outcome, stale input or contradiction. |
| `case-not-executed` | One explicit ordinary skip/TODO with exact identity and message, in a reconciled population. | Cancellation, unfinished start, unexplained absence, fixture failure or a smaller discovered denominator. |
| `command-incomplete` | Exact explicit setup barriers after an ordinary exit, only when every remaining issue explicitly permits this discharge and every barrier is covered. | Timeout, crash, signal, cancellation, arbitrary missing terminal, stale input, contradiction or unrelated matching diagnostic. |

Every case identity is preserved separately from display. A literal leading/trailing space in a ledger
case must match that exact title. Wildcards remain forbidden. Removing declarations exposes obligations;
an active entry for a passing or absent case still fails. Scope omissions remain separate from ledger debt.
TAP and unittest may legitimately repeat a title, as the real native glob does. Each observation has
an `occurrence` ordinal; repeated passing observations remain valid, while repeated failing titles
cannot consume one declaration. Named JSON and declared case-line protocols retain their unique-name guards.
In Node TAP, `testCodeFailure` is the ordinary failure type eligible for case credit. `hookFailed`
keeps hook ownership on both leaf and suite records. Failure types without ordinary case authority
remain independent obligations. Unittest fixture holders likewise keep fixture ownership.

## Node processes and Workers

The Node preload records uncaught exceptions and unhandled rejections at runtime dispatch without
installing a rejection listener that changes Node's default behavior. A primitive thrown value,
rejection reason or exception from an exit callback is still a typed failure; no stack-shaped text
is required. Application handling of a process event does not erase the observation. Ordinary
explicit nonzero exits of child fixtures remain caller-owned process results and do not, by
themselves, imply an uncaught exception.

Child-process and Worker boundaries retain launch and completion records. A Node child that executes
JavaScript must provide its own bound preload start, and its terminal must agree with the parent's
observation. This applies to asynchronous and synchronous child launches and to Workers. Node test
subprocesses participate in the same lineage. Explicit subprocess environments still receive the
private channel and preload, including when a shell launches Node. A Worker-option override that
omits the preload leaves a missing required channel and denies completion.

Successful native metadata queries (`--version`, `-v`, `--completion-bash`, `--v8-options`) can finish
before JavaScript or its preloads run. Their typed parent launch records retain the actual arguments
and metadata intent, and the parent must observe an ordinary exit 0. Only that bounded native path
can omit a start. A spelling after a script or `--`, or inside an option's operand, cannot invoke
the exception. `--help` runs the preload and retains the usual start requirement.

`Worker.terminate()` is a distinct typed request. A successfully launched, instrumented Worker may
end without its own final `exit` only when its parent records the explicit termination request
during that launch's active lifetime and subsequently observes its completion. This is not an
inference from a nonzero exit code. It does not waive the Worker's required start, erase an earlier
uncaught event or excuse an unexplained process signal, missing child or missing parent completion.

### Deliberately failing mutation specimens

The first full structured replay exposed a distinction that text scanning had hidden: three existing
mutation specimens intentionally produced thirteen unhandled rejections, and their parent tests
already required the intended named discriminator and failing exit. Treating these subject failures
as unrelated failures of the parent evaluator refused valid mutation tests. A normal nonzero exit
alone is insufficient to make that distinction, and a blanket exemption for child processes would
lose real failures. The boundary is therefore an explicit, bounded fixture evaluation.

`fixture_evaluation.cjs` opens an evaluation **before** exactly one Node launch. Its owner must be the
executing script, among the command's bound input files, with the same captured SHA-256. The contract
names the exact outer TAP case, mutant seed, child arguments, selected environment values and a
multiset of expected typed events (`event`, `origin`, value `type`, exception `name`, exact `message`,
and positive count). A private launch tag binds that contract to the actual parent launch. It does
not mark all later children or create a subtree-wide failure exemption.

After the child settles, the test first performs its existing exit, named-discriminator and healthy
bootstrap assertions. Only then may it call `consume()`. Producer and collector independently check
launch order, arguments, selected environment, complete owned lineage and the exact event multiset.
The settlement lists individual `stream:seq` identities. Ordinary Worker termination retains the
same parent-attested lifecycle rule as every other instrumented Worker.

Reconciliation honors that settlement only when the complete outer protocol contains one uniquely
matching **passing ordinary TAP case**. A matching case-line or JSON title supplies no such authority.
The specimen's raw events remain in the receipt and its `subjectStatus` remains `FAIL`; no case or
setup declaration discharges them. An extra event in that same specimen, an unrelated child's crash,
a failed owner, stale or incomplete settlement, absent observer, source drift or unavailable channel
withholds this accounting and conserves the known failures. Late binding refusal restores all captured
failure obligations before credit is decided.

Only `drop-apply-catch`, `drop-reset-catch` and `no-deadline` currently use this API. The helper is a
no-op when run directly without any evidence channel, preserving the original standalone mutation
assertions. Advertising a channel without its runtime observer is an error. This boundary does not
change the expected-failure ledger or the treatment of ordinary command crashes.

## Python and unittest callbacks

The explicit Python launcher preserves the supported script, `-m`, `-c` and stdin entry forms and
their runtime flags. Its process start and terminal are separate from the unittest result lifecycle.
An uncaught exception before a suite or after a completed suite is an independent typed obligation.
Thread exceptions are observed before the application's replaceable reporting hook; unraisable
destructor and cleanup exceptions are observed before `sys.unraisablehook`. The selected handlers
still run. A thread's ordinary `SystemExit` retains standard termination semantics.

Both unittest protocols and nested scientific Python use `classify_unittest_events()` through the
captured launcher adapter. Standard `TestResult` callbacks supply `unittest.run.start`,
`unittest.run.stop`, `unittest.test.start`, `unittest.test.stop` and `unittest.outcome`. Completion
requires the matching run and test lifecycles, supported outcomes, an actual process terminal and
agreement between callback counts and the result summary. A later unfinished suite or case remains
unfinished even when an earlier suite completed.

The identity is obtained from the actual test object and retained exactly, with a distinct
stream-qualified occurrence ID. This supports ordinary `unittest.main()`, explicit
`TextTestRunner.run()`, default and custom test-method prefixes, descriptions, `FunctionTestCase`,
module doctests, stock `DocFileSuite` filename identities and fixture holders. Repeated display names
do not merge observations or widen a flat ledger match. Fixture holders keep fixture ownership even
when no ordinary test was started.

Each `startTest` contributes one root start. A subtest has its own outcome and an explicit parent
occurrence. A later outcome for that parent is a continuation of the same started test, not another
start. Failed or skipped subtests can account for a stopped parent with no separate parent outcome;
successful subtest callbacks do not manufacture additional passing cases. Result-summary counts
must agree with these distinct roles rather than equating leaf observations with `testsRun`.

| Callback outcome | Conserved policy |
|---|---|
| Success | Completed passing case, subject to all other obligations. |
| Failure or error | Failed case with exact identity and first exception message; fixture errors remain fixture obligations. |
| Skip | Explicit `not-executed` case, with the reported reason retained in the established ledger representation. |
| Expected failure | Explicit typed observation, conservatively `INCOMPLETE` and non-dischargeable under the existing policy; it is not silently a pass. |
| Unexpected success | Passing assertion accompanied by an independent, non-dischargeable failure obligation. |
| Start without outcome or stop | Incompletion; an earlier known failure is retained. |

Logging in `setUpClass`, handled tracebacks on either stream, output without a trailing newline,
buffered diagnostics and warnings after the human footer do not alter these callback facts.
Missing typed lifecycle evidence cannot be supplied by a plausible transcript.

No unsupported custom unittest runner was found in the inspected registered population: the
registered discovery commands and direct unittest scripts use the standard result lifecycle.
That statement is a compatibility boundary, not a current-head qualification claim. A custom result
or runner that bypasses the observed callbacks is incomplete until it has an explicitly supported,
registered adapter; text-only fallback is not such an adapter.

## Scientific and executable-code identity

The scientific producer creates a new resolved output directory and records `invocation`,
`outputDirectory` and each closed child log's SHA-256. The parent supplies a fresh per-command token;
each explicitly launched scientific child has its own private runtime channel with a token derived
from that invocation and the child name. The consumer checks invocation, directory, captured logs,
producer bytes, typed streams, wrapper process rows, aggregate state, oracle check and nested
completion. A row's advertised exit, its execution record, its typed terminal and the wrapper's
process report must agree. A real builder failure remains an independent failure if a contradictory
aggregate claims success. Matching exit vectors alone do not prove invocation identity.

The producer incrementally publishes `results.json` by atomic replacement. It begins with
`status: INCOMPLETE`, `complete: false` and `oracleUnchanged: null`; each child row binds its launch
descriptor before execution and its execution/runtime observations after completion. Publication
occurs before each launch and after each completion, so an interrupted wrapper leaves the completed
prefix and the active child's channel available to the consumer. The consumer reads those partial
observations on an outer timeout as well. A missing human child log must not hide a typed failure.

Partial publication never establishes a completed scientific population or authorizes ledger credit.
The final oracle check, complete ordered child population, actual child exits and runtime lifecycles
still have to reconcile. The journal integration is implemented. The completed source-bound
replays are recorded in the implementation reports linked below; this contract itself supplies no
runtime verdict.

Historical receipts may be inspected for compatibility analysis. Tokenless or text-only historical
data cannot qualify a newly launched scientific command, and a historical unittest transcript cannot
be promoted into new callback evidence.

Evaluator tests compile captured runner source bytes rather than allowing the loader to choose a
timestamp-valid `.pyc`. The Python adapter is loaded from digest-checked captured helper bytes, and
runtime producer snapshots are bound with their event streams. Scoped JavaScript still executes the
verified helper buffer. The AST's decoded identifier is authoritative: an escaped spelling of `test`
or `later` denotes the same admitted direct wrapper. The documented top-level/column-zero/literal-title
convention otherwise remains unchanged.

## Regression mechanism groups

Controls are registered through the population manifest, including imported control modules. The
mechanism groups are:

1. AST membership versus comments and equivalent identifier spelling.
2. Current runner source despite a valid stale bytecode cache.
3. A failed suite/hook alongside a declared leaf assertion.
4. Protocol assertions and independent runtime exceptions before or after a completed report.
5. Exact titles at corroboration and ledger boundaries.
6. Strict JSON-lines keys, records, unique terminal, positive population and incompletion.
7. Contradictory outer JSON states and named outcomes.
8. Standard unittest identities and actual callbacks despite descriptions and arbitrary diagnostics.
9. Unfinished runs, repeated identities, subtest/parent continuations and callback summary agreement.
10. Scientific invocation, partial journal, log and runtime identity, including contradictory nested exits.
11. Timeout/cancellation and restricted whole-command declarations.
12. Interrupted matching, changed retained logs and atomic credit publication.
13. Node uncaught/rejection observations, child and Worker lineage, explicit Worker termination and missing preloads.
14. Python uncaught, thread and cleanup failures despite replaceable reporting hooks.

Meaningful seeded mutations target current authority gates. Obsolete early-status and regex-spelling
mutations are replaced by central-decision and event-reconciliation mutations; their behavioral
requirements remain tested. In particular, a continuation-counted-as-new-start mutation must fail a
real subtest/parent control through the observed verdict or count, after the same isolated healthy
copy succeeds. A fixture/import error is not a behavioral mutation kill.

## Historical verification only (`2ccc8d5f`)

The following retained record describes the prior draft and its old text-based adapters. It is
historical evidence, not a statement that the typed successor reproduces these counts or admits
text-only receipts. The subsequent rejection of `b4b00265` is not reversed by this record.

The prior draft runner source SHA-256 was
`bacdf39c49cc2a132755d3d630faad37350137ca646adfe969e076c5248935f9`.
On Linux, Python 3.12.14 and Node 24.22.3, the available runner-control checkout ran:

```text
python -B -m unittest discover -s tests -p 'test_*.py' -v
Ran 130 tests in 61.376s
OK
```

These were the existing 46 lifecycle and 50 ledger controls plus 34 new controls. The
mutation harnesses detected all seven lifecycle seeds and all sixteen runner-ledger
plus three inventory-helper seeds. This command describes the partial runner-control
checkout used for that draft; it is not a claim that every Python test in the complete
repository was executed.

The exact `abbe2efd` Git-tree census with the draft overlay had 91 planned commands,
72 native-glob members and 296 instrument paths, with no manifest, census or ledger
errors. All 13 active ledger entries and the retired entry were unchanged at that revision.

A compatibility replay of all 87 retained command logs and process records from
[hosted run 46514762258](https://github.com/theislampill/salah_widget/actions/runs/46514762258)
through that prior draft runner reported `PASS_WITH_DECLARED_FAILURES (10)`. No command's status,
exit, counts, ledger result or scope result changed. It included the real eight-pass
spectral-cache unittest log and the native glob's legitimate repeated passing titles.
This is a parse/reconciliation replay of base-product evidence, not execution of the
current product. The historical aggregate receipt SHA-256 is
`dc6168a154ead0c528fcdf6c340ca4b734d99ad23a30e8b2c162ff0af89cdf18`.

## Evidence limits

The population manifest owns membership, imported modules and exclusions. This contract changes no
ledger expectation, scientific product code, fixture threshold or product byte. Focused controls,
historical replay, source review and a fresh registered-population execution are separate evidence.
The [structured implementation report](evidence/R0028/structured-20261201/REPORT.md) binds the
completed 91-command Linux execution to implementation commit
`0024b26ddc7b4ff25829575faf303b19bfe89865`: **PASS_WITH_DECLARED_FAILURES (10)**, exit 3,
unchanged source, no setup errors and 237 passing evaluator controls. It retains the exact portable
fixture comparison, behavioural mutation mapping, all per-command baseline/head verdicts and the
same-source direct/paired timing measurements. The publication adds documents and evidence without
changing that implementation's test or tool bytes. Windows and hosted receipts remain required from
those environments. Native browser rendering and outstanding work-order acceptance remain separate
and open.
PR 184 left vendor discovery and the R0025 intended-mutant discriminator as explicit boundaries.
The separately commissioned coverage proposal below implements both on top of its runtime channel.

## Structured coverage successor to PR 184

The implementation starts at `aae42329918c1e43caa9e509cd329cd123bb9793`, with sound star/reveal
hunks from donor `c0c2062190d8a8a17895c8fbfca934b1ee704747`. The donor's tag-based credit predicate
was rejected: a shared label could refer to several comparisons, and the wrapper could credit an
uncaught crash after a terminal record. These are authority failures, not missing message spellings.
The [coverage contract](R0028.md#15-coverage-checks-on-structured-evidence-owner-commission-2026-12-01)
and [implementation report](evidence/R0028/coverage-structured-20261201/REPORT.md) record the repair
and evidence separately from PR 184's historical results.

### Assertion sites and independent process obligations

A registered assertion site owns a literal unique ID, one direct assertion closure and one lexical
invocation. The source parser rejects duplicate IDs, aliases and multiple invocation locations.
The runtime checks the actual call location. Private typed records identify the executing bound
suite, product input, case, comparison source, expected members, starts and outcomes. A mutation
contract declares its intended site and exact member population independently of the observed
failure. Credit requires that site to execute the required members and fail; a different comparison,
missing member, skipped/omitted case, fixture error or incomplete lifecycle cannot satisfy it.

`capture_runtime_scope()` takes the original parent launch identity, child PID and completed
execution. It selects the child's real subtree using the same strict collector and lifecycle
validator as the full command. The parent prefix through completion and all selected child/helper
bytes are bound. An active parent or unrelated sibling does not falsify the completed scope. A
changed prefix, newly appearing descendant, missing stream, altered retained fact or unexplained
termination denies completion. Later legitimate parent appends remain admissible.

All fifteen actual mutation specimens remain in the outer runtime channel. An uncaught event after
the assertion terminal is an independent failure in both the child scope and the final outer
capture. Exit 1 and a declared failed site do not discharge it. The wrapper's stdout terminal
corroborates typed case counts and source digests; it supplies no process-failure authority.

Five fixed harness controls deliberately produce a specified rejection, including a timeout.
Only these controls use independent invocations of the same preparation/capture implementation.
Each binds its fixtures and product input and must prove its exact expected rejection without an
unrelated runtime failure. Actual mutants cannot opt into that boundary. Existing exact-event
fixture settlements for PR 184's other mutation suites retain their original ownership rules.

### Scientific membership

The scientific command binds a versioned `salah-scientific-inventory/2` input before launch. Its
reviewed population preserves the donor's 305 JavaScript and 117 Python method obligations and
adds seven explicit successful subtests audited in the unchanged vendor source. Python membership
therefore contains 124 observations, while native unittest case accounting retains its 117-method
denominator. Discovery does not write the expected set during qualification. The source oracle's digest must
match the fresh disposable execution copy, and both must match the inventory's oracle binding.

The scientific JavaScript child opts into a frozen official Node reporter beside TAP. Typed
starts, outcomes, plans and summaries supply defining-file identity and the exact parent title
path, including lone UTF-16 surrogates. Different spellings and different files remain different
inventory keys. The ledger still receives its existing exact `scientific-js: <leaf title>` name;
an inventory key is not a new expected-failure name. Suite hooks and process failures remain
independent; only a corroborated suite rollup can be derived from its failed children.

Python membership uses callback IDs and separate occurrences. Method, fixture and subtest
observations retain their own dispositions; a skipped subtest does not mark its parent skipped.
Ordinary verbose unittest reports failed, errored and skipped subtests, while successful subtests
have no separate outcome line. Typed callbacks include successful subtests, which require explicit
inventory membership when present. The native unittest ledger's established method/outcome
denominator is separate from this finer membership inventory.

Missing, extra, renamed, duplicated or differently disposed members withhold all ledger credit,
even with a current source-tree digest. Required reporter starts, stops, plans, summaries and
runtime terminals must agree. Retained inventory and channel bytes are rechecked before atomic
adjudication. An observed failure is conserved when later logs or channels are damaged. There is
no text-membership fallback and no inventory rewrite during a qualification run.

Each typed failed outcome is captured before validating its membership or ancestry. An outcome
without an intact matching start and ancestor chain remains an `unbound-failure`, identified by
its actual event key and observed leaf name/message, with `identity: null`. It cannot supply an
executed inventory member or discharge a declaration. Resolution uses the precise record
occurrence, so a damaged duplicate cannot erase a separate valid failure; a mismatched outcome
does not consume a later valid start. This closes the one conservation defect found during the
bounded implementation review, with retained red/green controls and a behavioral seed.

The expected-failure policy is unchanged: ordinary case debt can be discharged only after all
independent source, inventory, protocol, runtime and completion obligations reconcile. A framework
expected failure remains incomplete under the existing policy, and a case declaration cannot
discharge a crash, hook error, missing site/member or malformed evidence. Registry codes and
acceptance cells are unchanged.

## Windows launch and diagnostic boundary

The [Windows repair record](R0028-windows.md) documents the current execution repair
over PR 187 and preserves this outcome model. Nested temporary work can reuse the
original receipt's `tmp` directory only with its valid `salah-regression-temporary-root/1`
marker, matching inherited root/token and containing output path. Each command or
mutation workspace remains fresh. Compact allocation removes repeated receipt ancestry;
it does not promise arbitrary Windows path lengths. Scientific launch journals retain
the resolved requested cwd and structured OS error; the real-child control corroborates
that path against the viewer's observed cwd. Timeout/cancellation preserves bounded owned-tree cleanup
facts without manufacturing a missing terminal or awarding completion.
Custom Node reporter CLI operands use encoded file URIs because Node imports them
as modules; descriptor/environment filesystem paths and byte checks stay native.
Copied mutation product specimens preserve exact UTF-8 bytes so platform newline
translation cannot introduce an unrelated source-pin failure.

Optional top-level native-runner launch diagnostics use operator stderr; scientific child and
mutation-phase diagnostics stay in their respective human logs. Node descendant diagnostics use a separate per-stream
`diagnostics` directory, never stdout/stderr or the authoritative `events` directory.
Their contents and availability have no verdict authority. Environment key names and
paths may be reported, but environment/token values are not diagnostic output.

The repaired mutation controller requires a complete typed healthy baseline before
mutation, then the selected witness's owned failure callbacks and ordinary exit 1,
with no error callbacks, unrelated runtime failures or witness-source drift. Raw logs
remain diagnostics. An unavailable baseline, forged failure-looking text or interrupted
run cannot establish a kill. This test-tool boundary supplies no ledger discharge.
The [second Windows round](R0028-windows-round-two.md) adds a prepared launch
contract, not another source of test success. `launchPreparation` records existing
directory/file identities, bound helper bytes, ownership and the final prelaunch
check. A refusal precedes process creation, retains a null observed child return
code, and cannot receive ledger or mutation-kill credit. Scientific outputs exist
before launch through one-use current reservations; old directories are never
restamped. The scientific journal retains an attempted row even when preparation
fails. A caught Node descendant preparation refusal remains a typed incomplete
issue. These records conserve existing failures and cannot make an incomplete
runtime complete. Diagnostics additionally print temporary paths and their
existence at launch, without token values.

The full Windows worktree gate and Linux gate retain separate exact-head evidence;
owner Windows 11 evidence remains a separate platform obligation. The repair
changes no acceptance or closure decision.
