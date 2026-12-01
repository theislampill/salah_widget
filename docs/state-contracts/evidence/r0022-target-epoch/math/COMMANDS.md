# Numerical evidence commands

Run from the repository root after rebuilding the generated native runtime.
Use the candidate revision being assessed; the historical controls are pinned
by `prepare-controls.py` and read from the existing local Git object database.
No browser, network, package installation or alternate renderer is involved.

Choose a new directory for reruns so the retained evidence is not overwritten:

```sh
math_dir=docs/state-contracts/evidence/r0022-target-epoch/math
run_dir=$(mktemp -d /tmp/r0022-target-epoch-rerun.XXXXXX)
python "$math_dir/prepare-controls.py"
python "$math_dir/capture-source.py" "$run_dir/source-before.json"
```

`EVIDENCE_CONTROLS_ROOT` may override the default historical extraction path.
`EVIDENCE_CURRENT_ROOT` may point to another candidate checkout. The target-rule
experiment always uses exact base 8fb2 unless `MEASURE_FINAL=1` is supplied.

## Rule choice and implemented geometry boundaries

```sh
LOG_FILE="$run_dir/geometry-rules.jsonl" node "$math_dir/geometry-rules.mjs"
MEASURE_FINAL=1 LOG_FILE="$run_dir/geometry-final.jsonl" node "$math_dir/geometry-rules.mjs"
```

The first command has nine records: three policy alternatives for three
boundaries. The second has four records from the implemented native owner,
with no policy overrides: three continuing writes and one actual native clock
reset at the same physical UTC. Main and exact f090 controls use actual production
numerical code and the same incoming initial-V5 geometry and surface.

## Exact accepted fixed identities

```sh
LOG_FILE="$run_dir/fixed-identity.jsonl" node "$math_dir/fixed-identity.mjs"
```

The required output is 24 comparison records and one completion record with
zero failures: six fixed scenes in normal preview, fast preview, refined and
actual startup. Startup additionally compares the actual initial-V5 patch and
its geometry.

If authored startup metadata changes after that run while numerical producers
remain unchanged, the narrow final startup refresh is:

```sh
FIXED_ONLY_STARTUP=1 LOG_FILE="$run_dir/fixed-startup-final-refresh.jsonl" node "$math_dir/fixed-identity.mjs"
```

This executes all six actual startup cases again. The summary validator requires
those records to be identical to the corresponding original six whenever the
refresh file is present.

## Full factor histories

```sh
node "$math_dir/factors.mjs" 2026-09-02T10:00Z 272 21 > "$run_dir/sep-factors.jsonl"
node "$math_dir/factors.mjs" 2026-04-24T00:28Z 240 21 > "$run_dir/april-factors.jsonl"
```

The native writer runs at every intervening UTC minute. A fresh native snapshot
is also evaluated at every capture. Receipts separately retain the same-painted
bound, actual fresh-centre bound and triangle bound including minute-latched
geometry displacement. These are factor bounds, not encoded-pixel bounds.

## Seven earlier cadence windows in five contiguous runs

```sh
SEQ_WARM=2026-09-02T10:00Z REUSE_RAW=1 SEQ_DPR=1 LOG_FILE="$run_dir/sep-preview21-all.jsonl" node "$math_dir/pixels.mjs" 2026-09-02T10:00Z 104 21
SEQ_WARM=2026-04-24T00:28Z REUSE_RAW=1 SEQ_DPR=1 LOG_FILE="$run_dir/april-preview21-all.jsonl" node "$math_dir/pixels.mjs" 2026-04-24T00:28Z 51 21
SEQ_WARM=2026-04-24T00:28Z REUSE_RAW=1 SEQ_DPR=1 LOG_FILE="$run_dir/april-exit21.jsonl" node "$math_dir/pixels.mjs" 2026-04-24T00:56Z 66 21
SEQ_WARM=2026-09-02T10:00Z REUSE_REFINED_RAW=1 LOG_FILE="$run_dir/sep-refined4.jsonl" node "$math_dir/pixels.mjs" 2026-09-02T10:28Z 91 4 refined
SEQ_WARM=2026-04-24T00:28Z REUSE_REFINED_RAW=1 LOG_FILE="$run_dir/april-refined4.jsonl" node "$math_dir/pixels.mjs" 2026-04-24T00:36Z 31 4 refined
```

