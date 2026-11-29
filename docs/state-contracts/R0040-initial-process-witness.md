# R0040 canonical initial process witness

The canonical Linux supervisor now has an **opt-in initial-witness API**. It
records the actual retained driver and browser-role process identities, the
original supervisor clock window, the observed common-lock owner and an exact
initial lease snapshot. It checks both original artifact files again before a
positive terminal result. This is instrument source work; an execution adapter
that receives these facts and implements the caller gate is still required.

Current supervisor SHA-256:
`7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37`.
The [caller comparison](R0040-caller-contract.md) remains a pure comparison of
supplied records. It does not read these files or acquire process authority.

## API and custody

The existing positional signature remains compatible. Required mode adds one
keyword-only request:

```python
supervise(
    command, cwd, journal, lease_path, expected_browser,
    deadline_seconds=300, term_seconds=5, kill_seconds=5, env=None,
    initial_witness={
        'runId': actual_reserved_run_id,
        'supervisorSha256': exact_current_supervisor_sha256,
        'expectedDriverExecutable': canonical_absolute_driver_executable,
        'commonLock': {
            'path': canonical_absolute_common_lock_directory,
            'ownerFile': canonical_absolute_owner_file,
            'ownerSha256': sha256_of_actual_owner_bytes,
        },
    },
)
```

Those are the complete request and lock key sets. `command[0]` must equal the
canonical driver executable; the source hash must equal this actual imported
supervisor file. The owner file is exactly `path + '/owner.txt'`. Its retained
bytes must match the declared digest and the actual supervising PID in the
existing `R0040 ... / PID ... / ...` owner format. The supervisor checks that
owner; it does not acquire, release or independently establish the host-wide
scope of the reservation. Those duties remain with the separately reviewed
operator.

The supervisor creates one fresh journal directory. It publishes exactly
`initial-lease.json` and `initial-witness.json` there. Each is assembled and
flushed in a private temporary regular file, then linked to its fixed final
name exclusively. Existing final names refuse; no previous evidence is
overwritten. Any already linked initial lease or late witness remains retained as negative
evidence. Temporary assembly does not renew the original deadline.

The common-lock and source checks do not authenticate a malicious same-UID
writer. File hashes identify bytes, not who observed them. Exclusive initial
publication and terminal readback are time-bounded custody checks, not a claim
that the filesystem can never change.

## Required lease and retained descriptors

Required mode accepts the existing `r0040-portable-capability-lease/1` record
with the actual supervising PID, matching owner hash, integer browser PID,
Boolean `released`, and the exact seven-field `browserProcessIdentity`:
`pid`, `ppid`, `pgid`, `sid`, positive decimal-string `startTicks`, `bootId`,
and canonical executable. An optional `runId` must match the request and must
not appear, disappear or change later. Other bounded provenance fields may be
retained; they do not replace the required identity checks.

The driver is the directly spawned session leader, with the supervisor as
parent. The distinct browser-role process is its observed direct child and
matches the required executable, boot identity and start ticks. Both roles
must have separate retained PID file descriptors in the supervisor's actual
ownership map. Non-signalling descriptor polls and repeated process identity,
executable and time-namespace reads precede publication. Numeric PIDs and
process groups remain evidence, not cleanup signal targets.

An opened descriptor that never transfers into the retained map is closed,
including when the post-open process read disappears or transfer is
interrupted. Every retained descriptor gets a close attempt; close failures
remain terminal failures. The original open-but-unretained leak was reproduced
with mocked descriptors on source `68dbadbc…`; no historical browser incident
is asserted.

Every required-mode lease read uses the same descriptor reader, including
active sampling, cleanup, signal-census and final sampling. It uses no-follow,
nonblocking, close-on-exec open, an opened-file regularity check and at most
65,537 bytes to enforce the 65,536-byte limit. Parsing, hashing and the initial
snapshot consume the same bytes. Duplicate JSON fields, nonfinite constants,
invalid identity and hard read errors refuse. Missing or incomplete active
lease samples can be retried only within the original attempt; hard errors
remain sticky. Final missing, incomplete, changed or unreleased leases cannot
produce a positive required-mode result. Released-before-witness and reversed
release states also refuse.

The legacy `initial_witness=None` route preserves its former lease semantics.
It does not create required-mode initial evidence or provide a fallback for a
future caller that requires that evidence.

## Original clock and integer projection

The witness identifies an actually observed Linux `CLOCK_MONOTONIC` clock,
boot UUID and time namespace:

