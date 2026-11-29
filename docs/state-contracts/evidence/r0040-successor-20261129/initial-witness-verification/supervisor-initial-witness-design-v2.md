# R0040 initial supervisor witness, design v2

This revision resolves D1 from the final non-author review. It supersedes the
lease-reading portion of the frozen v1 design and adds the bounded plan below.
The reviewed initial-witness schema, retained process roles, monotonic
projection, publication boundary and terminal identity joins carry forward.
Scope is the prospective R0040 supervisor source and pure controls.

| Frozen input | SHA-256 |
| --- | --- |
| `supervisor-initial-witness-design.md` | `0dcbcdb8186c1f280081e5f75c7f77eb74ec4920dfd3091031fc220d8c543ccf` |
| `supervisor-initial-design-packet.json` | `b3d8e3bbb96bba90fcb6b99454751786e82a113a01dfcd85505590fd691d07ae` |
| `supervisor-initial-design-review.md` | `372a2b22b7f4295ce0d4ffcace46259aa87f1ab2761880f3640af32992dfd39d` |

## D1 — one bounded reader across the active and cleanup paths

At `709914c9`, `tick()` calls `read_lease()` before the active deadline check.
Cleanup also calls `tick()` directly and through `signal_all()`. The current
`read_json()` checks a path's size before a separate read, so that check controls
neither the actual opened object nor the number of bytes read. A new reader
used only at the issuance point would leave those earlier and cleanup reads
exposed.

Required-witness mode is fixed when `supervise(..., initial_witness=...)`
creates its tracker. Every lease read on that tracker goes through the same
descriptor-based reader inside `read_lease()`. This covers ordinary ticks,
the first cleanup census, ticks during TERM/KILL and their `signal_all()`
calls, and the final census. Witness construction consumes the successful
sample from the current active tick, with no second path read. The legacy
`read_json()` branch is reachable only for an explicitly non-witness tracker.

- Open the declared mutable lease path directly with `O_RDONLY | O_NONBLOCK |
  O_CLOEXEC | O_NOFOLLOW` on the supported Linux route. There is no pre-open
  path-size or existence check. Use `fstat` on that descriptor and refuse
  anything other than a regular file before reading. A missing path is an
  explicit observation. A FIFO cannot wait for a producer. The final path
  component cannot be a symlink, and the wrapper supplies the already admitted
  parent path.
- Read with `os.read` from that descriptor, capping the **total** at 65,536
  bytes plus one overflow byte, including when the file grows after `fstat`.
  Stop at EOF or the cap. Close each opened descriptor on every branch.
  Parse UTF-8 JSON and compute the digest from the resulting exact bounded
  bytes. Pass the parsed value and original bytes together. For the selected
  initial lease, archive those exact bytes in the immutable journal snapshot
  before publishing the associated witness. Keep the separate terminal lease
  role and its independently retained identity.
- An absent or plausibly incomplete non-atomic write may retry on ordinary
  active ticks only within the original window. Treat an EOF-truncated value
  as incomplete, with no authority until a complete bounded parse. Clear the
  current candidate each tick so a failed read cannot borrow a prior sample.
  Retain contradictory complete records, invalid file kind, oversize and
  other hard read/parse errors as failures. Bound repeated diagnostics without
  clearing the failure on a later valid read. During cleanup retain invalid or
  incomplete evidence as a failure, keep the ordinary bounded census and
  signaling work, and never wait for lease repair or publish an initial witness.
  Fail closed on an unavailable final lease. A legitimately rewritten
  `released:true` lease remains eligible for its own terminal validation.

The original `started = time.monotonic()` and elapsed cutoff remain in the
same places and with the same semantics. Clock projection still uses the exact
raw start and duration, with upward lower and downward upper millisecond
rounding. The reader adds no sleep, retry loop, acquisition budget or grace
inside any tick. Failure keeps the original positive snapshot, if any, and
preserves PID-fd ownership and cleanup. A pure adapter receipt or final JSON
cannot substitute for the actual positive witness read before continuation.

## Bounded implementation plan after the narrow design recheck

| Phase and owner | File and work |
| --- | --- |
| 1. Control-transfer worker | Add `tools/qa/r0040/capability/test_pidfd_retention_unit.py` with a fixed sibling import of the actual supervisor. Carry forward the deterministic post-open disappearance RED and paired valid-retention control. Add a mismatched post-open identity control if the same cleanup path now handles both. No real child or descriptor signals in this file. |
| 2. Control-transfer worker | In `tools/qa/r0040/capability/pidfd-supervisor.py`, repair the separate local-fd leak with one owner through post-open check, exact map transfer and finally cleanup. Distinguish a transferred descriptor from an unretained one even if interrupted between map assignment and clearing a local reference. Verify the FD controls separately. |
| 3. Control-transfer worker | In the same supervisor module, add the opt-in keyword-only `initial_witness` request and single private required-mode reader. Wire `OwnedProcesses.read_lease()` and `tick()` so all reads obey the mode and the active issuance path receives only the current parsed/raw pair. Implement the v1 positive one-shot file and exact terminal link with the immutable initial lease snapshot, original clock bounds and role checks. Keep the historical `read_json()` convenience API for legacy consumers. |
| 4. Control-transfer worker | Extend the new unit file with descriptor-target/growth and short-read limit fixtures, FIFO/nonregular refusal with checked nonblocking flags, same-bytes parse/hash/archive, partial then complete inside the unchanged deadline, and active plus cleanup/`signal_all()` routing with a legacy-reader tripwire. Verify invalid terminal replacement leaves the initial witness and lease snapshot byte-identical, records terminal failure and leaves owned cleanup operational. Carry forward the v1 role, deadline, no-replace and no-witness-in-cleanup discriminators. |
| 5. Root | Own wrapper/adapter and caller-contract mappings and supervisor pins, registration of one explicit pure `unittest-cases` command, dependency/recipe updates and joined verification. Keep prior exact extraction and acquisition receipts pinned to their original subjects. Own any later process or browser authorization and execution. |

The future pure invocation is `{python} -B -m unittest discover -s
tools/qa/r0040/capability -p test_pidfd_retention_unit.py -v`. Use boundary
mocks and temporary file bytes to exercise the actual shared read path and
writer. Keep the existing separate Linux process-control recipe. The already
executed scratch RED confirms a mocked source transition without measuring an
actual browser incident. This v2 write changes no repository source, registry
or frozen v1 artifact. Implementation awaits the narrow design recheck.
