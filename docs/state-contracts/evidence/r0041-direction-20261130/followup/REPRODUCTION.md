# Reproduction and evidence preservation

All authored instruments, aggregate/per-cell JSON results, astronomical CSV fixtures,
packed coefficient input, independent-review receipts and figure PNGs are part of
Draft PR 177. Product and filed acceptance sources are unchanged.

Two kinds of large, reproducible intermediates are deliberately not committed:

- `astronomy/*.f64.gz`: exact-minute and hourly numerical grids.
- `cache/*-events.json.gz`: complete annual scheduler trajectories for ten policies.

Their generators and result digests are committed. Rebuild them before running
dependent analyses. They are not substitutes for encoded-pixel measurements. The
retained short-host traces, per-turn history summaries and selected history witnesses
provide the compact review inputs; full annual trajectories can be regenerated.

## Recovery provenance

During packaging, the local working directory disappeared. The existing Draft PR and
the consolidated report survived. Research sources were reconstructed from retained
tool reads/patches and the pinned PR; computations were repeated before publication.
Recovered-source formatting and timing fields can differ from the earlier files.
The recovery ledgers identify prior-run values explicitly, rather than presenting
reconstructed summaries as original raw output.

The full 525,600-minute compressed Schlyter grid reproduced its earlier SHA-256
exactly: `9bb561b1870feb0f080d9e3bbfecbc3e168d68f36267b9e5a4e8d97209145bc0`.
The packed Meeus/VSOP coefficient bytes also reproduced their earlier digest:
`a69844e643784555373ee03f58bb6061180a1d4f3366b278ee14d980e8a967fa`.
Cache and pixel recovery receipts compare the regenerated semantic results with the
retained prior-run checkpoints. A new benchmark records the reconstructed source
sizes and fresh timing samples; its `priorObservedRun` field preserves the earlier
reported measurements with their different provenance.

## Order

Use the product baseline and prior reference files in this PR. No product build or
default modification is required. All commands run from the repository root.

1. Follow `astronomy/README.md` to regenerate the minute grid, stationary bands,
   packed coefficient module and hourly independent comparison/validation.
2. Follow `cache/README.md` to regenerate short VM receipts, the annual trajectories,
   strict H analysis, independent-oracle domains, witness selection and final
   recovery verification. The source hash fence must pass.
3. Follow `pixels/README.md` to reproduce the actual compact initial V5 renderer
   matrices, whole-head projection check, repeated-input controls, explicit no-taper
   counterexample, history witnesses and annotated figure.
4. Run the integration calculations:

```sh
node docs/state-contracts/evidence/r0041-direction-20261130/followup/integration/scopes.cjs
node docs/state-contracts/evidence/r0041-direction-20261130/followup/integration/cost-benchmark.cjs
```

The first command writes both `scopes-results.json` and `independent-domains.json`.
The second is an isolated Node benchmark, not a browser startup test. Resource
contention can change timing samples and never changes the asserted astronomical or
cache values. Consult each subdirectory for its precise numerical convention,
fixture, hashes and limitations.
