# Independent successor CI trigger review

## PASS — exact two-line source proposal only

The proposal adds the intended exact successor branch to the existing push-trigger list and updates only the corresponding expected-trigger assertion. No concrete source defect was found. This verdict covers the branch-trigger addition and its preserved guards; it does not qualify the hosted workflow, the full 54-case instrument, the repository gate, publication, integration, or native behavior.

The immutable subject is `/workspace/scratch/b36a38df86ff/successor-ci-proposal/MANIFEST-FINAL.json`, SHA-256 `7496edccafb4032546849e1e2c5f94172372721fd7d3761b7a97dfe557b1373c`. All 22 listed files matched their byte counts and digests before review and remained unchanged afterward. The comparison base is canonical commit `93b5d033c01aa3c394734817622b92315f29cc7b`.

## Exact change and bounded effect

| Proposed source | Anchor | Proposal SHA-256 |
| --- | --- | --- |
| `.github/workflows/qualification.yml` | Push branches, line 20 | `c5d000ce9c8a5b0440162f3fbce33fe09301ad5f3b1621f8938cdc585fb3aea8` |
| `tests/test_r002a_qualification.py` | `WorkflowGuards.test_gate_triggers_and_concurrency`, line 640 | `323b5223f994b4ba0bf2025b4e019a8ca69074c9e04ff5e521310f5fb1f46090` |

Both changes append the same literal, `pro/successor-r002f-a2-20261129`, after `pro/completion-r002f-a2`. Reversing that one substitution in each file reconstructs the entire canonical file byte for byte. The exact diff is retained in `proposal.patch`, SHA-256 `136d029f798d69d63abc3488f5f35f942ace2c05b917c83f01538b51316daa4f`. Baseline and proposed source copies are retained separately in this review output.

The configured effect is to make pushes to that one additional exact branch eligible for the existing qualification workflow. The old `main`, `claude/r002a-*`, and completion-branch entries retain their spelling, order, and scope. Pull requests targeting main and manual dispatch remain unchanged.

The complete text from `permissions:` onward, including every job, is unchanged. Thus the proposal preserves:

- `contents: read`, non-persistent checkout credentials, and existing pinned action references.
- The exact-head binding and existing concurrency policy: pull-request replacement remains distinct from per-commit push runs.
- The four existing jobs—parity, suites, V1, and pins—their commands, timeouts, thresholds, artifact handling, and result interpretation.
- The suites checkout's `fetch-depth: 0` and `fetch-tags: true`, together with the unchanged accepted-history precondition.
- Every other test assertion, including the positive assertion that historical runner inputs must actually be present.

The existing workflow remains advisory in its source description. This patch changes no repository settings or required-check policy and adds no deploy, push, or comment operation. Its configured extra work consists of running the existing jobs for an additional branch and retaining the existing result artifacts. No hosted event was triggered or observed by this reviewer.

The planned separate later commit and exclusion from integration remain publication constraints. These two source lines do not themselves enforce that separation; the later transport and integration selection must preserve it. This review made no change to the frozen transport target.

## Unchanged dependencies

All five retained dependencies matched both their actual canonical working-tree bytes and their bytes at commit `93b5d033…`:

- `.github/workflows/delivery-identity.yml`
- `tools/cp9/run_native_regressions.py`
- `tools/pages_payload.py`
- `tools/qualification/delivery_identity.py`
- `tools/qualification/qualification_gate.py`

Their complete size and digest records are in `byte-review.json`. The two proposed canonical paths also still matched their baseline bytes in the canonical repository; the proposal was reviewed separately.

## Independent execution

The actual proposal's four `WorkflowGuards` cases were executed unchanged, using Python 3.12.14 with a 40-second process bound and bytecode writes disabled:

```text
python -B -m unittest discover -s tests -p test_r002a_qualification.py -k WorkflowGuards -v
```

Result: **4/4 PASS, exit 0**. The cases cover workflow guards, gate triggers and concurrency, JSON event encoding, and readback triggers. The reviewer did not substitute a copy of their implementation.

- Stdout SHA-256: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`.
- Stderr SHA-256: `ae70772593af05ff421895b7339fc2144bf15b160899c81046448e31794a74d9`.

The independent manifest/dependency/exact-diff verifier also exited 0, with stdout SHA-256 `6b79087d08f5d82d3069dea34917468c1f2c548aeb3281dac21c4a91c22e2c53` and empty stderr. Its exact source, output, and run receipt are retained. `runtime.json` binds the actual Python executable.

## Retained negative evidence and limits

All supplied receipt/log hashes were checked. The three earlier full-instrument attempts remain **53 PASS / 1 FAIL, exit 1**. The first lacked the runner dependency; the next two failed because accepted historical objects were unavailable. They are not passing qualification evidence. In particular, the intended history-supply language in `RECEIPT-003.json` does not override that attempt's actual failing result; the later scoped receipt correctly limits its claim to four guards.

The historical-object acquisition failure and owned incomplete-pack removal record remain preserved in the immutable packet. The reviewer did not fetch, clone, retry acquisition, repeat the full 54 cases, weaken any assertion, or infer that a hosted checkout has already satisfied the historical-object precondition. A hosted full-history checkout still must satisfy it and run the required gates.

This was read-only on the canonical repository and proposal. Git lazy fetch was disabled for reviewer commands. No network, browser, builder, deployment, or GitHub mutation was used. All writes are confined to `/workspace/scratch/b36a38df86ff/successor-ci-review`. Earlier source, generated-association, and transport evidence was not modified.
