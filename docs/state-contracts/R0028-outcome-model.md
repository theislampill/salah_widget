# R0028 draft: captured outcomes before ledger credit

This is the successor design to the R4 assessment of `abbe2efde608c44d5f24e9951969929d938947c0`.
It implements the owner's instruction to repair shared causes, with tests, tools and documents only.
It does not close R0028 or establish a current full-product qualification verdict.

## Evidence record

Every adapter supplies `output.evidence`, schema `salah-command-outcomes/1`:

| Field | Meaning |
|---|---|
| `protocol` | The actual decoded terminal protocol. |
| `cases` | Exact `name`, `state`, first failure `message`, observation `kind`, and `source`. TAP records retain `failureType`, and unittest subtests retain `parent`. |
| `ambiguousTitles` | Repeated TAP/unittest display titles. Distinct case occurrences are retained; a flat ledger title cannot cover more than one occurrence. |
| `complete` | Whether the population and corroborating sources reconcile, independently of whether failures were observed. |
| `issues` | Independent obligations: stable `code`, `kind` (`failure`, `integrity`, `incomplete`), `message`, `source`, and `discharge` (normally null). |
| `barriers` | Explicit whole-command setup messages, retained exactly. |
| `sources` | Digests of captured command output and any scientific receipt/log snapshots. |
| `suiteOutcomes` | TAP suite facts and whether a failure is demonstrably derived from failed children. |
| `claims` | Explicit outer JSON state claims; they corroborate rather than replace outcomes. |
| `events`, `summary` | Unittest starts, outcomes, descriptions, diagnostics, failure details and footers, with the observed and reported denominators. |
| `ownedLines` | TAP diagnostic blocks and unittest reporter records, descriptions, settled test diagnostics and failure details. A line with a reporter start can also contain an unowned suffix. |
| `invocation` | Parent-generated correlation token for a newly launched scientific command. |

Case states are `pass`, `fail`, `not-executed`, `incomplete`, or `cancelled`. Kinds distinguish ordinary
cases from fixtures, hooks and process observations. The enclosing command row independently retains
setup, execution state, observed return code, raw log digest, scope reconciliation and interruption.

`conserve_output()` composes protocol observations before credit. Top-level assertion lines before and
after the principal report remain evidence. The shared scan uses adapter ownership to distinguish
test diagnostics from independent Python tracebacks, Node uncaught-exception and rejection reports,
and unowned fatal lines. These reports block ledger credit for every adapter, including commands
with a setup barrier. The stack of an explicit `SetupError: SETUP_INCOMPLETE` belongs to that barrier.
TAP process failure types are independent evidence even when the reporter assigns a test name.
A bare `Error:` diagnostic can occur in valid Node output. Raw JavaScript stacks are identified by
their frames or Node's frameless crash footer, alongside the reporter's explicit failure events.
JSON object decoding rejects duplicate keys. JSON-lines
requires one summary, a positive population, unique identities, matching counts, and no case after its
terminal; incomplete, unknown or non-object JSON records cannot disappear. A malformed JSON-case
member withholds completion without erasing valid failed siblings. Explicit outer states must agree. A TAP
suite failure is discharged by its children only when it is a demonstrated child-failure rollup;
cleanup/hook failures remain independent observations.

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

`adjudicate()` checks that retained raw log bytes still match the classified snapshot, then commits
the returned decision. It never reparses the log. A catchable interruption discards every partial
match, retains the exit and failure facts, persists an interrupted row, clears its scope award and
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

## Unittest protocol

Both routes and nested scientific Python use `classify_unittest_output()`. One event grammar recognises standard
methods, custom prefixes, `FunctionTestCase`, doctest and fixture holders before and after a footer.
The runner launches these Python commands with unbuffered standard streams. A pending test collects
diagnostics until a reporter outcome settles it. Failing or skipped subtests can resolve one parent
while retaining distinct leaf identities. An unfinished start leaves its diagnostic fragments available
to the shared failure scan. A process traceback after the footer remains unowned.

The input assumption is standard verbose unittest reporting. Ordinary parenthesized diagnostics and
handled tracebacks printed by a settled test are supported on unbuffered runs. Standard descriptions
and alternate test types also have real-child controls, including the eight-test spectral-cache transcript.
Diagnostics that impersonate reporter events, custom display formats and already-buffered historical
logs can leave attribution ambiguous.

## Scientific and executable-code identity

