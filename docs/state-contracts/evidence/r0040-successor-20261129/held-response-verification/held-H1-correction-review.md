# Independent H1 correction recheck

**Report state: FINAL**  
**Disposition: PASS — narrow H1 source correction.**

The frozen correction rejects the original ordinary-to-held chronology contradiction and preserves the required valid transitions, equal-time cases and strict held-final ordinal boundary. No new material contradiction was found in this bounded delta. The earlier GAP report remains unchanged as the result for the old `658cf8…` source.

## Attestation and boundary

- Reviewer: `/root/review_caller`, continuing the same non-author reviewer context. **Not a fresh conversation.** My own earlier review, independently written probes and exact preserved H1 input were reused and disclosed below.
- I did not author the corrected module, tests or documentation. I did not read the correction author's report, verdict or execution streams, nor other reviewers' reports or agent status summaries. Packet source/path/hash metadata and the actual source/test/doc deltas were read. No author result was used as verification.
- I formed the source/probe conclusion from exact snapshots. The current repository worktree was not used as the executable subject. Root's later pin/data/registry union is outside this review.
- Writes were confined to `receiving/caller-held-h1-fix/independent-review/`, including exact snapshot copies for focused offline tests. No repository source, controller, GitHub, browser, server, target-process, staging or publication action occurred.
- This is a technical source-comparison disposition. It grants no actual runtime admission, gate-execution authenticity, process-custody proof, owner acceptance, audit closure or lifecycle authority.

## Frozen subjects

The packet digest was verified before decoding its source inventory. All listed source snapshots, the original counterexample and earlier GAP report were verified before substantive inspection and checked again after the probes. The candidate retains the original supervisor pin `68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d`.

| Subject | SHA-256 |
|---|---|
| `correction-packet.json` | `19946ac1a363d094c9af3b06c2b34807842e0f4bec644d5add66c05f300507b2` |
| Old module, `final-caller-contract.cjs` | `658cf8bce90c6aa907a70553ca9958c7a883a8507281eb4c71ba9976a6037f3d` |
| Old tests, `baseline-caller-contract.test.cjs` | `7c4eef60057a921000082b03f5ec3dfbca81b3c51a6f25998fd31651e5b4677f` |
| Old documentation, `baseline-caller-contract.md` | `1e3c4a23f23cf2b7d22e5a4489fd58ba3288f0896a0fd83aeb6b3f92bc5a7f97` |
| Corrected module, `corrected-caller-contract.cjs` | `5010a65d07aad693e172b0d902feb2c4aebc48da8e769c1f616f22772755d042` |
| Corrected tests, `corrected-caller-contract.test.cjs` | `17851346d8a76c8e1ff29feaf9b0d903e556f560e6b6b6da88bbe306a13b6f06` |
| Corrected documentation, `corrected-caller-contract.md` | `dc12b93b4000aefda5b9879466f79493a4376f764e399a727de5249ead2b9524` |
| Frozen delta, `h1-only-delta.patch` | `fb279e12ed46127f3f18234c5084730fc74f98e940619f203ba2023b62d1cb53` |
| Earlier independent GAP report | `36d49f7bc4718e42b21df4b912dd5f805ff853ce1136e85a68de4ba22355f3e0` |
| Exact original independent H1 input | `45429dd7152cb4de167e03a7efe52a13ac1932bee3b4995f5f912d91008b5962` |

The prior independently written fixture/probe file reused as fixture declarations has digest `69d354daa738581b86b5c829104c80e9e3ee1804f182fcf18063617bdf234b7e`. Only its declaration prefix before `const results = [];` was evaluated; its old probe executions/output writes were not rerun. It uses the previously disclosed generic published serve/abort declaration and my own synthetic held lifecycle. No correction-author helper was used to build the independent probes.

## H1 result and source reasoning

**H1: corrected at the reviewed source level.**

The original preserved input has ordinary document 1 observed at `24010`, held document 2 browser requests at `24001` and `24004`, its live checkpoint at `24020`, and final checkpoint at `24050`. The exact input was supplied unchanged to both frozen modules:

| API result on that input | Old `658cf8…` | Corrected `5010a6…` |
|---|---|---|
| Initial ordinary envelope admission | true | true |
| Terminal admission | **true — original defect reproduced** | **false** |
| Corrected rejection reason | absent | `HOLD_PRECEDES_DOCUMENT`, binding errors |