```text
linux:CLOCK_MONOTONIC:<boot UUID>:time:[<namespace inode>]
```

The supervisor verifies its Python clock implementation and both process
namespaces. It retains its original `startedMonotonicSeconds` and
`budgetSeconds`. The integer caller interval is conservatively projected using
the exact rational values of those recorded numbers:

- `startedMonotonicMs = ceil(1000 * original_start)`;
- `deadlineMonotonicMs = floor(1000 * (original_start + original_budget))`;
- observation samples use the floor of their actual monotonic milliseconds.

Publication requires both the original raw-seconds window and the projected
half-open integer window. A sample before the projected start is not admitted;
neither file preparation nor a later document grants another window. A check
after the exclusive witness link distinguishes in-window from late publication.
Late publication remains on disk and makes the terminal result negative.

The configured TERM and KILL verification graces are separately retained in
integer milliseconds. The caller contract requires 5,000 ms for each; smaller
values used by an existing synthetic cleanup test do not qualify that caller
contract. Intervention and cleanup outside normal successful completion are
negative observations.

This clock identity does **not** establish equivalence with Node
`performance.now()`, a page performance clock, CDP timestamps, wall time or a
physical display. The adapter must independently implement and verify any
required clock observation/mapping. Relabeling another clock is insufficient.

## Exact witness and terminal relationships

The `r0040-supervisor-initial-witness/1` file contains the request's `runId`,
current source hash, actual supervising PID and common-lock record; the
original clock fields and graces; `witnessedMonotonicSeconds`; both complete
process identities; `driverBound` and `browserBound`; both descriptor retention
times; and the initial lease's `{path, bytes, sha256}` identity.

The Boolean fields follow actual retained-map and process observations in this
producer. A caller-created Boolean under the same field name has no equivalent
provenance. Descriptor numbers are not exported as transferable authority.

Required-mode `supervision.json` adds:

| Field | Meaning |
|---|---|
| `initialWitness` | Original witness `{path, bytes, sha256}`, or `null` if no completed witness was issued |
| `initialLease` | Original snapshot `{path, bytes, sha256}`, or `null` if no completed witness was issued |
| `initialWitnessStatus` | `not-published`, `published-in-window`, or `late-published` |

After owned-process cleanup and descriptor closure, both original paths are
read again through the bounded no-follow reader. Each original byte count is
the read limit. Missing, changed, oversized, nonregular, symlinked or unreadable
artifacts add `initial-witness-integrity` or `initial-lease-integrity` failures.
The original issuance identities remain in the report; damaged files are not
restored, reminted or reissued. A negative first artifact does not suppress
checking the second. Only after these checks is `cleanTerminal` computed from
the normal exit, complete empty census, no intervention and all accumulated
failures. The caller must still inspect the complete terminal record rather
than trusting that Boolean alone.

The preceding candidate `39b5aa64…` incorrectly returned a clean terminal after
initial artifact rewrite/deletion. Its independent S1 GAP and original RED
records are retained. The corrected source received a narrow independent
source PASS at review SHA-256
`9908d9e68acd55e8a3f91736beebb14a84c318c18e7cc045cde002054f0586ac`:
27 supplied controls and 12 independent test methods, including symlink/FIFO,
growth, unreadable-file and close-failure probes. The prior candidate remains
negative. These are controlled source tests, not browser evidence.

## Adapter work still required

Before using this API for a product or engine acquisition, the adapter must
receive the exact reviewed source/runtime/launch plan and genuine shared
reservation. It must independently read and bind the original witness and lease
while the intended process roles remain live, retain the original bytes, map
the original supervision fields without time renewal, and establish actual
caller/source/request/CSS observations on the stated clock.

The caller's `pidFdWitness.sha256` must identify the exact received original
witness bytes. Its driver/browser binding fields and the rest of supervision
must agree with that actual producer record. The adapter must call the
initial-document gate before creating or navigating document two, retain
negative outcomes, and independently receive the final supervisor, lease and
lock-terminal artifacts. A held-Moon acquisition also requires its separate
complete response-lifecycle transcript. These joins are not implemented by
this Python API or the pure comparison module.

The fixed [capability wrapper](../../tools/qa/r0040/capability/README.md) changes
only its current supervisor pin and does not opt into this new API. Its
historical executed tuple remains supervisor `68dbadbc…`, wrapper `c9f03370…`
and capability `f64d654c…`. No successful browser result is transferred to the
current supervisor/wrapper tuple. Firefox, WebKit, product capture, native
cadence, physical hardware, human judgments and whole-R0040 acceptance remain
separate obligations.
