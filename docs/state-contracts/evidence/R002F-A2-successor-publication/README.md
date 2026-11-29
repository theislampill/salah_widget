# Successor publication evidence

**Received:** actual final commit `ecf996e495dcfd33306dab46635d6a522d571293`, target tree `e7e127ccf00b427728e7cf312ff0c0bb3d82da79`, hosted run `46242589333` and job `141282522927` completed successfully. Scope is contents transport and exact source association only.

## Browsable records

| File | Purpose |
|---|---|
| `publication-receipt.json` | Actual chain, run/job, packet binding, preserved failures, separate CI state and public readbacks |
| `independent-association.json` | Fresh API result association, three raw commit identities, eleven tree identities and all 72 affected blob hashes |
| `reviewer-api-readback.json` | Exact returned bodies from independent GET reads of the final ref/commit and run/jobs |
| `payload-review.md` / `payload-review-manifest.json` | Unchanged exact-payload review and its 44-member binding |
| `ci-proposal-review.md` / `ci-proposal-review-manifest.json` | Unchanged review of the separate two-line branch trigger/assertion change |
| `input-inventory.json` | Every bounded source member selected for the archive, with original byte count and SHA-256 |
| `archive-manifest.json` | Archive digest and exact member inventory |
| `packaging-receipt.json` / `receiving.log` | Successful receiving/packaging verification; no new tests |
| `receive_publication.py` | The read-only receiving and bounded archive assembly instrument |

## Archive layout

`publication-evidence.tar.gz` contains 114 regular files, grouped as follows:

- `payload-review/`: all 44 members of the prior immutable exact-payload review plus its manifest. This includes the full four-file packet and both retained reviewer timestamp failures.
- `live/`: the explicitly selected public run/job log, ref/commit/tree/72-blob receipts, frozen target, bounded native-fetch failure streams, comment/PR readbacks, and canonical scoped CI guard receipts.
- `ci-proposal/`: exactly the 22 files listed by `MANIFEST-FINAL.json`, plus that manifest. This retains all three 53/1 full-instrument failures and the historical acquisition negative.
- `ci-review/`: exactly the 20 files listed by its evidence manifest, plus that manifest.
- `independent/`: this receiving instrument, fresh GET bodies, the selected-input inventory and derived exact association/publication receipts.

No `.git` directory, alternate object database, project checkout or unlisted fixture content is in the archive. Member bytes are unchanged, although archive headers use deterministic ownership/time metadata. The complete archived sources are not executed by the package.

The published `ecf996e…` tree does not contain the two-line CI change. Its separate later commit and exclusion from integration remain required. The four scoped guard passes do not supersede the retained full-suite failures or qualify the future hosted gate.

See [the publication record](../../R002F-A2-successor-publication.md) for the actual chain and scope. The archive SHA-256 is `0899bef7c98642e0e079f946c5be0d9d8caa80f9585b0303cda5cb8aed8dc5e5`.