The corrected loop at module lines 659–683 now walks the complete expected document population. It maps held lifecycle records to their expected document objects, carries an ordinary document's actual `observedMonotonicMs` into `previousMonotonicMs`, and checks every later held mark against that bound. A held record advances the time bound to its final checkpoint.

The correction separately retains `previousFinal` across ordinary documents. The pre-existing strict ordinal/nondecreasing-time comparison against that last held final checkpoint still applies to subsequent held events and live checkpoints. Therefore an ordinary document cannot erase an earlier held boundary or revive a retired context. Ordinary timestamps acquire no invented ordinal; equality in integer milliseconds remains legal when the available evidence supplies no stronger ordinal relation.

The existing general terminal checks still reject reversed ordinary document times, missing/reordered envelopes and population mismatches. A missing receipt does not become a successful ordinary transition. All new mark checks are comparisons of supplied data; they neither mutate inputs nor fabricate gate timestamps.

The documentation adds one paragraph describing those exact bounds and preserves the separate producer/receiver obligation to prove actual initial-gate execution. The source delta introduces no new public API, event, field, route, deadline or qualification claim.

## Independent executions and retained evidence

The independent command, from `/workspace/scratch/03904059ffe0`, was:

```sh
node receiving/caller-held-h1-fix/independent-review/probes.cjs
```

**Actual result: 20 controls, 40 old/fixed invocations, 0 mismatches, exit 0.** Every invocation checked input immutability, bounded diagnostic output and false runtime/native/physical/human flags. Complete output is in `probe-output.txt`; complete structured results are in `probe-results.json`.

The controls cover:

- The exact original H1 input on both old and corrected bytes, and the unchanged local initial-gate result for its ordinary first envelope.
- A boundary one millisecond before the first held request, equality with that request, and one request preceding the ordinary boundary.
- Valid held→held, held→ordinary, ordinary→held and held→ordinary→held populations.
- An intervening ordinary document later than subsequent held events, exact equality at that boundary, and two successive ordinary documents carrying the latest required bound.
- All marks at the same millisecond, without introducing an ordinary ordinal.
- A later held event one valid integer ordinal before the last held final checkpoint, exactly equal to it, and immediately after it. The first two reject on both sources; the last remains legal.
- Context retirement retained across an ordinary document, missing ordinary receipt data, sparse ordinary indices concealed by non-index keys, and the original ordinary-only API.

I also ran the five focused H1 tests from the exact corrected test snapshot against exact copied old and corrected modules in separate scratch layouts. Each source/test copy was byte-verified. In `isolated-old` and `isolated-fixed`, respectively, the command was:

```sh
node --test --test-reporter=tap --test-name-pattern='^H1 ' tests/r0040-caller-contract.test.cjs
```

| Source under the focused H1 tests | Actual result | Exit |
|---|---|---:|
| Old `658cf8…` | 3 pass, **2 fail** — original chronology and intervening-ordinary boundary | 1 |
| Corrected `5010a6…` | **5 pass, 0 fail** | 0 |

These are my executions, retained in `focused-old.tap` and `focused-fixed.tap`; no author stream was copied or relied upon. Node was `v24.22.3`.

I reviewed the complete module, test and documentation differences. A mechanical byte comparison confirmed that removing the single contiguous H1 test addition recreates the entire old test file exactly. The previous 172 controls are therefore preserved byte-for-byte. They were **not broadly re-executed on the corrected module in this narrow recheck**; the preceding review's 172/172 run remains evidence for its old frozen subject. Root owns the later integration run and any exact pin union.

## Remaining limits and final disposition

No additional material source finding was identified in this correction. The earlier full review's explicit limits remain: the actual producer is absent, and a pure schema comparison cannot authenticate actual DOM/network/source observations, request/response joins, file custody, process/lock cleanup, clocks or gate execution. The fix rejects the supplied chronological contradiction; it does not prove an unseen gate ran.

**Final disposition: PASS for the exact H1 correction packet and hashes above.** The old GAP report and counterexample are preserved unchanged. This report does not cover or approve later supervisor-pin, data, registry or other source unions.
