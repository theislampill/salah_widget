# R003B offline preparation receipts — no native or full qualification claim

Refs #125. This is a historical and scoped offline evidence packet. A later
GREEN control does not erase its RED, interrupted runs or independent findings.
Every receipt is interpreted against its named source/harness and command scope.
The final delivery manifest binds the completed candidate heads and assessment;
those records are outside the candidate commit to avoid self-referential hashes.

`receipt-manifest.json` records original and retained SHA-256 values. Copies redact
only task/machine paths and email spellings. Original files remain retained by the
executor. Redacted logs are not claimed byte-identical to the original terminal
stream. Source files and tests in the Git bundle are not redacted. Terminal-output
whitespace is retained, including diagnostic blank-line indentation and trailing
spaces. A source-only diff whitespace check excludes this copied receipt tree;
its raw terminal formatting is not silently normalized to obtain that result.

## Qualification boundary

- No browser, Windows, owner viewing, issue mutation, merge, Pages build or served
  readback was executed here. Local tests use Linux only.
- The baseline full population was interrupted after 84 of 88 commands. Its
  `RUNNING` results file is not a terminal success; the interruption record and
  census state the actual outcome. The resource diagnosis is a hold, not a waiver.
- Missing baseline fixtures were restored byte-exact. Loopback startup proxy and
  Python mutation-cache collisions were diagnosed separately. They do not resolve
  the unavailable stable execution allocation or certify the full population.
- `fixture-settings-red.tap` and `fixture-settings-green.tap` are preliminary
  invalid-probe attempts: they called an unexported API and do not count as a
  behavioral control. Use `fixture-settings-actual-red.tap` and
  `fixture-settings-final-green.tap` with the immutable-source preload instead.
- S2 pre-rebuild pin commands are historical, not candidate evidence. The actual
  rebuilt RED failures and semantic rebindings are documented in the pin record.
- The S2 recovery build's original receipt has an empty `writeLines` array because
  its parser looked for line messages. The actual JSON stdout is authoritative:
  the first successful build wrote four files; the second wrote zero. No claim
  that both were no-write runs is made.
- Historical independent assessments explicitly name blocked candidate commits.
  Only the final exact-candidate assessment in the delivery packet may describe
  the final source, and it cannot stand in for the unrun native/hosted/full gates.

The records are under the repository's excluded evidence tree. They must not be
served by Pages or cited as public product output.
