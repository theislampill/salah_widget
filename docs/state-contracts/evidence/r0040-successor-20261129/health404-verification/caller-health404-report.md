# R0040 caller contract — literal health 404 correction

Status: **implemented, focused controls passing, exact source frozen for
independent delta review**. This author report grants no caller, fixture,
runtime, acquisition, native, renderer, physical-display or human acceptance.

## Scope and triggering evidence

Root assigned a narrowly constrained correction to these existing files only:

- `tools/qa/r0040/caller-contract.cjs`
- `tests/r0040-caller-contract.test.cjs`
- `docs/state-contracts/R0040-caller-contract.md`

The baseline was `c8a13b05b73bd46c4c6912012e838770e4e0bf6f`, on
`pro/successor-r0040-20261129`. Root supplied the
[R003F peer handoff](https://github.com/theislampill/salah_widget/issues/145#issuecomment-7252934512):
its frozen health fixture deliberately retains an EMPTY404 among five local
resources on page 1, with ten local requests across two pages and a declared
external abort. Its supplied manifest identity is
`fc29743b1f40d19b6b5cd043ecfff3a16ca8adb1c952f8aab41e3e1a77d34304`.
This worker did not fetch or receive that fixture or execute its caller.

The previous expected-route shape admitted only 200–299. It therefore could
not represent the literal 404 negative, although observed statuses had the
broader 100–599 shape. Relabeling the response as 200 would falsify the evidence.

Root subsequently clarified that the actual empty-body source inventory mapping
is still a peer handoff requirement. If the frozen fixture generates a 404 and
has no corresponding pinned empty file, this source-contract extension does
not supply that missing mapping. **No empty file or actual fixture source was
fabricated.** The new test helper uses invented JSON identities solely as
synthetic contract data.

## Bounded implementation

An explicitly declared served 404 is now a valid expectation only when:

1. The independently trusted expectation says `purpose: 'health'`.
2. The route ID differs from `mainRouteId`.
3. Its resource type is not `document`.
4. Its exact source inventory entry has integer `bytes: 0` and the empty-byte
   SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`.
5. The route body digest matches that exact inventory digest.
6. The route does not supply a positive applied-CSS assertion.

Main documents and positive CSS source joins now explicitly require status
200–299 in their contextual guards. Product route declarations still reject
404. No other 4xx/5xx declaration is admitted. The expected/observed status,
body, MIME, source identity, route identity and attempt-count comparisons are
unchanged. Observed status shape remains 100–599 so raw negative observations
can be represented and then compared literally.

There is no schema-field addition, coercion, normalization, synthetic status,
fallback route, caller import or executable change. The APIs and explicit false
qualification flags are unchanged. The implementation delta is 11 inserted
lines and two changed lines; the associated documentation states the allowance
and its source-origin limits.

## Test-first execution

Runtime: Node `v24.22.3`. All commands below ran from:

```text
/workspace/scratch/03904059ffe0/salah_widget
```

### RED before production change

Eleven new controls were added to the already registered test file. They use a
synthetic two-document population with five served local resources per
document, one declared external abort, and an initial literal empty 404.
They exercise both synchronous initial and terminal validation.

```sh
node --test --test-reporter=tap --test-name-pattern='health literal empty 404' tests/r0040-caller-contract.test.cjs
```

Retained output: `receiving/caller-health404-red.tap`.

Observed: **11 tests, 6 pass, 5 fail**, exit 1. The REDs were:

- the valid literal health-404 initial/terminal comparison;
- the three controls requiring observed status, body digest and MIME binding;
- the control requiring rejection specifically at the positive CSS join.

The prior 200–299 expected-status restriction rejected the declaration before
those comparisons could run. Six existing rejection behaviors remained
passing. These REDs are development controls, not failed runtime acquisitions.

### GREEN after the narrow correction

The same targeted command:

```sh
node --test --test-reporter=tap --test-name-pattern='health literal empty 404' tests/r0040-caller-contract.test.cjs
```

Retained output: `receiving/caller-health404-green.tap`.

Observed: **11/11 pass**, exit 0, no skips, cancellations or todos.

The new population covers:

- exact health 404 initial and terminal comparison, retained 404 bytes/status
  identities, ten local requests plus the declared abort, immutable inputs and
  explicit false runtime/native/physical/human flags;
- changed observed 200 status, changed body digest and changed MIME;
- product-purpose rejection;
- main-document and non-main-document request rejection;
- a nonempty source inventory entry;
- a self-consistent but incorrect supposed empty-body digest;
- a 404 stylesheet presented as positive applied-CSS evidence;
- undeclared informational, redirect, 4xx and 5xx statuses and string `'404'`.

Complete focused file:

```sh
node --test --test-reporter=tap tests/r0040-caller-contract.test.cjs
```

Retained outputs: `receiving/caller-health404-full-green.tap` and
`receiving/caller-health404-final.tap`.

Both runs: **117 tests, 117 pass, 0 fail, 0 skipped, 0 cancelled, 0 todo**,
exit 0. This consists of the preserved 106 controls and 11 added controls.

Additional verification:

```sh
node --check tools/qa/r0040/caller-contract.cjs
node --check tests/r0040-caller-contract.test.cjs
git diff --check -- tools/qa/r0040/caller-contract.cjs tests/r0040-caller-contract.test.cjs docs/state-contracts/R0040-caller-contract.md
```

All commands exited 0. No registered whole-tree or hosted run was performed
by this worker for the new delta; root owns that integration evidence.

## Frozen identities for independent review

| Owned source | Baseline SHA-256 | Corrected SHA-256 |
|---|---|---|
| `tools/qa/r0040/caller-contract.cjs` | `c12b1d3434bd4b6b42f353a7d45bd1006bf5de6adf33fffb7a143b84f855f72c` | `b3673593921205566ae097f9bd91031e357b710a14f4865ec9b558e77f07f6dd` |
| `tests/r0040-caller-contract.test.cjs` | `9bec4f929e657e0cc15dacb4a07409147727fa366fe070a8537b49dfbd2a3afb` | `e1d1c1f03d96ebad4d71fa4546f925fbf803033c391fd4e8f8c55ee2b9a59bd6` |
| `docs/state-contracts/R0040-caller-contract.md` | `82758e17e65c7308679497489f5b0ae04c1bca7e21273ea627a06f423c2849c4` | `f9502ac67c2ec6a573f0538be0e047566f1ce73bd0e0001390024c8799bfa46f` |

Recorded using:

```sh
sha256sum tools/qa/r0040/caller-contract.cjs tests/r0040-caller-contract.test.cjs docs/state-contracts/R0040-caller-contract.md
```

The canonical capability sources were independently rehashed during this task
and remain unchanged:

| Source | SHA-256 |
|---|---|
| `pidfd-supervisor.py` | `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d` |
| `run-capability.py` | `c9f03370dc67a17bf55be0bb29f94152fda950b2ddebda200fb1052ecfad6aec` |
| `capability-smoke.cjs` | `f64d654c76f53b687c269726d4ce651d39a343faf1f7a562c68bb371bb504d4b` |

## Remaining trust and scope limits

This is evidence-schema comparison only. The positive synthetic result does
not authenticate a real response, establish an actual source mapping, replay
the peer fixture, make a missing source file real, or admit an actual caller or
runtime. A future independently reviewed caller must preserve the literal
negative status and actual response MIME/body, obtain all real source and
lease/cleanup witnesses and invoke the initial gate before continuation.

No registry, CI, capture, renderer, physics, controller or capability source was
edited. No browser/server/runtime acquisition, commit, push or external comment
was performed. Unrelated concurrent root-owned files were left untouched.
The three corrected source files are frozen at the hashes above for independent
delta review; no independent review pass is claimed by this author report.
