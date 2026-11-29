# R0040 initial PID-fd and monotonic-deadline witness

**Verified gap.** R0040's canonical supervisor holds and uses PID fds, but its
currently retained records cannot supply an initial two-role descriptor
witness or the original monotonic window. Add one opt-in, one-time witness
producer to that supervisor. Keep process and cleanup authority there. A
reviewed caller adapter can receive the witness before it relies on
`admitDocument` and use the same original identity in terminal verification.

Review subject is `709914c9a53074b1e23b7346c02be35fdfd493fa`, tree
`5c04e3eeeda68547f7a41abe9c14974bce470327`. The actual supervisor SHA-256 is
`68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d`.
The producer request is explicit in the peer's initial-descriptor/deadline
finding. This report covers that join. [Exact peer request](https://github.com/theislampill/salah_widget/issues/145#issuecomment-7253496646)

## Current source facts

| Existing source seam | What it proves today |
| --- | --- |
| `OwnedProcesses.record`, supervisor lines 106–132 | A `(pid,startTicks)` record and `owned-process-observed` appear before `os.pidfd_open`. The handle is added to `self.pidfds` only after `process_stat` matches the original identity. Non-live states and failed opens can produce a record without a descriptor. If an open succeeds and the post-open lookup raises, the existing exception branch can leave the local fd unretained and unclosed. A transfer-of-ownership `finally` around the open/recheck is a narrow prerequisite for exact custody. |
| `read_lease`, lines 164–203 | The caller gives a numeric lease PID. The supervisor selects a unique matching owned executable record and emits `browser-lease-bound`. This can select an already recorded identity outside the live role check and never checks `self.pidfds`. It separately rejects observed reuse and terminal malformed leases. |
| `signal_all` and `close`, lines 224–254 | Signals use the retained map after another PID/start-tick check. The signal event appears only when intervention sends a signal and cannot establish a normal attempt's initial facts. The tracker closes the fds at teardown. The current group/session identifiers are evidence, never signal targets. |
| `supervise`, lines 257–355 | After journal setup, subreaper and baseline census, `started = time.monotonic()` runs before the driver spawn. The active loop checks `time.monotonic() - started >= deadline_seconds`. `supervision.json` retains UTC lead-in, duration, elapsed seconds, observed identity population and cleanup, without the original monotonic start or paired active deadline. Its completion is after tracker close. |
| `capability-smoke.cjs` lines 61–68, 99–104 and `run-capability.py` lines 175–230 | The Node driver records launch/child identity and writes an initial `released:false` lease before connect. It rewrites that lease to record the actual browser exit at terminal. The wrapper owns the common lock, imports the exact supervisor and receives terminal records after `supervise` returns. Its original launch recipe is the fixed empty-page Chromium route. |
| Caller contract at `709914c9` | `Supervision` requires independently bound driver/browser roles, the host `clockId`, safe integer start/deadline milliseconds, separate fixed 5,000 ms cleanup bounds and `{driverBound:true,browserBound:true,sha256}`. `admitDocument` compares an initial observation against the trusted expectation before document two. `validateTerminal` compares the same initial digest plus separately read supervision, lease and lock-terminal identities. The comparator performs no host or process I/O and cannot establish provenance itself. |

A later elapsed value, a prior observation event, a matched executable and a
clean terminal cannot recover the missing initial evidence. The current pure
fixtures exercise false flags and digest/identity disagreement, with no test
of a live producer. [Supervisor source](https://github.com/theislampill/salah_widget/blob/709914c9a53074b1e23b7346c02be35fdfd493fa/tools/qa/r0040/capability/pidfd-supervisor.py) · [Caller contract](https://github.com/theislampill/salah_widget/blob/709914c9a53074b1e23b7346c02be35fdfd493fa/docs/state-contracts/R0040-caller-contract.md)

### Separate instrument finding — unretained handle on post-open exception

The source allows `pidfd_open` to succeed and `process_stat` to raise before
registration in `self.pidfds`. `FileNotFoundError` and `ProcessLookupError`
are caught and ignored. `close()` never visits that local fd. The existing
identity-mismatch return already closes it. This is a handle-lifetime defect
distinct from the missing positive witness. Its runtime occurrence frequency
is unmeasured.

A deterministic source-only regression can exercise real `record` without
constructing a real tracker or process. Make a tracker using
`object.__new__(OwnedProcesses)` with empty `records`, `groups`, `pidfds`,
`errors`, a distinct `.pgid`, a static `.boot_id` and an inert `.event` recorder.
Supply a fabricated live row `{pid:4242,ppid:42,pgid:4242,sid:4242,
startTicks:100,state:'S'}`. Mock `os.readlink` to return the intended
executable, `os.pidfd_open` to return sentinel fd 413, `process_stat` to raise
`FileNotFoundError`, and `os.close` to record calls. After `tracker.record`,
assert its observation exists, the fd map is empty, and `close(413)` was called
once. Inspection predicts the final assertion fails at `68db…`. The paired
control with matching post-open stat must transfer fd 413 to the map and make
no premature close. These are proposed fixtures, with neither executed here.

The narrow correction gives the local fd one owner until successful map
assignment. Initialize it as absent, close it in `finally` if opened but
untransferred, and clear the local owner when inserting into `self.pidfds`.
The already-retained handles and their existing cleanup path remain distinct.
Pin and report this source repair separately from the positive witness tests.

## Minimal proposed producer

Add a keyword-only `initial_witness` request to the existing `supervise` API.
`None` keeps the existing caller shape and terminal behavior for a legacy
recipe. The requesting wrapper provides its trusted run ID, the verified
common-lock owner path/hash, pinned supervisor identity, and intended driver
executable. The existing `expected_browser`, `lease_path` and fresh `journal`
arguments remain the other source inputs. Keep the witness filename fixed
inside that supervisor journal. Do not add a second observer that opens role
handles or make Node the issuer. The producer does not start or authorize a
browser. Legacy logs and historical snapshot files retain their old meanings.

| Proposed field in `initial-witness.json` | Binding |
| --- | --- |
| `schema`, `runId` | Closed `r0040-supervisor-initial-witness/1` and the outer trusted attempt ID. |
| `supervisorSha256`, `supervisorPid`, `commonLock` | Actual parent-pinned reviewed supervisor source, live owning PID, and `{path,ownerFile,ownerSha256}` of the unchanged exact owned reservation. |
| `clockId`, `startedMonotonicSeconds`, `budgetSeconds`, `witnessedMonotonicSeconds` | Host Linux monotonic clock identity, the original `started` sample, actual configured elapsed cutoff, and the later active-time witness sample. The original start and budget define the absolute instant as a derived sum. Bind the boot and time namespace in the clock identity or its independently verified metadata. |
| `startedMonotonicMs`, `deadlineMonotonicMs`, `termGraceMs`, `killVerificationMs` | Safe integer projections of the same original window and the separately declared cleanup intervals. Use the fixed 5,000 ms intervals when building a caller-contract expectation. |
| `driver`, `browser` | Closed contract `Process` objects with PID, PPID, PGID, SID, canonical decimal `startTicks`, boot ID and actual executable. The driver is the direct Popen child and its PID/PGID/SID agree. The browser is the different lease PID and its direct parent is that driver. |
| `driverBound`, `browserBound`, `driverRetainedMonotonicSeconds`, `browserRetainedMonotonicSeconds` | Both true in this positive record. Each retained-time value follows successful open, live post-open identity recheck and transfer into the original cleanup map. No raw fd numbers, handles or privilege leave the supervisor. |
| `initialLease` | Exact raw file identity `{path,bytes,sha256}` of the bounded, captured lease bytes that supplied the initial `released:false` role. Preserve those bytes under a fresh fixed journal filename before publishing the witness. The rewritten terminal lease remains separate. |

The active-loop transition is **spawn → role fds retained → verified initial
lease/owner/window → one positive witness → live caller comparison**. Observe
the direct driver and lease-selected browser with current `/proc` identities,
expected executables and exact direct parent relationships. Match the
same two `(pid,startTicks)` keys to distinct retained map entries. Establish
both handles remain open and have not reported exit with a non-signalling
PID-fd readiness check, and recheck identity/state after the handle check.
Record the retained timestamps only on successful map storage. If the
post-open stat fails, close the newly opened local handle unless ownership
transferred to the map. Census rows and historical lease candidates continue to
inform diagnostics and cleanup. They cannot satisfy this active witness.

In witness mode verify the exact bytes used for the selected initial lease in
one bounded read. Require actual lease schema, explicit `released:false`, the
actual supervisor PID and matching owner hash, and the caller's specific browser
identity normalized against supervisor observation. Bind a lease run ID when
the reviewed recipe carries one. Tolerate only a transient incomplete lease
while waiting inside the original bound, in keeping with existing non-atomic
lease writing behavior. Wrong role, identity reuse or contradictory ownership
cannot be repaired by stale lease reuse. An exited process, absent/failed
retention, expired window, owner mismatch, cleanup phase or uncertain join
yields no positive witness.

### Timing and evidence custody

- Keep `started = time.monotonic()` at its current code point and keep the
  original configured `deadline_seconds` as a losslessly round-trippable
  finite binary64 receipt value. **The supervisor's actual timeout does not
  change.** The active loop still applies
  `time.monotonic() - started >= deadline_seconds`; the positive witness and
  receiving path also apply the complementary raw guard. The witness
  timestamp is the active observation of retained roles. File visibility and
  page exposure are separate events. Never reset the start after lease
  binding or extend it by either cleanup grace.
- Use exact rationals for the existing integer-millisecond contract. Let
  `s = Fraction.from_float(started)` and
  `d = s + Fraction.from_float(deadline_seconds)`. Define
  `startedMonotonicMs = ceil(1000 * s)` and
  `deadlineMonotonicMs = floor(1000 * d)`. For each same-clock observation
  `t`, use `floor(1000 * Fraction.from_float(t))`. Require safe integers and
  a positive projected span. Persist the raw start and duration beside these
  derived fields. The exact sum is a projection input without claiming an
  independently measured deadline. This can refuse partial buckets at either
  end and cannot accept a whole bucket outside the raw interval. For example
  `started=10.00025`, `duration=1.0005` produces projected `[10001,11000)`.
  Apply the raw guard in addition at witness use and actual continuation.
  Independently establish that the reviewed receiving clock samples the same
  Linux monotonic clock and time namespace. If that mapping cannot be proved,
  refuse the join. Node or page `performance.now()`, UTC and process-relative
  elapsed values cannot fill those fields.
- Publish each positive record once from the supervisor into the new journal.
  Prepare complete bytes in a private same-directory temporary file, flush
  them, then publish under the fixed name with an exclusive no-replace step.
  The reader only accepts the complete final file. The immutable output is
  additive to the existing ownership journal and may carry a later diagnostic
  event/digest. A file collision, incomplete record or write failure gives no
  positive continuation. Keep failure details in separately retained
  diagnostics and drive the existing cleanup path. Terminal
  `supervision.json` links to the exact `initialWitness` file identity or records
  it absent. The active loop is the sole issuance point, so cleanup cannot issue
  or overwrite it. A subsequent failure keeps the original justifying snapshot
  and a failed terminal result. In required-witness mode, absence or an
  integrity failure prevents a clean acquisition result.

This sidecar is the smallest producer with independent raw bytes and an
unambiguous complete read. A new post-bind JSONL event alone could be correct
if consumers retained a bounded, fully flushed exact record, but would add live
log parsing and partial tail/candidate handling to the adapter. A one-shot
supervisor-origin pipe may become a transport if review requires an enforced
writer boundary for a separately sandboxed caller. Same-UID file ownership
alone is not an authentication boundary against a malicious driver. The
minimal file route requires the reviewed caller not to write the supervisor
journal, supervisor-recorded original digest, independently retained raw bytes
and a fail-closed comparison. No caller-supplied Boolean can substitute.

### Consumers and compatibility

The reviewed execution adapter supplies independent intended source/runtime,
route and common-lock expectations, then reads/hash-binds the complete original
witness while active. A trusted adapter builds `expected.supervision` by
normalizing the verified snapshot and sets `pidFdWitness.sha256` from its exact
bytes. It rejects substitution, missing witness, wrong owners/roles or expired
clock before accepting initial observations. It calls `admitDocument` and
honors `continueToNextDocument` before document two, with the still-original
monotonic bound. At terminal, compare the originally received initial digest
with the supervisor link and re-read supervision, rewritten lease and
lock-terminal files independently. The initial raw lease is never substituted
for the final lease. Keep `caller-contract.cjs` pure and retain raw witness and
failure files. A real runtime adapter and its independent review remain
separate from producer implementation and synthetic control results.

Opt-in describes the supervisor's backward-compatible library API. It is
mandatory for any prospective caller-contract acquisition, whether its
declared purpose is product or health. The new adapter must open, validate and
independently read back the actual positive file and its captured initial lease
before initial admission. If missing, invalid, late or unavailable, it refuses
continuation. A legacy call, a JSON fixture with matching flags, a late
terminal digest, or a fallback to the old supervision path cannot return a
positive acquisition result for this route. Keep those cases as explicit
negative controls in the reviewed adapter.

The current wrapper constant `REVIEWED_SUPERVISOR_SHA256`, current caller
contract `SUPERVISOR_SHA256` in both initial and cleanup checks, synthetic test
fixtures, `capability/DEPENDENCIES.json`, the current README/recipe and registry
invocation explicitly pin `68db…`. The extraction record proves its named
historical definitions and must retain those exact digests. Pin a newly
reviewed producer exact source in the prospective recipe and comparator route
as a coordinated increment, without loosening to caller-selected hashes or
adding a second current supervisor implementation. A separately scoped old
capability recipe can continue on its exact historical source tuple and
records. If an existing current wrapper adopts the new pin, re-review its exact
invocation and fallback/terminal behavior. The R0035 `407d8f9` wrapper and A2's
already executed research also bind the original supervisor SHA. Receiving a
new producer does not rebind those inputs or receipts.

The supervisor already has one module registration. The root registry has
existing explicit exclusions for the eight wrapper tests, the four existing
Linux process controls and the actual capability recipe; the caller test is
registered in the ordinary native glob. Preserve all existing entries and
expected-failure rows. A new guarded pure Python fixture file can be an explicit
`unittest-cases` command with `-B`, exact source inputs and stated platform
scope. If added to the existing Linux control file instead, update its recited
case count/coverage and retain the existing external fresh-output recipe. A
new adapter or test requires its own correct census entry, not duplicate
registration under a second role.

## Proposed discriminating controls

| Linux-semantic fixture without browser or real children | Observable result |
| --- | --- |
| Observed roles before opens, then delayed lease, then two valid distinct retained handles | No file before binding; exactly one complete witness after binding. Time fields retain the original pre-spawn start/cutoff. A second eligible tick cannot overwrite it. |
| Valid lease identity with missing driver or browser fd, exited/zombie role, duplicate handle/key, reused PID/start, wrong PPID, boot, executable, owner or released lease | No positive witness. A matched lookalike never signals or acquires authority. |
| `pidfd_open` succeeds, then `/proc` recheck raises or changes identity | Close exactly the newly opened unretained handle. No map transfer/witness. Previously retained handles remain under normal cleanup ownership. |
| Lease appears just before versus exactly at/after original deadline, fractional milliseconds and delayed write completion | Strict raw/normalized bounds admit only the intended active sample; no late generation in cleanup; receiver refuses late consumption; no renewed budget. |
| Existing final path, write/fsync/link failure, interrupted or missing output | Preserve preexisting bytes and diagnostics; never publish a half-record or claim successful required-witness acquisition. Owned cleanup proceeds once. |
| Positive witness then role exit, later lease rewrite or terminal failure | Prior bytes and digest are retained exactly. Terminal negative stays negative. The initial and final lease digests remain different roles. |
| Same-UID caller-shaped substitute, stale attempt, wrong supervisor pin or modified post-bind witness | Trusted initial/terminal comparison does not accept caller assertions, stale IDs or replacement bytes. Consumer input fixture cannot use a late terminal digest for initial authority. |

Mock only PID-fd open/close/readiness, process census, clocks and failure
boundaries while exercising the actual state transition and exclusive writer.
Use fresh temporary output to inspect exact content and failure retention.
The existing detached-child cleanup control remains a separate Linux process
check for subsequent implementation verification. No source subjects were
altered, tests launched, supervision fixture processes created or browser
acquisition run for this design pass.