The scientific producer creates a new resolved output directory and records `invocation`,
`outputDirectory` and each closed child log's SHA-256. The parent supplies a fresh per-command token.
The consumer checks token, directory, captured log bytes, wrapper process rows, aggregate state, oracle
check and nested terminals. Matching exit vectors do not prove invocation identity. Historical receipts
remain explicitly parseable for compatibility analysis; tokenless historical data cannot qualify a
newly launched scientific command.

Evaluator tests compile captured runner source bytes rather than allowing the loader to choose a
timestamp-valid `.pyc`. Scoped JavaScript still executes the verified helper buffer. The AST's decoded
identifier is authoritative: an escaped spelling of `test` or `later` denotes the same admitted direct
wrapper. The documented top-level/column-zero/literal-title convention otherwise remains unchanged.

## Twelve regression mechanism groups

The existing lifecycle/ledger suites plus four new registered test instruments cover:

1. AST membership versus comments and equivalent identifier spelling.
2. Current runner source despite a valid stale bytecode cache.
3. A failed suite/hook alongside a declared leaf assertion.
4. Wrapper assertions before/after TAP, named JSON and unittest.
5. Exact titles at corroboration and ledger boundaries.
6. Strict JSON-lines keys, records, unique terminal, positive population and incompletion.
7. Contradictory outer JSON states and named outcomes.
8. Standard unittest identities, descriptions and interleaved diagnostics.
9. Unfinished starts, subtests, footer ownership and post-footer failure.
10. Scientific invocation/directory/log identity and ordinary nested exits.
11. Timeout/cancellation and restricted whole-command declarations.
12. Interrupted matching, changed retained logs and atomic credit publication.

Meaningful seeded mutations target current authority gates. Obsolete early-status and regex-spelling
mutations are replaced by central-decision and event-reconciliation mutations; their behavioral
requirements remain tested. A small handmade fixture is not grounds to exclude a required control.

## Prior draft verification (`2ccc8d5f`)

The prior draft runner source SHA-256 was
`bacdf39c49cc2a132755d3d630faad37350137ca646adfe969e076c5248935f9`.
On Linux, Python 3.12.14 and Node 24.22.3, the available runner-control checkout ran:

```text
python -B -m unittest discover -s tests -p 'test_*.py' -v
Ran 130 tests in 61.376s
OK
```

These are the existing 46 lifecycle and 50 ledger controls plus 34 new controls. The
mutation harnesses detected all seven lifecycle seeds and all sixteen runner-ledger
plus three inventory-helper seeds. This command describes the partial runner-control
checkout used for this draft; it is not a claim that every Python test in the complete
repository was executed.

The exact `abbe2efd` Git-tree census with the draft overlay has 91 planned commands,
72 native-glob members and 296 instrument paths, with no manifest, census or ledger
errors. All 13 active ledger entries and the retired entry are unchanged.

A compatibility replay of all 87 retained command logs and process records from
[hosted run 46514762258](https://github.com/theislampill/salah_widget/actions/runs/46514762258)
through this runner reports `PASS_WITH_DECLARED_FAILURES (10)`. No command's status,
exit, counts, ledger result or scope result changes. It includes the real eight-pass
spectral-cache unittest log and the native glob's legitimate repeated passing titles.
This is a parse/reconciliation replay of base-product evidence, not execution of the
current product. The historical aggregate receipt SHA-256 is
`dc6168a154ead0c528fcdf6c340ca4b734d99ad23a30e8b2c162ff0af89cdf18`.

## Evidence limits

The draft adds four commands to the existing population without changing the native glob, ledger,
scientific product code, fixture thresholds or product bytes. Local focused tests and a replay of retained
base receipts are distinct from a fresh 91-command run. Hosted/full-product qualification with required
historical objects, applicable native evidence, and outstanding work-order acceptance remain open.
Vendor case discovery is no longer its own denominator. Following the owner decision of 2026-12-01
("Yes, build both"), the scientific adapter compares the membership observed in the run with
`tests/scientific-inventory.json`. A mismatch is a non-dischargeable integrity issue (R0028 §13.2.1).
The R0025 mutation wrapper credits a mutant only when its intended case fails at the declared tagged assertion id; fixture errors, fixture-thrown AssertionErrors, other assertions, timeouts and load errors are controls reported NOT DETECTED (R0028 §13.2.2). The scientific inventory is not qualified; open adapter findings are listed in R0028 §13.2.3.