The two overlapping September preview windows share a contiguous 104-frame
record. The two overlapping April entry windows share a 51-frame record.
The exact earlier seven rows are reconstructed by `summarise.py`, excluding
the incoming pair from each subwindow's first frame.

`REUSE_RAW` reuses only the current physical raw atmosphere, then executes
main's own display transfer, real catalogue, encoding and admission.
`REUSE_REFINED_RAW` reuses the actual engine physical result but runs each
version's own host acceptance. These probes are restricted to the indicated
twilight/day windows before the deep-night worker display branch. The separate
witnesses below use complete independent producers. This is not an approximate
sky or mean-patch comparison.

Each pair retains all alpha-255 covered V5 samples, the separate 0.9-radius
interior, the buffered 55-logical-pixel exterior, and every logical sky sample
outside the nominal radius 52.0704 about both centres. The two exterior
populations remain separate. Neither raw numerical result represents CSS
easing, browser resampling or a human visual observation.

## Independent direct DPR 2 witnesses and controls

```sh
SEQ_WARM=2026-09-02T10:00Z FACTOR_ONLY=1 COMPARE_ACCEPTED=1 LOG_FILE="$run_dir/sep-edge-direct-dpr2.jsonl" node "$math_dir/pixels.mjs" 2026-09-02T10:11:54Z 2 21
SEQ_WARM=2026-09-02T10:00Z FACTOR_ONLY=1 COMPARE_ACCEPTED=1 LOG_FILE="$run_dir/sep-twilight-direct-dpr2.jsonl" node "$math_dir/pixels.mjs" 2026-09-02T10:30:48Z 2 21
SEQ_WARM=2026-04-24T00:28Z FACTOR_ONLY=1 LOG_FILE="$run_dir/april-direct-dpr2.jsonl" node "$math_dir/pixels.mjs" 2026-04-24T00:37:06Z 2 21
SEQ_WARM=2026-09-02T10:00Z FACTOR_ONLY=1 LOG_FILE="$run_dir/sep-exterior-direct-dpr2.jsonl" node "$math_dir/pixels.mjs" 2026-09-02T10:16:06Z 2 21
SEQ_WARM=2026-09-02T10:00Z FACTOR_ONLY=1 LOG_FILE="$run_dir/sep-refined-winner-direct.jsonl" node "$math_dir/pixels.mjs" 2026-09-02T10:32:08Z 2 4 refined
```

These preserve the native geometry/surface change, hold the incoming V5 to
isolate sky change, and use a held-factor control. Matched-pixel excess compares
candidate and main changes at the same pixel and, separately, the same channel.
The `COMPARE_ACCEPTED` rows compare each candidate endpoint with exact f090
evaluated at the actual fresh rounded native centre.

## Completeness and summary

```sh
EVIDENCE_RESULTS_ROOT="$run_dir" python "$math_dir/summarise.py"
python "$math_dir/capture-source.py" "$run_dir/source-after.json"
```

The validator requires each continuous run's completion record, exact number
of frames and pairs, UTC spacing, predecessor UTC and predecessor factor. It
also requires all 24 fixed identities and all four implemented fixed-UTC
geometry boundaries. It writes `cadence-summary.json` into the selected result
directory. A missing, truncated, repeated or extra frame is a failure.
The production-input hashes identify the code actually used. The Git head alone
does not authenticate uncommitted implementation changes. If a later build
changes native authority metadata while measurements are running, re-capture
the full factor histories and geometry/reset rows, then run:

```sh
EVIDENCE_RESULTS_ROOT="$run_dir" node "$math_dir/verify-final-inputs.mjs"
```

This requires every recorded forward frame's factor, distance, lag and epoch
to agree with the final native producer. It also compares final numerical jobs
against exact 8fb2 (only target-epoch metadata may differ), requires the native
snapshot/rounding/slew functions to be identical, checks the material profile,
and verifies unchanged renderer, actual host-acceptance and V5 source hashes.
It records all changed source files instead of treating a changed build as an
immutable one. A failed check requires remeasurement of the affected evidence.
