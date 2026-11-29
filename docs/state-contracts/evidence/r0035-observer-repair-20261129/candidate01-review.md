# R0035 observer candidate01 — GAP-REVISE

## Material findings

### R35-OBS-01: incomplete and contradictory PW terminal outcomes can join

The driver records `requestfailed` but has no `requestfinished` ledger. Its
`reconcile()` joins request/status/MIME/body metadata without requiring an explicit
PW terminal event or comparing failure presence/text. The parent separately
checks allowed auxiliary and PW failures, but does not require their agreement.

An independent mock-wire probe runs the exact frozen observer kernel and feeds
its actual output to the exact frozen parent validator. With two received source
200 responses and one received empty 503 response, all of these cases return
`receipt.complete=true` and parent `errors=[]`:

- auxiliary failed with `net::ERR_ABORTED`, no PW failure record;
- auxiliary finished, PW failed with `net::ERR_ABORTED`;
- auxiliary failed with `net::ERR_ABORTED`, PW failed with `net::ERR_FAILED`.

The matched-finished and matched-abort controls also pass. This finding does not
claim missing body custody: all cases still supply the actual auxiliary body.
It concerns the unproved terminal correspondence of the two observations.

Source: candidate driver `reconcile()` at line 192 and the PW handlers at 382–388;
parent `validate_observer()` at 202–206. Installed pinned Playwright
`coreBundle.js` maps `Network.loadingFinished` to `reportRequestFinished` at 36152–36165
and `Network.loadingFailed` to failure text plus `requestFailed` at 36167–36191.
No source evidence was found authorizing divergent observations in this probe.

Root adjudicated this as material. Candidate02 must record once-only explicit PW
terminal state, require matching auxiliary/PW state and exact failed error text,
and refuse missing, duplicate, late or contradictory terminals. Strict actual
503 body receipt stays unchanged.

### R35-OBS-02: proxy attempts escape the declared retention/population bound

Both proxy callbacks append to `report.proxyBlocked` without count or string
bounds. The final checks only require every row to classify as `fonts-denied`;
the parent has no proxy population validation. Thus repeated permitted denials
can exceed the declared attempt budget while satisfying the current predicate.

The independent retention probe extracts the exact two callback function bodies
from the hash-pinned candidate and invokes them using inert objects. It opens no
HTTP server or socket. The callbacks retain 1,200 attempts, all of which satisfy
the final kind predicate, despite the declared 512 attempt ceiling.

Source: driver lines 368–369 and 418/430. Root's explicit repair decision is 512
total logical attempts = PW requests + raw proxy attempts; auxiliary rows are
joined observations of PW requests rather than additional counted attempts.
Every repeated proxy attempt counts. Bound method 32/URL 8192 before retention;
record overflow/truncation as failure; parent must validate the combined census.

## Exact subject and review scope

Candidate manifest: `ce1ce21fcb4d64bd769ec7b23355a9b349f73354e9bcff238b4322005a1f6533`.
Baseline: published `407d8f999da25a94830b20f1283d1c3b6faf2af5`.

| File | SHA-256 |
|---|---|
| tools/qa/r0035-observation-driver.cjs | 33240defeb1542a3909e1d622c275bd1a6ca3a6229aee64f32c880b7ab1f105d |
| tests/r0035-observation-driver.test.cjs | 7cfe2ba6dba640ad8c69c3d9a1dabefd10b1e7bd321231aa30b30f525de628cf |
| tools/qa/run-r0035-observation.py | 151230549abeb7bb1468fe488f14394c24c9f548fea2a32e55b1e236293787de |
| tools/qa/test_r0035_observation_wrapper.py | 5e34d645e3238a7e784b5f363380fdd321ea38994cfb6835020d625e53b17db4 |

All frozen and live assigned bytes matched at acquisition. Exact original407
preimages were obtained from Git and retained under `original407/`; candidate
copies and two pinned test dependencies are under `subject/`. The scope is
independent caller repair review. This reviewer authored the separate unchanged
observation core; this report grants no independent core approval.

Currentness was verified under G0006 and then G0007
`cfd58e9a4b032378d86e38e8ef4ac9df187f80ab`. Product 573/tree 1446 is not modified or
qualified by this review. No browser, process supervisor, full gate, network
listener, source edit, controller mutation, commit or publication was performed.

## Executed evidence

- Exact candidate tests in the isolated closure: 33 Node PASS, 24 Python PASS.
- Independent actual-kernel-to-parent probe: two matching controls pass; the
  three contradictory/absent PW failure cases above incorrectly admit.
- Independent late **outer** acknowledgement probe: rejected before worker
  resume, with the original command error retained. This complements the
  author's root/inner late-ack controls.
- Exact proxy callbacks: 1,200 retained allowed-kind attempts, without overflow
  refusal. This is a bounded isolated callback reproduction, not a browser run.

Key records:

| Artifact | SHA-256 |
|---|---|
| counterprobe.cjs | 88cf21a9f8f04315d9a67f135e6f286ccb57484eff2231ca899713f0b2d229ae |
| counterprobe.stdout | 462bfc982d84190994fb840d54b2d5d918cfc7f350ebd3a5e973ec612b6c9303 |
| receive-counterprobe.stdout | 114f5038db1ad0b9f72b2e4a42a03639265c6225b7f3bbb87eda7d5c2927baf7 |
| proxy-retention-counterprobe.cjs | 46130db4ce6a9d8f14a9f04d26b43dd18355685a3126178bde1bb8677cb79730 |
| proxy-counterprobe.stdout | fa3864b2d2fcd048d44b677fca9dba05e84610753ea60a59cfb1321b935da8a9 |

Fifteen actual saved author negative logs/metadata files were copied unchanged
under `author-negative-evidence/`. Complete later intermediate WIP source/test
byte preimages are unavailable; their logged hashes do not recover those bytes.
No intermediate source or historical execution log was reconstructed.

## Remaining boundary

Candidate02 requires a narrow independent recheck of these two repairs and the
preserved meaningful controls. Actual nonflattened transport, all-session worker
hold behavior, 503-body availability and product acquisition remain unverified
until root's separately authorized bounded run. Retain strict receipt/refusal
for that first probe. Any future body-unavailable negative-response state would
be a separately declared contract, not a reinterpretation of this candidate.
