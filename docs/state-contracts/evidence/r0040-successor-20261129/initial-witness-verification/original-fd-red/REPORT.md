# R0040 source-only descriptor lifetime RED

The deterministic mock probe reproduced the unretained-handle branch on the
exact canonical supervisor source. A successful mocked `pidfd_open` followed
by `FileNotFoundError` from the post-open process identity read recorded the
process but left the descriptor map empty. The actual `record()` and `close()`
methods never called mocked `os.close` for that descriptor. The matching
identity control proved the paired path retains the descriptor until tracker
teardown and closes it exactly once.

This confirms the predicted source-logic defect under the specified transition.
It does not establish a browser or kernel incident, occurrence frequency, or a
connection with any retained acquisition attempt. The probe used an inert
tracker, mocked process census boundary and a sentinel handle number. It opened
no kernel PID fd and launched no supervised child, browser or acquisition.

## Exact command and custody

The source copy is the single Git blob at commit
`709914c9a53074b1e23b7346c02be35fdfd493fa`,
`tools/qa/r0040/capability/pidfd-supervisor.py`. The probe checks its SHA-256
before import. Python `3.12.14` ran in isolated mode with bytecode disabled. From
`/workspace/scratch/03904059ffe0/receiving/supervisor-fd-leak-red`, the commands
were:

```sh
python3 -I -B /workspace/scratch/03904059ffe0/receiving/supervisor-fd-leak-red/probe_retention.py /workspace/scratch/03904059ffe0/receiving/supervisor-fd-leak-red/pidfd-supervisor.exact68.py --case both
python3 -I -B /workspace/scratch/03904059ffe0/receiving/supervisor-fd-leak-red/probe_retention.py /workspace/scratch/03904059ffe0/receiving/supervisor-fd-leak-red/pidfd-supervisor.exact68.py --case leak
python3 -I -B /workspace/scratch/03904059ffe0/receiving/supervisor-fd-leak-red/probe_retention.py /workspace/scratch/03904059ffe0/receiving/supervisor-fd-leak-red/pidfd-supervisor.exact68.py --case valid
```

| Case | Exit | Test result | Exact stdout SHA-256 |
| --- | ---: | --- | --- |
| `both` | 1 | 1 failed, 1 passed | `16a5f4c3caeefcfe2c4237fc2763a4105af0976d86e92fbedde31c90de7e9563` |
| `leak` | 1 | Failed on `Expected 'close' to be called once. Called 0 times.` | `077a5e0a86c1fc01230e3cd91c89e8b3bee2e5b55655ba63dd87756bf65ce4a7` |
| `valid` | 0 | 1 passed | `025bf27b0fe2e0ed2c774b4030aeae2e1b0419f69d1b45bbffc5d828346c207f` |

All three stderr files are empty. The receipt records the actual full argv,
status, stream filenames, byte counts and digests. The source, probe and
receipt hashes are:

| File | SHA-256 |
| --- | --- |
| `pidfd-supervisor.exact68.py` | `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d` |
| `probe_retention.py` | `245f7fd65f2b59aae427092025656381683f7c99cbc8be5764ace9c8649fcc47` |
| `receipt.json` | `1dcc38ba6e8da89e4c47b68ca4cc459680d15bff4922a1acfcdf5fdb48b5701a` |

The frozen design and packet hashes still match
`0dcbcdb8186c1f280081e5f75c7f77eb74ec4920dfd3091031fc220d8c543ccf` and
`b3d8e3bbb96bba90fcb6b99454751786e82a113a01dfcd85505590fd691d07ae`.
The repository was unchanged during this read-only probe.

## Proposed bounded regression file

Place both cases in `tools/qa/r0040/capability/test_pidfd_retention_unit.py`.
Use `unittest` and a fixed sibling import of `pidfd-supervisor.py` so the test
always exercises the current canonical implementation. Keep the old exact
digest in this RED receipt. The reusable case must refuse an unretained
handle leak, rather than freeze the current source digest. For the failure
case, verify one close already occurred when `record()` returned and that
tracker teardown did not repeat it. For the positive case, verify the one
exact identity-keyed entry, zero premature closes and exactly one close at
tracker teardown. An additional identity-mismatch branch is appropriate if
the existing explicit mismatch close moves into shared cleanup during the
repair. It would catch a double close as well as a leak.

The single new pure registry command can use `unittest-cases` with
`{python} -B -m unittest discover -s tools/qa/r0040/capability -p test_pidfd_retention_unit.py -v`.
It covers the new test and lists the test and supervisor as exact inputs. If
the projection of Linux syscall semantics is exercised on a platform without
the `os.pidfd_open` attribute, create the mock attribute explicitly. A passing
mock case supplies source evidence for the transition and no Linux capability
witness. Keep the existing separate Linux process/cleanup recipe and existing
wrapper, capability and browser-admission populations distinct. No source,
test or registry edits were made under this probe assignment.
