# R003C instrument Andons — retained findings and countermeasures

Refs #126. These are offline findings, not browser observations or owner decisions.
No product, generated file or protected fan harness was repaired in this branch.

## Independent review checkpoint: NEEDS REVISION

The first independent tool assessment inspected the uncommitted candidate over
`635ca8fa31785a77f3cf3f3d8b12afb05efe127e` and found three blocking families.
Its disposition was NEEDS REVISION; it is never cited as a clean assessment.

| Facts and first actionable cause | Scope | Countermeasure and evidence |
|---|---|---|
| Text opacity was multiplied by ancestor opacity, then composited over a background already composed through that group. With the actual past-row group, captured background16 and foreground107 give about3.57:1; the old arithmetic gave about4.09:1. | Systemic compositing model error | Per-owner paired native background/foreground captures in the original opacity/backdrop context; one swatch at a time, other glyphs preserved. Copy interior pixels without colour arithmetic. Retain raw source frames, placement, phase and restoration proofs. Protocol and adapter tests reject the double-opacity model. Native realization remains NOT OBSERVED. |
| Panel creation trusted a PASS label even for an old manifest and altered image; resume trusted a cached older PASS over a newer interrupted attempt; repeated pack creation overwrote its key. A valid candidate FAIL could not enter viewing. | Systemic custody and verdict-model error | One immutable-attempt store serves resume, report and panel admission. It checks newest attempt, seals, subject/build/fixture identities, process cleanup and artifact bytes. Qualified adverse evidence is usable but never a reusable PASS. Each panel allocation and assessment is immutable; packet/key/source receipts/images/responses share a binding. Behavioral tests cover stale and edited inputs, interrupted latest attempts, retained failures and wrong response packets. |
| Worker cleanup returned when the leader had exited, leaving an ordinary descendant alive after a successful worker exit. | Systemic process ownership error | Dedicated owner survives the leader: Linux session/subreaper, Windows suspended process assigned to a kill-on-close Job before resume. Verify bounded cleanup after exit, crash, timeout and parent loss. Process-only tests exercise descendant ownership; Windows execution remains NOT OBSERVED. |

No countermeasure weakens the filed scalar, contrast, visibility, perceptibility
or control criteria. A later independent exact-candidate assessment is required;
these implementation tests do not confer its authority.

## Full-population diagnostic interruptions and failures

An initial baseline attempt exhausted the available scratch disk and produced no
full verdict. Its incomplete receipt is retained by the executor. A build process
also ended without a terminal receipt; an unchanged retry completed with zero
writes. Neither interrupted invocation is credited as a pass.

The first complete diagnostic population ended **FAIL**, while adapter repairs
were still in progress (`sourceUnchanged:false`). Missing sparse-checkout and
historical inputs, native/browser limitations, killed processes and reached
assertions are distinct categories. It is not the final candidate qualification.

A small unchanged loopback-server/fetch reproduction established an environment
cause: Node24's inherited `NODE_USE_ENV_PROXY=1` takes effect at startup. Clearing
that mode before Node starts permits the same guarded loopback request. The
final population uses `NODE_USE_ENV_PROXY=0`; the optical worker explicitly uses
`--no-use-env-proxy`. This changes transport setup, not tests or the ledger.

Several other processes ended with SIGKILL well before their runner deadlines.
The runner has no memory killer, and the available host does not expose sufficient
kernel/cgroup evidence to distinguish OOM from an external supervisor. This cause
remains unresolved; no numerical failure is hidden under that explanation. Missing
inputs are restored from their actual registered commit/path identities, and the
complete population is repeated on the frozen candidate. Final verdicts and any
remaining failures must accompany the exact draft PR; no green result is asserted
by this document.

## Cleanup control correction before freeze

The first process-owner controls exposed that this Linux host lacks the usual
`/proc/<pid>/task/<tid>/children` interface. Treating that missing observation as
an empty child population was wrong. Enumeration now reads process parent IDs
from `/proc/*/stat`, preserving pidfd identity checks and requiring observable
empty ownership. The test supervisor also verifies teardown rather than merely
attempting it. No clean-process claim is inferred from leader exit alone.

## Reached scientific baseline failure

An independent focused reproduction of `vendor/real-sky/tests/cp74_compositor.test.mjs`
completed normally with 16 tests, 15 PASS and 1 FAIL. The diffuse-off CP6 fixture
expected `8b6af133990f531c1561dfb397062d65e71eae56bb0d589a1eb993c6c0f042ee`
and observed `8d6a35c4bf8d563a5d26c9829eca7cd3027fa8affc5abc83aa1d2fcbe0416517`.
The whole vendor tree is `37d10a49c05b02ba44470811ec972301501cac85` at both
PR181 and main, and all 22 consumed modules plus three assets match those
baselines. This branch does not alter that source or oracle. The workflow pins
Node24.14.0 on Ubuntu24.04; this executor has Node24.22.3. Runtime causality is
unproven until the pinned hosted run is observed. No expected hash or ledger
entry is changed to accommodate the local failure.

The process suite then exposed a distinct shutdown error: a daemon reader held
Python's buffered-stdin lock, so the supervisor aborted during interpreter exit
after successful worker cleanup. The wrapper correctly refused that terminal.
The control channel now uses raw descriptor reads. The final Linux process-only
suite passes all 12 cases, including normal/crashed leaders with descendants,
detached children, adopted zombies, cooperative/uncooperative timeouts, parent
EOF, AbortSignal, spawn failure and missing Python. This is not Windows evidence.

## Queue timeout accounting correction

The final tool review found that the queue still equated promise settlement with
cleanup success, discarding an explicit failed-cleanup result arriving after its
timeout. The candidate stayed NOT RUN, but that cleanup claim was false. A new
behavioral control fails on the old implementation. The queue now retains the
returned cleanup/process-owner details and prior candidate status while imposing
NOT RUN. Missing terminal cleanup evidence is explicitly unverified; task
settlement is a separate field and carries no cleanup authority.
