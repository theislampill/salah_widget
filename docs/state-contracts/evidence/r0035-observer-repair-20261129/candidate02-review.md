# R0035 observer candidate02 — bounded PASS

The narrow independent recheck passes both candidate01 findings. This disposition
receives the four-file caller repair at source and pure-control scope. It does
not establish actual CDP compatibility, product acquisition, physical/native
presentation, human perception, performance, or independent core approval.

## Exact subject

Frozen pre-execution source manifest:
`f8931d77d859cf38dcc05a2886bfc6edad5833ee72a63fe40677759da4196fad`.

| File | SHA-256 |
|---|---|
| tools/qa/r0035-observation-driver.cjs | 5406bae4cd7eba0a29e2d1ebc09d8b768ce88407d27b8f3434705d82ebdbab10 |
| tests/r0035-observation-driver.test.cjs | a7513525dbb095fcaefcde24db7085becff76715c6a0fb09438e2781524bb4fd |
| tools/qa/run-r0035-observation.py | ead87829161dfdab217f6657174cd78911b88221b8ab94982085360998c700bf |
| tools/qa/test_r0035_observation_wrapper.py | 3062daddca7c0d3560bec4b4299cc065bc1a74c1d464714feb0f9373fab6fcb5 |

The complete seven-file test closure was copied from the frozen packet, matched
against live assigned files, and read back unchanged after execution. The three
dependencies are the actual config module, unchanged observation core and
canonical PNG decoder. This reviewer authored the core; only the separate caller
repair is independently reviewed here. No renderer or generated source changed.

The initial require-current check returned no receipt and exit 1; review execution
paused. Root reconciled the receipt-bound STATE update, then this reviewer
mechanically received G0008
`679c440c6e61f2ade4203970b364fbc5835de1f1`. Review resumed without bypassing the gate.

## R35-OBS-01: repaired

The real `observePwTerminals()` handlers now record one explicit PW finished or
failed event. `reconcile()` requires that event, its timing, and agreement with
the auxiliary terminal state. Failure text must match exactly. The parent checks
the same terminal population and agreement independently of the complete flag.

The new independent probe uses an EventEmitter at the PW/CDP transport boundary;
the candidate handlers, observer and parent functions execute unchanged:

- Matching finished and matching aborted 503 controls admit.
- Both directions of finished/failed disagreement and unequal failure text refuse.
- Missing, duplicate, during-close and at-deadline PW terminals refuse.
- An unavailable actual 503 body still refuses with its original body error.
- Eight independent parent mutations refuse while retaining the original
  successful kernel's complete/closed flags: missing/empty/duplicate terminals,
  conflicting state, wrong failure text, missing failure record, after-close
  timing, and during-close state.

The prior late **outer** acknowledgement counterprobe also still refuses before
worker resume. No runtime outcome divergence was normalized or newly permitted.

## R35-OBS-02: repaired

The actual `createRejectingProxy()` HTTP and CONNECT callbacks now use
`createRequestLedger()`. The same ledger receives PW identities. The 512 limit is
PW request count plus raw proxy attempts; auxiliary rows are joined observations,
not another count. Repeated proxy attempts are retained and counted individually
until the bound. Oversized strings and overflow leave explicit refusal evidence.

Independent execution used actual unbound HTTP server callbacks without calling
`listen()` or opening any socket:

- Three PW requests plus 509 repeated raw proxy attempts total 512 and admit.
- The next HTTP-callback attempt raises the total to 513, retains no additional
  row, marks overflow/truncation/error, and refuses in both ledger and parent.
- Method length 33 and URL length 8193 refuse before retaining an invalid row.
- Six parent mutations refuse: a missing retained proxy row, wrong proxy count,
  wrong total, oversized method, oversized URL, or a hidden truncation flag.

The production `run()` uses these exact callbacks and checks the ledger before
continuation, after draining, before initial admission and after ordered close.

## Evidence and unchanged boundaries

`recheck.cjs` executed the ten terminal/body scenarios, combined-limit cases,
two string-bound cases and preserved late-outer-ACK check, exiting 0. The final
`receive_recheck.py` received that actual output and executed the fourteen
independent parent mutations, exiting 0. All expected outcomes matched.

| Artifact | SHA-256 |
|---|---|
| recheck.cjs | 42b947f76cb280993d5151bdca934ec11fbdfd553439dce7662bf160d9124027 |
| recheck.stdout | f055f67a969961d348e940989c0b633514e23ff55a06f247fc80f1bcf8efe5fe |
| receive_recheck.py | 466e67f7e71a6e1c1db021210993346a1ebec46c60b7d364f16ea347bcfe83e6 |
| receive-recheck-final.stdout | 4f17da3056b892c27aa91db88a9aa3990a27ad3adcd69b9acc4ee4dc1db45c96 |

The author's actual 46-Node/32-Python candidate02 logs and execution records are
copied unchanged under `author-candidate02-records/`; these were received, not
rerun by this reviewer. Candidate01 findings and original 407 preimages remain
in the earlier immutable review packet. Its WIP-preimage limitation remains
disclosed there; this report does not reconstruct missing historical bytes.

Same-session body custody, positive-source hashes/MIME, strict 503 bodies, exact
PNG decoding, generated-input posthashes, process ownership and ordered cleanup
remain in force. Actual nonflattened transport, worker hold behavior and 503 body
availability remain unknown for root's separately authorized bounded attempt.
No browser, network listener, supervisor, full gate, source/controller mutation,
commit or publication was performed in this recheck.
