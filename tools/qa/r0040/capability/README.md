# Canonical Linux Chrome capability instrument

This is R0040's shared, bounded launch capability recipe for the official Chrome
headless shell through Playwright `chromium.launchServer()` and `connect()`.
It draws one controlled 128×128 Canvas line on an otherwise empty page. It does
not load the widget, acquire a qualification population, or establish physical
display, low-end device, temporal fidelity, human or renderer acceptance.

## Source and actual result

The six executable/control files are byte-identical to the independently
reviewed self-contained revision04. Canonical relocation changes no executable
byte. The source review executed 19 controls: seven Node admission tests, eight
Python wrapper tests and four Linux process-supervision tests. Source review
SHA-256: `374c635830edf721199e8407725d3ed6ab04e896bd9aad8cdb9ad83d2deaf16e`.

| Executed file | SHA-256 |
| --- | --- |
| `capability-smoke.cjs` | `f64d654c76f53b687c269726d4ce651d39a343faf1f7a562c68bb371bb504d4b` |
| `run-capability.py` | `c9f03370dc67a17bf55be0bb29f94152fda950b2ddebda200fb1052ecfad6aec` |
| `pidfd-supervisor.py` | `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d` |

This exact tuple has now executed once with Python 3.11.18, Node 24.14.0,
Playwright 1.62.1 and official headless-shell 158.0.8127.88. The separately
reviewed [runtime receipt](../../../../docs/state-contracts/evidence/R0040/capability-run-01.json), SHA-256
`ef524d7181a0584fe82354c1094178435f5ed916a15e19ce3457e458375b531b`, records
normal driver/browser exit 0/null, 1.424512 seconds of supervision, seven
observed owned process identities, no intervention, empty terminal census and
release of the genuine common lock. Its 58 ordered launch arguments retain
exactly three declared role substitutions. Actual PNG/RGBA bytes and raw host
diagnostics remain private. Independent result review SHA-256:
`cc17b9a2b3153a62a0d1d0ba899fd4a71f471de822a6d30cdd96c1dd857ba016`.

The orchestration layer first refused the unintended default Python 3.12.14
before wrapper or browser execution. That refusal is retained separately; it
was not a failed browser launch. The earlier successful composite used a
different wrapper/supervisor pair, `602fc429…` / `2721a00…`. Its result is not
substituted for this run.

The immutable preparation ZIP has SHA-256
`7a8965381f680a4603e1b151588d6a14b067258f91d734f3b95c5ee49d2129c7` and manifest
`7ce8e9456a54d946241983470b1a9b37c3f86b53616f55ee90df3d3d4090a19c`.
Its historical `PREPARED_NOT_EXECUTED` state remains correct at that snapshot.
This directory's current metadata explicitly supplements it with the later
actual receipt; it does not rewrite the snapshot.

## Platform, ownership and launch

Use Linux with `/proc`, Python PID-file-descriptor support and a process-local
child subreaper. Node, the Playwright package and the expected-SHA-bound official
Chrome headless-shell executable are explicit external runtime inputs. No
browser discovery, download, installation or binary is included. A different
executable path or hash does not admit Firefox, WebKit or another Chromium
distribution; each needs its own reviewed launch recipe and actual evidence.

All browser users of a host must agree on one common lock directory. The wrapper
acquires it by exclusive directory creation and writes its live supervising PID
and UTC identity. It releases the reservation only after the observed owned
process census is empty and the owner bytes still match. This is a host-local
reservation, not a distributed lock. Importing the supervisor launches nothing.
It signals only held PID file descriptors; numeric PIDs/groups are recorded,
not used as cleanup signal targets.

Set the following absolute paths to the exact intended runtimes, this source
directory, a fresh output directory and the agreed common lock. The output and
lock parents must already exist. Use a separately admitted recipe for each
actual attempt; source availability is not permission to run concurrent captures.

```sh
"$PYTHON_BINARY" -B "$SOURCE_DIR/run-capability.py" \
  --node "$NODE_BINARY" \
  --supervisor "$SOURCE_DIR/pidfd-supervisor.py" \
  --expected-supervisor-sha256 68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d \
  --capability-script "$SOURCE_DIR/capability-smoke.cjs" \
  --expected-capability-sha256 f64d654c76f53b687c269726d4ce651d39a343faf1f7a562c68bb371bb504d4b \
  --playwright-root "$PLAYWRIGHT_ROOT" \
  --executable "$BROWSER_EXECUTABLE" \
  --expected-executable-sha256 "$BROWSER_SHA256" \
  --out "$OUTPUT_DIR" \
  --lock "$SHARED_BROWSER_LOCK" \
  --deadline-seconds 60
```

Add `--check-only` for input admission without output, lock or children. A real
run has the specified 60-second instrument deadline plus bounded five-second
TERM and five-second KILL cleanup windows. Source errors, mismatched identities,
nonzero/noninteger browser exit, a non-null signal, cleanup intervention,
uncertain closure or failure to release the matching lock fail the attempt.
Existing output is refused; failed evidence is retained.

The page abort route is installed before page creation, service workers are
blocked and the fixed launch includes a rejecting proxy. The actual external
negative reached the page route. The proxy observation list was empty, so its
rejection path was **not exercised**. These records do not establish process-wide
network silence. SwiftShader metadata does not attest an executed Canvas C++
backend or physical display.

## Registered controls and platform-specific results

`r0040-capability-admission` is an ordinary Node command in
`tests/regression-population.json`; it executes seven synthetic admission tests
without launching an executable. The two Python suites require Linux and are
explicit registered exclusions from the portable whole-tree runner. Exclusion
means listed but **not executed or passed** by that runner. They retain separate
recipes and results; no expected-failure ledger or platform dispatch was changed.

Run their exact source with the admitted runtimes:

```sh
"$NODE_BINARY" --test --test-reporter=tap "$SOURCE_DIR/test-capability-admission.cjs"
"$PYTHON_BINARY" -B "$SOURCE_DIR/test_run_capability.py"
R0040_SUPERVISOR_TEST_OUTPUT="$FRESH_CONTROL_OUTPUT" \
  "$PYTHON_BINARY" -B "$SOURCE_DIR/test_pidfd_supervisor.py"
```

`FRESH_CONTROL_OUTPUT` must be an absolute, nonexistent directory with an existing
parent, outside the source tree. The eight wrapper tests create and remove inert
fixture directories beside their source; they run no child or browser. The four
supervisor tests create a short Python process tree, verify detached-descendant
cleanup and exclusion of an unrelated child, and retain journals in the fresh
output. Those process tests are synthetic, not browser acquisition. The original
19-control review and this one actual capability run remain distinct populations.

The wrapper's native PNG check binds its hash and header; full pixel decoding is
a separate receiving step through the canonical [raw PNG decoder](../png.cjs).
The published actual run received that independent exact-PNG/RGBA join. This
capability recipe is not the product recorder or the R40-L1 admission verdict.
