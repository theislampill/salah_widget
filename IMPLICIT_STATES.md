# Implicit state machines: repository-wide registry

## Purpose and scope

This registry records consequential state machines that the installers implement
implicitly, through variables, files, records, traps and control flow, rather than
through a declared model. It exists so that a change to staging, artifact admission,
cleanup, preview or manual hand-off starts from the states, guards and invariants that
the source already relies on.

Repository-wide scope. As of the post-RLGWO implicit state-machine audit, this registry
covers every materially relevant stateful mechanism that the audit's six census lanes and its
independent second omission pass identified in the repository at main
`363c3e536c8004935ef80230e43f7712e339e3a5` (tree `647b7159a60ceb7dc650563890a5a5a63af14319`):
prayer and time, weather and location, configuration and builder, sky rendering, the Moon
pipeline, build/deployment/qualification, the frozen `v1/` snapshot and the installers. The
method, evidence and limits are in the [audit report](docs/audit/post-rlgwo/REPORT.md); the
mapping from the original audit (commit `f71fef6c`) is in the
[crosswalk](docs/audit/post-rlgwo/CROSSWALK.md); documentary findings are in
[FINDINGS.md](docs/audit/post-rlgwo/FINDINGS.md). Absence of an entry is still not a claim that
no other implicit machine exists.

Corrective work orders. The Research-Lab-Grade Work-Orders filed from the audit (R0028–R0039, GitHub issues
89–106, all open when filed on 2026-11-12) and the disposition of every entry in this registry — owning work
order, preserved as already explicit, frozen-v1 documentation only, or retained implicit with a
reconsideration trigger — are in the
[portfolio index](docs/audit/post-rlgwo/RLGWO_PORTFOLIO.md#3-machine-dispositions-112-of-112). The status
cells in this registry describe the audit baseline and change only when a work order's accepted evidence
changes them.

Installer scope (the original entries ISM-INST-001…007): these entries cover the installer workflows examined for R0015 (issue 21:
artifact transactions and staging trust) and R0016 (issue 22: dry-run as an offline,
effect-free preview), as of merged main `e4dbf91be91f7539b36297e030f86e2a0e99f54d`
(the PR 86 merge; its tree is identical to the candidate `dfff0f8f`). The installer
blobs are `install.sh` `e2e2640e` (SHA256 `27442c0e…`) and `install.ps1` `28cfdae7`
(SHA256 `07671cb9…`). Absence of
an entry is not a claim that no other implicit machine exists.

Authority rule. The state model describes allowed transitions. Execution records
establish what happened. Owner authorization determines what may be done. None of these
substitutes for the others. This document grants no execution authority and proves no
runtime behaviour.

Per-work-order contracts stay authoritative for their own obligations. This registry
links to them and does not restate them:
[R0013](docs/state-contracts/R0013.md),
[R0015](docs/state-contracts/R0015.md),
[R0015 Windows transactions](docs/r0015-artifact-transactions.md),
[R0016](docs/state-contracts/R0016.md),
[installer coordination](docs/state-contracts/installer-coordination/PLAN.md).

### Adding or changing an entry

- Give each machine a stable ID (`ISM-INST-NNN`). Never renumber or reuse an ID. Mark a
  retired entry as retired.
- Repository-wide IDs use a domain prefix: `ISM-PRAY-NNN`, `ISM-WX-NNN`, `ISM-CFG-NNN`,
  `ISM-SKY-NNN`, `ISM-MOON-NNN`, `ISM-BLD-NNN` (build, deployment, qualification),
  `ISM-V1-NNN` (frozen v1) and `ISM-INST-NNN`. The same never-renumber rule applies.
- Repository-wide entries record status on three separate dimensions with the vocabulary in
  [Status vocabulary](#status-vocabulary-for-repository-wide-entries). The installer entries keep
  their hardening-status vocabulary below; their index codes are a reading of it, not a
  replacement.
- Fill each field only as far as evidence supports. Omit a field rather than guess.
- Keep the three lists separate. **Observed facts** come from source reading or a cited
  record. **Hypotheses** are plausible but untraced or unexecuted. **Unknowns** are open
  questions.
- A hardening status is one of `documented`, `enforced in code`,
  `enforced and covered by tests`, `independently verified` or `unresolved`. Each status
  claim names its evidence (test file, mutant, run id or review).
- Hosted run ids are cited as their ledgers describe them. Where a run executed earlier
  installer bytes, the entry says so.
- Add a line to [Open findings](#open-findings) for anything material.

### Merged and dropped discovery targets (installer entries)

- Interruption and recovery is not a separate machine. It is a transition class of
  ISM-INST-004 (staging attempt) and ISM-INST-005 (compiler context).
- Transactional replacement is folded into ISM-INST-006. Every attempt publishes into a
  fresh root. No code path replaces an earlier bundle in place.
- Install-source selection is split. Option validation is in ISM-INST-001, and the
  per-target `ask` resolution is in ISM-INST-007.
- Retained-bundle lifetime is in ISM-INST-007. Root creation and identity are in
  ISM-INST-004.

## Status vocabulary for repository-wide entries

Each entry carries three status cells: **Documentation (D)**, **Implementation (I)** and
**Verification (V)**. A cell takes one value from the fixed vocabulary below, read for that
dimension. The cells are never collapsed into a PASS or FAIL.

| Code | Value | D: what is written | I: what the code enforces | V: what the evidence shows |
|---|---|---|---|---|
| IMS | implicit and materially significant | only inline comments, or nothing, for a consequential decision | state carried in variables and control flow; transitions not declared | no test exercises the consequential transitions |
| PEX | partially explicit | issue body, certificate, design document or a contract covering part of the machine | some states or guards are declared or centralised, others implicit | unit tests cover part of the transitions |
| DWE | explicitly documented but weakly enforced | a contract, AGENTS rule or design text exists, but the code or another document contradicts or only partly honours it | (not used) | (not used) |
| EEV | explicitly enforced but insufficiently verified | (not used) | explicit, centralised guards enforce the documented transitions | unit tests plus mutation/negative controls or native evidence, but not enough for the claim |
| EIV | explicit, enforced and independently verified | a state contract (or this registry) that matches the code | (installer entries only: see their hardening status) | mutation/negative controls plus native evidence or independent review, within the recorded scope |
| HRS | historically problematic but demonstrably resolved | (not used) | an original-audit defect on this machine is removed, shown by before/after source | before/after test or probe evidence shows the defect resolved |
| UNK | unknown or insufficient evidence | not examined | not examined | not examined or not re-run |

"Independent review" in this repository usually means a separate model context recorded in a
certificate or contract; it is cited as such and not upgraded to human review.

### Current counts

The 118 entries are the 112 of the audit baseline plus ISM-SKY-032 to 037, admitted on accepted evidence (owner approval of the six entries, issue 101 comment 6878230967; R0034 final certificate, issue 101 comment 6889716103). Counts are recomputed from the index tables below. Changed on accepted evidence by the R0030 (issue 97) and R003A (issue 124) final certificates: ISM-CFG-003, ISM-CFG-004, ISM-CFG-005, ISM-CFG-006, ISM-SKY-003, ISM-SKY-035 and ISM-SKY-036 (the entries' own proposals, except where the entry text records a lower applied code). Changed on accepted evidence by the R0038 closure reconciliation (issue 105; documentation only): the owner accepted the status change on 2026-11-23 (decision recorded in issue 105 comment 7117340479), before the final certificate, in the order the owner's status comments of 2026-11-15 and 2026-11-23 list: the V cell of ISM-SKY-007, ISM-SKY-012, ISM-SKY-013, ISM-SKY-014, ISM-SKY-021, ISM-SKY-025, ISM-SKY-026, ISM-SKY-029, ISM-MOON-007, ISM-MOON-010 and ISM-MOON-011 (each entry's own proposal; D and I unchanged). The proposal for ISM-SKY-027 is not applied (reason in that entry). The final certificate is pending ([R0038 contract](docs/state-contracts/R0038.md) §12). (Note, 2026-11-24: the R0038 final certificate is issue 105 comment 7119129445.) Changed on accepted evidence by the R0033 final certificate (issue 100, comment 7119252340; the owner's final qualified acceptance of 2026-11-23): ISM-MOON-001 (D), ISM-MOON-004, ISM-MOON-005, ISM-MOON-017 (D), ISM-MOON-018 and ISM-MOON-020 (each entry's own proposal; ISM-MOON-016 unchanged, as proposed).

The R0028 [bounded FINAL](https://github.com/theislampill/salah_widget/issues/89#issuecomment-7350017954) and its checked index continuation apply the recorded ISM-BLD-005 and ISM-BLD-007 scope and ratings. The counts below are recomputed from the accepted index cells.

Entries by status value and dimension (all entries, installer entries included):

| Status value | Code | Documentation | Implementation | Verification |
|---|---|---|---|---|
| implicit and materially significant | IMS | 29 | 29 | 2 |
| partially explicit | PEX | 42 | 44 | 50 |
| explicitly documented but weakly enforced | DWE | 2 | 0 | 0 |
| explicitly enforced but insufficiently verified | EEV | 0 | 34 | 31 |
| explicit, enforced and independently verified | EIV | 45 | 0 | 17 |
| historically problematic but demonstrably resolved | HRS | 0 | 11 | 10 |
| unknown or insufficient evidence | UNK | 0 | 0 | 8 |
| **Total** | | 118 | 118 | 118 |

| Domain | Entries | of which new |
|---|---|---|
| Prayer, time and calendar (`ISM-PRAY`) | 11 | 3 |
| Weather, radar and location acquisition (`ISM-WX`) | 12 | 6 |
| Configuration, settings and builder (`ISM-CFG`) | 11 | 3 |
| Sky, cloud, star and optical rendering (`ISM-SKY`) | 37 | 8 |
| Moon pipeline (`ISM-MOON`) | 20 | 5 |
| Build, deployment and qualification (`ISM-BLD`) | 10 | 7 |
| Frozen v1 compatibility snapshot (`ISM-V1`) | 9 | 0 |
| Installer workflows (`ISM-INST`) | 8 | 1 |
| **Total** | 118 | 33 |

### Field coverage

A field that is absent from an entry means **not assessed**, never "none". Where an assessment
found nothing, the entry says so (for example "none identified (lane A)"). Entries mapped to an
original machine also carry the original catalogue's contract as a separate, labelled block
("carried forward for reference, not re-derived"); it is counted separately below. Counts are
over the non-installer entries; the installer entries keep their own structure.

| Field | Before review corrections | After (assessed in this audit) | Carried forward from the original catalogue where the field is otherwise missing |
|---|---|---|---|
| Transitions | 38 / 102 | 65 / 104 | 34 |
| Guards | 55 / 102 | 58 / 104 | — |
| Failure and recovery | 41 / 102 | 46 / 104 | 43 |
| Invariants | 59 / 102 | 61 / 104 | 32 |
| Observed facts | 35 / 102 | 51 / 104 | — |
| Hypotheses | 15 / 102 | 39 / 104 | — |
| Unknowns | 76 / 102 | 79 / 104 | — |

## Index of machines

Status columns use the codes defined in [Status vocabulary](#status-vocabulary-for-repository-wide-entries). Historical disposition uses the crosswalk vocabulary of [CROSSWALK.md](docs/audit/post-rlgwo/CROSSWALK.md); `new` marks a machine absent from the original catalogue.

### Prayer, time and calendar (`ISM-PRAY`)

| Registry ID | Name | Original ID | Doc | Impl | Verif | Historical disposition |
|---|---|---|---|---|---|---|
| [ISM-PRAY-001](#ism-pray-001) | Civil/simulation clock, timezone inverse, invalid-scene recovery, diagnostic clock control | N02 | PEX | PEX | PEX | still implicit or vulnerable |
| [ISM-PRAY-002](#ism-pray-002) | Request ownership and bounded attempt leases (prayer, weather, radar slots) | N03 | PEX | EEV | EEV | implemented but not fully verified |
| [ISM-PRAY-003](#ism-pray-003) | Current prayer acquisition, admission/cache and adopted-zone reconciliation | N04 | PEX | PEX | PEX | still implicit or vulnerable |
| [ISM-PRAY-004](#ism-pray-004) | Prayer day rollover, next-day prefetch, cooldown and stale state | N05 | EIV | PEX | EEV | still implicit or vulnerable |
| [ISM-PRAY-005](#ism-pray-005) | Prayer model, explicit next-event selection, countdown and DOM publication | N06 | EIV | HRS | HRS | implemented but not fully verified |
| [ISM-PRAY-006](#ism-pray-006) | Calendar publication, Hijri provenance/rollover and date disclosure | N07 | PEX | IMS | PEX | implemented but not fully verified |
| [ISM-PRAY-007](#ism-pray-007) | Countdown font readiness, rail sampling and geometry-fit cache | N18 | EIV | EEV | EEV | partly resolved |
| [ISM-PRAY-008](#ism-pray-008) | Optional web-typography activation gate | new | EIV | EEV | EIV | new |
| [ISM-PRAY-009](#ism-pray-009) | Live timezone authority `tz` (multi-writer) and its consumer fan-out | new | EIV | EEV | EEV | new |
| [ISM-PRAY-010](#ism-pray-010) | Singleton render loop, visibility, provider cadence and motion lifecycle | N19 | EIV | EEV | EIV | still implicit or vulnerable |
| [ISM-PRAY-011](#ism-pray-011) | User-visible prayer status text owner (`.left`, `.nt`) | new | EIV | EEV | EEV | new |

### Weather, radar and location acquisition (`ISM-WX`)

| Registry ID | Name | Original ID | Doc | Impl | Verif | Historical disposition |
|---|---|---|---|---|---|---|
| [ISM-WX-001](#ism-wx-001) | Weather acquisition, current/hourly records and persistent cache | N08 | PEX | PEX | EIV | partly resolved |
| [ISM-WX-002](#ism-wx-002) | Weather truth/decision, information text and header publication | N09 | PEX | PEX | EIV | implemented but not fully verified |
| [ISM-WX-003](#ism-wx-003) | Weather/radar elapsed retry eligibility | new | EIV | HRS | HRS | new |
| [ISM-WX-004](#ism-wx-004) | Radar diagnostic transport, image lease and expiry | N10 | PEX | PEX | PEX | partly resolved |
| [ISM-WX-005](#ism-wx-005) | Cloud publication authority receipt (weather → cloud consumers) | new | EIV | HRS | HRS | new |
| [ISM-WX-006](#ism-wx-006) | Weather target capture and location provenance | new | PEX | PEX | EEV | new |
| [ISM-WX-007](#ism-wx-007) | Location evidence normalisation and persistence provenance | new | IMS | PEX | PEX | new |
| [ISM-WX-008](#ism-wx-008) | Site elevation dual custody | new | IMS | IMS | IMS | new |
| [ISM-WX-009](#ism-wx-009) | Forecast-track preview substitution, live return and sky-identity churn | new | IMS | IMS | PEX | new |
| [ISM-WX-010](#ism-wx-010) | Coarse location provider cascade and whole-body deadline | C02 | EIV | HRS | HRS | resolved and independently verified |
| [ISM-WX-011](#ism-wx-011) | Forward geocoder aggregate completion | C03 | EIV | HRS | HRS | resolved and independently verified |
| [ISM-WX-012](#ism-wx-012) | Browser location and permission request completion | C04 | PEX | PEX | EEV | implemented but not fully verified |

### Configuration, settings and builder (`ISM-CFG`)

| Registry ID | Name | Original ID | Doc | Impl | Verif | Historical disposition |
|---|---|---|---|---|---|---|
| [ISM-CFG-001](#ism-cfg-001) | Configuration resolution, effect classification, apply generation and boot sequence | N01 | EIV | EEV | EIV | implemented but not fully verified |
| [ISM-CFG-002](#ism-cfg-002) | Configuration persistence and mode resolution | C01 | PEX | PEX | PEX | partly resolved |
| [ISM-CFG-003](#ism-cfg-003) | Settings disclosure, focus, dirty form and close-save | N20 | EIV | EEV | EIV | implemented but not fully verified |
| [ISM-CFG-004](#ism-cfg-004) | Settings place search, GPS, candidate cycling and Reset intent | N21 | EIV | EEV | EEV | partly resolved |
| [ISM-CFG-005](#ism-cfg-005) | Persistence outcome and persistent warning publication | N22 | EIV | EEV | EEV | implemented but not fully verified |
| [ISM-CFG-006](#ism-cfg-006) | Document-hash direct reads parallel to the resolved CONFIG (seed, diagnostics) | new | EIV | IMS | IMS | new |
| [ISM-CFG-007](#ism-cfg-007) | Builder mode, form, serialisation and preview publication | C05 | EIV | HRS | HRS | resolved and independently verified |
| [ISM-CFG-008](#ism-cfg-008) | Builder edit ownership, candidate cycle and automatic fills (reverse geocode) | C06 | PEX | PEX | PEX | partly resolved |
| [ISM-CFG-009](#ism-cfg-009) | Clipboard attempts, fallback and expiring feedback | C07 | PEX | EEV | EEV | implemented but not fully verified |
| [ISM-CFG-010](#ism-cfg-010) | Builder ↔ widget preview handoff and the 325×530 geometry contract | new | PEX | PEX | PEX | new |
| [ISM-CFG-011](#ism-cfg-011) | Diagnostic-input override surface (`sim*`, `debug*`, `qa`, `timeScale`, `motion`) | new | PEX | PEX | PEX | new |

### Sky, cloud, star and optical rendering (`ISM-SKY`)

| Registry ID | Name | Original ID | Doc | Impl | Verif | Historical disposition |
|---|---|---|---|---|---|---|
| [ISM-SKY-001](#ism-sky-001) | Sky scene identity, first-document warrant and renderer-surface commit | N13 | PEX | PEX | EIV | implemented but not fully verified |
| [ISM-SKY-002](#ism-sky-002) | Star projection / catalogue contract and held appearance | N14 | DWE | PEX | PEX | still implicit or vulnerable |
| [ISM-SKY-003](#ism-sky-003) | Cloud population, motion integration, coverage and paint cache | N15 | EIV | PEX | PEX | implemented but not fully verified |
| [ISM-SKY-004](#ism-sky-004) | Precipitation population, cloud-origin gating and lightning bucket | N16 | PEX | IMS | PEX | implemented but not fully verified |
| [ISM-SKY-005](#ism-sky-005) | Atmosphere publication, optical fade state and last-consumed diagnostics | N17 | PEX | PEX | PEX | partly resolved |
| [ISM-SKY-006](#ism-sky-006) | Native sky snapshot identity, epoch, freshness and throughput admission | R01 | EIV | EEV | EEV | implemented but not fully verified |
| [ISM-SKY-007](#ism-sky-007) | Latest-only serialised render queue | R02 | IMS | EEV | EEV | implemented but not fully verified |
| [ISM-SKY-008](#ism-sky-008) | Native asset loader generation, timeout, suspension and retry | R03 | PEX | EEV | EIV | implemented but not fully verified |
| [ISM-SKY-009](#ism-sky-009) | Native asset script, inline pack and page-lifecycle ownership | R04 | PEX | PEX | EEV | implemented but not fully verified |
| [ISM-SKY-010](#ism-sky-010) | Reference worker client boot, RPC deadlines and fallback mode | R05 | IMS | PEX | PEX | implemented but not fully verified |
| [ISM-SKY-011](#ism-sky-011) | Sky worker boot, engine ownership and transferable raster response | R06 | IMS | IMS | PEX | still implicit or vulnerable |
| [ISM-SKY-012](#ism-sky-012) | Diffuse asset admission, cancellation and content cache | R07 | IMS | PEX | PEX | implemented but not fully verified |
| [ISM-SKY-013](#ism-sky-013) | Sky catalogue replacement generation and last-result authority | R08 | IMS | EEV | PEX | implemented but not fully verified |
| [ISM-SKY-014](#ism-sky-014) | Engine binding selection, load keys and declared physical fallback | R09 | PEX | IMS | PEX | still implicit or vulnerable |
| [ISM-SKY-015](#ism-sky-015) | Refined sky construction, accepted frame, displayed frame and DOM commit | R10 | PEX | HRS | HRS | resolved and independently verified |
| [ISM-SKY-016](#ism-sky-016) | Solar cloud-mask decode-before-publish transaction | R11 | PEX | PEX | PEX | partly resolved |
| [ISM-SKY-017](#ism-sky-017) | Preview base, pending paint, current display and shared DOM handoff | R12 | EIV | EEV | EEV | partly resolved |
| [ISM-SKY-018](#ism-sky-018) | Asynchronous preview catalogue admission revision | R13 | IMS | IMS | PEX | still implicit or vulnerable |
| [ISM-SKY-019](#ism-sky-019) | Document head background and initial lunar CSS lease (first paint) | R14 | EIV | EEV | EEV | still implicit or vulnerable |
| [ISM-SKY-020](#ism-sky-020) | Native snapshot adapter and single paint-hook installation | R15 | IMS | IMS | PEX | implemented but not fully verified |
| [ISM-SKY-021](#ism-sky-021) | Bounded camera/lunar sampling geometry memoisation | R16 | IMS | IMS | EEV | still implicit or vulnerable |
| [ISM-SKY-022](#ism-sky-022) | Preview raster private-byte custody and lazy fields | R17 | IMS | IMS | PEX | still implicit or vulnerable |
| [ISM-SKY-023](#ism-sky-023) | Exact immutable encoding-table initialisation | R18 | IMS | IMS | PEX | still implicit or vulnerable |
| [ISM-SKY-024](#ism-sky-024) | Spectral selection and B–V fit retention | R31 | EIV | HRS | HRS | resolved and independently verified |
| [ISM-SKY-025](#ism-sky-025) | Bounded legacy photometry spectral memo | R32 | IMS | IMS | PEX | still implicit or vulnerable |
| [ISM-SKY-026](#ism-sky-026) | Atmosphere validation capability and weak coefficient memo | R33 | IMS | IMS | PEX | still implicit or vulnerable |
| [ISM-SKY-027](#ism-sky-027) | Per-physical-model solar sample grid lifetime | R34 | IMS | IMS | UNK | still implicit or vulnerable |
| [ISM-SKY-028](#ism-sky-028) | Native target-elevation acceptance lease | R35 | IMS | PEX | PEX | still implicit or vulnerable |
| [ISM-SKY-029](#ism-sky-029) | Catalogue-bound diffuse resource capability | R36 | IMS | PEX | PEX | still implicit or vulnerable |
| [ISM-SKY-030](#ism-sky-030) | Page-lifecycle fan-out across sky owners | new | EIV | IMS | EEV | new |
| [ISM-SKY-031](#ism-sky-031) | Diagnostic telemetry state (debugMotion history, qaState) | new | DWE | IMS | PEX | new |
| [ISM-SKY-032](#ism-sky-032) | Weather-to-sky driver projection and physical-input mapping | new | PEX | PEX | PEX | new |
| [ISM-SKY-033](#ism-sky-033) | Atmospheric scattering, albedo and ozone parameter contract; sampling lattices | new | PEX | PEX | PEX | new |
| [ISM-SKY-034](#ism-sky-034) | Cloud lighting (silver lining), foreground capture and display-linear transfer | new | PEX | PEX | PEX | new |
| [ISM-SKY-035](#ism-sky-035) | Discrete optic gates (halo, sundogs, pillar, crepuscular, anticrepuscular, lunar) and visible-sun registration | new | EIV | IMS | EEV | new |
| [ISM-SKY-036](#ism-sky-036) | Solar disc presentation (nucleus, limb, refraction flattening, visible-sun anchor, cloud obstruction) | new | EIV | PEX | PEX | new |
| [ISM-SKY-037](#ism-sky-037) | Presentation and compositing chain from frame to pixels (canvases, scaling, layers, glass, noise, motion) | new | PEX | IMS | PEX | new |

### Moon pipeline (`ISM-MOON`)

| Registry ID | Name | Original ID | Doc | Impl | Verif | Historical disposition |
|---|---|---|---|---|---|---|
| [ISM-MOON-001](#ism-moon-001) | Legacy lunar texture/canvas fallback (dormant generated owner) | N11 | PEX | IMS | PEX | still implicit or vulnerable |
| [ISM-MOON-002](#ism-moon-002) | Native lunar geometry production and consumption receipts | N12 | PEX | PEX | PEX | implemented but not fully verified |
| [ISM-MOON-003](#ism-moon-003) | Lunar host accepted / pending / waiting-preview / presentation transaction | R19 | IMS | PEX | PEX | implemented but not fully verified |
| [ISM-MOON-004](#ism-moon-004) | Lunar runtime installation, worker source, bounded retry and deadlines | R20 | EIV | EEV | EIV | partly resolved |
| [ISM-MOON-005](#ism-moon-005) | One-shot initial-head eligibility and irreversible retirement | R21 | EIV | EEV | EEV | implemented but not fully verified |
| [ISM-MOON-006](#ism-moon-006) | Offline chunk DOM/script transport lease | R22 | IMS | PEX | PEX | implemented but not fully verified |
| [ISM-MOON-007](#ism-moon-007) | Lunar top worker boot, newest-job pump and cancellation | R23 | IMS | IMS | EEV | still implicit or vulnerable |
| [ISM-MOON-008](#ism-moon-008) | Lunar shard RPC bridge promises and sticky failure | R24 | IMS | PEX | PEX | implemented but not fully verified |
| [ISM-MOON-009](#ism-moon-009) | Lunar pool row ownership, sparse reuse and join barrier | R25 | IMS | PEX | PEX | implemented but not fully verified |
| [ISM-MOON-010](#ism-moon-010) | Lunar engine exclusive execution, asset admission and caches | R26 | IMS | PEX | EEV | implemented but not fully verified |
| [ISM-MOON-011](#ism-moon-011) | Lunar cooperative MessageChannel yield | R27 | IMS | IMS | PEX | still implicit or vulnerable |
| [ISM-MOON-012](#ism-moon-012) | Lunar adaptive refinement and final quality admission | R28 | IMS | EEV | PEX | implemented but not fully verified |
| [ISM-MOON-013](#ism-moon-013) | Lunar detail adoption, projection cache and DOM visibility owner | R29 | PEX | HRS | EEV | implemented but not fully verified |
| [ISM-MOON-014](#ism-moon-014) | Admitted initial lunar receiver and canonical render closure | R30 | IMS | PEX | PEX | implemented but not fully verified |
| [ISM-MOON-015](#ism-moon-015) | Lunar C/WASM retained kernel state, frame arena and source witness | R37 | IMS | IMS | PEX | implemented but not fully verified |
| [ISM-MOON-016](#ism-moon-016) | Moon wrapper admission, construction unwind and replay refusal | new | EIV | HRS | HRS | new |
| [ISM-MOON-017](#ism-moon-017) | Native Moon reveal gate (`moon-ready` / `mask-on`) | new | EIV | EEV | EEV | new |
| [ISM-MOON-018](#ism-moon-018) | Moon worker asset HTTP acquisition and browser-cache admission | new | EIV | EEV | EEV | new |
| [ISM-MOON-019](#ism-moon-019) | Moon page-lifecycle withdrawal and worker lifetime | new | IMS | PEX | PEX | new |
| [ISM-MOON-020](#ism-moon-020) | Native physical lunar-light eligibility (sky, cloud, star consumers) | new | EIV | EEV | EEV | new |
| [ISM-MOON-021](#ism-moon-021) | Phase-disc fault-fallback producer and Moon-slot source selection | new | — | — | — | new (proposed: D EIV / I EEV / V EEV on acceptance; not counted) |
| [ISM-MOON-022](#ism-moon-022) | Lunar placement decision and offline evidence binding | new | — | — | — | PROPOSED (R0022; not counted) |

### Build, deployment and qualification (`ISM-BLD`)

| Registry ID | Name | Original ID | Doc | Impl | Verif | Historical disposition |
|---|---|---|---|---|---|---|
| [ISM-BLD-001](#ism-bld-001) | Native generation output publication sequence | C13 | EIV | EEV | EEV | implemented but not fully verified |
| [ISM-BLD-002](#ism-bld-002) | Moon generation preflight and expansion | C14 | EIV | EEV | EEV | implemented but not fully verified |
| [ISM-BLD-003](#ism-bld-003) | R0017 Pages payload qualification workflow and retained receipt | C24 | EIV | EEV | EEV | no longer applicable |
| [ISM-BLD-004](#ism-bld-004) | Pages deployment from main (a commit to main is a deploy) | new | PEX | IMS | PEX | new |
| [ISM-BLD-005](#ism-bld-005) | RLGWO delivery workflow (campaign governance) | new | EIV | PEX | EEV | new |
| [ISM-BLD-006](#ism-bld-006) | Installer-bytes delivery routes and README pin ↔ docs-receipt coupling | new | PEX | EEV | EEV | new |
| [ISM-BLD-007](#ism-bld-007) | Registered regression suites and the known-failure baseline | new | EIV | EEV | EIV | new |
| [ISM-BLD-008](#ism-bld-008) | Work-order-branch qualification workflows | new | PEX | PEX | PEX | new |
| [ISM-BLD-009](#ism-bld-009) | Evidence receipts bound to source hashes | new | PEX | PEX | PEX | new |
| [ISM-BLD-010](#ism-bld-010) | Frozen v1 verification | new | EIV | EEV | EIV | new |

### Frozen v1 compatibility snapshot (`ISM-V1`)

| Registry ID | Name | Original ID | Doc | Impl | Verif | Historical disposition |
|---|---|---|---|---|---|---|
| [ISM-V1-001](#ism-v1-001) | Frozen v1 one-time root configuration import | C15 | PEX | PEX | PEX | implemented but not fully verified |
| [ISM-V1-002](#ism-v1-002) | Frozen v1 configuration apply and boot without generation ownership | C16 | PEX | IMS | UNK | still implicit or vulnerable |
| [ISM-V1-003](#ism-v1-003) | Frozen v1 prayer cache, retry, tomorrow and rollover | C17 | PEX | PEX | UNK | implemented but not fully verified |
| [ISM-V1-004](#ism-v1-004) | Frozen v1 weather current/forecast acquisition | C18 | PEX | PEX | UNK | implemented but not fully verified |
| [ISM-V1-005](#ism-v1-005) | Frozen v1 radar manifest, tile and freshness acquisition | C19 | PEX | IMS | UNK | still implicit or vulnerable |
| [ISM-V1-006](#ism-v1-006) | Frozen v1 modal editing, lookup, GPS and Reset | C20 | PEX | IMS | PEX | still implicit or vulnerable |
| [ISM-V1-007](#ism-v1-007) | Frozen v1 real/simulated clock anchor compatibility variant | C21 | PEX | PEX | UNK | implemented but not fully verified |
| [ISM-V1-008](#ism-v1-008) | Frozen v1 Moon texture readiness and pending render cache | C22 | PEX | IMS | UNK | still implicit or vulnerable |
| [ISM-V1-009](#ism-v1-009) | Frozen v1 synthetic star catalogue and projection cadence | C23 | PEX | IMS | UNK | still implicit or vulnerable |

### Installer workflows (`ISM-INST`)

| Registry ID | Name | Original ID | Doc | Impl | Verif | Historical disposition |
|---|---|---|---|---|---|---|
| [ISM-INST-001](#ism-inst-001-invocation-options-and-run-mode-preview-effect-boundary) | Invocation options and run mode (preview effect boundary) | C08 (part) | EIV | EEV | EIV | see CROSSWALK (C08–C12) |
| [ISM-INST-002](#ism-inst-002-discovery-knowledge-target-eligibility-and-selection) | Discovery knowledge, target eligibility and selection | C08 (part); CF10 | EIV | EEV | EIV | see CROSSWALK (C08–C12) |
| [ISM-INST-003](#ism-inst-003-staging-parent-trust-decision) | Staging-parent trust decision | C09 (part) | EIV | EEV | EIV | see CROSSWALK (C08–C12) |
| [ISM-INST-004](#ism-inst-004-private-staging-attempt-roots-identity-cleanup-interruption) | Private staging attempt (roots, identity, cleanup, interruption) | C09 (part); C11 (part) | EIV | EEV | EIV | see CROSSWALK (C08–C12) |
| [ISM-INST-005](#ism-inst-005-windows-native-helper-compile-and-load) | Windows native helper compile and load | C11 (part) | EIV | EEV | EIV | see CROSSWALK (C08–C12) |
| [ISM-INST-006](#ism-inst-006-artifact-admission-and-publication) | Artifact admission and publication | C10; C11 (part); C12 (part); CF01-CF03 | EIV | HRS | HRS | see CROSSWALK (C08–C12) |
| [ISM-INST-007](#ism-inst-007-manual-hand-off-and-retained-bundle) | Manual hand-off and retained bundle | C08 (part); C12 (part) | EIV | PEX | EIV | see CROSSWALK (C08–C12) |
| [ISM-INST-008](#ism-inst-008) | Release metadata and asset selection | new | EIV | PEX | EEV | new |

---

## Prayer, time and calendar (`ISM-PRAY`)

<a id="ism-pray-001"></a>
### ISM-PRAY-001 — Civil/simulation clock, timezone inverse, invalid-scene recovery, diagnostic clock control

Original audit: **N02** · Lane papers: [A](docs/audit/post-rlgwo/lanes/A-prayer-time.md) · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *still implicit or vulnerable*

- **Scope and decision.** One epoch for prayer, calendar, sky and Moon; decides live vs frozen vs advancing vs runtime-preview time.
- **Sources.** `src/native/index.html` `partsInTz` ~L935, `zoneDay` ~L971-991, `epochForTzTime` ~L992, `initSim` ~L999, `simNow` ~L1011, `simulationReady` ~L1020-1035, `window.SalahClock.set` ~L3766-3777 (generated `index.html` ~L4540, ~L7199)
- **State dimensions.** clock mode {live-wall, frozen explicit (`TIMESCALE=0`), advancing explicit, runtime preview `_clockPreview`}; anchor `(_simBase,_rafT0,_simTz)`; validity `(_simValid,_simInvalidTz)`; formatter caches; `_zoneDays` (≤4)
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | explicit mode, first call or `_simTz!==tz` | — | `initSim()` re-anchors to `simTime` in `tz`, or to `Date.now()` when no `simTime` |
  | gap/fold `simTime` | — | `_simValid=false`, sticky until `tz` changes; 8 layers hidden, "SIM unavailable" |
  | `SalahClock.set({rate,utcMs,live})` | validated | sets mode, anchors `_simTz=tz`, invalidates sky/preview, `maintainPrayerDay`, `render` |
  | `tz` written after a `SalahClock` preview | `_simTz!==tz` | preview `utcMs` replaced by wall now; `_clockPreview` stays true (PRA-F-14) — **removed by R002D on its branch**: `_anchorKind` ∈ {wall, fragment, control}; only fragment anchors re-anchor on a zone change |

- **Guards.** `Intl` formatter construction (throw → host-zone fallback in `partsInTz`); gap/fold detection in `epochForTzTime`; `SalahClock.set` validates rate/utcMs/live before mutating
- **Actors and ownership.** URL fragment (`simTime`, `timeScale`), `window.SalahClock` (diagnostics, `tools/cp9/*_check.py`), timezone writers (ISM-PRAY-009)
- **Effects.** every consumer's notion of now; deadline clocks use `_RAFNOW` (monotonic)
- **Invariants.** one epoch feeds prayer, calendar, sky and Moon; a gap/fold time is never shifted
- **Failure and recovery.** `partsInTz` silently falls back to the host zone when `Intl` throws (reachable with an invalid `tz`, PRA-F-02)
- **Invalid, duplicate, stale or concurrent risks.** stale preview anchor after zone adoption (PRA-F-14); silent host-zone fallback
- **Status evidence.** D: inline comments, issues 8 and 32 (no state contract) · I: mode flags explicit, re-anchor implicit · V: unit suites above; no negative control for preview survival
- **Work orders.** none after f71fef6c (R0008 issue 8, R0020 issue 32 closed before)
- **Accepted evidence.** r0020-clock 44/44, r0008-timezone 37/37 (lane A run)
- **Tests.** `tests/r0020-clock.cjs`, `tests/r0008-timezone.cjs`, `tests/r0007-countdown.cjs`
- **Observed facts.** Probe A P2 (re-run by the integrator): requested 2026-12-25T03:00Z, observed 2026-09-07T12:00Z after Tokyo adoption, `_clockPreview:true`
- **Hypotheses.** an advancing `timeScale` preview restarting from `simTime` on zone adoption is intended (comment ~L1010)
- **Unknowns.** cross-browser `Intl` historical offsets; cold `zoneDay` cost natively
- **Original catalogue contract** ([N02 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L864-L989); carried forward for reference, not re-derived):
  - States: live wall clock; frozen explicit local time; advancing explicit clock; runtime paused preview; invalid local-time projection; recovered after zone/anchor change; hidden dependent presentation
  - Transitions: fragment clock configuration → select wall/frozen/advancing origin; simulated wall time must have one exact inverse in its zone; timezone day profile → enumerate bounded UTC minutes → zero/multiple matches reject gaps/folds instead of choosing arbitrary UTC; simulationReady false → remember inline visibility and hide dependent layers/rows; valid recovery restores prior inline values; SalahClock.set validates supported finite UTC and nonnegative finite rate → explicit live/preview transition → invalidate real-sky/preview/native scene → refresh prayer/render and notify; return to live replaces preview weather through normal cache/admission
  - Invariants: One epoch feeds prayer, calendar, atmosphere and moon. Request deadlines use monotonic real time independently of timeScale. Ambiguous/nonexistent local clock times are unavailable, not silently moved. Clock control does not turn forecast data into a current observation.
  - Recovery: Invalid simulation is sticky for the same invalid zone until zone/anchor change. Rebase resets origins rather than accumulating hidden elapsed simulation. Profile cache evicts old entries at four. The public setter throws/rejects invalid input before changing state. Page teardown ends caches.
  - Original evidence: {'relevant_existing_files': ['tests/r0007-countdown.cjs', 'tests/r0008-timezone.cjs', 'tests/r0020-clock.cjs', 'tests/real-sky/native-rate-availability.test.mjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Intl behavior across all supported browsers/historical offset transitions was not exercised here. Cold profile cost needs browser timing if performance becomes a user-visible issue; no new defect asserted.'}
  - Original remaining risk: Intl behavior across all supported browsers/historical offset transitions was not exercised here. Cold profile cost needs browser timing if performance becomes a user-visible issue; no new defect asserted. Wall-clock rollback can reject weather freshness while weather/radar retry gates remain closed; exact-source gates were exercised under XF02, without native browser/provider qualification.
- **Findings.** [PRA-F-02](docs/audit/post-rlgwo/FINDINGS.md#pra-f-02), [PRA-F-14](docs/audit/post-rlgwo/FINDINGS.md#pra-f-14)
- **R002D anchor rows (issue 94), branch `claude/r002d-timezone-authority-20261112` (not merged; no independent review yet).** Documented: [R002D contract](docs/state-contracts/R002D.md) D.2. Enforced: `_anchorKind` is `wall` (FOLLOW_WALL_CLOCK), `fragment` (URL `simTime`/`timeScale`, zone-relative, re-anchors on zone settle, sticky invalidity) or `control` (`SalahClock.set`, absolute UTC, never re-anchored by a zone write; `_clockPreview` true exactly while `control`). Verified by: `tests/timezone-authority-state.test.cjs` D-07 (fragment positive control) and D-08/D-09 (frozen and advancing previews survive Tokyo adoption), mutant m2 killed; r0020-clock 44/44 and r0008-timezone 37/37 unchanged. Status accepted (R002D, issue 94; [R002D final certificate](https://github.com/theislampill/salah_widget/issues/94#issuecomment-6845125534); the branch above was merged as pull request 113): for the anchor rows only, D EIV / I EEV / V EEV (the certificate says these rows are proposed likewise to ISM-PRAY-009, whose V it states as EIV; the registry records this entry's more conservative V EEV). The machine-level codes of this entry are unchanged.

<a id="ism-pray-002"></a>
### ISM-PRAY-002 — Request ownership and bounded attempt leases (prayer, weather, radar slots)

Original audit: **N03** · Lane papers: [A](docs/audit/post-rlgwo/lanes/A-prayer-time.md) · Status D / I / V: **PEX / EEV / EEV** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Which in-flight operation may mutate prayer, weather or radar state.
- **Sources.** `src/native/index.html` `cacheKey`, `_requestSlots`, `beginRequest` ~L1067-1112 (gen ~L4602), `fetchTimings` ~L1128-1164, `prayerResultEligible` ~L1194-1197
- **State dimensions.** slot per kind {current, prefetch, weather, radar} = null | op; op `{generation, operationId, captured target, attempt}`; attempt `{attemptId, controller, deadlineAt, timer, cancel, expired}`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `beginRequest(kind)` | slot empty | claims slot |
  | attempt completion | op current, attempt identity exact, not expired, `_RAFNOW()<deadline` | eligible to adopt |
  | `beginRuntimeGeneration` | — | slots cleared, attempts aborted |
  | old `finally` | — | cannot release a successor's slot |

- **Guards.** generation, operation id and attempt id equality; 10 s deadline; 3 attempts, 900·n ms backoff
- **Actors and ownership.** `applyConfig` (generation), loaders, loop poll
- **Effects.** adoption or silent rejection of provider results
- **Invariants.** a late result never mutates a successor generation
- **Failure and recovery.** backoff `sleep` is not cancellable but rechecks eligibility (~L1136)
- **Invalid, duplicate, stale or concurrent risks.** none demonstrated
- **Status evidence.** D: comments + R0003 contract table row · I: explicit fences · V: unit and control suites; independent review per R0003 certificate (classification scope)
- **Work orders.** R000D (issue 13, merge 645b53cc) for weather/radar spacing only
- **Accepted evidence.** r0003-ownership 24/24, r0005-adoption 16/16, r0006-recovery 18/18, r0004-currentness-controls 3/3
- **Tests.** `tests/r0003-ownership.test.cjs`, `tests/r0005-adoption.cjs`, `tests/r0006-recovery.cjs`, `tests/r0004-currentness-controls.cjs`
- **Observed facts.** no defect found by lane A
- **Hypotheses.** none identified (lane A)
- **Unknowns.** native fetch abort and body-settlement timing
- **Original catalogue contract** ([N03 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L1012-L1094); carried forward for reference, not re-derived):
  - States: slot idle; operation owns slot; attempt active; response body pending; retry backoff; timed out/cancelled; stale generation/slot; completed/released
  - Transitions: beginRequest claims only the requested kind’s empty slot and captures generation/config identity; beginAttempt attaches one bounded deadline and AbortController; eligibility requires current operation, exact attempt identity and time before deadline; fetchTimings keeps one operation across at most three total attempts, including timezone-corrected day; failures back off, late body/fetch settlements cannot publish; wxFetchJson one-shot finish detaches timer/cancel and observes late settlements; generation reset clears slots before cancelling old work; finishRequest only releases its own slot
  - Invariants: Cancellation and publication eligibility are separate. Same target after A→B→A is a different generation. An old finally cannot clear a replacement operation. Parsing/admission time counts toward deadline. Weather, radar and prayer do not share one global busy flag.
  - Recovery: Deadline rejects/aborts once; stale fulfilment/rejection is contained. Retry backoff sleep is not physically cancelled but rechecks eligibility before dispatch. Owner-only finally releases busy/current slots. Generation change resets stale cooldown/busy state.
  - Original evidence: {'relevant_existing_files': ['tests/r0003-ownership.test.cjs', 'tests/r0004-currentness-controls.test.cjs', 'tests/r0005-adoption.test.cjs', 'tests/r001f-deadline.cjs', 'tests/r000d-weather.test.cjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Native networking abort behavior and exact timing are not proved by VM doubles. Parent is classifying stale extraction failures in historical scripts. No new lease defect found.'}
  - Original remaining risk: Native networking abort behavior and exact timing are not proved by VM doubles. Parent is classifying stale extraction failures in historical scripts. No new lease defect found.

<a id="ism-pray-003"></a>
### ISM-PRAY-003 — Current prayer acquisition, admission/cache and adopted-zone reconciliation

Original audit: **N04** · Lane papers: [A](docs/audit/post-rlgwo/lanes/A-prayer-time.md) · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *still implicit or vulnerable*

- **Scope and decision.** Whether a prayer record becomes current for the requested civil day and zone.
- **Sources.** `src/native/index.html` `admitPrayerRecord` ~L1048-1066, `readPrayerCache`/`saveCache` ~L1114-1127, `prayerCivilDay` ~L1170-1176, `prayerRecordReady` ~L1184-1193, `adoptPrayerBundle` ~L1200-1223, `loadPrayerData` ~L3669-3708 (gen ~L7102)
- **State dimensions.** no current | cache candidate | cache current | network candidate | zone adopted / day re-derived | one corrected-day request | current admitted | unavailable | superseded
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | cache hit | `requestEligible` | `tz=cached.timezone` before the day filter (~L3676) |
  | network result | `prayerResultEligible` | `tz=data.meta.timezone` (~L3691, ~L3697) |
  | day differs after adoption | — | one corrected request within the same 3-attempt budget |
  | `prayerCivilDay()` returns null | invalid live `tz` | request `/timings/null`; every response rejected; never retried (PRA-F-02) — **removed by R002D on its branch**: the hint is admitted before binding, and no request is issued for an unresolved day |

- **Guards.** strict clocks, exact Gregorian date, valid IANA `meta.timezone`, malformed AH → `hijri:null`
- **Actors and ownership.** boot, `applyConfig`, `maintainPrayerDay`
- **Effects.** `today`, `tomorrow`, `tz`, cache envelope per `cacheKey`
- **Invariants.** no wrong-day, wrong-zone or old-generation record becomes current
- **Failure and recovery.** invalid hint zone: permanent "Prayer times unavailable" (truthful, but unrecoverable)
- **Invalid, duplicate, stale or concurrent risks.** `tz` written before the record is current (ISM-PRAY-009); one-day cache per key
- **Status evidence.** D: comments; issues 2, 4, 5 · I: admission explicit, zone adoption implicit · V: unit suites; no invalid-hint test
- **Work orders.** none after f71fef6c (R0002, R0004, R0005 before)
- **Accepted evidence.** r0002-admission 62/62, r0004-boot-day 8/8, r0005-day-return 6/6, hotfix-prayer-weather 21/21
- **Tests.** `tests/r0002-admission.cjs`, `tests/r0004-boot-day.cjs`, `tests/r0005-day-return.cjs`, `tests/hotfix-prayer-weather.test.cjs`
- **Observed facts.** Probe A P1 (re-run): 3 requests to `/v1/timings/null`; `today=null`, `tz="Bogus/Zone"` after 180 simulated seconds; probe G `tz-hint-probe` independently gives `prayerCivilDay=null` for `Asia/Riyad`
- **Unknowns.** provider response to `timings/null` (not contacted); whether builder/settings can emit an invalid zone (the builder never emits `tz`, ISM-CFG-007)
- **Original catalogue contract** ([N04 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L990-L1127); carried forward for reference, not re-derived):
  - States: no admitted current record; cache candidate; cache usable for current civil day; network candidate; timezone adopted/day unresolved; one corrected-day request; current admitted; unavailable/offline; superseded
  - Transitions: network/cache candidate → strict six clocks, optional Sunset, exact Gregorian date and valid IANA zone admission; malformed optional Hijri becomes unavailable; load selected cache only → validate each record, adopt known zone, recompute requested local day and render usable data; network response is eligible → adopt metadata zone → recompute day from simNow in that zone; if different, request corrected day once within original three-attempt budget; eligible exact current day → publish today/generation/date, reset matching cooldown, save admitted data and invalidate dependent geometry; failure retains only a still-current valid record
  - Invariants: No malformed, wrong-day, wrong-zone or old-generation record is current. Equal/reordered finite clocks remain admissible. Cache hydration never bypasses the same admission. An AH failure cannot poison valid prayer times or manufacture a date. Cache namespace remains the user’s selected configuration key.
  - Recovery: Network retries/deadlines use N03. Cache parse/storage exceptions are caught. A still-usable cache can continue across network failure; stale current data is withdrawn by N05. Reconciliation does not loop unboundedly across provider zones. WeakMap entries follow record lifetime.
  - Original evidence: {'relevant_existing_files': ['tests/r0002-admission.test.cjs', 'tests/r0005-adoption.test.cjs', 'tests/r0005-day-return.test.cjs', 'tests/r0004-boot-day.test.cjs', 'tests/hotfix-prayer-weather.test.cjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Provider coverage/reality is not established by admitted synthetic payloads. Native persistence and quota behavior were not exercised. Immutability is conventional rather than enforced by freezing.'}
  - Original remaining risk: Provider coverage/reality is not established by admitted synthetic payloads. Native persistence and quota behavior were not exercised. Immutability is conventional rather than enforced by freezing.
- **Findings.** [PRA-F-02](docs/audit/post-rlgwo/FINDINGS.md#pra-f-02)
- **R002D zone/hint and unresolved-day rows (issue 94), branch `claude/r002d-timezone-authority-20261112` (not merged; no independent review yet).** Documented: [R002D contract](docs/state-contracts/R002D.md). Enforced: hint admission (W1/W1b/`normalize`), the shared predicate in `admitPrayerRecord` (unchanged rule; r0002-admission unchanged), and the unresolved-day guard in `fetchTimings` (throws before any slot) and `beginPrayerRequest` (no owner/cooldown). Verified by: D-01 (`Bogus/Zone`, `Asia/Riyad`, `+03:00`, `""` on the config.js and legacy paths: real `DD-MM-YYYY` requests, Riyadh adopted, `today` loaded within the corrected-day budget), D-04 (forced null day: 0 requests, retry once resolved), D-05 (valid-hint cache keys and request sequences equal main), mutants m3/m4/m5 killed. Status accepted (R002D, issue 94; [R002D final certificate](https://github.com/theislampill/salah_widget/issues/94#issuecomment-6845125534); the branch above was merged as pull request 113): for the zone, hint and unresolved-day rows only, D EIV / I EEV / V EEV (the certificate says these rows are proposed likewise to ISM-PRAY-009, whose V it states as EIV; the registry records this entry's more conservative V EEV). The machine-level codes of this entry are unchanged.

<a id="ism-pray-004"></a>
### ISM-PRAY-004 — Prayer day rollover, next-day prefetch, cooldown and stale state

Original audit: **N05** · Lane papers: [A](docs/audit/post-rlgwo/lanes/A-prayer-time.md) · Status D / I / V: **EIV / PEX / EEV** · Historical disposition: *still implicit or vulnerable*

- **Scope and decision.** Promotion of tomorrow at civil midnight, recovery of a missing current day, next-day prefetch.
- **Sources.** `src/native/index.html` `_prayerCooldown` ~L1166, `prayerNextDay` ~L1177, `beginPrayerRequest`…`maintainPrayerDay` ~L1224-1260, state ~L2271-2274
- **State dimensions.** current region {ready, stale, absent} × recovery {idle, owned, cooldown(day,nextTry)}; prefetch region {idle, owned, cooldown, tomorrow-ready}; mirror flags `fetchingTomorrow`, `_rolloverBusy`, `_rolloverNextTry` (read only by `qaState`)
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | visible frame / render | exact `tomorrow` | promote; else adopt exact cache |
  | not ready, slot free | 60 s cooldown per day elapsed | start `loadPrayerData` |
  | `render()` | — | `prefetchPrayerDay` |

- **Guards.** civil-day equality, slot ownership, 60 s cooldown
- **Actors and ownership.** loop (`maintainPrayerDay`), `render`
- **Effects.** `today`, `tomorrow`, `_prayerStale`
- **Invariants.** civil midnight is an ownership event; a next-day record cannot change the present zone
- **Failure and recovery.** recovery retried after a 60 s cooldown per civil day; a prefetch failure leaves `tomorrow` absent and is retried on later renders
- **Invalid, duplicate, stale or concurrent risks.** speculative endless 60 s retry if the provider zone of a prefetch differs from `tz`
- **Status evidence.** D: comments · I: parallel regions encoded by slots plus mirror flags · V: unit recovery cases
- **Work orders.** none after f71fef6c
- **Accepted evidence.** r0005-day-return, r0006-recovery, prayer-next-event-state recovery cases
- **Tests.** `tests/r0005-day-return.cjs`, `tests/r0006-recovery.cjs`, `tests/prayer-next-event-state.test.cjs`
- **Observed facts.** Probe A P5: stale record → `model()===null`, `.c[data-stale]` stays `""`; the only writer (~L3518) is on the model branch (PRA-F-21)
- **Hypotheses.** prefetch zone mismatch retried for the page lifetime
- **Unknowns.** native multi-day clock jumps
- **Original catalogue contract** ([N05 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L1128-L1205); carried forward for reference, not re-derived):
  - States: today current, tomorrow absent; next-day prefetch active; tomorrow admitted; civil day changed; promoted next day; recovery pending; cooldown after failure; no current data; stale asynchronous response
  - Transitions: maintenance recomputes civil day every loop; current record already matches → preserve it; day changes → promote exact admitted tomorrow or hydrate exact cache; otherwise mark stale/withdraw current consumers and start bounded current recovery; prefetch starts only for exact next day and only when no owned prefetch/cooldown blocks it; prefetch settlement is classified against current civil day again: formerly tomorrow may now become current; next-day zone mismatch cannot rebind current zone; failed per-day recovery → 60s monotonic cooldown; success resets relevant cooldown and requests next future day when needed
  - Invariants: Civil midnight is an ownership event, not just a label change. A late prefetch can promote only if its date/zone is current at settlement. A next-day record cannot change present timezone. Concurrent current/prefetch completions cannot overwrite a ready current record arbitrarily.
  - Recovery: No data → truthful unavailable rows and independent weather/celestial rendering. Failed recovery retries after cooldown, not every frame. Generation invalidation cancels both kinds. Exact date helpers handle month/year rollovers.
  - Original evidence: {'relevant_existing_files': ['tests/r0004-boot-day.test.cjs', 'tests/r0005-day-return.test.cjs', 'tests/r0006-recovery.test.cjs', 'tests/r0003-ownership.test.cjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Targeted NF02 uses model-unavailable as a controlled boundary; a full native midnight/offline reproduction remains an acceptance case. Clock jumps across multiple days depend on the same exact-day checks; no new day-owner defect found.'}
  - Original remaining risk: Targeted NF02 uses model-unavailable as a controlled boundary; a full native midnight/offline reproduction remains an acceptance case. Clock jumps across multiple days depend on the same exact-day checks; no new day-owner defect found.
- **Findings.** [PRA-F-21](docs/audit/post-rlgwo/FINDINGS.md#pra-f-21)
- **R002D `!day` early-return row (issue 94), branch `claude/r002d-timezone-authority-20261112` (not merged; no independent review yet).** `maintainPrayerDay` still returns on an unresolved day (codes unchanged). Recovery is now explicit ([R002D](docs/state-contracts/R002D.md) D.1-10): a rejected hint can no longer produce an unresolved day; for any other cause no request is issued and no owner/cooldown is created, and the next maintenance opportunity after the day resolves starts `loadPrayerData` (D-04). The speculative prefetch-zone retry hypothesis above is unchanged and not remediated.
- **R002E rollover/prefetch/stale contract (issue 95), branch `claude/r002e-prayer-presentation-20261113` (not merged; no independent review yet).** Documented: [R002E contract](docs/state-contracts/R002E.md) §1.1 (regions, events, guards, effects; invariants I-S1 and I-S2). Enforced in code: behaviour unchanged; the mirror flags are kept (gate G-E2 option b). Verified by `tests/prayer-presentation-residuals.test.cjs`: E-04 mirrors equal `_requestSlots`/`_prayerCooldown.current` after 15 events (mutant m1 killed); E-02 stale ⇒ no model holds over 9 clock/seek/adoption/apply/zone sequences; the one exception is pinned. Corrected (PRA-F-21, amendment R002E-A2): the stale marker is **reachable in one clock-step-back interleaving; retained** — a backward wall step across civil midnight between `maintainPrayerDay` and `render` in one frame publishes the model with `data-stale="prayer"` for that frame; the next frame clears it. G-E1 is resolved by retention (rule and writer unchanged). Unresolved: the prefetch-zone retry hypothesis is unchanged.
- **Status accepted (R002E, issue 95).** D / I / V **EIV / PEX / EEV**, per the [R002E final certificate](https://github.com/theislampill/salah_widget/issues/95#issuecomment-6861511641): contract documented and matching the code; slots and cooldowns are centralised; the mirrors are consistent by test, not by construction, and the stale marker's one-frame reachability is documented and retained; V by unit tests plus mutation control.

<a id="ism-pray-005"></a>
### ISM-PRAY-005 — Prayer model, explicit next-event selection, countdown and DOM publication

Original audit: **N06** · Lane papers: [A](docs/audit/post-rlgwo/lanes/A-prayer-time.md) · Status D / I / V: **EIV / HRS / HRS** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** One target drives countdown, row highlight, arc marker and receipt.
- **Sources.** `src/native/index.html` `prayerDayFields` ~L2286, `prayerEventCandidates` ~L2294-2319, `selectPrayerEvent` ~L2320-2351 (gen ~L5752), `model` ~L2352-2394, `drawArc` ~L2397-2500, `render` ~L3482-3529; contract `docs/state-contracts/R0007.md`
- **State dimensions.** selection {current-record-unavailable, same-day-target, next-day-target, next-day-required, endpoint-unresolved}; progress kind {wall-interval, decorative-*}
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | captured `nowEpoch`, eligible day | — | earliest strictly future unique epoch, then declared rank |
  | needs successor | matching civil successor only | `next-day-target` or `next-day-required` |
  | gap/fold/unsupported candidate that could precede | — | precision blocked (bounds only) |

- **Guards.** date, zone and generation of the current record
- **Actors and ownership.** `render`
- **Effects.** `.nt`, `.cn`, rows, arc, receipt
- **Invariants.** without a target, `.nt`="—" and "Countdown unavailable"; receipt copies the model instant
- **Failure and recovery.** no target → explicit unavailable output
- **Invalid, duplicate, stale or concurrent risks.** `drawArc` reads method parameters from global `today`, not the selected target (~L2476; speculative, minor); `warmEnd`/`needTomorrow` unused
- **Status evidence.** D: state contract R0007 + acceptance ledger · I: NF01 hard-coded Fajr removed · V: before/after (NF01 probe at f71fef6c vs P3) + mutants; hosted run 42953929662 FAILURE/PARTIAL
- **Work orders.** R0007 (issue 7, merge dbf3370f, PR 73)
- **Accepted evidence.** prayer-next-event-state 44/44 incl. ES07 `hardcoded-fajr`/`name-order` mutants (test L232); probe A P3; R0007 independent source review
- **Tests.** `tests/prayer-next-event-state.test.cjs`, `tests/r0018-prayer-row-status.cjs`, `tests/r000a-markers.cjs`
- **Observed facts.** P3 at 23:00 UTC: reordered Isha 00:31 → `next-day-target`, 91 min; control Fajr 360 min
- **Unknowns.** native pixel acceptance on Windows; real provider reordering incidence
- **Original catalogue contract** ([N06 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L2213-L2265); carried forward for reference, not re-derived):
  - States: current timetable absent; current timetable accepted but next exact epoch unavailable; countdown available; next event within today; after last current-day waypoint; Sunrise → Forenoon derived interval; withdrawn; last-render receipt published
  - Transitions: valid current day/zone/generation → sort six events by clock minutes → choose first later event; after today’s last event → validate tomorrow’s date but unconditionally choose Fajr; exact unique local inverse supplies nextEpoch; nextEpoch absent/nonfuture → Countdown unavailable; valid epoch → UTC-based remaining time and wall-cycle progress; render unavailable → clear name/next/arc/rows/bar and receipt; render valid → update texts/row classes/theme and capture actual consumed timetable/epoch/generation; first progress hydration temporarily disables width transition; subsequent progress transitions remain under CSS motion/fast policy
  - Invariants: Displayed next event should be the chronological first accepted future event, including across midnight. Countdown uses actual target UTC rather than nominal wall-clock difference. A receipt must describe the frame consumed, not a later recomputation.
  - Recovery: Next-day missing or DST ambiguous → no fabricated countdown. Current data invalid → complete withdrawal. Recovery on next admitted record invalidates render. No independent timer; N19 drives publication.
  - Original evidence: {'relevant_existing_files': ['tests/r0002-admission.test.cjs', 'tests/r0007-countdown.cjs', 'tests/r0018-prayer-row-status.test.cjs', 'tests/r000a-markers.test.cjs', 'tests/real-sky/native-prayer-arc-samples.test.cjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'New local proof: evidence/probes/native/join-probes.cjs → NF01. Native visual/semantic acceptance after a future fix remains required. Timeline progress uses a wall cycle even when next epoch is unavailable; no separate defect is asserted without a stricter presentation contract.'}
  - Original remaining risk: New local proof: evidence/probes/native/join-probes.cjs → NF01. Native visual/semantic acceptance after a future fix remains required. Timeline progress uses a wall cycle even when next epoch is unavailable; no separate defect is asserted without a stricter presentation contract.
- **Findings.** [PRA-F-21](docs/audit/post-rlgwo/FINDINGS.md#pra-f-21), [PRA-F-35](docs/audit/post-rlgwo/FINDINGS.md#pra-f-35)
- **R0028 (issue 89).** `r0022-baseline-balance` London case repaired by a lawful next-civil-date successor; R0007's `next-day-required` rule is confirmed as accepted behaviour, not a regression. The accepted R0007 test `test_effect_request_selects_the_fixed_font_ingress_pair` failed against the later committed request; R0028 slice 3 (amendment R0028-A1) re-points it to the frozen accepted font-ingress request, and it passes (ledger R28-L11 removed).
- **R002C prayer-stage ordering (issue 93), branch `claude/r002c-prayer-isolation-20261113` (not merged; no independent review yet).** Documented: [R002C contract](docs/state-contracts/R002C.md) §1.2 (P-1..P-3; the R0007 contract is preserved unchanged). Enforced: `render` runs the prayer stage (`model`, `prefetchPrayerDay`, `.cn/.nt/.left`, bar, arc, `fitCn`, rows, `renderCalendarDates`, `data-stale`; or the withdrawal and calendar) before every optional stage; a prayer-stage failure records `prayer`, sets `_lastRender=null`, publishes the existing withdrawal and runs only the no-timetable optional stages (never `applyTheme`); the receipt is written in `finally` after the theme, with `fx` null when the theme failed. Verified by: `tests/render-liveness-containment.test.cjs` R2C-01, R2C-05, R2C-08 (RED on 5542ef4e, GREEN here), mutants m1, m4, m7a-c killed; prayer-next-event-state and r0007-countdown unchanged. Status accepted (R002C, issue 93; [R002C final certificate](https://github.com/theislampill/salah_widget/issues/93#issuecomment-6859282902); pull request 116): codes unchanged.
- **R002E model fields (issue 95), branch `claude/r002e-prayer-presentation-20261113` (not merged; no independent review yet).** `warmEnd` and `needTomorrow` have no product reader and are kept as instrument seams (R0007 ES07 `independent-label` mutant; `tests/r0002-harness.cjs`), recorded in [R0007](docs/state-contracts/R0007.md) and asserted by E-06 of `tests/prayer-presentation-residuals.test.cjs`. No status change proposed (field documentation only).
- **Accepted scope (R0028, issue 89, 2026-12-02).** D / I / V **EIV / HRS / HRS**. [R0028 G-04](https://github.com/theislampill/salah_widget/blob/81ad3fbbc1e6159aaba1d581e2c7872be19c29db/docs/state-contracts/R0028.md#L263-L275) records the lawful London next civil date and displaced-horizon negative. R0028-A1's frozen R0007 font-ingress fixture and the five scoped reused cells retain their accepted bounds and the original [FAILURE/PARTIAL run](https://github.com/theislampill/salah_widget/actions/runs/42953929662). See the [bounded FINAL](https://github.com/theislampill/salah_widget/issues/89#issuecomment-7350017954).

<a id="ism-pray-006"></a>

- **PROPOSED (R0028 offline closure, 2026-12-01).** Retain EIV/HRS/HRS. The lawful London successor and frozen R0007 request remain the narrow accepted instrument repairs; this continuation changes no prayer selector. Final source-bound evidence and record application remain pending. See [R0028 section 17](docs/state-contracts/R0028.md#17-offline-closure-continuation-2026-12-01-proposed-policy-interpretations).

### ISM-PRAY-006 — Calendar publication, Hijri provenance/rollover and date disclosure

Original audit: **N07** · Lane papers: [A](docs/audit/post-rlgwo/lanes/A-prayer-time.md) · Status D / I / V: **PEX / IMS / PEX** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Which Gregorian/Hijri dates the footer shows and when AH advances at Maghrib.
- **Sources.** `src/native/index.html` `calendarFields` ~L830-850, `selectCalendarDisplay` ~L854-917 (gen ~L4390), `renderCalendarDates`
- **State dimensions.** unavailable | before Maghrib | after Maghrib with next AH | after Maghrib, next unavailable | preview day; dialog {closed, open}; initiator focus
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | current context | loaded day = requested day and zone = `tz` | current AH |
  | after Maghrib | admitted matching `tomorrow` | next AH; never arithmetic roll-forward |

- **Guards.** current-context match
- **Actors and ownership.** `render`
- **Effects.** footer dates, disclosure dialog
- **Invariants.** old AH is never relabelled current
- **Failure and recovery.** no successor AH → "Sunset date update unavailable"; no current context → unavailable dates; no arithmetic roll-forward
- **Invalid, duplicate, stale or concurrent risks.** no-model branch now also runs `withdrawWeatherEffects` → `paintLunarOptic` (L3491 → L2727 → L3007), which the date harness stub cannot satisfy
- **Status evidence.** D: comments; issues 1, 9, 25 · I: derived projection plus one-value receipt · V: unit; 3 cases red at baseline (PRA-F-06)
- **Work orders.** R0007 (year padding, font variables)
- **Accepted evidence.** date harnesses r0001/r0009/r0019 each 1 case red since the R000B merge da126880
- **Tests.** `tests/r0001-date-sinks.cjs`, `tests/r0009-date-selection.cjs`, `tests/r0019-date-disclosure.cjs`
- **Observed facts.** integrator run: failing cases "missing dates expose explicit successor unavailable output", "wrong current context withholds the model…", "missing invalid and no-model values clear previously hidden full dates", all `el.style.getPropertyValue is not a function`
- **Hypotheses.** none identified (lane A)
- **Unknowns.** native modal focus and footer pixels
- **Original catalogue contract** ([N07 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L768-L862); carried forward for reference, not re-derived):
  - States: date unavailable; pre-Maghrib current AH; post-Maghrib next AH admitted; post-Maghrib next AH unavailable; optional tomorrow preview; disclosure closed/open
  - Transitions: exact current Gregorian day/zone is admitted → compute summary; no accepted record → unavailable; Maghrib boundary → use only explicitly admitted next civil day’s Hijri fields; missing next AH stays unavailable, never incremented arithmetically; render → escape provider text and update visible/accessible summaries plus _lastDateTruth; one-time binding → either date trigger opens native modal and retains initiator; close button/native Escape → close event restores connected initiator focus and clears reference
  - Invariants: Gregorian/Hijri domains validate separately. A prayer record’s date and zone own calendar publication. No guessed Hijri roll-forward. DOM receipt describes actual displayed choice. Focus restoration cannot target a detached initiator.
  - Recovery: Missing/malformed optional Hijri is explicitly unavailable while prayer remains usable. Subsequent admitted next record or clock transition recovers date. Dialog state follows native close events; listener binding is idempotent. No independent fetch/timeout.
  - Original evidence: {'relevant_existing_files': ['tests/r0009-date-selection.cjs', 'tests/r0019-date-disclosure.cjs', 'tests/r0001-date-sinks.cjs', 'tests/r0002-admission.test.cjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Historical date/disclosure test extraction currently has parent-adjudicated failures. Source inspection is not native modal focus, viewport or footer-pixel acceptance; no new calendar defect asserted.'}
  - Original remaining risk: Historical date/disclosure test extraction currently has parent-adjudicated failures. Source inspection is not native modal focus, viewport or footer-pixel acceptance; no new calendar defect asserted.
- **Findings.** [PRA-F-06](docs/audit/post-rlgwo/FINDINGS.md#pra-f-06)
- **R0028 (issue 89).** The "3 cases red at baseline" were a harness gap (both date doubles lacked `style.getPropertyValue`), repaired in `tests/r0009-calendar-harness.cjs` and `tests/r0001-date-sinks.cjs`: r0001 13/0, r0009 22/0, r0019 16/0, `r0009-date-mutations` 10/10. G-03(b): a wrong `visibility` read-back changes no calendar-harness assertion, so these harnesses do not observe the lunar-optic visibility read (recorded residual in R0028.md).
- **R002C ordering only (issue 93), branch `claude/r002c-prayer-isolation-20261113` (not merged; no independent review yet).** The no-model and sim-invalid calendar writes now precede every optional stage; calendar selection logic is untouched. Retain reason: ordering only. Trigger: any change to calendar selection reopens ISM-PRAY-006. Interaction with R0028: with R0028's repaired doubles the date harnesses pass on main without R002C (r0001 13/0, r0009 22/0, r0019 16/0) and pass unchanged on this branch; on the pre-R0028 double they also passed here, but only because the calendar write moved ahead of the faulting optic stage (see [R002C](docs/state-contracts/R002C.md) §9). Codes unchanged.
- **Accepted scope (R0028, issue 89, 2026-12-02).** D / I / V **PEX / IMS / PEX**. Retain the original three RED fixtures. The repaired date sinks, selection and disclosure observed 13/0, 22/0 and 16/0. P1 A requires a healthy no-contained-fault observation and individually removed-method negatives at the weather-withdrawal stage. The visibility-observation residual and the independent native focus/footer scope still apply. See [R0028 §17.2](docs/state-contracts/R0028.md#172-g-03-actual-contained-fault-discrimination) and the [bounded FINAL](https://github.com/theislampill/salah_widget/issues/89#issuecomment-7350017954).

<a id="ism-pray-007"></a>

- **PROPOSED (R0028 G-03, 2026-12-01).** Retain PEX/IMS/PEX. Both date paths now observe the structured contained-fault receipt; real removed-method controls reject the named weather-withdrawal fault. Wrong-visibility read experiments retain the ledger-free lunar-optic oracle gap. P1 is proposed and neither the narrow harness repair nor its Linux controls promote whole calendar verification. See [R0028 section 17.2](docs/state-contracts/R0028.md#172-g-03-actual-contained-fault-discrimination).

### ISM-PRAY-007 — Countdown font readiness, rail sampling and geometry-fit cache

Original audit: **N18** · Lane papers: [A](docs/audit/post-rlgwo/lanes/A-prayer-time.md) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *partly resolved*

- **Scope and decision.** When the countdown text is re-measured and fitted to the arc rail.
- **Sources.** `src/native/index.html` `_cnFit`, `cnFontChanged`, `cnFontSignature` ~L3374-3402, `fitCn` ~L3403-3447 (gen ~L6836)
- **State dimensions.** fit key `currentKey|round(sunrise)|round(sunset)|faceStatusSignature`; `fitCn._arcSamples` keyed by rail `d`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | relevant face settles | — | `_cnFit=""`, dirty |
  | equal key | — | early return |
  | new key | — | measure and fit |

- **Guards.** key equality
- **Actors and ownership.** `render`, FontFaceSet listeners
- **Effects.** countdown font size/position
- **Invariants.** fit invalidated on web-font application
- **Failure and recovery.** a face that fails to load still settles and invalidates the fit (font gate fails closed)
- **Invalid, duplicate, stale or concurrent risks.** key omits rail `d`, noon and declination; `resetForNewLocation` does not clear `_cnFit` (PRA-F-23)
- **Status evidence.** D: comments + R0007 font section · I: implicit cache · V: font-gate tests only; no fit-key test
- **Work orders.** R0007 font gate (58fc4afc, ec69edf8)
- **Accepted evidence.** r0007-font-gate 5/5, r0007-font-use 3/3, r0007-async-observation 5/5, r0007-recovery-precondition 21/21
- **Tests.** `tests/r0007-font-*.cjs`
- **Observed facts.** key at ~L3407
- **Hypotheses.** NH01 reuse of a prior fit after a broad location change
- **Unknowns.** visual magnitude
- **Original catalogue contract** ([N18 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L3144-L3216); carried forward for reference, not re-derived):
  - States: fallback font registered/unregistered; relevant font loading; font loaded/failed; fit invalidated/dirty; rail measured; fit cached; fit dependency not available
  - Transitions: FontFaceSet loading/change events inspect actual Fraunces/Inter faces; per-face promise success or failure clears fit key and marks render dirty, even for a frozen preview; fit builds key from current prayer, rounded sunrise/sunset and actual face signature; unchanged key returns cached geometry; new key measures text and arc geometry, samples/caches the current path by exact d, transforms samples into current coordinates and chooses a bounded fit; missing required DOM returns without inventing a successful fit
  - Invariants: An absent font family cannot be treated as loaded solely because FontFaceSet.check returnedtrue. Settling one relevant face can wake fitting without waiting for every unrelated face. Arc-sampling cache corresponds to exact path text.
  - Recovery: Relevant face load success/failure invalidates cache and schedules a redraw; failures retain usable fallback font. WeakMap does not keep detached FontFace objects alive. Cached canvas/path are single-instance/page-lifetime. No explicit ResizeObserver is needed for the fixed native card contract; arbitrary embedding transforms are a verification gap.
  - Original evidence: {'relevant_existing_files': ['tests/r0022-paint-cost.test.mjs', 'tests/real-sky/native-startup-critical-path.test.mjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Real FontFace arrival/failure, exact text/rail geometry and possible equal-key/different-path collision need native metrics/pixels. No speculative fix is authorized.'}
  - Original remaining risk: Real FontFace arrival/failure, exact text/rail geometry and possible equal-key/different-path collision need native metrics/pixels. No speculative fix is authorized.
- **Findings.** [PRA-F-23](docs/audit/post-rlgwo/FINDINGS.md#pra-f-23)
- **R002E fit key (issue 95), branch `claude/r002e-prayer-presentation-20261113` (not merged; no independent review yet).** Stage 1 native discriminator (`tools/qa/r002e_fit_discriminator.cjs`, Chromium/Firefox/WebKit, fixture records, all requests stubbed) established a visible stale fit at R002C `e1839a45`: Pisa → Trondheim on 25-09-2026 (equal rounded sunrise/sunset) left `.cn` at 19.8 px where a fresh load fits 19.4–19.5 px, crops differing on all three engines; Sendai → Iwaki differed on Chromium. Enforced in code: the key now also carries `noon`, the model declination and the runtime generation (a broad location change — the only way latitude changes — starts a new generation); the font gate and exact-`d` sample cache are unchanged. Verified: candidate 18/18 cells warm = fresh with 0 differing crop pixels; VM row E-03 (RED at `e1839a45`), mutants m2/m3 killed. Documented: [R002E](docs/state-contracts/R002E.md) §1.3, §2; DESIGN "Countdown name fit". Deviation: `resetForNewLocation` does not clear `_cnFit` (the generation component covers every broad change). Unresolved: arbitrary embedding transforms (no ResizeObserver), unchanged.
- **Status accepted (R002E, issue 95).** D / I / V **EIV / EEV / EEV**, per the [R002E final certificate](https://github.com/theislampill/salah_widget/issues/95#issuecomment-6861511641) (V stays EEV, as the certificate states).

<a id="ism-pray-008"></a>
### ISM-PRAY-008 — Optional web-typography activation gate

Original audit: **new (NEW-A-01)** · Lane papers: [A](docs/audit/post-rlgwo/lanes/A-prayer-time.md) · Status D / I / V: **EIV / EEV / EIV** · Historical disposition: *new*

- **Scope and decision.** Whether web fonts are applied; never blocks prayer or sky.
- **Sources.** `src/native/index.html` `#webfont-css` ~L7-26, `WEBFONT_FACES`, `requestWebfonts` ~L3340-3368; `docs/state-contracts/R0007.md` ~L208-238
- **State dimensions.** not-requested → requested-pending → applied (`html.webfonts`) | failed-closed (no retry)
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | stylesheet `media=="all"` | — | `fonts.load` for 3 faces |
  | all sets non-empty | — | class added + `cnFontChanged` |
  | rejected/empty | — | no effect, one-shot |

- **Guards.** one-shot flag
- **Actors and ownership.** link load hook
- **Effects.** typography
- **Invariants.** never blocks prayer or sky
- **Failure and recovery.** fail closed to fallback fonts
- **Invalid, duplicate, stale or concurrent risks.** on-demand non-Latin subsets can blank briefly (disclosed R0007 ~L238)
- **Status evidence.** D: R0007 contract · I: explicit one-shot · V: unit + one hosted cohort
- **Work orders.** R0007 (issue 7)
- **Accepted evidence.** r0007-font-gate 5/5, r0007-font-use 3/3; hosted Firefox cohort 0 text-loss frames in 20 cells (one run)
- **Tests.** `tests/r0007-font-gate.cjs`, `tests/r0007-font-use.cjs`
- **Observed facts.** one-shot: a rejected or empty load is never retried for the page lifetime (lane A)
- **Hypotheses.** none identified (lane A)
- **Unknowns.** stylesheet that never loads stays not-requested

<a id="ism-pray-009"></a>
### ISM-PRAY-009 — Live timezone authority `tz` (multi-writer) and its consumer fan-out

Original audit: **new (NEW-A-03; reader list extended by the second omission pass, OM-01)** · Lane papers: [A](docs/audit/post-rlgwo/lanes/A-prayer-time.md), [G](docs/audit/post-rlgwo/lanes/G-omission-pass.md) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *new*

Status accepted (R002D, issue 94): D / I / V **EIV / EEV / EEV**, per the [R002D final certificate](https://github.com/theislampill/salah_widget/issues/94#issuecomment-6845125534) for D and I. The certificate's Limits bullet proposes V EIV; this entry's own proposed line was V EEV (EIV only after independent review and native evidence), and the registry records the more conservative EEV. The certificate bounds the native evidence to one site and one instant and records the visual effect of the removed second scene as unobserved.

- **Scope and decision.** Which zone is current: config hint → provider-adopted → current-record zone.
- **Sources.** writers `src/native/index.html` `bindConfig` ~L686, `loadPrayerData` ~L3676/3691/3697, `adoptPrayerBundle` ~L1213; readers `partsInTz` ~L937, `prayerCivilDay` ~L1170, `simNow` ~L1014, `beginRequest` ~L1076, `selectPrayerEvent` ~L2324, `selectCalendarDisplay` ~L865, `prayerRecordReady` ~L1185, weather `requestZone`, and (added by OM-01) `skySceneIdentity` ~L2219, `moonGeometryObservation` ~L2031, `weatherInformation` ~L1749, `SalahMoonHost.capture` ~L4171, `real-sky/native-host-hooks.js` ~L42, `real-sky/native-first-paint.mjs` ~L18 (hint copy)
- **State dimensions.** hint (config, default `America/New_York` when absent) | provider-adopted | current-record zone; `_cacheTz` frozen separately
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | any write that changes `tz` | none on the hint | re-keys formatter caches; re-anchors explicit clocks (PRA-F-14); changes the requested civil day |
  | hint → adopted zone at boot | — | new `skySceneIdentity` → `beginSkyScene` on the next paint (ISM-SKY-001; PRA-F-08, OM-01) |
  | broad `applyConfig` | — | `bindConfig` resets `tz` to the hint carried by the form (~L4026), then adoption flips it again |

- **Guards.** network writes only after `prayerResultEligible`; cache writes after `requestEligible` + admission; no validity guard on the hint
- **Actors and ownership.** config, prayer loader
- **Effects.** every time and scene consumer
- **Invariants.** network writes only after `prayerResultEligible`; a next-day record cannot change the present zone (L1203)
- **Failure and recovery.** invalid hint is fatal for prayer (PRA-F-02)
- **Invalid, duplicate, stale or concurrent risks.** multi-writer with side effects on clocks and scene identity
- **Status evidence.** D: comments (~L680, ~L3676, ~L3691) · I: implicit · V: adoption order only; no hint-validity, preview or scene-flip test (first-paint fixtures use the default zone, `tests/real-sky/native-first-paint.test.mjs` ~L20, ~L61)
- **Accepted evidence.** r0004-boot-day, r0005-* (adoption order only)
- **Tests.** `tests/r0004-boot-day.cjs`, `tests/r0005-*.cjs`
- **Observed facts.** probe G `tz-identity-probe` (re-run): builder hash has no `tz`; identity `24.47|39.61|America/New_York|wall` → `24.47|39.61|Asia/Riyadh|wall`
- **Hypotheses.** visible re-pending of celestial layers after the timetable arrives
- **Unknowns.** pixel visibility of the second scene
- **Findings.** [PRA-F-02](docs/audit/post-rlgwo/FINDINGS.md#pra-f-02), [PRA-F-08](docs/audit/post-rlgwo/FINDINGS.md#pra-f-08), [PRA-F-14](docs/audit/post-rlgwo/FINDINGS.md#pra-f-14)
- **R002D (issue 94), branch `claude/r002d-timezone-authority-20261112` (not merged; no independent review yet).** Documented: [R002D contract](docs/state-contracts/R002D.md) (two authorities: configured hint and adopted zone; one admission predicate; five writers). Enforced in code: `admissibleZone` gates the hint in `bindConfig`, the legacy config.js-absent fallback and `config.js` `normalize`, and provider/cached metadata in `admitPrayerRecord` (behaviour-identical); a rejected hint binds the absent-hint default (`America/New_York`, `_cacheTz` = the absent-hint key); writers record `_tzAdopted`/`_tzAdoptedSource`; `fetchTimings`/`beginPrayerRequest` refuse an unresolved civil day; wall-mode `skySceneIdentity` and the refined capture use the effective hint `_cacheTz`; `qaState().zone` is a pure readout. Verified by: `tests/timezone-authority-state.test.cjs` 20/20 (RED 15/20 failing on main sources), mutants m1–m5 killed (m3b equivalent: `bindConfig` re-admits on the legacy path). Native (Chromium/Firefox/WebKit, all requests stubbed): builder-shaped embed begins 3 scenes / 3 Moon invalidations on main vs 2/2 for the control, 2/2 = 2/2 on the branch; frozen hint=provider scene byte-identical main vs branch (contract §5). Unresolved: the visual effect of the former second scene is unobserved; native evidence not yet independently reviewed; engine-specific zone support; the speculative prefetch-zone retry (ISM-PRAY-004) is unchanged.

<a id="ism-pray-010"></a>
### ISM-PRAY-010 — Singleton render loop, visibility, provider cadence and motion lifecycle

Original audit: **N19** · Lane papers: [A](docs/audit/post-rlgwo/lanes/A-prayer-time.md), [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md), [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **EIV / EEV / EIV** · Historical disposition: *still implicit or vulnerable*

- **Scope and decision.** Drives prayer maintenance, render, weather/radar polls, cloud paint and preview presentation every visible frame.
- **Sources.** `src/native/index.html` `_loopStarted` ~L3648, `startRenderLoop` ~L3855-3898: `loop` L3869-3889, `_raf=requestAnimationFrame(loop)` L3888, `start` L3890, `stop`/`setVis` L3891-3892 (gen ~L7288)
- **State dimensions.** `_loopStarted`; `_raf` (null | id); `_onScreen`; `_lastSec`, `_lastWx`, `_lastCloud`; CSS `paused`/`fast`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | frame | simulation ready | `maintainPrayerDay` → poll (≥30 s, not ADVANCING) → `render` on new second/dirty → `reconcileCloudPublication` → cloud paint → telemetry → `SalahSkyPreview.present` → reschedule |
  | hidden/offscreen | — | `stop()` cancels and nulls `_raf` |
  | visible | `!_raf` | `start()` |
  | throw anywhere before L3888 | — | no next frame; `_raf` keeps the consumed id, so `start()` is a no-op until hide/show (PRA-F-01) |

- **Guards.** `!_raf` in `start`
- **Actors and ownership.** document visibility, IntersectionObserver
- **Effects.** all periodic UI
- **Invariants.** one loop and listener set per document; hidden time does not jump clouds; retry clocks independent of the simulation rate
- **Failure and recovery.** no try/finally; `applyTheme` rethrows (~L3336); contrast `real-sky/native-host.mjs` `animate` catches and reschedules (~L253)
- **Invalid, duplicate, stale or concurrent risks.** optional Moon/sky work on the same synchronous path as prayer publication (PRA-F-01)
- **Status evidence.** D: comments · I: implicit · V: lifecycle script tests; no exception-recovery test
- **Work orders.** R000B (per-frame cloud reconcile, ea9f8300); R000D (retry cadence, through ISM-WX-003)
- **Accepted evidence.** r001d-lifecycle 1/1, r0025-lifecycle 1/1, r0020-clock loop cases; probe E (re-run)
- **Tests.** `tests/r001d-lifecycle.cjs`, `tests/r0025-lifecycle.cjs`, `tests/r0020-clock.cjs`
- **Observed facts.** probe E (re-run): stub `SalahMoonRuntime.request()` throws → `render()` throws, `.cn` stays "SENTINEL", `.times` empty; control repopulates
- **Hypotheses.** no natural production throw identified
- **Unknowns.** real-browser rAF suspension and exception recovery
- **Original catalogue contract** ([N19 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L3415); carried forward for reference, not re-derived):
  - States: not started; single loop active; waiting for valid simulation; dirty/second UI render due; provider poll due; cloud paint due; hidden/offscreen suspended; visible resumed; reduced-motion held axes
  - Transitions: first eligible start captures already-painted second and wires lifetime listeners; subsequent starts return; each frame checks simulation readiness, maintains prayer day, polls weather/radar at30s real-time opportunities outside advancing preview, renders only changed second ordirty, paints clouds by motion policy, presents optional sky, then schedules next frame; document visibility or intersection change → rebase cloud motion and toggle paused; visible start only if no owned RAF, hidden stop cancels and clears it; runtime motion preference is checked perframe; reduced mode paints dirty state at held axes
  - Invariants: Only one native RAF/listener set exists across repeated apply. Hidden elapsed time does not accumulate into cloud jumps. Provider retry/expiry clocks are independent from simulated rate. Optional sky handoff follows native work and uses freshly accepted UTC.
  - Recovery: Invalid simulation keeps scheduling cheap readiness checks and can recover after clock/config change. Hide/show cancels/restarts RAF. There is no general catch/finally around render/paint/preview.present; if a reachable exception escapes before tail scheduling, stored _raf remains non-null until a visibility stop/start. This remains an unverified recovery hypothesis without a concrete ordinary exception. Page teardown owns observers/listeners.
  - Original evidence: {'relevant_existing_files': ['tests/r001d-lifecycle.cjs', 'tests/r0020-clock.cjs', 'tests/r0025-lifecycle.cjs', 'tests/real-sky/native-lifecycle.test.mjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'No real-browser RAF suspension, media-query transition, frame-budget or renderer-present exception recovery proof. Hypothetical thrown callbacks are not listed as reproduced product defects.'}
  - Original remaining risk: No real-browser RAF suspension, media-query transition, frame-budget or renderer-present exception recovery proof. Hypothetical thrown callbacks are not listed as reproduced product defects. Wall-clock rollback can reject weather freshness while weather/radar retry gates remain closed; exact-source gates were exercised under XF02, without native browser/provider qualification.
- **Findings.** [PRA-F-01](docs/audit/post-rlgwo/FINDINGS.md#pra-f-01)
- **R002C render-loop liveness (issue 93), branch `claude/r002c-prayer-isolation-20261113` (not merged; no independent review yet).** Documented: [R002C contract](docs/state-contracts/R002C.md) §1.1. Enforced: `loop` clears its consumed id on entry and reschedules in `finally` while wanted (`_wanted` is false only after `stop()`); `start()` schedules only when no frame is pending or running; each loop stage (`maintainPrayerDay`, `render`, cloud reconcile, cloud paint, telemetry, preview present) runs in `runRenderStage`; a residual failure is recorded as `frame` and never leaves the rAF callback. Fault record: `qaState().renderFaults`. Verified by: R2C-02, R2C-03, R2C-09 (RED on 5542ef4e, GREEN here), mutants m2, m3, m6 killed; r001d-lifecycle, r0025-lifecycle, r0020-clock unchanged; native injected-fault recipe `tools/qa/run_r002c_native.cjs` (contract §5). Also removes a latent double schedule: a hide+show inside a healthy frame left two pending frames on 5542ef4e. Status accepted (R002C, issue 93; [R002C final certificate](https://github.com/theislampill/salah_widget/issues/93#issuecomment-6859282902); pull request 116): D / I / V EIV / EEV / EIV for the whole machine, as the certificate states; the independent review the proposal required is recorded there as completed.
- **R0041 resume row (issue 143), branch `claude/r0041-moon-presence-phase-direction-20261116` (not merged; merged-main candidate; product tree of `a2c22a35` plus the preview-clear correction (`ae7e4e2f`, merged `3c93b5b6`); independently reviewed by separate model contexts; no production merge authorised; recorded 2026-11-23; dated note, 2026-11-24: conditional merge authority given, issue 143 comment 7120434469; not merged at the time of writing; not accepted).** The visible transition gains one side effect, seen here from the render-loop owner. `setVis` (`src/native/index.html` L4420-4421, inside `startRenderLoop` L4368) computes `resumed = visible ∧ .c carries paused` before it toggles the class; after `rebaseCloudMotion`, the class toggle and `start()`/`stop()`, and only when `resumed`, it ends with `try{ SalahMoonRuntime?.request(); updateSkySurface(); }catch(e){ recordRenderFault("moon-resume",e); }`. Callers of `setVis` are unchanged: document `visibilitychange` (L4422), the card's IntersectionObserver (L4423-4424) and one boot call (L4426). Guards: not on hide, not when the card was not paused (so not at boot and not on a repeated visible event). Invariants: the Moon call is last, after the frame loop is scheduled; a throw is recorded as `moon-resume` and goes no further; `setVis` holds no prayer code and nothing in prayer publication waits on it; the Moon runtime stays the one presenter (the call is the existing native read, ISM-MOON-019). Cost, measured: the restoring event task grows from under 1 ms to about 73–133 ms on a back/forward restoration (the same work previously ran in the first frame); the first prayer stage after the event is not later than before (contract §7.6; dated note, 2026-11-23: that holds on the back/forward route; on a real Chromium tab switch the prayer status text is written about 85–120 ms later and first painted about 70–110 ms later than on the control tree, because the control paints a frame carrying it before its Moon work (the DPR 3 control frame rows come from a run under machine load); no prayer computation, request or timer changed; whether the first frame carries the current prayer state is not established, see the stale-first-frame row below; contract §9.2, §10). Documented: [R0041 contract](docs/state-contracts/R0041.md) §7.1, §7.6. Enforced: as above. Verified: `moon/tests/r0041-phase-disc.test.cjs` R41-G8-1 (state at the end of the event task, RED on the pre-change sources) and R41-G8-2 (containment and narrowness, dynamic and static); native in three engines on the synthesised sequence and in Chromium on real routes. Not verified: the IntersectionObserver route (the card scrolling back into view) was not measured natively; Safari not tested. The first-visible-frame question on a real back/forward-cache restoration is not a property of this loop: see ISM-SKY-030. No status change proposed.
- **Stale prayer state in the first painted frame after a hidden interval that crosses a prayer boundary (identified 2026-11-23 by an independent review of R0041; pre-existing on main; documented, unremediated risk).** After a hidden interval that crosses a prayer boundary, the first painted frame on return can show the pre-hide prayer and countdown for one frame. Observed once per tree (real headed Chromium tab hidden about 123 s across Fajr 05:01 local, synthetic fixture, page clock at real speed, device pixel ratio 1): on main `d33adfa0` and on the R0041 candidate alike the first new frame showed "Isha", "2m left until Fajr" with the Fajr row highlighted, and the next frame the current state ("Fajr", "1h 16m left until Sunrise"); the first current prayer paint came 216 ms (main) and 211 ms (candidate) after the restoring event; the first `writePrayerStatus` after the event wrote the stale text and the prayer-day promotion landed one frame later. A clock-jump variant (an artificial discontinuity) also gave stale first frames on both trees, including a Gregorian date rollover; corroborating only. Not caused by R0041. Limits: one return per tree, Chromium only, DPR 1; not tested across midnight or Maghrib (Hijri), at DPR 2–3, or in other engines. Identification does not authorise remediation. Disposition (owner, 2026-11-24, issue 143 comment 7120434469): routed to the lifecycle follow-up to R002F (issue 96), designated R002F-A2 (not yet filed), as a correctness issue, with a bounded reproduction first (at least five returns per tree, including prayer-boundary, midnight and Maghrib cases); not shown to be introduced by R0041; correct first-frame prayer information is not established; routing does not make it acceptable behaviour. Evidence: `docs/state-contracts/evidence/R0041/owner-gates/g7/review7/prayer-boundary-*`; [R0041 contract](docs/state-contracts/R0041.md) §10.2. No status change proposed.
- **R002F-A2 slice S1: prayer text validity across hide/resume (issue 96), branch `claude/r002f-a2-prayer-first-20261130` (not merged; not accepted).** Prayer text (current and next rows, countdown, bar, arc, Gregorian and Hijri dates) is either *current* or *stale-until-first-frame*. A controlled reproduction on main `14399762` (S0) found stale prayer text until the first frame, approximately 150–400 ms after the restoring event, and approximately 69–210 ms of synchronous Moon work in the restoring task. The machine was under load. Chromium used a real tab switch, Playwright WebKit used its page-active switch (Safari was outside the run), and Firefox used a synthesised event that proves ordering only. The evidence is to be attached to the record on issue 96. Owner now: `publishResumePrayer` runs first in `setVis` when `resumed`, before cloud rebase, the class toggle, `start()`, the Moon request and `updateSkySurface`. It runs `maintainPrayerDay` (stage `prayer-resume-day`) and `publishPrayerStage` inside stage `prayer-resume`. It paints no weather header and does no sky or Moon work. The resume publication writes no full-render receipt. The shared stage clears `_lastRender` on withdrawal or a caught failure (R002C P-3). An outer resume fault or `not-ready` return retains the last full-frame receipt. Observable: `qaState().prayerResume` is a pure read of the frozen attempt record `{stage, atMs, published, acceptedUtcMs, reason}` (pending, not-ready, error, timetable-withdrawn with `published:false` when the stage has no model, day-maintenance-error if prayer published after a day-maintenance fault, or null on clean publication). This supersedes the R0041 resume row's prayer description for one statement. The Moon call stays last in the task (G8). Documented: [R002F contract](docs/state-contracts/R002F.md) "A2 slice 1". Verified by: `tests/r002f-resume-prayer.test.cjs` (synthesised `visibilitychange` in the VM double: Fajr, midnight, Maghrib, +6 h current at the end of the handler, RED on main `14399762`; no-boundary and scope controls; Moon request after publication in the task, including on a prayer fault; not-ready attempt replaces a successful record; a missing timetable records withdrawal; publication-order mutant killed). Unverified on the rebased tree: real-engine painted frames, IntersectionObserver and back/forward returns. Safari remains untested. Remaining implicit: the prayer stage has two callers with different guarantees (resume skips the location label and writes no full-render receipt); prefetch and cache promotion can now start in the restoring task; no test bounds the cost added ahead of the Moon request. Weather header expiry is still reconciled in the first frame (R0040), and Moon `debug-hidden` after long hides remains open. Status: PROPOSED; codes unchanged.
  - **PROPOSED: Hijri day and preview can become current at different times.** The resume stage publishes the day, while prayer-data promotion can still leave the preview absent. In all six midnight and +6 h returns on pre-rebase `45b96ad7`, the preview was absent at task end and appeared 252 to 1007 ms later. See the [R002F contract](docs/state-contracts/R002F.md#9-a2-slice-1--prayer-text-first-on-resume-r002f-a2-s1) for the measured scope. Preview timing on the rebased tree is unverified.
  - **PROPOSED: restoring-task cost ahead of the Moon request.** Prayer publication now precedes Moon dispatch and can carry roughly 20 to 35 ms of prayer work in the restoring task, based on the pre-rebase measurements in the [R002F contract](docs/state-contracts/R002F.md#9-a2-slice-1--prayer-text-first-on-resume-r002f-a2-s1). The order is tested. No test bounds the added time, and the cost on the rebased tree is unverified.

  - **PROPOSED (2026-11-30 R002F-A2 S1 status).** The S1 record above describes the branch before merge. S1 entered main at `004339e4741a4478c49dc963489f4ad50f3cf20d` (PR 172). Exact-tree native acceptance remains open. See the [R002F contract](docs/state-contracts/R002F.md) for the earlier-tree measurement scope and pending native observations.
  - **PROPOSED (R002F-A2 S1 source locators).** Exact-tree locators at `9d25149f`, superseding the older locators for this S1 tree: `src/native/index.html` L4373 (`startRenderLoop`), L4425 (`setVis` and prayer publication), L4426 (Moon dispatch), L4427–4429 (visibility listener and IntersectionObserver), L4431 (boot call). The [R002F contract](docs/state-contracts/R002F.md) distinguishes the earlier measurement and rebase identities from the PR 172 landing parent.

<a id="ism-pray-011"></a>
### ISM-PRAY-011 — User-visible prayer status text owner (`.left`, `.nt`)

Original audit: **new (independent review omission)** · Lane papers: none (added by the integrator after the independent review) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *new*

- **Scope and decision.** Which message the countdown line shows when prayer data or the countdown is unavailable.
- **Sources.** `src/native/index.html` `showError` L2278 (writes `.nt`="—" and `.left`); callers L1027 ("Simulation time unavailable"), L3503 ("Countdown unavailable"), L3704 and L3706 ("Could not load prayer times"), L3811 ("Add lat & lon to the URL"); `withdrawPrayerPresentation` L3477-3481 ("Prayer times unavailable"); model branch L3502 (countdown markup)
- **State dimensions.** `.left` text ∈ {countdown markup, "Countdown unavailable", "Could not load prayer times", "Prayer times unavailable", "Simulation time unavailable", "Add lat & lon to the URL"}
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | prayer load fails | `!today`, op still eligible | `showError("Could not load prayer times")` (L3704/L3706) |
  | next `render()` with no model (≈1 s later in live mode) | — | `withdrawPrayerPresentation` overwrites with "Prayer times unavailable" (L3478) |
  | model present, no countdown target | — | "Countdown unavailable" (L3503) |

- **Guards.** none between writers: last writer wins
- **Actors and ownership.** loader, `render`, `simulationReady`, boot
- **Effects.** countdown line text
- **Invalid, duplicate, stale or concurrent risks.** the specific load-failure message is replaced by the generic one on the next render, so the cause is visible for at most about one render tick (hypothesis below)
- **Status evidence.** D: none · I: two writers, no owner · V: probe A P1 records only "Prayer times unavailable"
- **Work orders.** R0007 ("Countdown unavailable" wording)
- **Accepted evidence.** date/prayer harnesses assert the withdrawal text (e.g. probe A P1 errors list)
- **Tests.** probe A P1 (errors list)
- **Observed facts.** writers and call sites read by the integrator
- **Hypotheses.** the "Could not load prayer times" text is effectively invisible in the live loop; not observed in a browser
- **Unknowns.** pixel visibility
- **R002E status owner (issue 95), branch `claude/r002e-prayer-presentation-20261113` (not merged; no independent review yet).** Documented: [R002E contract](docs/state-contracts/R002E.md) §1.2 (nine visible states, last-writer precedence kept by gate G-E3 option 1); DESIGN "Status line". Enforced in code: `writePrayerStatus` is the only `.nt`/`.left` writer; `showError`, the withdrawal and the countdown route through it with the same write order and DOM properties (VM differential vs `e1839a45`: 14/14 scenes identical). Verified by `tests/prayer-presentation-residuals.test.cjs` E-07a: the single-writer row (RED at `e1839a45`) and every state including the replacement sequences (load failure → withdrawal at the next render; invalid scene → withdrawal after a direct `render()` → simulation text at the next frame); mutant m4 killed. Resolved hypothesis: in the VM fixture "Could not load prayer times" is visible until the next render (the first loop frame), as stated above; on-screen duration in a browser is not measured.
- **Status accepted (R002E, issue 95).** D / I / V **EIV / EEV / EEV**, per the [R002E final certificate](https://github.com/theislampill/salah_widget/issues/95#issuecomment-6861511641).

## Weather, radar and location acquisition (`ISM-WX`)

<a id="ism-wx-001"></a>
### ISM-WX-001 — Weather acquisition, current/hourly records and persistent cache

- **R0040 provider field semantics (issue 145).** The [Phase 2 literature reconciliation](docs/state-contracts/R0040-input-literature-reconciliation.md#2-provider-input-contract) documents the backward accumulation interval and the separate provider fields for large-scale rain and convective showers. Rate conversion uses the admitted record's own interval. The source is provider documentation, with no queried weather response or observed local precipitation.

Original audit: **N08** · Lane papers: [B](docs/audit/post-rlgwo/lanes/B-weather-location.md) · Status D / I / V: **PEX / PEX / EIV** · Historical disposition: *partly resolved*

- **Scope and decision.** Whether a current-model record and hourly track exist for the current target, and whether a request is issued.
- **Sources.** `src/native/index.html` state ~L1263, admission ~L1300-1368, `weatherEligibility`/`selectedWeather` ~L1369-1383, `loadWx` ~L1405, `wxFetchJson` ~L1421-1445, `fetchWeather` ~L1446-1476, `startWeather` ~L3652, `resetForNewLocation` ~L3717-3726
- **State dimensions.** current {none, admitted-eligible, admitted-ineligible, sim, forecast-derived}; track {none, admitted}; slot; attempt stage {fetch, body, settled}; cache envelope (≤6 h); retry record (ISM-WX-003)
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | poll ~30 s / boot / apply | `retryGate=="eligible"` | request + 10 s attempt |
  | body | `attemptEligible` after fetch and after `json()` | independent admission of current and track |
  | admitted current | eligible, or old record not eligible | replace `weather`, cache write |
  | timeout/abort/HTTP/parse | one-shot `finish` | attempt expired, slot released |
  | selected record ages past 900 s | — | withdrawn; replacement only at the next poll (PRA-F-03) |

- **Guards.** finite in-range coordinates; captured units/zone/target; response zone equal; strictly increasing hourly epochs; closed code set
- **Actors and ownership.** loop poll, boot, apply; `syncWeather` and SIM branch also write `weather`
- **Effects.** `weather`, `weatherTrack`, `siteElev`, `lastWxAt`, `salahwx:*` storage
- **Invariants.** receipt is not freshness (source and receipt ages both 0…900 000 ms); forecast never overwrites live current in real time
- **Failure and recovery.** existing record retained only while still eligible
- **Invalid, duplicate, stale or concurrent risks.** authority gap every quarter hour (PRA-F-03); `received` recorded for rejected bodies (PRA-F-15); no eviction of `salahwx:*` keys (OM-03, PRA-F-17)
- **Status evidence.** D: R000B, R000D contracts + comments · I: slots/attempts explicit, record lifecycle implicit · V: unit + mutation + native two engines (R000D)
- **Work orders.** R000D (issue 13, 645b53cc); R000B (issue 11, da126880)
- **Accepted evidence.** r000c/r000d-weather, r0024-*, weather-retry-clock-* (lane B: 618 tests, 614 pass, 4 todo); R000D native Chromium 148 / Firefox 153
- **Tests.** `tests/r000c-weather.test.cjs`, `tests/r000d-weather.test.cjs`, `tests/r0024-response-zone.test.cjs`, `tests/weather-retry-clock-*.test.cjs`
- **Observed facts.** retry shortcut ~L1276 returns `fresh-data-satisfied` while the record is selected; probe B quarter-gap (re-run): no fetch while selected, polls finding nothing eligible at 06:30:20 and 06:45:20
- **Hypotheses.** provider `current.time` advances in 15 min steps equal to the TTL
- **Unknowns.** provider response-size bound; storage partitioning
- **Original catalogue contract** ([N08 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L1207-L1404); carried forward for reference, not re-derived):
  - States: no data; cache candidate; fresh admitted current; forecast track independently admitted; current unavailable while track exists; request pending; response rejected; retry cooldown; explicit SIM/forecast playback
  - Transitions: load current key → parse and re-admit cached scalar/track data under captured target and units; six-hour cache retention does not extend current freshness; refresh requires coordinates, live acquisition mode, no owned request and freshness/retry guards → one bounded transport attempt; response units/zone/shape and all required finite ranges pass → independently admit current and ordered aligned hourly track; final lease check → publish/cache and dirty render; current eligibility requires matching generation/coordinates and nonnegative source/receipt ages ≤15min; normal live selectedWeather never substitutes hourly data; explicit preview uses wxAt interpolation/nearest category and forecast provenance; returning live clears/reloads through current admission; simWx has an explicit simulation lane
  - Invariants: A received response is not freshness. Forecast never overwrites live current. Missing optional quantities remain unavailable, not fabricated zero. Cache and network use the same admission rules. Coordinates/location evidence retain original custody and age.
  - Recovery: Malformed body/zone/units or timeout → owner released, existing current retained only if still eligible; retry no sooner than60s. Current expiry removes selection even if cached for longer. Generation reset clears current/track state. Unavailable optional temperature does not discard admitted cloud quantities.
  - Original evidence: {'relevant_existing_files': ['tests/r000c-weather.test.cjs', 'tests/r000d-weather.test.cjs', 'tests/r0024-weather.test.cjs', 'tests/r0024-response-zone.test.cjs', 'tests/r0024-cloud-expiry.test.cjs', 'tests/real-sky/cp9-elevation.test.mjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Provider service availability/coverage and native CORS/storage behavior were not qualified. Response-size cap is a bounded architectural risk, not a demonstrated failure. NF02 concerns cloud consumer withdrawal, not freshness admission.'}
  - Original remaining risk: Provider service availability/coverage and native CORS/storage behavior were not qualified. Response-size cap is a bounded architectural risk, not a demonstrated failure. NF02 concerns cloud consumer withdrawal, not freshness admission. Wall-clock rollback can reject weather freshness while weather/radar retry gates remain closed; exact-source gates were exercised under XF02, without native browser/provider qualification.
- **Findings.** [PRA-F-03](docs/audit/post-rlgwo/FINDINGS.md#pra-f-03), [PRA-F-15](docs/audit/post-rlgwo/FINDINGS.md#pra-f-15), [PRA-F-17](docs/audit/post-rlgwo/FINDINGS.md#pra-f-17)
 - **R002F renewal rows (issue 96), branch `claude/r002f-weather-renewal-20261113` (not merged; independent review of `95a17e08` MERGE-READY with advisories, folded in; the option D round awaits re-review).** Documented: [R002F contract](docs/state-contracts/R002F.md) §1 (machine RN) and DESIGN "Weather truthfulness" (renewal paragraph). Enforced: `weatherRenewal` (pure; due iff the selected record's provider step has ended plus the assumed 3 s margin, so due implies already ineligible), `renewWeather` called from the existing loop tick on frames that do not poll, through the unchanged `retryGate`/`fetchWeather`/N03/R000D path; contract guard (interval 900 s, 15-minute UTC grid) and clock-disagreement fallback to the baseline poll. Verified by: `tests/weather-renewal-state.test.cjs` (R2F-02..09, R2F-11; RED on the R002E source: gaps 10 000 / 25 000 ms) and `tests/weather-renewal-mutations.test.cjs` (stage-1 baseline facts; mutants a-d, f killed). Unresolved: margin adequacy against the live provider (assumed, D-2F-7 a); OS sleep (R000D limit); native evidence §5 of the contract. Proposed status (effective on acceptance) for the renewal dimension: D EIV / I EEV / V EEV; other rows and the entry's current codes unchanged. PRA-F-03: authority gap shortened to about the margin plus latency (cannot be zero by B.2).
- **R0032 retention rows (issue 99), branch `claude/r0032-location-retention-20261115` (not merged; no independent review yet).** Weather cache *read* selection (`loadWx`, six-hour window) is unchanged; records the read would reject by receipt (outside six hours or future) or unreadable are now removed by the single post-write retention pass (ISM-CFG-002, [R0032](docs/state-contracts/R0032.md) §3), never the selected `wxKey()`. Verified by: `tests/cache-retention.test.cjs`. Proposed status: codes unchanged; retention documented and enforced.
- **R0036 (issue 103), branch `claude/r0036-diagnostic-purity-20261115` (not merged; no independent review yet).** Attempt-outcome row only. `_wxRequests.<kind>` gains `admission` (closed vocabulary, DESIGN.md) beside R000D's unchanged transport `state`, written once per attempt after the admission decision, and `adopted:{current,track}` on a weather attempt that reached adoption; a superseded attempt labels only its own record. Radar (retained test path) takes R0032's `rejected` as a terminal state with its three reasons unchanged. No admission, retry or freshness behaviour changed; generator anchor `if(track&&attemptEligible(op,a)){ weatherTrack=track; _renderDirty=true; }` byte-identical. Verified (VM): `tests/r0036-outcome-records.test.cjs` (R36-10..13: exact values; the seven contracted outcomes pairwise distinct). See [R0036 contract](docs/state-contracts/R0036.md).
  - Proposed status (effective on acceptance), attempt-outcome row: D EIV / I EEV / V EIV.


<a id="ism-wx-002"></a>
### ISM-WX-002 — Weather truth/decision, information text and header publication

- **PROPOSED — R002F-A2 production candidate, owner choice 2026-11-30.** Publish header, accessible description and any independent forecast, nearby or approach claims from one sampled weather decision. Derive pending from desired output and individual readback. Reconcile at expiry, replacement, invalid-scene and resume boundaries, including after the last optional frame work. A successor can publish directly as soon as it is eligible. The older draft below records the alternatives considered before selection. Isolate title and ARIA read/write faults, including both description associations; QA records the sink error and any suppression failure. Independent review and owner's browser viewing remain pending. [R002F §10](docs/state-contracts/R002F.md#10-r002f-a2-immediate-weather-facts)
- **PROPOSED — R002F-A2 publication controls, 2026-12-01.** Offline regression tests exercise the independent `render-final` publication (`src/native/index.html` L4244) after a clock crossing during the last lightning stage and the first network timezone publication (L4545–4549) before awaiting a corrected prayer day. Tests read the actual expired temperature and effect gates at render return, and the adopted zone's accessible source time at the corrected request boundary. Each omitted publication is detected independently. Zone ownership remains defined at [ISM-PRAY-009](#ism-pray-009).
- **PROPOSED — R002F-A2 cold-start scheduling.** Between the first cached or explicit weather publication and normal loop startup, one temporary `_weatherBootstrap` schedules weather-only publication on delivered visible frames and a document visibility return, including while prayer acquisition is outstanding. After the normal loop's first `setVis()`, cancel its pending callback and detach the startup listener. The handle identifies scheduling ownership. Current output and pending differences come from the weather decision and sink readback. Preserve deferred request timing and S1 prayer-first normal restore. [R002F §10](docs/state-contracts/R002F.md#10-r002f-a2-immediate-weather-facts)

- **R002F-A2 historical publication investigation (baseline `004339e4`).** The [weather-decision design and executable investigation](docs/state-contracts/R002F-A2-weather-decision-design.md) records actual generated-native VM counterexamples: accepted replacement with retained old header after an optional paint fault, expired facts at resume task end and after final optional work, and invalid-zone-preview early return. The investigation evaluated one pure factual decision and both activation policies. The owner selected independent rain/snow activation on 2026-11-30. The baseline observations and model checks retain their original scope; the PROPOSED row above covers the production candidate.

Original audit: **N09** · Lane papers: [B](docs/audit/post-rlgwo/lanes/B-weather-location.md) · Status D / I / V: **PEX / PEX / EIV** · Historical disposition: *implemented but not fully verified*

- **PROPOSED (R0040).** amount {positive, zero, unavailable}, and separate label code, categorical appearance and quantity-backed visual authority. The proposed guard and diagnostics are in [R0040](docs/state-contracts/R0040.md#state-and-authority).
- **PROPOSED (R0040 no-interval clarification).** [Live selection](src/native/index.html#L1511-L1527) requires a positive interval. A held preview can retain the same current-model record when no forecast track replaces it (see [ISM-WX-009](#ism-wx-009)). The [weather decision](src/native/index.html#L1950-L1994) and [header](src/native/index.html#L2068-L2080) retain the rain category for a qualifying positive amount in that preview, with a null rain rate, `permissions.rain` true, and `visualPermissions.rain` false. [R0040 limits](docs/state-contracts/R0040.md#known-limits-of-phase-1-registered-not-corrected-here) and the [offline weather control](tests/weather-effects-contract.test.cjs) record this boundary. The control omits the interval and hourly track from the provider fixture, checks the explicit null written by [current-record admission](src/native/index.html#L1491-L1493), and exercises both selectors. It checks the documented limit, unavailable live header label, and the held preview’s rain permission fields, null numeric rate, Showers label without rate text, and rain appearance. Browser presentation remains unverified by this control.
- **Scope and decision.** What condition, permissions (rain/snow/lightning) and header text the widget claims.
- **Sources.** `src/native/index.html` `wxInfo` ~L1601, fixture lane ~L1619-1681, `weatherForecast` ~L1682, `reconcileWeatherEvidence` ~L1690, `weatherDecision` + `_wxDecisionCache` ~L1718-1745, `weatherInformation` ~L1747-1811, header ~L1818-1838, `gateWeatherCode` ~L2609-2637
- **State dimensions.** lane {live, preview, simulation-fixture}; condition {unavailable, model-estimated-*, preview-*, supported/conflicting/unknown}; decision cache [at, until)
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | target/current/track/preview identity changes, or `now` leaves [at,until) | — | recompute decision |
  | header paint | — | from one decision in `render`, `paint` and on withdrawal |

- **Guards.** live present-evidence adapter closed in production; lightning only from a qualified fixture or explicit `simWx` thunder; model rain ≥0.05 mm, thunder ≥0.8 mm
- **Actors and ownership.** `render`, `paint`, withdrawal
- **Effects.** `#wi`, `#wt`, `#weather-information`, ARIA
- **Invariants.** a model estimate is always labelled; unavailable is not clear; radar grants nothing
- **Failure and recovery.** expiry evaluated on every decision
- **Invalid, duplicate, stale or concurrent risks.** header can show a model precipitation condition while clouds/particles are withheld without a timetable (PRA-F-32)
- **Status evidence.** D: R000B, R0024 contracts, AGENTS truth rules · I: pure decision + receipt · V: unit + mutation + native Chromium
- **Work orders.** R000B (issue 11); R0024 (issue 36, before f71fef6c)
- **Accepted evidence.** r0024-information, weather-withdrawal-authority/mutations, weather-no-timetable-*; native Chromium withdrawal cells (R000B certificate)
- **Tests.** `tests/r0024-information.test.cjs`, `tests/weather-withdrawal-*.test.cjs`, `tests/weather-no-timetable-*.test.cjs`
- **Observed facts.** `_wxDecisionCache` rejects `now<cache.at` (backward correction recomputes)
- **Hypotheses.** none beyond PRA-F-32 (lane B)
- **Unknowns.** native readability of the long accessible label
- **Original catalogue contract** ([N09 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L1544-L1763); carried forward for reference, not re-derived):
  - States: live no current; fresh model-estimated current; explicit forecast/SIM preview; qualified synthetic present wet/dry/unknown/conflict; nearby/approach/forecast derived regions; expired evidence; cached decision until earliest boundary; header published/cleared
  - Transitions: capture target → reconcile independently admitted current/fixture/forecast facts and provenance; synthetic fixture accepts only named QA scope/provider, exact target/generation, qualified point observation, bounded source/receipt/validity and device age/accuracy; ordinary runtime retains null fixture; decision cache key includes source objects/identity/lane; expiration is minimum of relevant source/receipt/spatial/forecast boundaries; expiry forces recomputation; fresh live current model may permit model rain/snow only with quantity; lightning requires explicit eligible present evidence or explicit simulated thunder; header projection → one paint updates icon, temperature and accessible explanatory text; unavailable current removes stale current header even without prayer model
  - Invariants: Current condition, model-effect permission and direct-observation authority remain distinct. Uncalibrated radar grants none. A cached decision cannot outlive its earliest warrant. Preview remains labelled. Measurement describes interval amount, never invents instant intensity.
  - Recovery: Expired or mismatched evidence is withdrawn on the next decision. Unknown/conflict is not coerced to dry. Source cache eviction/replacement is bounded to one value. Header can recover independently from prayer admission.
  - Original evidence: {'relevant_existing_files': ['tests/r0024-information.test.cjs', 'tests/r0024-weather.test.cjs', 'tests/r000c-weather.test.cjs', 'tests/r0024-cloud-expiry.test.cjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Source/stub evidence cannot qualify icon descriptions or optical readability in a real native page. Device/location provenance implementation itself is owned by config lane.'}
  - Original remaining risk: Source/stub evidence cannot qualify icon descriptions or optical readability in a real native page. Device/location provenance implementation itself is owned by config lane. Wall-clock rollback can reject weather freshness while weather/radar retry gates remain closed; exact-source gates were exercised under XF02, without native browser/provider qualification.
- **Findings.** [PRA-F-32](docs/audit/post-rlgwo/FINDINGS.md#pra-f-32)
 - **R002F header rows (issue 96), branch `claude/r002f-weather-renewal-20261113` (not merged; independent review of `95a17e08` MERGE-READY with advisories, folded in; the option D round awaits re-review).** Documented: [R002F contract](docs/state-contracts/R002F.md) §1, §4. Enforced: unchanged decision/header writers; the header is withdrawn on the first frame after the provider step and restored by the renewed decision. Verified by: R2F-02/03 per-frame header assertions in `tests/weather-renewal-state.test.cjs`. PRA-F-32 (no-timetable header vs withheld clouds): documented R000B policy retained (D-2F-5 A), no code change. Proposed status: codes unchanged.

<a id="ism-wx-003"></a>
### ISM-WX-003 — Weather/radar elapsed retry eligibility

Original audit: **new (NEW-A-02 + NEW-B-01; carries the XF02 resolution)** · Lane papers: [A](docs/audit/post-rlgwo/lanes/A-prayer-time.md), [B](docs/audit/post-rlgwo/lanes/B-weather-location.md) · Status D / I / V: **EIV / HRS / HRS** · Historical disposition: *new*

- **Scope and decision.** When a replacement weather or radar request may start.
- **Sources.** `src/native/index.html` `_WX_RETRY`, `_wxRetry` L1269, `retryClockDomain`, `retryGate` L1272-1279, `retryDiagnostics` ~L1280-1286; stamps ~L1453, ~L1526; reset ~L3720
- **State dimensions.** `_wxRetry[kind]` = null | `{startedAt (elapsed), clock}`; gate {suppressed-by-mode, target-ineligible, active-owned-attempt, fresh-data-satisfied, cooldown, eligible}
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | attempt start | — | stamp elapsed |
  | elapsed ≥ 60 s (weather) / 600 s (radar) | — | gate opens |
  | location/broad change | — | both cleared |

- **Guards.** order SIM → target → busy → shortcut → spacing → slot
- **Actors and ownership.** loop poll
- **Effects.** request issue
- **Invariants.** wall corrections do not move spacing when `performance.now` exists; UTC source/receipt ages unchanged
- **Failure and recovery.** without `performance.now`, degraded wall fallback disclosed in `qaState().wxTruth.retry`
- **Invalid, duplicate, stale or concurrent risks.** after a backward device-clock change, refetch every 60 s while each response's negative source age keeps it ineligible (PRA-F-24)
- **Status evidence.** D: `docs/state-contracts/R000D.md` · I: XF02 stranded-retry defect removed · V: RED→GREEN, mutants, native two engines, independent review
- **Work orders.** R000D (issue 13, merge 645b53cc, ba0851ae)
- **Accepted evidence.** weather-retry-clock-state 23/23 (RED 18 fail on prior main), mutations 12/12, native Chromium 148 / Firefox 153, independent delta review (R000D contract ~L154-205)
- **Tests.** `tests/weather-retry-clock-state.test.cjs`, `tests/weather-retry-clock-mutations.test.cjs`
- **Observed facts.** `lastWxTry`/`lastRadarAt` are write-only compatibility fields
- **Hypotheses.** none (lane B)
- **Unknowns.** OS sleep / background resume (R000D limit)
- **Findings.** [PRA-F-24](docs/audit/post-rlgwo/FINDINGS.md#pra-f-24)
 - **R002F renewal and clock-disagreement rows (issue 96), branch `claude/r002f-weather-renewal-20261113` (not merged; independent review of `95a17e08` MERGE-READY with advisories, folded in; the option D round awaits re-review).** Documented: [R002F contract](docs/state-contracts/R002F.md) §1, §2. Enforced: gate order unchanged (renewal asks the same gate); R000D 60 s elapsed spacing unchanged except the owner-authorised early-renewal miss (option D, 2026-11-13: a renewal answered with the same provider step is not adopted and restores the spacing it opened, once per step, so at most 2 requests within 60 s around one miss, otherwise ≥ 60 s; verified by `tests/weather-renewal-miss.test.cjs` and the executable never-worse-than-main matrix `tests/weather-renewal-matrix.test.cjs`; mutants g-j killed); a record future or already expired when received is not renewed early; `qaState().wxTruth.retry.renewal` reports stage, margin, basis, clock-agreement sign and the last renewal outcome as a pure read (D-2F-3 A, PRA-F-24 diagnostic only; R0036 audits purity later). Verified by: R2F-04 (lag/skew above m keeps ≥ 60 s spacing, no storm), R2F-11 (±20 min: ~1 request/60 s as before, no renewal request; sign reported), diagnostics row. Proposed status (effective on acceptance) for the renewal rows: D EIV / I EEV / V EEV; other rows unchanged.

<a id="ism-wx-004"></a>
### ISM-WX-004 — Radar diagnostic transport, image lease and expiry

Original audit: **N10** · Lane papers: [B](docs/audit/post-rlgwo/lanes/B-weather-location.md) · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *partly resolved*

- **Scope and decision.** Acquisition of a diagnostic-only RainViewer sample.
- **Sources.** `src/native/index.html` `weatherRadar` ~L1477-1481, `radarEvidence` ~L1482, `radarPrecipNow` (constant 0) ~L1489, `wxRadarSample` ~L1490-1519, `fetchRadar` ~L1520-1552; consumer `qaState().wxTruth` ~L3554
- **State dimensions.** manifest {fetching, body, settled}; image {loading, decoded, timeout/error/cancelled}; sample {none, available (≤20 min, same target), stale}
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | manifest attempt (10 s) | — | image attempt (10 s) → 7×7 canvas sample → `weatherRadar` |
  | any failure | — | prior frame kept, expires by TTL |
  | manifest or image failure | — | prior frame kept until its 20 min TTL |
  | location/broad change | — | `weatherRadar=null`, retry record cleared |

- **Guards.** finite frame/index seconds; finite Web-Mercator tile; `attemptEligible` at load and after canvas
- **Actors and ownership.** loop poll (10 min)
- **Effects.** `weatherRadar` only (no header, ARIA, particle or permission consumer)
- **Invariants.** alpha is never precipitation evidence
- **Failure and recovery.** handlers detached on finish; physical download may continue
- **Invalid, duplicate, stale or concurrent risks.** tile location sent to a third party with no product benefit; manifest `host` concatenated unchecked (PRA-F-16)
- **Status evidence.** D: comments + R000D ES0D-14 · I: gate explicit, sample lifecycle implicit · V: unit; native admitted-state only
- **Work orders.** R000D (spacing); R000E (issue 14, before f71fef6c)
- **Accepted evidence.** r000d-weather, r000c-weather, r0017-transport
- **Tests.** `tests/r000d-weather.test.cjs`, `tests/r0017-transport.cjs`
- **Observed facts.** probe B outcome (re-run): manifest host `http://…` dispatched an image request
- **Hypotheses.** retained for a future qualified decoder
- **Unknowns.** browser reclamation of detached images
- **Original catalogue contract** ([N10 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L1405-L1478); carried forward for reference, not re-derived):
  - States: no sample; metadata fetching; metadata admitted; image loading/decoding; bounded sample available; image/body timeout; sample stale; refresh cooldown; superseded
  - Transitions: usable location and10min refresh guard → claim radar operation and bounded manifest attempt; choose latest eligible frame → new bounded image attempt → decode at captured tile coordinates → sample7×7 only while same owner/attempt remains eligible; one-shot finish clears timer/cancel and detaches image handlers; owner finally releases radarBusy; sample is exposed only while source frame and receipt ages are ≤20min and exact target still current; radarPrecipNow always returns0
  - Invariants: Radar color/alpha is diagnostic, never a quantitative precipitation or lightning claim. Both metadata and image decode belong to one captured target. A late image cannot publish after cancellation/timeout.
  - Recovery: Manifest/image/CORS/canvas error → no sample and finite cooldown. Generation cancels publication. Image network request may physically finish after handlers are detached. Expiry hides stale evidence; no special prayer dependency.
  - Original evidence: {'relevant_existing_files': ['tests/r000c-weather.test.cjs', 'tests/r000d-weather.test.cjs', 'tests/r0017-transport.cjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'No real cross-origin image/canvas behavior or provider host compromise test. Exact native resource reclamation after detachment remains a browser concern; no current product defect asserted.'}
  - Original remaining risk: No real cross-origin image/canvas behavior or provider host compromise test. Exact native resource reclamation after detachment remains a browser concern; no current product defect asserted. Wall-clock rollback can reject weather freshness while weather/radar retry gates remain closed; exact-source gates were exercised under XF02, without native browser/provider qualification.
- **Findings.** [PRA-F-16](docs/audit/post-rlgwo/FINDINGS.md#pra-f-16)
- **R0034 sky-physics registry pass (2026-11-14; documentation only, codes unchanged; accepted, issue 101, [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103)).**
  Geographic calculation, from source on main `91c60ed2` (`fetchRadar` ~L1551-1583, `wxRadarSample` ~L1522-1550).
  Current state recorded; owner decision D-32-1 A2 (disable live radar acquisition, R0032) is not yet implemented.
  - Projection: Web Mercator tile at fixed zoom 6 (n = 64): fx = (lon + 180)/360·n,
    fy = (1 − ln(tan φ + sec φ)/π)/2·n; tile (⌊fx⌋, ⌊fy⌋); URL `host + path + /256/6/x/y/2/1_1.png`.
  - Sample window: pixel (⌊(fx−x)·256⌋, ⌊(fy−y)·256⌋), 7×7 neighbourhood clipped at the tile edge (no neighbour
    tile is fetched, so `sampledCount` falls below 49 near edges); a pixel counts when alpha > 40; outputs
    `{returnCount, sampledCount, coverage, meanAlpha}` only.
  - Guards: only finiteness of fx/fy. Source arithmetic (not executed): latitudes beyond ±85.05° give a tile row
    outside 0..63 (for example φ = 89° → row −17), and longitude 180 gives column 64; both are dispatched.
  - Admission: same captured target (generation, lat, lon) and attempt eligibility before and after decode; TTL
    20 min; no consumer beyond `qaState().wxTruth` (`radarPrecipNow()` is 0).
  - Tests: `tests/r000c-weather.test.cjs` "R001E both real acquisitions preserve coordinate" (six mid-latitude tile
    cases), `tests/r000d-weather.test.cjs`. Gaps: no polar/antimeridian tile case.
  - Risks routed: R0032 (radar/storage).
- **R0032 (issue 99), branch `claude/r0032-location-retention-20261115` (not merged; no independent review yet).** Owner decision D-32-1 = A2 (issue 99 comment of 2026-11-12) and registry candidate CI-05 (comment of 2026-11-14). Documented: [R0032](docs/state-contracts/R0032.md) §1 (machine RA) and DESIGN "Radar acquisition is disabled in the product". Enforced: `fetchRadar()` is the product gate, evaluating `radarAcquisitionEnabled()` (the literal `RADAR_ACQUISITION.enabled=false`, read by no URL, fragment or configuration field) before `retryGate("radar")`; the three product callers (boot, `startWeather`, loop poll) are unchanged and issue zero RainViewer requests. The acquisition is retained as `acquireRadar()` for test harnesses only (the r000c fixture binds it explicitly); on that path host admission (exact allowlisted origin `https://tilecache.rainviewer.com`, seeded from repository fixtures and unverified against the provider; frame path one `/v2/radar/<id>` segment, never `.`/`..`) and tile-index validation (longitude +180 wraps to column 0; longitude outside [-180, 180] and rows/columns outside [0, 64) rejected) settle `rejected` with a reason and dispatch no Image. `qaState().wxTruth` reports `radarAcquisition {enabled:false, reason}`. Verified by: `tests/radar-acquisition-scope.test.cjs` (R32-02 boot + 60 modelled minutes + location change + 3 h idle: 0 radar requests; R32-03 fragment/config negatives and source search; R32-04 ten host and ten frame-path rejections; CI-05 ±86°, +180, ±180 pair, out-of-domain; RED on the base tree for 29 of 32) and mutants a, b, b2, f, f2 killed; native request log in the contract §6. Unresolved: allowlist unverified against the provider; the frozen V1 page keeps its own radar requests (out of scope). Proposed status (effective on acceptance): D EIV / I EEV / V EEV.

<a id="ism-wx-005"></a>
### ISM-WX-005 — Cloud publication authority receipt (weather → cloud consumers)

- **PROPOSED — R002F-A2 displayed-state candidate (2026-12-01).** The held visual pair and eased cloud deck carry no authority. The inherited §10 weather-facts publisher and terminal factual withdrawal remain independent. See [R002F §11](docs/state-contracts/R002F.md#11-r002f-a2-committed-displayed-state) and its linked evidence/assertion inventory. No accepted registry code or browser qualification is changed.

- **PROPOSED — R002F-A2 consumer boundary.** An active rain/snow effect requires the existing compatible scene and cloud receipt. An origin receipt can identify an earlier still-eligible record during a compatible refresh. Cloud painting can mutate `_colDens` without changing the last completed column snapshot. The snapshot's separate qualification and fallback are recorded in [ISM-SKY-004](#ism-sky-004). [R002F §10](docs/state-contracts/R002F.md#10-r002f-a2-immediate-weather-facts)

Original audit: **new (NEW-B-02 + NEW-D-02; carries the NF02 resolution)** · Lane papers: [B](docs/audit/post-rlgwo/lanes/B-weather-location.md), [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **EIV / HRS / HRS** · Historical disposition: *new*

- **Scope and decision.** Whether weather-derived cloud coverage, raster and effects may remain published.
- **Sources.** `src/native/index.html` `_cloudPublication` … `cloudPublicationCurrent` ~L2685-2752, `withdrawWeatherEffects` ~L2722-2729, `applyCloudState` ~L3222-3241, no-model branch L3491, per-frame reconcile L3880, `paintClouds` ~L2818, `beginSkyScene` ~L2230; consumers `real-sky/native-host.mjs`, `native-preview-host.mjs`, `native-composition.mjs` ~L132; hooks `real-sky/native-host-hooks.js` ~L12-13
- **State dimensions.** receipt `{revision, state: uninitialised|eligible-published|withdrawn-unavailable|superseded, reason, target, lane, sourceValidAt, retrievedAt, conditionState}`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | complete atmosphere, available decision | — | `eligible-published` |
  | decision unavailable / lane / target / scene / mode change / lease expiry | — | withdraw: zero coverage/density/canvas, effects off, header repainted |
  | identical republication | — | same receipt |
  | healthy A→B refresh | A still selected and `model()!==null` | A retained until full paint |

- **Guards.** decision availability, target and lane match
- **Actors and ownership.** painter, renderer owners (via `reconcileClouds`)
- **Effects.** cloud pixels, header, CSS effects
- **Invariants.** no cloud pixel published without a current receipt at final publication
- **Failure and recovery.** withdrawal immediate (truth over continuity)
- **Invalid, duplicate, stale or concurrent risks.** healthy-refresh retention depends on the prayer timetable (by R000B policy); renderer capture step has write effects (PRA-F-15); quarter-hour withdrawal/snap (PRA-F-03)
- **Status evidence.** D: `docs/state-contracts/R000B*.md` · I: NF02 bypass removed (no-model branch reconciles, L3491) · V: before/after + mutants + hosted Chromium; Firefox/WebKit withdrawal not observed
- **Work orders.** R000B (issue 11, PR 72, merge da126880)
- **Accepted evidence.** weather-no-timetable-*, r000b-remaining, r000b-sky-withdrawal, native-weather-withdrawal (pass); 7 mutation discriminators; hosted Chromium cells; independent review (certificate issue 11)
- **Tests.** `tests/weather-no-timetable-*.test.cjs`, `tests/r000b-*.test.*`, `tests/real-sky/native-weather-withdrawal.test.mjs`
- **Unknowns.** hidden-card retention of the old deck until resume (certificate issue 11 §5)
- **Findings.** [PRA-F-03](docs/audit/post-rlgwo/FINDINGS.md#pra-f-03), [PRA-F-15](docs/audit/post-rlgwo/FINDINGS.md#pra-f-15), [PRA-F-32](docs/audit/post-rlgwo/FINDINGS.md#pra-f-32)
 - **R002F (issue 96), branch `claude/r002f-weather-renewal-20261113` (not merged; independent review of `95a17e08` MERGE-READY with advisories, folded in; the option D round awaits re-review).** The cloud publication receipt, withdrawal order and snap-on-first-establishment are preserved unchanged; a renewal re-establishes through them. Verified by: R2F-02/03/09 (withdrawn on the first frame after the step, deck/particles/header absent until the renewed decision, field seed and population equal before and after). Proposed status: codes unchanged.

<a id="ism-wx-006"></a>
### ISM-WX-006 — Weather target capture and location provenance

Original audit: **new (NEW-B-03)** · Lane papers: [B](docs/audit/post-rlgwo/lanes/B-weather-location.md) · Status D / I / V: **PEX / PEX / EEV** · Historical disposition: *new*

- **Scope and decision.** The immutable target a weather/radar record belongs to.
- **Sources.** `src/native/index.html` `captureWeatherTarget` ~L1384-1395, `weatherTargetSame` ~L1396, `currentWeatherTarget` ~L1397-1404
- **State dimensions.** cached target keyed by CONFIG identity, evidence identity, generation, lat, lon
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | CONFIG identity, evidence identity, generation, lat or lon changes | — | new captured target (primitive copy); future `acquiredAt` → null (L1393) |
  | comparison | — | `weatherTargetSame` = generation + lat + lon |

- **Guards.** future `acquiredAt` → null
- **Actors and ownership.** weather/radar loaders
- **Effects.** record target
- **Invariants.** storage/save never renews a fix
- **Invalid, duplicate, stale or concurrent risks.** none found
- **Status evidence.** D: comments, issue 35 · I: partly explicit · V: unit + mutation
- **Work orders.** R0023 (issue 35, before f71fef6c)
- **Accepted evidence.** r0023-metadata 31/31, r0023-mutations (all caught)
- **Tests.** `tests/r0023-metadata.cjs`, `tests/r0023-mutations.cjs`
- **Observed facts.** live lane never uses device precision
- **Hypotheses.** none (lane B)
- **Unknowns.** none recorded by lane B

<a id="ism-wx-007"></a>
### ISM-WX-007 — Location evidence normalisation and persistence provenance

Original audit: **new (NEW-B-04)** · Lane papers: [B](docs/audit/post-rlgwo/lanes/B-weather-location.md) · Status D / I / V: **IMS / PEX / PEX** · Historical disposition: *new*

- **Scope and decision.** How acquisition evidence survives normalise/save/load without being renewed or upgraded.
- **Sources.** `src/native/config.js` `normalizeLocationEvidence` ~L56-85, `loadLocal`/`saveLocal` ~L219-245, `applyHashPrefs` ~L357-362
- **State dimensions.** source {hash, manual, place, browser-geolocation, coarse-ip, legacy, unknown}; intent {fixed-site, device-position, coarse-area, unknown}
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | browser claim without raw evidence | — | `legacy` |
  | future/non-positive fix time | — | null |
  | save | — | raw evidence and `origin` kept; browser source rewritten to `manual` |

- **Actors and ownership.** config module
- **Effects.** stored record
- **Invariants.** evidence never asserts "here now"
- **Failure and recovery.** backward wall correction demotes a saved fix to unknown time (fail-closed)
- **Invalid, duplicate, stale or concurrent risks.** in-memory `source:"localStorage"` survives a successful Reset (OM-04, PRA-F-04)
- **Status evidence.** D: comments · I: partly explicit · V: unit
- **Work orders.** R0023; R0026 (issue 68)
- **Accepted evidence.** r0023-*, location-admission-*
- **Tests.** `tests/r0023-*.cjs`, `tests/location-admission-*.test.cjs`
- **Observed facts.** a backward wall correction demotes a saved browser fix to unknown time on every normalise (fail-closed) (lane B)
- **Hypotheses.** none (lane B)
- **Findings.** [PRA-F-04](docs/audit/post-rlgwo/FINDINGS.md#pra-f-04)
- **R0030 storage-marker row (issue 97, OM-04), branch `claude/r0030-settings-reset-authority-20261114` (merged as pull request 129, main `2722590f`; accepted, issue 97, [R0030 final certificate](https://github.com/theislampill/salah_widget/issues/97#issuecomment-6889975516)).** Documented: [R0030 contract](docs/state-contracts/R0030.md) §2. Enforced: after a successful Reset clear the runtime marker `CONFIG.source==="localStorage"` reverts to the record's `origin` with `savedAt:null` (classifier-neutral: `origin||source` unchanged), so `_setLocationSaved`, the pin name/ARIA and `qaState().config.configSource` stop claiming the cleared record until a later successful save. Verified by: ES30-06 (incl. classifier `none`), mutant `stale-storage-marker` killed, native cell R3 (3 engines). The entry's evidence-normalisation rows are not this work order's and keep their status. Codes unchanged.
  - Status accepted (R0030 final certificate): the marker row documented and enforced; other rows and the codes unchanged.

<a id="ism-wx-008"></a>
### ISM-WX-008 — Site elevation dual custody

Original audit: **new (NEW-B-05)** · Lane papers: [B](docs/audit/post-rlgwo/lanes/B-weather-location.md) · Status D / I / V: **IMS / IMS / IMS** · Historical disposition: *new*

- **Scope and decision.** Surface elevation from the weather response, used by native atmosphere and the CP9 renderer.
- **Sources.** `src/native/index.html` `siteElev` L1291, writer L1467, readers ~L3083, ~L3192; CP9 `_cp9SiteElevation` `real-sky/native-host-hooks.js` ~L5-9, ~L23, injected by `tools/build_native.py` ~L69-71
- **State dimensions.** legacy scalar {0, last response elevation}; CP9 {null, frozen {heightM, generation, lat, lon}}
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | accepted-attempt response with current or track | no eligibility or target binding | legacy updated |
  | eligible adoption | — | CP9 copy updated and bound |
  | `resetForNewLocation` | — | legacy NOT reset (L3717-3726) |

- **Guards.** CP9: generation + coordinates + selected current
- **Actors and ownership.** `fetchWeather`
- **Effects.** star haze/blur factors
- **Invariants.** CP9 consumption requires a match
- **Failure and recovery.** none: the legacy scalar is simply overwritten by the next accepted response or kept
- **Invalid, duplicate, stale or concurrent risks.** A's elevation persists for B when B's weather fails (PRA-F-17)
- **Status evidence.** D: comments · I: legacy implicit · V: legacy none
- **Accepted evidence.** CP9 copy: `tests/real-sky/cp9-elevation.test.mjs`; legacy none
- **Tests.** `tests/real-sky/cp9-elevation.test.mjs`
- **Observed facts.** integrator confirmed L1467 and the reset body
- **Hypotheses.** visual effect small
- **Unknowns.** visual magnitude
- **Findings.** [PRA-F-17](docs/audit/post-rlgwo/FINDINGS.md#pra-f-17)
- **R0032 (issue 99), branch `claude/r0032-location-retention-20261115` (not merged; no independent review yet).** Documented: [R0032](docs/state-contracts/R0032.md) §2 (machine EL). Enforced: the legacy `siteElev` is bound to the coordinates of the response that carried it (`_siteElevAt`); the legacy atmosphere (`altClarity`) and the debug read-out read `siteElevation()`, which is 0 m (the documented default) while the current coordinates differ. Units/method changes at unchanged coordinates keep the value (P2). Binding rule A → B → A: A's own admitted value is read again at A while the slot still holds it; once B was admitted, A reads 0 m until A is re-admitted. The CP9 `acceptedElevation` lease is untouched (P4). Verified by: `tests/site-elevation-binding.test.cjs` (seven cases; RED on main for four) incl. atmosphere equality of A → B (B cached, refresh failing) with a cold B load; mutants c, c2 killed; `tests/real-sky/cp9-elevation.test.mjs` unchanged and green. Proposed status (effective on acceptance): D EIV / I EEV / V EEV.

<a id="ism-wx-009"></a>
### ISM-WX-009 — Forecast-track preview substitution, live return and sky-identity churn

Original audit: **new (NEW-B-06 + NEW-D-01)** · Lane papers: [B](docs/audit/post-rlgwo/lanes/B-weather-location.md), [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / IMS / PEX** · Historical disposition: *new*

- **Scope and decision.** In explicit preview (`ADVANCING`/`_clockPreview`) the current record is replaced each render by an interpolated forecast object that the sky snapshot also consumes.
- **Sources.** `src/native/index.html` `wxAt` ~L1556-1570, `syncWeather` ~L1573-1581 (called from `render` ~L3485), live return in `SalahClock.set` ~L3772; `real-sky/native-host-hooks.js` ~L42; `real-sky/native-contract.mjs` `nativeIdentity` ~L8
- **State dimensions.** `weather.src` {current, sim, forecast}; object identity changes every render while a track exists
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | render in preview | track target matches | `weather=wxAt(simNow())` (new object) |
  | new object | — | new native identity → lifecycle epoch++ → refined `clear` + preview re-render |
  | explicit live return | `src==="forecast"` | `weather=null; loadWx(); fetchWeather()` |

- **Guards.** track target; real time never substitutes
- **Actors and ownership.** `render`
- **Effects.** weather record, refined sky lifecycle
- **Invariants.** output labelled SIM/forecast preview
- **Invalid, duplicate, stale or concurrent risks.** refined frames never accepted once one worker render exceeds 1000/rate ms, and not reported as `rate-throughput` (PRA-F-10); no track age bound (PRA-F-25)
- **Status evidence.** D: comments · I: implicit · V: unit for substitution only
- **Accepted evidence.** r0024-weather, hotfix-prayer-weather (substitution); none for the sky interaction
- **Tests.** `tests/r0024-weather.test.cjs`, `tests/hotfix-prayer-weather.test.cjs`
- **Observed facts.** probe D (re-run, sanitised path): worker 300 ms → 0 accepted at rate 10; 800 ms → 0 at rate 2 and 10; 1200 ms → 0 at rates 1, 2, 10; constant weather accepted at every rate; `rate-throughput` never reported
- **Hypotheses.** mechanism behind the recorded "refined sky can stay pending at `timeScale` ≥ 2" observation
- **Unknowns.** native worker durations by device
- **Findings.** [PRA-F-10](docs/audit/post-rlgwo/FINDINGS.md#pra-f-10), [PRA-F-25](docs/audit/post-rlgwo/FINDINGS.md#pra-f-25)
 - **R002F preview-range rows (issue 96), branch `claude/r002f-weather-renewal-20261113` (not merged; independent review of `95a17e08` MERGE-READY with advisories, folded in; the option D round awaits re-review).** Documented: [R002F contract](docs/state-contracts/R002F.md) §3 and DESIGN (preview bullet). Enforced: `wxTrackRange`; `syncWeather` replaces the substitute with an explicit unavailable marker (`code:null`, `previewRange`, `src:"forecast"`) before the first or after the last hourly point; the preview branch of `selectedWeather` never presents it; a preview-lane shortcut line in `retryGate` keeps preview request counts as before; `wxAt` itself unchanged. Verified by: `tests/weather-preview-range.test.cjs` (R2F-12 inside bit-identical / before-first / after-last / running past the end; R2F-12a live return requests in the same call; R2F-12b frozen out-of-track 2 min; mutant 15e killed). Residuals: the last in-track value stays presented until the next render (< 1 simulated second); between frames a frozen preview's poll may hold a live record in `weather` that no frame presents; a preview without any track keeps the accepted R0024 behaviour (current record shown). Identity churn stays R0034. Proposed status (effective on acceptance) for the range rows: D EIV / I EEV / V EEV.
- **R0034 (issue 101), branch `claude/r0034-refined-sky-identity-20261113` (merged as pull request 121, main `bf79d00f`; independently reviewed).** Churn interface only: the interpolated record is unchanged (R002F owns track age); the refined identity now consumes only `src`, `temp` (°C) and `vis` (aerosol term), so interpolation of `rh`/`cloud`/`wind`/`code` cannot starve the refined sky, and a consumed-input churn is reported as `target-churn` instead of "refining…" ([R0034](docs/state-contracts/R0034.md) §1.1-1.2). Status accepted (R0034, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103); the branch above was merged as pull request 121 and delivered, main `bf79d00f`): codes unchanged; interface documented.

<a id="ism-wx-010"></a>
### ISM-WX-010 — Coarse location provider cascade and whole-body deadline

Original audit: **C02** · Lane papers: [B](docs/audit/post-rlgwo/lanes/B-weather-location.md) · Status D / I / V: **EIV / HRS / HRS** · Historical disposition: *resolved and independently verified*

- **Scope and decision.** Permission-free area detection at boot (local/preferLocal without saved config) and on Reset.
- **Sources.** `src/native/config.js` `coarseDetect` ~L251-304, admission ~L87-115; callers `src/native/index.html` ~L3792-3809, ~L4130
- **State dimensions.** provider {GeoJS, ipinfo}; attempt {pending, ok, transport, http, parse, admission, timeout}; result {ok, failed}
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | per provider | `Promise.race` with 6 s deadline | any stage failure advances |
  | exhaustion | — | `{ok:false,status:"failed"}` |

- **Guards.** `admitCoordinates` before `normalize`; no clamping
- **Actors and ownership.** boot, Reset
- **Effects.** detected config
- **Invariants.** exactly one adopted result per invocation; deadline owns headers+body+parse
- **Failure and recovery.** late work cannot trigger a second fallback
- **Invalid, duplicate, stale or concurrent risks.** a provider reporting `0,0` would be admitted (speculative); `_autoDetectStatus` boot-only (OM-05)
- **Status evidence.** D: `docs/state-contracts/R0026.md` · I: CF04 fixed · V: before/after tests + mutants + stubbed native + independent review
- **Work orders.** R0026 (issue 68, merge 7f2e8d16); R001F (issue 31, before)
- **Accepted evidence.** location-admission-outcomes/mutations, r001f-deadline 13/13; independent delivery review rejected 999/999, hex, exponent, Infinity (certificate issue 68 §2)
- **Tests.** `tests/location-admission-*.test.cjs`, `tests/r001f-deadline.cjs`, `tests/r001f-mutations.cjs`
- **Observed facts.** v1 copy (`v1/config.js`) frozen; CF09 remains there (ISM-V1)
- **Hypotheses.** a provider that reports `0,0` for unknown IPs would be admitted (speculative; no provider contacted)
- **Unknowns.** GeoJS `accuracy` unit
- **Original catalogue contract** ([C02 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/config.js#L230-L270); carried forward for reference, not re-derived):
  - States: GeoJS pending; ipinfo pending; accepted; failed
  - Transitions: start GeoJS; non-OK, parse error or deadline advances to ipinfo; exhaustion returns failed; successful parser output passes only null/NaN gate then normalize clamps coordinates and returns success; current deadline owns headers, body and parse; frozen v1 clears deadline on headers
  - Invariants: Exactly one adopted result per invocation; stale underlying work cannot start a second fallback in current code; Provider-derived coordinates should identify a valid measured position before normalization
  - Recovery: Current abort plus rejection timer bounds body wait; timers cleared on settlement. No caller cancellation argument; builder discards stale completion. Frozen v1 can remain pending on stalled JSON body.
  - Original evidence: evidence/probes/configuration/results.json (source-bound VM doubles; no native browser/network/install qualification)
  - Original remaining risk: External availability, true geographic accuracy and browser abort implementation were not tested.
- **Findings.** [PRA-F-15](docs/audit/post-rlgwo/FINDINGS.md#pra-f-15)

<a id="ism-wx-011"></a>
### ISM-WX-011 — Forward geocoder aggregate completion

Original audit: **C03** · Lane papers: [B](docs/audit/post-rlgwo/lanes/B-weather-location.md) · Status D / I / V: **EIV / HRS / HRS** · Historical disposition: *resolved and independently verified*

- **Scope and decision.** Distinguishes matches, no-match and unavailable for a place search.
- **Sources.** `src/native/config.js` ~L364-457 (`_nomCands`, `_zipCand`, `geocodeSearchDetailed`, lossy `geocodeSearch`)
- **State dimensions.** status {not-requested, matches, no-match, unavailable}; coverage {null, complete, partial, none}
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | search | — | Nominatim (+ Zippopotam for Canadian FSA) each raced against one shared 8 s rejecting deadline |
  | Zippopotam HTTP 404 | — | no-match (owner decision A1) |
  | any provider failure | — | coverage partial/none; no no-match conclusion |

- **Guards.** shared 8 s rejecting deadline; Zippopotam 404 = no-match
- **Actors and ownership.** settings, builder
- **Effects.** candidates
- **Invariants.** any failure prevents a no-match conclusion
- **Failure and recovery.** superseded lookups run to their deadline (bounded)
- **Invalid, duplicate, stale or concurrent risks.** Nominatim `class` vs `category` naming may make the preference inert (PRA-F-30)
- **Status evidence.** D: R0026 · I: CF06 fixed · V: tests + delivery review
- **Work orders.** R0026 (issue 68)
- **Accepted evidence.** location-admission-*, r000f-intent 21/21; delivery review: HTTP 503 → unavailable, `[]` → no-match
- **Tests.** `tests/location-admission-*.test.cjs`, `tests/r000f-intent.cjs`
- **Observed facts.** caller owns adoption; no query or body persisted (lane B)
- **Hypotheses.** none (lane B)
- **Unknowns.** provider field naming
- **Original catalogue contract** ([C03 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/config.js#L333-L376); carried forward for reference, not re-derived):
  - States: short query; providers pending; candidates; empty result
  - Transitions: query shorter than two characters returns empty; query starts Nominatim and Canadian FSA fallback when applicable; Promise.all waits; errors map to empty arrays; dedupe and home-country ordering return candidate list; finally clears timer
  - Invariants: No application location is applied by this helper; caller owns adoption; Transport failure and genuine zero matches currently have identical outward shape
  - Recovery: Abort after eight seconds; catch returns empty. There is no independent rejecting deadline if a fetch/body ignores abort. Retry is a new query; no explicit cancellation API.
  - Original evidence: evidence/probes/configuration/results.json (source-bound VM doubles; no native browser/network/install qualification)
  - Original remaining risk: Candidate range/finite validation is weak like C02; current fixtures do not establish provider or accessibility behavior.
- **Findings.** [PRA-F-30](docs/audit/post-rlgwo/FINDINGS.md#pra-f-30)
- **R0031 (issue 98).** D: [R0031 contract](docs/state-contracts/R0031.md) §2 records the `jsonv2` field name from Nominatim documentation and server source at `edbe8c7d` (not observation). I: `_nomCands` reads `category` only when `class` is absent (D-31-4 A); a `class`-carrying item ranks as before; status/coverage/admission unchanged. V: `R31-08` rows (city selected with either key; RED with `category` at `91c60ed2`) and the class-only mutant. Unresolved: the deployed service's actual bytes.
- **Proposed status (effective on acceptance).** D / I / V **EIV / HRS / HRS** (unchanged codes; PRA-F-30 remedied at documentation-level evidence).

<a id="ism-wx-012"></a>
### ISM-WX-012 — Browser location and permission request completion

Original audit: **C04** · Lane papers: [B](docs/audit/post-rlgwo/lanes/B-weather-location.md) · Status D / I / V: **PEX / PEX / EEV** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Adopting a device position with its original age.
- **Sources.** `src/native/config.js` `geolocate`, `permissionState` ~L306-327; evidence ~L78-82
- **State dimensions.** unsupported | requesting | fix admitted | invalid coordinates | error(code); permission {granted, prompt, denied, unknown}
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | browser callback | — | `admitCoordinates` → evidence with original `pos.timestamp` and accuracy |
  | invalid coordinates / error code | — | refused; caller reports the error |

- **Guards.** `maximumAge` 10 min, timeout 10 s
- **Actors and ownership.** settings GPS, builder
- **Effects.** evidence with original timestamp/accuracy
- **Invariants.** a cached fix keeps its original age
- **Invalid, duplicate, stale or concurrent risks.** caller awaits an unbounded `permissions.query` before applying (PRA-F-29)
- **Status evidence.** D: R0026, comments · I: partly explicit · V: stubbed native
- **Work orders.** R0026 (issue 68)
- **Accepted evidence.** unit + native with stubbed geolocation
- **Tests.** `tests/location-admission-*.test.cjs`
- **Observed facts.** the GPS caller awaits `permissionState()` after a successful fix before applying it (S:4111)
- **Hypotheses.** none (lane B)
- **Unknowns.** real permission prompt
- **Original catalogue contract** ([C04 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/config.js#L58-L85); carried forward for reference, not re-derived):
  - States: unsupported; requesting; fix; denied/error; permission known/unknown
  - Transitions: unsupported API resolves error; browser success returns coordinates/evidence; browser error maps code; request defaults to ten-second timeout and maximum cached age ten minutes; permission query failure becomes unknown; current evidence normalizer demotes unsupported historical browser claims; V1 lacks evidence fields
  - Invariants: A cached browser fix is not a live GPS claim; owner must be checked after every await in the caller
  - Recovery: Browser owns timeout/callback lifecycle; no caller abort primitive. Permission failure is unknown. Synchronous provider exceptions can reject the wrapper promise.
  - Original evidence: Parent intent/reset cohorts; static callback review
  - Original remaining risk: No native permission prompt, hardware position, iframe permissions or secure-context test.
- **Findings.** [PRA-F-29](docs/audit/post-rlgwo/FINDINGS.md#pra-f-29)
- **R0031 (issue 98), GPS slice — owner decision D-31-3 = A ([comment 6878230757](https://github.com/theislampill/salah_widget/issues/98#issuecomment-6878230757)).** D: [R0031 contract](docs/state-contracts/R0031.md) §3 (machine GP: publish first, diagnostic afterwards; invariants G1-G6; R0030 call-site interaction). I: `_usePrecise` publishes an admitted fix (or reports a failure) once `geolocate` settles and the owner holds, without awaiting `permissionState()`; the diagnostic then writes only `_geoPermission` ("unknown" until it settles; rejection/unsupported/never-settling stay "unknown"; a newer intent discards it; it never retracts the fix). V (candidate branch, not independently verified): 12 VM rows `R31-07 …` (7 RED on `cd0d53c4`), 5 killed GPS mutants incl. issue mutant (e), native `run_r0031_native.cjs --cells gps` 21/21 in Chromium/Firefox/WebKit with main failing gps-never and reset-gps-never; ledger entry R31-L01 retired. Unresolved: independent review and delivery; real browser permission prompts are not exercised (stubbed).
- **Proposed status (effective on acceptance).** D / I / V **EIV / HRS / EEV**; the cells above stay at the audit baseline until independent review and acceptance.

## Configuration, settings and builder (`ISM-CFG`)

<a id="ism-cfg-001"></a>
### ISM-CFG-001 — Configuration resolution, effect classification, apply generation and boot sequence

Original audit: **N01** · Lane papers: [A](docs/audit/post-rlgwo/lanes/A-prayer-time.md), [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **EIV / EEV / EIV** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** How much a proposed configuration invalidates (none / presentation / broad), and when the first scene and providers start.
- **Sources.** `src/native/index.html` `q`, `bindConfig` ~L677-690, `CONFIG_EFFECTS` ~L697-708, `classifyConfigChange` ~L721-741 (gen ~L4250), `buildSceneOnce`, `resetForNewLocation`, `applyConfig` ~L3711-3760 (gen ~L7162), `boot` ~L3779-3849; contract `docs/state-contracts/R0003.md`
- **State dimensions.** accepted `CONFIG` vs live scalars; `_cacheTz`; `_cfgMode` {bare, hardcoded, local, preferLocal}; `_autoDetectStatus`; `_runtimeGeneration`; change path {none, presentation, broad}; boot phase
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `applyConfig(cfg)` | classified before `saveLocal` rewrites source/savedAt | path selected |
  | none | all classified keys equal | `CONFIG=cfg` only |
  | presentation | only label/time/datefmt/appearance differ | rebinds 4 scalars, `_renderDirty`; no generation, `bindConfig`, reset or provider work |
  | broad | target/calc/tz/units/lp/seed/evidence/unknown key differs, Reset, or no config | generation++ → `bindConfig` → `resetForNewLocation` → `startWeather` → `await loadPrayerData` → recheck → loop |
  | boot/apply continuation after await | `generation!==_runtimeGeneration` | abandoned |

- **Guards.** pure frozen classifier; unknown key or evidence field fails closed to broad
- **Actors and ownership.** URL hash, settings close-save, Reset, coarse detect
- **Effects.** generation bump cancels all four request slots (ISM-PRAY-002)
- **Invariants.** a display-only edit preserves adopted `tz`, `_cacheTz`, request owners and sky; Reset is always broad
- **Failure and recovery.** `_commitSettings` calls `applyConfig` fire-and-forget without a rejection handler (PRA-F-33); bare mode never starts the loop
- **Invalid, duplicate, stale or concurrent risks.** broad `bindConfig` resets `tz` to the hint (ISM-PRAY-009); `units` restarts prayer and radar (PRA-F-20)
- **Status evidence.** D: R0003 contract · I: classifier explicit, boot phase implicit · V: unit + mutation + independent review; native on earlier bytes
- **Work orders.** R0003 (issue 3, PR 79, merge a4766a1b; fix a06957c6); R0026 (settings search only)
- **Accepted evidence.** config-effects-state 35/35, config-effects-mutations 21/21, r0003-ownership 24/24, native-appearance-currentness 15/15; native local headless observation + independent delivery review (certificate 6805636415) on earlier `index.html` bytes
- **Tests.** `tests/config-effects-*.test.cjs`, `tests/r0003-ownership.test.cjs`, `tests/native-appearance-currentness.test.cjs`
- **Observed facts.** probe A P4 (re-run): label+time change keeps requests 2 / generation 0; Reset → generation 1, +1 request
- **Hypotheses.** hidden first load defers the first prayer acquisition (double-rAF yield)
- **Unknowns.** native visible flash on broad applies
- **Original catalogue contract** ([N01 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L667-L704); carried forward for reference, not re-derived):
  - States: unresolved/bare; local coarse detection pending; usable target pending initial admission; scene built once; boot yielded; providers pending; render loop active; superseded; invalid simulation/incomplete target; appearance-only update
  - Transitions: resolve at script evaluation → bind configuration and mode; shared module validates, legacy fallback is conditional compatibility; boot captures generation → begin initial scene → optionally await coarse detection; stale generation cannot bind results; usable target → build deterministic scene once, render pending prayer/header and preview → consume initial-document warrant → two rAFs plus MessageChannel task → recheck generation → start weather/radar and await prayer → recheck before loop start; appearance-only apply → update CONFIG and dataset without request invalidation; other apply → beginRuntimeGeneration → bind → reset location-owned presentation → start weather/prayer → eligible completion starts singleton loop
  - Invariants: An obsolete boot/apply continuation cannot become current after A→B→A. A declared appearance-only change preserves provider-adopted timezone and request ownership. Scene construction is idempotent across configuration updates.
  - Recovery: Incomplete/invalid targets remain unavailable and expose settings where mode permits. Invalidating generation cancels request attempts; coarse detection is logically discarded by generation checks. Failed/no coarse result reports status, opens settings, starts available loop. Scene-built flag is set only after both builders return. Page lifetime is the terminal owner.
  - Original evidence: {'relevant_existing_files': ['tests/r0003-ownership.test.cjs', 'tests/r0004-boot-day.test.cjs', 'tests/r0004-currentness-controls.test.cjs', 'tests/native-appearance-currentness.test.cjs', 'tests/real-sky/native-startup-critical-path.test.mjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'No real browser scheduling or first-painted-pixel proof. Legacy module-missing configuration differs from normalized path. Parent owns broad-reset defect decision; no duplicate finding asserted here.'}
  - Original remaining risk: No real browser scheduling or first-painted-pixel proof. Legacy module-missing configuration differs from normalized path. Parent owns broad-reset defect decision; no duplicate finding asserted here.
- **Findings.** [PRA-F-20](docs/audit/post-rlgwo/FINDINGS.md#pra-f-20), [PRA-F-33](docs/audit/post-rlgwo/FINDINGS.md#pra-f-33)
- **R002C boot/apply continuation (issue 93), branch `claude/r002c-prayer-isolation-20261113` (not merged; no independent review yet).** Documented: [R002C contract](docs/state-contracts/R002C.md) §1.3 (B-1..B-4). Enforced: the optional calls in `boot` (scene begin, scene builders, Moon geometry, weather start, first render, preview), `resetForNewLocation` (header, scene begin, builders, Moon geometry), the weather start and incomplete-entry render of the settings apply, the loader's first renders, and `SalahClock.set` (real-sky invalidate, preview clear, scene begin, render, notify) are contained and recorded; `finishInitialSkyDocument` contains its Moon call and still retires the initial head before the first await. R0003 classification and generation abandonment unchanged. Verified by: R2C-04, R2C-07, mutant m5 killed; r0003-ownership, r0011, config-effects-state, native-first-paint, native-startup-critical-path unchanged. Codes unchanged.
- **R0030 commit-failure row (issue 97), branch `claude/r0030-settings-reset-authority-20261114` (merged as pull request 129, main `2722590f`; accepted, issue 97, [R0030 final certificate](https://github.com/theislampill/salah_widget/issues/97#issuecomment-6889975516)).** Documented: [R0030 contract](docs/state-contracts/R0030.md) §3. Enforced: the settings close-save and the deferred Reset commits go through `_applySettings`, which observes the `applyConfig` promise; `_resetLocal` awaits its apply in `try/catch`; a rejection is logged once and reported in the existing status/live region (G3-a) while the published persistence outcome stays. Classifier, `CONFIG_EFFECTS` and `applyConfig` unchanged. Verified by: `tests/r0030-reset-authority.test.cjs` ES30-12 (five injected callees on close-save, one on Reset, withdrawal), the ES30-11 table in the contract, mutants `drop-apply-catch`/`drop-reset-catch` killed, native cell ES30-12; config-effects-state, config-effects-mutations, r0003-ownership unchanged. Codes unchanged.
  - Status accepted (R0030 final certificate): the failure row "commit rejection observed" added; codes unchanged (already EIV / EEV / EIV).

<a id="ism-cfg-002"></a>
### ISM-CFG-002 — Configuration persistence and mode resolution

Original audit: **C01** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *partly resolved*

- **Scope and decision.** Which configuration the widget starts from and what is stored.
- **Sources.** `src/native/config.js` `parseHash` ~L118-137, `normalize` ~L140-160, `validate` ~L163, `serialize` ~L182-206, storage ~L211-249, `resolve` ~L333-353, `applyHashPrefs` ~L357
- **State dimensions.** mode local > preferLocal > hardcoded > bare; stored record {absent, valid v1, invalid, unreadable}; `source` vs `origin`; `savedAt`; cache namespaces `salah:*`, `salahwx:*` (OM-03)
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | script evaluation | — | `resolve` (synchronous) |
  | save | — | `{ok,savedAt}` / `{ok:false,error}` |
  | Reset | — | `clearLocal` removes only the config key; `salah:*`/`salahwx:*` keys remain (OM-03) |

- **Guards.** version gate `v===1`; `validate` requires coordinates; `tz` accepted by `parseHash` but never written by `serialize` (OM-02)
- **Actors and ownership.** config module, settings, builder
- **Effects.** `salah_widget:config:v1` and per-location caches
- **Invariants.** no accessor throws to its caller
- **Failure and recovery.** parse/version/validation failure → null (no diagnostic); no `storage` or `hashchange` listener: another tab's change or a hash-only change applies only on reload
- **Invalid, duplicate, stale or concurrent risks.** coarse detection at boot is bound but not persisted (re-detects each load); cache keys grow without eviction and carry coordinates (PRA-F-17)
- **Status evidence.** D: comments + R0026/R0003 rows · I: partly explicit · V: unit
- **Work orders.** R0026 (admission); R0010, R0011 before
- **Accepted evidence.** r0010-preferences 9/9, r0011-storage 18/18, location-admission-*
- **Tests.** `tests/r0010-preferences.cjs`, `tests/r0011-storage.cjs`
- **Observed facts.** only `removeItem` calls: `clearLocal` (~L247) and the storage probe (~L215)
- **Hypotheses.** none (lane C)
- **Unknowns.** native blocked/partitioned storage
- **Original catalogue contract** ([C01 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/config.js#L88-L219); carried forward for reference, not re-derived):
  - States: absent; valid saved; unreadable/invalid saved; hardcoded; local; preferLocal; bare
  - Transitions: resolve: local selects saved or detection; preferLocal selects saved then baked coordinates then detection; coordinate hash selects hardcoded; absent coordinates/flags selects bare; save normalizes/stamps and attempts one record write; browser acquisition is persisted with legacy-compatible source plus provenance; clear removes current key and returns success/error; serialize controls preference and coordinate inclusion
  - Invariants: Saved preferences intentionally win in local/preferLocal; no implicit merge of fresh embed defaults over an existing viewer record; Storage errors return an explicit result; normalization is not an independent machine; acquisition metadata does not establish a live sensor
  - Recovery: Parse/version/storage failures yield no saved config; save/clear return errors to caller. No timed expiry of stored location; new caller action is recovery.
  - Original evidence: Parent: intent21/21, reset9/9, preferences cohort has fixture drift; read tests/r0010-preferences.cjs for saved-preference precedence
  - Original remaining risk: Native storage restrictions and multi-document concurrent writes were not exercised; invalid numeric source admission must be fixed at boundaries without changing legacy normalization indiscriminately.
- **Findings.** [PRA-F-17](docs/audit/post-rlgwo/FINDINGS.md#pra-f-17)
- **R0032 retention dimension (issue 99), branch `claude/r0032-location-retention-20261115` (not merged; no independent review yet).** Owner decisions D-32-2 = B and D-32-3 = A (issue 99 comment of 2026-11-12). Documented: [R0032](docs/state-contracts/R0032.md) §3 (machine CR); README "Cache retention" (the "without scanning, purging" sentence amended per D-32-2 B). Enforced: `evictUnusableLocationCaches()` runs at most once per document, only after the first successful fresh prayer (`saveCache`) or weather cache write, never on the boot selection path; prefix-exact `salah:`/`salahwx:`; removes unreadable entries, weather receipts outside six hours or in the future, prayer records dated before UTC day − 2; never the selected `cacheKey()`/`wxKey()`, other prefixes, V1 keys or `salah_widget:config:v1`; re-reads before removal; at most 256 removals; every storage exception contained. Reset (`clearLocal`) unchanged: caches survive (D-32-3 A; any Reset integration is R0030's). Verified by: `tests/cache-retention.test.cjs` (eight cases; RED on main for five) and mutants d, e, e2, g, h, i killed; R0004/r0011 storage suites green. Unresolved: a cross-tab writer between re-read and removal (narrowed, not excluded); usable entries for other locations persist until they expire. Proposed status (effective on acceptance) for the retention dimension: D EIV / I EEV / V EEV; other dimensions unchanged.

<a id="ism-cfg-003"></a>
### ISM-CFG-003 — Settings disclosure, focus, dirty form and close-save

Original audit: **N20** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **EIV / EEV / EIV** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Opening, editing and auto-saving the in-widget settings panel.
- **Sources.** `src/native/index.html` `_enableSettingsAffordance` ~L4008, `_wireSettings` ~L4044-4094, `_commitSettings` L4097-4104, `_openSettings`/`_closeSettings` ~L4145-4164
- **State dimensions.** `_setOpen`, `_setSession`, `_setDirty`, `_setFocusTimer`, `_setLastFocus`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | open | — | session++, populate, focus timer |
  | close/Escape | dirty and valid | commit (auto-save), restore focus |
  | any input | — | dirty |
  | Reset during open panel | — | `_setDirty` not cleared (PRA-F-04) |

- **Guards.** `validate`
- **Actors and ownership.** user
- **Effects.** `applyConfig(cfg,{save:true})`
- **Invariants.** close is auto-save (intentional)
- **Invalid, duplicate, stale or concurrent risks.** `_resetLocal` never clears `_setDirty`, so close can commit pre-Reset coordinates (PRA-F-04); `_setLocationSaved` derives from a stale `CONFIG.source` after Reset (OM-04)
- **Status evidence.** D: comments + R000F/R0011 certificates · I: partly explicit · V: unit
- **Work orders.** R0003 (close-save classification)
- **Accepted evidence.** r000f-intent, r000f-reset 9/9, r0011-storage
- **Tests.** `tests/r000f-*.cjs`, `tests/r0011-storage.cjs`
- **Observed facts.** reverted edits still close-save, as the `none` path with a persistence outcome (lane C)
- **Hypotheses.** none (lane C)
- **Unknowns.** native tab order and screen reader
- **Original catalogue contract** ([N20 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L3673-L3679); carried forward for reference, not re-derived):
  - States: unavailable in configured mode; closed/wired; open/current session; delayed focus pending; dirty valid form; dirty invalid form; unchanged normalized form; closing/committing; focus restored
  - Transitions: permitted local/preferLocal mode enables idempotent pointer/keyboard affordance; wire registers form/keyboard handlers once; open increments session, invalidates location lookups, repopulates state, captures prior focus, removes covered buckle from tab order, sets class, and schedules30ms first-field focus guarded by current open session; input marks dirty and location/pref edits update their own ownership versions; Tab traps modal boundaries; close/Escape increments session, invalidates lookup/timer, commits only changed normalized valid values, removes class and restores interactive buckle or prior focus
  - Invariants: A closed/superseded panel cannot receive its old delayed focus or lookup result. One form edit has one normalized commit. Close is intentionally auto-save, including Escape; this is not a cancel affordance.
  - Recovery: Invalid/incomplete form is not saved; reopening repopulates applied configuration. No-op normalized edits avoid reset. Apply errors/persistence are separate status owners. Timers are cleared on close/reopen; DOM listeners live once per page. Real keyboard/focus behavior still needs native proof.
  - Original evidence: {'relevant_existing_files': ['tests/r000f-intent.cjs', 'tests/r0010-preferences.cjs', 'tests/r0011-storage.cjs', 'tests/r000f-reset.cjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'No native tab-order, screen-reader announcement, zoom, delayed focus or incomplete-form usability proof. Native screenshots cannot be inferred from DOM mocks.'}
  - Original remaining risk: No native tab-order, screen-reader announcement, zoom, delayed focus or incomplete-form usability proof. Native screenshots cannot be inferred from DOM mocks.
- **Findings.** [PRA-F-04](docs/audit/post-rlgwo/FINDINGS.md#pra-f-04)
- **R0030 (issue 97), branch `claude/r0030-settings-reset-authority-20261114` (merged as pull request 129, main `2722590f`; accepted, issue 97, [R0030 final certificate](https://github.com/theislampill/salah_widget/issues/97#issuecomment-6889975516)).** Documented: [R0030 contract](docs/state-contracts/R0030.md) §2. Enforced: a successful Reset clear clears `_setDirty` (pre-dispatch edits discarded, as the completed Reset already did); while Reset owns the location, close commits only post-dispatch field edits, merged into the Reset target once it lands (G1-A); a target that lands during a later panel session is held until that session closes; reopen overlays pending post-dispatch edits; a denied clear keeps `_setDirty`. Verified by: ES30-02/04/08/13 cases; mutants `keep-pre-dispatch-dirty`, `dirty-cleared-before-clear-result`, `close-ends-reset`, `drop-deferred-edits`, `reopen-loses-pending-edits`, `held-never-released`, `later-session-rewrite` killed; r000f-reset 9/9 and r000f-intent 21/21 unchanged; r0011-storage 18/18 with one amended case (contract §5); native cells R1, R2. PRA-F-04 corrected on the candidate. Codes unchanged.
  - Status accepted (R0030 final certificate): D EIV / I EEV / V EIV (settings disclosure, dirty form and close-save rows; review was by a separate model context, evidence VM-level and native with every provider stubbed).

<a id="ism-cfg-004"></a>
### ISM-CFG-004 — Settings place search, GPS, candidate cycling and Reset intent

Original audit: **N21** · Lane papers: [B](docs/audit/post-rlgwo/lanes/B-weather-location.md), [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *partly resolved*

- **Scope and decision.** Lookup ownership and the last-explicit-intent rule for location in the settings panel.
- **Sources.** `src/native/index.html` state ~L3907-3911, `_invalidateSetLocation`/`_captureSetLookup`/`_ownsSetLookup` ~L3942-3946, `_runSetSearch` ~L3976, `_showSetCand` ~L3990, label input L4063-4066, `_usePrecise` ~L4105-4121, `_resetLocal` L4122-4144
- **State dimensions.** owner `{session, edit, seq}`; candidates; `_setLocationEvidence/_Origin/_Saved`; `_setPrefVersions`; `_geoPermission`, `_geoLastError`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | Reset | `clearLocal` ok | publish "cleared" → coarse detect → owner check → merge newer prefs → `applyConfig(c,{save:false,reset:true})` → owner check → repopulate |
  | label/lat/lon input during Reset | — | continuation invalidated (label too, despite the comment at L4063) |
  | close during Reset | `_setDirty` | commits stale pre-Reset coordinates (PRA-F-04) |

- **Guards.** owner checks after each await
- **Actors and ownership.** user, coarse detect, GPS
- **Effects.** runtime config, storage
- **Invariants.** claimed: the last explicit location intent wins (violated, PRA-F-04)
- **Failure and recovery.** detect failure → "Enter your location."
- **Invalid, duplicate, stale or concurrent risks.** runtime ≠ storage after Reset + close (F-C04); stale "Saved browser position" label (OM-04); `_geoLastError` sticky (OM-05)
- **Status evidence.** D: R000F/R0026 contracts state the intent rule the code does not keep on this path · I: partly explicit · V: unit + mutation; reset-then-dirty-close untested
- **Work orders.** R0026 (issue 68); R0003 (`reset:true`); R000F
- **Accepted evidence.** r000f-intent 21/21, r000f-reset 9/9, config-effects-*, r0003-ownership; stubbed native (R0026 ES26-13)
- **Tests.** `tests/r000f-intent.cjs`, `tests/r000f-reset.cjs`
- **Observed facts.** probes C reset-close/reset-label (re-run): close re-persists lat 24.4672 method 3 after Reset; typing a name during Reset's apply await reverts the runtime from 40.7 to 24.4672
- **Hypotheses.** none (lane C)
- **Unknowns.** native behaviour
- **Original catalogue contract** ([N21 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L3708-L3760); carried forward for reference, not re-derived):
  - States: manual location; place query pending; candidate set owned; cycling current candidates; typed-label intent; GPS request pending; permission receipt pending; precise evidence acquired; reset clear failed; reset coarse detection pending; reset applying with newer preference merge; stale result discarded
  - Transitions: location edit invalidates pending search/candidates; coordinate edits revoke prior location evidence while label-only edits preserve coordinate provenance; Enter valid query captures session+edit+sequence; successful result is usable only for exact owner; repeat Enter cycles owned candidates, Shift+Enter declares typed-label intent; explicit GPS action captures owner → await geolocation → recheck → await permissionState → recheck → publish original acquisition evidence or owned failure; reset clears persistence first; failure stops. Successful clear captures preference versions, awaits coarse detection, merges later user preferences before apply, rechecks after await, repopulates and restores still-newer preference edits
  - Invariants: Last explicit location intent wins across out-of-order/ABA results and open-close cycles. Reset location authority does not overwrite preferences edited after dispatch or during apply. Saving/reusing GPS coordinates must not renew acquisition time or accuracy.
  - Recovery: Lookup failures produce owned text status and preserve prior selected input. Logical invalidation discards network/GPS completion; config.js owns physical request cancellation/timeout. Candidate state is cleared on edit/close/reset. Reset clear failure does not silently replace persisted settings with a new location.
  - Original evidence: {'relevant_existing_files': ['tests/r000f-intent.cjs', 'tests/r000f-reset.cjs', 'tests/r0010-preferences.cjs', 'tests/r0003-ownership.test.cjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Browser permission prompts, geolocation denial timing, real geocoder results and native focus during reset unverified. Physical cancellation and evidence normalization are cross-lane dependencies.'}
  - Original remaining risk: Browser permission prompts, geolocation denial timing, real geocoder results and native focus during reset unverified. Physical cancellation and evidence normalization are cross-lane dependencies.
- **Findings.** [PRA-F-04](docs/audit/post-rlgwo/FINDINGS.md#pra-f-04)
- **R0030 (issue 97), branch `claude/r0030-settings-reset-authority-20261114` (merged as pull request 129, main `2722590f`; accepted, issue 97, [R0030 final certificate](https://github.com/theislampill/salah_widget/issues/97#issuecomment-6889975516)).** Documented: [R0030 contract](docs/state-contracts/R0030.md) §2. Enforced: Reset has its own owner `_setReset`, ended only by a newer explicit location intent (coordinate input, a shown place-search candidate, an adopted GPS fix, another Reset whose clear succeeded); display-name edits (G2-i), close and reopen keep it; result adoption keeps the `{session,edit,seq}` guards; in `preferLocal` mode the Reset target follows `SalahConfig.resolve` with storage cleared, so a hash site makes no coarse request (G5-a, N1); detection failure returns authority to the visible form when the dispatching panel is open (G1b-a), otherwise applies recorded edits session-only with no reopen (G1a-A1). Review round: the search start, an empty search, the pin click and a refused GPS request leave Reset in force (issue table; contract §8); `_usePrecise` is unchanged. Owner clarification of G2-i (2026-11-14): text submitted as a search stays an unresolved query, never persisted as the display name, until a candidate is shown, the field is edited again or Shift+Enter keeps it (contract §8; cases Q1–Q13; the same rename on the non-Reset close-save path is fixed by the same change). Verified by: ES30-03/05/08a/10 cases; mutants `label-ends-reset`, `coordinate-keeps-reset`, `candidate-keeps-reset`, `search-start-ends-reset`, `gps-fix-keeps-reset`, `gps-click-ends-reset`, `held-no-owner-check`, `unconditional-detect`, `failure-reopens-form-authority` killed; native cells R2, N1, ES30-08a. Codes unchanged.
  - Status accepted (R0030 final certificate): D EIV / I EEV / V EEV. The proposed V EIV is not applied: place search, GPS and geocoder behaviour were exercised only against stubs (no real provider, permission prompt or geolocation), and the GPS function is reserved for R0031.

<a id="ism-cfg-005"></a>
### ISM-CFG-005 — Persistence outcome and persistent warning publication

Original audit: **N22** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Never claim persistence after a failed save, nor clearing after a failed reset.
- **Sources.** `src/native/index.html` `_persistenceMessage` ~L3915 … `_publishPersistence` ~L3934-3940
- **State dimensions.** `_persistOutcome{operation, status: saved|cleared|session-only|reset-failed, error}`; `_storageErr`; hint; buckle `persist-warning`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | save ok | — | `saved` |
  | save failure | — | `session-only` + persistent warning (gear `!`) |
  | Reset clear ok / failure | — | `cleared` / `reset-failed` |

- **Actors and ownership.** `applyConfig`, `_resetLocal`
- **Effects.** status text, gear `!`
- **Invariants.** the hint composes with the outcome, not over it
- **Invalid, duplicate, stale or concurrent risks.** `qaState()` performs a storage write probe (PRA-F-15)
- **Status evidence.** D: R0011 certificate · I: explicit · V: unit + mutation
- **Work orders.** none after f71fef6c (R0011 before)
- **Accepted evidence.** r0011-storage 18/18, r0011-mutations
- **Tests.** `tests/r0011-storage.cjs`
- **Observed facts.** after Reset + close during detection the status keeps "Detecting your area…" while runtime keeps the old site (probe C P2)
- **Hypotheses.** none (lane C)
- **Original catalogue contract** ([N22 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L3676-L3707); carried forward for reference, not re-derived):
  - States: no outcome; saved; cleared; session-only after failed save; reset-failed with saved settings retained; panel hint with persistence warning still visible
  - Transitions: save or reset result → sanitize bounded display error and assign semantic outcome; live region, form status and closed-panel affordance publish together; failed save keeps runtime changes usable for session while exposing persistence failure; failed clear stops reset coarse-detection continuation; subsequent successful outcome clears warning; ordinary hint updates compose with persistence message rather than erase it; closing panel preserves warning affordance
  - Invariants: Runtime configuration success and persistence success are different facts. A failed save may not claim settings will survive reload. Failed reset must not claim saved settings cleared. Async place hints must not overwrite a persistent storage failure.
  - Recovery: User can retry save/reset; new outcome supersedes old warning. Missing storage becomes an explicit unavailable result. Sanitized UI error is bounded40characters while raw error code remains diagnostic. Cross-tab storage updates are not live-subscribed; reload resolution belongs to config lane.
  - Original evidence: {'relevant_existing_files': ['tests/r0011-storage.cjs', 'tests/r000f-reset.cjs', 'tests/native-appearance-currentness.test.cjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Actual blocked/quota storage and closed-panel accessibility rendering were not exercised in a native browser. Config module persistence implementation is separately audited.'}
  - Original remaining risk: Actual blocked/quota storage and closed-panel accessibility rendering were not exercised in a native browser. Config module persistence implementation is separately audited.
- **Findings.** [PRA-F-04](docs/audit/post-rlgwo/FINDINGS.md#pra-f-04), [PRA-F-15](docs/audit/post-rlgwo/FINDINGS.md#pra-f-15)
- **R0030 (issue 97), branch `claude/r0030-settings-reset-authority-20261114` (merged as pull request 129, main `2722590f`; accepted, issue 97, [R0030 final certificate](https://github.com/theislampill/salah_widget/issues/97#issuecomment-6889975516)).** Documented: [R0030 contract](docs/state-contracts/R0030.md) §2–3. Enforced: after Reset + close the runtime no longer keeps the old site with a storage claim: the target lands after close, or the next open reports "Enter your location."; the outcome text composes the persistence fact with the G3 failure line; R0011 semantics (actual storage results, session-only warning, failed clear keeps bytes) unchanged. Verified by: ES30-08a/09/12 cases; native cells ES30-09, ES30-08a, ES30-12. The `qaState` storage-probe row stays R0036's. Codes unchanged.
  - Status accepted (R0030 final certificate): D EIV / I EEV / V EEV. The proposed V EIV is not applied: the Reset/close outcome rows are independently verified, but the persistence rows were exercised only against stubbed storage (no real quota or storage failure), so the entry stays at EEV for V.
- **R0036 (issue 103), branch `claude/r0036-diagnostic-purity-20261115` (not merged; no independent review yet).** Storage-probe row only (owner decision G2 = a). `qaState().config.storageAvailable` keeps its key with non-writing semantics (read-only `getItem` check); `config.storage` = `{readable, reason, basis, lastWrite, lastWriteState}` from `_persistOutcome` (R0011), `not-attempted-in-this-document` before any write. `SalahConfig.storageAvailable()` keeps its write-probe semantics for explicit callers and is not edited. Verified (VM): R36-01 (0 storage operations over 100 reads), R36-02 (quota-full store reported readable; blocked store unreadable with `SecurityError`; last write outcome reported). See [R0036 contract](docs/state-contracts/R0036.md).
  - Proposed status (effective on acceptance), storage-probe row: D EIV / I EEV / V EIV.


<a id="ism-cfg-006"></a>
### ISM-CFG-006 — Document-hash direct reads parallel to the resolved CONFIG (seed, diagnostics)

Original audit: **new (NEW-C-01)** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **EIV / IMS / IMS** · Historical disposition: *new*

- **Scope and decision.** Consumers that read `URLSearchParams(location.hash)` instead of `CONFIG`.
- **Sources.** `src/native/index.html` `q` ~L677; `seed` reads ~L2190, ~L2759, ~L2772; SIM/debug flags ~L770ff
- **State dimensions.** two authorities for `seed`: fragment vs `CONFIG.seed`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `seed` differs in a proposed config | — | classified broad (S:707) although no runtime consumer reads `CONFIG.seed` |
  | boot | — | renderer seeds read from the fragment (S:2190, S:2759, S:2772) |

- **Actors and ownership.** renderer
- **Effects.** cloud/star seeds
- **Invalid, duplicate, stale or concurrent risks.** `CONFIG.seed` has no runtime consumer yet a `seed` difference is classified broad (PRA-F-20)
- **Status evidence.** D: R0003 table row · I: implicit · V: none
- **Work orders.** R0003 (table row admits it)
- **Accepted evidence.** table test only
- **Observed facts.** the settings form always proposes `CONFIG.seed` (S:4026)
- **Hypotheses.** low materiality: the form always proposes `CONFIG.seed`
- **Findings.** [PRA-F-20](docs/audit/post-rlgwo/FINDINGS.md#pra-f-20)
- **R0030 decision record (issue 97, owner G4 = retain).** `units`/`lp`/`seed` stay on the broad path (R0003 D3/D4); the two `seed` authorities (renderers read the fragment, settings carry `CONFIG.seed`) are recorded with the reconsideration trigger in [R0030 contract](docs/state-contracts/R0030.md) §5. No product change, no performance claim. Codes unchanged.
  - Status accepted (R0030 final certificate): D: EIV; I and V unchanged.

<a id="ism-cfg-007"></a>
### ISM-CFG-007 — Builder mode, form, serialisation and preview publication

Original audit: **C05** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **EIV / HRS / HRS** · Historical disposition: *resolved and independently verified*

- **Scope and decision.** When the builder issues a new preview navigation and what the export contains.
- **Sources.** `src/native/builder.html` `formConfig` ~L205, `hash` ~L212, `snippet` ~L215, `issued`/`previewIdentity` ~L223, `draftInvalid` ~L229, `refuseInvalid` ~L245, `issuePreview` ~L257, `update` ~L263, `setMode` ~L271
- **State dimensions.** draft; validity; export `#code`; issue receipt `issued{identity,src,allow,hash,rev}`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | equivalent input/change | identity equal | export refreshed, no navigation |
  | genuine change | — | one `issuePreview` (`allow` before `src`) |
  | invalid draft | — | export and preview retained; Copy/Open/Install refuse |
  | Refresh | — | re-issue last valid with new `?r=` |

- **Guards.** one serializer (`SalahConfig.serialize`)
- **Actors and ownership.** user
- **Effects.** iframe navigation, snippet
- **Invariants.** iframe 325×530; `allow="geolocation"` only in local mode; `issued` never means loaded
- **Failure and recovery.** throwing `src` setter leaves no record
- **Invalid, duplicate, stale or concurrent risks.** the serializer never emits `tz`, so every portable embed boots on the default hint (OM-02, PRA-F-08)
- **Status evidence.** D: R000F · I: CF05 fixed · V: before/after native control + mutants + review
- **Work orders.** R000F (issue 15, PR 80, merge 32f97b06)
- **Accepted evidence.** builder-preview-publication(+mutations) pass; native Chromium 148 / Firefox 153 on byte-identical builder `873e8ded…`; independent exact-tree review PASS_WITH_FINDINGS
- **Tests.** `tests/builder-preview-publication*.test.cjs`
- **Observed facts.** `serialize` (`config.js` ~L182-206) contains no `tz` (integrator check); with `SalahConfig` absent, `draftInvalid` returns `[]` and the builder issues a bare `base?r=0#`; `locate`'s `auto` parameter is never passed `true` (lane C)
- **Hypotheses.** none (lane C)
- **Unknowns.** headed device behaviour
- **Original catalogue contract** ([C05 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/builder.html#L198-L254); carried forward for reference, not re-derived):
  - States: portable; local; edited; preview navigating
  - Transitions: mode click/arrow selects enabled radio and updates mode prose, iframe permission and serializer; input and change each synchronously regenerate output and navigate preview with a new revision; reload forces preview; open uses stable URL; installer carries the current serialized hash; date pattern synchronizes select/custom field
  - Invariants: Output, open URL and installer hash share the serializer; iframe remains325x530; Local omits location and explicitly includes selected method/units/appearance; saved runtime preferences may still win by design
  - Recovery: No preview load/error acknowledgment or preview cancellation state. Field values are normalized; a subsequent edit replaces output. Open/download navigation is manual handoff.
  - Original evidence: evidence/probes/configuration/results.json (source-bound VM doubles; no native browser/network/install qualification); Parent radio8/8, effects3/3, intent21/21; read preferences tests
  - Original remaining risk: The navigation count is measured in a DOM double; bandwidth/CPU savings and visual behavior are projections requiring native validation.
- **Findings.** [PRA-F-08](docs/audit/post-rlgwo/FINDINGS.md#pra-f-08)
- **R0031 (issue 98) note.** Export consumer only: in local mode a builder coordinate edit or GPS fix no longer reaches the reverse lookup, so it cannot change the exported method (D-31-1 A; [R0031 contract](docs/state-contracts/R0031.md)). Serialiser, preview issuance and the 325×530 wrapper are unchanged.

<a id="ism-cfg-008"></a>
### ISM-CFG-008 — Builder edit ownership, candidate cycle and automatic fills (reverse geocode)

Original audit: **C06** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *partly resolved*

- **Scope and decision.** Which asynchronous completion may write the builder form.
- **Sources.** `src/native/builder.html` `captureLookup/ownsLookup` ~L330, `doSearch` ~L353, `fillNameFromCoords` L383-398, lat/lon input L399, `locate` ~L496, `detectArea` ~L514
- **State dimensions.** `locationEdit`, `srchSeq`, candidates, timers (1 s, 700 ms, 4 s), `labelAuto`/`methodAuto`, `builderLocation`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | coordinate edit | — | `builderLocation=null`; reverse lookup after 700 ms |
  | reverse reply | `ownsLookup` | any JSON adopted; `methodAuto` → `continentCode==="NA"?"2":"4"` (L395) |

- **Guards.** owner check after each await
- **Actors and ownership.** user, BigDataCloud
- **Effects.** label, method, export
- **Failure and recovery.** failures swallowed (L397)
- **Invalid, duplicate, stale or concurrent risks.** error body flips the auto method (PRA-F-05); local-mode dimmed coordinates still sent to BigDataCloud
- **Status evidence.** D: R000F/R0026 · I: ownership explicit, reverse transport implicit · V: reverse error path untested
- **Work orders.** R0026; R000F
- **Accepted evidence.** r000f-intent, r000f-mutations, location-admission-*
- **Tests.** `tests/r000f-intent.cjs`
- **Observed facts.** probe C reverse-error (re-run): `{status:429}` body changes export `method=2` → `method=4`; reset-close P3: one reverse request from a dimmed local-mode edit
- **Hypotheses.** none (lane C)
- **Unknowns.** real provider error body shape
- **Original catalogue contract** ([C06 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/builder.html#L258-L343); carried forward for reference, not re-derived):
  - States: idle; debounced; lookup pending; single/multiple candidate; browser fix pending; reverse pending; startup coarse pending; stale completion
  - Transitions: label/coordinate edits reset timers and invalidate older owners; captures bind edit plus sequence; forward completion requires current owner; candidates cycle only for same query/owner; coordinates invalidate acquisition provenance; browser, reverse and startup coarse completion require current owner; automatic label/method change only while auto flags remain true
  - Invariants: A completion from an older user intent cannot overwrite a newer draft; display-name edits preserve acquisition evidence intentionally
  - Recovery: Failure feedback expires only for current owner; stale work is ignored but generally not aborted. Reverse lookup has no timeout, so retained transport may outlive the draft; later edit invalidates adoption.
  - Original evidence: Parent intent21/21/reset9/9; source ordering inspection
  - Original remaining risk: Provider requests persist after invalidation. Bounded transport cancellation could reduce work but must preserve the ownership checks.
- **Findings.** [PRA-F-05](docs/audit/post-rlgwo/FINDINGS.md#pra-f-05)
- **R0031 (issue 98) — documented / enforced / verified.** D: [R0031 contract](docs/state-contracts/R0031.md) §1 (machine RV: request, outcome, per-field admission, mode epoch, transitions, invariants I1-I5). I: `admitReverse` + `fillNameFromCoords` require `r.ok===true`, a plain-object body within one 8 s aborting deadline, and admit label / two-letter `countryCode` / `/^[A-Z]{2}$/` `continentCode` separately (policy NA → 2 else 4 unchanged); local mode sends no reverse request and a mode change supersedes a pending one; the R000F `ownsLookup` gate is unchanged. V: `tests/builder-reverse-admission.test.cjs` (RED 36 failures at `91c60ed2`, GREEN on the candidate) and 9 killed mutants in `tests/builder-reverse-admission-mutations.test.cjs` (including both mode-epoch halves); native builder cells PASS in Chromium, Firefox and WebKit, with the `91c60ed2` control failing the non-OK, empty-body and local-mode cells (`tools/qa/run_r0031_native.cjs`, `docs/state-contracts/evidence/R0031/native/`). Unresolved: independent acceptance; real provider error bodies (not needed: admission is positive-only).
- **Proposed status (effective on acceptance).** D / I / V **EIV / HRS / EEV**; the cells above stay at the audit baseline until independent review and acceptance.

<a id="ism-cfg-009"></a>
### ISM-CFG-009 — Clipboard attempts, fallback and expiring feedback

Original audit: **C07** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **PEX / EEV / EEV** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Copy outcomes per button.
- **Sources.** `src/native/builder.html` `copyText` ~L450-468, `copyActions`/`copyArtifact` ~L471-491
- **State dimensions.** per-button `{seq,timer}`; disabled; tip; recovery box
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | copy on a button | — | attempt sequence++; textarea fallback removed in `finally`; recovery box keeps the payload |
  | `refuseInvalid` on the same button | — | earlier attempt abandoned |

- **Guards.** sequence
- **Actors and ownership.** user
- **Effects.** clipboard, tips
- **Invariants.** an older attempt cannot touch a newer one; textarea removed in `finally`
- **Failure and recovery.** recovery box keeps the payload
- **Invalid, duplicate, stale or concurrent risks.** a "copied ✓" tip can outlive a later invalid draft (R000F F4)
- **Status evidence.** D: comments + R0012 · I: explicit · V: unit + mutation
- **Work orders.** R000F (`refuseInvalid`)
- **Accepted evidence.** r0012-clipboard 11/11, r0012-effects 3/3, mutation suites
- **Tests.** `tests/r0012-*.cjs`
- **Hypotheses.** none (lane C)
- **Unknowns.** native clipboard permission
- **Original catalogue contract** ([C07 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/builder.html#L392-L435); carried forward for reference, not re-derived):
  - States: idle; clipboard pending; fallback copying; success feedback; manual recovery
  - Transitions: click captures payload/current attempt, disables button, clears old feedback; clipboard success or exception is fenced; fallback textarea/execCommand only proceeds for current attempt; matching completion enables button, updates status/focus, starts attempt-owned expiry; failure exposes selected manual payload
  - Invariants: Older attempt cannot erase feedback or focus from a newer attempt; temporary textarea is removed even on exception
  - Recovery: Clipboard rejection uses fallback; fallback false/throw becomes explicit manual copy. Timers are cleared on new attempt and fenced at expiry.
  - Original evidence: Parent clipboard11/11; static review
  - Original remaining risk: Native clipboard permission and actual system clipboard content were not tested; each button intentionally has an independent owner.

<a id="ism-cfg-010"></a>
### ISM-CFG-010 — Builder ↔ widget preview handoff and the 325×530 geometry contract

Original audit: **new (NEW-C-02; extended by OM-06)** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md), [G](docs/audit/post-rlgwo/lanes/G-omission-pass.md) · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *new*

- **Scope and decision.** How a builder draft reaches a running widget and where the card geometry is fixed.
- **Sources.** `src/native/builder.html` `base` ~L201, iframe ~L166-167, snippet ~L215; `presets/salah-widget.tablissng.json` ~L9; `README.md` ~L564-575; geometry literals (OM-06) `src/native/index.html` ~L482, ~L520-554, ~L2072, ~L2088, ~L2986; `real-sky/native-contract.mjs` ~L20, `native-host.mjs`, `native-composition.mjs`, `native-first-paint.mjs`, `native-preview.mjs`, `native-host-hooks.js` ~L35
- **State dimensions.** preview `base?r=N#hash`; no `hashchange` listener (reload required); same-origin iframe (no sandbox)
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | builder issues `base?r=N#hash` | — | the widget reloads and reads only the fragment (no `hashchange` listener) |

- **Actors and ownership.** builder
- **Effects.** preview widget; in `#local=1` the preview uses and can write the visitor's own saved settings
- **Invariants.** 325×530 in builder iframe, snippet, README current snippets and preset (AGENTS forbidden regression)
- **Invalid, duplicate, stale or concurrent risks.** README V1 snippet is 330×534 and says "change only `src`" for the current version (PRA-F-18); the same literal is duplicated across renderer modules without a shared constant (OM-06)
- **Status evidence.** D: AGENTS rule contradicted by the README V1 snippet · I: static literals · V: current snippets only
- **Work orders.** R000F (ES0F-15)
- **Accepted evidence.** R000F invariants scenario (current snippets only); native layout cell
- **Tests.** R000F `invariants` scenario
- **Observed facts.** README L570 `width:330px;height:534px`, L575 "change only `src`" (integrator check); values agree across modules at baseline (OM-06)
- **Status accepted (R0037, issue 104).** Owner decision DG2 (amendment R0037-A1): the frozen V1 README snippet stays 330×534, V1's card-plus-drop-shadow footprint (native comparison: 3,102 pixels differ inside the card box at 325×530); the 325×530 rule applies to the current widget. On the R0037 slice-2 branch the README states the current-version size and no longer says "change only `src`", AGENTS.md names the V1 snippet as the documented exception, and the R000F `invariants` scenario asserts the current-version size statement. This removes the contradiction that made D DWE; status accepted on R0037's acceptance ([R0037 final certificate](https://github.com/theislampill/salah_widget/issues/104#issuecomment-6844814360)): D / I / V **PEX / PEX / PEX** (the renderer-literal census OM-06 stays with R0034).
- **Findings.** [PRA-F-18](docs/audit/post-rlgwo/FINDINGS.md#pra-f-18)
- **R0034 (issue 101), branch `claude/r0034-refined-sky-identity-20261113` (merged as pull request 121, main `bf79d00f`; independently reviewed).** Renderer-literal facet only: `tests/real-sky/native-geometry-census.test.mjs` pins every `325`/`530` literal per renderer module against the `.c` 325×530 card rule and rejects near-miss literals (mutant M8 killed). Builder/README/preset contract unchanged (R000F; README V1 snippet is R0037). Status accepted (R0034, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103); the branch above was merged as pull request 121 and delivered, main `bf79d00f`): codes unchanged for the other facets; renderer-literal facet V EEV. The machine-level codes of this entry are unchanged.

<a id="ism-cfg-011"></a>
### ISM-CFG-011 — Diagnostic-input override surface (`sim*`, `debug*`, `qa`, `timeScale`, `motion`)

Original audit: **new (independent review omission)** · Lane papers: none (added by the integrator after the independent review) · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *new*

- **Scope and decision.** Fragment parameters that replace or suppress real time, weather, Moon and optics inputs; read from any URL, with no host or mode gating.
- **Sources.** `src/native/index.html` `SIM` object L769-784 (`simTime`, `simWx`, `simTemp`, `simMoon`, `simWax`, `simMoonAlt`, `simMoonH`, `simFeels`, `simWind`, `simWindDir`, `simHumid`, `simCloud`, `simPrecip`); `DEBUGLAYERS`/`DEBUGMOON`/`DEBUGDAWN`/`DEBUGOPTIC`/`QA`/`DEBUGMOTION`/`MOTIONFULL` L791-798; `timeScale` → `TIMESCALE` L926-928; consumers `retryGate` L1273, `selectedWeather` L1380, `radarEvidence` ~L1486, `syncWeather` L1574, decision lane L1719, `startWeather` SIM record L3654-3665, Moon override L2022/L2064, `DEBUGOPTIC` L3156, `QA` L3784, `cloudAuthorityMode` L2690, `qaState` `simulated` L3578
- **State dimensions.** per parameter: absent | present (value); derived lanes: weather lane {live, preview (`SIM.wx`/ADVANCING/`_clockPreview`), simulation-fixture}; clock mode (ISM-PRAY-001)
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `simWx` present at boot | — | `startWeather` builds a synthetic record `src:"sim"` (L3654-3665); `retryGate` returns `suppressed-by-mode` (L1273), so no weather is fetched |
  | `simWx` present | — | `selectedWeather` returns the record without source/receipt age checks (L1380); the decision lane is `preview` (L1719) |
  | `simMoon*` present | — | illuminated fraction/waxing/geometry replaced (L2022, L2064) |
  | `debugOptic=<name>` | — | the named optic branch forced (L3156) |
  | `qa=1` | — | boot resets `lastWxAt`/`lastWxTry` (L3784) |
  | `simTime` / `timeScale` | — | frozen or advancing explicit clock (ISM-PRAY-001); forecast substitution (ISM-WX-009) |

- **Guards.** none on the origin of the URL: parameters are read from the fragment of any page load, including a production embed; parsing only (`q.get`)
- **Actors and ownership.** whoever writes the iframe `src` fragment; the builder's `serialize` emits none of these parameters (`config.js` L182-206)
- **Effects.** weather header, clouds, precipitation, lightning, Moon, optics and clock change without real acquisition
- **Invariants.** the header's accessible label says "SIM weather preview: …" in the preview lane (L1823); `qaState` reports `simulated` (L3578)
- **Invalid, duplicate, stale or concurrent risks.** the visible header shows only the icon (`#wi` text) and temperature (`#wt`, L1833); the "SIM" provenance is in the title/ARIA label only, and no visible marker appears for `simWx` alone (`.simclock` shows only for explicit clock modes, L3774) (PRA-F-38)
- **Status evidence.** D: inline comments L762-768 and AGENTS.md debugging recipes (documented as intended) · I: parameters explicit, no gating · V: unit suites drive the parameters; no test of production-URL exposure
- **Work orders.** R000B/R000D/R0024 consume it (lane flags); no work order owns it
- **Accepted evidence.** AGENTS.md recipes; `qaState().wxTruth`; unit suites that drive `simWx` (e.g. `tests/weather-retry-clock-state.test.cjs` asserts `suppressed-by-mode`)
- **Tests.** `tests/weather-retry-clock-state.test.cjs` (`suppressed-by-mode`), `tests/r0024-weather.test.cjs`, `tests/hotfix-prayer-weather.test.cjs` (SIM lanes)
- **Observed facts.** integrator read L762-798, L1273, L1380, L1823, L1833, L3654-3665, L3784
- **Hypotheses.** a copied debugging URL deployed as an embed would show synthetic weather indefinitely
- **Unknowns.** whether any shipped preset or README recipe is used as a production embed with these parameters
- **Findings.** [PRA-F-38](docs/audit/post-rlgwo/FINDINGS.md#pra-f-38)
- **R0036 (issue 103), branch `claude/r0036-diagnostic-purity-20261115` (not merged; no independent review yet).** Owner decision G1 = A recorded (issue 103, "Owner decisions recorded — R0036", 2026-11-12): the existing overrides are retained and documented; no visible SIM badge or indicator. Provenance stays non-visual and truthful: header title/ARIA ("SIM weather preview"), the `.simclock` read-out of an advancing clock, and `qaState().cache.simulated`/`overrides`/`inertOverrides`, which now name every effective override (simWx and modifiers, simTime, simMoon/simWax, simMoonAlt/simMoonH, debugOptic with a force name, explicit timeScale, runtime clock control). Documented in AGENTS.md and DESIGN.md (URL parameters); N4 (frozen clock, prayer state and countdown under `simTime` without `timeScale`, no visible marker) is documented, not changed. See [R0036 contract](docs/state-contracts/R0036.md).
  - Proposed status (effective on acceptance): D EIV (decision recorded) / I PEX (unchanged by design) / V EIV for the provenance surfaces (R36-06).


## Sky, cloud, star and optical rendering (`ISM-SKY`)

<a id="ism-sky-001"></a>
### ISM-SKY-001 — Sky scene identity, first-document warrant and renderer-surface commit

Original audit: **N13** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md), [G](docs/audit/post-rlgwo/lanes/G-omission-pass.md) · Status D / I / V: **PEX / PEX / EIV** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** When an accepted celestial scene is the scene, when transitions are suppressed and when the Moon surface class may show.
- **Sources.** `src/native/index.html` `skySceneIdentity` L2217-2220, `beginSkyScene` L2225-2232, `updateSkySurface` L2236-2241, `commitSkyScene` ~L2242-2252, `paintCelestialWithoutTimetable` ~L3017-3040, `paint` adoption L3244-3246, `boot` ~L3779-3849; `tools/build_native.py` ~L72-73 injects `SalahSkyPreview.clear` + `SalahRealSky.invalidate` into `beginSkyScene`
- **State dimensions.** `_skySceneKey`; `_skyCommitted`; `_skyMoonPresence`; `_skyInitialDocument` (one-use); classes `sky-pending`, `sky-initializing`, `moon-ready`, `mask-on`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | boot / broad apply / `SalahClock.set` | — | `beginSkyScene`: pending classes, key null, uncommit, cloud receipt withdrawn |
  | paint sees identity ≠ key | identity ≠ null | `beginSkyScene(_skyInitialDocument)` then adopt key |
  | `tz` hint → provider zone (boot, after `finishInitialSkyDocument` L3827) | identity contains `tz` | second scene per boot; Moon invalidation non-initial (OM-01, PRA-F-08) — **removed by R002D on its branch**: the identity's zone element is the effective hint `_cacheTz` |
  | `commitSkyScene` | not committed, key set, fresh Moon observation, star key = scene key | paint clouds, remove pending classes |

- **Guards.** identity equality
- **Actors and ownership.** boot, `applyConfig`, `paint`
- **Effects.** transition suppression, Moon reveal, cloud receipt
- **Invariants.** no stale target becomes current by association; initial warrant is one-use
- **Failure and recovery.** a never-met commit precondition leaves `sky-initializing` (does not hide content); `paintCelestialWithoutTimetable` removes `sky-pending` without committing (L3037); commit waits for the full painter
- **Invalid, duplicate, stale or concurrent risks.** identity carries `tz`, which an ordinary wall-clock sky does not need astronomically (OM-01)
- **Status evidence.** D: comments + R0021 contract · I: partly explicit · V: unit + R0021 native cells (default-zone fixtures only)
- **Work orders.** R000B (cloud receipt withdrawal, ea9f8300); R0003 (presentation path skips the scene reset)
- **Accepted evidence.** r0021-reveal 17/18 (the failing case is a stale byte pin); R0021 native first-boot/live-handoff cells
- **Tests.** `tests/r0021-reveal.cjs`, `tests/real-sky/native-first-paint.test.mjs`
- **Observed facts.** integrator: `skySceneIdentity` includes `tz` (L2219); `paint` begins a new scene on any identity change (L3246); `finishInitialSkyDocument()` at L3827 precedes `loadPrayerData` (L3846) which writes `tz` (L3676/L3691)
- **Hypotheses.** brief visible re-pending of celestial layers on non-default-zone boots
- **Unknowns.** pixel visibility; lifecycle coalescing
- **R002D identity definition (issue 94), branch `claude/r002d-timezone-authority-20261112` (not merged; no independent review yet).** Documented: [R002D](docs/state-contracts/R002D.md) D.3 — the identity changes iff target coordinates, the anchor (instant/rate/kind) or a configuration generation changes; in wall mode it is `lat|lon|<effective hint>|wall`, equal to the first-paint snapshot identity. The refined-sky capture reports the same hint as `tz`. Verified by: D-06 (builder-shape boot begins 2 scenes / 2 Moon invalidations, equal to the `tz=Asia/Riyadh` control; main 3/3), D-11 (first-paint formula = boot and post-adoption identity for hint≠provider, hint=provider and a rejected hint), mutant m1 killed; tests/real-sky 354/354 unchanged. Status accepted (R002D, issue 94; [R002D final certificate](https://github.com/theislampill/salah_widget/issues/94#issuecomment-6845125534)): codes unchanged (PEX / PEX / EIV), as the certificate states. Native D-13/D-15 evidence: see the contract §5.
- **Original catalogue contract** ([N13 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L167-L188); carried forward for reference, not re-derived):
  - States: initial document warrant available; scene invalidated/pending; current bodies/preview available without prayer; surface pending/current; complete atmosphere staged; scene committed; initial warrant consumed permanently
  - Transitions: boot or config/explicit clock change → invalidate modern moon and generated preview/real-sky → reset native scene/star/cloud state and withdraw ready classes; current scene key is coordinates/zone plus wall-or-explicit anchor; it intentionally excludes ordinary ticking civil day; surface-ready class requires current runtime.surface, href and scene key; mask additionally requires lunar presence; commit requires fresh moon observation and matching star projection → paint clouds/particle gates → force one style/layout resolution → remove transition suppression and mark committed; no-timetable helper can publish real bodies/current catalogue and remove sky-pending; it retains initial transition suppression until full palette paint; finishInitialSkyDocument permanently consumes first-document warrant before async providers/yield; later invalidations cannot reacquire it
  - Invariants: No neutral/default or stale celestial target becomes visible as accepted. Initial receiver authority is single-document and one-use. Texture decode is not readiness. First complete scene resolves transforms/colors synchronously before restoring transitions.
  - Recovery: Scene invalidation clears cloud coverage/density and moon ready/mask state. Absent runtime surface remains unavailable. Independent body publication permits prayer outage without whole-card loading. Complete commit waits until both geometry/catalogue identity are current.
  - Original evidence: {'relevant_existing_files': ['tests/r0021-reveal.cjs', 'tests/real-sky/native-celestial-startup.test.mjs', 'tests/real-sky/native-first-paint.test.mjs', 'tests/real-sky/native-startup-handoff.test.cjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'No native first-paint/transition or star-through-moon pixel evidence. Generated hooks were inspected; renderer lane must verify their scheduling and surface identity. NF02 is code-state evidence only.'}
  - Original remaining risk: No native first-paint/transition or star-through-moon pixel evidence. Generated hooks were inspected; renderer lane must verify their scheduling and surface identity. NF02 is code-state evidence only.
- **Findings.** [PRA-F-08](docs/audit/post-rlgwo/FINDINGS.md#pra-f-08)

<a id="ism-sky-002"></a>
### ISM-SKY-002 — Star projection / catalogue contract and held appearance

Original audit: **N14** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **DWE / PEX / PEX** · Historical disposition: *still implicit or vulnerable*

- **Scope and decision.** Which component owns star pixels and twinkle in the shipped app.
- **Sources.** source `src/native/index.html` ~L2102-2214; generated replacement `tools/build_native.py` L51-67; CSS hide L84; `real-sky/native-contract.mjs` L20 `scintillation:{strength:0}`; `real-sky/native-star-preview.mjs`
- **State dimensions.** generated: `_starProjectionKey`, `_starsProjected`; source-only: catalogue, `_starLightKey`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `projectStars(date)` | — | records key/validity; invalid → `SalahRealSky.invalidate` |
  | `refreshStarAppearance` | — | no-op in generated app |

- **Actors and ownership.** generator, refined/preview renderers
- **Effects.** star pixels
- **Invariants.** one star owner in the shipped app
- **Invalid, duplicate, stale or concurrent risks.** no scintillation producer in the shipped app (grep: none in preview modules; refined strength 0); AGENTS gate I and DESIGN.md L438-450 describe CSS twinkle (PRA-F-11)
- **Status evidence.** D: DESIGN.md stale; `docs/real-sky/QUALIFICATION.md` ~L130-132 discloses the CP9 setting · I: digest-free text substitution · V: unit
- **Work orders.** none
- **Accepted evidence.** `tests/real-sky/cp9-scintillation.test.mjs` (asserts disabled strength); `r0022-lunar-consumers` star cases fail against the generated entry (since before f71fef6c)
- **Tests.** `tests/real-sky/cp9-scintillation.test.mjs`, `tests/r0022-lunar-consumers.cjs`
- **Observed facts.** integrator confirmed strength 0, CSS `display:none!important`, and no `scintill`/`twinkl` token in `native-star-preview.mjs`/`native-preview*.mjs`/`native-host.mjs`
- **Unknowns.** native visual star motion beyond re-projection under `timeScale`
- **Original catalogue contract** ([N14 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L2027-L2140); carried forward for reference, not re-derived):
  - States: source catalogue unbuilt; source catalogue built; projected current anchor; invalid projection hidden; held live positions with changing scintillation; advancing preview reprojection; generated real-catalogue handoff
  - Transitions: source buildStars deterministically seeds catalogue and glints once; project invalid input hides all elements, valid input maps to local sky and stamps scene key; ordinary live star positions are held by render policy; explicit ADVANCING or scene/date invalidation reprojects; appearance wash can change without positions; generated build replaces entire synthetic block: buildStars clears native stars/glints/Milky placeholders; projectStars only records valid native input identity and invalidates real sky on bad input; refreshStarAppearance is no-op because real-sky owns physical lunar wash
  - Invariants: The generated app has one real star catalogue owner, not two competing synthetic/physical renderers. Projection validity follows accepted native target/clock. Held positions in ordinary live view are intentional; motion proof depends on native visual scintillation, not repeated coordinate writes.
  - Recovery: Invalid source projection hides finite pool; generated invalid projection calls renderer invalidate. Configuration/clock invalidation resets projected flags. Catalogue arrays/DOM live for page, not per refresh.
  - Original evidence: {'relevant_existing_files': ['tests/real-sky/native-star-preview.test.mjs', 'tests/real-sky/native-host-streams.test.mjs', 'tests/real-sky/cp9-scintillation.test.mjs', 'tests/real-sky/native-bootstrap.test.mjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Actual native star visibility/scintillation needs clips/pixels; this lane establishes only substitution/contract. Source-only star projection was not freshly executed.'}
  - Original remaining risk: Actual native star visibility/scintillation needs clips/pixels; this lane establishes only substitution/contract. Source-only star projection was not freshly executed.
- **Findings.** [PRA-F-11](docs/audit/post-rlgwo/FINDINGS.md#pra-f-11)
- **R0028 (issue 89).** The synthetic-star cases `r0022-lunar-consumers` R17-STAR-04/05 (snapshot skips and the two direct-mode failures) and `r001d-mutations` "omit held-position appearance refresh" are exact active ledger entries in `tests/expected-failures.json` owned by R0035; the runner fails if any of them starts passing or changes message. `r0021-reveal` R17-STAR-01..03 now run directly and pass (R0028 slice 2).
- **SUPERSEDED (R0028 projection witness).** The pre-coverage R0025 reader accepted a reached Moon-presence assertion for `projection-retains-prior-anchor` while the named projection assertion survived. The donor repaired the reveal/vacuity checks but its shared assertion labels still allowed wrong-comparison credit. [R0028 §15](docs/state-contracts/R0028.md#15-coverage-checks-on-structured-evidence-owner-commission-2026-12-01) replaces that authority with registered, source-bound comparison sites and typed execution/outcome events. Credit requires the intended site to execute its explicit member set and fail, with independent process completion. Another comparison or a late child crash supplies no credit. The five-star oracle and reveal checks are separate observations; runtime publication, catalogue and scintillation ownership remain with their existing owners.
- **PROPOSED (R0028 vacuous collection assertions, owner decision 2026-12-01).** Eliminated implicit assumption: "an assertion over an always-empty collection proves something". In the generated entry `_starEls` is always empty (`tools/build_native.py` replaces the starfield block), so three `r0021-reveal` star cases compared `[]` with `[]`, and one `.every()` over it was always true. They now assert the projection record, the reveal gate and the capture boundary. Retained and not changed here: `r0022-lunar-consumers` R17-STAR-04/05 and the `r001d-mutations` appearance probe still read the empty `_starEls`/`_glintEls`. They are exact active ledger entries owned by R0035, red because their `notEqual` halves can never hold, and their `equal` halves are vacuous. See [R0028 §15.1](docs/state-contracts/R0028.md#151-independent-star-witness-and-nonvacuous-reveal-checks). Codes unchanged.

- **PROPOSED — R0035 (issue 102, branch (i), candidate; not accepted).** Documented: a presentation-rate scintillation machine
  owned by `real-sky/native-scintillation.mjs` (`NativeScintillationLayer`), one instance per real-sky layer
  (preview, refined). States: `withdrawn` (no context) -> `prepared` (context bound to the displayed publication:
  frame sources, calendar mask, captured cloud/Moon bytes, presented disc, glass) -> `planned` (eligible stars,
  patch indices) -> `modulating` or `gated` (frame gate reason) -> `restoring` (one unmodulated write when a gate
  closes or a publication supersedes modulated patches; only the superseded plan's active rectangles are carried, once, into the next plan and retired on a complete write; a restored plan carries nothing).
  An incomplete draw stays pending until the owning canvas is repainted. A host driver (`NativeScintillationDriver`)
  owns when the layer runs: a 60 ms tick, a same-turn run at every publication (re-rendering the shown factors, not a
  cadence sample), the frame gate before any plan or layout read, and a failure latch (not retried by ticks or by the driver's own repaint publication; disabled after 3
  consecutive failures until a different scene is published).
  Cadence: one refused interval (> 100 ms) holds the shown bytes; the second consecutive refusal restores base once.
  Guards: reduced motion unless
  `&motion=full`, paused/hidden, `timeScale` 1, settings closed, cadence <= 100 ms (100 admitted, 101 refused); per star: drawn, altitude > 0,
  V <= 4.5, >= 2 display codes of contrast, patch clear of the presented disc and frosted glass. Effects: patch
  bytes recomposed through the layer's own exact pipeline (gain 1 byte-identical). On any failure the layer
  withdraws without restoring an older plan; if its bytes may remain, the host repaints its canvas (refined: a full
  530-row recomposition; preview: base tail now, foreground rows at the next paint); the sky is never cleared for
  it. Remaining, owner R0035: (a) while the calendar geometry key differs from the published one the layer neither
  re-plans nor restores, so patches hold their last factor until the next composition (`native-host.mjs`, driver
  `context()` returns null); (b) at preview-to-refined handoff the preview layer withdraws without restoring; its
  patches stay under the refined canvas until the preview's next paint. The work order links the
  focused tests in `docs/state-contracts/R0035.md`. Native timing, visual approval, the sequential
  >= 5-judge panel, and the rendered scope decisions remain unresolved. The worker contract (CP9-F007) is unchanged.
  Proposed status (effective on acceptance): D EIV / I EEV / V PEX (independent review and panel pending).
- **Accepted scope (R0028, issue 89, 2026-12-02).** D / I / V **DWE / PEX / PEX**. The [R0028 §15](docs/state-contracts/R0028.md#15-coverage-checks-on-structured-evidence-owner-commission-2026-12-01) joined-host reveal, independent five-star witness and intended-comparison controls have separate evidence. R0035 owns held star and appearance debt. Compositor and visible motion stay at their recorded limits. See the [bounded FINAL](https://github.com/theislampill/salah_widget/issues/89#issuecomment-7350017954).

<a id="ism-sky-003"></a>

- **PROPOSED (R0028 closure continuation, 2026-12-01).** Retain DWE/PEX/PEX and the R0035-owned synthetic-star debt. The commissioned five-star witness, joined-host reveal checks and intended-comparison credit are instrument evidence, not scintillation or native visual acceptance. The same active debt predicates remain in the ledger. See [the draft dispositions](docs/state-contracts/R0028-closure-records-proposed.md).

### ISM-SKY-003 — Cloud population, motion integration, coverage and paint cache

- **PROPOSED — R002F-A2 displayed-state candidate (2026-12-01).** One fourteen-scalar displayed record is acknowledged by the final composed canvas, rather than the hidden native producer. Weather retargets retain the population and one motion integrator. See [R002F §11](docs/state-contracts/R002F.md#11-r002f-a2-committed-displayed-state) and its linked evidence/assertion inventory. No accepted registry code or browser qualification is changed.

Original audit: **N15** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **EIV / PEX / PEX** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Procedural cloud deck: population identity, wind integration, coverage easing/withdrawal, raster and density.
- **Sources.** `src/native/index.html` `_cloudMotion` ~L2756, `cloudSceneIdentity` ~L2757-2761, `advanceCloudMotion` ~L2768-2795, `paintClouds` ~L2817-2877, `applyCloudState` ~L3222-3241, loop ~L3881-3884
- **State dimensions.** population key `[lat,lon,seed,wall|anchor]`; `phase[3]`, `life[3]`, `lastRt`, `paused`, `reduced`; coverage `cov*`/`tgt*`; `_cloudReady`; `_cloudDirty`; `_colDens`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | identity change | — | reseed, reset phases |
  | visible healthy Δ ≤ 2 s | not reduced | integrate wind × Δ × rate |
  | first admitted deck | — | snap coverage |
  | later deck | — | ease 0.08 per paint |
  | decision unavailable | — | withdraw immediately |

- **Guards.** Δ ≤ 2 s, visible, not reduced for travel; first admitted deck snaps only while `!_cloudReady`
- **Actors and ownership.** loop, `applyCloudState`
- **Effects.** cloud canvas, rain density
- **Invariants.** weather refresh changes coverage/light, never population; hidden time accumulates no travel
- **Failure and recovery.** hidden/reduced/Δ > 2 s → no travel, `lastRt` rebased
- **Invalid, duplicate, stale or concurrent risks.** easing time constant depends on paint cadence; quarter-hour withdrawal + snap (PRA-F-03)
- **Status evidence.** D: comments + R000B · I: partly explicit · V: unit
- **Work orders.** R000B (withdrawal through the receipt); R0025 (issue 37, before)
- **Accepted evidence.** r0025-context/-continuity/-lifecycle exit 0
- **Tests.** `tests/r0025-*.cjs`, `tests/r0024-cloud-expiry.test.cjs`
- **Observed facts.** easing is per paint call, so its time constant depends on render cadence; every `paintClouds` call re-runs `reconcileCloudPublication()` (L2818) and the loop also calls it once per frame (L3880) (lane D)
- **Hypotheses.** none (lane D)
- **Unknowns.** continuity across bfcache restore
- **Original catalogue contract** ([N15 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L2538-L2680); carried forward for reference, not re-derived):
  - States: population not built; new explicit scene population; held reduced/hidden axes; integrating visible motion; initial healthy coverage snapped; healthy coverage easing; unavailable coverage withdrawn; dirty raster; current raster and density
  - Transitions: identity change creates deterministic population and resets motion origin; ordinary weather and civil-day changes retain population; advance integrates old velocity to receipt time before replacing wind; elapsed time is bounded and periodic axes wrap; visibility or motion-preference transition rebases time, preventing a hidden-tab catch-up jump; first available cloud deck snaps; subsequent live decks ease at0.08; advancing preview snaps; unavailable live modelCode zeroes coverage and readiness; paint clears output/density and rasterizes bounded seeded puffs/copies; invalid identity or negligible coverage yields empty output; render-loop cadence clears dirty work
  - Invariants: Weather refresh changes coverage/light, not cloud population. Motion uses the captured explicit clock rate and bounded real elapsed time. Reduced motion holds axes while allowing changed truthful state to repaint. Raster and particle density describe the same admitted cloud copies.
  - Recovery: Configuration/explicit clock reset invalidates scene; hide/reduce rebases without losing seed; unavailable decision has a synchronous coverage withdrawal path. Canvas creation failure is not separately recovered in this owner. The page owns caches and population. NF02 identifies a caller path that never invokes withdrawal.
  - Original evidence: {'relevant_existing_files': ['tests/r0024-cloud-expiry.test.cjs', 'tests/r0025-continuity.cjs', 'tests/r0025-lifecycle.cjs', 'tests/r0017-cloud-visibility.cjs', 'tests/r0024-particle-origin.test.cjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Probe establishes retained numeric coverage and raster-density calls, not native pixels. Real motion, wrap/lifetime continuity and coverage appearance still require the AGENTS native clip/visual contract.'}
  - Original remaining risk: Probe establishes retained numeric coverage and raster-density calls, not native pixels. Real motion, wrap/lifetime continuity and coverage appearance still require the AGENTS native clip/visual contract.
- **Findings.** [PRA-F-03](docs/audit/post-rlgwo/FINDINGS.md#pra-f-03)
 - **R002F establishment rows (issue 96), branch `claude/r002f-weather-renewal-20261113` (not merged; independent review of `95a17e08` MERGE-READY with advisories, folded in; the option D round awaits re-review).** Documented: DESIGN "Continuity" and "Coverage across a provider step" now state the actual policy (ease 0.08 per paint while ready; withdraw at the provider step; snap on re-establishment; the false "15-minute refetch eases the deck" sentence removed) and the verified R0025 motion contract (signed/monotonic intervals, two-second suspension, old wind, empty decks, explicit seek). Enforced: unchanged (Option C not selected). Verified by: R2F-09 (seed/population equal), stage-1 baseline rows. Proposed status: D EIV; I and V unchanged.
- **R0034 sky-physics registry pass (2026-11-14; documentation only, codes unchanged; accepted, issue 101, [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103)).**
  Wind and generation facts not recorded above, from source on main `91c60ed2`:
  - Wind source: Open-Meteo `wind_speed_10m`/`wind_direction_10m` in m/s (current block; hourly track only in
    explicit preview, ISM-WX-009), projected by `wxDrivers` (ISM-SKY-032). Drift speed `wspd = 0.06 + 0.6·wind`,
    where wind = r(m/s, 0.5, 14); direction enters only as `wx = windX = −sin(dir)` (`applyCloudState` ~L3279).
    `cloudState.wy` (`cos dir`) is written and never read: drift is horizontal only. Without a record `wxDrivers`
    returns `windX = −0.7`, wind 0, so travel is `0.06·−0.7`; with a record but no `windDir` the 225° fallback gives
    `windX = −sin 225° = +0.707` (opposite sign) (decorative calm drift either way); the initial `cloudState` is
    `wx −0.7, wspd 0.15` until the first `applyCloudState`.
  - Travel per deck = wind·dt·(0.024 + 0.006·deck) in wrap units (period 1.25 card widths), dt = elapsed × rate
    (1 in wall mode, `TIMESCALE` otherwise); life and wander advance with dt regardless of wind.
  - Generation: three decks `[low, mid, high]` with cluster radii 31/26/20 px, band centres 0.205/0.135/0.07 of
    the 232 px painter height, 7/6/5 slots, 13-puff template; active slots = clamp((cov·n·1.25 − i)·1.2); seed
    `_cloudFieldSeed = wrap(lat·12.9 + lon·7.31 + seed·4.7, 617)`, population offset by the civil day index only at
    an identity change. The painter repaints about every 76 ms when motion is allowed (loop ~L4023-4026), only when
    dirty under reduced motion.
  - Lighting, capture and transfer: ISM-SKY-034. Tests for the wind constants: none found (gap).
- **R003A (issue 124), branch `claude/r003a-sky-stage-hardening-20261114` (merged as pull request 135, main `ebb2704e`; accepted, issue 124, [R003A final certificate](https://github.com/theislampill/salah_widget/issues/124#issuecomment-6892806875)).**
  `cloudState.wy` (owner gate G1): **retained and documented**, not removed. `windUY = cos(windDir ?? 225°)` is the
  north–south horizontal component of the unit "from" direction (opposite sign to the conventional `v = −cos`), not a
  vertical wind; it is written by `applyCloudState` and read by no renderer, `qaState()` field, debug readout or URL
  parameter; drift uses only `wx·wspd`. Census (`tests/r003a-cloud-wind-truth.test.cjs`): consumer-class hits are the
  authored producer and its two generated copies, the r0025 mutation anchor and the R000B fixture's unasserted wind
  snapshot; three whole-object copy sites. Drift trajectories (100 cases × 60 steps, `tools/qa/r003a_drift_matrix.cjs`)
  byte-identical to main. Retention pending the owner's wind-vector research. *Open finding (G5):* for `windX > 0` the
  deck phase decreases (clusters toward smaller x, `paintClouds` `ux ∝ … + phase`) while `rainSlant = windX·wind·120 px`
  and `--wind-dir` (fog) point toward larger x; the `paint()` comment "clouds drift east(+)" describes `--wind-dir`.
  Source-derived, not measured; no direction claimed or changed. Status accepted (R003A final certificate): D EIV / I PEX / V PEX. `cloudState.wy` stays a retained, documented, unused north-south component; its final disposition (and whether rain, snow and fog direction should agree with cloud drift) is with the owner, not resolved.

<a id="ism-sky-004"></a>
### ISM-SKY-004 — Precipitation population, cloud-origin gating and lightning bucket

- **PROPOSED — R002F-A2 independent rain/snow activation, selected 2026-11-30.** Immediate rain/snow may activate on their verified particle-specific permissions and scene inputs even when an unrelated optional paint fails. Whole-atmosphere completion is retained as a comparison in the historical model. Actual rain/snow visibility, accessible withdrawal/recovery and the first returned/presented frame remain candidate review and viewing items. [R002F §10](docs/state-contracts/R002F.md#10-r002f-a2-immediate-weather-facts) · [Three-engine recipe](docs/state-contracts/R002F-A2-weather-browser-recipe.md)

- **R002F-A2 historical activation comparison (baseline `004339e4`).** [Investigation](docs/state-contracts/R002F-A2-weather-decision-design.md) distinguishes effect authority, existing scene/origin permissions, sequential painter progress and actual pixels. Identical admitted Snow and clock produce different gate state after early/late optional faults; `--rain-op=0.560` is not Snow's actual animation opacity. Both policies remain in the model. The owner selected independent activation on 2026-11-30. Native qualification and owner viewing remain open. No change to the current weak/no-profile fallback or Snow rendering policy.
- **PROPOSED — R002F-A2 L1 (issue 96, 2026-12-01).** [R002F §10](docs/state-contracts/R002F.md#10-r002f-a2-immediate-weather-facts) records the authority ruling. `tieRainToClouds` (`src/native/index.html` L3518–3523) writes the immutable snapshot only after the cloud draw returns. `weatherFactGates` and `decideWeatherFacts` (L2128–2171) distinguish qualified columns from absent or disqualified columns. A qualified strong profile masks columns at the existing cutoff. A weak, absent or disqualified profile gives empty inline masks. Losing a completed profile leaves otherwise permitted particles active. The cloud receipt and its leases remain defined at [ISM-WX-005](#ism-wx-005). `validateWeatherFacts` (L2374–2385) rechecks profile eligibility at the terminal clock, including while an overlapping successor remains eligible. `commitWeatherFacts` (L2306–2338) owns mask writes and reveal readback. Restrictive mask writes can keep the verified gate open. A mismatched or unreadable mask still reaches suppression, and a closed gate opens only after controls verify. Unit evidence in `tests/r002f-weather-publication.test.cjs` reads completed masks, the reveal and suppression attributes, particle element identity, delay and duration across failure and recovery. Native effect continuity and animation phase remain open.

Original audit: **N16** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **PEX / IMS / PEX** · Historical disposition: *implemented but not fully verified*

- **PROPOSED (R0040).** separate authority, rain light {day, none}, reduced motion, actual display and policy at expiry. Remaining, owner R0040 phase 3: the day/none switch is a one-frame particle on/off at solar altitude 0° (decided by the arc-fit altitude while the refined sky is unavailable), and the fixed 32-drop population. Expiry action stays with [R002F](docs/state-contracts/R002F.md); R0040 only consumes it. Existing threshold, cloud-column and expiry paths are described in [R0040](docs/state-contracts/R0040.md#state-and-authority).
- **Scope and decision.** Which particles show and when lightning may flash.
- **Sources.** `src/native/index.html` `buildWeather` ~L2255-2268, `tieRainToClouds` ~L2882-2894, `genLightning` ~L3460-3475, `paint` ~L3302-3305, `withdrawWeatherEffects` L2722-2729
- **State dimensions.** particle pool; `_rainTiedFx`; per-particle `display`; `data-precip`, `data-lightning`; `_lastBolt`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | precipitation on | column max ≥ 2 | each particle shown only where density > 0.16 × max |
  | precipitation off | — | inline display cleared once |
  | lightning | `visualPermissions.lightning` and timetable branch | bucket = floor(simNow/2600) |
  | decision unavailable | — | `data-precip`/`data-lightning` off (L2722-2729) |

- **Guards.** column density > 0.16 × max and max ≥ 2; lightning only with `visualPermissions.lightning`
- **Actors and ownership.** `paint`
- **Effects.** particles, flash
- **Invariants.** model thunder never authorises lightning
- **Invalid, duplicate, stale or concurrent risks.** per-particle `style.left` parse each paint (bounded, 72 nodes)
- **Status evidence.** D: comments + DESIGN.md · I: implicit · V: unit
- **Work orders.** R000B (effects withdrawn with the receipt)
- **Accepted evidence.** r0024-particle-origin, r000c-weather
- **Tests.** `tests/r0024-particle-origin.test.cjs`
- **Observed facts.** particle pool built once (`_sceneBuilt`): 5 fog, 32 drops, 40 flakes (lane D)
- **Unknowns.** CSS animation completion not observed
- **Original catalogue contract** ([N16 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L154-L168); carried forward for reference, not re-derived):
  - States: population built; effects unavailable/dry; precipitation eligible; density profile absent → ungated; density profile present → visible-column gated; lightning prohibited; permitted bucket unchanged; new permitted strike bucket; hidden/reduced animation held
  - Transitions: one-time builder creates5 fog bands,32 drops and40 flakes and orders bolt/flash above precipitation; effect publication chooses admitted precipitation state; tieRainToClouds considers both drops and flakes, clears old inline gating on exit, and gates columns above0.16 relative density only when a real profile exists; permitted lightning and new floor(simNow/2600) bucket → deterministic branching paths; unchanged bucket retains paths; reduced-motion CSS removes lightning/flash and restricts animation unless explicit motion full; offscreen/hidden paused class pauses CSS animations
  - Invariants: Forecast/model thunder and radar pixels cannot authorize live lightning. Precipitation is bounded to eligible evidence and available cloud profile; no density profile is not mistaken for proof of a clear column. One scene does not duplicate the particle pool on config apply.
  - Recovery: Leaving precipitation clears retained per-particle overrides. Expiry publishes unavailable/off through the truth owner. New lightning bucket replaces bounded paths. Page teardown is terminal for CSS/DOM animation. Native CSS timing/focus does not have a JS completion callback.
  - Original evidence: {'relevant_existing_files': ['tests/r0012-effects.cjs', 'tests/r0024-particle-origin.test.cjs', 'tests/r0025-lifecycle.cjs', 'tests/r0024-weather.test.cjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'No native precipitation/flash clip or media-query visual proof. The existing selector drift is not a product defect. NF02 stale cloud density can influence this consumer only when precipitation is itself eligible; expired precipitation is correctly off in the probe.'}
  - Original remaining risk: No native precipitation/flash clip or media-query visual proof. The existing selector drift is not a product defect. NF02 stale cloud density can influence this consumer only when precipitation is itself eligible; expired precipitation is correctly off in the probe.
 - **R002F contract entry (issue 96), branch `claude/r002f-weather-renewal-20261113` (not merged; independent review of `95a17e08` MERGE-READY with advisories, folded in; the option D round awaits re-review).** Documented: [R002F contract](docs/state-contracts/R002F.md) §4 (states, guards, interaction with renewal). Enforced as it is (no behaviour change; D-2F-6 not opened). Verified by: `tests/weather-effects-contract.test.cjs` (density gate exactly 0.16 × max hidden, max < 2 ungated; particles and strikes off from the first withdrawn frame until the renewed decision; lightning permission only for SIM thunder — `&simWx=95&simPrecip=5` strikes, `simPrecip=0` downgrades, live model and forecast-preview thunder never; one new strike path per 2.6 s bucket). Proposed status (effective on acceptance): D EIV / I EEV / V EEV (native flash clip still absent).

<a id="ism-sky-005"></a>
### ISM-SKY-005 — Atmosphere publication, optical fade state and last-consumed diagnostics

Original audit: **N17** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *partly resolved*

- **Scope and decision.** Published CSS variables and the diagnostics that report what was consumed.
- **Sources.** `src/native/index.html` `nativeSolarPresentation` ~L2909, `paintLunarOptic` L3004-3016, `atmosphere` ~L3041-3220, `paint` ~L3242-3325, `applyTheme` ~L3327-3338, `qaState` ~L3539-3624
- **State dimensions.** published CSS variables; per-optic `visibility:inherit`; `_lastMoonPaint`; `_lastWeatherEffects`; `_lastRender`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `applyTheme` | — | receipt sealed at the attempt; rethrows on failure (L3334-3337) |
  | no-timetable paint | — | optics zeroed; bodies only (L3030-3037) |

- **Actors and ownership.** `paint`
- **Effects.** CSS variables
- **Invariants.** physical eligibility separate from aesthetic opacity; diagnostics report last-consumed values
- **Failure and recovery.** `applyTheme` seals its receipt then rethrows (L3336); the native loop does not catch it
- **Invalid, duplicate, stale or concurrent risks.** diagnostic side effects (PRA-F-15)
- **Status evidence.** D: comments + issue contracts · I: partly explicit · V: unit
- **Work orders.** R000B; R001D (issue 29, before)
- **Accepted evidence.** r001d-lifecycle exit 0; r0022-lunar-consumers 24/26
- **Tests.** `tests/r001d-lifecycle.cjs`, `tests/r0022-lunar-consumers.cjs`
- **Observed facts.** `qaState()` recomputes `atmosphere(M)`, reads back the cloud canvas and writes a storage probe; `updateMotionDbg` calls it once per second under `&debugMotion=1` (L3638) (lane D)
- **Original catalogue contract** ([N17 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L2409-L2523); carried forward for reference, not re-derived):
  - States: derived atmosphere pending; current theme computed; theme attempt started; theme fully painted; theme failed; optic present; optic fading to zero; optic zero/visibility override removed; diagnostic recomputation versus last actual consumption
  - Transitions: one captured weather decision plus current clock/geometry → atmosphere derived values; pure code classifiers do not create additional independent machines; applyTheme snapshots lunar production observation into the actual-consumption receipt before paint; success/failure updates that attempt rather than synthesizing a later successful observation; paint writes a coordinated palette/effect/cloud/header/optical presentation; optional generated hooks notify physical sky after publication; paintLunarOptic sets visibility when nonzero, and retains visible override until computed opacity reacheszero during a fade; then removes it; qaState exposes recomputed current facts separately from last-render/last-consumed receipt; debug flags use explicitly declared fragment paths
  - Invariants: Physical eligibility is independent of aesthetic opacity. The same lunar observation must justify every lunar consumer. A later diagnostic recomputation cannot rewrite what was consumed by an earlier failed paint. Unknown weather is not synthesized into direct observation.
  - Recovery: Scene reset clears relevant availability; fresh geometry replaces stale production after warning. Paint failure is recorded then rethrown, so render-loop recovery is a separate unverified concern. CSS transition completion is observed on subsequent paint, not assumed at assignment. Diagnostics are bounded but not wholly side-effect-free because storageAvailable performs a storage probe in the config module.
  - Original evidence: {'relevant_existing_files': ['tests/r0022-lunar-consumers.cjs', 'tests/r000b-sky-withdrawal.test.mjs', 'tests/real-sky/native-solar-publication.test.mjs', 'tests/real-sky/native-lunar-display.test.mjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Computed CSS fade behavior, actual consumer pixels and native presentation ordering remain unverified here. A generic thrown paint exception is a possible loop-recovery gap, not a reproduced ordinary execution failure.'}
  - Original remaining risk: Computed CSS fade behavior, actual consumer pixels and native presentation ordering remain unverified here. A generic thrown paint exception is a possible loop-recovery gap, not a reproduced ordinary execution failure.
- **Findings.** [PRA-F-01](docs/audit/post-rlgwo/FINDINGS.md#pra-f-01), [PRA-F-15](docs/audit/post-rlgwo/FINDINGS.md#pra-f-15)
- **R002C failure receipt (issue 93), branch `claude/r002c-prayer-isolation-20261113` (not merged; no independent review yet).** `applyTheme` records `theme-atmosphere`/`theme-paint` in the bounded fault record before its retained rethrow (accepted R0021 render behaviour); `_lastMoonPaint` semantics unchanged; `render` writes `_lastRender` in `finally` (`fx` null for that frame) and every caller's stage boundary contains the rethrow without counting it twice. `qaState().renderFaults` is a frozen pure read. Verified by: R2C-05 and the bounded-record row; r001d-diagnostics and r0021-reveal unchanged. Codes unchanged.

<a id="ism-sky-006"></a>
### ISM-SKY-006 — Native sky snapshot identity, epoch, freshness and throughput admission

Original audit: **R01** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Which refined-sky worker result may be accepted and displayed.
- **Sources.** `real-sky/native-lifecycle.mjs` ~L8-93 (rate-throughput guard ~L24-26); `real-sky/native-contract.mjs` `nativeIdentity` ~L3-9, `nativeJob` ~L10-23; `real-sky/native-host-hooks.js` `capture` ~L20-49
- **State dimensions.** `epoch`; `identity`; `observed{now,utcMs,rate,paused}`; `latest`/`pending`/`displayed`; `availability`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | identity change / pause toggle / clock jump > 1 s | — | epoch++ → host `clear` |
  | displayed older than 30 s | — | `displayed=null` |
  | stale result | — | rejected; `rate-throughput` only if same epoch and identity, rate > 1, age > 30 s |

- **Guards.** result accepted only for the current epoch and identity (`native-lifecycle.mjs` ~L20, ~L70); requests coalesced at min(4 s, 15 s/rate)
- **Actors and ownership.** refined host
- **Effects.** refined frame availability
- **Invariants.** no result for another epoch/identity is accepted
- **Invalid, duplicate, stale or concurrent risks.** identity includes `rh`, `cloud`, `code`, `wind`, which `nativeJob` never reads (it reads `vis`, `temp`, `src`); identity faster than one render never accepts and is not reported (PRA-F-10) — audit-time text; since R0034 merged (`bf79d00f`) the identity carries only the consumed terms (R0034 bullet below)
- **Status evidence.** D: comments · I: single fenced class · V: unit + one native throughput record
- **Work orders.** none at audit time; R0034 (issue 101) since changed these files (merged `bf79d00f`)
- **Accepted evidence.** `tests/real-sky/native-lifecycle.test.mjs`, `native-contract.test.mjs`; R0027 native run1 recorded `rate-throughput` at 120×
- **Tests.** `tests/real-sky/native-lifecycle.test.mjs`
- **Observed facts.** integrator grep of `nativeJob`: only `w.vis`, `w.temp`, `w.src`
- **Hypotheses.** none (lane D)
- **Original catalogue contract** ([R01 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-lifecycle.mjs#L9-L93); carried forward for reference, not re-derived):
  - States: unobserved; pending; ready/current; paused; invalidated; rate-throughput unavailable; disposed
  - Transitions: observe validates snapshot; identity, pause, clock discontinuity bump epoch and revoke display.; request coalesces same pending UTC, throttles by rate, clones through queue; forced request does not duplicate identical pending work.; result requires matching latest job, epoch, identity, UTC age <=30000ms and ready raster; slow fast-clock result records throughput unavailability.; display expiry withdraws display without bumping epoch, preserving a separately submitted fresh refresh.
  - Invariants: An accepted completion cannot regain authority after A→B→A because epoch is separate from identity.; Paint age comes from original job UTC; failure or newly accepted work cannot rejuvenate older displayed pixels.
  - Recovery: Invalid/paused input withdraws; current request failure invokes current error path only; disposal invalidates and disposes queue. Queue execution settlement is externally bounded by worker client.
  - Original evidence: tests/real-sky/native-lifecycle.test.mjs:13–30; tests/real-sky/native-rate-availability.test.mjs:12–50; parent aggregate275 existing renderer cases PASS
  - Original remaining risk: Epoch/clock/currentness correctness inspected and exercised by existing mocks. Native event-loop stalls and high-rate visible continuity require native capture, not flags.
- **Findings.** [PRA-F-10](docs/audit/post-rlgwo/FINDINGS.md#pra-f-10)
- **R0034 (issue 101), branch `claude/r0034-refined-sky-identity-20261113` (merged as pull request 121, main `bf79d00f`; independently reviewed).** Documented: [R0034](docs/state-contracts/R0034.md) §1.1-1.2. Enforced: the identity carries weather only as the job's consumed values `[source, visibilityFactor, temperatureC]` (shared `nativeWeatherInputs` with `nativeJob`); `rh`, `cloud`, `code`, `wind` and any `vis >= 20000` no longer change identity; jobs byte-identical to main except the label (40,000-snapshot differential). New availability `unavailable(target-churn)` after two dropped results (superseded or rejected) under a moving identity with an unchanged sceneIdentity; never overwrites `rate-throughput`; cleared by acceptance, scene change, pause, dispose; `lifecycle.churn` diagnostic; `status.last.weather` reports consumed values. Verified by: `tests/real-sky/native-identity-minimality.test.mjs` ES34-01..05 (RED on main for 01/03/04), mutants M1-M4, M9 killed; audit probe D now equals its constant control in every cell. Native: `tools/qa/r0034_native_cells.cjs` lanes (main never accepts in any preview lane, 3 engines; branch accepts at 2×/10×/clock preview, reports `rate-throughput` at 60× and `target-churn` for a visibility-varying track) and neutral (refined canvas byte-identical to main, 15/15 frozen scenes); live probe: a humidity/wind-only adoption withdraws the refined frame on main (1.45 s Firefox, 2.6 s Chromium of "refining…"), not on the branch. Unresolved: residual withdraw/re-accept oscillation when a consumed input varies but results keep up (G1 B/C, owner). Status accepted (R0034, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103); the branch above was merged as pull request 121 and delivered, main `bf79d00f`): D EIV / I EEV / V EEV. V is not recorded as EIV: the independent post-merge review judged the native preview-lane cells (ES34-17) consistent with the code but did not re-run the browser cells, which rest on the author's runs.
- **R0034 sky-physics registry pass (2026-11-14; documentation only, codes unchanged).** Weather inputs consumed by
  the job versus copied into the snapshot are tabulated in ISM-SKY-032; with R0034 merged (main `bf79d00f`) the
  identity carries only the consumed weather terms. It still includes `reducedMotion`, so an OS reduced-motion toggle
  withdraws the refined frame. Cadence: a 500 ms request timer (`native-host.mjs` L252) with lifecycle coalescing
  min(4 s, 15 s/rate) (`native-lifecycle.mjs` ~L113).

<a id="ism-sky-007"></a>
### ISM-SKY-007 — Latest-only serialised render queue

Original audit: **R02** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / EEV / EEV** · Historical disposition: *implemented but not fully verified*

*Status carried forward from the original catalogue at `f71fef6c` (id R02); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Latest-only serialised render queue
- **Sources.** `real-sky/core/src/latest-render-queue.mjs` ~L1-31 (copied core)
- **State dimensions.** `#next`, `#busy`, `#pending` (≤1), `#disposed`
- **Invalid, duplicate, stale or concurrent risks.** a throwing `onResult` is routed to `onError` for the same id (consistent)
- **Status evidence.** D: comments only · I: as original catalogue · V: `tests/real-sky/native-construction-ownership.test.mjs` imports the queue but asserts construction custody, not the queue protocol — lowered to unknown or insufficient evidence
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** `tests/real-sky/native-construction-ownership.test.mjs` imports the queue but asserts construction custody, not the queue protocol
- **Tests.** `tests/real-sky/native-construction-ownership.test.mjs` imports the queue but asserts construction custody, not the queue protocol
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R02 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/core/src/latest-render-queue.mjs#L1-L31); carried forward for reference, not re-derived):
  - States: idle; executing; executing plus newest pending; disposed
  - Transitions: submit increments sequence and resolves replaced pending work as superseded; structuredClone establishes input ownership.; drain executes one item; publish only latest sequence and not disposed.; finally clears busy and drains newest pending even after rejection.; dispose invalidates generation and resolves queued item; active item completes without publication.
  - Invariants: At most one active execution and one queued replacement.; Late success/error cannot publish after a newer submission.; Every ordinary execution path releases busy in finally.
  - Recovery: Executor errors reject the matching promise; callbacks participate in error path. Active uncooperative executor cannot be forcibly canceled by this generic queue; owner client deadlines supply liveness.
  - Original evidence: tests/real-sky/native-rate-availability.test.mjs:28,50 exercise coalescing/reload disposal; tests/real-sky/native-lifecycle.test.mjs:18–19 stale completion/error schedules
  - Original remaining risk: Arbitrary onError throwing could escape normal promise settlement, but production callbacks inspected did not establish that schedule; generic API contract remains worth documenting.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: already covered ([R0038 contract](docs/state-contracts/R0038.md) §3, row SKY-007); the existing citation (`native-construction-ownership.test.mjs`, construction custody only) is corrected. Verified by (main `a196351b`, Node 24.14.0): vendor `cp75_queue.test.mjs` 5/5 (one pending job and supersession, snapshot ownership, executor error then recovery, dispose suppressing late publication, uncloneable input) and, through `NativeSkyLifecycle` which owns the queue, `tests/real-sky/native-lifecycle.test.mjs` 18/18 and `native-rate-availability.test.mjs` 8/8. Basis: `latest-render-queue.mjs` is byte-identical to `vendor/real-sky/src` (sha256 `4652ba4e…`), so the vendor cases execute the shipped bytes. Mutation controls in a disposable copy: stale id published on success, dispose ignored on success, busy flag never released, replaced pending job never settled: all four killed. Residual, retained implicit: a throwing `onError` callback (generic API note); trigger: a production `onError` that can throw. The vendor suite runs in the registered `vendor-scientific` runner command (R0028), which the advisory `qualification.yml` gate (R002A) runs on Linux. Proposed status (effective on acceptance): V EEV; D and I unchanged.
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V **EEV** (was UNK), as proposed; D and I unchanged. This supersedes the audit-baseline V reading in `Status evidence.` and `Accepted evidence.` above, which are kept as written.

<a id="ism-sky-008"></a>
### ISM-SKY-008 — Native asset loader generation, timeout, suspension and retry

Original audit: **R03** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **PEX / EEV / EIV** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Asset pack loading, suspension and retry for the refined sky.
- **Sources.** `real-sky/native-assets.mjs` ~L4-33
- **State dimensions.** `generation`, `controller`, `suspended`, `disposed`, `value.status` {idle, loading, ready, unavailable, suspended, disposed, superseded}
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | retry | — | abort prior, `onReset`, race load vs 15 s |
  | suspend | — | generation++, abort, reset |
  | resume | — | retry once |

- **Guards.** generation
- **Actors and ownership.** page lifecycle, construction
- **Effects.** asset readiness
- **Failure and recovery.** a throwing `start(pack)` publishes `unavailable` after `onReset`
- **Status evidence.** D: comments + R0021 · I: explicit · V: unit + R0021 native
- **Work orders.** R0021 (issue 33) touched the adjoining reset (ISM-SKY-009), not these lines
- **Accepted evidence.** `tests/real-sky/native-assets.test.mjs`, `native-construction-ownership.test.mjs`; R0021 native cells
- **Tests.** `tests/real-sky/native-assets.test.mjs`
- **Observed facts.** `start(pack)` is synchronous; a throw publishes `unavailable` after `onReset` (~L22-24) (lane D)
- **Original catalogue contract** ([R03 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-assets.mjs#L4-L33); carried forward for reference, not re-derived):
  - States: idle; loading; ready; unavailable; suspended; disposed
  - Transitions: retry aborts prior generation, resets renderer, races load against bounded timeout.; load resolution checks generation/disposal/suspension before start and ready.; suspend increments generation before abort; resume retries once from suspension.; dispose revokes pending and is terminal.
  - Invariants: Late A completion/rejection cannot overwrite B.; No timed-out load may invoke start.; Timeout value bounded1..120000ms; default15000ms.
  - Recovery: Error becomes explicit unavailable; retry is authorized recovery; timers/controller cleared in finally. Hooks do not automatically roll back side effects of a partly executed start.
  - Original evidence: tests/real-sky/native-assets.test.mjs:6–12; tests/real-sky/cp9-page-lifecycle.test.mjs:6–9
  - Original remaining risk: Corrupt-start test proves no false-ready state, not cleanup of DOM allocated before a throw. See RF02.

<a id="ism-sky-009"></a>
### ISM-SKY-009 — Native asset script, inline pack and page-lifecycle ownership

Original audit: **R04** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **PEX / PEX / EEV** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Reset/suspend/resume of the refined sky across pagehide/pageshow.
- **Sources.** `real-sky/native-assets.mjs` ~L38-81 (`reset` ~L45, `pagehide`/`pageshow` ~L70-71)
- **State dimensions.** inline pack consumed once; per-generation script; `firstFrame` rAF id; listeners
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | pagehide | — | cancel first frame → suspend → refined `dispose({previewHandoff:false})` |
  | persisted pageshow | — | resume → retry |

- **Guards.** registry slot cleared only if it still holds the retired instance
- **Actors and ownership.** page lifecycle
- **Effects.** refined sky lifetime
- **Invalid, duplicate, stale or concurrent risks.** preview owner not suspended on pagehide (ISM-SKY-030)
- **Status evidence.** D: comments + R0021 · I: partly explicit · V: unit + partial native
- **Work orders.** R0021 (dcc8206b)
- **Accepted evidence.** unit + R0021 native (non-persisted navigation PASS; persisted restore only synthetic)
- **Tests.** `tests/real-sky/cp9-page-lifecycle.test.mjs`
- **Observed facts.** R0021 `dcc8206b`: `reset` passes `previewHandoff: !suspended && !disposed`; the registry slot clears only if it still holds the retired instance (integrator read the diff)
- **Unknowns.** bfcache behaviour
- **Original catalogue contract** ([R04 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-assets.mjs#L38-L77); carried forward for reference, not re-derived):
  - States: inline retained; script loading; pack admitted; renderer started; page suspended; resuming; disposed
  - Transitions: entry consumes/deletes global pack; loader reset disposes registered runtime, resets frame, requests preview catalogue reset.; each generation owns a fresh script URL; onload consumes pack and removes handlers/element; abort rejects.; successful load starts independent preview catalogue admission and refined runtime.; pagehide suspends; persisted pageshow resumes; dispose removes listeners and deferred frames.
  - Invariants: Per-generation element identity/abort limits stale script callbacks.; Page suspension revokes deferred startup before it can construct a renderer.; Bootstrap preview is an independent availability owner.
  - Recovery: Network/script/pack errors become loader unavailable. Retry refetches pinned local script; no source substitution. Only registered runtime is reset, leaving RF02 provisional DOM outside custody.
  - Original evidence: tests/real-sky/native-assets.test.mjs:14–21; tests/real-sky/cp9-page-lifecycle.test.mjs:9; tests/real-sky/native-preview-host.test.mjs:258–270
  - Original remaining risk: Browser script execution after element removal may assign a global pinned pack; all generations fetch identical pinned bytes, so semantic stale-target publication was not proved.
- **Findings.** [PRA-F-22](docs/audit/post-rlgwo/FINDINGS.md#pra-f-22)
- **R0034 (issue 101), branch `claude/r0034-refined-sky-identity-20261113` (merged as pull request 121, main `bf79d00f`; independently reviewed).** Correction: the "persisted restore only synthetic" statement quotes an earlier R0021 section; the R0021 completion ledger (R0021.md L1017-1047) and final certificate record a real back/forward-cache restore in headed Chromium (`pageshow.persisted: true`). Firefox and WebKit restores remain unexercised. No code change. Status accepted (R0034, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103); the branch above was merged as pull request 121 and delivered, main `bf79d00f`): codes unchanged.

<a id="ism-sky-010"></a>
### ISM-SKY-010 — Reference worker client boot, RPC deadlines and fallback mode

Original audit: **R05** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / PEX / PEX** · Historical disposition: *implemented but not fully verified*

*Status carried forward from the original catalogue at `f71fef6c` (id R05); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Reference worker client boot, RPC deadlines and fallback mode
- **Sources.** `real-sky/core/src/reference-worker-client.mjs` ~L1-53; `real-sky/native-worker-policy.mjs` ~L1-7
- **State dimensions.** `#mode` {starting, worker, main-thread-fallback, disposed}, `#ready`, `#pending`, `#bootTimer`, `#warnings`
- **Invalid, duplicate, stale or concurrent risks.** 15 s boot and render timeouts; `requireNativeWorker` throws (no main-thread physics); `#warnings` uncapped but practically bounded
- **Status evidence.** D: comments only · I: as original catalogue · V: `tests/real-sky/cp9-worker-policy.test.mjs` asserts that worker failure never falls back to main-thread physics
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** `tests/real-sky/cp9-worker-policy.test.mjs` asserts that worker failure never falls back to main-thread physics
- **Tests.** `tests/real-sky/cp9-worker-policy.test.mjs` asserts that worker failure never falls back to main-thread physics
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R05 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/core/src/reference-worker-client.mjs#L1-L53); carried forward for reference, not re-derived):
  - States: booting; worker ready; worker request pending; fallback; failed/native unavailable; disposed
  - Transitions: construction creates worker, installs listeners, posts boot and starts timeout.; ready settles gate; render waits for ready, checks disposal and limits native worker pending requests.; response id resolves exactly one pending request and clears timer.; fatal/startup/error/render timeout fails pending work, terminates worker and transitions fallback.; native fallback factory throws, preserving UI responsiveness instead of synchronous physical rendering.
  - Invariants: Ready promise settles on boot success, failure and disposal.; Pending RPCs are rejected and timers cleared when worker is abandoned.; Native worker loss does not cause hidden main-thread physics.
  - Recovery: Reference fallback can lazily render after one task yield; native remains unavailable until outer asset/runtime retry. Dispose terminates and rejects all pending promises; no in-place worker recreation.
  - Original evidence: tests/real-sky/cp9-worker-policy.test.mjs:4–5; tests/real-sky/native-host-composition.test.mjs:129 failure retention
  - Original remaining risk: Warnings lack a general cap but this instance normally transitions away from its worker once. Duplicate post-failure callbacks were not shown to yield product-scale growth.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: already covered with one unverified transition ([R0038 contract](docs/state-contracts/R0038.md) §3, F-1). Verified by: vendor `cp75_worker_client.test.mjs` 6/6 (result pairing, unavailable worker, in-flight crash, render error not disguised, startup timeout, fatal rejection) and `tests/real-sky/cp9-worker-policy.test.mjs` 2/2 (no main-thread physics). Byte-identical to vendor (sha256 `14502bd2…`). Mutants killed: no boot deadline, `fatal` ignored, in-flight `onerror` ignored (non-termination counts as a kill). **Surviving mutant:** removing the rejection of in-flight renders from `dispose()` is not detected, because the vendor case `worker startup timeout recovers explicitly and disposal prohibits new submissions` only submits after disposal; a probe shows the code rejects with `Render client disposed` and terminates the worker today. Consequence is bounded (the queue is already disposed and publishes nothing), so no test was added within the work order bound. Residual, retained implicit: `#warnings` is uncapped (one failure per instance); trigger: in-place worker recreation. The vendor suite runs in the registered `vendor-scientific` runner command (R0028), which the advisory `qualification.yml` gate (R002A) runs on Linux. Proposed status (effective on acceptance): V PEX.
- **R0038 follow-up to F-1 (issue 105), branch `claude/r0038-f1-f12-test-followups-20261123` (pull request 152; test-only; independently reviewed, confirmed; delivery recorded in [R0038 contract](docs/state-contracts/R0038.md) §12).** Owner decision 2026-11-23: a separately scoped test-only follow-up. Documented: [R0038 contract](docs/state-contracts/R0038.md) §11. Added: `tests/r0038-f1-worker-dispose-inflight.test.cjs` (registered in `nativeTestGlob`, 12/12). A render held in flight on a controllable worker is rejected by `dispose()` with `Render client disposed`: it is not left pending, not fulfilled, not reported as `WORKER_UNAVAILABLE` and not retried on the fallback; the worker is terminated once; a late worker answer, the elapsed deadline and a second `dispose()` change nothing. The same discriminator runs against the class text in the shipped `real-sky/native-sky.js`, the copied module and the build input. Controls: the same held render is fulfilled when the worker answers, and without disposal it ends by the worker deadline. Mutation (disposable copy, regenerated with `tools/build_native.py`): removing the rejecting loop from `dispose()` (the census mutant W4), or only its `reject` call, fails this file and passes vendor `cp75_worker_client` and `cp75_queue` (11/11) and the registered `real-sky-mjs` (380/380), `real-sky-cjs` (18/18) and `native-test-glob-mjs` (19/19) commands; no other command was run against the mutants. Limits: controllable fake worker and mocked timers (no browser, no real `Worker`); the class is evaluated from the bundle text, the bundle is not booted; `clearTimeout` of the request timer and `#pending.clear()` in `dispose()` are not pinned. No status change is proposed here.
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V PEX, unchanged (the census proposal equals the baseline). Not raised to EEV: the F-1 follow-up (row above) now detects the census's surviving mutant W4, but it is Node call/state evidence against a controllable fake worker, with the client class evaluated from the bundle text and the bundle not booted, and pull request 152 was not merged when this was written; a move to EEV would be a new proposal that no independent review has examined. Residual: uncapped `#warnings` (trigger unchanged).

<a id="ism-sky-011"></a>
### ISM-SKY-011 — Sky worker boot, engine ownership and transferable raster response

Original audit: **R06** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / IMS / PEX** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id R06); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Sky worker boot, engine ownership and transferable raster response
- **Sources.** `tools/build_native.py` ~L31-34 (wrapper text), generated `real-sky/native-worker.js`; `real-sky/native-engine.mjs` ~L7-27
- **State dimensions.** boot → `ready`; render before boot → error; unhandled rejection → `fatal`
- **Invalid, duplicate, stale or concurrent risks.** `catalogue.emitters` re-filters the catalogue on every render (~L25)
- **Status evidence.** D: comments only · I: as original catalogue · V: `tests/real-sky/native-engine.test.mjs` exercises the engine; the boot/fatal message protocol is not asserted by a named case found in this audit
- **Work orders.** R0027 transform regenerated the worker bytes only
- **Accepted evidence.** `tests/real-sky/native-engine.test.mjs` exercises the engine; the boot/fatal message protocol is not asserted by a named case found in this audit
- **Tests.** `tests/real-sky/native-engine.test.mjs` exercises the engine; the boot/fatal message protocol is not asserted by a named case found in this audit
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R06 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-worker.js#L1773-L1774); carried forward for reference, not re-derived):
  - States: unbooted; booted; rendering; result/error posted; realm terminated
  - Transitions: boot creates engine and posts ready.; render awaits engine.render and returns id-bound result or error.; result transfer walker emits each ArrayBuffer only once despite aliased typed arrays.; unhandled rejection posts fatal; owning client terminates realm on failure.
  - Invariants: Caller queue/client supply single execution; worker wrapper itself is not a concurrent job scheduler.; Transferred raster buffers are retired from worker ownership after response; metadata is cloned.
  - Recovery: Errors remain explicit. Termination and restart belong to R05/R03; direct duplicate boot or parallel unsolicited messages are outside the shipped client protocol.
  - Original evidence: tests/real-sky/native-engine.test.mjs; tests/real-sky/native-worker-lunar-display.test.mjs; tests/real-sky/cp9-worker-policy.test.mjs
  - Original remaining risk: Directly exporting this wrapper as a general multi-caller worker would require its own admission/boot idempotence; that use is not established here.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: retain implicit ([R0038 contract](docs/state-contracts/R0038.md) §3). The generated wrapper text (`tools/build_native.py`, `worker=base+…`) is driven through boot and render by the R0027 generated-bundle cases in `tests/real-sky/spectral-fit-cache-generated.test.mjs` (boot reply `ready`, render result); the render-before-boot error shape and the `fatal` emission are not asserted, and the client side of both is covered by ISM-SKY-010. Liveness does not depend on the wrapper shape: the client's render deadline is 15 s as configured by `real-sky/native-host.mjs`. Trigger: any change to the wrapper text or to the client message kinds. Proposed status (effective on acceptance): V PEX (unchanged).
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V PEX, unchanged (the census proposal equals the baseline); no cell edited.

<a id="ism-sky-012"></a>
### ISM-SKY-012 — Diffuse asset admission, cancellation and content cache

Original audit: **R07** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / PEX / PEX** · Historical disposition: *implemented but not fully verified*

*Status carried forward from the original catalogue at `f71fef6c` (id R07); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Diffuse asset admission, cancellation and content cache
- **Sources.** `real-sky/core/src/diffuse-assets.mjs` ~L14-69
- **State dimensions.** cache bounded to manifest entries (at most three)
- **Status evidence.** D: comments only · I: as original catalogue · V: no repository test found that imports `diffuse-assets.mjs` (vendor tests not examined) — lowered to unknown or insufficient evidence
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** no repository test found that imports `diffuse-assets.mjs` (vendor tests not examined)
- **Tests.** vendor `cp75_assets.test.mjs`, `cp75_stream.test.mjs` (corrected by R0038: examined; run by the R002A Linux gate)
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R07 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/core/src/diffuse-assets.mjs#L14-L69); carried forward for reference, not re-derived):
  - States: idle; loading with binding revoked; ready; superseded; unavailable; disposed
  - Transitions: load advances generation and aborts prior read, immediately removes current binding authority.; reload removes matching hash cache; misses bounded-read and verify exact bytes/hash/schema/grid/id before binding.; generation checked after read and before cache/state publication.; failure publishes unavailable only for current generation; disposal aborts/clears text/cache and revokes state.
  - Invariants: At most the three pinned manifest asset hashes retained.; Wrong catalogue, grid or bytes cannot create a registered binding.; Old loader failure cannot remove new ready binding.
  - Recovery: Ordinary later load retries unavailable; explicit reload evicts good cached tier; DOM/native timeout is supplied by outer client/loader.
  - Original evidence: tests/real-sky/native-engine.test.mjs exercises unavailable metadata/native tier; tests/real-sky/native-assets.test.mjs covers outer failure/retry, not every store interleaving
  - Original remaining risk: No new store-specific adversarial probe run in this lane; manifest trust is a pin/provenance boundary, not authenticity from a hash alone.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: already covered ([R0038 contract](docs/state-contracts/R0038.md) §3, row SKY-012). Verified by: vendor `cp75_assets.test.mjs` 12/12 and `cp75_stream.test.mjs` 3/3. Byte-identical to vendor (sha256 `bf5780ff…`). Mutants killed: stale failure replacing the ready tier, dispose not aborting the active fetch, reload reusing the cached binding, and both post-read generation checks removed together. Each of those two checks alone survives (equivalent: no await lies between them). Independent review found further surviving mutants, not isolated by the vendor suite: `dispose()` not clearing the cache, not clearing the stored text, a load not aborting the prior controller, removal of the grid/identity check, the reader/boolean type check and the `maxBytes` bound. The cache bound is structural (keys are the three pinned manifest hashes). The vendor tests credit module logic only: they read vendor `data/` packs, not the shipped inline pack. Consequential transitions (stale success and failure, dispose abort, reload eviction, hash check, cache fill) are mutation-controlled; the survivors above are residuals. The vendor suite runs in the registered `vendor-scientific` runner command (R0028), which the advisory `qualification.yml` gate (R002A) runs on Linux. Proposed status (effective on acceptance): V PEX (consequential transitions controlled; whole machine not supported as EEV because of the residuals).
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V **PEX** (was UNK), as proposed: consequential transitions mutation-controlled, the survivors listed above are residuals. This supersedes the audit-baseline V reading in `Status evidence.` and `Accepted evidence.` above, which are kept as written.

<a id="ism-sky-013"></a>
### ISM-SKY-013 — Sky catalogue replacement generation and last-result authority

Original audit: **R08** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / EEV / PEX** · Historical disposition: *implemented but not fully verified*

*Status carried forward from the original catalogue at `f71fef6c` (id R08); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Sky catalogue replacement generation and last-result authority
- **Sources.** `real-sky/core/src/scene.mjs` ~L11-21
- **State dimensions.** generation; last result
- **Status evidence.** D: comments only · I: as original catalogue · V: no repository test found that imports `core/src/scene.mjs` (vendor tests not examined) — lowered to unknown or insufficient evidence
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** no repository test found that imports `core/src/scene.mjs` (vendor tests not examined)
- **Tests.** vendor `controller.test.mjs` (corrected by R0038: examined; run by the R002A Linux gate)
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R08 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/core/src/scene.mjs#L11-L21); carried forward for reference, not re-derived):
  - States: unavailable; replacement pending; ready catalogue; projection ready/error
  - Transitions: replaceAsync increments generation, clears catalogue/last before await.; success validates catalogue then checks generation; stale failure ignored.; clear increments generation and removes catalogue/last.; update computes fresh projection from current observer or unavailable result.
  - Invariants: A→B→A ordering cannot restore an old async load.; Failure is empty sources, never a fictional sky.; last is diagnostic current computation, not a stale frame fallback.
  - Recovery: New replacement is recovery; invalid projection yields unavailable; no own time scheduler or disposal needed beyond owner lifetime.
  - Original evidence: tests/real-sky/native-engine.test.mjs integration; no isolated SkyController schedule test observed among supplied native suites
  - Original remaining risk: Synchronous validation of a late large catalogue still costs CPU before its generation guard; no magnitude/production trace established.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: covered in part, finding recorded ([R0038 contract](docs/state-contracts/R0038.md) §3, F-2). Verified by: vendor `controller.test.mjs` 12/12 ("generation ownership rejects late catalogue arrival", "failed catalogue replacement clears stale old-location sources", "invalid accepted observer clears previous geometry"). Byte-identical to vendor (sha256 `62f0087c…`). Mutant killed: late success accepted. **Surviving mutants:** a late failure from a superseded replacement clearing the current catalogue is not asserted (`replaceAsync` catch guard); removing the catch assignment altogether is equivalent because the method clears the catalogue before it awaits. **Reachability:** no shipped module calls `replaceAsync` (only `SkyController.update` is reached, through `PhysicalSkyBridge`), so the replacement transition is dormant in the product. Trigger for a test: a shipped caller of `replaceAsync`. The vendor suite runs in the registered `vendor-scientific` runner command (R0028), which the advisory `qualification.yml` gate (R002A) runs on Linux. Proposed status (effective on acceptance): V PEX.
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V **PEX** (was UNK), as proposed; the late-failure transition (F-2) stays unverified and dormant. This supersedes the audit-baseline V reading in `Status evidence.` and `Accepted evidence.` above, which are kept as written.

<a id="ism-sky-014"></a>
### ISM-SKY-014 — Engine binding selection, load keys and declared physical fallback

Original audit: **R09** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **PEX / IMS / PEX** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id R09); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Engine binding selection, load keys and declared physical fallback
- **Sources.** `real-sky/native-engine.mjs` ~L10-14; `real-sky/core/integration/resilient-sky-bridge.mjs` ~L7-18; `physical-sky-bridge.mjs` ~L5-18
- **State dimensions.** `loaded` set after the first `store.load` regardless of outcome
- **Invalid, duplicate, stale or concurrent risks.** a failed embedded tier stays on the declared CP6 fallback until a full asset retry
- **Status evidence.** D: comments only · I: as original catalogue · V: no repository test found that imports the sky bridges (vendor tests not examined); `native-engine.test.mjs` covers the engine wrapper only — lowered to unknown or insufficient evidence
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** no repository test found that imports the sky bridges (vendor tests not examined); `native-engine.test.mjs` covers the engine wrapper only
- **Tests.** vendor `cp75_assets`, `cp75_engine`, `cp6_bridge` tests; `native-engine.test.mjs` covers the engine wrapper (corrected by R0038)
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R09 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-engine.mjs#L8-L27); carried forward for reference, not re-derived):
  - States: assets not attempted; registered diffuse ready; declared CP6 fallback; disabled diffuse; disposed
  - Transitions: native loads requested embedded tier once; failed asset still marks attempt complete.; reference reloads on changed tier/fault/revision OR non-ready store; failure is retryable next render.; resilient chooses only current ready binding, otherwise computes a new CP6 frame at accepted observer and labels fallback.; native requires cloudTransmission1/cloudGlow0; deep-night decomposition executes in worker.
  - Invariants: Asset failure cannot relabel invalid observer/physics as valid.; Fallback recomputes current physical state; bridge.last does not serve old pixels.; Native foreground owns cloud attenuation exactly once.
  - Recovery: Native failed embedded tier remains fallback until full pack/runtime retry; deliberate immutable-pack policy, not claimed automatic in-engine recovery. Reference retries unavailable. Dispose clears pack/store/last; weak bridge entries can die with binding.
  - Original evidence: tests/real-sky/native-engine.test.mjs; tests/real-sky/native-worker-lunar-display.test.mjs; tests/real-sky/native-preservation.test.mjs
  - Original remaining risk: Runtime injection of repaired assetTexts into a previously attempted native engine is unsupported; supporting it would require a new revision protocol.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: already covered at bridge level ([R0038 contract](docs/state-contracts/R0038.md) §3, row SKY-014). Verified by: vendor `cp75_assets.test.mjs` ("diffuse-only failure preserves a fresh CP6 sky but invalid observer still clears all raster output", "successful recovery uses the correct bound tier…"), `cp75_engine.test.mjs` 3/3 ("missing/corrupt/wrong-version drills degrade only diffuse light, and a valid retry restores exact output"), `cp6_bridge.test.mjs` 4/4 and `tests/real-sky/native-engine.test.mjs` 8/8 (the native wrapper, including "missing native map yields fresh explicitly labelled CP6 sky"). Bridge modules byte-identical to vendor (`physical-sky-bridge` sha256 `af249999…`, `resilient-sky-bridge` `e3a1df8e…`). The `loaded` flag (no in-engine retry) is a declared policy; recovery is by asset or worker retry. `cp75_engine` reads the vendor data pack, not the shipped inline pack, so it credits module logic only. No mutation control was run for this machine. Trigger: in-engine asset reinjection. The vendor suite runs in the registered `vendor-scientific` runner command (R0028), which the advisory `qualification.yml` gate (R002A) runs on Linux. Proposed status (effective on acceptance): V PEX.
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V **PEX** (was UNK), as proposed; no mutation control was run for this machine. This supersedes the audit-baseline V reading in `Status evidence.` and `Accepted evidence.` above, which are kept as written.

<a id="ism-sky-015"></a>
### ISM-SKY-015 — Refined sky construction, accepted frame, displayed frame and DOM commit

- **PROPOSED — R002F-A2 displayed-state candidate (2026-12-01).** The existing refined and preview hosts share NativeDisplayedSky; accepted jobs no longer own outgoing gas, a cloud-pair lease or completion of an ease. See [R002F §11](docs/state-contracts/R002F.md#11-r002f-a2-committed-displayed-state) and its linked evidence/assertion inventory. No accepted registry code or browser qualification is changed.

Original audit: **R10** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **PEX / HRS / HRS** · Historical disposition: *resolved and independently verified*

- **Scope and decision.** Construction, acceptance, composition and DOM commit of the refined sky.
- **Sources.** `real-sky/native-host.mjs` `startNativeSky` ~L60-272 (custody ~L70-71, unwind ~L267-271, `animate` try/catch ~L253, dispose ~L263-264)
- **State dimensions.** `frame/job` (accepted); `paintedFrame/paintedJob` (displayed); `pendingJob`; `status.status` {loading, pending, ready, unavailable, retiring, disposed}; `status.retirement`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `accept(result)` | current, ready | store frame; `compose()` |
  | `compose` | not disposed, cloud receipt current before and after detail compose | encode, mask, publish |
  | `failure(e)` | — | retain displayed job only if current, else clear |
  | `dispose` | not disposed/retiring | record retirement, release all, rethrow first error |

- **Guards.** cloud receipt fences (ISM-WX-005)
- **Actors and ownership.** lifecycle, asset loader
- **Effects.** canvas pixels, classes
- **Invariants.** no orphan canvas/worker after failed construction
- **Failure and recovery.** `animate` always reschedules
- **Invalid, duplicate, stale or concurrent risks.** per-compose allocations and PNG mask encode up to 20 Hz (PRA-F-34)
- **Status evidence.** D: comments + R0021 lifetime map · I: RF02 fixed (canvas after context; unwind) · V: before/after tests + mutants + native + review
- **Work orders.** R0021 (issue 33; dcc8206b, 145b7ba9; merges 294d2d37, 5279958a); R000B (ea9f8300)
- **Accepted evidence.** `tests/real-sky/native-construction-ownership.test.mjs` (pass); 17/17 mutants killed per R0021; native construction/census/retirement cells Chromium + Firefox; independent review PASS_WITH_FINDINGS (R0021 §F)
- **Tests.** `tests/real-sky/native-construction-ownership.test.mjs`, `native-host-composition.test.mjs`
- **Observed facts.** accepted (`frame/job`) and displayed (`paintedFrame/paintedJob`) are separate closure variables; compose is attempted every 50 ms (250 ms reduced) (lane D)
- **Hypotheses.** none (lane D)
- **Original catalogue contract** ([R10 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-host.mjs#L60-L234); carried forward for reference, not re-derived):
  - States: constructing; waiting; accepted but not displayed; mask decode pending; displayed current; retaining old displayed; withdrawn to preview; disposed
  - Transitions: construction disposes old owner then allocates DOM before runtime is registered.; accept stores validated current result; worker-native deep-night preparation required.; compose captures fresh native foreground; exact same-frame/rows/maskKey/full-byte equality may skip redraw.; publish checks captured job/frame identity/currentness before and after fallible lunar detail, then commits pixels/mask/class and painted provenance.; failure may retain only original paintedJob if still current; clear withdraws and asks preview update in same turn.
  - Invariants: New accepted frame cannot extend old display lease.; Mask and foreground correspond to one privately captured transaction.; Shared CSS/mask/detail authority transfers only through currentness checks.; Intended invariant every inserted DOM resource has a cleanup owner is violated during construction RF02.
  - Recovery: Normal dispose clears lifecycle, decoder, RAF/timers/listeners/client/blob URL/canvas/badge/mask. Constructor throw before global registration lacks rollback.
  - Original evidence: tests/real-sky/native-host-composition.test.mjs:14–149; tests/real-sky/cp9-presentation-cache.test.mjs:4–9; evidence/probes/rendering/protocol-probes.mjs constructorFailure
  - Original remaining risk: Synthetic2D context failure demonstrates unowned nodes; real browser frequency, DOM paint impact and failed offscreen allocation schedules are unmeasured.
- **Findings.** [PRA-F-34](docs/audit/post-rlgwo/FINDINGS.md#pra-f-34)
- **R0034 (issue 101), branch `claude/r0034-refined-sky-identity-20261113` (merged as pull request 121, main `bf79d00f`; independently reviewed).** PRA-F-34 measurement gate: no compose/allocation change; measured in three engines (60 s × 5 scenes × 2 repeats, [R0034](docs/state-contracts/R0034.md) §1.6): Chromium shows about 15 unattributed long tasks per minute (up to 337 ms, ~5% busy) in daytime scenes and ~700 data-URL encodes per minute under cloud; attribution and any optimisation are a separate owner proposal; the proposed 8 ms p95 budget is not adopted (G3). Status accepted (R0034, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103); the branch above was merged as pull request 121 and delivered, main `bf79d00f`): codes unchanged.

<a id="ism-sky-016"></a>
### ISM-SKY-016 — Solar cloud-mask decode-before-publish transaction

- **PROPOSED — R002F-A2 displayed-state candidate (2026-12-01).** The displayed decoded cloud/mask pair has its own original-capture deadline and clear replacement. A pending job/decode does not own the publication lock; exact ready obstruction can join a fresh current capture. See [R002F §11](docs/state-contracts/R002F.md#11-r002f-a2-committed-displayed-state) and its linked evidence/assertion inventory. No accepted registry code or browser qualification is changed.

Original audit: **R11** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *partly resolved*

- **Scope and decision.** Whether a decoded mask may be displayed.
- **Sources.** `real-sky/native-composition.mjs` `NativeSolarMaskPublication` ~L36-68
- **State dimensions.** `revision`, `pending{mask,image}`, `pendingContext`, `decoded`, `displayed`, `disposed`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | mask changed | — | encode, `Image.decode` pending (`pendingContext` recorded) |
  | cloud receipt no longer current | — | pending decode cancelled (`native-host.mjs` ~L159, `native-preview-host.mjs` ~L137) |
  | decode settles | current revision | displayed |

- **Guards.** revision
- **Actors and ownership.** refined/preview hosts
- **Effects.** mask
- **Failure and recovery.** no wall-clock settlement bound (RF04, retained UNVERIFIED)
- **Invalid, duplicate, stale or concurrent risks.** no decode deadline (PRA-F-36)
- **Status evidence.** D: comments + R0021 TA3 · I: partly explicit · V: unit
- **Work orders.** R000B (`pendingContext`)
- **Accepted evidence.** `cp9-mask-performance.test.mjs`, `native-composition.test.mjs`
- **Tests.** see evidence
- **Unknowns.** browser decode settlement
- **Original catalogue contract** ([R11 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-composition.mjs#L35-L68); carried forward for reference, not re-derived):
  - States: empty; one pending decode; decoded but not committed; displayed; canceled; disposed
  - Transitions: publish refuses when disposed or already pending; cached decoded/displayed and opaque gradient commit synchronously.; new URL image uses anonymous mode and waits for decode; completion fenced by revision/disposed.; finish stores decoded, invokes original context callback, and marks displayed only if callback succeeds without revision change.; cancel increments revision, blanks pending src, drops pending/displayed; dispose additionally retires decoded.
  - Invariants: One active decode; later paint opportunities do not replace it.; Failed/rejected publication cannot become displayed.; Only constant-size decoded/displayed/pending slots; callback never reads newer transaction as if it were original.
  - Recovery: Decode rejection clears pending and invokes caller failure. Caller scene/age invalidation or dispose cancels. No intrinsic wall-clock settlement deadline; frozen accepted UTC can prevent age cancellation.
  - Original evidence: tests/real-sky/native-solar-publication.test.mjs:17–91; tests/real-sky/native-preview-host.test.mjs:70,90,96; tests/real-sky/native-host-composition.test.mjs:89–120
  - Original remaining risk: No evidence that shipped browser Image.decode remains pending indefinitely. Native reproduction or platform guarantee is the decision-changing discriminator.
- **Findings.** [PRA-F-36](docs/audit/post-rlgwo/FINDINGS.md#pra-f-36)
- **R0034 (issue 101), branch `claude/r0034-refined-sky-identity-20261113` (merged as pull request 121, main `bf79d00f`; independently reviewed).** PRA-F-36 / RF04 disposition RETAINED — UNVERIFIED (R0021 owner decision kept, G4). Scope: R0021 declined a mandatory timeout, it did not adjudicate the hazard. Derived bound (source): advancing clock — cancelled by the 30 accepted-second fence; frozen clock — unbounded. Reconsideration trigger: a native observation of a decode pending > 30 s wall time or a compose blocked on `solarPublication.pending`. No timeout code added ([R0034](docs/state-contracts/R0034.md) §1.7). Status accepted (R0034, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103); the branch above was merged as pull request 121 and delivered, main `bf79d00f`): codes unchanged.

<a id="ism-sky-017"></a>
### ISM-SKY-017 — Preview base, pending paint, current display and shared DOM handoff

- **PROPOSED — R002F-A2 displayed-state candidate (2026-12-01).** Preview commits to the same displayed endpoint and stellar watermark as refinement. Restoring a page projects a current bright stellar sample without relabelling pre-hide stars. See [R002F §11](docs/state-contracts/R002F.md#11-r002f-a2-committed-displayed-state) and its linked evidence/assertion inventory. No accepted registry code or browser qualification is changed.

Original audit: **R12** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *partly resolved*

- **Scope and decision.** The synchronous numerical preview that bridges to the refined sky.
- **Sources.** `real-sky/native-preview-host.mjs` ~L10-194 (`update` ~L120-128, `present`/`tick` ~L166-167, `dispose` ~L186, registry release ~L187 only via the constructor catch ~L190)
- **State dimensions.** `value`, `pendingValue`, `previewFrame`, catalogue revisions, `nativeDriven`, `disposed`, `status.deadlineMisses` (≤8); classes `real-sky-preview-ready`, `real-sky-awaiting-input`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `present(now)` | not composed and (catalogue changed, |rate|>10, no value, not current, >100 ms) | `update()` |
  | `update` with no scene/target or paused | — | `clear()` + awaiting-input class |

- **Actors and ownership.** own `tick`, then the native loop
- **Effects.** preview canvas
- **Invalid, duplicate, stale or concurrent risks.** in bare mode `update→clear` (cloud reconcile, Moon detail clear) every frame (PRA-F-22); healthy `dispose` leaves `window.SalahSkyPreview` set (no shipped caller)
- **Status evidence.** D: comments + R0021 · I: partly explicit · V: unit
- **Work orders.** R0021 (10.3); R000B
- **Accepted evidence.** `tests/real-sky/native-preview-host.test.mjs` (construction cases pass)
- **Tests.** `tests/real-sky/native-preview-host.test.mjs`
- **Observed facts.** integrator read `update` (~L120-128): no scene, target or paused → `clear()` + awaiting-input class; `dispose` (~L186) never runs the `owned` release (~L187)
- **Hypotheses.** none (lane D)
- **Original catalogue contract** ([R12 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-preview-host.mjs#L1-L174); carried forward for reference, not re-derived):
  - States: bootstrap/head; preparing; decode pending; preview current; superseded by composed sky; paused/expired; disposed
  - Transitions: update captures physical input and geometry before fresh UTC, checks publishability including5ms*rate reserve, and bounds retry to one.; pending decode is kept while current, canceled on scene/age/headroom expiry; no new candidate replaces active decode.; publish checks catalogue/currentness before/after lunar detail; only final valid paint retires head and marks preview ready.; refined ownership cancels pending preview; native present hook takes over scheduling and cancels independent RAF.; clear removes preview-owned mask/detail and retirement style as ownership permits; failures retain only original current preview/head.
  - Invariants: Prepared or decoded candidate is not yet a visible-ready owner.; Bootstrap fallback remains independently valid after optional pack failure.; Preview/refined paths must never simultaneously claim composed pixels; detail original owner preserved on handoff.
  - Recovery: Invalid/paused/expired preview withdraws; fresh update can recover. dispose removes loop/canvas/class. Explicit standalone dispose does not itself remove CSS mask/detail; normal shipped teardown/handoff callers clear ownership, so unproven separate API use not promoted.
  - Original evidence: tests/real-sky/native-preview-host.test.mjs:41–270; tests/real-sky/native-startup-handoff.test.cjs; tests/real-sky/native-head-handoff.cjs
  - Original remaining risk: Shared DOM ownership remains distributed across flags and global closures. Native sun flicker needs frame/class/mask trace and pixel capture; mocks do not establish visibility continuity.
- **Findings.** [PRA-F-22](docs/audit/post-rlgwo/FINDINGS.md#pra-f-22)
- **R0034 (issue 101), branch `claude/r0034-refined-sky-identity-20261113` (merged as pull request 121, main `bf79d00f`; independently reviewed).** Documented: [R0034](docs/state-contracts/R0034.md) §1.3 (state list, effect table). Enforced: awaiting-input has one entry (full withdrawal once); re-entry repeats only the cloud reconcile when the recorded receipt is no longer current, the Moon-detail clear when the detail owner/renders/visibility changed, and first-paint retirement while a head exists; `dispose()` is the single idempotent terminal transition that runs the instance's owned releases and releases the registry slot and ready class only while registered. Verified by: `tests/real-sky/native-preview-lifecycle.test.mjs` ES34-08/09/10 (RED on main), mutants M5, M6, M10 killed; `native-preview-host`, `native-construction-ownership` unchanged and green. Status accepted (R0034, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103); the branch above was merged as pull request 121 and delivered, main `bf79d00f`): D EIV / I EEV / V EEV.
- **R0041 preview-clear row (issue 143), branch `claude/r0041-moon-presence-phase-direction-20261116` (not merged; owner-authorised bounded correction, merged into the candidate branch; independently reviewed: confirmed with required corrections, applied; dated note, 2026-11-24; not accepted).** Transition changed: preview `clear(reason)` (not awaiting input) → detail withdrawn only if it is not visible or its `skyOwner` is `atmospheric-preview` (`SalahMoonDetail.clearFor`); a visible refined-sky disc is left to its owners (refined host currentness fences, Moon runtime `fallback`). Unchanged: awaiting-input entry and re-entry (full withdrawal), refined host clear, runtime fallback. Documented: [R0041](docs/state-contracts/R0041.md) §11.15. Enforced: `moon/src/moon-native.mjs` handle `clearFor`, `real-sky/native-preview-host.mjs` `clear`. Verified: VM `tests/r0041-preview-clear.test.cjs` R41-PC-1..5, presenter census; native Chromium (ratio 1 and 2, both motions) and Firefox (ratio 1, full motion) 0 of 36 clears followed by an absent frame (Chromium ratio 2 full: 0 of 72; before 50 of 72, main 48 of 72); further cells: R0041 §11.16. Not verified: Safari; independent reproduction of the native ratio 2 headline. Proposed pending acceptance; no status change proposed (the status cells and counts above are unchanged).

<a id="ism-sky-018"></a>
### ISM-SKY-018 — Asynchronous preview catalogue admission revision

Original audit: **R13** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / IMS / PEX** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id R13); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Asynchronous preview catalogue admission revision
- **Sources.** `real-sky/native-preview-host.mjs` `admitCatalogue` ~L173-185; `real-sky/native-star-preview.mjs`
- **State dimensions.** `catalogueRequest` generation; identical bootstrap does not bump revision
- **Status evidence.** D: comments only · I: as original catalogue · V: `tests/real-sky/native-preview-host.test.mjs` references `catalogueRevision`/`admitCatalogue`
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** `tests/real-sky/native-preview-host.test.mjs` references `catalogueRevision`/`admitCatalogue`
- **Tests.** `tests/real-sky/native-preview-host.test.mjs` references `catalogueRevision`/`admitCatalogue`
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R13 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-preview-host.mjs#L159-L171); carried forward for reference, not re-derived):
  - States: bootstrap; validation pending; admitted replacement; failed/retained bootstrap; disposed/revoked
  - Transitions: request advances generation and validates pack asynchronously on a separate task.; completion checks request generation/disposal before adopting revision.; admitted revision invalidates prepared candidate; each publish compares original revision.; null reset restores bootstrap only when identity differs.
  - Invariants: Late catalogue A cannot repaint after B/reset/dispose.; Hash/schema failure cannot publish claimed identity.; Repeated unchanged bootstrap reset avoids pointless rebuild.
  - Recovery: Validation failure leaves valid bootstrap authority; later valid request can recover. Async CPU validation itself cannot be aborted mid-computation.
  - Original evidence: tests/real-sky/native-preview-host.test.mjs:177–205,258–270; tests/real-sky/native-star-preview.test.mjs
  - Original remaining risk: No large malicious catalogue execution-time claim; size/hash admission is source-bound, not a calibrated native responsiveness measurement.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: covered with unverified transitions (F-11), re-run after R0034 ([R0038 contract](docs/state-contracts/R0038.md) §3, row SKY-018). Verified by: `tests/real-sky/native-preview-host.test.mjs` 27/27 on main `a196351b` ("late catalogue hash completion cannot resurrect a revoked asset admission", "resetting an unchanged bootstrap cancels admission without rebuilding its sky", "invalid catalogue cannot become the displayed identity…"). Mutants killed (disposable copy): the admission-time revision check removed (two cases fail), the unchanged-bootstrap guard removed. **Unverified (independent review, surviving mutants):** the publish-time `catalogueRevision!==revision` compare, the `revision===catalogueRequest` guard in the catch path, `catalogue=null` in `dispose`, and the `catalogueError=null` reset; the entry's transition "each publish compares its original revision" is therefore not mutation-controlled. Proposed status (effective on acceptance): V PEX (unchanged); D and I unchanged.
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V PEX, unchanged (the census proposal equals the baseline; F-11); no cell edited.

<a id="ism-sky-019"></a>
### ISM-SKY-019 — Document head background and initial lunar CSS lease (first paint)

Original audit: **R14** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md), [G](docs/audit/post-rlgwo/lanes/G-omission-pass.md) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *still implicit or vulnerable*

- **Scope and decision.** Head-time background before the native scene exists.
- **Sources.** `real-sky/native-first-paint.mjs` ~L10-50 (identity `[lat,lon,c.tz||'America/New_York','wall']` ~L18; `Number(params.get(k))` ~L15); retirement `native-preview-host.mjs` ~L39-46
- **State dimensions.** `SalahFirstPaint` value / error; skipped for `simTime|simDate|timeScale`
- **Actors and ownership.** head script
- **Effects.** initial CSS pixels
- **Invariants.** retired on first successful preview publish or failed currentness
- **Failure and recovery.** Moon head failure records `SalahFirstPaint.error` (ISM-MOON-016)
- **Invalid, duplicate, stale or concurrent risks.** blank camera parameter becomes 0 here but `NaN`/throw natively; `simDate` (not a native parameter) suppresses first paint; reduced-motion and identity formats duplicated (OM-07, PRA-F-37)
- **Status evidence.** D: comments · I: implicit · V: unit, default zone only
- **Work orders.** none
- **Accepted evidence.** `tests/real-sky/native-first-paint.test.mjs` (default-zone fixtures only)
- **Tests.** `tests/real-sky/native-first-paint.test.mjs`
- **Original catalogue contract** ([R14 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-first-paint.mjs#L1-L49); carried forward for reference, not re-derived):
  - States: ineligible simulation; eligible head candidate; head CSS displayed; preview replaces; expired/revoked
  - Transitions: ordinary clock entry creates sharedconfig UTC/perf snapshot and bootstrap stars/sky before full runtime.; optional initial lunar head uses actual opacity, canonical profile and exact admitted receiver.; failed first preview retains only still-current unpaused head; successful preview retires its style/global lease.; initial lunar result has separate one-shot adoption/retirement R21.
  - Invariants: Head must not adopt reference/simulated authority.; Failed later scene must not resurrect expired startup CSS.; First lunar opaque coverage and atmospheric foreground use same join contract as later detail.
  - Recovery: Invalid assets/head generation records initial error instead of fabricating refined readiness; later bootstrap/runtime can recover. Document teardown ends lease.
  - Original evidence: tests/real-sky/native-first-paint.test.mjs; tests/real-sky/native-celestial-startup.test.mjs; tests/real-sky/native-startup-critical-path.test.mjs; tests/real-sky/moon_build_guard_test.py:77
  - Original remaining risk: Source order/assertions and DOM mocks do not establish first actual browser paint, all native startup sizes, or sun/cloud flicker.
- **Findings.** [PRA-F-37](docs/audit/post-rlgwo/FINDINGS.md#pra-f-37)
- **R0034 (issue 101), branch `claude/r0034-refined-sky-identity-20261113` (merged as pull request 121, main `bf79d00f`; independently reviewed).** Enforced parity: native camera rule (blank → refusal; a non-finite camera installs no head), temporal owners `simTime`/`timeScale` parity-tested (`simDate` kept head-less: dropping it changes an accepted moon test; owner sub-choice G1), reduced-motion expression equal to `isMotionReduced`. Verified by: four ES34-11 tests in `tests/real-sky/native-first-paint.test.mjs` (identity parity for Riyadh, London and the default zone; R002D owns the zone element), mutant M7 killed. Status accepted (R0034, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103); the branch above was merged as pull request 121 and delivered, main `bf79d00f`): D EIV / I EEV / V EEV.

<a id="ism-sky-020"></a>
### ISM-SKY-020 — Native snapshot adapter and single paint-hook installation

Original audit: **R15** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / IMS / PEX** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** How renderer owners read native state.
- **Sources.** `real-sky/native-host-hooks.js` ~L5-68
- **State dimensions.** `capture(false)` (no layout) vs `capture()`; `notify()` after each `commitSkyScene`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `capture(false)` | — | snapshot without layout |
  | `capture()` | — | measures the sun anchor |
  | after each `commitSkyScene` (generated injection) | — | `notify()` → `SalahRealSky.request()` |

- **Actors and ownership.** refined/preview hosts
- **Invalid, duplicate, stale or concurrent risks.** `reconcileClouds()` can withdraw cloud state and repaint the header from inside renderer capture/compose (PRA-F-15)
- **Status evidence.** D: comments · I: implicit · V: unit
- **Work orders.** R000B (`reconcileClouds`, `cloudsCurrent`)
- **Accepted evidence.** `tests/r000b-sky-withdrawal.test.mjs` pass
- **Tests.** `tests/r000b-sky-withdrawal.test.mjs`
- **Original catalogue contract** ([R15 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-host-hooks.js#L5-L65); carried forward for reference, not re-derived):
  - States: installed; capturing current snapshot; native-driven preview; document hidden/paused
  - Transitions: capture validates and copies current native state; geometry optional to avoid repeated layout and lunar texture work on identity checks.; notify requests refined work; native paint calls preview.present so independent preview RAF retires.; QA wraps existing diagnostic owner and may read lunar runtime state getter.
  - Invariants: Native remains sole phase/time/weather/observer owner; renderer adapter introduces no second physical clock.; No duplicate synchronous preview paint in notify.; Status reads are not proof of actual presented pixels.
  - Recovery: Bad capture is rejected by downstream owners; document/runtime owns hook lifetime. Methods are global only within the native document.
  - Original evidence: tests/real-sky/cp9-ownership-age.test.mjs; tests/real-sky/native-contract.test.mjs; tests/real-sky/native-preview-host.test.mjs:170
  - Original remaining risk: Lunar state getter can adopt pending initial preview, so diagnostics are not perfectly observational; production correctness still publication-fenced. No independent bug demonstrated.
- **Findings.** [PRA-F-15](docs/audit/post-rlgwo/FINDINGS.md#pra-f-15)
- **R0036 (issue 103), branch `claude/r0036-diagnostic-purity-20261115` (not merged; no independent review yet).** Disposition of PRA-F-15(c) (amendment R0036-A1): the capture-time `reconcileClouds()` is a deliberate consumer-side R000B fence, not a diagnostic side effect, and is retained. Corrected risk sentence: `reconcileClouds()` may withdraw cloud state and repaint the header from inside the refined renderer's production capture by design (R000B); no diagnostic entry point (`qaState`, its CP9 wrapper, `debugMotion`, `realSkyState`) reaches `withdrawCloudState`, `paintWeatherHeader` or `reconcileCloudPublication`. Pinned: R36-07 (capture reconciles exactly once, before the cloud canvas is read; green at the baseline by design) and its delete-the-call mutant; purity spy R36-01. See [R0036 contract](docs/state-contracts/R0036.md).
  - Proposed status (effective on acceptance): D corrected as above; I / V unchanged except the R36-01/R36-07 purity and pin tests.


<a id="ism-sky-021"></a>
### ISM-SKY-021 — Bounded camera/lunar sampling geometry memoisation

Original audit: **R16** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / IMS / EEV** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id R16); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Bounded camera/lunar sampling geometry memoisation
- **Sources.** `real-sky/native-preview.mjs` ~L17-31, ~L362-382
- **State dimensions.** FIFO 4 entries each
- **Invalid, duplicate, stale or concurrent risks.** bounded
- **Status evidence.** D: comments only · I: as original catalogue · V: `tests/real-sky/cp9-presentation-cache.test.mjs` asserts the bounded memo
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** `tests/real-sky/cp9-presentation-cache.test.mjs` asserts the bounded memo
- **Tests.** `native-lunar-cache.test.mjs` (lunar memo) and R0038 `native-display-geometry-cache.test.mjs` (display memo); `cp9-presentation-cache.test.mjs` does not assert a bound (corrected by R0038)
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R16 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-preview.mjs#L17-L31); carried forward for reference, not re-derived):
  - States: missing geometry; lazy cells uncomputed; computed cell hit; map capacity reached/oldest eviction
  - Transitions: cache only supported bounded native camera/raster geometries; unsupported shapes compute directly.; exact camera/grid key hit reuses geometry; missing entries initialize lazy cells.; insertion at capacity evicts oldest, not arbitrary current physical values.
  - Invariants: No physical UTC, weather, illumination, exposure or admitted frame retained in these geometry caches.; Each map capacity4; lunar admitted grid bounded to68 steps.; Camera/geometry key changes force new geometry.
  - Recovery: No async/cancellation. Invalid geometry rejected upstream; realm termination releases maps; old entries FIFO evicted.
  - Original evidence: tests/real-sky/native-preview.test.mjs:12–23; tests/real-sky/native-lunar-cache.test.mjs:26–27 includes eviction-removal mutant; tests/real-sky/native-lunar-fused.test.mjs
  - Original remaining risk: Bounded count is source/test evidence; total retained native heap and performance benefit not profiled here.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: explicit contract and verification added ([R0038 contract](docs/state-contracts/R0038.md) §4). The existing citation (`cp9-presentation-cache.test.mjs` "asserts the bounded memo") is corrected: that file asserts presentation-skip equality and contains no reference to either memo bound. The lunar map (`lunarGeometryCache`) is covered by `native-lunar-cache.test.mjs` 2/2 (eviction-removal mutant). The display map (`displayGeometryCache`, `real-sky/native-preview.mjs`) is now covered by `tests/real-sky/native-display-geometry-cache.test.mjs` 7/7: six distinct camera views leave size four with the oldest evicted; a repeated view returns the memoised object; views differing only in `rollDeg` are distinct keys; removing the eviction statement, the cache hit or `rollDeg` from the key fails the same discriminators (in-test mutants of the shipped source, each asserted to have changed the source). Proposed status (effective on acceptance): V EEV; D and I unchanged.
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V **EEV** (was PEX), as proposed; D and I unchanged. This supersedes the audit-baseline V reading in `Status evidence.` and `Accepted evidence.` above, which are kept as written.

<a id="ism-sky-022"></a>
### ISM-SKY-022 — Preview raster private-byte custody and lazy fields

- **PROPOSED — R002F-A2 displayed-state candidate (2026-12-01).** Transition endpoints whitelist flat numerical planes and preserve the oldest gas UTC. Lazy producer planes overwritten by worker output are not materialized, and raster ancestry is bounded. See [R002F §11](docs/state-contracts/R002F.md#11-r002f-a2-committed-displayed-state) and its linked evidence/assertion inventory. No accepted registry code or browser qualification is changed.

Original audit: **R17** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / IMS / PEX** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id R17); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Preview raster private-byte custody and lazy fields
- **Sources.** `real-sky/native-star-preview.mjs` ~L20, ~L139-178
- **State dimensions.** `preparedFields` WeakMap
- **Status evidence.** D: comments only · I: as original catalogue · V: `tests/real-sky/native-star-preview.test.mjs` exercises the raster; the WeakMap custody is not separately asserted
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** `tests/real-sky/native-star-preview.test.mjs` exercises the raster; the WeakMap custody is not separately asserted
- **Tests.** `tests/real-sky/native-star-preview.test.mjs` exercises the raster; the WeakMap custody is not separately asserted
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R17 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-star-preview.mjs#L139-L178); carried forward for reference, not re-derived):
  - States: validated source copy; encoded-only use; linear field materialized once; raster unreachable
  - Transitions: join validates full source arrays including unused tails and takes private copy.; gas/linear getter lazily decodes only when consumer requests fields, memoized for same returned raster.; region operations consume current exact foreground transfer; no reused physical frame authority.
  - Invariants: Caller mutation of original input bytes cannot silently alter already prepared transaction.; All source pixels validated, not only currently sampled region.; Weak keys do not root dead rasters.
  - Recovery: Invalid source throws; owner failure path withdraws/retains prior current pixels. Resource lifetime ends with returned raster and dependent closures.
  - Original evidence: tests/real-sky/native-star-preview.test.mjs:79–103
  - Original remaining risk: Returned mutable typed arrays are consumer-owned; internal consumers inspected treat admitted planes as immutable. Hostile caller mutation after exposure is not separately guarded.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: retain implicit ([R0038 contract](docs/state-contracts/R0038.md) §3). The raster private-byte custody has no consequential transition (a weak memo and a private copy); `native-star-preview.test.mjs` 9/9 exercises raster validation and "prepared sky owns its source bytes and stars; later inputs cannot alter lunar masks or raw fields". Trigger: exposing prepared planes to a mutating consumer. Proposed status (effective on acceptance): V PEX (unchanged).
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V PEX, unchanged (the census proposal equals the baseline); no cell edited.

<a id="ism-sky-023"></a>
### ISM-SKY-023 — Exact immutable encoding-table initialisation

Original audit: **R18** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / IMS / PEX** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id R18); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Exact immutable encoding-table initialisation
- **Sources.** `real-sky/native-host.mjs` ~L11-49; `real-sky/native-encoding.mjs`
- **State dimensions.** one table per realm
- **Status evidence.** D: comments only · I: as original catalogue · V: `tests/real-sky/native-encoding.test.mjs`, `native-host-encoding.test.mjs`
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** `tests/real-sky/native-encoding.test.mjs`, `native-host-encoding.test.mjs`
- **Tests.** `tests/real-sky/native-encoding.test.mjs`, `native-host-encoding.test.mjs`
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R18 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-host.mjs#L11-L48); carried forward for reference, not re-derived):
  - States: uninitialized; initialized immutable table; per-call interval hit/miss
  - Transitions: first encode builds oracle binary64 thresholds/buckets; subsequent pixels search exact interval.; same-call previous interval may shortcut comparison; changed input validates finite range and searches exact edges.; no per-frame/scene/UTC colour output memo.
  - Invariants: Cache accelerates exact code boundaries rather than approximating physical radiance.; Per-call stream shortcut cannot leak between frames.; Bad/overflow inputs still rejected on cache hit paths.
  - Recovery: Synchronous; initialization errors propagate; realm lifetime table bounded. No async reentrancy under JS single-threaded module execution.
  - Original evidence: tests/real-sky/native-host-encoding.test.mjs:14–35; tests/real-sky/native-host-streams.test.mjs:7–31; tests/real-sky/native-encoding.test.mjs
  - Original remaining risk: Exact byte equality is not perception, tone-calibration or native performance certification. Module copies in worker/UI retain their own bounded tables.
- **R0034 sky-physics registry pass (2026-11-14; documentation only, codes unchanged; accepted, issue 101, [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103)).**
  Tone map and output quantisation, from source on main `91c60ed2`:
  - Tone map: code = round(255·sRGB_OETF(1 − exp(−E·L))) per channel (`nativeOracleCode`,
    `native-encoding.mjs` L9); E = auto exposure (ISM-SKY-033). `encodeNativeFrame` (preview, L27-40) and
    `encodeNativeDisplayInto` (refined, `native-host.mjs` L18-49) return the same codes; the refined path adds an
    8192-bin bracket table and an equal-channel shortcut, never an approximation.
  - Quantisation: plain 8-bit rounding at exact binary64 thresholds; **no dither, noise, blue-noise or ordered
    table** in either encoder or in `nativeDisplayCode` (cloud join). Smooth gradients therefore produce 1-LSB
    contour steps whose spacing follows the local gradient (R0034 round 4 measured canvas residual 0.22 grey
    levels against an 8-bit control of 0.29).
  - Lifetime: thresholds built once per realm on first encode; the refined bracket table once per module copy;
    no invalidation is needed (exposure is an input, not a key).
  - Tests: `tests/real-sky/native-encoding.test.mjs`, `native-host-encoding.test.mjs`, `native-host-streams.test.mjs`,
    `cloud-transfer.test.mjs`. Ownership of the artifact hypotheses: ISM-SKY-037.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: already covered ([R0038 contract](docs/state-contracts/R0038.md) §3, row SKY-023). Verified by: `tests/real-sky/native-encoding.test.mjs` 4/4 (all 255 quantisation boundaries and adjacent doubles; oracle across exposures; invalid buffer, channel and exposure rejected) and `native-host-encoding.test.mjs` 3/3 (transitions and binary64 neighbours; host buckets; invalid channel and exposure rejected before publication). The table is bounded per realm. No mutation control was run. Proposed status (effective on acceptance): V PEX (unchanged).
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V PEX, unchanged (the census proposal equals the baseline); no cell edited.

<a id="ism-sky-024"></a>
### ISM-SKY-024 — Spectral selection and B–V fit retention

Original audit: **R31** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **EIV / HRS / HRS** · Historical disposition: *resolved and independently verified*

- **Scope and decision.** Retention of fitted spectra for twilight B–V values.
- **Sources.** authored `tools/native_core_spectral_cache.py` ~L1-49 applied by `tools/build_native.py` ~L15; output `real-sky/core/src/spectral.mjs` ~L9-43
- **State dimensions.** inner `sfFitCache` 0..12,000 (FIFO); outer `sfCache` 0..12,000 (frozen when full)
- **Guards.** source/output digests pinned
- **Actors and ownership.** generator
- **Effects.** memory
- **Invariants.** spectral numbers bit-identical
- **Failure and recovery.** digest drift fails the build before that file is written
- **Invalid, duplicate, stale or concurrent risks.** continuous twilight B–V has ~0 hit rate (ES27-06), so each miss still runs a 48-step bisection
- **Status evidence.** D: R0027 + AGENTS · I: RF03 fixed · V: before/after + mutants + review
- **Work orders.** R0027 (issue 69, PR 82, merge 546d8828; 77014952)
- **Accepted evidence.** spectral-fit-cache-state/-mutations/-generated pass (lane D 183/183 incl. other files); ES27-08 `distinctSampleArrays=24000`; R0027 acceptance reconciliation
- **Tests.** `tests/real-sky/spectral-fit-cache-*.test.mjs`
- **Unknowns.** heap and latency (no measurement claimed)
- **Original catalogue contract** ([R31 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/core/src/spectral.mjs#L9-L41); carried forward for reference, not re-derived):
  - States: colour absent; 48-step fit computed; fit retained indefinitely; outer cache full but fit map still growing
  - Transitions: outer hit returns immutable selection; miss may fit exact B–V then store fit unconditionally.; outer cache stops adding at12000; inner cache has no coupled bound/eviction.; changing solar altitude feeds continuous twilight B–V in both physical model and UI preview.
  - Invariants: Intended bounded computational memoization is violated: fit map can retain one95-sample spectrum per distinct valid time-dependent colour.; Immutability protects values but not resource bound.
  - Recovery: Only realm/module termination releases fit map; asset/runtime retry in same UI realm does not reset module cache. Worker restart resets worker copy.
  - Original evidence: evidence/probes/rendering/protocol-probes.mjs spectralRetention:12020 colours→12020 fits and12000 outer entries; no existing fit-cache capacity test observed; evidence/probes/rendering/twilight-reachability.mjs:actual pinned physical/preview twilight colour expressions at1000 solar altitudes,1989 distinct fitted colours retained
  - Original remaining risk: Real retained bytes, time until pressure and user-visible latency/GC effects were not measured; native duration/rate distributions remain unknown.

<a id="ism-sky-025"></a>
### ISM-SKY-025 — Bounded legacy photometry spectral memo

Original audit: **R32** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / IMS / PEX** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id R32); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Bounded legacy photometry spectral memo
- **Sources.** `real-sky/core/src/photometry.mjs` ~L27-35
- **State dimensions.** add below 2048
- **Status evidence.** D: comments only · I: as original catalogue · V: only `spectral-fit-cache-fixture.mjs` imports `photometry.mjs`; no test asserts the 2048 memo — lowered to unknown or insufficient evidence
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** only `spectral-fit-cache-fixture.mjs` imports `photometry.mjs`; no test asserts the 2048 memo
- **Tests.** only `spectral-fit-cache-fixture.mjs` imports `photometry.mjs`; no test asserts the 2048 memo
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R32 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/core/src/photometry.mjs#L27-L35); carried forward for reference, not re-derived):
  - States: miss; cached hit; capacity reached/non-retaining compute
  - Transitions: first distinct colour computes normalized spectrum and stores only below2048.; after capacity results still compute correctly without adding entries.; null colour uses declared unknown-neutral proxy.
  - Invariants: Strong cache retention bounded2048.; No UTC/frame authority in key or value.
  - Recovery: Synchronous validation/normalization; caller errors propagate; module lifetime/realm termination releases cache.
  - Original evidence: native photometric rendering integration in parent cohort; no isolated mutation/capacity test observed here
  - Original remaining risk: Returned object/samples are mutable and repeated hit shares them. Internal inspected consumers treat them read-only; arbitrary caller mutation could poison later results but no production mutation path established.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: retain implicit ([R0038 contract](docs/state-contracts/R0038.md) §3, F-8). `spectrumForColour` (the 2048-entry memo) is reached only through `starRgbFlux`, and no shipped module calls `starRgbFlux`: the functions are present in the bundles as dead code (calls searched over `real-sky/core/src`, `real-sky/*.mjs` and the generated bundles). Vendor `photometry.test.mjs` 15/15 exercises `starRgbFlux`; no case asserts the 2048 bound. Byte-identical to vendor (sha256 `c8ae1c83…`). Trigger: any shipped caller of `starRgbFlux` or `spectrumForColour`. Proposed status (effective on acceptance): V PEX, with the note that the bound itself is unasserted and unreachable.
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V **PEX** (was UNK), as proposed: vendor `photometry.test.mjs` ('red star differs from blue') discriminates the memo key, because an independent reviewer's constant-key mutant fails it. The cache-hit path and the 2048 bound are not discriminated (both mutants survive), and the memo is unreachable from shipped callers (F-8). This supersedes the audit-baseline V reading in `Status evidence.` and `Accepted evidence.` above, which are kept as written.

<a id="ism-sky-026"></a>
### ISM-SKY-026 — Atmosphere validation capability and weak coefficient memo

Original audit: **R33** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / IMS / PEX** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id R33); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Atmosphere validation capability and weak coefficient memo
- **Sources.** `real-sky/core/src/atmosphere.mjs` ~L7; `sky-background.mjs` ~L14, ~L47
- **State dimensions.** WeakSet/WeakMap by object identity
- **Invalid, duplicate, stale or concurrent risks.** per-job recomputation expected (new object each job)
- **Status evidence.** D: comments only · I: as original catalogue · V: `native-contract.test.mjs`/`native-preview.test.mjs` import the atmosphere module but do not assert the memo — lowered to unknown or insufficient evidence
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** `native-contract.test.mjs`/`native-preview.test.mjs` import the atmosphere module but do not assert the memo
- **Tests.** `native-contract.test.mjs`/`native-preview.test.mjs` import the atmosphere module but do not assert the memo
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R33 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/core/src/atmosphere.mjs#L7-L21); carried forward for reference, not re-derived):
  - States: untrusted input; validated frozen atmosphere; coefficient miss/hit; unreachable/collectable
  - Transitions: foreign object is fully validated and copied/frozen; only private WeakSet identity skips validation.; coefficient table computed once per admitted object, never by mutable user stamp alone.; new native weather/atmosphere object obtains separate coefficients; weak ownership allows collection.
  - Invariants: Caller mutation cannot change a normalized atmosphere.; __cp6Atmosphere property alone is not a capability.; Weak caches do not strongly accumulate past atmosphere objects.
  - Recovery: Invalid conflicting transmission/optical-depth or out-of-range fields reject; new valid input recovers synchronously. No cancellation or explicit dispose required.
  - Original evidence: tests/real-sky/native-preview.test.mjs physical preparation integration; no isolated spoofed-validation-marker probe performed in this lane
  - Original remaining risk: Reuse effectiveness depends on callers sharing normalized objects; repeated equivalent new objects recompute. No performance measurement or optimization request implied.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: capability covered, weak memo retained implicit ([R0038 contract](docs/state-contracts/R0038.md) §3, row SKY-026). Verified by: vendor `cp6_atmosphere.test.mjs` 28/28 ("CP6 callers cannot bypass atmospheric validation with an internal marker", "invalid atmosphere and ambiguous cloud inputs rejected"). Byte-identical to vendor (sha256 `0d1f5a2c…`). Mutant killed: a validation bypass by the `__cp6Atmosphere` marker. The weak coefficient memo has no assertion. Proposed status (effective on acceptance): V PEX.
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V **PEX** (was UNK), as proposed: the capability is mutation-controlled; the weak coefficient memo has no assertion. This supersedes the audit-baseline V reading in `Status evidence.` and `Accepted evidence.` above, which are kept as written.

<a id="ism-sky-027"></a>
### ISM-SKY-027 — Per-physical-model solar sample grid lifetime

Original audit: **R34** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / IMS / UNK** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id R34); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Per-physical-model solar sample grid lifetime
- **Sources.** `real-sky/core/src/sky-background.mjs` ~L72-96
- **State dimensions.** `grid` Map ≤ 19×36 per model
- **Status evidence.** D: comments only · I: as original catalogue · V: spectral-cache tests import `sky-background.mjs` but do not assert the grid lifetime — lowered to unknown or insufficient evidence
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** spectral-cache tests import `sky-background.mjs` but do not assert the grid lifetime
- **Tests.** spectral-cache tests import `sky-background.mjs` but do not assert the grid lifetime
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R34 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/core/src/sky-background.mjs#L72-L96); carried forward for reference, not re-derived):
  - States: model created; node missing; node computed; node reused; model unreachable
  - Transitions: current physical model created from accepted state; solarNode memoizes exact ia/azimuth wrapped indices.; solarAt admits altitude0..18 grid bands and36 azimuth columns, interpolation samples up to684 distinct nodes.; new model creates new map; changing host UTC creates new model, not global time cache.
  - Invariants: Physical sampling cache lifetime is exactly one current model; geometry caches are separate.; At most19×36 solar nodes under admitted sample path.; Moon/natural/cloud terms evaluated from current model rather than frozen coarse solar grid.
  - Recovery: Synchronous failure propagates to renderer unavailable. Releasing model releases grid; no temporal cancellation itself.
  - Original evidence: tests/real-sky/native-preview.test.mjs; tests/real-sky/native-lunar-component.test.mjs; tests/real-sky/native-lunar-fused.test.mjs
  - Original remaining risk: Returned model exposes same state reference; external mutation after cached nodes could mix epochs. Internal inspected callers create fresh state and do not mutate it during sampling, so no shipped schedule proved.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: retain implicit ([R0038 contract](docs/state-contracts/R0038.md) §3). The solar sample grid (`grid` Map in `createSkyModel`, at most 19 x 36 nodes) is created per model, and every shipped caller creates a new model per job (`native-preview.mjs`, `physical-sky-renderer.mjs`); no test asserts the node count (`solarNodeCount()` is reported as a diagnostic only). Byte-identical to vendor (sha256 `7001d7cc…`). Trigger: reuse of a model across jobs or UTC instants. Proposed status (effective on acceptance): V PEX, with the note that the bound is structural, not asserted.
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): the proposed V PEX is **not applied**; V stays UNK. The census row cites no test that exercises the grid's transitions at assertion level ([R0038 contract](docs/state-contracts/R0038.md) §3.1: none asserts the node count; no mutation control), and the vocabulary's PEX for V requires unit tests that cover part of the transitions. Vendor `cp6_atmosphere.test.mjs` cases that call `createSkyModel(...).sample(...)` do populate the grid, but an independent reviewer's mutants (constant node key, hit path removed, azimuth wrap removed) all survive `cp6_atmosphere` 28/28, so no transition is discriminated. On this evidence the V reading is IMS (no test exercises the consequential transitions); it is kept at the baseline UNK, because a change to IMS would be a new proposal. Open residual ([R0038 contract](docs/state-contracts/R0038.md) §12).

<a id="ism-sky-028"></a>
### ISM-SKY-028 — Native target-elevation acceptance lease

Original audit: **R35** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md), [B](docs/audit/post-rlgwo/lanes/B-weather-location.md) · Status D / I / V: **IMS / PEX / PEX** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id R35); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Native target-elevation acceptance lease
- **Sources.** `real-sky/native-host-hooks.js` ~L4-9, ~L23; injection `tools/build_native.py` ~L69-71
- **State dimensions.** CP9 elevation bound to generation/coordinates
- **Invalid, duplicate, stale or concurrent risks.** the legacy native copy is unbound (ISM-WX-008)
- **Status evidence.** D: comments only · I: as original catalogue · V: `tests/real-sky/cp9-elevation.test.mjs` asserts the CP9 elevation binding
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** `tests/real-sky/cp9-elevation.test.mjs` asserts the CP9 elevation binding
- **Tests.** `tests/real-sky/cp9-elevation.test.mjs` asserts the CP9 elevation binding
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R35 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/native-host-hooks.js#L4-L8); carried forward for reference, not re-derived):
  - States: no accepted elevation; tuple admitted; tuple ineligible after target/generation/weather change; new tuple accepted
  - Transitions: acceptedElevation admits finite bounded height only for exact current runtime generation and coordinates.; capture uses tuple only with eligible selected weather and same generation/coordinates; otherwise explicit0m estimate/source label.; new accepted tuple replaces prior; A→B→A generation prevents reuse of A old record.
  - Invariants: Legacy scalar elevation is not accepted astronomical metadata.; Same numeric coordinates after generation change do not revive stale altitude custody.
  - Recovery: Invalid acceptance returnsfalse without replacing tuple; current later native weather/elevation acceptance recovers. Tuple can remain retained but has no authority outside guard.
  - Original evidence: tests/real-sky/cp9-elevation.test.mjs
  - Original remaining risk: Network elevation provider acceptance itself is outside this lane. Static source labels do not establish correctness of measured terrain elevation.
- **Findings.** [PRA-F-17](docs/audit/post-rlgwo/FINDINGS.md#pra-f-17)
- **R0032 (issue 99), branch `claude/r0032-location-retention-20261115` (not merged; no independent review yet).** Note only: the CP9 elevation lease (`real-sky/native-host-hooks.js`, injected writer in `tools/build_native.py`) is preserved byte-for-byte; the legacy custody is now coordinate-bound as well (ISM-WX-008), so the two custodies no longer disagree on location binding. Proposed status: codes unchanged.

<a id="ism-sky-029"></a>
### ISM-SKY-029 — Catalogue-bound diffuse resource capability

Original audit: **R36** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **IMS / PEX / PEX** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id R36); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Catalogue-bound diffuse resource capability
- **Sources.** `real-sky/core/src/diffuse-binding.mjs` ~L4-18; `registered-starlight.mjs`
- **State dimensions.** capability per catalogue
- **Status evidence.** D: comments only · I: as original catalogue · V: no repository test found that imports `diffuse-binding.mjs` (vendor tests not examined) — lowered to unknown or insufficient evidence
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** no repository test found that imports `diffuse-binding.mjs` (vendor tests not examined)
- **Tests.** vendor `cp74_binding.test.mjs` (corrected by R0038: examined; run by the R002A Linux gate)
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R36 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/real-sky/core/src/diffuse-binding.mjs#L4-L18); carried forward for reference, not re-derived):
  - States: untrusted catalogue/asset; hash-matched parsed data; issued same-realm capability; bound bridge reused; unreachable
  - Transitions: verify exact unmodified catalogue text hash against asset; validate catalogue and copy/freeze private data.; construct sampler with matching hash; only successful binding added to private WeakSet.; bridge accepts only issued binding and its associated catalogue, caches bridge weakly by binding identity.
  - Invariants: An object with correct-looking kind/hash fields cannot forge issued capability.; Catalogue and removed-source diffuse map cannot be silently mismatched.; Caller mutation of original parsed arrays cannot change private sampler.
  - Recovery: Any mismatch rejects; R07 marks requested diffuse unavailable and R09 declares fallback. Capability lifetime follows strong caller refs; WeakSet/WeakMap do not retain retired resource alone.
  - Original evidence: tests/real-sky/native-engine.test.mjs integration; admission source read; no isolated forged-binding probe added here
  - Original remaining risk: Byte hash validates content identity, not publisher authenticity; pin/source provenance is external to capability. Internal code can deliberately pass mutable state but not forge same-realm WeakSet identity.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: already covered ([R0038 contract](docs/state-contracts/R0038.md) §3, F-3 withdrawn). Verified by: vendor `cp74_binding.test.mjs` 3/3 ("binding verifies the actual catalogue bytes and freezes catalogue identity", "binding does not accept a forged descriptor or old HYG diagnostic"). Byte-identical to vendor (sha256 `4f5cec34…`). Mutants killed: the issued binding not recorded, the catalogue byte hash check removed, forgery by `kind` (by `cp74_transport`). The forged-descriptor case in `cp74_binding` offers only `{catalogueSha256}`, so forgery by a `kind` field survives that file alone; it is killed by `cp74_transport.test.mjs` (the case that passes a copied binding `{...binding}` and requires a `/bound/i` throw), which therefore does exercise the capability (independent review, corrected from the first census). Trigger: any change to `isBoundRegisteredStarlight`. The vendor suite runs in the registered `vendor-scientific` runner command (R0028), which the advisory `qualification.yml` gate (R002A) runs on Linux. Proposed status (effective on acceptance): V PEX (no further mutation control run on the remaining transitions).
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V **PEX** (was UNK), as proposed. This supersedes the audit-baseline V reading in `Status evidence.` and `Accepted evidence.` above, which are kept as written.

<a id="ism-sky-030"></a>
### ISM-SKY-030 — Page-lifecycle fan-out across sky owners

- **PROPOSED — R002F-A2 displayed-state candidate (2026-12-01).** Native restoring publication refreshes Sun, Moon and preview stars before exposure, with the inherited prayer/weather-facts boundaries retained. Short hides preserve acknowledged intermediate values; wall/accepted-time bounds still run across hides. See [R002F §11](docs/state-contracts/R002F.md#11-r002f-a2-committed-displayed-state) and its linked evidence/assertion inventory. No accepted registry code or browser qualification is changed.

Original audit: **new (NEW-D-03)** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md) · Status D / I / V: **EIV / IMS / EEV** · Historical disposition: *new*

- **Scope and decision.** What each sky owner does on pagehide, hide/offscreen and persisted pageshow.
- **Sources.** `real-sky/native-assets.mjs` ~L70-72; `src/native/index.html` L3891-3895; `real-sky/native-host.mjs` ~L255; `real-sky/native-lifecycle.mjs` ~L55; `real-sky/native-preview-host.mjs` (no lifecycle listener)
- **State dimensions.** refined: suspend/resume; loop: visibility + IntersectionObserver; preview: none (relies on `capture().paused`); cloud motion: rebase
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | pagehide | — | refined: suspend → dispose (no preview handoff); loop: follows visibility; preview: none |
  | hidden / offscreen | — | refined frame invalidated (pause in identity); loop `stop()`; preview `update` clears with awaiting-input |
  | persisted pageshow | — | refined: resume → new pack load, new worker; loop `start()`; preview rebuilds on next `present` |

- **Actors and ownership.** page lifecycle
- **Effects.** worker re-render on every hide/show
- **Invalid, duplicate, stale or concurrent risks.** preview is a page-lifetime singleton with no suspend; every hide/show withdraws the refined frame (by design) (PRA-F-22)
- **Status evidence.** D: R0021 retirement only · I: distributed · V: unit + partial native
- **Work orders.** R0021 (retirement only)
- **Accepted evidence.** `tests/real-sky/cp9-page-lifecycle.test.mjs` pass; R0021 native non-persisted navigation only ("No restore was obtained in any run")
- **Tests.** `tests/real-sky/cp9-page-lifecycle.test.mjs`
- **Unknowns.** bfcache
- **Findings.** [PRA-F-22](docs/audit/post-rlgwo/FINDINGS.md#pra-f-22)
- **R0034 (issue 101), branch `claude/r0034-refined-sky-identity-20261113` (merged as pull request 121, main `bf79d00f`; independently reviewed).** Fan-out table documented ([R0034](docs/state-contracts/R0034.md) §1.4); no preview page-lifecycle listener (G2 default). Unit regression: ES34-10 (120 paused `present` calls → zero renders/publishes; withdrawal once). Native: cites the R0021 final certificate (0 rAF after a trusted `pagehide`, incl. a real headed-Chromium bfcache restore) — correcting the earlier "only synthetic" statement. Status accepted (R0034, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103); the branch above was merged as pull request 121 and delivered, main `bf79d00f`): D EIV / I IMS (unchanged: R0034 changed no code for the fan-out; the proposal read "I PEX (unchanged code)", but this entry's I is IMS, so no change is recorded) / V EEV (unchanged).
- **R0041 observation row (issue 143), branch `claude/r0041-moon-presence-phase-direction-20261116` (not merged; merged-main candidate; product tree of `a2c22a35` plus the preview-clear correction (`ae7e4e2f`, merged `3c93b5b6`); independently reviewed by separate model contexts; no production merge authorised; recorded 2026-11-23; dated note, 2026-11-24: conditional merge authority given, issue 143 comment 7120434469; not merged at the time of writing; not accepted).** Restore sequence observed, not changed (R0041 gate G9). On a real Chromium back/forward-cache restoration (`pageshow.persisted === true`) the browser's own compositor output shows, in order: 0–5 frames of its cached pre-hide picture; then 2–5 frames (80–200 ms) of the document as the page left it at hide, in which the whole refined sky is absent (no stars, the flat native sky, no Moon; prayer UI intact); then the restored card. The hide-state frames are the product of two hide behaviours that this entry and ISM-MOON-019 already record: the Moon slot is cleared at `visibilitychange` hidden and the refined sky is suspended at `pagehide` (`real-sky/native-assets.mjs` L70-71). They carry the hide marker, so they were committed before any restoring listener ran, and they appear on the control tree and on the candidate alike; a real tab switch shows none. Pre-existing and unremediated: R0041 composes the Moon in the restoring event task (ISM-MOON-019, ISM-PRAY-010) and cannot change frames committed before that task. Owner disposition (2026-11-23): routed to the consolidated lifecycle follow-up to R002F (issue 96), designated R002F-A2 (not yet filed); it is not R0041 scope, no new work order is created for it, and it is not an accepted visual standard. Documented: [R0041 contract](docs/state-contracts/R0041.md) §7.5, §7.10. Enforced: nothing (no code addresses the sequence). Verified: only as an observation, from Chromium recordings and screenshot bursts at pixel ratio 1 (compositor capture, not a display capture, not human perception). Unknown: Firefox, WebKit and Safari (no real restoration was obtained in the first two; Safari was not tested); whether a viewer perceives the frames. This narrows the entry's `bfcache` unknown for Chromium only. No status change proposed.

<a id="ism-sky-031"></a>
### ISM-SKY-031 — Diagnostic telemetry state (debugMotion history, qaState)

Original audit: **new (NEW-D-05; OM-05 adds sticky acquisition flags)** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md), [G](docs/audit/post-rlgwo/lanes/G-omission-pass.md) · Status D / I / V: **DWE / IMS / PEX** · Historical disposition: *new*

- **Scope and decision.** Diagnostics used as qualification evidence.
- **Sources.** `src/native/index.html` `_motHist` ~L3629-3646 (≤61), `qaState` ~L3539-3624 (storage probe ~L3587; `autoDetectStatus` ~L3586), `_autoDetectStatus` ~L3794-3796; `real-sky/native-host-hooks.js` ~L58-67
- **State dimensions.** bounded history; per-call recomputation; boot-only acquisition flags
- **Actors and ownership.** `&debugMotion=1` (1 Hz), QA drivers
- **Invalid, duplicate, stale or concurrent risks.** in the generated app star telemetry always reports `starΔ 0.000`/`starAnim OFF` (the stub empties `.stars`); `qaState()` writes a storage probe; `autoDetectStatus` can stick at `pending` when a newer generation supersedes boot (OM-05) (PRA-F-11, PRA-F-15)
- **Status evidence.** D: AGENTS/DESIGN describe the source implementation · I: implicit · V: partial
- **Accepted evidence.** r001d-* (lifecycle only)
- **Tests.** `tests/r001d-*.cjs`
- **Findings.** [PRA-F-11](docs/audit/post-rlgwo/FINDINGS.md#pra-f-11), [PRA-F-15](docs/audit/post-rlgwo/FINDINGS.md#pra-f-15)
- **R0036 (issue 103), branch `claude/r0036-diagnostic-purity-20261115` (not merged; no independent review yet).** Documented: [R0036 contract](docs/state-contracts/R0036.md) machine DIAG-READ. Enforced in code: `qaState()` reports storage by a read-only access check plus the last real write outcome (no `__sw_probe__` write), reads the Moon only through the non-adopting `SalahMoonRuntime.observe()`, restores the weather decision/target/information memos and `_wxDowngrade` on exit; the CP9 wrapper and the 1 Hz `debugMotion` read inherit that; boot detection ends `superseded` when a newer generation abandons it; Reset detection (`resetDetect`) and the GPS attempt (`geolocationAttempt`, read-time `superseded`) have their own records; `cache.simulated`/`overrides`/`inertOverrides` cover every effective override (N2); `moonTruth` reports a recorded construction failure. Verified (VM, not independently): `tests/r0036-diagnostic-purity.test.cjs` (R36-01..08), `tests/r0036-acquisition-flags.test.cjs` (R36-20..22), RED at main `a196351b`, 17/17 mutants killed (`tests/r0036-mutations.cjs`); Chromium same-tree pixel and per-frame-polling observer control, ten scenes, 0 changed pixels. Unresolved: Firefox/WebKit observer cells and the sibling-frame `storage`-event cell (PENDING-NATIVE); star telemetry rows stay with R0035.
  - Proposed status (effective on acceptance): D EIV / I EEV / V EIV for the qaState read-path and acquisition-flag rows; star-telemetry rows unchanged (R0035).

- **PROPOSED — R0035 star rows (candidate; not accepted).** The overlay star line now reads the presented real-sky layer's
  scintillation producer (`_starProducerNow`): `starΔ 10s/60s` is the change of the brightest modulated star's patch
  byte sum for the same star id only (`n/a` until 60 s of 1 Hz history exists), followed by `scint ON|off`, layer,
  eligible count, factor and pixel deviation, or the gate reason. `qaState().stars` reports `owner:'real-sky'`,
  `visible:null` and `scintillation` (producer state) instead of the hidden legacy count. The cloud rows and the
  other ISM-SKY-031 fields (R0036) are unchanged. Proposed status for the star rows (effective on acceptance):
  D EIV / I EEV / V PEX.

### Entries from the R0034 sky-physics registry pass

Admitted to the index and counts on accepted evidence: the owner approved the six entries on issue 101 ([comment 6878230967](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6878230967)) and the [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103) (issue 101, comment 6889716103) records the registry pass (pull request 122, main `516d8cc8`) as part of the accepted scope. Source reading on main `91c60ed2`, re-checked on main `bf79d00f` (R0034 merged) for the files R0034 changed
(documentation only; no code, test, tool or generated file changed; nothing executed in a browser). Line numbers are approximate anchors into `src/native/index.html` unless another file is
named. Each entry states observed facts, hypotheses and unknowns separately. When these entries were written none of them named a cause of the
R0034 owner-reported artifact; the cause was established afterwards (ISM-SKY-033, amendment R0034-A1) and the per-hypothesis ownership, kept as history, is in
[R0034-sky-physics-registry.md](docs/state-contracts/R0034-sky-physics-registry.md).

<a id="ism-sky-032"></a>
### ISM-SKY-032 — Weather-to-sky driver projection and physical-input mapping

Original audit: **new (R0034 sky-physics registry pass)** · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *new*

- **PROPOSED (R0040).** rain mapping consumes the admitted interval rate, raw 10 m wind and camera azimuth. Gust is documented unused, and off-axis cloud advection stays with issue 124. See [R0040](docs/state-contracts/R0040.md#state-and-authority).
- **Scope and decision.** How one admitted weather record becomes the inputs every sky consumer reads: native CSS
  atmosphere, cloud deck, wind drift, optics, and the refined/preview physical job. Admission, truth and expiry stay
  with ISM-WX-001/002/005; preview substitution with ISM-WX-009; refined identity with ISM-SKY-006.
- **Sources.** `wxDrivers` ~L1614-1631; `_coverCode`/`gateWeatherCode` ~L2655-2669; `wxClass` ~L2670-2681; `WX`
  class table ~L2686-2695; `atmosphere` layer split ~L3178-3180; `real-sky/native-host-hooks.js` `capture` weather
  copy ~L45; `real-sky/native-contract.mjs` `nativeWeatherInputs` L9-14, `nativeJob` L23-36 (aerosol L26).
- **Stateless projection.** Pure functions of `selectedWeather()` (or `decision.record`) plus `units`. The only
  module state written is the diagnostic string `_wxDowngrade` (set by `gateWeatherCode`, read by `qaState`).
- **Inputs → outputs (observed).**
  - `wxDrivers`: heat r(feels °C, 27, 40); cold r(feels, 8, −8); wind r(speed m/s, 0.5, 14) (URL requests
    `wind_speed_unit=ms`, ~L1485); gust; `windX = −sin(dir)` with direction fallback 225°; humid r(dew °C, 8, 22);
    `rh` fallback 50 %; cloud = `cloud_cover`/100 (fallback 0); haze = 1 − r(visibility m, 1000, 20000).
  - No record: `{heat 0, cold 0, wind 0, gust 0, windX −0.7, humid 0, rh 0.5, cloud 0, haze 0}` (decorative fallback;
    the comment says it is never stored as measured wind).
  - Category: `renderCode` from the decision; precipitation classes need ≥ 0.05 mm, thunder ≥ 0.8 mm, else
    downgraded to `_coverCode` (cloud ≥ 85 % → 3, ≥ 22 % → 2, else 0).
  - Cloud layers: `cloud_cover_low/mid/high` when the record has `cloudLow`; otherwise a fixed per-class split table
    (e.g. cloud → 0.2/0.55/0.4, overcast → 0.92/0.85/0.5).
  - Refined/preview job (`nativeJob`): consumes only `vis` (aerosol τ550 = 0.06 + 0.30·clamp01(1 − vis/20000) when
    physical; 0.06 otherwise; vis absent → 20000), `temp` (°C, clamped −90..70; absent → 10), `src`, and record
    presence. `rh`, `cloud`, `code`, `wind` are copied into the snapshot (`capture` ~L45) but not read by the job.
- **Identity / recompute keying (observed).** On `91c60ed2` `nativeIdentity` serialised the whole snapshot `weather`
  copy, so a change of `rh`, `cloud`, `code` or `wind` alone withdrew the refined frame (PRA-F-10). On `bf79d00f`
  (R0034 merged) the weather element is `[source, visibilityFactor, temperatureC]` from `nativeWeatherInputs`, shared
  with `nativeJob` ([R0034](docs/state-contracts/R0034.md) §1.1; ISM-SKY-006). Cloud pixels are fenced separately by
  the cloud receipt (ISM-WX-005), not by this identity.
- **Invariants (observed).** One eligible record supplies every consumer in one `atmosphere()` call (`D` ~L3097);
  forecast substitution only in explicit preview (`syncWeather`); a missing field takes a fixed fallback, never a
  remembered earlier value.
- **Failure and recovery.** None stateful: an unavailable decision zeroes clouds/effects through ISM-WX-005.
- **Tests.** `tests/r000c-weather.test.cjs` (request fields incl. `wind_speed_unit=ms`), `tests/r0024-weather.test.cjs`,
  `tests/hotfix-prayer-weather.test.cjs`, `tests/real-sky/native-contract.test.mjs` (job fields). Gaps: no test pins
  the `wxDrivers` ramps or fallbacks, nor the per-class layer split table.
- **Observed facts.** visibility ≥ 20 km saturates the aerosol term at 0.06; the `WX` table's `blur`, `st`, `mn`,
  `gs`, `hs`, `ts` scale native CSS layers only (the refined sky ignores them).
- **Hypotheses.** none.
- **Unknowns.** provider semantics of `visibility` and layered cover per region (outside the repository).
- **Status accepted (R0034 registry pass, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103)).** D / I / V **PEX / PEX / PEX**: written here and in comments; one
  central pure function; unit coverage of request fields and job, not of the ramps.
- **Risks routed.** identity keying → R0034 (closed: merged as pull request 121, main `bf79d00f`, accepted by the certificate); record admission/renewal → R002F.

<a id="ism-sky-033"></a>
### ISM-SKY-033 — Atmospheric scattering, albedo and ozone parameter contract; sampling lattices

Original audit: **new (R0034 sky-physics registry pass)** · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *new*

- **Scope and decision.** Which scattering physics, constants and per-scene parameters produce the refined and
  preview sky radiance, and on which sampling lattice. The copied core is generated from `vendor/real-sky`
  (immutable); this entry reads the copy `real-sky/core/src/*` and the native owners.
- **Sources.** `real-sky/core/src/atmosphere.mjs` `normaliseAtmosphere` L8-22, `rayleighOpticalDepth` L23,
  `aerosolOpticalDepth` L24, `phaseRayleigh` L33, `phaseHG` L36; `real-sky/core/src/sky-background.mjs`
  `singleScatteredSun` L55-67, `createSkyModel` L72-96, `patatTwilight` L29-34, `moonSkyLuminance` L39-46;
  `real-sky/core/src/physical-sky-renderer.mjs` `renderPhysicalSky` L39-75 (background grid L47-53, exposure L61);
  `real-sky/native-contract.mjs` `nativeJob` L29-35; `real-sky/native-preview.mjs` `nativeAtmosphereFields`
  L303-341, `renderNativeBackgroundPreview` L343-360, `nativeSkyPresentation` L132+, `nativeSolarRegistration` L39-64,
  `lunarDisplayTarget` L86; native CSS sky `physSky` ~L2621-2646, `skyLum` ~L2613-2620.
- **Stateless model with caches.** No flags or lifecycle. Per-object/per-model caches are registered elsewhere:
  coefficient WeakMap (ISM-SKY-026), solar node grid (ISM-SKY-027), spectra (ISM-SKY-024/025), display geometry
  (ISM-SKY-021), encoder table (ISM-SKY-023).
- **Parameters (observed; supplied by `nativeJob` vs core default).**

  | Quantity | Value | Origin |
  |---|---|---|
  | Rayleigh τ(λ) | 0.008569 λ⁻⁴(1 + 0.0113 λ⁻² + 0.00013 λ⁻⁴)·P/1013.25 | core formula |
  | Station pressure P | standard atmosphere from `elevationM` (0 m unless a CP9-bound elevation exists, ISM-SKY-028) | core default |
  | Rayleigh / aerosol scale heights | 8000 m / 1200 m | core default |
  | Aerosol τ550 | 0.06 + 0.30·(1 − vis/20000), clamped (physical) | `nativeJob` (labelled "not measured AOD") |
  | Ångström exponent | 1.3 | core default |
  | Mie phase | Henyey–Greenstein, g = 0.76 (`aerosolG`) | core default; never set natively |
  | Aerosol single-scattering albedo | 0.9 (`aerosolAlbedo`) | core default |
  | Grey absorbing τ | 0 | core default |
  | Cloud transmission / glow in the refined job | 1 / 0 cd m⁻² (enforced: `native-engine.mjs` L12 throws otherwise) | `nativeJob` |
  | Light pollution | `LPOLL` × 0.003 cd m⁻² (physical) | `nativeJob` |
  | Residual night | assumed non-stellar 0.00014 cd m⁻² zenith | `nativeJob` |
  | Exposure | nominal 24, auto: E = 24 / (1 + 24·meanY/0.5) | `nativeJob`, core L61, preview L352 |
  | Observer pressure for astrometry | 0 (geometric; no refraction) | `nativeJob` L29 |

- **Scattering order (observed).** Single scattering only: spherical shell, 95 wavelength bins, 24 view × 12 solar
  quadrature steps, Earth shadow per point (`singleScatteredSun`). **Multiple scattering is not modelled**; below the
  horizon line the empirical Patat (2006) twilight excess fills only a luminance deficit, weighted by solar
  depression 3..5° and rescaled by a first-order optical-depth ratio (L77-78). The core's own warning list states
  "No full multiple scattering, polarisation, ozone bands" (L95).
- **Ozone absorption (observed).** Not modelled anywhere in the shipped sky: no ozone term in `atmosphere.mjs`,
  `sky-background.mjs`, the native owners or `moon/src/*`; the only occurrence is that warning string.
- **Albedos (observed).** Ground albedo: none — directions below the horizon return black/`ground:true`; no surface
  reflection term. Aerosol single-scattering albedo 0.9 (above); the preview evaluates a second model with
  `aerosolAlbedo:0` when the Sun is above 10° to separate the aerosol share for display registration (L304). Lunar
  scattering albedo (τR + τA·ω)/τ for the Krisciunas–Schaefer moonlight term (core L82, preview L402). Cloud albedo:
  no physical parameter; clouds are a display-referred painting (ISM-SKY-034). Lunar surface albedo (LRO texture)
  belongs to ISM-MOON.
- **Sampling lattices (observed).** Preview: atmosphere sampled on 25×41 nodes (`grid` 24×40) bilinearly
  interpolated per 325×530 pixel (cell ≈ 13.5 × 13.25 px); above |timeScale| 10: 12×20 grid on a 65×106 raster later
  upscaled ×5 by `drawImage` (`native-preview-host.mjs` ~L174-175). Refined: `backgroundStepCss: 8`
  (`native-contract.mjs` L32) → 42×68 nodes (gx = ⌈325/8⌉ = 41, gy = ⌈530/8⌉ = 67), cell ≈ 7.93 × 7.91 px, bilinear
  (core L47-53); the worker's night decomposition uses the same 41×67 grid (`native-engine.mjs` L19-20). Bilinear
  interpolation is continuous but its derivative jumps on node lines.
- **Daytime aureole-removal grid (observed; established cause of the owner-reported bars).** Until main `90cccd2f`
  (pull request 132, amendment R0034-A1) the host decomposition in `accept()` (`real-sky/native-host.mjs`) chose its
  lattice as `altDeg < -3 ? worker grid : [24,40]`. Above −3° solar altitude the solar aerosol aureole that
  `nativeSkyPresentation` removes at the physical Sun's projected position was therefore sampled on 24×40 while the
  field it was subtracted from (`skyBackgroundLinear`) was sampled by the worker on 41×67, so the display carried the
  difference of two interpolations: soft vertical and horizontal ridges around the physical Sun (up to about +9 / −6
  grey levels at the reproduced scene). The expression was introduced in `dbc0387b` (2026-10-07) with no recorded
  rationale; it was not an intended optical effect and is not diffraction. Since `90cccd2f` both use the worker's
  lattice `[⌈325/step⌉, ⌈530/step⌉]` at every solar altitude the host decomposes (−20° and above; deep night keeps the
  worker-prepared lunar display and runs no host decomposition). The fix is one authored expression and a four-line
  comment in `real-sky/native-host.mjs`; the copied core is untouched. The preview keeps its own `[24,40]` (`[12,20]`
  for fast clocks), where background and aureole share one lattice and cancel. Contract:
  [R0034-A1](docs/state-contracts/R0034-A1.md); accepted by the [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103).
- **Display adaptations (observed, labelled display-only in source).** Solar aerosol aureole re-registered to the
  native Sun slot when the Sun is above 10° (`nativeSolarRegistration`, active gate: alt > 10°, camera view, anchor
  inside the raster; weight smoothstep over 10..20°); twilight white-point gains below 10° (Patat B−V); lunar
  soft shoulder K = 0.003, H = 0.020 (`lunarDisplayTarget`); per-pixel solid-angle normalisation of the display copy.
- **Native CSS sky (generated app).** `physSky`/`skyLum` keyframe colours and the `WX` tint still feed `--g1..--g3`,
  but the generated stylesheet sets `.c{background:#273445}` and hides `.atmo .scatter/.belt/.airglow/.aurora`, so
  in the shipped app broad sky radiance comes from the canvases (ISM-SKY-037). `rayleighStrength`/`mieStrength` in
  `atmosphere()` (~L3252) are descriptors only.
- **Invariants (observed).** Validated, frozen atmosphere objects (`atmValidated` WeakSet); finite-range guards on
  every parameter; no persistent cache keyed by time.
- **Tests.** `tests/real-sky/native-preview.test.mjs` (preview fields, HG registration), `native-contract.test.mjs`,
  `native-horizon.test.mjs`, `native-worker-lunar-display.test.mjs` (step grid), vendor oracle suite (not examined
  here). `tests/real-sky/r0034-a1-aureole-lattice.test.mjs` (registered `real-sky-r0034-a1-aureole-lattice`, 7 tests)
  pins the lattice: the worker lattice at every non-deep-night altitude (steps 8 and 6), independence from azimuth,
  anchor and registration, one decomposition for all replaced fields, node coincidence of the host's solar background
  with the worker's (≤ 1e-12 relative; the old 24×40 lattice gave 3.3e-2), the preview's own lattice, no host
  decomposition at deep night, and the owner-scene ridge bound. Gaps: no repository test pins g, ω, Ångström or the
  absence of ozone/multiple scattering as a declared limitation.
- **Hypotheses (superseded for the owner-reported bars).** The ~7.9 px refined lattice and ~13.5 px preview lattice
  are periodic structures in the frame; R0034 round 4 found only the 13.5 px seams at ≤ 0.05 grey levels and no other
  peak in either canvas readback, and neither explained the owner's 4–9 px pattern. The bars were instead caused by
  the aureole/field lattice mismatch recorded above (verified independently; fixed by R0034-A1). These lattices
  remain periodic structures of the frame, recorded as measurements.
- **Unknowns.** vendor validation coverage of the copied constants; perceptual effect of derivative seams after 8-bit
  quantisation.
- **Status accepted (R0034 registry pass and amendment R0034-A1, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103)).** D / I / V **PEX / PEX / PEX**: the lattice pin
  above is enforced and tested, but the scattering parameters themselves remain undeclared as limitations in tests.
- **Risks routed.** lattice/quantisation interaction with the artifact → R0034 (closed: cause established and fixed under
  A1; the owner assessed the reported artifact as resolved, issue 101 comment 6889661578); physics fidelity (ozone,
  multiple scattering, aerosol/Mie parameters) → R003E (issue 128, assessment only).

<a id="ism-sky-034"></a>
### ISM-SKY-034 — Cloud lighting (silver lining), foreground capture and display-linear transfer

Original audit: **new (R0034 sky-physics registry pass)** · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *new*

- **Scope and decision.** How painted cloud puffs are coloured and lit, captured from the hidden 144×232 painter
  canvas and joined into the preview/refined frame. Population, seeding, wind travel and coverage easing stay in
  ISM-SKY-003; the publication receipt in ISM-WX-005; mask decode in ISM-SKY-016.
- **Sources.** `paintClouds` ~L2861-2921 (decks ~L2873-2877, puff loop ~L2902-2914, rim ~L2909-2912, column density
  ~L2915-2916); `_drawPuff` ~L2846-2855; `atmosphere` cloud tints ~L3145-3161; `applyCloudState` ~L3266-3285;
  `real-sky/native-preview.mjs` `nativeCloudSolarLighting` L71-79; `real-sky/native-composition.mjs`
  `NativeForegroundCapture.capture` L130-162, `prepareSolarMask` L115-129, `nativeForeground` L70-91,
  `nativeInverseCode` L8-15, `nativeCloudMaskAt` L16; `real-sky/native-cloud-transfer.mjs` L7-61; CSS `.cloudcanvas`
  ~L210-212, generated `.wfx .cloudcanvas{visibility:hidden!important}`.
- **State dimensions.** `cloudState` lighting fields `{sunX, sunY, sunUp, sunCol, moonCol, moonX, moonY, moonLit,
  physicalLight, warmth, tLow/tMid/tHi}` (overwritten each `applyCloudState`); capture scratch canvases (325×rows);
  module-lifetime lookup tables in `native-cloud-transfer.mjs` (256-entry sRGB→linear, 4097-entry guess, 256
  boundaries). No other flags.
- **Lighting (observed).** Per puff: vertical base/top shade (tint ×0.6 base, ×1.1–1.14 top); warm direct light
  `mix(col, [255,166,102], 0.62·warmth·facing)`; **silver/gold lining** `rim = facing·sunUp·max(0, cosθ)·0.85` towards
  `sunCol`; **moonlit edge** `mrim = ml·max(0, cosθ)·0.65` towards `moonCol`. `facing` and the rim direction come
  from `SalahNativeCloudLighting(snapshot).sample(u,v)` (camera ray · physical Sun direction, tangent derivative);
  without it, from the native arc-sun position (`A.sunX/sunY`, i.e. `--sunx/--suny`), not `--sunvx/--sunvy`.
  Gates: `sunUp = clamp((elev+1)/5)`; warmth = clamp((18−elev)/16)·beam; `moonLit` = native moonlight (zero unless
  ISM-MOON-020 eligibility). No subsurface or volumetric scattering exists; "SSS" is this display rim only.
- **Cloud albedo (observed).** None physical. Deck colour = display tint mixed by wetness/overcast/day factor
  (`cloudBase`, ~L3146-3157); alpha = painted coverage. The refined job's cloud transmission is fixed at 1; painted
  alpha is the sole cloud transmission owner (`nativeForeground` diagnostics, `native-engine.mjs` L12).
- **Capture and transfer (observed).** `capture(rows)`: `reconcileClouds()` first (write effect, PRA-F-15); draws the
  144×232 painter into 325×530 with `ctx.filter = blur(0.55·325/rect.width px)` (non-integer up-scale ×2.257/×2.284,
  browser resampling filter), then the vertical mask (stops 0/0.03/0.24/0.34) with `destination-in`. Refined: cloud
  joined in display-linear light `−expm1(−E·base)(1−α) + sRGB⁻¹(code)·α`, mapped back through `−log1p(−x)/E` with a
  1 − 2⁻¹⁷ clip, then the shared encoder. Preview: the same join on display bytes (`nativeCloudDisplayFrame`) with
  exact half-code rounding `nativeDisplayCode`. Solar obstruction mask = 255 − cloud alpha, PNG data URL
  (`toDataURL`, ~700/min under cloud per R0034 §1.6), or a CSS gradient when every alpha is 0.
- **Invariants (observed).** One cloud application per frame; code 255 is saturation, not infinite radiance; a
  non-`blur()`/non-`none` filter on the painter throws (`Unsupported native cloud filter`).
- **Failure and recovery.** Capture throws if the canvas has no drawable bounds; host `failure` path (ISM-SKY-015).
- **Tests.** `tests/real-sky/cloud-transfer.test.mjs`, `native-composition.test.mjs`, `native-host-composition.test.mjs`,
  `native-cloud-unresolved.test.mjs`, `native-preview.test.mjs` (facing direction), `cp9-mask-performance.test.mjs`,
  `tests/r0025-*.cjs`. Gaps: no test pins the rim coefficients or the arc-sun fallback direction.
- **Hypotheses.** The fallback lining direction (arc sun) can disagree with the physical-light direction when the
  lighting hook is unavailable; not observed.
- **Unknowns.** browser resampling kernel for the ×2.26 painter up-scale (implementation-defined).
- **Status accepted (R0034 registry pass, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103)).** D / I / V **PEX / PEX / PEX**.
- **Risks routed.** capture write effect → R0036 (per R0034 contract); compose allocation/data-URL rate → R0034 (G3
  measurement recorded, PRA-F-34, no budget adopted; attribution open).
- **R003A (issue 124), branch `claude/r003a-sky-stage-hardening-20261114` (merged as pull request 135, main `ebb2704e`; accepted, issue 124, [R003A final certificate](https://github.com/theislampill/salah_widget/issues/124#issuecomment-6892806875)).**
  Documented in DESIGN.md › "Known approximations": no cloud albedo or optical depth (deliberate simplification) and
  no ground albedo in the sky radiance model (single-scattered sunlight plus empirical twilight, moonlight and
  background terms; limitation, magnitude not measured), each citing its source owner. No
  code change. Status accepted (R003A final certificate): D PEX / I PEX / V PEX (unchanged; the rim coefficients are still unpinned).

<a id="ism-sky-035"></a>
### ISM-SKY-035 — Discrete optic gates (halo, sundogs, pillar, crepuscular, anticrepuscular, lunar) and visible-sun registration

Original audit: **new (R0034 sky-physics registry pass)** · Status D / I / V: **EIV / IMS / EEV** · Historical disposition: *new*

- **Scope and decision.** When each discrete optical presentation may show, at what opacity, where it is anchored,
  and how it is withdrawn. Generic CSS publication is ISM-SKY-005; this entry models the gate table.
- **Sources.** `atmosphere` ~L3181-3201 (gates), `paint` ~L3333-3351 (publication), `paintLunarOptic` ~L3048-3060,
  `withdrawWeatherEffects` ~L2766-2773, `paintCelestialWithoutTimetable` ~L3061-3084, `paintSolarPresentation`
  `--sunvx/--sunvy` ~L3030-3031; CSS `.sunhalo/.sundogs/.sunpillar` ~L100-111, `.anticrep` ~L114-116, `.godray`
  ~L227-231, `.suncorner .rays` ~L80-84; generated hide rules `tools/build_native.py` L102-118.
- **State dimensions.** per optic: published custom property value (0..1), CSS opacity transition (1.4–2 s), lunar
  optics' inline `visibility:inherit` latch (set when > 0, removed only after computed opacity reaches 0); input
  `DEBUGOPTIC` (fragment, read once at boot).
- **Gate table (observed; `clL/clM/clH` = layer cover, `e` = physical solar elevation).**

  | Optic | Value | Anchor | Shown in generated app |
  |---|---|---|---|
  | crepuscular `--ray` (`.wfx .godray`) | min(0.5, clamp(e/8)·broken(clM)·(1−0.8clL)·clamp(0.3+0.7humid)·(1−cloud²)·(fog?0.25:1)); `humid` from dew point, `cloud` = total cover | `--sunvx/--sunvy` | yes |
  | anticrepuscular `--anticrep` | 0.8·(ray·0.5) | `--antix` = 100 − arc-sun x | **no** (`.atmo .anticrep{display:none!important}`) |
  | 22° halo `--sunhalo` | 0.85·cirrus·clamp((e+1)/6) | `--sunvx/--sunvy` | yes |
  | sundogs `--sundogs` | 0.9·cirrus·sunUp·clamp((12−e)/12) | `--sunvx/--sunvy` | yes |
  | pillar `--sunpillar` | 0.8·cold·clamp((6−e)/8)·clamp((e+5)/7)·(0.45+0.55cirrus) | `--sunvx/--sunvy` | yes |
  | corner rays `--sunray` (`.suncorner .rays`) | (0.10+0.30·clamp(e/30))·T_cloud | sun body | yes, whenever `--sunamt` > 0 |
  | lunar halo / corona / paraselenae | ISM-MOON-020 `moonLume` × cirrus / mid-cloud / cirrus·clamp((14−alt)/16) | Moon group | yes (not hidden) |

  `cirrus = clamp((clH−0.06)/0.34)·clamp((0.72−clH)/0.42)·(1−clL)·(1−0.55clM)`; `broken = clamp(1−|clM−0.45|/0.42)`.
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | complete paint | — | every optic recomputed from the same `A` and written |
  | `DEBUGOPTIC` ∈ {halo, sundogs, pillar, anticrep} | — | that value forced (0.95 / 0.95 / 0.9 / 0.8) |
  | `DEBUGOPTIC` ∈ {paraselene, lunarhalo} | `moonLightEligible` | forced 0.9 / 0.95, else 0 |
  | cloud withdrawal with a decision | receipt changed | `--ray`, `--anticrep`, `--sunhalo`, `--sundogs`, `--sunpillar`, lunar optics → 0 |
  | no-timetable paint | — | halo/sundogs/pillar and lunar optics → 0; `--ray`, `--anticrep` not written (main `516d8cc8`; R003A, merged as main `ebb2704e`, adds both) |
  | `beginSkyScene` | — | cloud receipt withdrawn with `decision=null`: no optic zeroed here; `sky-pending` hides `.atmo`/`.wfx` |
- **Invariants (observed).** Halo, sundogs, pillar and godray share the visible-sun anchor `--sunvx = 20/325`,
  `--sunvy = sunLift/530` (AGENTS gate C); corner rays and body move with the `.suncorner` transform.
- **Observed facts.** (1) Anticrepuscular rays are computed, forceable and documented as production in `OPTICS.md`
  §"Anticrepuscular rays", but never displayed in either generated entry (DWE). (2) `--sunvx/--sunvy` are registered
  `<length-percentage>` properties (~L46-47) that ease 1.1 s linear (`.c` transition, ~L48-50, only under
  `prefers-reduced-motion: no-preference`), while `.suncorner`/`.sunbody` ease their `transform` 2.4 s in every motion
  mode (~L71, ~L220); during a lift change the halo/dogs/pillar/godray anchor therefore leads the drawn body without
  jumping, and under OS reduced motion (no `.c` transition; `motion=full` does not restore it) the anchor jumps while
  the body still eases. (3) The corner `.rays` have no weather gate beyond
  transmittance scaling; they show whenever the Sun is up. (4) Gates are memoryless: no hysteresis; visible changes
  are smoothed only by CSS transitions.
- **Failure and recovery.** After a scene change without a timetable, `--ray`/`--anticrep` keep their previous values
  until the next per-frame `reconcileCloudPublication` (~L4022) withdraws effects with a decision (source reading;
  window believed ≤ 1 frame, not executed).
- **Tests.** `tests/rlgwo-docs-contract.cjs` (six force branches; state only), `tests/r0022-baseline-balance.cjs`,
  `tests/weather-no-timetable-withdrawal.test.cjs`, `tests/real-sky/native-solar-startup.test.cjs`. Gaps: no pixel
  evidence that any optic rings the visible Sun; no test that the anticrepuscular element is displayed.
- **Hypotheses.** none beyond the transient anchor lead (and the reduced-motion jump) in fact (2).
- **Unknowns.** whether the owner intends anticrepuscular rays hidden in the physical-sky build.
- **Status accepted (R0034 registry pass, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103)).** D / I / V **DWE / IMS / PEX** (documentation contradicted for
  anticrepuscular; gates inline in `atmosphere()`; state-only tests).
- **Risks routed.** anticrepuscular visibility discrepancy → R003C (issue 126, disposition) with its documentation half in R003A (issue 124); anchor lead → R003B (issue 125).
- **R003A (issue 124), branch `claude/r003a-sky-stage-hardening-20261114` (merged as pull request 135, main `ebb2704e`; accepted, issue 124, [R003A final certificate](https://github.com/theislampill/salah_widget/issues/124#issuecomment-6892806875)).**
  *Correction of the "Failure and recovery" fact above (re-derived on `516d8cc8`):* no scene reset is involved and the
  window is not one frame. Without a timetable, `render()` runs stage `weather-withdrawal` (`withdrawWeatherEffects`,
  key list includes `--ray`, `--anticrep`, halo, sundogs, pillar) with one bounded retry, then `paintCelestialWithoutTimetable`.
  If both attempts throw before their optic writes, `--ray`/`--anticrep` stayed published on **every** render while the
  fault recurred (the painter never wrote them; `withdrawCloudState` re-runs the effects only on a changed receipt),
  and all five solar optics stayed when the painter's guard also returned (no physical Sun hook or null scene
  identity). Demonstrated only under injected faults; no natural trigger known. Enforced (owner gate G4 b): the
  painter writes `"0"` for `--ray`, `--anticrep`, `--sunhalo`, `--sundogs`, `--sunpillar` first, before its guard and every
  fallible call; lunar optics unchanged; guard behaviour (no epoch, no body, `sky-pending` kept) unchanged, accepted
  guard tests unedited. Verified by `tests/weather-no-timetable-withdrawal.test.cjs` rows R3A-01.1-01.6 and 01.9 (one
  G4 test per optic and guard, RED on main) and mutants (per-optic drops, M1-M13) all killed; native fault witness
  and healthy-scene pixel control in [R003A](docs/state-contracts/R003A.md). Documented: OPTICS.md crepuscular gate
  (`directional = 1 − cloud²`, `humid` from dew point), corner-ray gate, anticrepuscular "computed, hidden".
  Residual routed to R002C: a throw in `weatherDecision()` returns before any withdrawal. Status accepted (R003A final certificate): D EIV / I IMS / V EEV (gates remain inline in `atmosphere()`). V stays at EEV: the withdrawal defect is demonstrated only under an injected fault, review was by a separate model context, and the full registered runner was run by the author only. Whether anticrepuscular rays are shown is undecided and belongs to R003C (issue 126); they are documented as computed, published and hidden.

<a id="ism-sky-036"></a>
### ISM-SKY-036 — Solar disc presentation (nucleus, limb, refraction flattening, visible-sun anchor, cloud obstruction)

Original audit: **new (R0034 sky-physics registry pass)** · Status D / I / V: **EIV / PEX / PEX** · Historical disposition: *new*

- **Scope and decision.** Colour, radial profile, size, oblateness, screen position and cloud obstruction of the
  native corner Sun. The physical Sun in the refined frame is ISM-SKY-033; optic gates ISM-SKY-035.
- **Sources.** `nativeSolarPresentation` ~L2953-2993; `paintSolarPresentation` ~L2994-3035; `atmosphere` elevation
  source ~L3093-3095; CSS `.suncorner`/`.sunbody`/`.disc` ~L70-84, `.sun-cloud-mask` ~L60-62;
  `real-sky/native-host-hooks.js` `solarAnchor` ~L29-37; `real-sky/native-composition.mjs` `prepareSolarMask`.
- **Stateless projection with eased presentation.** Pure function of solar elevation `e`, `D.haze`, `D.cloud` and the
  weather class; time-varying only through `--sunpulse` (simTime sines, held at 1 under reduced motion) and CSS
  transitions (opacity 1.5 s, transform 2.4 s, background 1.6 s); `--sunvx/--sunvy` themselves ease 1.1 s linear only
  without OS reduced motion (~L48-50).
- **Observed facts.**
  - Elevation: physical `cloudLighting.sun.altDeg` when the hook is available, else the prayer-arc fit
    (`solarElevationDeg`).
  - Colour: Kasten–Young airmass; beam T = exp(−k(m−1)), k = 0.13 + 0.07·haze; CCT = 2000 + 3500·recovery against
    40° (blackbody LUT 2000..6500 K); cloud warm white-balance mix toward [255,244,232]; de-gamma 2.2 → ACES
    (Narkowicz) → gamma 1/2.2.
  - Nucleus and limb: body radiance 6·(0.22 + 0.78T); below 40° a seven-stop radial profile blends an old 35 % edge
    fall-off into linear limb darkening u = 0.6 (`0.4 + 0.6·√(1−r²)`), weight 1 − smoothstep((e−10)/30); at ≥ 40° the
    CSS default gradient (core flat to 60 %, mid at 96 %).
  - Size `--sundisc = 1.10 − 0.24·noon`; refraction flattening `--sunflat = 1 − 0.20·clamp((4−e)/8)·clamp((e+3)/4)`
    (presentation only; astrometry is geometric, ISM-SKY-033).
  - Position: x fixed at 20 px; y = 40 + (horizon − 40)(1 − clamp(e/40)), the horizon measured from `.arc .horizon`
    or the arc box at 104/180, else 216 px. `--sunvx/--sunvy` = that target, eased 1.1 s (ISM-SKY-035 fact 2). Presence `--sunamt = clamp((e+1.5)/7)`,
    body `--sunbodyamt = clamp((e+1.5)/1.5)`.
  - Cloud: cloud transmittance `_Tcloud` from a per-class LUT scales only `--sunray`; the body is obstructed by the
    painted-cloud mask `--native-sun-cloud-mask` on `.sun-cloud-mask` (ISM-SKY-016, ISM-SKY-034).
- **Invariants (observed).** One spectrum for the whole body (no white CSS hot spot); obstruction applied once by the
  mask; the low-left entry follows the measured horizon.
- **Tests.** `tests/real-sky/native-solar-startup.test.cjs`, `native-celestial-startup.test.mjs`,
  `native-head-handoff.cjs`, `native-solar-publication.test.mjs`, `tests/hotfix-prayer-weather.test.cjs`,
  `tests/test_solar_continuity.py`. Gaps: no pixel evidence of nucleus/limb in this pass.
- **Hypotheses.** none.
- **Unknowns.** native rendering of the blurred (0.8 px) radial gradient body under the screen blend.
- **Status accepted (R0034 registry pass, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103)).** D / I / V **PEX / PEX / PEX**.
- **Risks routed.** none.
- **R003A (issue 124), branch `claude/r003a-sky-stage-hardening-20261114` (merged as pull request 135, main `ebb2704e`; accepted, issue 124, [R003A final certificate](https://github.com/theislampill/salah_widget/issues/124#issuecomment-6892806875)).**
  Documented as classified approximations in DESIGN.md › "Known approximations" and OPTICS.md: linear limb darkening
  `u = 0.6` (full weight to 10°, blended out by 40°); refraction flattening presentational, at most 7.7 % (scale 0.923 at
  e = 0.5°) against about 0.84 from Bennett's formula; corner rays gated only by presence and the per-class `T_cloud`.
  The inline `--sunflat` comment ("~0.8 at the horizon, 1 above ~5°") contradicted its own formula and now states the
  coded bounds. No value changed. Status accepted (R003A final certificate): D EIV / I PEX / V PEX.

<a id="ism-sky-037"></a>
### ISM-SKY-037 — Presentation and compositing chain from frame to pixels (canvases, scaling, layers, glass, noise, motion)

Original audit: **new (R0034 sky-physics registry pass)** · Status D / I / V: **PEX / IMS / PEX** · Historical disposition: *new*

- **Scope and decision.** What the browser composites, in which order and at which scale, from the worker/preview
  byte frames to screen pixels; which visibility classes and CSS rules decide that; and where noise, dithering,
  blur and reduced motion enter. Frame acceptance/lifecycle stay in ISM-SKY-006/015/017/030.
- **Sources.** `real-sky/native-preview-host.mjs` canvas L13-21, fast up-scale ~L174-175, `present` ~L184-190;
  `real-sky/native-host.mjs` canvas L74-76, compose ~L130-205, `animate` L253, request timer L252;
  `real-sky/native-encoding.mjs`, `native-host.mjs` encoders (ISM-SKY-023); `src/native/index.html` `.c` ~L24-33,
  `*{box-sizing:border-box}` L13, `.atmo` L56, `.grain` CSS L127 and markup ~L554-559, `.p` glass L422, header straps
  ~L291, settings ~L330, reduced-motion CSS ~L163-166, `isMotionReduced` L826, loop ~L4009-4033; generated stylesheet
  `tools/build_native.py` L102-118 (linked into `index.html`, inlined into `offline.html`).
- **State dimensions.** card classes `real-sky-preview-ready`, `real-sky-composed`, `real-sky-awaiting-input`,
  `sky-pending`, `sky-initializing`, `paused`, `motionfull`; canvas inline `visibility` (hidden/visible) on
  `.real-sky-preview` and `.real-sky-canvas`; `--native-sun-cloud-mask`; reduced-motion = `!MOTIONFULL &&
  matchMedia(reduce)`, read per call.
- **Layer stack (observed; bottom → top).** card background `#273445` (the generated rule replaces the source
  160° `--g1..--g3` gradient) → refined canvas → preview canvas (both prepended to `.c`, `z-index:0`, `alpha:false`,
  so the later-prepended refined canvas sits below the preview; preview `display:none` once `real-sky-composed`) →
  markup layers: `.atmo` (`mix-blend-mode:screen`; scatter/belt/airglow/aurora/anticrep/`.sun` hidden), `.sky` SVG
  (stars hidden; Moon photo/occluder/beam/glow hidden when preview-ready or composed), `.wfx` (cloud painter hidden;
  fog/veil/sunhaze hidden; godray, rain, bolt, flash shown), scrim, prayer content with glass rows.
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | preview paint published | current, catalogue revision | preview `visibility:visible`, `real-sky-preview-ready` |
  | preview `clear` | — | preview hidden, ready class removed |
  | refined compose committed | currentness fences (ISM-SKY-015) | refined visible, `real-sky-composed` (preview display:none) |
  | refined `clear`/dispose | — | composed removed, refined hidden → preview (if ready) or card background |
  | visibility hidden / offscreen | — | loop `stop()`, `paused` class (ISM-SKY-030) |
  | reduced motion | not `motion=full` | refined compose every 250 ms (else 50 ms); cloud travel off; `--sunpulse`, `--mrad` = 1; CSS animations of stars/glints/fog/drops/flakes/flash/bolt/sun/scatter/milky way off |
- **Scaling (measured).** Both sky canvases have a 325×530 backing store, ignore `devicePixelRatio`, and are sized
  `inset:0; width/height:100%` inside `.c` (325×530 border-box, 1 px border). Measured with
  `tools/qa/r0034_canvas_geometry.cjs` (global Playwright, DPR 1, loopback only, every other request aborted):
  `getBoundingClientRect()` of both canvases is 323×528 in Chromium 148, Firefox 150 and WebKit 26.4, backing/rect
  ratio 1.00619 × 1.00379, computed `image-rendering: auto`
  ([evidence](docs/state-contracts/evidence/R0034/sky-physics-registry/canvas-geometry.json)). Arithmetic only, no
  cause claimed: resample phase drift period 161.5 px (x) / 264 px (y); displayed lattices ≈7.88 px (refined) and
  ≈13.46×13.20 px (preview); the preview lattice's third harmonic ≈4.40–4.49 px lies in the owner-reported 4.1–4.5 px
  band with or without the scaling. This arithmetic is a measurement only: the owner-reported bars were later traced to
  a different cause, the daytime aureole/field lattice mismatch in ISM-SKY-033 (fixed by R0034-A1), and the third
  harmonic did not explain them. `NativeForegroundCapture` and `solarAnchor` already rescale by `rect.width/325`. No
  `image-rendering` or `imageSmoothingEnabled` is set (browser default smoothing). Above |timeScale| 10 the preview
  raster is 65×106, up-scaled ×5 by `drawImage`. The Moon detail canvas is DPR-aware (`moon/src/moon-detail.mjs` L56,
  ISM-MOON-013).
- **Quantisation, dithering and noise (observed).** Output bytes come from exact monotone rounding with no dither,
  noise, blue-noise or ordered table (ISM-SKY-023). A noise layer exists in source: `.grain`, an SVG
  `feTurbulence type=fractalNoise baseFrequency=0.8 numOctaves=2` rect, `mix-blend-mode:soft-light`, opacity
  `--grain` = 0.34–0.78; it is a direct child of `.c` and the generated stylesheet removes it unconditionally
  (`.c>.grain{display:none!important}`, also hidden while `sky-pending`). `.atmo .aurora` (a repeating linear
  gradient) is likewise hidden. Remaining periodic CSS: `repeating-conic-gradient` in `.wfx .godray` (15° period,
  blur 6 px, gated by `--ray`) and `.suncorner .rays` (17° period, blur 3 px, Sun up).
- **Glass (observed).** `backdrop-filter` on `.p` prayer rows `blur(7px) saturate(135%)` over
  `linear-gradient(160deg,#ffffff26,#ffffff0d)`; header straps `.e,.wt` `blur(8px) saturate(1.2)`; settings
  `blur(10px) saturate(1.1)`; diagnostic overlays `blur(3px)` (hidden unless a debug flag). The filters sample
  whatever is composited beneath, including either canvas.
- **Colour management (observed).** Canvas contexts are created with `{alpha:false}` (sky) or
  `{willReadFrequently:true}` (capture) and no `colorSpace` option; encoding targets sRGB codes.
- **Invariants (observed).** Never both preview and refined visibly composed (display:none rule); a hidden painter
  canvas never reaches the screen directly.
- **Tests.** `tests/real-sky/native-preview-host.test.mjs`, `native-host-composition.test.mjs`,
  `native-preview-lifecycle.test.mjs` (R0034), `native-geometry-census.test.mjs` (R0034; asserts the `.c`
  rule, not the canvas display size), `cp9-page-lifecycle.test.mjs`, `tests/r001d-lifecycle.cjs`. Gaps: no regression test of the
  canvas CSS size versus backing size (one native measurement above); no test that the generated stylesheet hides `.grain`.
- **Hypotheses (R0034 artifact; superseded: none was the cause of the reported bars, see ISM-SKY-033).** See the ownership table in
  [R0034-sky-physics-registry.md](docs/state-contracts/R0034-sky-physics-registry.md): browser gradient dithering,
  glass blur over the canvas, canvas resampling at backing/rect 1.00619 × 1.00379 (×DPR), display colour management lie in the browser/GPU or
  display; the page-side inputs are the layers listed above.
- **Unknowns.** the owner's compositor path (WebRender hardware/software), browser zoom and OS scale; real canvas
  rect in the owner's embed; backdrop-filter implementation resolution.
- **Status accepted (R0034 registry pass, issue 101; [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103)).** D / I / V **PEX / IMS / PEX** (distributed classes and CSS; unit
  tests for class transitions only).
- **Risks routed.** canvas scaling (323×528 display of the 325×530 backing; CI-02) → R003B (issue 125); glass, shadow, stroke
  and font CSS (CI-08, CI-17) → not to be changed by owner decision (R003B standing prohibition); preview/refined handoff →
  R0034 (closed, accepted).
- **R003A (issue 124), branch `claude/r003a-sky-stage-hardening-20261114` (merged as pull request 135, main `ebb2704e`; accepted, issue 124, [R003A final certificate](https://github.com/theislampill/salah_widget/issues/124#issuecomment-6892806875)).**
  Owner gate G2 (a): OPTICS.md and DESIGN.md now say that the anticrepuscular element is computed and published but
  hidden by `.atmo .anticrep{display:none!important}` (generated stylesheet, rule from `7fe3ba1d`); the other hidden
  layers are not re-documented. No CSS change. Status accepted (R003A final certificate): D / I / V **PEX / IMS / PEX** (unchanged).

## Moon pipeline (`ISM-MOON`)

<a id="ism-moon-001"></a>
### ISM-MOON-001 — Legacy lunar texture/canvas fallback (dormant generated owner)

Original audit: **N11** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **PEX / IMS / PEX** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id N11); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Legacy lunar texture/canvas fallback (dormant generated owner)
- **Sources.** `src/native/index.html` `loadMoonMaps` ~L1892-1907, `renderMoonCalendarFallback` ~L1911-1951, `renderMoonPBR` L1953-1954
- **State dimensions.** `_mAlb/_mNrm`, `_pbrReady`, `_pbrPending`, `_pbrFailed`, `_moonFallbackReady`
- **Invalid, duplicate, stale or concurrent risks.** callbacks test the live runtime slot, so after a wrapper construction failure the legacy path decodes and renders every minute into a hidden `.mphoto` (wasted work); `_pbrFailed` is the only surface-failed input to light eligibility (ISM-MOON-020)
- **Status evidence.** D: comments only · I: as original catalogue · V: `tests/r0022-lunar-consumers.cjs` drives this legacy path through the VM harness (lane E)
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** `tests/r0022-lunar-consumers.cjs` drives this legacy path through the VM harness (lane E)
- **Tests.** `tests/r0022-lunar-consumers.cjs` drives this legacy path through the VM harness (lane E)
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([N11 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L1812-L1945); carried forward for reference, not re-derived):
  - States: legacy maps loading; one map decoded; both maps ready; pending render parameters; legacy render cached; legacy fallback failed/ready; modern runtime present → callback no-op/delegation
  - Transitions: source-only loader creates two data-image decodes; both success → PBR ready → consume latest pending request; error → terminal legacy failure and calendar fallback; renderMoonPBR sees modern SalahMoonRuntime → request modern surface and return; image success/error callbacks also return if modern runtime exists; source-only PBR request before maps ready stores newest parameters; after readiness renderer caches arguments; modern host surface readiness is independently queried
  - Invariants: Legacy decoded data is not modern terrain readiness. Generated app must not replace a missing modern surface with the old approximate texture. Latest pending request wins while legacy maps decode.
  - Recovery: Standalone legacy error selects fallback; no retry or image timeout exists in that dormant path. Modern runtime suppresses both callbacks and owns its own recovery. The page owns canvases/cache lifetime.
  - Original evidence: {'relevant_existing_files': ['tests/moon-fixture-anchors.test.cjs', 'tests/real-sky/moon_build_guard_test.py', 'tests/real-sky/native-lunar-component.test.mjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Standalone fallback pixels and failure recovery were not exercised. Modern runtime correctness belongs to rendering lane; no active defect assigned.'}
  - Original remaining risk: Standalone fallback pixels and failure recovery were not exercised. Modern runtime correctness belongs to rendering lane; no active defect assigned.
- **Findings.** [PRA-F-13](docs/audit/post-rlgwo/FINDINGS.md#pra-f-13)
- **R0033 rows (issue 100), branch `claude/r0033-moon-recovery-20261115` (merged as pull request 139, main `a196351b`; independently reviewed; final acceptance pending with the owner, [R0033 contract](docs/state-contracts/R0033.md) §15).** Documented: [R0033 contract](docs/state-contracts/R0033.md) §4 (DG-1 = B) and DESIGN "Neutral initial reveal". Enforced: unchanged dormant owner, never revealed; `_pbrFailed` no longer feeds light eligibility (ISM-MOON-020), it drives only this owner's unrevealed renderer. Verified by: `tests/r0033-lunar-surface-gate.test.cjs` (static: no `nativeLunarPresentation` call passes `_pbrFailed`); runtime-absent legacy raster still covered by `tests/r0022-lunar-consumers.cjs` (bareFixture). Unresolved: the wasted hidden decode after a construction failure remains (no product consequence). Proposed status (effective on acceptance): D PEX / I IMS / V PEX; role: dormant, documented as never-revealed.
  - Status at the R0033 closure (2026-11-23; documentation only; applied on the owner's final qualified acceptance of 2026-11-23 and the R0033 final certificate, issue 100 comment 7119252340, [R0033 contract](docs/state-contracts/R0033.md) §15.6): D **PEX** (was IMS), as proposed; I and V unchanged (IMS / PEX). Role after DG-1 = B: dormant, documented as never revealed. This supersedes the audit-baseline readings in `Status evidence.` and `Accepted evidence.` above, and the "final acceptance pending" wording of the R0033 rows, which are kept as written.

<a id="ism-moon-002"></a>
### ISM-MOON-002 — Native lunar geometry production and consumption receipts

Original audit: **N12** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Moon geometry stamps and the receipt of what `applyTheme` consumed.
- **Sources.** `src/native/index.html` `moonGeometryIdentity`/`moonGeometryObservation` ~L2026-2039, `nativeLunarSnapshot`/`renderMoon` ~L2061-2090, `_lastMoonPaint`/`applyTheme` ~L3326-3338, `SalahMoonHost.capture/publish/fallback` ~L4167-4184, minute cadence L3494
- **State dimensions.** `moonSky` + stamp `_epochMin/_min/_context`; `lastMoonMin`; `_lastMoonPaint{status, stage, fresh, observation}`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `renderMoon` | — | paired moon/mask transforms written; stamp set only when finite |
  | observation | epoch minute, minute and context equal | `fresh` |
  | `applyTheme` | — | receipt sealed at the attempt, including failure |

- **Guards.** observation fresh only if epoch minute, minute and context `[lat,lon,tz]` match
- **Actors and ownership.** `render`
- **Effects.** Moon transforms
- **Invariants.** `applyTheme` seals its receipt at the attempt
- **Invalid, duplicate, stale or concurrent risks.** `render` calls `renderMoon` (L3494) before prayer DOM writes (L3499-3518), not isolated (PRA-F-01); `tz` in the context re-keys on adoption (OM-01)
- **Status evidence.** D: comments + R001D certificate · I: partly explicit · V: unit
- **Work orders.** none since f71fef6c (R001D, R0022 before)
- **Accepted evidence.** `tests/r0022-lunar-consumers.cjs` 24/26 (failures are star-wash cases)
- **Tests.** `tests/r0022-lunar-consumers.cjs`
- **Observed facts.** `render()` calls `renderMoon()` (L3494) before prayer publication (L3499–3516) (lane E; re-confirmed)
- **Hypotheses.** none beyond PRA-F-01 (lane E)
- **Unknowns.** native pixel/mask alignment
- **Original catalogue contract** ([N12 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/src/native/index.html#L1951-L2025); carried forward for reference, not re-derived):
  - States: no fresh geometry; requested geometry; finite production stamped; stale geometry detected; theme attempt started; theme completed/failed; current modern surface published
  - Transitions: renderMoon computes finite lunar snapshot from one date/location/zone and explicit overrides; writes matching moon/mask transforms and then stamps successful production; consumer asks moonGeometryObservation against current epoch/local minute/location/tz; stale produces a warning once and request for fresh geometry rather than backfilling receipt; applyTheme captures actual observation into last-attempt receipt; completion/failure updates that captured record; SalahMoonHost.capture returns current snapshot and visibility/rate/warrant; publish writes canvas image href then re-evaluates native surface readiness
  - Invariants: Produced identity and requested identity are separate. A fresh stamp is evidence of completed production, not of an attempted call. Moon body and star cutout geometry are identical. Last-consumed diagnostics never silently become a recomputed successful frame.
  - Recovery: Config/day/clock changes reset relevant minute/scene markers. Failed finite production does not advance successful marker. Modern surface recovery is delegated to renderer; native fallback callback only re-evaluates readiness. Page lifetime owns diagnostic receipt.
  - Original evidence: {'relevant_existing_files': ['tests/r0022-lunar-consumers.cjs', 'tests/r000b-sky-withdrawal.test.mjs', 'tests/real-sky/native-lunar-boundaries.test.mjs', 'tests/real-sky/native-lunar-display.test.mjs'], 'execution_scope': 'Relevant tests are pointers to existing coverage, not assertions that each file passed. Parent owns broad regression adjudication. Locally executed join probes are identified explicitly.', 'verification_gap': 'Native image readiness, opacity, mask alignment and calendar-disc pixels unverified. Any caller-before-admission race must be established in renderer lane; not inferred solely from callback simplicity.'}
  - Original remaining risk: Native image readiness, opacity, mask alignment and calendar-disc pixels unverified. Any caller-before-admission race must be established in renderer lane; not inferred solely from callback simplicity.
- **Findings.** [PRA-F-01](docs/audit/post-rlgwo/FINDINGS.md#pra-f-01), [PRA-F-08](docs/audit/post-rlgwo/FINDINGS.md#pra-f-08)
- **R0041 direction-memo row (issue 143), branch `claude/r0041-moon-presence-phase-direction-20261116` (not merged; merged-main candidate; product tree of `a2c22a35` plus the preview-clear correction (`ae7e4e2f`, merged `3c93b5b6`); independently reviewed by separate model contexts; no production merge authorised; recorded 2026-11-23; dated note, 2026-11-24: conditional merge authority given, issue 143 comment 7120434469; not merged at the time of writing; not accepted).** `nativeLunarPhaseDirection` (`src/native/index.html` L4710-4716) adds one field, `phaseDirection`, to `SalahMoonHost.capture` (L4719; field at L4722) and keeps a one-entry memo `_moonDirMemo {min, frac, dir}` (L4709). States: empty (`min` null) → computed for one `(moonSky._epochMin, moonSky.frac)` pair; recomputed when either changes; never cleared otherwise. Value: +1 while the phase angle falls over the next minute, −1 while it rises, 0 inside a 1e-6 rad/min dead band, `null` when the difference is not finite. Guards (field absent, memo not consulted): a `simMoon` override, no finite location, or a non-finite `moonSky._epochMin`. A `null` value publishes no field; a dead-band 0 is published. Without a field, or with 0, consumers keep the historical `waxing` sign (ISM-MOON-003). It sits outside `nativeLunarSnapshot`, so the accepted V5 material section is byte-identical. Documented: [R0041 contract](docs/state-contracts/R0041.md) §1.1. Enforced: as above. Verified: `moon/tests/r0041-direction.test.cjs` (R41-VM, R41-STV extract this block from the authored source); no test addresses the memo's invalidation separately. Unknown: none recorded beyond that. No status change proposed.

<a id="ism-moon-003"></a>
### ISM-MOON-003 — Lunar host accepted / pending / waiting-preview / presentation transaction

Original audit: **R19** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **IMS / PEX / PEX** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Host authority over the accepted lunar surface and what is displayed.
- **Sources.** `moon/src/moon-native.mjs` state ~L13-16, `capture`…`matches` ~L18-48, `adopt`/`presentation` ~L75-91 (preview adoption L89), `poll` ~L124-144, worker admission ~L193-227, `surface`/`state`/`detailEnabled` ~L274-283; `moon/src/moon-precision.mjs`
- **State dimensions.** `accepted`; `pending`; `waitingPreview`; `epoch`/`serial`; `clock`; `profileMode`; `status.status`; DOM `.mphoto`, `moon-ready`, `mask-on`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | scope/clock/pause change | — | `clear`: epoch++, cancel, fallback |
  | worker preview | current id/scope/scene | stored as `waitingPreview`; adopted only by a read-time `presentation()` |
  | result | `empirical-adaptive` | adopt |
  | stale/duplicate id | — | rejected |

- **Guards.** identity fences
- **Actors and ownership.** native host, worker
- **Effects.** lunar surface
- **Invariants.** accepted is host authority
- **Failure and recovery.** `failed` retains accepted only while it still matches; a stale `.mphoto` href persists after `fallback` but is hidden by the class
- **Invalid, duplicate, stale or concurrent risks.** getters `surface()`, `state`, `detailEnabled` adopt and publish (`qaState().moonTruth` reads them) (PRA-F-15)
- **Status evidence.** D: comments · I: partly explicit · V: unit
- **Work orders.** R0021 (captured detail handle)
- **Accepted evidence.** `moon/tests/host.test.cjs` (lane E: `moon/tests` 133/133)
- **Tests.** `moon/tests/host.test.cjs` (L94 asserts surface adoption)
- **Observed facts.** integrator read L89, L275-277
- **Hypotheses.** reveal lag ≤ one render tick
- **Unknowns.** native timing
- **Original catalogue contract** ([R19 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/moon/src/moon-native.mjs#L10-L142); carried forward for reference, not re-derived):
  - States: no surface; initial presentation; render pending; preview waiting for sky; current accepted preview; refined accepted; withdrawn; disposed
  - Transitions: capture derives exact scope from native generation/scene/observer/rate/profile/geometry and validates physical phase.; scope/clock/pause changes clear and increment epoch+serial; accepted match additionally enforces .0416 device-pixel phase-position budget.; poll coalesces pending; expired pending phase is canceled; sufficient refined phase quality avoids redundant work.; worker message requires current worker/id/scope plus matching physical scene; preview may wait until sky ownership admits its presentation.; adopt builds detail then stores provenance; read-time presentation/surface getters recheck and may adopt waiting initial preview.
  - Invariants: No stale accepted phase after seek/A→B→A even between polling ticks.; Fallback revokes prior surface rather than inventing legacy detail.; Failure retention uses original accepted geometric lease.; Accepted/displayed/pending are distinct; final result requires empirical-adaptive quality.
  - Recovery: clear cancels worker despite possible postMessage exception; error closes worker and retains only current accepted surface. Timer250ms plus request hooks drive progress. Detail/runtime replacement ownership defect RF01 is outside ordinary worker retry.
  - Original evidence: tests/real-sky/moon_runtime_identity_test.py:8 source identity paths; tests/real-sky/native-moon-admission.test.mjs:6–14; tests/real-sky/moon-worker-fixture.test.mjs:14–20; evidence/probes/rendering/protocol-probes.mjs runtimeReplacement
  - Original remaining risk: Actual lunar WASM, omitted terrain texture transport, native first-paint visibility and repeated-runtime deployment frequency not executed here.
- **Findings.** [PRA-F-15](docs/audit/post-rlgwo/FINDINGS.md#pra-f-15)
- **R0036 (issue 103), branch `claude/r0036-diagnostic-purity-20261115` (not merged; no independent review yet).** Diagnostic getter row only. `moon/src/moon-native.mjs` gains `observe()`, which reuses R0033's presence predicate (now the named `presentableAt`, no second predicate) and never calls `presentation()`, `adopt`, `syncTexture` or `publish`; it reports `{accepted, waitingPreview, current, wouldPresent, detailAvailable, surface, state}`, returns the backing canvas only when the accepted surface is current, and reads geometry only with a candidate. `qaState().moonTruth`, the CP9 wrapper and `tests/smoke.html` use it; production `surface()`/`state`/`detailEnabled` keep read-time adoption (`host.test.cjs` L94 green). Verified (VM): `moon/tests/r0036-observe.test.cjs` (R36-30..32), R36-04/05. See [R0036 contract](docs/state-contracts/R0036.md).
  - Proposed status (effective on acceptance), diagnostic getter row: D EIV / I EEV / V EIV; other rows unchanged (R0033).
- **R0041 rows (issue 143), branch `claude/r0041-moon-presence-phase-direction-20261116` (not merged; merged-main candidate; product tree of `a2c22a35` plus the preview-clear correction (`ae7e4e2f`, merged `3c93b5b6`); independently reviewed by separate model contexts; no production merge authorised; recorded 2026-11-23; dated note, 2026-11-24: conditional merge authority given, issue 143 comment 7120434469; not merged at the time of writing; not accepted).** Documented: [R0041 contract](docs/state-contracts/R0041.md) §1.1–§1.4, §6, §7.
  - *Phase-direction authority.* `phaseDirection` (the actual motion of the phase angle, produced as ISM-MOON-002 records) governs the leading edge and the drift sign: `directedCalendarScene` (`moon/src/moon-native.mjs` L138-141) builds the scene with the lead's sense and records `leadDirection`; `phaseDrift` (L55) signs by the record's own lead; the re-request skip in `poll` (L260-289, the quarter-budget test at L284) uses that signed drift. `waxing` remains the lit limb only. With no direction (override, no location, dead band, `timeScale ≤ 0`) the historical scene is returned unchanged.
  - *Same-identity withdrawals.* `clear` (L88-104) with an unchanged scope, a continuous clock and a visible, unpaused document, and the same-scope expiry branch of `poll`, call `withdrawAuthority` (L87; authority dropped, presented layers kept), adopt the successor tier in the same task (`initialPresentation`) and only then notify the host; when no successor can be adopted the historical `fallback` runs. A genuine identity, clock or visibility change keeps the truthful withdrawal.
  - *Sources of a presented record.* `status.visibleSource` now takes four presented values: `refined-terrain`, `terrain-preview`, `initial-v5` and `phase-disc`; the last two are provisional (`accepted.initial`), so a matching worker preview or result replaces either in place (`presentation`, L156-165). The phase disc and its selection are ISM-MOON-021.
  - *Preview-owned sky.* `composeAdopted` (L188-192) asks the owning sky host to compose in the same task, and the atmospheric preview when it owns the sky.
  - *Presenter fault record.* `faultRecord {reason, epoch}` (L81-82) is set by `presenterFault`, cleared by a successful `adopt`, and reported only for its own epoch (ISM-MOON-021 report).
  - Enforced: as cited. Verified (VM): `moon/tests/r0041-direction.test.cjs` (15 cases: R41-VM, -STV, -CRR, -CTL, -SWP, -SWP-N, -RES-1..5, -RET-1/2), `moon/tests/r0041-calendar-fallback.test.cjs` (10), `moon/tests/r0041-phase-disc.test.cjs` (27); native witness cells in three engines (contract §2, §6.5, §7.8). The item this registry would have listed as open before the phase disc (expiry with no producer of a current presentation: receiver missing, decode failure, R0033 initial budget spent or waiting) is addressed by ISM-MOON-021 on the routes of contract §6.5. Unresolved: G8 is partly met (ISM-MOON-019); human visual evaluation is reserved to the owner. Proposed status (effective on acceptance), R0041 rows only: D EIV / I EEV / V EEV; other rows unchanged. Dated note, 2026-11-24 (gap-closing round, contract §11.6–§11.7): the mismatch-interval census is a registered instrument (`moon/tests/r0041-census.test.cjs`, 25 intervals, 2,953 steps); the deployed gate-D absence is CONFIRMED from real-time recordings on main `4ca5ef16` in three engines, both ratios and both motion modes; on this head the same cells show 0 absent recorded frames where obtained (WebKit ratio 2 not obtained); the owner's G41-F1 scope direction is the 2026-11-16 record (issue 143 comment 6915569001). Status cells unchanged.

- **R0033 presence-predicate row (issue 100; merged as pull request 139, main `a196351b`; independently reviewed; final acceptance pending with the owner).** Added 2026-11-23 as a cross-reference, because this entry had no R0033 row. R0033 added the non-adopting read `presentable` to `moon/src/moon-native.mjs` (R0036 later named its body `presentableAt`, row above): true when the accepted surface, or a waiting preview, matches the current scene; it adopts and publishes nothing. Its consumer is the light decision of [ISM-MOON-020](#ism-moon-020). Documented: [R0033 contract](docs/state-contracts/R0033.md) §5. Verified by: `tests/r0033-lunar-surface-gate.test.cjs` (purity spy, static census; contract row R33-18). The accepted / pending / waiting-preview transaction itself is unchanged by R0033. No status change proposed.


<a id="ism-moon-004"></a>
### ISM-MOON-004 — Lunar runtime installation, worker source, bounded retry and deadlines

Original audit: **R20** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **EIV / EEV / EIV** · Historical disposition: *partly resolved*

- **Scope and decision.** Worker start, failure and retry for the lunar runtime.
- **Sources.** `moon/src/moon-native.mjs` `closeWorker`/`failed` ~L55-70, deadlines ~L143 (240 s) and ~L230 (120 s), `start` ~L182-232, `installWorkerSource` ~L251-260, `retry` L282, deferred start ~L291; `tools/build_moon.py` ~L129-131
- **State dimensions.** `MOON_WORKER_SOURCE`; `startFrame`; `worker`/`url`; `ready`; `deadline`; `retryCount` 0..3 (never reset); `status.errors` (≤8); `disposed`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `installWorkerSource(src)` | length + SHA pin | pin; start via double rAF |
  | `failed` | — | serial++, revoke head, close worker |
  | `retry()` | not disposed, no worker, source, `retryCount<3` | start — called by no product code |

- **Guards.** pins
- **Actors and ownership.** host wrapper
- **Effects.** worker lifetime
- **Failure and recovery.** every worker failure terminal for the page lifetime (PRA-F-12)
- **Invalid, duplicate, stale or concurrent risks.** 240 s render deadline vs 169 s observed Firefox run; refinement tail throws on an empty slot (PRA-F-13)
- **Status evidence.** D: comments + R0021 ES21-06/11 · I: bounds explicit, recovery owner absent · V: unit + driver-driven native
- **Work orders.** R0021 (try/catch unwind, `disposed` getter)
- **Accepted evidence.** host.test.cjs, native-instance-retirement ES21-06; R0021 `moon-asset-failure` cell (retries driven by the QA driver)
- **Tests.** `moon/tests/host.test.cjs`, `moon/tests/native-instance-retirement.test.cjs`
- **Unknowns.** field failure incidence
- **Original catalogue contract** ([R20 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/moon/src/moon-native.mjs#L1-L13); carried forward for reference, not re-derived):
  - States: waiting source; double-RAF start; booting; ready; request pending; unavailable; retrying <=3; disposed
  - Transitions: source install verifies exact UTF8 byte count and SHA; unchanged source is idempotent.; two RAFs permit initial scene opportunity; explicit retry/disposal revoke defer.; start owns new worker+URL and120s boot deadline; render owns240s deadline; callbacks require worker===w.; failure clears worker resources, preserves only current accepted surface, bounds errors; retry max3.; reinstallation first creates/publishes detail at line1 then disposes old runtime at line6; old dispose line273 dereferences global detail, destroying new owner.
  - Invariants: Every abandoned worker/blob URL is retired; old worker callbacks cannot affect replacement.; Source identity alone cannot be bypassed with a different worker body.; Installation intended invariant new runtime owns live new detail fails RF01.
  - Recovery: retry restarts worker in same wrapper and does not trigger RF01; full wrapper re-evaluation does. Normal dispose closes worker/transport/timers/listener and detail, but uses dynamic global rather than captured owned resource.
  - Original evidence: tests/real-sky/moon_runtime_identity_test.py; tests/real-sky/moon_build_guard_test.py:58–103 protect generated duplicate/build boundaries; evidence/probes/rendering/protocol-probes.mjs runtimeReplacement
  - Original remaining risk: Build-time duplicate guards reduce likelihood of normal double execution; they do not make runtime replacement ordering correct. No production reinstallation frequency claimed.
- **Findings.** [PRA-F-12](docs/audit/post-rlgwo/FINDINGS.md#pra-f-12), [PRA-F-13](docs/audit/post-rlgwo/FINDINGS.md#pra-f-13)
- **R0033 rows (issue 100), branch `claude/r0033-moon-recovery-20261115` (merged as pull request 139, main `a196351b`; independently reviewed; final acceptance pending with the owner, [R0033 contract](docs/state-contracts/R0033.md) §15).** Documented: [R0033 contract](docs/state-contracts/R0033.md) §2 (M1 machine, failure classes, budget). Enforced: runtime-owned recovery record `idle|scheduled|exhausted` in `moon/src/moon-native.mjs` (`failed(error,class)`, `schedule`, `recoverIfDue` on the existing 4 Hz poll and the visible transition, no new timer); at most 3 automatic attempts per page at 30 s / 2 min / 10 min, never hidden/disposed/without source/with a live worker; contract and transport-identity classes never retry; budget not restored; explicit `retry()` keeps its own bound of 3; status never `paused` while visible with a dead worker; `state.recovery` diagnostic. Verified by: `moon/tests/r0033-recovery.test.cjs` R33-01/02/03 (14 classes)/06/07/08 and mutants (trigger removed, unbounded, start while hidden: all killed); native cells `tools/qa/r0033_native_cells.cjs` recover1/recover3/exhaust. Unresolved: EF-E11 (240 s deadline vs slow devices) unmeasured (M5). Proposed status (effective on acceptance): D EIV / I EEV / V EIV.
  - Status at the R0033 closure (2026-11-23; documentation only; applied on the owner's final qualified acceptance of 2026-11-23 and the R0033 final certificate, issue 100 comment 7119252340, [R0033 contract](docs/state-contracts/R0033.md) §15.6): D **EIV** (was PEX), I **EEV** (was PEX), V **EIV** (was EEV), as proposed. V EIV holds within the recorded scope: the recovery machine (classes, budget, backoff, visibility and cache-mode guards) under VM mutation controls, native recovery cells in three engines (first-slice artefacts reviewed with pull request 139, not committed) and independent review. It does not extend to real slow hardware: the 240 s render deadline on low-core devices stays a residual risk (refinement-deadline bullet below), not fixed. This supersedes the audit-baseline readings in `Status evidence.` and `Accepted evidence.` above, and the "final acceptance pending" wording of the R0033 rows, which are kept as written.
- **R0033 refinement deadline (issue 100, row R33-09, EF-E11), recorded 2026-11-23; evidence merged as pull request 149, main `1db21c58` (QA tooling and evidence only, no product change).** This supersedes "unmeasured" in the row above. Guard (source, `moon/src/moon-native.mjs`): each render request arms one 240 s timer; if that request is still pending when it fires, `failed(..., 'deadline')` runs, and `deadline` is a retryable class of the recovery record (first automatic attempt after 30 s); a result, a withdrawal or `dispose()` clears the timer. The 120 s boot deadline is separate and was not measured. Documented: [R0033 contract](docs/state-contracts/R0033.md) §2, §13.3, §15.2. Enforced: unchanged by R0033 (no budget and no deadline change, owner decision DG-4). Verified: the guard fires (class `deadline`, 240.7–241.1 s, bound cells below). Measured, within stated limits: with a Windows Job Object CPU hard cap on the Chromium renderer set to the refinement's measured busy cores ÷ R, ×4 and ×6 at DPR 1 and 3 give p95 83.7–127.9 s, under 240 s / 1.2 = 200 s, with no deadline kill (`tools/qa/r0033_worker_throttle.cjs`; `docs/state-contracts/evidence/R0033/worker-throttle-20261123/`). Owner disposition 2026-11-23: accepted as a bounded ×4/×6 CPU-throughput simulation only (an aggregate cap, not a per-thread throttle; one Windows host; Chromium only; one scene). Not established: behaviour on real slow hardware. Residual risk, recorded and not fixed: on the separate single-slow-core bound (cap of 1/R of one core, effective ≈×10 and ≈×16) the deadline is reached (p95 239.2 s at nominal ×4 DPR 1; the other cells killed at 240 s), so on a device that behaves like that bound a refinement would be lost to the deadline; each loss schedules one of the three automatic recovery attempts, the budget is not restored, and after the third the record is `exhausted` with no further refinement for the page lifetime (an inference from the source, not observed on such a device). By the owner's disposition of 2026-11-23 the DG-4 remediation question is recorded as this residual risk; no remediation is decided or adopted by R0033. Unknowns: Firefox and WebKit under a cap; other Moon scenes; field incidence. No status change proposed by this bullet.

<a id="ism-moon-005"></a>
### ISM-MOON-005 — One-shot initial-head eligibility and irreversible retirement

Original audit: **R21** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md), [G](docs/audit/post-rlgwo/lanes/G-omission-pass.md) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Whether the head-time initial Moon may be admitted.
- **Sources.** `moon/src/moon-native.mjs` ~L15, ~L50, `takeInitialHead` ~L92-107, `initialPresentation` ~L108-123, `finishInitialDocument` ~L279
- **State dimensions.** `initialHeadEligible` (true → false); `status.firstInitial`, `initialRejected`, `initialError` (sticky)
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `takeInitialHead` | generation 0, rate 1, unpaused, calendar profile, same scope, ≤1000 ms continuity, receiver SHA, equal profile | revokes first, then admits |
  | any `clear` except the initial-document invalidation | — | head revoked irreversibly |
  | initial render throws (~L122) | — | `status.initialError` set; ~L109 refuses the initial tier forever |

- **Guards.** generation 0, rate 1, unpaused, calendar profile, same scope, time continuity ≤ 1000 ms, receiver SHA, equal profile
- **Actors and ownership.** native host
- **Effects.** initial V5 tier
- **Invariants.** any non-initial `clear` revokes
- **Failure and recovery.** a transient initial-render exception permanently disables the initial V5 tier (PRA-F-12)
- **Status evidence.** D: comments · I: partly explicit · V: unit
- **Work orders.** none
- **Accepted evidence.** host.test.cjs ~L75, ~L114, ~L125
- **Tests.** `moon/tests/host.test.cjs`
- **Original catalogue contract** ([R21 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/moon/src/moon-native.mjs#L13); carried forward for reference, not re-derived):
  - States: eligible original document; head available; adopted/current; irreversibly revoked; independent initial-render fallback
  - Transitions: takeInitialHead only ordinary generation0/rate1/calendar/no reference, matching time/perf continuity and admitted receiver/profile.; adoption consumes/nulls the head result.; invalidation/worker failure revokes eligibility and head result; A→B→A cannot regain startup authority.; when eligible head absent, current initial renderer may independently compute accepted phase and recheck scope.
  - Invariants: Startup cached result is a one-shot lease, not a general frame cache.; Reference mode, simulation and discontinuity cannot re-label startup pixels as current.
  - Recovery: Initial errors recorded separately. Revoked head is terminal; current receiver render or refined worker may recover presentation.
  - Original evidence: tests/real-sky/native-startup-handoff.test.cjs; tests/real-sky/initial_source_association_test.py; tests/real-sky/first_complete_scene_test.py
  - Original remaining risk: Native page-cache restore and visibility timing not exercised; one-shot eligibility intentionally sacrifices stale startup reuse after invalidation.
- **Findings.** [PRA-F-08](docs/audit/post-rlgwo/FINDINGS.md#pra-f-08), [PRA-F-12](docs/audit/post-rlgwo/FINDINGS.md#pra-f-12)
- **R0033 rows (issue 100), branch `claude/r0033-moon-recovery-20261115` (merged as pull request 139, main `a196351b`; independently reviewed; final acceptance pending with the owner, [R0033 contract](docs/state-contracts/R0033.md) §15).** Documented: [R0033 contract](docs/state-contracts/R0033.md) §3 (M2). Enforced: `status.initialError` is a record only; eligibility `initialRetry` (`idle|waiting|exhausted|permanent`): one re-attempt per new epoch or after 60 s, three render throws per page, receiver missing or `SalahMoonInitialError` permanent; head handoff unchanged. Verified by: `moon/tests/r0033-recovery.test.cjs` R33-10 (three cases), R33-11; mutant (sticky `initialError`) killed. Proposed status (effective on acceptance): D EIV / I EEV / V EEV.
  - Status at the R0033 closure (2026-11-23; documentation only; applied on the owner's final qualified acceptance of 2026-11-23 and the R0033 final certificate, issue 100 comment 7119252340, [R0033 contract](docs/state-contracts/R0033.md) §15.6): D **EIV** (was IMS), I **EEV** (was PEX), V **EEV** (was PEX), as proposed. Native evidence added at the closure audit: the `twotier` cells (`tools/qa/r0033_closure_cells.cjs`, Chromium, Firefox and WebKit, main `d33adfa0`; `docs/state-contracts/evidence/R0033/closure-20261123/`) show the initial tier's own re-attempt restoring the opaque disc while the refinement worker is still failing, and, with both budgets spent, the unlit DG-1 = B state. This supersedes the audit-baseline readings in `Status evidence.` and `Accepted evidence.` above, and the "final acceptance pending" wording of the R0033 rows, which are kept as written.
- **R0041 row (issue 143), branch `claude/r0041-moon-presence-phase-direction-20261116` (not merged; merged-main candidate; product tree of `a2c22a35` plus the preview-clear correction (`ae7e4e2f`, merged `3c93b5b6`); independently reviewed by separate model contexts; no production merge authorised; recorded 2026-11-23; dated note, 2026-11-24: conditional merge authority given, issue 143 comment 7120434469; not merged at the time of writing; not accepted).** Eligibility and budget are unchanged: `initialRetry`, `initialEligible` and the receiver call sit in `initialPresentation`'s unchanged block, and the phase disc never calls the receiver or writes `initialRetry` (`moon/src/moon-native.mjs` L196-197 comment, L205-219). What changes is the consequence: an ineligible or throwing receiver no longer implies an empty slot while the phase-disc producer is installed (ISM-MOON-021). The baseline line above, "a transient initial-render exception permanently disables the initial V5 tier", already predates R0033 M2; neither is restated here. Documented: [R0041 contract](docs/state-contracts/R0041.md) §6.1, §6.4; [R0033 contract](docs/state-contracts/R0033.md) R0041 amendment. Verified (VM): R41-PD-M2a/b/c, R41-PD-R33 (receiver calls equal R33-10/R33-11 at the same instants) and the three R0033 amendment cases in `moon/tests/r0033-recovery.test.cjs`. No status change proposed.

<a id="ism-moon-006"></a>
### ISM-MOON-006 — Offline chunk DOM/script transport lease

Original audit: **R22** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **IMS / PEX / PEX** · Historical disposition: *implemented but not fully verified*

*Status carried forward from the original catalogue at `f71fef6c` (id R22); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Offline chunk DOM/script transport lease
- **Sources.** `moon/src/moon-native.mjs` `offlineTransport` ~L145-181; generated `moon/file-data/*.js`
- **State dimensions.** `at`, `seen`, `chunkScript`, `nextTimer`, `stopOffline`
- **Invalid, duplicate, stale or concurrent risks.** inert embedded nodes retained so a retry can replay them
- **Status evidence.** D: comments only · I: as original catalogue · V: `moon/tests/host.test.cjs` (cases ~L35, ~L44, ~L61, ~L264 per lane E)
- **Work orders.** none
- **Accepted evidence.** `moon/tests/host.test.cjs` (cases ~L35, ~L44, ~L61, ~L264 per lane E)
- **Tests.** `moon/tests/host.test.cjs` (cases ~L35, ~L44, ~L61, ~L264 per lane E)
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R22 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/moon/src/moon-native.mjs#L143-L179); carried forward for reference, not re-derived):
  - States: transport idle; chunk requested; script loading; chunk delivered; advancing next task; stopped/error
  - Transitions: worker asks exact known asset chunk; host checks ordering/name/index/type/final marker and bounds.; embedded nodes supply chunks; external script callback requires owning element/currentScript and still-current worker.; each next chunk scheduled through setTimeout0; stop removes active callback/element/timers.; inert embedded chunks remain available for bounded worker retry.
  - Invariants: Old script completion cannot feed a new worker.; Out-of-order/malformed data cannot silently concatenate into an accepted scientific asset.; Transport does not become a source substitution mechanism.
  - Recovery: Any transport error reports to worker/host failure; closeWorker invokes stopOffline. Top boot deadline bounds never-settling chunk transport.
  - Original evidence: tests/real-sky/moon_runtime_identity_test.py; tests/real-sky/moon_build_guard_test.py; tests/real-sky/initial_source_association_test.py
  - Original remaining risk: Large lunar terrain files are not available in this checkout. No full offline load/build/native storage-memory verification claimed.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: already covered at the observable level; guard layering recorded ([R0038 contract](docs/state-contracts/R0038.md) §3, F-4). Verified by: `moon/tests/host.test.cjs` 58/58 ("a dispatched file chunk executing after failed-worker cleanup is harmless", "an old file script cannot deliver to a new retry while its legitimate script can", "dispose discards late file chunks and pending transport continuations", "embedded source survives boot-error and a retry replays every chunk") and, after R0033, `moon/tests/r0033-recovery.test.cjs` 43/43 (R33-08: embedded chunks replay on an automatic attempt; one file chunk script per attempt). Mutants killed: a stale script `onload` and `onerror` acting on a new attempt. **Surviving mutants:** the chunk callback guard and the `accept` worker/dispose guard each removed alone, the per-script identity clauses removed, and both lease guards removed together; the stale script cannot deliver today because its callback is deleted and its handlers nulled at release, so the guard clauses are defence in depth that no test isolates. Proposed status (effective on acceptance): V PEX (unchanged).
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V PEX, unchanged (the census proposal equals the baseline; F-4); no cell edited.
- **R0033 transport-failure row (issue 100; merged as pull request 139, main `a196351b`; independently reviewed; final acceptance pending with the owner).** Added 2026-11-23 as a cross-reference, because this entry had no R0033 row. Documented: [R0033 contract](docs/state-contracts/R0033.md) §2 (failure classes), §13.2. Enforced (`moon/src/moon-native.mjs`): a chunk script that fails to load is class `transport`, retryable, so an automatic attempt starts a new worker and runs the transport again; a wrong chunk identity or order, a missing embedded payload and a script that omits its payload are class `transport-identity`, never retried. Verified by: `moon/tests/r0033-recovery.test.cjs` R33-03 (cases "offline script unavailable", "offline transport identity", "embedded payload missing") and R33-08 (embedded chunks replay on an automatic attempt; file chunk scripts requested once per attempt); native `fileentry` cell, Chromium and Firefox (68 of 68 chunk scripts once on the automatic attempt). Limits: the withheld chunk is an injected fault; Firefox did not expose its `file:` loads to the request ledger. The lease dimensions listed above were not re-derived. No status change proposed.

<a id="ism-moon-007"></a>
### ISM-MOON-007 — Lunar top worker boot, newest-job pump and cancellation

Original audit: **R23** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **IMS / IMS / EEV** · Historical disposition: *still implicit or vulnerable*

- **Scope and decision.** Worker-side job pump.
- **Sources.** `moon/src/moon-worker.mjs` `read`/`boot` ~L4-17, `pump` ~L18-36, handler ~L62-75
- **State dimensions.** `enginePromise`, `latest`, `running`, `serial`, `offlineParts`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | job message | — | `latest` replaced; `pump` runs newest only |
  | unhandled rejection in the worker realm | — | `boot-error` posted → host `failed` even after ready (`moon-native.mjs` ~L197) |

- **Actors and ownership.** worker
- **Invariants.** no lost wake-up (`finally` ~L35)
- **Failure and recovery.** any unhandled rejection → `boot-error` → host `failed`
- **Invalid, duplicate, stale or concurrent risks.** terminal (PRA-F-12)
- **Status evidence.** D: comments · I: implicit · V: unit
- **Work orders.** none
- **Accepted evidence.** `tests/real-sky/moon-worker-fixture.test.mjs` pass
- **Tests.** `tests/real-sky/moon-worker-fixture.test.mjs` (CP9 fixture wrapper only), R0038 `moon/tests/worker-pump.test.cjs` (the pump)
- **Observed facts.** `fetch(url,{cache:'force-cache'})` at L6 (integrator check)
- **Original catalogue contract** ([R23 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/moon/src/moon-worker.mjs#L1-L75); carried forward for reference, not re-derived):
  - States: unbooted; waiting chunks/engine; pump idle; running current job; newest replacement queued; canceling; boot failed; terminated
  - Transitions: one boot builds exact assets and four-worker pool; duplicate boot rejected.; render increments serial, replaces latest, schedules pool cancel and pump.; pump serializes work, captures token, posts preview/final only while current.; cancel invalidates token, clears latest and cancels pool.; finally clears running and re-pumps if latest appeared during completion, preventing lost wakeup.; chunk parser enforces bounded ordered exact final content; shard messages use separate serial.
  - Invariants: At most one top-level active adaptive pipeline; newest slot can replace pending work.; Stale preview/final/error cannot publish for a newer serial.; Delayed engine initialization cannot lose cancellation/replacement demand.
  - Recovery: Boot/chunk error rejects boot and posts error; host terminates on deadline/error. Map/engine resources die with worker realm. No own standalone per-job deadline: R20 supplies240s.
  - Original evidence: tests/real-sky/moon-worker-fixture.test.mjs; tests/real-sky/moon_runtime_identity_test.py; tests/real-sky/moon_continuity_observer_test.py
  - Original remaining risk: Host deadline is essential: reusing worker standalone would need its own liveness policy. Full real nested-worker cancellation timing not run.
- **Findings.** [PRA-F-12](docs/audit/post-rlgwo/FINDINGS.md#pra-f-12)
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: explicit contract and verification added ([R0038 contract](docs/state-contracts/R0038.md) §4). The existing citation (`moon-worker-fixture.test.mjs`) covers the CP9 lifecycle fixture wrapper and not the pump. `moon/tests/worker-pump.test.cjs` 9/9 evaluates the raw `moon/src/moon-worker.mjs` in a vm realm with stubbed `MoonPool`, `adaptiveRender` and `nativeCalendarResult`: newest-only pump (at most one pipeline; stale preview and result suppressed after replacement; a job sent during execution is served; the consumed job is not re-run), cancel (drops the queued job, silences the running one, a current error is reported and does not wedge the pump), and jobs sent before the engine exists collapse to the newest. Six in-memory mutants killed (publication serial check, error serial check, running guard, latest not consumed, queued job kept on cancel, drain loop and finally re-pump removed together). Recorded, not changed: the `finally` re-pump and the `while` loop are mutually redundant (each alone is an equivalent mutant, shown by survival); only their joint removal is observable. The worker pump is unchanged by R0033 (its diff is the asset cache argument); R0033 owns the failure-reporting edges. Not exercised by this test: duplicate boot rejection, the offline chunk parser and the separate shard serial. Proposed status (effective on acceptance): V EEV, scoped to the pump (newest-job, cancellation, no lost wake-up); D and I unchanged.
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V **EEV** (was PEX), as proposed, scoped to the pump (newest job, cancellation, no lost wake-up); D and I unchanged. This supersedes the audit-baseline V reading in `Status evidence.` and `Accepted evidence.` above, which are kept as written.
- **R0033 worker-side row (issue 100; merged as pull request 139, main `a196351b`; independently reviewed; final acceptance pending with the owner).** Added 2026-11-23 as a cross-reference, because this entry had no R0033 row. This updates the observed fact above: `read()` in `moon/src/moon-worker.mjs` now takes the cache mode from the boot message and admits only `force-cache` (default) or `no-cache` (see [ISM-MOON-018](#ism-moon-018)). Failure-reporting edge, enforced on the host (`moon/src/moon-native.mjs`): a `boot-error` message, which the worker also posts for an unhandled rejection, is class `boot`, and a worker `error` message is class `render`; both are retryable by the recovery record of [ISM-MOON-004](#ism-moon-004), so they are no longer terminal for the page (PRA-F-12) until that record is `exhausted`. Documented: [R0033 contract](docs/state-contracts/R0033.md) §2. Verified by: `moon/tests/r0033-recovery.test.cjs` R33-03 (cases "boot-error", "render error") and R33-04 (worker cache mode). Not verified by R0033: the pump itself (R0038 row above); an unhandled rejection raised inside a real worker realm (the test emits the message). No status change proposed.

<a id="ism-moon-008"></a>
### ISM-MOON-008 — Lunar shard RPC bridge promises and sticky failure

Original audit: **R24** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **IMS / PEX / PEX** · Historical disposition: *implemented but not fully verified*

*Status carried forward from the original catalogue at `f71fef6c` (id R24); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Lunar shard RPC bridge promises and sticky failure
- **Sources.** `moon/src/moon-pool.mjs` ~L6-27
- **State dimensions.** `failure` sticky for any non-AbortError
- **Invalid, duplicate, stale or concurrent risks.** no per-RPC timeout; recovery boundary is a new worker, which nothing triggers (PRA-F-12)
- **Status evidence.** D: comments only · I: as original catalogue · V: `moon/tests/pool.test.cjs` incl. "an idle row-worker failure is terminal…"
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** `moon/tests/pool.test.cjs` incl. "an idle row-worker failure is terminal…"
- **Tests.** `moon/tests/pool.test.cjs` incl. "an idle row-worker failure is terminal…"
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R24 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/moon/src/moon-pool.mjs#L6-L27); carried forward for reference, not re-derived):
  - States: boot RPC pending; idle; render RPC pending; cancel requested; failed; disposed
  - Transitions: RPC attaches id and pending resolver before post; reply kind/id routes progress or completion.; worker error/messageerror fails every waiting request and remembers failure for subsequent calls.; cancel posts shard-cancel; disposal terminates and rejects all.
  - Invariants: Unknown/old replies cannot settle another request.; Transport failure cannot leave already registered promises awaiting ordinary worker replies.; Top-level pool controls when a canceled bridge may be reused.
  - Recovery: No per-RPC local timeout. Pool waits all jobs and host boot/render timers terminate parent worker if a shard never settles.
  - Original evidence: tests/real-sky/moon-worker-fixture.test.mjs wrapper controls are related, not direct rowBridge hung-worker evidence; no isolated shard-RPC deadline test observed in supplied native suites
  - Original remaining risk: A silent shard stalls useful progress until120s/240s host bound; liveness is delegated, not intrinsically bounded by rowBridge. Native stall incidence unmeasured.
- **Findings.** [PRA-F-12](docs/audit/post-rlgwo/FINDINGS.md#pra-f-12)
- **R0033 failure-edge row (issue 100; merged as pull request 139, main `a196351b`; independently reviewed; final acceptance pending with the owner).** Added 2026-11-23 as a cross-reference, because this entry had no R0033 row. `moon/src/moon-pool.mjs` is unchanged by R0033 and the bridge failure stays sticky inside its worker. What changed is the boundary named above as triggered by nothing: a worker render error reaches the host as class `render`, which is retryable, and each automatic attempt of [ISM-MOON-004](#ism-moon-004) starts a new worker (at most three per page). Documented: [R0033 contract](docs/state-contracts/R0033.md) §2. Verified by: `moon/tests/r0033-recovery.test.cjs` R33-03, case "render error" (message text "Moon row worker failed", emitted by the test double). Not verified: a real shard failure carried through the pool to a recovered worker in a browser; a per-RPC timeout still does not exist (the 240 s render deadline of ISM-MOON-004 is the bound). No status change proposed.

<a id="ism-moon-009"></a>
### ISM-MOON-009 — Lunar pool row ownership, sparse reuse and join barrier

Original audit: **R25** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **IMS / PEX / PEX** · Historical disposition: *implemented but not fully verified*

*Status carried forward from the original catalogue at `f71fef6c` (id R25); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Lunar pool row ownership, sparse reuse and join barrier
- **Sources.** `moon/src/moon-pool.mjs` ~L28-98
- **State dimensions.** `allSettled` barrier ~L59; `this.material` ≈ 3.5 MB retained per pool
- **Invalid, duplicate, stale or concurrent risks.** barrier traced, no defect
- **Status evidence.** D: comments only · I: as original catalogue · V: `moon/tests/pool.test.cjs`
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** `moon/tests/pool.test.cjs`
- **Tests.** `moon/tests/pool.test.cjs`
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R25 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/moon/src/moon-pool.mjs#L29-L99); carried forward for reference, not re-derived):
  - States: creating all shards; ready; rendering ranges; canceling all; joining; cached physical scene; failed/disposed by owner
  - Transitions: create boots all shards; any boot failure disposes all; blob URL revoked in finally.; render builds exact scene key and allows sparse lighting reuse only same accepted key.; four disjoint row jobs run; one failure cancels siblings; allSettled barrier finishes before reuse.; join validates each row identity/range/shape/finiteness then assembles once and applies filter after join to avoid shard seams.; cancel increments serial and cancels all; failed/canceled work clears light reuse key.
  - Invariants: No overlapping row writers and no read of unfinished shards.; Canceled old results cannot become a new material/light cache.; Full arrays validated even when sparse mask would ignore entries.
  - Recovery: Errors cancel siblings and await settlement; top worker/host deadline provides final termination if a shard is silent. Worker realm termination owns nested worker resources.
  - Original evidence: tests/real-sky/moon-worker-fixture.test.mjs related integration; no full terrain/pool execution performed in this lane
  - Original remaining risk: Profile fingerprint await occurs after local cancellation check; outer worker token still rejects obsolete publication. No stale rendered result proved. Native nested-worker termination must be platform-verified if relied on for resource accounting.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: already covered ([R0038 contract](docs/state-contracts/R0038.md) §3, row MOON-009). Verified by: `moon/tests/pool.test.cjs` 12/12 ("row-parallel work rejects a late result after cancellation", "a failed row cancels its sibling before waiting for the joined result", "a fourth missing, foreign or corrupted row cannot be published", "four-owner failure cancels all siblings and partial boot disposes every worker"). Mutants killed: a late result joining after cancellation, a failed row not cancelling its siblings (non-termination). **Surviving mutant:** the `physicalIdentity` equality clause of the join guard removed alone is not detected (overlapping clauses; cause not isolated). Proposed status (effective on acceptance): V PEX (unchanged).
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V PEX, unchanged (the census proposal equals the baseline; F-5); no cell edited.

<a id="ism-moon-010"></a>
### ISM-MOON-010 — Lunar engine exclusive execution, asset admission and caches

Original audit: **R26** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **IMS / PEX / EEV** · Historical disposition: *implemented but not fully verified*

*Status carried forward from the original catalogue at `f71fef6c` (id R26); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Lunar engine exclusive execution, asset admission and caches
- **Sources.** `moon/src/moon-engine.mjs` ~L19-52, ~L63-131
- **State dimensions.** `active` guard; camera/lighting caches
- **Invalid, duplicate, stale or concurrent risks.** qualification SD-F02 (stale `cameraKey` after allocation refusal) unreachable while engine errors are terminal
- **Status evidence.** D: comments only · I: as original catalogue · V: `moon/tests/kernel.test.cjs`, `quality.test.cjs`
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** `moon/tests/kernel.test.cjs`, `quality.test.cjs`
- **Tests.** `moon/tests/kernel.test.cjs`, `quality.test.cjs`
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R26 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/moon/src/moon-engine.mjs#L19-L73); carried forward for reference, not re-derived):
  - States: validating assets; engine ready; camera preparation; lighting; result validation; complete/cache valid; canceled/error; native scene refusal / instance recovery unproven
  - Transitions: create verifies manifest/WASM ABI/compressed and raw hashes, size/decompression bounds, then initializes private terrain.; render rejects reentry; clones/validates right-handed orthonormal physical scene.; On a camera miss, successful begin_scene clears the camera key until the full camera pass completes. A begin_scene refusal throws before that key is cleared; failed allocation can already have mutated native state.; lighting key uses full accepted scene; sparse reuse only matching key; final key set after loop and cancel checks.; step checks cancel and yields after8ms work opportunity; catch clears lightKey; finally always releases active.
  - Invariants: One active render mutates engine memory.; After successful begin_scene, a partial camera pass cannot be reused; a completed camera after ordinary lighting cancellation retains its geometry. This does not establish reuse after native allocation or other scene-admission refusal.; Canceled/failed lighting cannot be reused as accepted illumination.; Asset bytes, decoded shape and all physical scene fields are admitted before work.
  - Recovery: Ordinary cancellation releases active and invalidates incomplete lighting; camera reuse remains subject to successful scene initialization and its exact key. Native frame-allocation refusal can leave changed kernel state and a stale cameraKey, so arbitrary same-instance error recovery is not established. The shipped non-AbortError path makes the row bridge failure sticky and closes the current worker; new-worker/new-instance recovery is the supported boundary. No public dispose exists for a standalone engine; its owner must retire the realm/resource after such refusal. See R37 and SD-F02.
  - Original evidence: tests/real-sky/moon_runtime_identity_test.py; tests/real-sky/moon_build_guard_test.py:96–103 asset drift guards; full actual WASM/terrain validation not run here
  - Original remaining risk: 8ms checks are cooperative scheduling opportunities, not guaranteed frame timing. Native resource exhaustion, decompression peak memory and platform WASM behavior unverified. Failed-growth-then-reuse behavior is a static contract hazard, not a reproduced native publication defect. Standalone recovery after refusal needs a separate explicit requirement and bounded verification.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: explicit contract and verification added ([R0038 contract](docs/state-contracts/R0038.md) §4). The reentry guard and the release in `finally` were the untested part of the machine. `moon/tests/engine-exclusivity.test.cjs` 3/3: a second concurrent `render` rejects with `One owned Moon computation at a time`, the first completes with an unchanged result, a render after settlement and after a cancellation succeeds and leaves `active` false; removing the guard or removing the release fails the same discriminator. Existing: `kernel.test.cjs` 20/20 (asset and WASM corruption refused; "real assets decode, actual terrain renders and cancels"). **Unverified (independent review):** removing `this.lightKey=null` from the engine's `catch` survives the whole Moon suite (188 tests); the pool case "interrupted real camera and lighting work cannot contaminate resumed or reassigned rows" does not kill it, so "cancelled lighting is not reused" is not credited. SD-F02 (stale `cameraKey` after an allocation refusal) stays a documented hazard, unreachable while engine errors are terminal; R0033 recovery starts a new worker and must keep doing so. Proposed status (effective on acceptance): V EEV, scoped to the exclusivity guard and its release (not the `lightKey` invalidation); D and I unchanged.
- **R0038 follow-up to F-12 (issue 105), branch `claude/r0038-f1-f12-test-followups-20261123` (pull request 152; test-only; independently reviewed, confirmed; delivery recorded in [R0038 contract](docs/state-contracts/R0038.md) §12).** Owner decision 2026-11-23: a separately scoped test-only follow-up. Documented: [R0038 contract](docs/state-contracts/R0038.md) §11. Added: `tests/r0038-f12-moon-lightkey-reset.test.cjs` (registered in `nativeTestGlob`, 4/4). With the real kernel and assets, a sparse lighting refinement (`lightingMask`) of an accepted scene is admitted; after a render of that scene is cancelled part-way through its lighting rows, or fails there with an ordinary error, or a sparse pass is cancelled, the same refinement is refused (`Sparse source refinement requires the same admitted physical scene`), and a completed full render re-admits it with the baseline bytes. Subjects: the worker source that `index.html` installs (required to equal `moon/moon-worker.js` and the literal in `moon/moon-host.js`) and the authored `moon/src` units. Mutation (disposable copy): removing `this.lightKey=null` from the engine `catch` fails this file whether the authored unit, the shipped copies or both are edited. With only `moon/src/moon-engine.mjs` edited, the registered `moon-tests-cjs` (191/191), `real-sky-mjs` (380/380), the three Moon build and identity Python commands and the 34 R0033 and Moon cases of `nativeTestGlob` all pass. With the shipped copies also edited, the only other failures are source-identity checks (2 in `moon-tests-cjs`, 14 in the R0033 files: `Moon worker source identity` / `source identity mismatch`), not a behavioural assertion. `tools/build_native.py` refuses to regenerate from an edited engine unit (`Initial receiver source drift`), so no regenerated mutant exists. Limits: the reset is observed only through the sparse-admission guard; failures are injected through the cancellation callback, so a kernel refusal (`Moon scene refused`, `Moon source refused`, unresolved contour) is not produced; `MoonPool`'s own `lightKey` resets are not covered; 32 px scene in Node, no browser, no pixels judged. No status change is proposed here: "cancelled or failed lighting is not reused as accepted illumination" now has a registered test at engine level only.
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V **EEV** (was PEX), as proposed, scoped to the exclusivity guard and its release. The F-12 follow-up (row above) is recorded as evidence for the engine-level `this.lightKey=null` reset, observed only through the sparse-admission guard; the EEV scope is not widened here, because the `MoonPool` resets are not covered, kernel refusals are not produced and pull request 152 was not merged when this was written. SD-F02 (stale `cameraKey`) stays a residual. This supersedes the audit-baseline V reading in `Status evidence.` and `Accepted evidence.` above, which are kept as written.

<a id="ism-moon-011"></a>
### ISM-MOON-011 — Lunar cooperative MessageChannel yield

Original audit: **R27** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **IMS / IMS / PEX** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id R27); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Lunar cooperative MessageChannel yield
- **Sources.** `moon/src/moon-engine.mjs` ~L57-62
- **State dimensions.** one module channel, FIFO
- **Invalid, duplicate, stale or concurrent risks.** worker termination abandons continuations (benign)
- **Status evidence.** D: comments only · I: as original catalogue · V: no focused test (indirect only)
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** no focused test (indirect only)
- **Tests.** no focused test (indirect only)
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R27 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/moon/src/moon-engine.mjs#L57-L62); carried forward for reference, not re-derived):
  - States: empty/unreferenced; resolver queued/port referenced; message dequeues resolver; empty again
  - Transitions: pause pushes resolver, refs port where supported, posts message.; message handler shifts exactly one resolver, resolves it, unrefs when queue empty.; engine cancellation checked at surrounding step boundaries; yielding itself only schedules continuation.
  - Invariants: A posted wakeup corresponds to one queued continuation.; Pending continuation keeps Node-style port alive; empty queue does not keep process alive.
  - Recovery: No explicit queue cancellation; already posted turn resolves then engine observes cancel. Worker termination releases ports/continuations.
  - Original evidence: indirect engine use; no focused channel wakeup/termination test observed in supplied native suites
  - Original remaining risk: Scheduler guarantees are environment-dependent. A destroyed worker abandons pending promises intentionally with its realm; standalone external callers would need disposal semantics.
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: retain implicit ([R0038 contract](docs/state-contracts/R0038.md) §3, F-9). Scheduling only; cancellation is checked at step boundaries. A probe (not committed) counted the yield channel in real renders: 3, 27 and 95 `MessageChannel` wake-ups for 32, 128 and 256 px scenes, and a cancellation observed at a yield boundary raised `AbortError`; `kernel.test.cjs` "real assets decode, actual terrain renders and cancels" and `pool.test.cjs` therefore exercise it indirectly. No focused assertion exists. Trigger: use outside a worker realm, or a change of the yield mechanism. Proposed status (effective on acceptance): V PEX (indirect exercise only).
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V **PEX** (was IMS), as proposed, for indirect exercise only: `kernel.test.cjs` and `pool.test.cjs` complete real renders that pass through the yield (a lost wake-up would hang them); no focused assertion, and the wake-up count probe is not committed. An independent reviewer's mutant that drops `wake()` is a timeout kill, but a mutant that replaces the task yield with a microtask survives `kernel` and `pool` (32/32): that the yield is a task, which keeps cancellation and messages serviceable, is not verified. This supersedes the audit-baseline V reading in `Status evidence.` and `Accepted evidence.` above, which are kept as written.

<a id="ism-moon-012"></a>
### ISM-MOON-012 — Lunar adaptive refinement and final quality admission

Original audit: **R28** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **IMS / EEV / PEX** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Finite refinement policy and final admission.
- **Sources.** `moon/src/moon-quality.mjs` ~L9-45; host gate `moon-native.mjs` ~L222
- **State dimensions.** quality status incl. `limit-reached`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | refinement | — | adaptive steps until empirical admission |
  | `limit-reached` | — | labelled; host treats as `failed` (terminal, ~L222) |

- **Guards.** `empirical-adaptive`
- **Actors and ownership.** worker, host
- **Effects.** accepted quality
- **Invariants.** labelled outcomes
- **Failure and recovery.** `limit-reached` treated as `failed` (terminal)
- **Invalid, duplicate, stale or concurrent risks.** near-continuous refinement at 1× (model estimate, PRA-F-26)
- **Status evidence.** D: comments · I: explicit finite policy · V: unit
- **Work orders.** none
- **Accepted evidence.** `moon/tests/quality.test.cjs` (31 s case passed)
- **Tests.** `moon/tests/quality.test.cjs`
- **Original catalogue contract** ([R28 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/moon/src/moon-quality.mjs#L27-L46); carried forward for reference, not re-derived):
  - States: 64-node first result; preview emitted; 256/1024/4096/8192 refinements; converged empirical-adaptive; limit-reached
  - Transitions: successive render calls compare accepted outputs and focus next mask on unresolved/ambiguous receivers.; first result emits preview without large internal convergence fields; response surfaces retained for host.; ambiguous early receiver path requires further work; after minimum stages projected code difference<=.5 can terminate; no active comparison receivers can terminate.; final nonconvergence labelled limit-reached; native host rejects it as final refined success.
  - Invariants: Empirical convergence is explicitly labelled, not mathematical accuracy certification.; Preview does not claim final quality.; Canceled request serial prevents any stage publication.
  - Recovery: Engine cancel propagates through render awaits; exhaustion explicit. Host may retain earlier current accepted surface while reporting refinement unavailable.
  - Original evidence: tests/real-sky/moon-worker-fixture.test.mjs integration surface; tests/real-sky/moon_continuity_observer_test.py observer is not numerical oracle
  - Original remaining risk: Convergence masks/error estimator and exact quality policy were read, not empirically revalidated against full scientific assets. Existing mocks cannot certify lunar radiometry.
- **Findings.** [PRA-F-26](docs/audit/post-rlgwo/FINDINGS.md#pra-f-26)
- **R0033 measurement row (issue 100; merged as pull request 147, main `a589cdf6`; measured, not changed).** Added 2026-11-23 as a cross-reference, because this entry had no R0033 row. Enforced, first slice (pull request 139): a result whose quality status is not `empirical-adaptive` (including `limit-reached`) is failure class `contract`, which is never retried automatically ([R0033 contract](docs/state-contracts/R0033.md) §2; `moon/tests/r0033-recovery.test.cjs` R33-03, case "quality criterion"). Measured, M5 record (contract §13.2, row R33-19; 30 minutes per cell at 1×, Chromium and Firefox, DPR 1 to 3): 31 refinement jobs, re-request interval 60.0 s, job duration median 4.3–5.0 s (Chromium) and 12.2–13.5 s (Firefox), worker busy fraction 0.074–0.084 and 0.210–0.227. That is the measured counterpart of the model estimate "near-continuous refinement at 1×" (PRA-F-26) for this scene. Limits: one scene and site; job timing from a 4 Hz sampler (±250 ms). Owner decision DG-4: no budget, no product change. The refinement policy and the convergence criterion were not examined by R0033. No status change proposed.

<a id="ism-moon-013"></a>
### ISM-MOON-013 — Lunar detail adoption, projection cache and DOM visibility owner

Original audit: **R29** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **PEX / HRS / EEV** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Device-resolution lunar foreground.
- **Sources.** `moon/src/moon-detail.mjs` ~L43-141 (pinned); handle `moon/src/moon-native.mjs` ~L245
- **State dimensions.** one `projected` entry, one `prepared` per frame, `last` frame/key/cloud; handle {live, retired}
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `adopt` | handle not retired | detail adopted |
  | handle retired | — | `adopt` refused; `available` false; `dispose` idempotent |

- **Guards.** handle refuses `adopt` after retirement
- **Actors and ownership.** host
- **Effects.** detail canvas
- **Invariants.** an old dispose never touches a successor
- **Failure and recovery.** `compose` can throw (`Moon detail viewport budget`, `Unsupported lunar cloud filter`) into the sky compositor
- **Status evidence.** D: comments + R0021 10.11 · I: RF01 handle fixed · V: lifetime by tests + native + review; cache protocol unit only
- **Work orders.** R0021 (runtime-owned handle)
- **Accepted evidence.** native-instance-retirement ES21-07; `tests/real-sky/moon-projection-cache.test.mjs`; R0021 native cells
- **Tests.** `moon/tests/native-instance-retirement.test.cjs`
- **Original catalogue contract** ([R29 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/moon/src/moon-detail.mjs#L43-L140); carried forward for reference, not re-derived):
  - States: no surface; admitted but not visible; geometry available; projected/material cached; prepared atmospheric join; visible under preview/refined; cleared; disposed
  - Transitions: adopt resets caches, builds validated prefix tables and optional calendar table; failure clears and nulls all.; geometry requires current admitted runtime surface, moon-ready/mask visibility, valid no-shear transforms and bounded pixel area.; compose locates current sky owner, shares cloud capture exactly once, uses full input key for prepared output and narrower geometry/table pointers for projected material.; exact unchanged frame/key/cloud skips; new atmospheric frame recomputes join while reusing only geometry samples.; preview final currentness fence before pixels/style; clear hides/clears output but retains admitted surface tables; dispose removes canvas and tables.
  - Invariants: Source physical identity and actual table pointers distinguish materials with identical labels.; Projection cache cannot freeze sky/exposure/opacity/cloud changes.; Detail visibility requires current accepted surface and correct sky owner.; Disposed object cannot compose; however adopt has no disposed guard, magnifying RF01 owner mismatch.
  - Recovery: Clear is reversible with retained surface; invalid adopt revokes entirely; dispose intended terminal. New runtime must receive a live captured detail owner, not dynamically disposed replacement.
  - Original evidence: tests/real-sky/moon-projection-cache.test.mjs:35–77 exact old/new output, stale, invalid adoption, disposal, staged preview control; evidence/probes/rendering/protocol-probes.mjs runtimeReplacement
  - Original remaining risk: No actual native DPR/transforms/timing/pixels asserted. Source counterexample concerns wrapper reinstallation; ordinary clear/adopt and worker retry tests remain positive.
- **R0041 presenter row (issue 143), branch `claude/r0041-moon-presence-phase-direction-20261116` (not merged; merged-main candidate; product tree of `a2c22a35` plus the preview-clear correction (`ae7e4e2f`, merged `3c93b5b6`); independently reviewed by separate model contexts; no production merge authorised; recorded 2026-11-23; dated note, 2026-11-24: conditional merge authority given, issue 143 comment 7120434469; not merged at the time of writing; not accepted).** The runtime-owned detail handle (`moon/src/moon-native.mjs` L400) is the single presenter of the device-resolution disc: its `compose` first calls `presentForCompose` (L252-255), which runs the ordinary `poll` when nothing is presentable and the document is visible, so a sky frame composed after a withdrawal or a resume carries the current successor; it does nothing in a steady presented state and nothing while hidden. `moon-detail.mjs` stays byte-identical (pinned). Every other writer of Moon visibility is listed in `tests/r0041-presenter-census.test.cjs` (R41-CENSUS, 2 cases); no writer was added. Documented: [R0041 contract](docs/state-contracts/R0041.md) §1.2, §1.5. Verified (VM): R41-RES-1..5, R41-CENSUS. No status change proposed.
- **R0041 preview-clear row (issue 143), same branch (not merged; owner-authorised bounded correction; independently reviewed: confirmed with required corrections, applied; dated note, 2026-11-24; not accepted).** The handle gains `clearFor(owner)`; `clear()` is unchanged and `moon-detail.mjs` stays byte-identical. Transition changed: preview `clear(reason)` (not awaiting input) → detail withdrawn only if it is not visible or its `skyOwner` is `atmospheric-preview` (`SalahMoonDetail.clearFor`); a visible refined-sky disc is left to its owners (refined host currentness fences, Moon runtime `fallback`). Unchanged: awaiting-input entry and re-entry (full withdrawal), refined host clear, runtime fallback. Documented: [R0041](docs/state-contracts/R0041.md) §11.15. Enforced: `moon/src/moon-native.mjs` handle `clearFor`, `real-sky/native-preview-host.mjs` `clear`. Verified: VM `tests/r0041-preview-clear.test.cjs` R41-PC-1..5, presenter census; native Chromium (ratio 1 and 2, both motions) and Firefox (ratio 1, full motion) 0 of 36 clears followed by an absent frame (Chromium ratio 2 full: 0 of 72; before 50 of 72, main 48 of 72); further cells: R0041 §11.16. Not verified: Safari; independent reproduction of the native ratio 2 headline. Proposed pending acceptance; no status change proposed (the status cells and counts above are unchanged).

<a id="ism-moon-014"></a>
### ISM-MOON-014 — Admitted initial lunar receiver and canonical render closure

Original audit: **R30** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **IMS / PEX / PEX** · Historical disposition: *implemented but not fully verified*

*Status carried forward from the original catalogue at `f71fef6c` (id R30); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Admitted initial lunar receiver and canonical render closure
- **Sources.** `moon/src/moon-initial.mjs` ~L9-69; `moon-initial-compact.mjs`; boot `tools/build_moon.py` ~L118
- **State dimensions.** `SalahMoonInitial` | undefined on decode failure
- **Invalid, duplicate, stale or concurrent risks.** decode failure makes the head compose throw, so the whole first paint records an error (PRA-F-13)
- **Status evidence.** D: comments only · I: as original catalogue · V: `moon/tests/initial.test.cjs`, `compact-codec.test.cjs`
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** `moon/tests/initial.test.cjs`, `compact-codec.test.cjs`
- **Tests.** `moon/tests/initial.test.cjs`, `compact-codec.test.cjs`
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R30 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/moon/src/moon-initial.mjs#L9-L74); carried forward for reference, not re-derived):
  - States: compressed input untrusted; exact decoded identity admitted; immutable receiver ready; canonical per-phase result
  - Transitions: compact decoder enforces compressed byte/hash/schema/packing/Huffman/Paeth bounds and final decoded hash.; createInitialMoon copies validates bounded arrays/records; exposes frozen identity plus render function.; render permits canonical fixed view/profile/calendar; computes current sun/earth illumination and new output arrays every call.; synchronous consume callback borrows tables without retaining duplicate data.
  - Invariants: Initial resource reuse does not reuse old physical phase or change runtime authority.; Reference/custom geometry cannot be silently served by canonical approximation.; No unbounded per-phase cache.
  - Recovery: Any malformed data fails admission; owner records initialError and uses later valid availability. Closure lifetime follows document/initial renderer; no async partial publication.
  - Original evidence: tests/real-sky/initial_source_association_test.py; tests/real-sky/native-first-paint.test.mjs; tests/real-sky/moon_build_guard_test.py:96
  - Original remaining risk: Declared receiver tier is an approximation, not full terrain certification. No large scientific source files or native visual first-paint run available.
- **Findings.** [PRA-F-13](docs/audit/post-rlgwo/FINDINGS.md#pra-f-13)
- **R0033 initial-tier failure row (issue 100; merged as pull request 139, main `a196351b`; independently reviewed; final acceptance pending with the owner).** Added 2026-11-23 as a cross-reference, because this entry had no R0033 row. `moon/src/moon-initial.mjs` is unchanged by R0033. Consequence handled on the host: a missing receiver or a recorded `SalahMoonInitialError` (decode failure) makes the initial-tier eligibility `permanent`, never re-attempted, while a render throw is re-attempted within the bounds of [ISM-MOON-005](#ism-moon-005). Documented: [R0033 contract](docs/state-contracts/R0033.md) §3. Verified by: `moon/tests/r0033-recovery.test.cjs` R33-10 ("a decode failure (SalahMoonInitialError) is permanent and never re-attempted") and R33-11. Unchanged and not addressed by R0033: a decode failure still makes the night head compose throw (the risk listed above). The receiver's own admission and render closure were not re-derived. No status change proposed.
- **R0041 row (issue 143), branch `claude/r0041-moon-presence-phase-direction-20261116` (not merged; merged-main candidate; product tree of `a2c22a35` plus the preview-clear correction (`ae7e4e2f`, merged `3c93b5b6`); independently reviewed by separate model contexts; no production merge authorised; recorded 2026-11-23; dated note, 2026-11-24: conditional merge authority given, issue 143 comment 7120434469; not merged at the time of writing; not accepted).** The receiver is unchanged. The phase disc (`moon/src/moon-phase-disc.mjs`) is a sibling producer for the same slot: it applies the receiver's operator (canonical camera, 16-sample finite Sun, the same reflectance law and display mapping) to a uniform sphere, shares only pure V5 helpers, reads no receiver bytes and keeps no state. Selection between the two is ISM-MOON-021. Documented: [R0041 contract](docs/state-contracts/R0041.md) §6.1. Verified (VM): R41-PD-SRC, -ALB, -LAW, -GEO, -OPQ. No status change proposed.

<a id="ism-moon-015"></a>
### ISM-MOON-015 — Lunar C/WASM retained kernel state, frame arena and source witness

Original audit: **R37** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **IMS / IMS / PEX** · Historical disposition: *implemented but not fully verified*

*Status carried forward from the original catalogue at `f71fef6c` (id R37); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Lunar C/WASM retained kernel state, frame arena and source witness
- **Sources.** `moon/src/moon_kernel.c` ~L19-28, ~L77-96, ~L198-318
- **State dimensions.** four shard instances per worker, each ≤ 512 MiB ceiling, non-shrinking
- **Invalid, duplicate, stale or concurrent risks.** no native memory census (PRA-F-26)
- **Status evidence.** D: comments only · I: as original catalogue · V: `moon/tests/kernel.test.cjs`; no native memory census
- **Work orders.** none (files unchanged f71fef6c → 363c3e53)
- **Accepted evidence.** `moon/tests/kernel.test.cjs`; no native memory census
- **Tests.** `moon/tests/kernel.test.cjs`; no native memory census
- **Unknowns.** not re-proved in this audit
- **Original catalogue contract** ([R37 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/moon/src/moon_kernel.c#L19-L34); carried forward for reference, not re-derived):
  - States: empty arena; one-shot assets initialized; fixed pointers allocated; frame arena first allocated; frame capacity reused; larger frame rewinds to frame_mark; camera receivers initialized; lighting/refinement in place; instance terminated
  - Transitions: WASM space16-byte aligns, checks overflow and512MiB ceiling, grows memory or returnsnull.; init_assets validates dimensions/heights and allocates persistent min/max pyramids/LUT once; JS then allocates scene argument and mask buffers before first begin_scene.; first growing frame marks heap_end; later larger frame resets heap_end to that mark and replaces pixel arena; smaller frames keep high-water capacity but zero active scene receivers/counters.; camera_rows writes admitted disjoint range; set_lights changes source/quadrature while retaining completed camera receivers.; lighting sparse mask preserves unselected channels only under JS exact lightKey; blocker_t reset per receiver and source; reuse counts a blocker only after testing actual new-ray point strictly inside terrain, never infers clearance.
  - Invariants: All fixed buffers must precede first frame_mark; no later external alloc_buffer custody may live across frame growth. Shipped JS caller respects this order.; One WASM instance has one mutable scene; JS active gate and pool per-instance row ownership enforce exclusivity.; Arena count bounded by maximum accepted scene768 and allocator ceiling, but memory pages/high-water capacity do not shrink with smaller scene.; Blocker witness cannot carry unchecked authority to another receiver/source.
  - Recovery: Allocation/scene refusal returns0 and engine throws; host worker failure closes realm, making native recovery a new instance. No general C reset/free for asset lifetime; native non-WASM branch frees old pixels on growth only. Standalone reuse after failed allocation or repeated init_assets is not supported by inspected native callers.
  - Original evidence: no C/WASM build or execution claimed in this lane; large terrain inputs unavailable; tests/real-sky/moon_build_guard_test.py includes pinned WASM/asset drift guards, not frame-arena runtime verification
  - Original remaining risk: Each of four instances may retain its maximum allocated pages; ceiling is per instance, not a pooled browser budget. Native peak memory/pressure unmeasured. Direct calls to init_assets/alloc_buffer after frame_mark or engine reuse after failed frame growth require explicit contract/tests before being supported.
- **Findings.** [PRA-F-26](docs/audit/post-rlgwo/FINDINGS.md#pra-f-26)
- **R0038 census (issue 105), branch `claude/r0038-verification-census-20261115` (merged as pull request 141, main `47608f15`; independently reviewed; final acceptance pending with the owner, [R0038 contract](docs/state-contracts/R0038.md) §12).** Decision: retain implicit here ([R0038 contract](docs/state-contracts/R0038.md) §3). `kernel.test.cjs` 20/20 covers the WASM checksum and corrupted-asset refusal; no memory census exists, and the measurement is R0033's (its M5 record is not produced). Bound: at most 512 MiB per instance, non-shrinking. Trigger: R0033's measurement exceeding its budget, or same-instance reuse after a failed growth. Proposed status (effective on acceptance): V PEX (unchanged).
  - Status at the R0038 closure reconciliation (2026-11-23; documentation only; census evidence merged as pull request 141; applied on the owner's acceptance of the status change cited under Current counts; final acceptance of R0038 is the owner's and is pending, [R0038 contract](docs/state-contracts/R0038.md) §12): V PEX, unchanged (the census proposal equals the baseline); no cell edited.
- **R0033 measurement row (issue 100; merged as pull request 147, main `a589cdf6`; measured, not changed).** Added 2026-11-23 as a cross-reference, because this entry had no R0033 row. M5 record ([R0033 contract](docs/state-contracts/R0033.md) §13.2, row R33-19): the summed shard WASM memory reported by the worker is 653,262,848 B in every cell (Chromium and Firefox, DPR 1, 2 and 3), equal to the R0017 reference figure. Limits: a sum over the four shards as the worker reports it; no per-shard split and no process memory; one scene. Owner decision DG-4 sets no budget, so the R0038 reconsideration trigger "R0033's measurement exceeding its budget" has no budget to compare against; the other trigger (same-instance reuse after a failed growth) is not touched by R0033. The kernel state and frame arena were not examined. No status change proposed.

<a id="ism-moon-016"></a>
### ISM-MOON-016 — Moon wrapper admission, construction unwind and replay refusal

Original audit: **new (NEW-E-01; carries the RF01 resolution)** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **EIV / HRS / HRS** · Historical disposition: *new*

- **Scope and decision.** Whether a host wrapper evaluation may construct a runtime, and what remains after construction throws.
- **Sources.** `moon/src/moon-install-guard.mjs` ~L6; `moon/src/moon-native.mjs` ~L8, ~L245, try/registration/catch ~L246-300 (slot clear L298)
- **State dimensions.** no runtime → constructing → registered → disposed; construction-failed → cleaned (slot null); replay-refused
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | wrapper eval | slot empty or disposed | construct |
  | wrapper eval | live runtime | throw before any unit runs |
  | throw inside try | — | clear interval/rAF/listener, close worker, release detail if held, clear slot only if still registered, rethrow |

- **Guards.** install guard
- **Actors and ownership.** generated host wrapper
- **Effects.** global slot
- **Invariants.** at most one live runtime/detail pair
- **Failure and recovery.** rethrow skips `SalahMoonHead` and `SalahPrepareFirstPaint` and makes the refinement tail throw (PRA-F-13)
- **Invalid, duplicate, stale or concurrent risks.** empty Moon slot after construction failure (PRA-F-13)
- **Status evidence.** D: R0021 ES21-04..07 · I: RF01 fixed by refusal policy (not safe replacement) · V: native candidate PASS / control FAIL + mutants + review
- **Work orders.** R0021 (issue 33; 33e323c1, dcc8206b, de68e848, 145b7ba9; merge 65f7c75a into the R0021 line)
- **Accepted evidence.** native-instance-retirement (12 cases, re-run by lane E); mutants m9/m20 killed; native `moon-replay`/`moon-construction` cells Chromium + Firefox; delta review G
- **Tests.** `moon/tests/native-instance-retirement.test.cjs`
- **Observed facts.** integrator read L294-300
- **Unknowns.** a natural (non-injected) construction failure
- **Findings.** [PRA-F-13](docs/audit/post-rlgwo/FINDINGS.md#pra-f-13)
- **R0033 rows (issue 100), branch `claude/r0033-moon-recovery-20261115` (merged as pull request 139, main `a196351b`; independently reviewed; final acceptance pending with the owner, [R0033 contract](docs/state-contracts/R0033.md) §15).** Documented: [R0033 contract](docs/state-contracts/R0033.md) §4. Enforced: construction unwind unchanged (ES21-02/04/05/07 GREEN); the generated wrapper (tools/build_moon.py) records `SalahMoonConstructionError`, installs the head with no initial receiver (DG-1 = B: no Moon that vanishes), prepares the sky first paint, then rethrows; the refinement tail is an optional call (no TypeError on an empty slot), a source-identity mismatch on a live runtime still throws. Verified by: `moon/tests/r0033-recovery.test.cjs` R33-13 (two cases), R33-14; mutant (unguarded tail) killed; native cell `construction`. Unresolved: no natural construction trigger is known (census in the contract §4). Proposed status (effective on acceptance): codes unchanged (EIV / HRS / HRS); consequence row added.
  - Status at the R0033 closure (2026-11-23; documentation only; applied on the owner's final qualified acceptance of 2026-11-23 and the R0033 final certificate, issue 100 comment 7119252340, [R0033 contract](docs/state-contracts/R0033.md) §15.6): codes unchanged (EIV / HRS / HRS), as proposed; the consequence row above stands. This supersedes the audit-baseline readings in `Status evidence.` and `Accepted evidence.` above, and the "final acceptance pending" wording of the R0033 rows, which are kept as written.

<a id="ism-moon-017"></a>
### ISM-MOON-017 — Native Moon reveal gate (`moon-ready` / `mask-on`)

Original audit: **new (NEW-E-02)** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *new*

- **Scope and decision.** Whether the Moon disc is visible.
- **Sources.** `src/native/index.html` `updateSkySurface` L2236-2241; CSS ~L178, ~L185
- **State dimensions.** hidden (no runtime / no presentation / no scene) ↔ revealed
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `updateSkySurface` | `SalahMoonRuntime.surface()` non-null, `.mphoto` href, scene key | `moon-ready`; mask also needs `_skyMoonPresence>0` |

- **Guards.** as tabled
- **Actors and ownership.** `paint`, `beginSkyScene`
- **Effects.** disc visibility
- **Invariants.** legacy decode is never terrain readiness
- **Failure and recovery.** no runtime → no disc on any tree (AGENTS forbidden "empty moon slot", PRA-F-13)
- **Invalid, duplicate, stale or concurrent risks.** gate D depends on the initial V5 tier always presenting
- **Status evidence.** D: comments + R0021 §F · I: explicit · V: native for the injected failure
- **Work orders.** R0021 (recorded)
- **Accepted evidence.** R0021 native `moon-construction` cells
- **Tests.** R0021 native cells
- **Observed facts.** integrator read L2236-2241
- **Findings.** [PRA-F-13](docs/audit/post-rlgwo/FINDINGS.md#pra-f-13)
- **R0033 rows (issue 100), branch `claude/r0033-moon-recovery-20261115` (merged as pull request 139, main `a196351b`; independently reviewed; final acceptance pending with the owner, [R0033 contract](docs/state-contracts/R0033.md) §15).** Documented: [R0033 contract](docs/state-contracts/R0033.md) §4, DESIGN "Neutral initial reveal". Enforced: slot states `presented(initial|preview|refined)` / `withheld(day|scene pending|no current presentation)` / `unavailable(runtime absent)` under DG-1 = B; `updateSkySurface` unchanged; the no-timetable path repaints its lunar light when its own request adopts, and the sky commit waits for a frame whose light decision still holds (disc and moonlight appear together). Verified by: `tests/r0033-lunar-surface-gate.test.cjs` commit and no-timetable coherence cases (two mutants killed) and native `startup`/`construction` frame sequences on three engines. Proposed status (effective on acceptance): D EIV / I EEV / V EEV.
  - Status at the R0033 closure (2026-11-23; documentation only; applied on the owner's final qualified acceptance of 2026-11-23 and the R0033 final certificate, issue 100 comment 7119252340, [R0033 contract](docs/state-contracts/R0033.md) §15.6): D **EIV** (was PEX), as proposed; I and V unchanged (EEV / EEV). Pixel neutrality across pull request 139 (`8990c36d` vs `a196351b`) now also covers a clear day and a cloudy night: 0 differing pixels in Chromium, Firefox and WebKit on repeat loads 1 and 2, same-tree repeats 0; first loads in a fresh browser can differ (up to about 10,700 px, load-order dependent, cause not established) and are excluded (closure-20261123, contract §15.5 and §15.7). This supersedes the audit-baseline readings in `Status evidence.` and `Accepted evidence.` above, and the "final acceptance pending" wording of the R0033 rows, which are kept as written.
- **R0041 rows (issue 143), branch `claude/r0041-moon-presence-phase-direction-20261116` (not merged; merged-main candidate; product tree of `a2c22a35` plus the preview-clear correction (`ae7e4e2f`, merged `3c93b5b6`); independently reviewed by separate model contexts; no production merge authorised; recorded 2026-11-23; dated note, 2026-11-24: conditional merge authority given, issue 143 comment 7120434469; not merged at the time of writing; not accepted).** Documented: [R0041 contract](docs/state-contracts/R0041.md) §1.2 (presenter and decode-before-swap), §6.3 (hand-over).
  - *Reveal gate.* `updateSkySurface` (`src/native/index.html` L2465-2470) is unchanged and reveals from any current runtime surface, the phase disc included.
  - *Decode-before-swap texture state.* `_moonHrefPending` (L2450; written in `SalahMoonHost.publish` L4732-4736 and `fallback` L4737-4738) holds the data URL of a texture that is being decoded before it replaces the presented `.mphoto` href. States: none (`null`) | pending(url). Transitions: `publish(canvas, sameRecord)` with `sameRecord === true`, an existing href, `moon-ready` set and `Image.prototype.decode` available → pending(url), a decode is started; decode settled (fulfilled or rejected) and the pending value is still that url → href set, `null`, `updateSkySurface()`, `noteMoonSurfaceChange()`; a newer `publish` → the pending value is replaced (deferred case) or cleared with the href set at once (every other case), so the older decode's continuation finds a different value and does nothing; `fallback()` → `null`, so a withdrawn record's texture is never applied. Guard owner: the Moon runtime passes `sameRecord` true only when the published token equals the adopted record's token (`moon/src/moon-native.mjs` `syncTexture` L57-70), that is, a re-blend of the same adopted record; a new record after expiry, withdrawal, resume or identity change is set at once. Invariant: no expired or withdrawn surface is kept on screen for a decode. Enforced: as cited. Verified (VM): `moon/tests/r0041-direction.test.cjs` R41-RET-1 (runtime side) and R41-RET-2 (host text pin). Not verified: native timing of the decode path; a rejected decode still applies the href (by design of `.catch(()=>{})`), which no test exercises.
  - No status change proposed.

<a id="ism-moon-018"></a>
### ISM-MOON-018 — Moon worker asset HTTP acquisition and browser-cache admission

Original audit: **new (NEW-E-03)** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *new*

- **Scope and decision.** Whether a cached HTTP response is used for the Moon DEM/colour assets.
- **Sources.** `moon/src/moon-worker.mjs` L6 (`fetch(url,{cache:'force-cache'})`)
- **State dimensions.** fetched-ok | HTTP error | size/truncation error
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | asset fetch | — | `cache:'force-cache'` returns any cached response, including a heuristically cached error |
  | HTTP error / size mismatch | — | `Moon asset HTTP <status>` → host `failed` (terminal, ISM-MOON-004) |

- **Guards.** `r.ok`, size
- **Actors and ownership.** worker
- **Effects.** asset bytes
- **Failure and recovery.** a heuristically cached error is returned without revalidation
- **Invalid, duplicate, stale or concurrent risks.** non-recovery even when retried (PRA-F-12)
- **Status evidence.** D: R0021 note (routed, not fixed) · I: implicit · V: native observation of the failure
- **Accepted evidence.** R0021 contract G item 4: Firefox 153 cached 404 served to every retry (cell b21), final `unavailable`
- **Tests.** R0021 b20/b21 cells
- **Hypotheses.** reload may also not recover
- **Unknowns.** Chromium behaviour; production `Cache-Control` on errors
- **Findings.** [PRA-F-12](docs/audit/post-rlgwo/FINDINGS.md#pra-f-12)
- **R0033 rows (issue 100), branch `claude/r0033-moon-recovery-20261115` (merged as pull request 139, main `a196351b`; independently reviewed; final acceptance pending with the owner, [R0033 contract](docs/state-contracts/R0033.md) §15).** Documented: [R0033 contract](docs/state-contracts/R0033.md) §2 (M1-cache, DG-3). Enforced: first boot `force-cache`; any attempt after a failure (automatic or driver) sends `cache:'no-cache'` in the boot message and `moon/src/moon-worker.mjs` reads assets with it (only `force-cache`/`no-cache` admitted). Verified by: `moon/tests/r0033-recovery.test.cjs` R33-04 (two cases; mutant killed); native cell `cached404` (Firefox b21 pattern) and healthy request accounting in the `scenes` cell. Unresolved: content-versioned URLs (DG-3 ii) deferred to the next asset change. Proposed status (effective on acceptance): D EIV / I EEV / V EEV.
  - Status at the R0033 closure (2026-11-23; documentation only; applied on the owner's final qualified acceptance of 2026-11-23 and the R0033 final certificate, issue 100 comment 7119252340, [R0033 contract](docs/state-contracts/R0033.md) §15.6): D **EIV** (was PEX), I **EEV** (was IMS), V **EEV** (was PEX), as proposed. Content-versioned URLs (DG-3 ii) stay deferred. This supersedes the audit-baseline readings in `Status evidence.` and `Accepted evidence.` above, and the "final acceptance pending" wording of the R0033 rows, which are kept as written.

<a id="ism-moon-019"></a>
### ISM-MOON-019 — Moon page-lifecycle withdrawal and worker lifetime

Original audit: **new (NEW-E-04)** · Lane papers: [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **IMS / PEX / PEX** · Historical disposition: *new*

- **Scope and decision.** Moon behaviour on visibility changes.
- **Sources.** `moon/src/moon-native.mjs` visibility ~L239, listener ~L248, `setInterval(poll,250)` ~L287
- **State dimensions.** hidden → `clear('document hidden')`; visible → `clock=null; poll()`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | document hidden | — | `clear('document hidden')`: job cancelled, `accepted` (incl. refined) dropped, head revoked |
  | visible | — | `clock=null; poll()`: initial V5 re-adopted, full adaptive render re-issued |

- **Actors and ownership.** document visibility
- **Effects.** refined surface discarded
- **Invalid, duplicate, stale or concurrent risks.** no pagehide/pageshow/freeze handler (true of the Moon runtime and the native entry; reconciled with the rest of the page in the R0041 row below, 2026-11-23); worker, four shard workers and the 4 Hz poll live for the page; each hide/show re-runs the full adaptive pipeline (PRA-F-26)
- **Status evidence.** D: comments · I: partly explicit · V: unit
- **Accepted evidence.** host.test.cjs ~L289
- **Tests.** `moon/tests/host.test.cjs`
- **Unknowns.** bfcache freeze/restore of the Moon worker
- **Findings.** [PRA-F-26](docs/audit/post-rlgwo/FINDINGS.md#pra-f-26)
- **R0033 measurement row (issue 100; merged as pull request 147, main `a589cdf6`; measured, not changed).** Added 2026-11-23, because this entry had no R0033 row. M5 record ([R0033 contract](docs/state-contracts/R0033.md) §13.2, row R33-19): after one synthesised hide/show the status is `paused` while hidden and the refined surface returns in 4.6–5.2 s (Chromium) and 12.4–12.9 s (Firefox) at DPR 1 to 3; the 4 Hz poll runs 240 times a minute. Limits: synthesised visibility; no bfcache, freeze or `pagehide` case. Unresolved visual observation (2026-11-23, not judged from a clip): when the card returns on screen `--moonbeam` was observed at 0 for about 100–150 ms. It is neither accepted nor corrected; it is routed for independent evaluation in coordination with R0041 (issue 143) and the consolidated lifecycle follow-up to R002F (issue 96; designated R002F-A2, not yet filed as an issue) (contract §15.2). No status change proposed.
  - Since-note (2026-11-23, R0033 closure): a later controlled measurement (Chromium, synthetic fixtures; public record: issue 143 comment 7117227521) found that on main the moonbeam value reads 0 for one animation frame on 5 of 6 tab returns, with the frames nearer the Moon-hidden reference on all 6. Measured, not judged and not fixed; it stays routed to R0041 (issue 143) and the consolidated lifecycle follow-up to R002F (issue 96; designated R002F-A2, not yet filed). No status change.
- **R0041 restoration rows (issue 143), branch `claude/r0041-moon-presence-phase-direction-20261116` (not merged; merged-main candidate; product tree of `a2c22a35` plus the preview-clear correction (`ae7e4e2f`, merged `3c93b5b6`); independently reviewed by separate model contexts; no production merge authorised; recorded 2026-11-23; dated note, 2026-11-24: conditional merge authority given, issue 143 comment 7120434469; not merged at the time of writing; not accepted).** Documented: [R0041 contract](docs/state-contracts/R0041.md) §1.3, §7.1, §7.5, §7.10.
  - *Hide (unchanged).* The runtime's `visibility` listener (`moon/src/moon-native.mjs` L389, registered L403) still runs `clear('document hidden')`; everything presented is withdrawn and the pre-hide surface is never retained or revealed.
  - *Restoration composition (changed).* Native `setVis` (`src/native/index.html` L4318-4319) is the one place that clears the `.c.paused` class. When it turns a paused card visible it ends with `SalahMoonRuntime?.request(); updateSkySurface()` inside a try/catch that records `moon-resume`, after the frame loop is scheduled. `request()` polls, and the runtime's own `initialPresentation` → `adopt()` fills the slot (the V5 initial tier, or the phase disc in a fault state, ISM-MOON-021) for the current capture and asks the owning sky host to compose. The runtime's listener, which runs first and still reads `paused`, keeps one animation-frame callback as a backstop (`presentForCompose`); the detail handle brings the presentation current before any host composes (ISM-MOON-013). The render-loop view of the same change is ISM-PRAY-010.
  - *Which events reach it.* `setVis` is called from document `visibilitychange` (L4320), the card's IntersectionObserver (L4321-4322) and once at boot (L4324, where the card is not paused, so nothing is composed). Reconciliation of the baseline line above: neither the Moon runtime nor the native entry registers a `pagehide`, `pageshow` or `freeze` listener, so that statement stands for this machine; it is not true of the page as a whole, because the refined-sky asset owner listens for `pagehide` and `pageshow` (`real-sky/native-assets.mjs` L70-71, ISM-SKY-030). A back/forward-cache restoration therefore reaches the Moon through the `visibilitychange` that the browser dispatches with it (observed on the real Chromium route, contract §7.5), not through a `pageshow` handler of its own.
  - *Enforced.* As cited; no line on the R0033 budget, the 0.0416-device-pixel bound or the hide withdrawal changed.
  - *Verified.* VM: R41-G8-1 and R41-G8-2 in `moon/tests/r0041-phase-disc.test.cjs` (RED on the pre-change sources), R41-RES-1..5 in `moon/tests/r0041-direction.test.cjs`. Native: the synthesised hide/show sequence in Chromium, Firefox and WebKit; a real back/forward-cache restoration (`pageshow.persisted === true`) and a real tab switch in headed Chromium, where the Moon is adopted when the restoring dispatch ends and no frame composed after the restoring event lacks it.
  - *Classification (owner, 2026-11-23).* R0041 gate G8 is PARTLY MET. Met: composition during restoration. Unmet: the first-visible-frame guarantee, because on a real Chromium back/forward-cache restoration hide-time frames are presented before any restoring listener runs. That sequence (gate G9) is recorded under ISM-SKY-030, is pre-existing on the control tree, and is routed to the consolidated lifecycle follow-up to R002F (issue 96), designated R002F-A2 (not yet filed); it is not R0041 scope and is not an accepted visual standard. No AGENTS gate D waiver is granted.
  - *Unknowns.* Firefox and WebKit real restoration routes are unverified (the available builds reload instead of restoring, so those cells are void); Safari is NOT TESTED; the IntersectionObserver route was not measured natively; the baseline unknown (freeze and restore of the Moon worker itself) is not examined by R0041; human visual evaluation is reserved to the owner.
  - Proposed status (effective on acceptance): D PEX / I PEX (unchanged) / V PEX (unchanged).

<a id="ism-moon-020"></a>
### ISM-MOON-020 — Native physical lunar-light eligibility (sky, cloud, star consumers)

Original audit: **new (NEW-E-05 + NEW-D-04)** · Lane papers: [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md), [E](docs/audit/post-rlgwo/lanes/E-moon.md) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *new*

- **Scope and decision.** Moonlight, beam, glow, star wash, cloud light and lunar optics.
- **Sources.** `src/native/index.html` `nativeLunarPresentation`/`lunarPresentation(..., _pbrFailed)` ~L2990-3003, consumers ~L3055-3203
- **State dimensions.** one eligibility object per atmosphere derivation; `surfaceFailed` × `moonUp` × `darkness` × `phaseVis`
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | atmosphere derivation | — | eligibility = ¬surfaceFailed ∧ moonUp ∧ darkness ∧ phaseVis → consumers (sky tint, beam, glow, star wash, cloud light, optics) |

- **Guards.** as listed
- **Actors and ownership.** `atmosphere`
- **Effects.** light consumers
- **Invariants.** no light without a physical Moon
- **Invalid, duplicate, stale or concurrent risks.** `surfaceFailed` comes from `_pbrFailed`, unreachable while a runtime exists, so eligibility does not consult the modern surface (PRA-F-13); a second producer (worker physical Moon) can diverge under `simMoon*` (PRA-F-31)
- **Status evidence.** D: R0022 certificate + comments · I: guards explicit, surface binding implicit · V: unit (legacy path)
- **Work orders.** R0022 (issue 34, before f71fef6c)
- **Accepted evidence.** `tests/r0022-lunar-consumers.cjs` (legacy runtime-absent VM path only); `r0022-baseline-balance` 30/37
- **Tests.** `tests/r0022-lunar-consumers.cjs`; `tests/r0033-moonlight-gate-controls.test.cjs` (R0033 single-gate controls)
- **Observed facts.** in the generated app `fail()` returns early while a runtime exists (L1898), so the `surface-unavailable` reason is unreachable (lane E)
- **Unknowns.** visible tint magnitude
- **Findings.** [PRA-F-13](docs/audit/post-rlgwo/FINDINGS.md#pra-f-13), [PRA-F-31](docs/audit/post-rlgwo/FINDINGS.md#pra-f-31)
- **R0033 moonlight-gate negative controls (issue 100), branch `claude/r0033-moonlight-gate-negative-controls-20261123` (merged as pull request 150, main `50a46a4d`; test-only; independently reviewed).** ISM-MOON-020 guards `moonUp` and `phaseVis`. Documented: [R0033 contract](docs/state-contracts/R0033.md) §11 (last item). Each single gate was already verified outside the smoke by `tests/r0022-lunar-consumers.cjs` (command `r0022-lunar-consumers-direct`, baseline `PASS_WITH_DECLARED_FAILURES (2)`, ledger R28-L15/L16), which fails when either gate alone is removed. Added: `tests/r0033-moonlight-gate-controls.test.cjs` (registered in `nativeTestGlob`, green baseline): with a presented surface, a lit Moon below the horizon (G-alt) and a near-new Moon high in the sky (G-new) each cast no moonlight, including scenes just outside each ramp's zero edge (-2.5°, fraction 0.015), with per-gate isolation preconditions, reason assertions and a positive control. It also kills a phase-threshold shift to 0.012 that `r0022-lunar-consumers-direct` and the other 65 `nativeTestGlob` files do not detect (the remaining registered commands and the browser smoke were not run against it). VM call/state evidence only, no pixels. No status change proposed.
- **R0033 rows (issue 100), branch `claude/r0033-moon-recovery-20261115` (merged as pull request 139, main `a196351b`; independently reviewed; final acceptance pending with the owner, [R0033 contract](docs/state-contracts/R0033.md) §15).** Documented: [R0033 contract](docs/state-contracts/R0033.md) §5 (M4), DESIGN "Opaque calendar disc vs atmospheric moonlight", OPTICS "Lunar light gate". Enforced: `lunarPresentation` passes `!moonSurfacePresentable()` (runtime `presentable` pure predicate, published href, established scene) instead of `_pbrFailed`; `SalahMoonHost.publish`/`fallback` mark a render on a change of that decision only; every consumer (sky lift, cloud light, local wash, beam, glow, halo, corona, paraselenae, debugOptic forces) is zero with reason `surface-unavailable` without a presented surface. Verified by: `tests/r0033-lunar-surface-gate.test.cjs` (8 cases incl. purity spy and static census), re-pointed `tests/r0022-lunar-consumers.cjs`/`tests/r0022-baseline-balance.cjs` (presented-surface stub), mutants (surface ignored, adopting getter, dirty flip omitted, commit guard removed) killed; native `scenes` and `construction` cells. Proposed status (effective on acceptance): D EIV / I EEV / V EEV.
  - Status at the R0033 closure (2026-11-23; documentation only; applied on the owner's final qualified acceptance of 2026-11-23 and the R0033 final certificate, issue 100 comment 7119252340, [R0033 contract](docs/state-contracts/R0033.md) §15.6): D **EIV** (was PEX), I **EEV** (was PEX), V **EEV** (was PEX), as proposed. Native cloudy-night evidence added at the closure audit (`cloudlight`, three engines, main `d33adfa0`): without a presented surface a Moon at +20° gives a card pixel-identical to a Moon at −20° (sky and clouds included), every lunar consumer 0 with reason `surface-unavailable`; with a surface the same scene is lit (positive control). Not raised to V EIV: that is beyond the entry's proposal. This supersedes the audit-baseline readings in `Status evidence.` and `Accepted evidence.` above, and the "final acceptance pending" wording of the R0033 rows, which are kept as written.
- **R0033 remaining rows (issue 100), branch `claude/r0033-remaining-rows-20261117` (merged as pull request 147, main `a589cdf6`; independently reviewed, contract §10 rows R33-19 and R33-20).** PRA-F-31 research record only, no code change: [R0033 contract](docs/state-contracts/R0033.md) §14 censuses the lunar-light producers (native decision, head Moon and Moon worker scene follow `simMoon*`; the refined sky and its preview follow the real ephemeris) and computes the divergence effect-free (`node tools/qa/r0033_m6_lunar_divergence.mjs`; report `docs/state-contracts/evidence/R0033/m6-lunar-divergence.json`). Unresolved by owner decision DG-5 = (a), confirmed 2026-11-22 ((b) and (c) not selected): the divergence under `simMoon*` remains and is documented in DESIGN.md "URL parameters" and AGENTS.md's Moon recipe. The affected R0007 warm-ashen record is annotated (`docs/rlgwo-execution/20261014/R0007/ANNOTATION-20261122.md`) and re-captured at a consistent instant (contract §14.5; not yet independently verified). Native runs 2026-11-22 (contract §13.2, evidence `docs/state-contracts/evidence/R0033/native-20261122/`): ISM-MOON-018 healthy-path cache observed (`secondload`: every Moon boot `force-cache`, at most 2 asset requests per load in three engines, Firefox reuse 0/0); ISM-MOON-004 file-entry recovery observed (`fileentry`: 68/68 chunks once on the automatic attempt, Chromium and Firefox); R0017 smoke CASE-22 fails because the instrument reads an off-viewport scene where M4 withholds light (instrument question routed to the owner); EF-E11 throttled durations not measurable with CDP (workers refuse it). No status change proposed.
- **R0033 reconciliation, 2026-11-23 (issue 100; [R0033 contract](docs/state-contracts/R0033.md) §15).** What changed after the row above was written, all on `main`. Smoke case 22 now reads its scene through `calendarScene` (pull request 148, main `88a6cebe`; an instrument correction, the product gate is unchanged) and passes in Chromium and Firefox; the single-gate controls are the negative-controls row above (pull request 150, main `50a46a4d`). Guards `moonUp` (zero at or below -2°) and `phaseVis` (zero at or below fraction 0.02): documented (contract §11, DESIGN, OPTICS); enforced in `nativeLunarPresentation`; verified outside the browser smoke by `tests/r0022-lunar-consumers.cjs` and `tests/r0033-moonlight-gate-controls.test.cjs` (VM computed state, edge margins 0.5° and 0.005). Not verified: the browser smoke still passes with either gate removed alone; WebKit does not reach smoke cases 21 and 22 (R002E E-05). Presence predicate `moonSurfacePresentable()` (runtime `presentable`, published `.mphoto` href, established scene key): documented, enforced and verified as in the first-slice row. EF-E11 was measured with an OS CPU cap that reaches the workers (pull request 149; see [ISM-MOON-004](#ism-moon-004)). Unresolved, not judged from a clip: `--moonbeam` observed at 0 for about 100–150 ms when the card returns on screen (see [ISM-MOON-019](#ism-moon-019)). Final acceptance is the owner's and is pending, so the status cells stay at the audit baseline and the proposals above stay proposals.
- **R0041 row (issue 143), branch `claude/r0041-moon-presence-phase-direction-20261116` (not merged; merged-main candidate; product tree of `a2c22a35` plus the preview-clear correction (`ae7e4e2f`, merged `3c93b5b6`); independently reviewed by separate model contexts; no production merge authorised; recorded 2026-11-23; dated note, 2026-11-24: conditional merge authority given, issue 143 comment 7120434469; not merged at the time of writing; not accepted).** The predicate is unchanged: `lunarPresentation` (`src/native/index.html` L3247) still passes `!moonSurfacePresentable()` to `nativeLunarPresentation` (L3236), and the surface's source is not an input. Consequence under ISM-MOON-021: a presented phase disc carries exactly the light the ephemeris rules grant at that instant (the value the refined disc would carry), and none when the Moon is new, below the horizon, in daylight or not presented. Owner decisions: 2026-11-22, physically correct moonlight is kept under a genuinely presented fallback and a renderer failure must not invent or increase illumination; the fault fallback itself is authorised (same date). This is decided, not open. Documented: [R0041 contract](docs/state-contracts/R0041.md) §7.2; AGENTS gate D fault-path clause and its forbidden-regression bullet. Enforced: as cited (no code change to the predicate). Verified (VM): R41-PD-LIGHT, R41-G1-NOLIGHT, -RULES, -NEVERMORE in `moon/tests/r0041-phase-disc.test.cjs`, with mutants killed (contract §7.9); native readings as recorded in contract §7.5 and §7.8. Limit: `tests/r0033-moonlight-gate-controls.test.cjs` stubs a refined surface and so does not exercise a presented fallback. No status change proposed.

<a id="ism-moon-021"></a>
### ISM-MOON-021 — Phase-disc fault-fallback producer and Moon-slot source selection

Original audit: **new (R0041, issue 143)** · Status D / I / V: **not counted; proposed below** · Historical disposition: *new (proposed)*

*Branch entry: `claude/r0041-moon-presence-phase-direction-20261116`, not merged, merged-main candidate; product tree of `a2c22a35` plus the preview-clear correction (`ae7e4e2f`, merged `3c93b5b6`); no production merge was authorised when recorded (dated note, 2026-11-24: conditional merge authority given, issue 143 comment 7120434469; not merged at the time of writing; not accepted). It is not included in "Current counts" until admitted on accepted evidence. Recorded 2026-11-23 from the sources cited; the obligations are in the [R0041 contract](docs/state-contracts/R0041.md) (§6, §7), which this entry links and does not restate.*

- **Scope and decision.** Which producer fills the Moon slot's provisional (initial) tier for the current scene when no V5 record is current: the admitted V5 start-up receiver (ISM-MOON-014, eligibility ISM-MOON-005) or the receiver-independent phase disc; and what the slot reports when neither may. Adoption, withdrawal and the worker tiers stay with ISM-MOON-003; lifecycle with ISM-MOON-019; light with ISM-MOON-020; construction failure with ISM-MOON-016.
- **Sources.** `moon/src/moon-phase-disc.mjs` `PHASE_DISC_MATERIAL` L12, `renderPhaseDisc` L13-44; `moon/src/moon-native.mjs` `initialRetry` L27 (read only), `faultRecord`/`presenterFault` L81-82, `adopt` L146-155, `phaseDisc` L199, `initialCause` L200-204, `phaseDiscPresentation` L205-219, `initialPresentation` L220-245, `initialEligible` L256-259, `slotReport` L459-474, `snapshot` L475; `src/native/index.html` `moonTruth` assembly L3992-4012.
- **State dimensions (independent).**
  - Producer record `phaseDisc.state`: `idle` | `presented` | `failed` | `absent`, with `cause`, `renders`, `lastMs`, `error`, `errorEpoch`. It records the producer's last outcome; it is not reset when a V5 record later replaces the disc, so it does not by itself say what is on screen.
  - `phaseDisc.cause`: `receiver-missing` | `receiver-decode-failed` | `initial-exhausted` | `initial-waiting` | `initial-throw`.
  - The accepted record's flags `initial` and `phaseDisc`, and `status.visibleSource` (`phase-disc` among the presented values): these say what is presented.
  - Presenter fault record `faultRecord {reason, epoch}`.
  - Reported slot (`slotReport`, diagnostic only; no code branches on it): `presented` | `presented-fault-fallback` | `withheld-hidden-or-paused` | `withheld-day` | `withheld-scene-pending` | `awaiting` | `information-absent` | `reference-view` | `fault` | `renderer-unavailable` | `disposed`. The R0033 amendment names the second value "presented (phase-disc fault fallback)".
  - Read only: `initialRetry` (`idle` | `waiting` | `exhausted` | `permanent`; ISM-MOON-005, R0033 M2).
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | `initialPresentation` (from `poll`, `request`, a same-identity `clear`, resume) | a V5 record is current; or the scene is not ready, not warranted (day), in the reference profile or a reference scene | nothing |
  | same | `initialCause` is null (receiver present, not permanent or exhausted, eligible now) | receiver render or head hand-off; `matches` re-read; `adopt` (kind `initial`); a presented phase disc is replaced in place |
  | same | a cause, and nothing current | `phaseDiscPresentation(s, cause)` |
  | same | a cause, and the phase disc is current | nothing (the disc stays) |
  | receiver render throws | — | R0033 M2 bookkeeping first (count, 60 s wait, `waiting` or `exhausted`); then, if nothing is presentable, the phase disc with cause `initial-throw` |
  | `phaseDiscPresentation` | `renderPhaseDisc` is not a function | `absent`; nothing drawn; reported `renderer-unavailable` |
  | same | a fault already recorded for this epoch | nothing (one attempt per epoch, never per frame; this binds faults only, see the next row) |
  | same | the record no longer matches the re-read capture (L213) | `status.initialRejected` incremented; nothing adopted; nothing is recorded for the epoch, so the disc is rendered again on the next call (the 250 ms poll) for as long as the mismatch persists |
  | same | adoption leaves nothing accepted (publication fault) | `failed` for this epoch; reported `fault` |
  | same | producer throws (unsupported scene or phase geometry) | `failed` for this epoch; reported `fault` |
  | same | otherwise | `adopt` (kind `phase-disc`), compose requested, `presented`, `renders` incremented |
  | same | the compose request (`composeAdopted`, L188-192) meets a throw from the sky host's `compose` or the preview `update` | caught inside `composeAdopted` and recorded in `status.errors` through `note` (L71); not propagated, so the disc is adopted and `presented` as in the previous row; whether it is on screen before the next successful compose is not established |
  | same | a throw reaches the producer's `catch` (L218) after `adopt` succeeded | the disc stays adopted and presented; internal state `failed` for this epoch (reported `presented` while current, L475); no further attempt this epoch |
  | worker preview or result for the current scene | ISM-MOON-003 guards | adopted in place over the provisional record |
  | hide, identity change, clock discontinuity | — | ISM-MOON-003 / ISM-MOON-019 withdrawal; nothing phase-disc-specific is retained |

- **Guards.** `renderPhaseDisc` admits only the canonical calendar scene (mode, profile, basis, distance, extent, tilt, Earth vector), a size of 128–540, a unit Sun vector consistent with the fraction and a boolean `waxing`, and throws otherwise; the record must match the current capture inside the unchanged 0.0416-device-pixel bound before adoption; calendar profile and no reference scene; `presentationReady` and `initialWarranted`.
- **Actors and ownership.** The Moon runtime is the only presenter (`adopt()` is the only setter of the accepted record). `renderPhaseDisc` is a producer: it returns one message and touches nothing else. The native entry only reads the report into `qaState().moonTruth`.
- **Effects.** An opaque, phase-correct, untextured disc in the Moon slot through the ordinary adoption and publication path; diagnostics `moonTruth.slotState`, `limitation`, `degraded`, `surface.status: "phase-disc"`, and `displayMode` `phase-disc-fault-fallback` (lit) or `phase-disc-calendar` (below the horizon).
- **Invariants.** One presenter. The phase disc never calls the receiver and never writes `initialRetry`. It is selected only while a cause holds and no V5 record is current, and is replaced as soon as the receiver may serve again or a worker record arrives; it is never an ordinary tier. No lunar detail is drawn. Nothing is drawn when the information needed for a truthful Moon is absent or a fault is recorded, and the limitation is reported instead. A presented phase disc is disclosed (`presented-fault-fallback`, `degraded`, a limitation naming the cause). It carries no light of its own (ISM-MOON-020). A construction failure leaves no runtime and so no phase disc (ISM-MOON-016, R0033 DG-1 = B unchanged).
- **Failure and recovery.** A producer or presenter fault is bound to its epoch: no retry within the epoch, a new attempt after the next epoch change; the slot stays empty and reports `fault` meanwhile. "One attempt per epoch" binds faults only: a `matches` rejection (L213) records nothing for the epoch, so while a mismatch persists the disc is rendered and rejected again on every poll (a documented, unremediated risk; identified from source, not observed natively; the VM case asserts one rejection after one request, not the repetition). A throw that reaches the `catch` (L218) after a successful `adopt` leaves the adopted disc presented while the internal record says `failed`, with no further attempt this epoch. A missing producer reports `renderer-unavailable`. Recovery to V5 material is by the receiver's own R0033 eligibility or by the refinement worker; the phase disc has no retry state.
- **Invalid, duplicate, stale or concurrent risks.** `slotReport` reads `nativeRead`, left by the caller's preceding `capture()`: correct for the two current callers of `snapshot`, latent for a future caller that skips the capture; a throwing `SalahMoonHost.capture()` is reported as `information-absent`. The hand-over between the phase disc and the refined disc is a one-frame change of surface detail (measured per phase, contract §6.5); whether it is acceptable is not decided here.
- **Status evidence.**
  - Documented: [R0041 contract](docs/state-contracts/R0041.md) §6, §7.2–§7.4; [R0033 contract](docs/state-contracts/R0033.md) R0041 amendment; `AGENTS.md` gate D fault-path clause and forbidden-regression bullet; `DESIGN.md`. Owner decisions: 2026-11-17 (independent fallback, for prototyping and qualification), 2026-11-22 (the fault fallback is authorised for genuine renderer-failure states only, as an exception to texture and never to opacity or presence; light as ISM-MOON-020).
  - Enforced in code: the selection, guards and report cited under Sources.
  - Verified: VM, `moon/tests/r0041-phase-disc.test.cjs` (27 cases: R41-PD-*, R41-G1-*, R41-G2-*, R41-G8-*, R41-R3-*) with the mutation record of contract §6.4 and §7.9, and the three amendment cases of `moon/tests/r0033-recovery.test.cjs`; native, injected faults only, in Chromium, Firefox and WebKit (`tools/qa/r0041/phase-disc-witness.cjs`, `real-witness.cjs`; recipes, not registered instruments); independent model reviews of the exact trees.
  - Owner decision, 2026-11-23 (paraphrased): G2 ACCEPTED: the untextured phase-disc fallback for genuine renderer failures and the texture change at the hand-over, as a documented fault-only visual limitation; not granted: an untextured Moon in healthy operation, any gate D or other visual-standard waiver, the merge; conditional on the corrected recordings, which show no material difference ([R0041 contract](docs/state-contracts/R0041.md) §9.5). G4, G5 and G7 remain open.
  - Not verified: human visual evaluation of the fault hand-over (given by the owner for G2 on 2026-11-23, above; real-time recordings prepared for it are kept outside the repository); Safari (NOT TESTED); a producer fault and the `absent` state natively (VM only: the unit is inside the bundle's closure); any natural trigger (every native case is an injected fault).
- **Work orders.** R0041 (issue 143).
- **Tests.** `moon/tests/r0041-phase-disc.test.cjs`; `moon/tests/r0041-calendar-fallback.test.cjs` (the receiver-bound calendar route and its limits); `moon/tests/r0033-recovery.test.cjs` (amendment cases).
- **Observed facts.** Source read at `a2c22a35`: the line references above; `phaseDisc.state` has no assignment back to `idle`. Re-read on the merged-main candidate (product tree of `a2c22a35` plus the preview-clear correction, `ae7e4e2f` merged `3c93b5b6`, which inserts `moon/src/moon-native.mjs` L395-399 and does not move the lines cited here) for the two post-review rows: `composeAdopted` (L188-192) wraps each of its two calls in its own `try`/`catch`, so it does not itself throw to its caller; after `adopt` at L214, a throw can reach the `catch` at L218 only from `note` (L71) or from `result.diagnostics.totalMs` at L217, which `renderPhaseDisc` always sets (`moon-phase-disc.mjs` L40-41). Whether that `catch` is reachable after adoption is therefore not established; the effect if it is reached is as tabulated. The `matches` rejection at L213 returns before `errorEpoch` is written.
- **Unknowns.** Owner gates not ruled on: the uniform material value (G4), the start-up head (G5), the main-thread cost (G7) (dated note, 2026-11-23: evidence and the dispositions put to the owner in contract §9; no product change; dated note, 2026-11-24: ruled by the owner, G4 and G5 closed, G7 accepted as a specific measured tradeoff, G2 extended to the full-Moon fault appearance; contract §11; dated note, 2026-11-24: blinded visual panel by five model judges, not human viewers, recorded in contract §11.11; every missing-disc item was on `main`, none on the candidate; owner to accept or require human viewing; no status or count change; dated note, 2026-11-24, later: the owner ruled G41-1 = C1 and G41-2 = existing lead kept, accepted the panel as model review (not human viewing) for the qualified merge, authorised a bounded preview-host-clear correction on a separate branch, and granted no blanket waiver of rows not obtained, issue 143 comment 7132603989, contract §11.12; no status or count change; dated note, 2026-11-24, last pre-merge round: owner dispositions (owner disposition of 2026-11-24, recorded on issue 143), not passed tests, for R41-PIX compatibility in Chromium (ratio 1 gibbous, full, new, `simMoon`; ratio 2 half, gibbous, full, `simMoon`; start-up nonidentity recorded separately), the R41-LGT day detector half, the missing Firefox ratio 1 R41-NAT control readings, the reuse of pre-preview-fix R41-SWP evidence (pending reviewer confirmation) and the Chromium-only sky-host coverage (missing Firefox and WebKit observations carried into the R002F lifecycle follow-up, issue 96); the last Firefox VIS control and preview-route reduced-motion cells recorded; contract §11.22; no status or count change; dated note, 2026-11-24, final adjudication: the independent review confirmed the R41-SWP reuse on a restated basis (logged clear counts; `clearFor` only skips withdrawals) and adjudicated the set-aside WebKit ratio 2 preview clears present and opaque, the Firefox ratio 1 reduced VIS `new` cell acceptable and the Chromium ratio 1 reduced preview cell as labelled, as reviewer pixel judgements on 1× compositor recordings, not passes; the dispositions are issue 143 comment 7147834107; contract §11.22; no status or count change). Field incidence of the fault states. Whether the post-adoption `catch` (L218) is reachable; whether a persistent `matches` rejection occurs outside a test (no enforcement and no test covers either path).
- **Proposed status (effective on acceptance).** D EIV / I EEV / V EEV.

<a id="ism-moon-022"></a>
### ISM-MOON-022 — Lunar placement decision and offline evidence binding

Original audit **new (R0022, issue 34)** · Status D / I / V **not counted** · Disposition **PROPOSED**

- **Scope and decision.** G1 is open for the owner to retain or revisit H1/A02, which pairs a calendar slot with atmospheric light centred on the physical direction. See the [finding and decision options](docs/real-sky/LUNAR_AUREOLE_FINDING.md#open-owner-decision). A separate evidence failure allowed the offline refined tier to inherit a donor's coherent raster or atmosphere while reporting the requested observer. **ELIMINATED in this diagnostic** by deriving both tiers from the requested job alone.
- **Authoritative sources and state dimensions.** The [diagnostic sample](tools/qa/r0022_lunar_aureole.mjs) captures the UTC and site in a frozen snapshot, with one fixed clear-atmosphere scenario. [Native job](real-sky/native-contract.mjs#L23) supplies the observer and physical options. [Physical state](real-sky/core/src/sky-state.mjs#L11) derives the Moon from that observer. The refined path calls the product's verified asset store, catalogue projection, physical renderer and lunar mapper directly. Sample states are invalid input, unavailable projection, failed derivation or measured. Census states are proposed period, rejected input, validated intervals and counted receipt. The calendar and physical placements retain their product owners.
- **Events, actors and readers.** The caller submits a scene and optional context, or a site and proposed noon-to-noon intervals. The diagnostic owns admission, derivation, comparison and receipt writing. It validates the observer and supported zone and copies context as plain JSON before rendering. It rejects branded raw JSON at record admission, including nested wrappers, because their serialization cannot survive the plain-data copy. A valid in-card projection proceeds through registered asset admission, raw/derived field checks and paired encoding. Its contrast reader scores byte RGBA pairs. Readers can compare a frozen sample's observer, per-tier full and lunar-removed RGBA digests and normalized atmosphere digest. Before census sampling, every supplied interval must bind to a unique civil date in the period and stay within that date's local noon bounds. The aggregator derives hit counts from measured cells grouped by admitted opening date and freezes the receipt. For standalone partial summaries, the caller retains site coordinates, time zone and exact bounds for replay. This **ELIMINATES** mutable or lossy context and duplicate or misdated nights as paths to misleading evidence. Invalid input, asset or derivation failure yields no completed measurement for the affected request. A fresh valid input can recover.
- **Scopes retained.** Calendar and physical directions remain independently owned. For Moon presentation and light, see [ISM-MOON-003](#ism-moon-003), [ISM-MOON-017](#ism-moon-017), [ISM-MOON-020](#ism-moon-020) and [ISM-MOON-021](#ism-moon-021). See [asset binding](#ism-sky-014), [sky publication](#ism-sky-015) and [preview handoff](#ism-sky-017), [canvas registration](#ism-sky-037), [encoders](#ism-sky-023), the [R0035 producer](docs/state-contracts/R0035.md) and [weather expiry](docs/state-contracts/R002F.md) for those product transitions.
- **Admission made explicit.** The caller submits a UTC spelling to the [UTC normalizer](tools/qa/r0022_lunar_aureole.mjs#L396) through the sample or optional census-site field. The diagnostic rejects invalid calendar and clock components, nonzero offsets and fractions that cannot be represented exactly. For admitted input it owns one integer millisecond value. The job consumes that value and the sample reader sees a canonical UTC string. The census reader sees sampling from the independently admitted interval bounds. The [JSON boundary](tools/qa/r0022_lunar_aureole.mjs#L92) admits ordinary records and arrays across realms through descriptor and prototype checks, then copies admitted data into local containers before derivation. Sample and census readers observe frozen receipts or a refusal. A caller can retry with valid input. The guards eliminate spelling and realm identity as reasons for rejecting otherwise equivalent input.
- **Observable evidence and open work.** The [instrument tests](tests/real-sky/r0022-aureole-diagnostic.test.mjs) cover the former engine substitutions, malformed derived fields, context rejection and frozen receipt ownership. They pin all four public-fixture RGBA digests and seed a full-arm digest in each lunar-removed arm. Census controls compare valid partial nights with split, misdated and reversed intervals, exercise both sides of the H1 band boundary, pin the inclusive 20- and 80-code boundaries and show why identical summaries need separately retained replay inputs. The illustrative morning control pins the fixed triplet and the five-minute cadence through sunrise. The [finding](docs/real-sky/LUNAR_AUREOLE_FINDING.md) records logical geometry and atmosphere-only contrast. Actual presented pixels, human visibility and incident attribution need native evidence. Any presentation change needs the owner's G1 decision and applicable qualification authority.

## Build, deployment and qualification (`ISM-BLD`)

<a id="ism-bld-001"></a>
### ISM-BLD-001 — Native generation output publication sequence

Original audit: **C13** · Lane papers: [F](docs/audit/post-rlgwo/lanes/F-installers-build-workflows.md) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Turns authored sources into root entries and bundles; a wrong output ships at the next merge to main.
- **Sources.** `tools/build_native.py` (computes every output into an in-memory `Outputs` map; `publish` at the end); `tools/generated_outputs.py` (guards, `replace_exact`, declared owned set, `publish`, `GENERATED.json`); `tools/native_core_horizon.py`; `tools/native_core_spectral_cache.py`; `tools/native_star_bootstrap.py`. Contract: [R0029](docs/state-contracts/R0029.md).
- **State dimensions.** input identity (vendor digests, authored sources); phase ∈ {planning, computed, validated, publishing, published, failed-before-publish, failed-during-publish}; produced inventory G; prior inventory G₀ (`GENERATED.json`, else the built-in declared list); exit code
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | clean input | every guard passes | changed files replaced, stale owned files removed, `GENERATED.json` last; rc 0; second run writes 0 files |
  | transform, manifest-pin, catalogue, bootstrap-size or Moon preflight failure | explicit exception (also under `-O`) | failed-before-publish: rc 1, zero in-tree writes |
  | drifted anchor at any count site | `replace_exact` occurrence count | failed-before-publish naming the anchor |
  | I/O error while replacing | — | failed-during-publish: replaced/removed paths printed to stderr, rc ≠ 0; re-run restores parity |
  | interruption before publish | — | tree unchanged; staging removed in `finally` |
  | hand-edited generated file | — | replaced by the next build (unchanged policy) |

- **Guards.** digest guards (`ValueError`); former `assert`s are explicit `ValueError`s (`native_star_bootstrap.py` manifest pin, catalogue identity, bootstrap size; `build_native.py` elevation anchor); every census count site goes through `generated_outputs.replace_exact`; exact-count config-tag guard kept; exempt whole-text sites recorded in the census test
- **Actors and ownership.** executor runs the builder; the builder owns exactly the declared generated-path set (`generated_outputs.DECLARED_EXACT` plus `real-sky/core/**.mjs` and `moon/file-data/*.js`), never `src/`, `vendor/` or `v1/`
- **Effects.** generated tree plus `GENERATED.json` (paths, bytes, SHA-256 of every generated file)
- **Invariants.** I1 no detected failure leaves an in-tree change; I2 `-O` does not change validation; I3 a drifted anchor fails the build; I4 stale owned outputs never survive a successful build; I5 identical inputs give the committed bytes
- **Failure and recovery.** failure before publish needs no recovery; failure during publish is recovered by re-running. Two concurrent builds on one tree are unsupported (DG-1 default: documented, no lock file)
- **Invalid, duplicate, stale or concurrent risks.** a forged or stale inventory cannot widen deletion beyond the declared set; an unreadable inventory fails before publish; a multi-file publish is not atomic as a whole (per-file `os.replace`); concurrent builds unsupported
- **Status accepted (R0029, issue 90).** D / I / V **EIV / EEV / EEV**, per the [R0029 final certificate](https://github.com/theislampill/salah_widget/issues/90#issuecomment-6860166513).
- **Status evidence.** D: [R0029 contract](docs/state-contracts/R0029.md) + AGENTS CP9 sentence · I: explicit, centralised in `generated_outputs.py` · V: `tests/real-sky/generator_atomicity_test.py` (12 tests) and the re-expressed R0027 tests, with mutation controls recorded in R0029.md; independent review passed at candidate `c9290f8b` with advisories (orchestrator records the reference); codes change only on acceptance
- **Work orders.** R0027 (issue 69: spectral transform added); R0029 (issue 90: staging, guards, inventory)
- **Accepted evidence.** `tests/real-sky/native_spectral_cache_build_test.py` 8 OK; build-twice parity (lane F probe: 0 diffs over 509 files; integrator re-run at hand-back). R0029 executor evidence (not yet accepted): see R0029.md ledger
- **Tests.** `tests/real-sky/native_spectral_cache_build_test.py`, `native_horizon_build_test.py`, `generator_atomicity_test.py`
- **Observed facts.** integrator confirmed write order and assert lines; R0029 re-ran S0–S4 at `5b846476` (G-01) and reproduced every partial state
- **Hypotheses.** anchor drift at L72-74 yields a 'successful' build with hooks missing — confirmed at `5b846476` (S3: rc 0, notify hook absent) and removed by R0029 (the same drift now fails before publish)
- **Unknowns.** whether any executor ran with `-O` (still unknown from records; no longer consequential, since validation no longer depends on `assert`); byte identity on Linux not established (R002A)
- **Original catalogue contract** ([C13 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/tools/build_native.py#L7-L44); carried forward for reference, not re-derived):
  - States: vendor inputs; worker/host/bootstrap written; config/builder copied; index guards; index/CSS/offline written; Moon expansion; reported
  - Transitions: copy/transform pinned core and concatenate units; write worker/host/data; copy author config/builder to root; replace native index legacy star/hook boundaries, inject scripts; write root index/offline; invoke C14 last, then report generated output identity
  - Invariants: Author sources, generated consumers and pinned upstream transform identities must remain explicit; Failure after an early write must not be mistaken for a coherent complete generated set
  - Recovery: Assertions/digest guards stop on mismatch, but writes already performed are not rolled back. Some replacement sites have exact-count guards, others use unchecked replace. Project directs builds in disposable copies.
  - Original evidence: Static build/transform inspection; parent owns exact root generated-object verification
  - Original remaining risk: No full build run. Texture/offline payload omissions prevent claiming generation/deployment qualification; root owns independent generator-boundary findings.
- **Findings.** [PRA-F-19](docs/audit/post-rlgwo/FINDINGS.md#pra-f-19)

<a id="ism-bld-002"></a>
### ISM-BLD-002 — Moon generation preflight and expansion

Original audit: **C14** · Lane papers: [F](docs/audit/post-rlgwo/lanes/F-installers-build-workflows.md) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *implemented but not fully verified*

- **Scope and decision.** Validation and expansion of Moon outputs into the entries.
- **Sources.** `tools/build_moon.py` `plan_moon` (computes every Moon output from the given entry texts into an `Outputs` map; writes nothing) and `build_moon` (direct form: plan, then `publish` without inventory); `tools/compact_receivers.py`; `tools/generated_outputs.py`. Contract: [R0029](docs/state-contracts/R0029.md).
- **State dimensions.** preflight (entries, assets, WASM, initial receiver) on the **staged** entries supplied by `build_native.py`; computed outputs worker, chunks, host, compact files, both expanded entries, `BUILD.json` (bytes unchanged); publication owned by ISM-BLD-001
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | build (from `build_native.py`) | preflight passes on the staged entries | outputs returned in memory; published with the native outputs |
  | preflight failure (asset, WASM, receiver, boundary) | `ValueError` | nothing written; root entries keep their previous (Moon-expanded) bytes |
  | `export ` strip or offline `</body>` chunk-tag anchor drift | `replace_exact` count | failed before publish, naming the anchor |
  | direct `build_moon` on already-built entries | — | refused (duplicate expansion) before any write |
  | rebuild with fewer chunks | stale sweep of `moon/file-data/*.js` | the stale chunk is removed and absent from `GENERATED.json` |

- **Guards.** identity checks (assets, WASM, initial receiver, ancestry, source association); entry boundary preflight; `replace_exact` at the `export ` strip (count = line-start declarations) and the offline `</body>` chunk tags
- **Actors and ownership.** native builder; `moon/file-data/` is a generator-exclusive directory (only `*.js` there is owned)
- **Effects.** Moon outputs, published by ISM-BLD-001; `moon/BUILD.json` keeps its schema and bytes; the file inventory lives in the sibling `GENERATED.json`
- **Failure and recovery.** every Moon failure is detected before publish and needs no recovery
- **Invalid, duplicate, stale or concurrent risks.** stale chunks removed by the next successful build (R0029 G-06); non-`.js` files in `moon/file-data/` and any other `moon/` file outside the declared set are never removed
- **Status accepted (R0029, issue 90).** D / I / V **EIV / EEV / EEV**, per the [R0029 final certificate](https://github.com/theislampill/salah_widget/issues/90#issuecomment-6860166513).
- **Status evidence.** D: AGENTS Moon section + [R0029 contract](docs/state-contracts/R0029.md) · I: explicit · V: guard tests + `generator_atomicity_test.py` (Moon asset drift, both Moon count sites, stale chunk); independent review pending
- **Work orders.** R0021 (HOST_UNITS gained `moon-install-guard.mjs`); R0029 (issue 90: staged `plan_moon` interface); R0033 (issue 100) must rebase onto `plan_moon`
- **Accepted evidence.** `tests/real-sky/moon_build_guard_test.py` 8 OK
- **Tests.** `tests/real-sky/moon_build_guard_test.py`, `moon/tests/test_build.py`, `tests/real-sky/generator_atomicity_test.py`
- **Original catalogue contract** ([C14 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/tools/build_moon.py#L11-L43); carried forward for reference, not re-derived):
  - States: unexpanded input; preflight admitted; worker/chunks emitted; host/compact emitted; entry expansion; BUILD receipt
  - Transitions: reject already expanded/missing or misordered boundaries before writes; admit exact payload sizes/digests and approved source-association drift; compact receiver has distinct decoded identity; write worker/chunks/host/compact files, inject entry scripts, finally write BUILD identity receipt
  - Invariants: No duplicate expansion; lossy compact receiver must not claim its parent decoded identity; allowed ancestry drift is exact, not arbitrary
  - Recovery: Preflight rejects mismatch; later I/O errors can leave partial generated artifacts. Rerunning on partially expanded index can reject and requires restoring disposable input.
  - Original evidence: Static only; full packed textures not acquired/executed
  - Original remaining risk: No build, native render, decode-performance or visual accuracy qualification.
- **Findings.** [PRA-F-19](docs/audit/post-rlgwo/FINDINGS.md#pra-f-19)

<a id="ism-bld-003"></a>
### ISM-BLD-003 — R0017 Pages payload qualification workflow and retained receipt

Original audit: **C24** · Lane papers: [F](docs/audit/post-rlgwo/lanes/F-installers-build-workflows.md) · Status D / I / V: **EIV / EEV / EEV** · Historical disposition: *no longer applicable*

- **Scope and decision.** Whether the published payload stays within the qualified bound.
- **Sources.** `.github/workflows/r0017-pages-payload.yml`; `tools/verify_r0017_pages_payload.py` (APPROVED, ALLOWED ~L11-23; bound ~L106)
- **State dimensions.** trigger {pull_request to main} × job guard {PR 62}
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | pull_request to main | PR number ≠ 62 | job skipped |

- **Guards.** PR number
- **Actors and ownership.** GitHub Actions
- **Effects.** none on later PRs
- **Invalid, duplicate, stale or concurrent risks.** payload growth unmeasured (PRA-F-07)
- **Status evidence.** D: R0017 · I: explicit but inert · V: not exercised since PR 62
- **Work orders.** none after PR 62 (R0017)
- **Accepted evidence.** `.github/workflows/r0017-pages-payload.yml` L14 `if: github.event.pull_request.number == 62`
- **Observed facts.** estimate re-derived by the integrator: 0.898 GB at 06772824 (PR 62), 1.771 GB at f71fef6c, 1.910 GB at 363c3e53 (9,686 files)
- **Unknowns.** GitHub's enforcement behaviour
- **Original catalogue contract** ([C24 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/.github/workflows/r0017-pages-payload.yml#L1-L38); carried forward for reference, not re-derived):
  - States: not PR62/skipped; checkout; Jekyll build; verify; PASS/FAIL receipt; artifact retention
  - Transitions: pull_request main only and PRnumber62 guard; pinned checkout of head with limited depth/no credentials; pinned Jekyll build; verifier requires approved ancestry/allowed changes, exact exclusion/image/runtime identities, protected file byte equality and total<=1GB; receipt initialized FAIL; finally writes it even on verification exception; upload always attempts and fails if absent; PASS only at end
  - Invariants: Qualification artifact is evidence, not deployment/closure authority; exact current source and complete built output must be established
  - Recovery: Ten-minute job timeout; script exception fails job but retains available FAIL receipt. Build/checkout failure means verifier never ran; always-upload then reports missing artifact rather than fabricating PASS.
  - Original evidence: Read exact workflow/script; no build/CI run
  - Original remaining risk: Imported snapshot has no Git metadata/complete payload, so cannot execute qualification. Hard-coded explanatory zero reference counts are not live dependency scans; root owns deployment evidence.
- **Findings.** [PRA-F-07](docs/audit/post-rlgwo/FINDINGS.md#pra-f-07)
- **Status accepted (R002B, issue 92).** D / I / V **EIV / EEV / EEV**, per the [R002B final certificate](https://github.com/theislampill/salah_widget/issues/92#issuecomment-6844979120) for D and I. The certificate's Limits bullet proposes V EIV; this entry's own proposed line was V EEV, and the registry records the more conservative EEV.
- **R002B update (issue 92; candidate branch, not merged or deployed).** Contract: [docs/state-contracts/R002B.md](docs/state-contracts/R002B.md).
  - Documented: payload machine (measurement sources `ci-build` / `deployed-artifact`, bound 1,000,000,000 regular-file bytes by owner decision DG-1(a), verdicts `within` / `exceeds` / `inconclusive`, invariants I1-I4).
  - Enforced in code: `tools/pages_payload.py` (explicit exceptions, no `assert`; `inconclusive` never `within`; envelope-only readback can prove `within` but never `exceeds`). The R0017 verifier is frozen to PR 62 and its `assert` guards are explicit. Branch-bound M2 workflow `.github/workflows/r002b-pages-payload.yml`.
  - Verified by: `tests/r002b-pages-payload.test.cjs` (21 tests; 17/17 mutants killed) and hosted M2 runs 43366170074 (published source `38097925…`) and 43368101308 (head `b891b985`, published source `35f51cad…`: base `c696b39f` 10,167 files / 1,920,475,771 B `exceeds`; candidate 1,049 files / 340,873,013 B `within`; 9,122 files removed, all under the four prefixes; 157 protected files byte-identical). `tools/verify_v1.py --check-pages` admits the new `_config.yml` through one R0037 reviewed entry. Stage-1 deployed envelope at `5b846476` / `5a90cc03`: `artifact.tar` 1,933,260,800 / 1,933,373,440 bytes (> bound); regular-file bytes not streamed.
  - M1: the deployed artifact of `c696b39f` (artifact 14010762508), streamed once with owner permission, agrees exactly with the M2 build of the same commit: 10,167 files, 1,920,475,771 B `exceeds`, equal path-size manifest and protected-set digests, archive size and SHA-256 equal to the API's.
  - Unresolved: one more hosted run on the final head (its published-source digest differs from both runs); post-merge deployed measurement and PR-gate wiring (R002A, issue 91).

<a id="ism-bld-004"></a>
### ISM-BLD-004 — Pages deployment from main (a commit to main is a deploy)

Original audit: **new (NEW-F-02)** · Lane papers: [F](docs/audit/post-rlgwo/lanes/F-installers-build-workflows.md) · Status D / I / V: **PEX / IMS / PEX** · Historical disposition: *new*

- **Scope and decision.** What reaches users after a merge.
- **Sources.** GitHub service `pages build and deployment` (legacy Jekyll, branch `main`, path `/`); `_config.yml`
- **State dimensions.** merged commit → build → built | startup_failure → served
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | merge to main | — | Pages build (legacy Jekyll) → built | startup_failure (service retries) → served |

- **Guards.** none repo-owned
- **Actors and ownership.** GitHub service
- **Effects.** public site
- **Failure and recovery.** service retries (`294d2d37` had two startup failures)
- **Invalid, duplicate, stale or concurrent risks.** no pre-deploy gate (PRA-F-09)
- **Status evidence.** D: AGENTS/README · I: external · V: post-hoc readback in certificates
- **Accepted evidence.** latest Pages build `363c3e53` `built` (integrator `gh api`); lane F public byte readback of four files
- **Findings.** [PRA-F-07](docs/audit/post-rlgwo/FINDINGS.md#pra-f-07), [PRA-F-09](docs/audit/post-rlgwo/FINDINGS.md#pra-f-09)
- **Status accepted, payload dimension only (R002B, issue 92).** D / I / V **EIV / PEX / EEV** for the payload dimension only, per the [R002B final certificate](https://github.com/theislampill/salah_widget/issues/92#issuecomment-6844979120) (the post-merge deployed measurement is recorded there: 1,054 files, 341,027,664 bytes, within the bound). The machine-level codes of this entry stay PEX / IMS / PEX: the machine is the Pages deployment as a whole, whose service is external, and its gate and readback dimensions are covered by the R002A line below.
- **R002B update, payload dimension only (issue 92; candidate, not merged).** Readback dimensions belong to R002A (issue 91).
  - Documented: `_config.yml` excludes the retained evidence trees `docs/real-sky/evidence`, `docs/rlgwo-execution`, `docs/state-contracts/evidence`, `docs/moon/evidence` (owner decision DG-2(a)); evidence stays in git and on github.com.
  - Enforced: by the external Jekyll 3 builder only (string-prefix `exclude`); no repository gate before merge (R002A).
  - Verified: hosted ci-build run 43368101308, base `c696b39f` 1,920,475,771 B -> candidate 340,873,013 B; only evidence paths removed. Not yet the deployed artifact: the post-merge deployed measure is pending.
  - Unresolved: Pages still serves the over-limit site until a merge; GitHub's enforcement behaviour is unknown.
- **R002A update, pre-deploy gate and delivery-identity dimensions (issue 91; branch `claude/r002a-qualification-gate-20261113`, not merged, not independently reviewed).**
  - Documented: [R002A contract](docs/state-contracts/R002A.md) sections 2-3: gate jobs J1-J5, verdicts, guards and concurrency; readback states `awaiting-build` -> `built(commit)` | `errored` -> `reading-back` -> `identical` | `mismatch` | `inconclusive`, the exact-commit build guard and the derived, `_config.yml`-filtered readback set. Owner decisions DG-1(a) advisory, DG-2(a) legacy branch deploy (issue 91 comment 6840681354).
  - Enforced: `.github/workflows/qualification.yml` with `tools/qualification/qualification_gate.py` (detects only; no required check, so a merge still deploys unconditionally); `tools/qualification/delivery_identity.py` and `.github/workflows/delivery-identity.yml` (`page_build`, dispatch).
  - Verified: `tests/test_r002a_qualification.py` (registered `py-test_r002a_qualification`, 54 cases, 14 tool mutants killed across the executor's and the reviewer's sets); local readback of the deployed `bcd02af2`: `identical` (128 rows, 2 `not-published`), wrong commit `inconclusive`. Hosted runs and the first post-merge readback are pending.
  - Unresolved: G-08 (`page_build` delivery) not observed. The accepted-history object `8b83df02` is now reachable through the tag `evidence/r0022-accepted-prayer-8b83df02`, and the suites job checks every runner history locator first (missing means INCOMPLETE). Hosted run 43419734052 showed Linux environment differences (vendor-suite wheels, stale bytecode in R0028's mutant harness), fixed in the gate environment. Merged head `60f59fba`: run 43427729405 all jobs green, suites `PASS_WITH_DECLARED_FAILURES (18)` on Linux (historically (24) at `488debfd`, run 43424583530) (R002A sections 7, 7a, 8.1a).
- **Status accepted, gate and readback dimensions only (R002A, issue 91).** D / I / V **EIV / EEV / EIV** for the gate and readback dimensions only, per the [R002A final certificate](https://github.com/theislampill/salah_widget/issues/91#issuecomment-6860164878) (hosted rows and the first post-merge `identical` readback are recorded there). The gate is advisory and a merge still deploys unconditionally, so the machine-level codes of this entry stay PEX / IMS / PEX.

<a id="ism-bld-005"></a>
### ISM-BLD-005 — RLGWO delivery workflow (campaign governance)

Original audit: **new (NEW-F-03)** · Lane papers: [F](docs/audit/post-rlgwo/lanes/F-installers-build-workflows.md) · Status D / I / V: **EIV / PEX / EEV** · Historical disposition: *new*

- **Scope and decision.** Candidate → exact-tree review → owner approval → ordinary merge → Pages → public readback → certificate → closure.
- **Sources.** issue certificates (e.g. 6814244464, 6828374683); `docs/state-contracts/R0015.md` §7 root gates
- **State dimensions.** per work order: candidate, reviewed, approved, merged, deployed, read back, certified, closed
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | candidate | exact-tree review recorded | owner approval for an exact head/tree/base |
  | approval | — | ordinary merge (tree identical to the candidate) → Pages → public readback → FINAL-CERTIFICATE comment → closure |
  | merge with a closing keyword | — | unintended auto-closure (R0015; reopened) |

- **Guards.** human/agent process
- **Actors and ownership.** owner, agents
- **Effects.** closure state
- **Failure and recovery.** R0015 auto-closed by a merge keyword and reopened (6816192574); R0017 certificate withdrawn (6703510170); R000D post-closure correction (6792330574)
- **Invalid, duplicate, stale or concurrent risks.** authoritative state lives in issue comments while contracts can say otherwise (`R0015.md` L221, L335, L450 `wholeContractComplete` remains false vs certificate 6828391831) (PRA-F-27)
- **Status evidence.** D: per-WO contracts · I: process only · V: review records
- **Work orders.** all certificate-bearing work orders
- **Accepted evidence.** FINAL-CERTIFICATE comments (12 spot-checked by the integrator)
- **Findings.** [PRA-F-27](docs/audit/post-rlgwo/FINDINGS.md#pra-f-27)
- **R0028 (issue 89).** Repository-side append-only index [`docs/state-contracts/CLOSURE_INDEX.md`](docs/state-contracts/CLOSURE_INDEX.md): certificates and bound commits, withdrawals/corrections/reopenings, the three R0015 `wholeContractComplete` lines superseded by FINAL 6828391831 (DG-2 (a): contract bytes untouched), and the R0007 owner-approved cross-run reuse basis. V: `tests/r0028-closure-index.test.cjs` (deleting the R0015 row, a stale quotation or a new false-completion line fails) and `tools/qa/r0028_closure_readback.py` (read-only readback, 25/25 agree at drafting). Proposed D / I / V **EIV / PEX / EEV** on acceptance; cells unchanged until then.
- **PROPOSED (R0028 closure draft).** The [pending index row](docs/state-contracts/CLOSURE_INDEX.md#drafts-awaiting-delivery) records a draft separately from a FINAL entry. The integrator can promote the evidence only after exact-candidate review, owner commission and delivery readback as specified in [R0028 §13.3](docs/state-contracts/R0028.md#133-closure-boundary). No status promotion is recorded.
- **Status accepted (R0028, issue 89, 2026-12-02).** D / I / V **EIV / PEX / EEV**. The accepted [closure index](docs/state-contracts/CLOSURE_INDEX.md) binds marker, comment, PR 189, merge and tree and retains all four R0028 false-completion spans as RETAINED-BOUNDED. P3 A uses live comment, Source and Git readback and the [structural controls](tests/r0028-closure-index.test.cjs), including rejection of coordinated SUPERSEDED relabelling. Issue closure remains an owner transition after checked delivery. See the [bounded FINAL](https://github.com/theislampill/salah_widget/issues/89#issuecomment-7350017954).

<a id="ism-bld-006"></a>

- **PROPOSED (R0028 G-14, 2026-12-01).** Target EIV/PEX/EEV only after accepted evidence and actual delivered closure records. The stronger checker/readback covers every indexed final format and each false-completion line, with proposed superseded versus retained-bounded dispositions. P3 remains an owner decision; no final certificate, source identity or delivery result is created by a draft. Existing status cells remain unchanged. See [the proposed decision](docs/state-contracts/R0028-owner-decisions-proposed.md) and [record drafts](docs/state-contracts/R0028-closure-records-proposed.md).

### ISM-BLD-006 — Installer-bytes delivery routes and README pin ↔ docs-receipt coupling

Original audit: **new (NEW-F-04; also covers the delivery-route omission FND-F-11)** · Lane papers: [F](docs/audit/post-rlgwo/lanes/F-installers-build-workflows.md) · Status D / I / V: **PEX / EEV / EEV** · Historical disposition: *new*

- **Scope and decision.** Which installer bytes users run and what an installer change obliges.
- **Sources.** `README.md` L59, L63 (unpinned `main` pipe routes), L92-117 (pinned `a4c617eb` review-first route); builder command ~L429-445; `tools/qualification/installer_preview_docs.cjs` L18-20
- **State dimensions.** route {main pipe (unpinned), pinned commit, builder command}; pin values
- **Guards.** hash pins
- **Actors and ownership.** users, owner
- **Invalid, duplicate, stale or concurrent risks.** any installer change requires re-pinning README, which invalidates the docs receipt (PRA-F-28)
- **Status evidence.** D: README · I: implicit · V: receipt pins
- **Work orders.** R0015, R0016
- **Accepted evidence.** `tools/qualification/installer_preview_docs.cjs` L18-20 pins; README L92-117
- **Findings.** [PRA-F-28](docs/audit/post-rlgwo/FINDINGS.md#pra-f-28)
- **R002A update (issue 91; branch, not merged, not independently reviewed).** Documented: [R002A](docs/state-contracts/R002A.md) section 2.5 and the single pinned-receipt rule of issue 91 section 4.3 (cited in section 5). Enforced: gate job J5 (`qualification_gate.py pins`): (a) the three docs-receipt SHA-256 pins must equal README/builder/config, no divergence path; (b) the README `INSTALL_COMMIT`/`$InstallCommit` installer blobs must equal the checked-out installers or a valid record in `tools/qualification/installer-pin-divergence.json` (empty at this branch; stale, outlived, duplicate or malformed records are red). `installer-preview-docs.yml` now renders the successor receipt on any branch that changes a pinned file (trigger by path). Verified: unit controls in `tests/test_r002a_qualification.py`; disposable-copy controls (README edit, `install.sh` edit, valid record, stale record) red/red/declared/red; at `bcd02af2` J5 PASS. Unresolved: hosted G-05 runs. DG-4(a): per-receipt pins kept, no central manifest.
- **Status accepted (R002A, issue 91).** D / I / V **PEX / EEV / EEV**, per the [R002A final certificate](https://github.com/theislampill/salah_widget/issues/91#issuecomment-6860164878) (pull request 117).

<a id="ism-bld-007"></a>
### ISM-BLD-007 — Registered regression suites and the known-failure baseline

**R4 successor draft:** the assessment of `abbe2efd` found remaining wrong verdicts and a refusal of
valid registered unittest output. The proposed [captured outcome model](docs/state-contracts/R0028-outcome-model.md)
preserves cases, protocol issues, aggregate claims and input identities before one pure reconciliation
awards ledger credit atomically. Ordinary case declarations cannot discharge hook/fixture/process errors,
cancellation, incompletion or conflicting evidence. Scientific receipt ownership is bound to each fresh
invocation; evaluator imports execute captured source bytes. Catchable interruptions preserve failure
facts and withhold all partial credit. This draft changes no acceptance/status cells and supplies no
fresh full-population or native certificate; see [R0028 §14](docs/state-contracts/R0028.md#14-draft-outcome-model-after-the-r4-assessment).

Original audit: **new (NEW-F-05; carries EF01)** · Lane papers: [A](docs/audit/post-rlgwo/lanes/A-prayer-time.md), [D](docs/audit/post-rlgwo/lanes/D-sky-rendering.md), [F](docs/audit/post-rlgwo/lanes/F-installers-build-workflows.md) · Status D / I / V: **EIV / EEV / EIV** · Historical disposition: *new*

- **Scope and decision.** Which instruments count as evidence and which failures are 'known'.
- **PROPOSED (R0028 Windows execution repair).** The [Windows repair record](docs/state-contracts/R0028-windows.md) separates demonstrated mechanisms, platform assumptions in controls and unproved original causes. Nested work reuses only an original receipt's validated marker/token-bound temporary root; each command retains its fresh workspace. Scientific launch journals retain the resolved requested cwd and structured OS errors; optional launcher diagnostics expose those details at other launch boundaries. Timeout/cancellation records retain bounded owned-tree cleanup facts. Optional Node diagnostics use sidecar files with no protocol or runtime-evidence authority. Mutation kills require a typed healthy baseline and the selected witness's completed owned assertion failure, with source-byte rechecks; diagnostic text and failed baselines cannot establish a kill. The [second Windows round and Andon redesign](docs/state-contracts/R0028-windows-round-two.md) replace separate path assumptions with prepared directory identities, immediate prelaunch verification and one-use scientific-output reservations. Real deletion/replacement controls and a linked Git worktree control guard that boundary. The retained PR188 predecessor uses a full 91-command Windows worktree profile with genuinely unavailable symlinks and the separately failed f40 baseline; its [historical expectations](docs/state-contracts/R0028-windows-expected.md) retain that subject. The [current integration](docs/state-contracts/R0028-platform-integration.md) keeps strict historical-91 and candidate-92 profiles with their separate ledger bindings and [integrated expectations](docs/state-contracts/R0028-windows-integrated-expected.md). PR189 runs only the expressly commissioned six controllers; its full Windows job is NOT RUN. Other PRs and explicit dispatch retain the full job. New exact-subject gates and owner-side observations remain separate from predecessor receipts. Registry codes, status/acceptance cells and ledger policy are unchanged. Refs #89.
- **PROPOSED (R0028 structured coverage, owner commission 2026-12-01).** The versioned scientific inventory independently requires 305 JavaScript identities and 124 Python observations (117 methods plus seven successful subtests already present in the unchanged vendor source), with their separate dispositions. Official Node reporter events supply defining file plus exact title path; callback events keep Python occurrences and subtest dispositions separate from their methods. Inventory, source oracle, disposable copy, producer and channel bytes must reconcile before ledger credit. Missing or changed membership withholds credit without erasing known failures. Mutation assertion sites are uniquely registered at one comparison and invocation location, and their explicit instance membership is checked against the mutant's declared intent. Actual mutation children share the outer runtime channel; a scoped view preserves completed-child evidence while the parent continues. The fixed five negative harness controls alone own independent evaluator invocations and must prove their exact rejection. [R0028 §15](docs/state-contracts/R0028.md#15-coverage-checks-on-structured-evidence-owner-commission-2026-12-01) records controls and retained limits. Existing ledger names and bytes, registry codes and qualification cells are unchanged.
- **Sources.** `tools/cp9/run_native_regressions.py` ~L22-29, ~L372-392; `tests/rlgwo-docs-contract.cjs`; known-failure prose in `R0003.md` ~L364, `R000F.md` ~L349, `R0021.md` ~L449, `R0026.md` ~L310, `R0027.md` ~L341
- **State dimensions.** per instrument: green | red-known | red-new; failing-set comparison
- **Guards.** prose lists
- **Actors and ownership.** executors
- **Effects.** qualification claims
- **Invalid, duplicate, stale or concurrent risks.** no machine-readable expected-failure manifest; a new failure inside an already-red command is masked (PRA-F-06)
- **Status evidence.** D: prose only · I: implicit · V: differential use
- **Work orders.** R0017 (issue 23, 7214a2c8)
- **Accepted evidence.** integrator runs at 10 commits (REPORT §Instruments)
- **Tests.** `node --test tests/*.test.cjs tests/*.test.mjs` 959/955/0/4
- **Observed facts.** see REPORT instrument table
- **Findings.** [PRA-F-06](docs/audit/post-rlgwo/FINDINGS.md#pra-f-06)
- **R0028 (issue 89) — documented / enforced / verified.** D: [R0028 contract](docs/state-contracts/R0028.md) (population, protocols, ledger fields, transitions, verdict `PASS_WITH_DECLARED_FAILURES (n)`, exit 3). I: enforced in `tools/cp9/run_native_regressions.py` (`load_population`, `census`, `load_ledger`, `adjudicate`) over `tests/regression-population.json` and `tests/expected-failures.json`. V: `tests/test_regression_ledger.py` (G-05..G-10 controls and six runner mutants, all killed; deleted or unlisted glob members are setup errors) beside the unchanged 42 R0017 runner controls; executor runner receipt on the candidate recorded in R0028.md. Unresolved: independent review (G-18), owner DG-1/DG-2, and the `pending-owner-decision` / `undetermined` entries listed in R0028.md.
- **Proposed status (R0028, issue 89).** D / I / V **EIV / EEV / EIV**, taking effect only after independent review and acceptance; the cells above stay at the audit baseline until then.
- **PROPOSED (R0028 parser residuals).** Make observation completion explicit in the existing runner machine. JSON and Python instruments produce named states; `classify_output` / `unittest_cases` establish terminal coverage and `adjudicate` consumes it before matching case entries. A named incompletion, unsupported Python terminal or missing terminal observation denies case-ledger adjudication. The receipt exposes the format, reason, counts and any unadjudicated entries. Vendor discovery still supplies its own population denominator. See [R0028 §13.2](docs/state-contracts/R0028.md#132-residual-parser-contract-and-unchanged-ledger) for source, controls and limitations.
- **SUPERSEDED (R0028 PR 180 assessment follow-up).** The text-based crash and unittest-attribution proposal at `b4b00265` was independently assessed **NOT QUALIFIED** and rejected by the owner. Its shared outcome composition, pure reconciliation and atomic publication remain; its message scan and physical-line lifecycle authority do not. See [R0028 §14.1](docs/state-contracts/R0028.md#141-pr-180-assessment-follow-up--rejected-head).
- **PROPOSED (R0028 structured evidence).** Runtime observers and unittest callbacks supply typed facts through fresh private channels. Node uncaught/rejection events, Python process exceptions and fixture failures remain independent of case declarations; human diagnostics have no process/lifecycle verdict authority. Channels bind tokens, process/worker launches, ordered records, completion and captured producer bytes. Missing or changed evidence withholds credit without erasing known failures. JSON-lines records have one role and every summary count corroborates cases. The scientific producer journals its completed prefix and active launch atomically, so interruption retains available child facts. The existing `adapters → conserve_output → reconcile_outcomes → adjudicate` transition remains the sole credit path. Three intentionally failing mutation specimens use pre-launch, source-bound evaluations with exact typed-event settlement after their existing assertions. A unique passing ordinary TAP owner is required; the subject remains failed in raw evidence, extra events remain independent failures, and source drift restores every captured obligation. This proposal supersedes physical-line/footer attribution in the historical paragraphs below and changes no acceptance cells. See [R0028 §14.2](docs/state-contracts/R0028.md#142-structured-runtime-evidence-successor) and the [outcome contract](docs/state-contracts/R0028-outcome-model.md).
- **PROPOSED (R0028, issue 89).** Make the phase 1 case scope explicit in the existing population machine. The instrument defines literal row registrations, the manifest maintainer declares omissions with their owning orders, and the runner writes scope for receipt readers after classifying the terminal. A missing, stale or overlapping declaration, or a row-shaped literal passed to an unrecognised wrapper, fails the command. Scope is absent for a command without opt-in, null with a reason when an opted-in terminal cannot prove it, and a list with its count after successful reconciliation. See [R0028 §12](docs/state-contracts/R0028.md#12-case-scope-in-the-registered-population) for the scope convention, guards and offline controls. Other instrument conventions, ledger state and aggregate verdict rules retain their current owners.
- **PROPOSED (R0028 registration source).** Eliminate the independent raw-line inventory. The instrument still owns literal call sites and the manifest maintainer owns omissions. [The source parser](tools/cp9/row_inventory.cjs) derives both validation and membership from one parse. A valid direct registration enters reconciliation. An inert call-shaped example adds no row. Unclassifiable source, unsupported wrapper syntax, or a declaration without a source call yields `rowPopulationError` and null scope. Runtime execution still requires terminal TAP. [R0028 §13.4](docs/state-contracts/R0028.md#134-registration-scope-comes-from-executable-source) records the controls and Node compatibility boundary.
- **PROPOSED (R0028 watchdogs).** Test verdict depends on machine load through wall-clock watchdogs. The source-bound VM fixtures bind one validated host timeout per realm and Node reports interrupted execution as a case error. The [watchdog contract](docs/state-contracts/R0028.md#vm-watchdogs-in-source-bound-tests) records the default, override, controls and residual load dependence. Command completion and exact ledger adjudication remain separate. The existing status cells are unchanged.
- **PROPOSED (R0028 watchdogs).** Test verdict depends on machine load through wall-clock watchdogs. The source-bound VM fixtures bind one validated host timeout per realm. The VM throws `ERR_SCRIPT_EXECUTION_TIMEOUT` to its caller. An uncaught timeout fails the case. The [watchdog contract](docs/state-contracts/R0028.md#vm-watchdogs-in-source-bound-tests) records the default, override, controls and residual load dependence. The runaway control requires an observed bounded finite call before submitting the infinite script. Command completion and exact ledger adjudication remain separate.
- **PROPOSED (R0028 watchdogs).** This entry supersedes the preceding two watchdog entries. Test verdict depends on machine load through wall-clock watchdogs. The source-bound VM fixtures bind one validated host timeout per realm. The VM throws `ERR_SCRIPT_EXECUTION_TIMEOUT` to its caller. An uncaught timeout fails the case. A caught timeout can be observed and asserted by a passing case. The [watchdog contract](docs/state-contracts/R0028.md#vm-watchdogs-in-source-bound-tests) records the default, override, controls and residual load dependence. The controls observe setup and later dispatch separately. They require an observed bounded finite call before submitting the infinite script and check that realm-local state survives interruption. Command completion and exact ledger adjudication remain separate.
- **PROPOSED (R0028 classification boundary).** Child reporters write outcomes, the runner records process exit, and qualification consumers read classification and ledger eligibility as separate receipt facts. Direct or nested scientific TAP cancellation and explicit outer JSON incompletion withhold ordinary case credit. The receipt preserves nested TAP exit and counts and valid observed JSON failures. The Python footer must follow the resolved population in order, with no later test observations. An exited, scope-classified row still awaits ledger classification. A catchable interruption during parsing, scope reconciliation or ledger matching preserves process exit, available counts and raw log, withholds scope and credit for that row and stops later launches. Exact scoped titles are compared in the Node TAP reporter's well-formed Unicode representation. See [R0028 §§13.5–13.6](docs/state-contracts/R0028.md#136-follow-up-corrections-after-independent-review) for guards and controls.
- **PROPOSED (R0028 terminal evidence).** Child reporters and the scientific wrapper supply logs and process facts. The runner checks nested TAP setup, cancellation and the exact ordinary exit before flattening cases. Both Python routes require an ordered footer with no later test or fixture observation. An outer JSON incompletion withholds credit even after valid inner TAP. An unavailable child log or an undecodable command log leaves an exited row ineligible for ordinary matching and records the cause. The runner persists the observed exit and available counts and logs for the qualification consumer. See [R0028 §13.7](docs/state-contracts/R0028.md#137-nested-terminals-and-unreadable-evidence) and the linked controls.
- **PROPOSED (R0028 terminal input identity).** Reporters supply the observed outputs. The runner binds classification and ledger extraction to the same raw log digest and binds scoped source parsing to the setup instrument digest. A missing or changed log withholds scope and matching. A changed instrument withholds scope. A verdict-bearing JSON suffix must validate and agree with TAP, later unittest starts invalidate the earlier footer even under another loader prefix, and malformed scientific child process facts withhold completion. The runner persists observed process exit and available counts with the digest or refusal reason for the qualification consumer. See [R0028 §13.8](docs/state-contracts/R0028.md#138-binding-terminal-evidence-to-the-observed-inputs) for fields, controls and remaining boundaries.
- **PROPOSED (R0028 wrapper reconciliation).** TAP and wrapper reporters write independent observations. The runner admits a wrapper only after reconciling its assertion lines, terminal population and exact TAP titles. Inconsistent evidence keeps extra failures visible by name and withholds ledger credit. A verbose unittest footer belongs to the completed suite and cannot certify a later local-class or function test. Scientific stdout, JSON summary/exit rows and nested process terminals must agree before case matching. Receipt readers can observe refusal reasons, process exit and available counts. [R0028 §13.9](docs/state-contracts/R0028.md#139-reconciling-wrapper-evidence-before-awarding-credit) records the guards and offline controls. The case discovery denominator remains with each child.
- **Status accepted (R0028, issue 89, 2026-12-02).** D / I / V **EIV / EEV / EIV**. The [registered population](tests/regression-population.json), [active ledger](tests/expected-failures.json) and [scientific inventory](tests/scientific-inventory.json) bind the 92-command exact subject. The source-bound runner is the sole ledger-credit adjudicator. G-18 and P2 A scope the independently accepted Windows PASS_WITH_DECLARED_FAILURES (13) and hosted Linux PASS_WITH_DECLARED_FAILURES (10). Executed failures and declared nonexecution remain separate; this entry supplies no independent historical or product runtime credit. See the [bounded FINAL](https://github.com/theislampill/salah_widget/issues/89#issuecomment-7350017954).

<a id="ism-bld-008"></a>

- **PROPOSED (R0028 offline closure, 2026-12-01).** Target EIV/EEV/EIV after exact-candidate independent assessment and supported-host full qualification. Main and the structured/Windows stack form a 92-command union; new guard/campaign controls join the native glob. Declared executed failures and nonexecution stay separate; P2 is proposed. A six-controller Windows job is not a full-population result. G-17 requires the before/after OS-temp listing for the full run. Existing status cells remain unchanged. See [the qualification runbook](docs/state-contracts/R0028-qualification-runbook.md).

### ISM-BLD-008 — Work-order-branch qualification workflows

Original audit: **new (NEW-F-06)** · Lane papers: [F](docs/audit/post-rlgwo/lanes/F-installers-build-workflows.md) · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *new*

- **Scope and decision.** Lifecycle of the campaign's CI harnesses.
- **Sources.** `.github/workflows/*.yml` `on:` blocks
- **State dimensions.** trigger × branch
- **Actors and ownership.** GitHub Actions
- **Invalid, duplicate, stale or concurrent risks.** inert except as dispatchable re-qualification harnesses; Actions also lists three workflows no longer in the tree (lane F)
- **Status evidence.** D: none · I: implicit · V: not examined
- **Work orders.** R0007, R000B, R0013, R0015, R0016, R0017
- **Accepted evidence.** integrator trigger census: 32 files; 30 `push` (named branches), 6 `workflow_dispatch`, 1 `pull_request` (PR 62-gated); none on `push` to main
- **Findings.** [PRA-F-09](docs/audit/post-rlgwo/FINDINGS.md#pra-f-09)
- **R002A update (issue 91; branch, not merged, not independently reviewed).** Documented: [R002A](docs/state-contracts/R002A.md) section 6, the lifecycle census of every workflow file (owner decision DG-3(a): retained as dispatchable or branch-bound qualification infrastructure; none deleted). Two new workflows: `qualification.yml` (the first `main` trigger) and `delivery-identity.yml`; `installer-preview-docs.yml` re-triggered by path. Enforced: the triggers themselves. Verified: static census at this branch (35 files) and the workflow-guard tests. Unresolved: the three workflows Actions still lists without a file (lane F NEW-F-06) are not touched (registration records are a settings-side artifact); retirement remains an owner decision.
- **Status accepted (R002A, issue 91).** D / I / V **PEX / PEX / PEX**, per the [R002A final certificate](https://github.com/theislampill/salah_widget/issues/91#issuecomment-6860164878) (pull request 117).

<a id="ism-bld-009"></a>
### ISM-BLD-009 — Evidence receipts bound to source hashes

Original audit: **new (NEW-F-07)** · Lane papers: [F](docs/audit/post-rlgwo/lanes/F-installers-build-workflows.md) · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *new*

- **Scope and decision.** Receipts that name the exact bytes they measured.
- **Sources.** as evidence; re-pin protocol `R0027.md` ~L262-275
- **State dimensions.** pin value per receipt
- **Guards.** sha256 equality
- **Actors and ownership.** executors
- **Invariants.** a receipt names the bytes it measured
- **Invalid, duplicate, stale or concurrent risks.** stale pins become permanent known failures (`r0021-reveal` byte pin; docs-contract digest) (PRA-F-06)
- **Status evidence.** D: R0027 protocol · I: partly explicit · V: pins
- **Work orders.** R0017, R0021, R0027
- **Accepted evidence.** pins in `installer_preview_docs.cjs`, `rlgwo-docs-contract.cjs` ~L270, `tests/native-script-contract.js`, `tools/build_moon.py` ~L15-16
- **Findings.** [PRA-F-06](docs/audit/post-rlgwo/FINDINGS.md#pra-f-06)
- **R0028 (issue 89).** Re-pin rule documented in [R0028](docs/state-contracts/R0028.md) §2 (a pin re-binds only to bytes with a recorded acceptance; a changed predicate needs the accepting contract/certificate locator). Applied: `r0021-reveal` shader → `18ff1486`; `r0022-baseline-balance` material/moon-detail/moon-precision → `f71fef6c` (CLOSE-R0021 6326407465); `rlgwo-docs-contract` force-branch body/entry → R0021 FINAL 6809435795 / R0027 FINAL 6810490146. Each pin still fails a one-character mutant (R0028 mutation log). Implementation stays per-pin (no manifest; O-6 is R002A's gate). Status codes unchanged until accepted.
- **PROPOSED (R0028 residual pin readback).** The code path in `tests/r0017-transport.cjs` reports and checks the admitted input's parent and derived control separately. [R0028 §13.1](docs/state-contracts/R0028.md#131-requirements-at-the-executor-base) records the main anchors. Any future change to these bytes still requires the existing per-pin acceptance rule.
- **PROPOSED (R0028 classification input and source provenance).** Scoped setup records the manifest-selected helper hash and refuses it unless it matches the runner-side parser. Receipt readers can distinguish setup refusal from a child exit followed by a classification refusal. The script adapter records immutable merge provenance for retained authored inputs and legacy controls and reserves current attribution for the S1 pair. See [R0028 §13.5](docs/state-contracts/R0028.md#135-corrections-after-independent-review-2026-11-30). Pin policy and acceptance remain with their existing owners.
- **PROPOSED (R0028 scoped helper invocation).** The runner checks the helper invocation buffer against the recorded helper digest and supplies those bytes to Node. A changed helper detected after the instrument exits withholds scope and exposes `rowPopulationError`, exit and TAP counts to receipt readers. An edit after buffer acquisition cannot replace the bytes executed. See [R0028 §13.9](docs/state-contracts/R0028.md#139-reconciling-wrapper-evidence-before-awarding-credit). Node's bundled parser remains part of the host dependency.
- **PROPOSED (R0017 transport receipt).** The [transport control](tests/r0017-transport.cjs) emits the SHA-256 of the bytes supplied to its legacy Moon structural transform and verifies both that hash and the receipt field against the [wrapper's admitted pin](tests/native-script-contract.js). This removes the independent receipt digest that could stay historical after a rebind. The remaining receipt commit label is checked against the wrapper’s admitted provenance in the same case. The expected transformed-source digest still gates the structural case, and a mismatch fails that case in the existing JSON result array. This receipt records the VM structural control through parser stop.
- **Accepted scope (R0028, issue 89, 2026-12-02).** D / I / V **PEX / PEX / PEX**. G-11 preserves the separately accepted source, observed input and derivative for the shader, material, Moon payload and changed predicates. Preserve the B09 limit on contemporaneous recording of the four late ledger reconstructions. See [R0028 pin evidence](docs/state-contracts/R0028.md#131-requirements-at-the-executor-base) and the [bounded FINAL](https://github.com/theislampill/salah_widget/issues/89#issuecomment-7350017954).

<a id="ism-bld-010"></a>

- **PROPOSED (R0028 closure evidence, 2026-12-01).** Retain PEX/PEX/PEX. The accepted material/packaging and docs-receipt pins keep their individual acceptance locators; source-bound structured channels and immutable native-campaign Git blobs strengthen instrument attribution without replacing them with a single manifest. Final review, supported-host receipts and delivered identity remain distinct observations. See [R0028 sections 15–17](docs/state-contracts/R0028.md).

### ISM-BLD-010 — Frozen v1 verification

Original audit: **new (NEW-F-01)** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md), [F](docs/audit/post-rlgwo/lanes/F-installers-build-workflows.md) · Status D / I / V: **EIV / EEV / EIV** · Historical disposition: *new*

*Entry text updated by R0037 (branch candidate, not yet accepted). Contract: [R0037](docs/state-contracts/R0037.md). The status cells stay at the audit baseline until acceptance.*

- **Scope and decision.** Proof that v1 bytes are unchanged, plus a bounded preflight that the root Pages configuration does not drop V1. Not a deployment or readback claim.
- **Sources.** `tools/verify_v1.py` (`REVIEWED_JEKYLL_CONFIGS`, `JEKYLL_CONFIG_NAMES`, `pages_config`); `docs/V1_PRESERVATION.md` "Dependency and Pages inclusion checks", "Focused validation"
- **State dimensions.** mode {default, check-root, check-pages, negative-control}; Jekyll configuration state {none; `.nojekyll`; one reviewed digest; one unreviewed digest; reviewed digest with missing evidence; more than one configuration file}
- **Transitions.**

  | Event | Guard | Effect |
  |---|---|---|
  | default mode | payload digests and manifest anchor match | PASS |
  | any mode | payload or manifest differs | FAIL (short-circuits all other checks) |
  | `--check-pages` | `.nojekyll` present, or no `_config.yml`/`_config.yaml`/`_config.toml` | PASS "...; inclusion preflight only; deployment not checked" |
  | `--check-pages` | exactly one configuration whose SHA-256 is in `REVIEWED_JEKYLL_CONFIGS` and whose evidence file exists | PASS "reviewed Jekyll configuration <name> <sha256>; inclusion preflight only; deployment not checked" |
  | `--check-pages` | digest not in the reviewed set | FAIL "Jekyll configuration <name> <sha256> has no recorded V1 inclusion review" |
  | `--check-pages` | reviewed digest, evidence file missing | FAIL "... review evidence missing: <path>" |
  | `--check-pages` | more than one configuration file | FAIL "More than one Jekyll configuration file (ambiguous build input): ..." |
  | `--check-root` | after the root overhaul | expected FAIL (pre-overhaul check only; not in the current recipe) |
  | `--negative-control` | — | tampered disposable copy rejected with exactly "Frozen payload changed or missing: v1/index.html" |

- **Guards.** byte digests; reviewed-digest set, admitted only with evidence that every V1 public file was present and byte-identical in a built or deployed site for that exact configuration (review adequacy is a reviewer judgement; the verifier checks only the digest and the evidence file's existence)
- **Actors and ownership.** `tools/verify_v1.py` owned by R0037; the executor of any change that edits a Jekyll configuration file owns its re-review (adds one `REVIEWED_JEKYLL_CONFIGS` entry with evidence in the same change); Pages build/deploy external (ISM-BLD-004)
- **Invariants.** v1 bytes unchanged; `MANIFEST_SHA256` unchanged; no reachable permanently-red state for a correct tree; no PASS text claims deployment
- **Invalid, duplicate, stale or concurrent risks.** a configuration change merged without re-review fails on the next run (no gate on `main` until R002A); a reviewed digest whose evidence is later found wrong must be removed (FAIL returns); the Jekyll configuration-file lookup order on the hosted builder is taken from Jekyll's documented default, not re-measured
- **Status accepted (R0037, issue 104).** D / I / V **EIV / EEV / EIV**, per the [R0037 final certificate](https://github.com/theislampill/salah_widget/issues/104#issuecomment-6844814360); the independent exact-tree review R37-15, which the V code required, is recorded there as met.
- **Status evidence.** D: R0037 contract and `docs/V1_PRESERVATION.md` match the code · I: explicit, centralised guards · V: `tests/test_verify_v1_pages.py` 12/12, 8/8 scratch mutants killed, `--negative-control`; independent review pending
- **Work orders.** R0017 (`_config.yml` added, 02ab7a93); R0037 (reviewed-digest `--check-pages`, current digest `0f846f7e…` admitted on the measured deployed artifact of merge `06772824`)
- **Accepted evidence.** none yet accepted for R0037 (branch candidate). Audit baseline: `python tools/verify_v1.py` PASS; `--check-pages` FAIL "New Jekyll configuration requires V1 inclusion review" (retained in `docs/state-contracts/evidence/R0037/baseline/`)
- **Tests.** `tests/test_verify_v1_pages.py`; `tools/verify_v1.py --negative-control`
- **Findings.** [PRA-F-18](docs/audit/post-rlgwo/FINDINGS.md#pra-f-18)

## Frozen v1 compatibility snapshot (`ISM-V1`)

<a id="ism-v1-001"></a>
### ISM-V1-001 — Frozen v1 one-time root configuration import

Original audit: **C15** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **PEX / PEX / PEX** · Historical disposition: *implemented but not fully verified*

*Status carried forward from the original catalogue at `f71fef6c` (id C15); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Frozen v1 one-time root configuration import (frozen compatibility snapshot).
- **Sources.** `v1/config.js`
- **State dimensions.** as original catalogue
- **Invariants.** bytes frozen
- **Status evidence.** D: limitation record in `docs/V1_PRESERVATION.md` (R0037) · I: as original · V: byte verification, `tests/v1_storage.cjs` 10/10
- **Work orders.** none (`v1/` byte-unchanged f71fef6c → 363c3e53; frozen by AGENTS)
- **Accepted evidence.** `tools/verify_v1.py` byte verification; `tests/v1_storage.cjs` 10/10
- **Tests.** `tests/v1_storage.cjs` 10/10: legacy settings copied once, root byte-identical, save/clear never resurrect root
- **Unknowns.** current public V1 bytes after 2026-10-14 (not re-read). Deployment record: the deployed Pages artifact of merge `06772824` contained the four V1 public files byte-identical to the tree, and earlier public readbacks exist (`docs/V1_PRESERVATION.md` "Public deployment record", R0037); `VERSION.json`'s "pending" line is frozen historical text
- **Disposition (R0037).** Frozen compatibility variant: limitations documented in [`docs/V1_PRESERVATION.md`](docs/V1_PRESERVATION.md#known-limitations-of-the-frozen-copy) (R0037); not re-engineered; any repair needs explicit owner authority (DG1). Not resolved.
- **Status accepted (R0037, issue 104).** D / I / V **PEX / PEX / PEX**, per the [R0037 final certificate](https://github.com/theislampill/salah_widget/issues/104#issuecomment-6844814360). The limitations stay documented, not repaired.
- **Original catalogue contract** ([C15 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/v1/config.js#L132-L177); carried forward for reference, not re-derived):
  - States: no V1/latch; latch set; valid imported; no import; V1 record cleared
  - Transitions: when V1 absent and latch absent, set latch before inspecting root record; import only valid version1 record; later loads never retry root import once latch set; existing V1 record wins; clear sets latch then removes V1 key, preserving root key
  - Invariants: Reset must not later re-seed V1 from another surface; immutable root-to-V1 compatibility behavior is retained
  - Recovery: Storage exceptions return null/error. A transient failure after latch write can suppress later import; this ordering also intentionally prevents future root reseeding.
  - Original evidence: Source inspection; no historical suite rerun
  - Original remaining risk: Frozen surface: changes need separate owner authority and compatibility test plan.

<a id="ism-v1-002"></a>
### ISM-V1-002 — Frozen v1 configuration apply and boot without generation ownership

Original audit: **C16** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **PEX / IMS / UNK** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id C16); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Frozen v1 configuration apply and boot without generation ownership (frozen compatibility snapshot).
- **Sources.** `v1/index.html` ~L2166ff
- **State dimensions.** as original catalogue
- **Invariants.** bytes frozen
- **Invalid, duplicate, stale or concurrent risks.** CF07: location changes do not invalidate earlier data or settings work
- **Status evidence.** D: limitation record in `docs/V1_PRESERVATION.md` (R0037) · I: as original · V: byte verification only; behaviour not tested in this audit — unknown or insufficient evidence
- **Work orders.** none (`v1/` byte-unchanged f71fef6c → 363c3e53; frozen by AGENTS)
- **Accepted evidence.** `tools/verify_v1.py` byte verification; none behavioural
- **Tests.** `tests/v1_browser.py` exists but was not examined or run in this audit; no Node test targets this machine
- **Unknowns.** current public V1 bytes after 2026-10-14 (not re-read). Deployment record: the deployed Pages artifact of merge `06772824` contained the four V1 public files byte-identical to the tree, and earlier public readbacks exist (`docs/V1_PRESERVATION.md` "Public deployment record", R0037); `VERSION.json`'s "pending" line is frozen historical text
- **Disposition (R0037).** Frozen compatibility variant: limitations documented in [`docs/V1_PRESERVATION.md`](docs/V1_PRESERVATION.md#known-limitations-of-the-frozen-copy) (R0037); not re-engineered; any repair needs explicit owner authority (DG1). Not resolved.
- **Status accepted (R0037, issue 104).** D / I / V **PEX / IMS / UNK**, per the [R0037 final certificate](https://github.com/theislampill/salah_widget/issues/104#issuecomment-6844814360). The limitations stay documented, not repaired.
- **Original catalogue contract** ([C16 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/v1/index.html#L593-L632); carried forward for reference, not re-derived):
  - States: resolve; coarse pending; configured; saving; resetting; fetching; rendering; manual location needed
  - Transitions: apply optionally persists, binds globals, clears datasets and starts weather/prayer; loop start is idempotent; reset clears visible/cache state but neither cancels nor epochs existing network operations; coarse boot completion binds after await without a user-edit ownership token
  - Invariants: A response derived from a previous configuration must not mutate a newer configuration or cache under its key
  - Recovery: Save failure is surfaced while in-memory config still applies; data failures leave error/stale paths; old pending operations remain live.
  - Original evidence: Exact mutable-global/await trace; native current apply reset finding belongs to root
  - Original remaining risk: No browser reproduction; externally scheduled operation timing is modeled by source, not measured. Do not silently backport.
- **Findings.** [PRA-F-18](docs/audit/post-rlgwo/FINDINGS.md#pra-f-18)

<a id="ism-v1-003"></a>
### ISM-V1-003 — Frozen v1 prayer cache, retry, tomorrow and rollover

Original audit: **C17** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **PEX / PEX / UNK** · Historical disposition: *implemented but not fully verified*

*Status carried forward from the original catalogue at `f71fef6c` (id C17); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Frozen v1 prayer cache, retry, tomorrow and rollover (frozen compatibility snapshot).
- **Sources.** `v1/index.html` ~L743ff
- **State dimensions.** as original catalogue
- **Invariants.** bytes frozen
- **Status evidence.** D: limitation record in `docs/V1_PRESERVATION.md` (R0037) · I: as original · V: byte verification only; behaviour not tested in this audit — unknown or insufficient evidence
- **Work orders.** none (`v1/` byte-unchanged f71fef6c → 363c3e53; frozen by AGENTS)
- **Accepted evidence.** `tools/verify_v1.py` byte verification; none behavioural
- **Tests.** `tests/v1_browser.py` exists but was not examined or run in this audit; no Node test targets this machine
- **Unknowns.** current public V1 bytes after 2026-10-14 (not re-read). Deployment record: the deployed Pages artifact of merge `06772824` contained the four V1 public files byte-identical to the tree, and earlier public readbacks exist (`docs/V1_PRESERVATION.md` "Public deployment record", R0037); `VERSION.json`'s "pending" line is frozen historical text
- **Disposition (R0037).** Frozen compatibility variant: limitations documented in [`docs/V1_PRESERVATION.md`](docs/V1_PRESERVATION.md#known-limitations-of-the-frozen-copy) (R0037); not re-engineered; any repair needs explicit owner authority (DG1). Not resolved.
- **Status accepted (R0037, issue 104).** D / I / V **PEX / PEX / UNK**, per the [R0037 final certificate](https://github.com/theislampill/salah_widget/issues/104#issuecomment-6844814360). The limitations stay documented, not repaired.
- **Original catalogue contract** ([C17 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/v1/index.html#L734-L759); carried forward for reference, not re-derived):
  - States: cached; fetch retry1/2/3; today admitted; tomorrow pending; rollover stale; rollover pending
  - Transitions: cache date match immediately renders; fetch retries with900/1800ms delays and accepts timings without current-date/owner/schema fencing; fetchTimings updates global timezone; completion saves using current mutable cacheKey; after evening, missing tomorrow triggers a retry chain; failure clears flag so another render retries; rollover has60second retry guard
  - Invariants: Date, location, method, school, timezone and cache-key identity must travel with each admitted result
  - Recovery: No fetch timeout/abort; three attempts then caller catch; today missing gives error, rollover keeps stale display. Old completion can clear busy flags or overwrite current data.
  - Original evidence: Static trace URL capture -> await -> global tz/saveCache; root current prayer lane owns modern protocol
  - Original remaining risk: FrozenV1, permissive provider/date sinks and unbounded waits remain; no network or schema fuzz suite run.

<a id="ism-v1-004"></a>
### ISM-V1-004 — Frozen v1 weather current/forecast acquisition

Original audit: **C18** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **PEX / PEX / UNK** · Historical disposition: *implemented but not fully verified*

*Status carried forward from the original catalogue at `f71fef6c` (id C18); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Frozen v1 weather current/forecast acquisition (frozen compatibility snapshot).
- **Sources.** `v1/index.html` ~L771ff
- **State dimensions.** as original catalogue
- **Invariants.** bytes frozen
- **Status evidence.** D: limitation record in `docs/V1_PRESERVATION.md` (R0037) · I: as original · V: byte verification only; behaviour not tested in this audit — unknown or insufficient evidence
- **Work orders.** none (`v1/` byte-unchanged f71fef6c → 363c3e53; frozen by AGENTS)
- **Accepted evidence.** `tools/verify_v1.py` byte verification; none behavioural
- **Tests.** `tests/v1_browser.py` exists but was not examined or run in this audit; no Node test targets this machine
- **Unknowns.** current public V1 bytes after 2026-10-14 (not re-read). Deployment record: the deployed Pages artifact of merge `06772824` contained the four V1 public files byte-identical to the tree, and earlier public readbacks exist (`docs/V1_PRESERVATION.md` "Public deployment record", R0037); `VERSION.json`'s "pending" line is frozen historical text
- **Disposition (R0037).** Frozen compatibility variant: limitations documented in [`docs/V1_PRESERVATION.md`](docs/V1_PRESERVATION.md#known-limitations-of-the-frozen-copy) (R0037); not re-engineered; any repair needs explicit owner authority (DG1). Not resolved.
- **Status accepted (R0037, issue 104).** D / I / V **PEX / PEX / UNK**, per the [R0037 final certificate](https://github.com/theislampill/salah_widget/issues/104#issuecomment-6844814360). The limitations stay documented, not repaired.
- **Original catalogue contract** ([C18 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/v1/index.html#L761-L808); carried forward for reference, not re-derived):
  - States: no sample; cached; busy; fresh; throttled; stale; forecast simulation
  - Transitions: load sample under six hours; request if not busy, not fresh15min, and last attempt at least60sec; fetch captures URL; completion writes elevation/current sample and caches using current mutable coordinates; hourly epoch conversion uses current tz; simulation override bypasses network; advancing simulation mutates from forecast track
  - Invariants: Busy/fresh flags and accepted data should belong to one location generation; zero-valued latitude/longitude are valid coordinates
  - Recovery: catch is silent, finally clears wxBusy; no timeout. Reset changes timestamps/data but does not clear pending busy ownership. Coordinate0 is excluded by truthiness guard.
  - Original evidence: Static lines773-805; no broad legacy tests rerun
  - Original remaining risk: Future cached timestamps and old-track/current-tz mixes not dynamically reproduced. Frozen owner approval required.

<a id="ism-v1-005"></a>
### ISM-V1-005 — Frozen v1 radar manifest, tile and freshness acquisition

Original audit: **C19** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **PEX / IMS / UNK** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id C19); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Frozen v1 radar manifest, tile and freshness acquisition (frozen compatibility snapshot).
- **Sources.** `v1/index.html` ~L816ff
- **State dimensions.** as original catalogue
- **Invariants.** bytes frozen
- **Status evidence.** D: limitation record in `docs/V1_PRESERVATION.md` (R0037) · I: as original · V: byte verification only; behaviour not tested in this audit — unknown or insufficient evidence
- **Work orders.** none (`v1/` byte-unchanged f71fef6c → 363c3e53; frozen by AGENTS)
- **Accepted evidence.** `tools/verify_v1.py` byte verification; none behavioural
- **Tests.** `tests/v1_browser.py` exists but was not examined or run in this audit; no Node test targets this machine
- **Unknowns.** current public V1 bytes after 2026-10-14 (not re-read). Deployment record: the deployed Pages artifact of merge `06772824` contained the four V1 public files byte-identical to the tree, and earlier public readbacks exist (`docs/V1_PRESERVATION.md` "Public deployment record", R0037); `VERSION.json`'s "pending" line is frozen historical text
- **Disposition (R0037).** Frozen compatibility variant: limitations documented in [`docs/V1_PRESERVATION.md`](docs/V1_PRESERVATION.md#known-limitations-of-the-frozen-copy) (R0037); not re-engineered; any repair needs explicit owner authority (DG1). Not resolved.
- **Status accepted (R0037, issue 104).** D / I / V **PEX / IMS / UNK**, per the [R0037 final certificate](https://github.com/theislampill/salah_widget/issues/104#issuecomment-6844814360). The limitations stay documented, not repaired.
- **Original catalogue contract** ([C19 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/v1/index.html#L809-L843); carried forward for reference, not re-derived):
  - States: throttled; manifest pending; tile pending; sample accepted; stale/none
  - Transitions: ten-minute throttle is stamped before manifest request; last past frame selected; coordinates are read after manifest await, then image tile/canvas alpha sample determines precipitation; receipt wall time is stamped on acceptance;20min expiry uses receipt time rather than source frame time
  - Invariants: Accepted tile must belong to current location and source-frame age must not be disguised as receipt freshness
  - Recovery: Image error becomes zero sample; image success/body fetch has no independent timeout; catch retains previous result and finally clears busy. Reset does not invalidate old request; coordinate0 guard also suppresses valid sites.
  - Original evidence: Static async coordinate/time ordering
  - Original remaining risk: No native canvas/CORS/fresh-frame qualification; frozen approval boundary applies.

<a id="ism-v1-006"></a>
### ISM-V1-006 — Frozen v1 modal editing, lookup, GPS and Reset

Original audit: **C20** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **PEX / IMS / PEX** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id C20); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Frozen v1 modal editing, lookup, GPS and Reset (frozen compatibility snapshot).
- **Sources.** `v1/index.html` ~L2302-2451
- **State dimensions.** as original catalogue
- **Invariants.** bytes frozen
- **Invalid, duplicate, stale or concurrent risks.** CF07; CF08: `_resetLocal` ~L2421-2428 ignores the `clearLocal` result and says "Local settings cleared."
- **Status evidence.** D: limitation record in `docs/V1_PRESERVATION.md` (R0037) · I: as original · V: CF08 characterised by `tests/v1_limitations.test.cjs` (3 cases, VM, exact frozen source; a limitation witness, not a fix); the rest of the machine untested
- **Work orders.** none (`v1/` byte-unchanged f71fef6c → 363c3e53; frozen by AGENTS)
- **Accepted evidence.** `tools/verify_v1.py` byte verification; none behavioural
- **Tests.** `tests/v1_limitations.test.cjs` (R0037, CF08 Reset-truth witness); `tests/v1_browser.py` exists but was not run for this entry
- **Unknowns.** current public V1 bytes after 2026-10-14 (not re-read). Deployment record: the deployed Pages artifact of merge `06772824` contained the four V1 public files byte-identical to the tree, and earlier public readbacks exist (`docs/V1_PRESERVATION.md` "Public deployment record", R0037); `VERSION.json`'s "pending" line is frozen historical text
- **Disposition (R0037).** Frozen compatibility variant: limitations documented in [`docs/V1_PRESERVATION.md`](docs/V1_PRESERVATION.md#known-limitations-of-the-frozen-copy) (R0037); not re-engineered; any repair needs explicit owner authority (DG1). Not resolved.
- **Status accepted (R0037, issue 104).** D / I / V **PEX / IMS / PEX** (V PEX on the CF08 witness `tests/v1_limitations.test.cjs`), per the [R0037 final certificate](https://github.com/theislampill/salah_widget/issues/104#issuecomment-6844814360). The limitations stay documented, not repaired.
- **Original catalogue contract** ([C20 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/v1/index.html#L2283-L2451); carried forward for reference, not re-derived):
  - States: closed; open clean; dirty; search pending; candidate cycle; GPS pending; reset pending; commit
  - Transitions: open populates and increments search sequence; close commits dirty config then hides; manual coordinate edits or changed query do not fence earlier lookup; candidate Enter can cycle old list; GPS/permission await has no session owner; Reset ignores clearLocal result, clears stored error and claims success; later coarse completion can replace newer draft
  - Invariants: Closed/replaced draft must not receive old completion; claimed deletion must agree with actual storage removal; old browser origin is not evidence of live GPS
  - Recovery: Invalid commit preserves prior config silently; geolocation error displays status; reset coarse failure still says cleared. No cancellation on close; delayed focus lacks open-session guard.
  - Original evidence: evidence/probes/configuration/results.json (source-bound VM doubles; no native browser/network/install qualification); Static selection/GPS/close sequencing
  - Original remaining risk: No native focus or permission verification; changing immutable files is not authorized.
- **Findings.** [PRA-F-18](docs/audit/post-rlgwo/FINDINGS.md#pra-f-18)

<a id="ism-v1-007"></a>
### ISM-V1-007 — Frozen v1 real/simulated clock anchor compatibility variant

Original audit: **C21** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **PEX / PEX / UNK** · Historical disposition: *implemented but not fully verified*

*Status carried forward from the original catalogue at `f71fef6c` (id C21); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Frozen v1 real/simulated clock anchor compatibility variant (frozen compatibility snapshot).
- **Sources.** `v1/index.html`
- **State dimensions.** as original catalogue
- **Invariants.** bytes frozen
- **Status evidence.** D: limitation record in `docs/V1_PRESERVATION.md` (R0037) · I: as original · V: byte verification only; behaviour not tested in this audit — unknown or insufficient evidence
- **Work orders.** none (`v1/` byte-unchanged f71fef6c → 363c3e53; frozen by AGENTS)
- **Accepted evidence.** `tools/verify_v1.py` byte verification; none behavioural
- **Tests.** `tests/v1_browser.py` exists but was not examined or run in this audit; no Node test targets this machine
- **Unknowns.** current public V1 bytes after 2026-10-14 (not re-read). Deployment record: the deployed Pages artifact of merge `06772824` contained the four V1 public files byte-identical to the tree, and earlier public readbacks exist (`docs/V1_PRESERVATION.md` "Public deployment record", R0037); `VERSION.json`'s "pending" line is frozen historical text
- **Disposition (R0037).** Frozen compatibility variant: limitations documented in [`docs/V1_PRESERVATION.md`](docs/V1_PRESERVATION.md#known-limitations-of-the-frozen-copy) (R0037); not re-engineered; any repair needs explicit owner authority (DG1). Not resolved.
- **Status accepted (R0037, issue 104).** D / I / V **PEX / PEX / UNK**, per the [R0037 final certificate](https://github.com/theislampill/salah_widget/issues/104#issuecomment-6844814360). The limitations stay documented, not repaired.
- **Original catalogue contract** ([C21 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/v1/index.html#L699-L731); carried forward for reference, not re-derived):
  - States: unanchored; wall-like advancing; fixed simulation; fast simulation; timezone re-anchor
  - Transitions: first call/timezone change captures Date.now or simulation HHMM; subsequent epoch is base plus monotonic elapsed multiplied by timescale; invalid timezone falls back to browser local Date parts; real default also uses monotonic anchor rather than following corrected wall clock
  - Invariants: Displayed calendar/prayer state should use the intended timezone/epoch; simulation must remain explicit
  - Recovery: Timezone change reanchors; no wall-clock jump/suspend reconciliation beyond monotonic clock behavior. Invalid timezone becomes local display rather than fail-closed.
  - Original evidence: Static equations/exception path
  - Original remaining risk: Native sleep/resume/platform monotonic behavior and DST boundary tests not run; timezone fallback can present a plausible unintended clock.

<a id="ism-v1-008"></a>
### ISM-V1-008 — Frozen v1 Moon texture readiness and pending render cache

Original audit: **C22** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **PEX / IMS / UNK** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id C22); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Frozen v1 Moon texture readiness and pending render cache (frozen compatibility snapshot).
- **Sources.** `v1/index.html`
- **State dimensions.** as original catalogue
- **Invariants.** bytes frozen
- **Status evidence.** D: limitation record in `docs/V1_PRESERVATION.md` (R0037) · I: as original · V: byte verification only; behaviour not tested in this audit — unknown or insufficient evidence
- **Work orders.** none (`v1/` byte-unchanged f71fef6c → 363c3e53; frozen by AGENTS)
- **Accepted evidence.** `tools/verify_v1.py` byte verification; none behavioural
- **Tests.** `tests/v1_browser.py` exists but was not examined or run in this audit; no Node test targets this machine
- **Unknowns.** current public V1 bytes after 2026-10-14 (not re-read). Deployment record: the deployed Pages artifact of merge `06772824` contained the four V1 public files byte-identical to the tree, and earlier public readbacks exist (`docs/V1_PRESERVATION.md` "Public deployment record", R0037); `VERSION.json`'s "pending" line is frozen historical text
- **Disposition (R0037).** Frozen compatibility variant: limitations documented in [`docs/V1_PRESERVATION.md`](docs/V1_PRESERVATION.md#known-limitations-of-the-frozen-copy) (R0037); not re-engineered; any repair needs explicit owner authority (DG1). Not resolved.
- **Status accepted (R0037, issue 104).** D / I / V **PEX / IMS / UNK**, per the [R0037 final certificate](https://github.com/theislampill/salah_widget/issues/104#issuecomment-6844814360). The limitations stay documented, not repaired.
- **Original catalogue contract** ([C22 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/v1/index.html#L953-L1022); carried forward for reference, not re-derived):
  - States: textures pending; one texture ready; both ready; pending latest render; render cache hit; painted
  - Transitions: two image onload callbacks extract pixels; both ready flush only latest pending request; render before ready replaces pending parameters; ready render reuses buffer and skips phase change under0.004 with same waxing; image/canvas failure does not set a settled failure flag
  - Invariants: Pending render should eventually have ready or failure outcome; phase-cache identity belongs to actual painted output
  - Recovery: Only synchronous image setup is caught; no image onerror/deadline or async canvas failure recovery. Page reload is practical recovery.
  - Original evidence: Source callback/readiness review; no texture decode or visual rendering
  - Original remaining risk: Frozen inline texture corruption/device canvas failure untested; source only proves missing error transition.

<a id="ism-v1-009"></a>
### ISM-V1-009 — Frozen v1 synthetic star catalogue and projection cadence

Original audit: **C23** · Lane papers: [C](docs/audit/post-rlgwo/lanes/C-config-builder.md) · Status D / I / V: **PEX / IMS / UNK** · Historical disposition: *still implicit or vulnerable*

*Status carried forward from the original catalogue at `f71fef6c` (id C23); not re-derived in this audit. Fields below that are not marked as lane or integrator observations restate that catalogue.*

- **Scope and decision.** Frozen v1 synthetic star catalogue and projection cadence (frozen compatibility snapshot).
- **Sources.** `v1/index.html`; `tools/build_native.py`
- **State dimensions.** as original catalogue
- **Invariants.** bytes frozen
- **Status evidence.** D: limitation record in `docs/V1_PRESERVATION.md` (R0037) · I: as original · V: byte verification only; behaviour not tested in this audit — unknown or insufficient evidence
- **Work orders.** none (`v1/` byte-unchanged f71fef6c → 363c3e53; frozen by AGENTS)
- **Accepted evidence.** `tools/verify_v1.py` byte verification; none behavioural
- **Tests.** `tests/v1_browser.py` exists but was not examined or run in this audit; no Node test targets this machine
- **Unknowns.** current public V1 bytes after 2026-10-14 (not re-read). Deployment record: the deployed Pages artifact of merge `06772824` contained the four V1 public files byte-identical to the tree, and earlier public readbacks exist (`docs/V1_PRESERVATION.md` "Public deployment record", R0037); `VERSION.json`'s "pending" line is frozen historical text
- **Disposition (R0037).** Frozen compatibility variant: limitations documented in [`docs/V1_PRESERVATION.md`](docs/V1_PRESERVATION.md#known-limitations-of-the-frozen-copy) (R0037); not re-engineered; any repair needs explicit owner authority (DG1). Not resolved.
- **Status accepted (R0037, issue 104).** D / I / V **PEX / IMS / UNK**, per the [R0037 final certificate](https://github.com/theislampill/salah_widget/issues/104#issuecomment-6844814360). The limitations stay documented, not repaired.
- **Original catalogue contract** ([C23 at f71fef6c](https://github.com/theislampill/salah_widget/blob/f71fef6ccf7e4efcb57b5a26688d2360461a3253/v1/index.html#L1083-L1170); carried forward for reference, not re-derived):
  - States: unbuilt; built; projected; reprojection required
  - Transitions: boot seeded pseudo-random catalogue, creates elements and initial projection; configuration reset/day change invalidates projected flag; advancing simulation projects on render; ordinary real-time render leaves already-projected stars fixed between invalidation events; moon position updates independently
  - Invariants: Synthetic decorative catalogue is a legacy visual protocol, not the current native catalogue authority
  - Recovery: No independent async operation; construction/projection exception is not locally recovered. Reset/reload reprojects/rebuilds.
  - Original evidence: Exact generator replacement review plus old retained-state loop
  - Original remaining risk: No visual comparison or astronomical accuracy certification; do not infer authoritative stars from the old synthetic construction.

---

## Installer workflows (`ISM-INST`)

Original-audit mapping: C08 → ISM-INST-001, 002, 007; C09 → ISM-INST-003, 004; C10 → ISM-INST-006;
C11 → ISM-INST-004, 005, 006 (superseded); C12 → ISM-INST-006, 007. Lane F re-verified that
entries 001…007 still describe the baseline installer bytes (`install.sh` blob `e2e2640e`,
`install.ps1` blob `28cfdae7`; `git log e4dbf91b..363c3e53 -- install.sh install.ps1` is empty).
ISM-INST-008 was added by the post-RLGWO audit as a partial entry.

## ISM-INST-001: Invocation options and run mode (preview effect boundary)

**Scope and purpose.** Decides whether an invocation may cause any effect beyond local,
read-only discovery and console output. Preview must be offline and effect-free. Normal
mode, including `NO_OPEN`, downloads, stages, copies to the clipboard and asks for
manual confirmation.

**Authoritative sources.**
- [`install.sh`](install.sh): option validation ~L62–64; preview branch ~L840–872.
  DRY_RUN guards in `initialize_staging` ~L190, `cleanup_staging` ~L209, `copy_text`
  ~L262, `select_asset` ~L562, `download_tablissng_asset` ~L595, `validate_asset`
  ~L626, `retain_asset` ~L638, `expand_chromium_asset` ~L655, `download_preset` ~L702,
  `install_tablissng` ~L732 and `show_import_instructions` ~L785. Preview interpreter
  selection is in `firefox_discovery_python` ~L327 (Apple shim avoidance, `-B` at
  ~L382).
- [`install.ps1`](install.ps1): `param` ~L21–30; environment-default validation ~L35;
  preview branch ~L1640–1667. Every effectful helper opens with a `$DryRun` guard, for
  example `Initialize-CompilerNative` ~L58, `Initialize-StagingNative` ~L339,
  `Get-TrustedStagingParent` ~L586, `Download-Asset` ~L1335 and `Copy-Text` ~L789.
- Contract: [R0016](docs/state-contracts/R0016.md), sections "Product behavior under
  qualification" and "Current source-bound receiving". Preview limits are in the
  [R0015 Windows transactions](docs/r0015-artifact-transactions.md) contract under
  "Preview and evidence limits".
- Tests: [`tests/install-preview.py`](tests/install-preview.py),
  [`tests/install-preview.ps1`](tests/install-preview.ps1),
  [`tests/install-entry-native-composition.py`](tests/install-entry-native-composition.py),
  [`tools/qualification/installer_preview_windows_full_entry.py`](tools/qualification/installer_preview_windows_full_entry.py),
  [`tests/install-staging-readonly.py`](tests/install-staging-readonly.py).

**Independent dimensions.**
1. Mode: preview (`DRY_RUN=1` or `-DryRun`) or normal.
2. Opening: open browser pages, or `NO_OPEN` / `-NoOpen`. This dimension is orthogonal
   to mode. In normal mode, `NO_OPEN` still downloads, stages, copies and confirms.
3. Option validity: valid, or refused before discovery.
4. Install source: `github`, `store` or `ask`. The default is `github`.
5. Host: Bash on Linux or macOS; Windows PowerShell 5.1 or PowerShell 7, run either with
   `-File` or through `irm | iex` (see ISM-INST-005).

**Transitions.**

| From | Event | Guard | To |
|---|---|---|---|
| start | Bash: `DRY_RUN`/`NO_OPEN` not 0 or 1, unknown `SALAH_INSTALL_SOURCE`, or any argument | ~L62–64 | refused, exit 1, before discovery |
| start | PS: environment-derived `InstallSource` not ask/github/store | ~L35; `ValidateSet` does not check defaults | refused (throw) before discovery |
| validated | discovery completes | n/a | targets listed (ISM-INST-002) |
| listed | preview | none | per-target plan printed. Exit 0 if at least one target is eligible, otherwise exit 1 |
| listed | normal | n/a | selection prompt (ISM-INST-002), then staging (ISM-INST-004) |
| any preview state | direct call to an effectful helper | helper's own guard | refusal (Bash `return 1`; PS throw, or `$false`/`$null` for clipboard and preset) with no usable path |

**Guards and invariants.**
- Preview returns before terminal acquisition (Bash ~L840 precedes `acquire_terminal`
  ~L874) and before any prompt, staging root, native helper load, network request,
  extraction, preset rewrite, clipboard write, browser open or cleanup.
- Suppressed helpers return no usable path. Suppressed clipboard calls return failure
  (Bash `copy_text` returns 1; PS `Copy-Text` returns `$false`).
- Remote release, version and path facts, and an unresolved `ask` choice, are reported
  as unresolved, never as resolved values.

**Effects.** Preview: local reads of browser profile directories and metadata, and
console output only. Normal: everything described in ISM-INST-004 to ISM-INST-007.

**Failure and interruption.** Preview has no staging state to recover. Bash's EXIT trap
runs during preview, but `cleanup_staging` returns immediately when `DRY_RUN=1` (~L209).
PowerShell's `Clear-OwnedScratch` sits in a `finally` that only begins after the preview
`exit` (~L1699–1741).

**Observed facts.**
- In both installers, every listed staging, admission, transport, clipboard and open
  helper carries a preview guard (source above).
- R0016 records these receipts:
  - Linux preview: run 43173749709, 45 PASS across 61 phases.
  - Native macOS: run 43173749688, all 11 suites, 248 instrument rows.
  - Windows core75 and normal18: run 43171927589.
  - Windows routes8: run 43171927350.
  - Windows full20 on both hosts: run 43220592915. PS7 passed on attempt 1. PS5.1
    passed on attempt 2. PS5.1 attempt 1 is retained as adverse evidence with 0
    installer cases.
- The R0016 final root technical decision admits the premerge evidence within those
  recorded scopes.
- R0016 records limits that remain:
  - `independentHardContainment=NOT_ACQUIRED` on Windows.
  - Global transport telemetry is null. A denied connection is a separate observation
    from proof that no connection was attempted.
  - Windows full-lifecycle before/after comparisons are unequal, because of host startup,
    profile and TEMP activity. Only the held source windows are equal.
  - On Mac, a direct-transport mutant added 41 Python-cache entries, preserved as an
    adverse delta.
  - The combined Linux run 43171927513 remains FAIL 37/45, with eight
    `PRODUCT_ASSERTION_FAILED` ownership refusals. It ran the same installer bytes (see
    [R0016](docs/state-contracts/R0016.md), the "Preserved earlier native evidence" and
    successor-record limits). The 45-PASS / 61-phase result is a later run (43173749709)
    in an owned scaffold. Only the named reused subgroup of 43171927513 is credited.
  - The receiving review did not recount the 248 macOS instrument rows of run
    43173749688.
- The independent security review of the exact tree is recorded in
  [R0016](docs/state-contracts/R0016.md), "Successor receiving and merge record". It
  reports that sandboxed dry-run before/after snapshots were identical and that no stub
  was invoked.
- The same review observed host-level start-up effects in a no-op baseline too. Those
  effects come from the shell, the PowerShell host or a started interpreter, and fall
  outside the installer's no-effect statements. The review assessed macOS Python
  resolution by reasoning only and did not run Apple Bash 3.2.

**Hypotheses.**
- The unequal Windows full-lifecycle comparisons are attributed to host startup and
  profile behaviour, not to installer source. R0016's held-window design supports this
  but does not prove it for every host.

**Unknowns.**
- Whether native Windows startup, profile and module-cache effects can be excluded in
  general. This is not established. R0016 records it as a limit, not as zero effects.
- Host-wide absence of network activity during preview. This is not established.

**Hardening status.**
- Source guards: `enforced and covered by tests` (`tests/install-preview.py`,
  `tests/install-preview.ps1`; clipboard-effect, false-success and null-array mutants
  per R0016).
- Preview boundary within the recorded scopes: `independently verified` (independent
  receivers and the root technical decision cited in
  [R0016](docs/state-contracts/R0016.md); runs above).
- Host-wide zero effects and transport absence: `unresolved` (recorded limits above).
- Environment-default source validation: `enforced and covered by tests` (R0016 full20
  "resolved-source/NoOpen regressions", run 43220592915).

**R0039 (issue 106) update; candidate branch, effective on acceptance.**
- Item 1 (host-wide zero effects and transport absence): **retained as a recorded
  limitation** (owner decision DG-I1 = A). Acquiring hard containment or host-wide
  telemetry is out of scope; the public text must simply not claim it.
- Item 12 (README sentence): **corrected**. The README "Offline local preview" paragraph
  now scopes the zero-effect claim to the installer itself and states that the shell or
  PowerShell host, and on Bash the `python3` used for Firefox discovery, may write their own
  start-up or cache data, and that host-level absence of such effects and of network
  activity is not separately proven. Each sentence is mapped to its R0016 evidence row in
  [R0039](docs/state-contracts/R0039.md), "README sentence map". The pinned-sentence check in
  `tools/qualification/installer_preview_docs.cjs` follows the new wording; the successor
  documentation receipt is hosted run 43481353177 (job `render` success; R39-05/06 MET in R0039).
- Codes unchanged: the documentation now matches the recorded scope; host-wide zero effects
  stay `unresolved`.

---

## ISM-INST-002: Discovery knowledge, target eligibility and selection

**Scope and purpose.** Decides which browser profiles may reach any effectful branch.
R0013 owns this machine. R0015 and R0016 consume its result.

**Authoritative sources.**
- [`install.sh`](install.sh): `firefox_status` ~L361, `discovery_eligibility` ~L470,
  `add_target` ~L500 (delimiter rejection), `detect_targets` ~L515, selection ~L876–910
  and dispatch re-derivation ~L922.
- [`install.ps1`](install.ps1): `Get-ChromiumExtensionStatus` ~L896, `Test-StrictJson`
  ~L942, `Get-FirefoxExtensionStatus` ~L1014, `Get-DiscoveryEligibility` ~L1091,
  `Get-Targets` ~L1102, selection ~L1670–1698 and dispatch re-derivation ~L1707.
- Contract: [R0013](docs/state-contracts/R0013.md), section "Selection, preview and
  handoff".
- Tests: [`tests/install-discovery.py`](tests/install-discovery.py),
  [`tests/install-discovery.ps1`](tests/install-discovery.ps1),
  [`tests/install-discovery-mutations.py`](tests/install-discovery-mutations.py),
  [`tests/install-entry-bash.py`](tests/install-entry-bash.py),
  [`tests/install-entry-held.ps1`](tests/install-entry-held.ps1).

**Independent dimensions.** These are kept separate, not collapsed into one status.
1. Knowledge: `known-new`, `known-neither`, `known-legacy`, `known-both` or `unknown`.
   An `unknown` carries a reason, for example `no-profile`, `profile-unavailable`,
   `metadata-absent`, `metadata-unreadable`, `metadata-encoding`, `metadata-malformed`,
   `metadata-unsupported`, `parser-unavailable`, `parser-failed` or
   `profile-path-unsupported`.
2. Legacy flag (`has_old` / `HasLegacyTabliss`). This flag overrides knowledge.
3. Derived eligibility: `eligible-known`, `unknown-held` or `legacy-refused`.
4. Selection membership: `all`, or an explicit index list. In normal mode, Bash first
   needs a readable controlling terminal (`acquire_terminal` ~L874). Without one, the
   run exits 1 before selection and before any staging.
5. Bash only: a record rejected for a delimiter or newline. It gets no index, cannot be
   selected, and is counted as held only under `all`.

**Transitions and guards.**

| Event | Bash | PowerShell |
|---|---|---|
| Legacy evidence, or `known-legacy`/`known-both` | `legacy-refused` | `legacy-refused` |
| `known-new`/`known-neither` with no legacy flag | `eligible-known` | `eligible-known` |
| Anything else | `unknown-held` | `unknown-held` |
| Empty selection | `all` | `all` |
| Malformed token, leading/trailing/double comma, or unknown index | refused, exit 1, before staging (~L882–891) | the token is silently dropped; if nothing remains, "No valid targets selected", exit 1 (~L1677–1684) |
| Duplicate index | de-duplicated | de-duplicated (membership filter) |
| Zero eligible selected targets | exit 1 before staging (~L910) | exit 1 before staging (~L1695) |
| Dispatch of each target | eligibility re-derived; held and refused targets skipped | same |

**Invariants.**
- A held or refused target never reaches staging initialization, download, extraction,
  clipboard, browser opening or preset dispatch.
- Independently eligible peers remain usable.
- Unknown is never treated as verified absence, within the scope of each detector.
  Firefox metadata failures and missing profiles become `unknown`. Chromium keeps R0013's
  existing detector scope ([R0013](docs/state-contracts/R0013.md) ~L66–70, "Chromium
  retains its existing detector scope"). A PowerShell Chromium profile whose
  `Preferences` read fails therefore still derives its knowledge from the directory
  check alone (see Observed facts).

**Observed facts.**
- One derived predicate per host serves preview, pre-staging counting and dispatch
  (source above).
- R0013 records the Windows rows as re-acquired in run 43146668695. Per `gh run view`,
  that run is on EARLIER bytes: head `ddfb872a`, with `install.ps1` blob `cf353a7f`. Its
  windows-2022 contract-host job passed on attempts 2 and 3. Its windows-2025 job failed
  in all three attempts, and the run's overall conclusion is failure.
- Bash Chromium discovery checks only the `Extensions/<id>` directories. PowerShell also
  reads `Preferences` `extensions.settings`. A locked or malformed `Preferences` read is
  silently swallowed (`install.ps1` ~L921–923). The profile then rests on the directory
  check alone, and with no ID directory it becomes `known-neither` (eligible). This is a
  limitation recorded within R0013's Chromium detector scope, not a violation of the
  scoped invariant above.
- Dispatch re-derives eligibility from the stored discovery record (Bash `TARGETS` row;
  PS target object), not from a fresh disk read. Profile changes after discovery are not
  observed.

**Hypotheses.**
- A legacy Tabliss loaded through "Load unpacked" has a path-derived ID, not the store
  ID. If so, neither detector sees it, and the profile is classified `known-neither`
  (eligible). This is untested here.

**Unknowns.**
- Whether issue 19 row 19-03's strict-selection wording is meant to bind PowerShell. The
  recorded row cites only `install.sh`. PowerShell's lenient token handling cannot
  dispatch held or refused targets.

**Hardening status.**
- Eligibility gating on both hosts: `enforced and covered by tests` (tests above; run
  43146668695; the discovery mutants recorded in [R0013](docs/state-contracts/R0013.md)).
- PowerShell strict selection: `unresolved` (divergence; see Open findings).

**R0039 (issue 106) update; candidate branch, effective on acceptance.**
- Item 4: the token dropping is now **demonstrated**, effect-free, on Windows PowerShell
  5.1.26100.9711 and PowerShell 7.6.9 at installer SHA256 `07671cb9…` (the two exact
  selection statements evaluated against three fixture targets; no installer top level):
  `1,2O`→1, `1,99`→1, `,1`→1, `1,,2`→1,2, `2,2`→2, `99` and `x`→none ("No valid targets
  selected", exit 1). Bash refuses each malformed, empty-segment or unknown token before
  staging (~L880–891). Evidence: `docs/state-contracts/evidence/R0039/ps-selection-tokens-results.json`.
  Impact: user-intent loss only (a typo can only remove targets; held/refused targets are
  re-checked at dispatch).
- Disposition: **retained as a recorded limitation** (owner decision DG-I1 = A; correction C1
  not implemented). Reconsideration trigger: the next installer change for any other reason.
- Ownership note: R0013's body assigns "Windows parsing/selection" to R0014, whose body and
  certificate cover parsing and release-asset selection only; target-number validation on
  Windows is therefore unowned (issue 106 section 2). Codes unchanged.

---

## ISM-INST-003: Staging-parent trust decision

**Scope and purpose.** Decides whether a parent directory may hold a private root. On
POSIX it decides for the scratch parent (`TMPDIR`, or `/tmp`) and the retained parent
(`HOME`). On Windows it decides for `%TEMP%` and `%USERPROFILE%` staging, and separately
for the compiler's native temporary path.

**Authoritative sources.**
- [`install.sh`](install.sh): `trusted_parent` ~L97–150 and `path_identity` ~L87.
- [`install.ps1`](install.ps1): `Get-TrustedStagingParent` ~L585, which calls
  `StageNative.RequireLocalAclVolume` ~L464 and `StageNative.Read` ~L493. Compiler
  parent: `New-StagingCompilerContext` ~L167 and `Read-CompilerPathFacts` ~L91.
- Contracts: [R0015](docs/state-contracts/R0015.md), "Installer corrections round (B1,
  B2, section B controls)"; [R0015 Windows transactions](docs/r0015-artifact-transactions.md),
  "Ownership boundary".
- Tests: [`tests/install-staging-parent.py`](tests/install-staging-parent.py),
  [`tests/install-linux-owner.py`](tests/install-linux-owner.py),
  [`tests/install-staging-owner.ps1`](tests/install-staging-owner.ps1),
  [`tests/install-staging-windows.ps1`](tests/install-staging-windows.ps1),
  [`tests/install-volume-policy.ps1`](tests/install-volume-policy.ps1),
  [`tests/install-volume-mutations.py`](tests/install-volume-mutations.py).

**Independent dimensions.**
1. Spelling validity. POSIX: the path is absolute, has no newline, and has no empty,
   `.` or `..` component. Windows: a drive-letter path with no control characters,
   colons or ambiguous trailing spaces or dots.
2. Link admission. POSIX only: a symlink in the supplied spelling is admitted only if it
   is root-owned and its container is root-owned and not group- or other-writable.
3. Ancestor trust. Every component must be owned by root or the user (POSIX), or by the
   user, SYSTEM, Administrators or TrustedInstaller (Windows), with no foreign
   replacement grant.
4. Final-parent rule. Self-owned and not group- or other-writable. On POSIX, a
   root-owned sticky directory is allowed for scratch only. On Windows, the owner may be
   the user, SYSTEM or Administrators, and the DACL may grant no other writer.
5. Volume. Windows only: local, NTFS, with persistent ACLs.
6. Physical identity. POSIX resolves once with `pwd -P` and re-verifies. Windows compares
   the final handle path for aliasing and leases every component.

**Transitions.** The decision is a single pass: `spelling-checked → links-checked →
resolved → ancestors-walked → final-rule → admitted | refused`. Any failure refuses, and
initialization then fails. Bash reports "Automatic staging is unavailable…" and exits 1
(~L911). PowerShell throws inside the `try` at ~L1699.

**Authorized actors and ownership.** Only the invoking user's own token. Administrators
and processes already running as the same user are outside the isolation claim (see
[R0015 Windows transactions](docs/r0015-artifact-transactions.md)).

**Invariants.**
- No fallback to a shared directory.
- On POSIX, everything after resolution inspects only the physical path.
- On Windows, the ancestor leases stay open for the whole attempt.

**Observed facts.**
- B1 and B2 are described in [R0015](docs/state-contracts/R0015.md).
- In run 43162309006, at installer SHA256 `288d8ba1…` and `4d1818f8…`:
  - Windows owner controls passed 50/50 per host, and the owner mutants were 4/4 killed.
  - Real default `USERPROFILE` and `TEMP` were admitted on windows-2022 and
    windows-2025.
  - Every default `TMPDIR` candidate was admitted on macos-15 and ubuntu-24.04.
- Run 43158222646 concluded success. Its replay of the old Bash bytes (blob `d7f8267d`)
  produced the EXPECTED failures of the macOS default-environment positives, which is
  the discriminator showing that B2 is needed.
- Delta against accepted main `3b0e6141`, from `git diff`:
  - The PowerShell staging and trust functions are textually unchanged.
  - In Bash `trusted_parent` and `verify_root`, only the field reads changed, from
    here-strings to process substitution.
  - The same R0016 change converted the other here-strings and here-documents to pipes or
    process substitution. That covers the embedded Python in `firefox_status`,
    `select_asset`, `validate_asset`, `expand_chromium_asset` and `download_preset`, the
    record reads in `detect_targets`, `download_tablissng_asset` and the selection and
    dispatch loops, and the two `cat` text blocks.
  - `discovery_path_output` and `firefox_discovery_python` are new (preview-only), not
    converted.
  - This is the Apple Bash 3.2 area. On the final bytes, it is covered natively by the
    R0016 macOS run 43173749688 suites, as recorded in the R0016 posix report:
    install-bash 26, entry-bash 25, staging-native 9, staging-parent 23, read-only 6 and
    preview 46. The R0015 job `posix (macos-15, Darwin)` in 43239081990 was never run.
- The R0015 suites were re-run on the R0016 installer bytes at head `dfff0f8f`:
  - Run 43239081990 is green on Linux and on windows-2022 and windows-2025, including
    the owner/archive controls, the default-environment gates and the standard-user
    observation. `environment-posix (macos-15)` was green on attempt 3.
  - Run 43239087955 passed the staging-parent suite on ubuntu-24.04 and macos-15.
  - Both runs are recorded in [R0016](docs/state-contracts/R0016.md), "Successor
    receiving and merge record".
- `posix (macos-15, Darwin)` in run 43239081990 never acquired a runner, and that run's
  overall conclusion is failure. The R0015 job's own macOS run is absent and is not
  evidence. The macOS native staging suites on the final bytes come from the R0016 run
  43173749688 instead (R0039 derivation below).
- R0039 (issue 106) derivation, re-performed at base `846952ba`
  ([transcript](docs/state-contracts/evidence/R0039/a1-macos-derivation.txt)):
  `git rev-parse 8a360f54:install.sh` = `e2e2640e…`, the merged blob (also at `dfff0f8f`,
  `363c3e53` and `846952ba`); `git diff --stat 8a360f54` to `363c3e53`, `dfff0f8f` and
  `846952ba` over `install.sh`, `tools/qualification/installer_native.py` and the nine Bash
  suites it runs (bash, entry-bash, discovery, detectors, discovery-mutations, mutations,
  builder, staging-native, staging-parent) is empty; in `installer_native.py` L217–230 the
  Darwin `--phase r0016` suite set is a strict superset of `--phase r0015` (r0016 adds
  read-only staging and preview), and the R0015 workflow's macOS job runs `--phase r0015`;
  `gh run view 43173749688` = "R0016 actual macOS installer qualification", head
  `8a360f54`, job `darwin` success; the R0016 POSIX receiving report lists its eleven suites
  on Apple `/bin/bash` 3.2.57, including native staging lifetime/admission 9 and
  staging-parent admission 23. The 248 rows were not recounted (as R0016 also states).
- The Windows staging parent (`$env:TEMP`) and the compiler parent
  (`[IO.Path]::GetTempPath()`, which prefers `TMP`) are read from different sources.
  Each is admitted independently.

**Hypotheses.**
- A root-created link to a physical name that contains a newline passes the
  supplied-spelling newline check. R0015 records this as theoretical and root-only.

**Unknowns.**
- Domain-joined, roaming and Windows 10 profiles, recorded as NOT DONE in R0015.
- macOS extended ACLs. The mode-only checks do not consider them (pre-existing, NOT
  DONE).

**Hardening status.**
- B1/B2 final-parent rules: `independently verified` for bytes `288d8ba1`/`4d1818f8`
  (run 43162309006; independent reviews of `852d026c` recorded in R0015).
- Same rules on the merged bytes: `enforced and covered by tests`. Re-run in 43239081990
  (Windows owner controls; default environments on Linux, Windows and macos-15) and
  43239087955. The macOS native staging and staging-parent suites were re-run natively on
  Apple Bash 3.2 at the merged installer bytes in 43173749688 (phase r0016 ⊇ r0015;
  corrected by R0039, issue 106; the former "not re-run" statement contradicted this
  entry's own observed facts).
- Private-child owner term (`$private` / `privateAcl` require owner = user):
  `enforced in code`. R0015 records that no mutant pins it.
- Refusal-message wording ("not owned by this user"): `unresolved`. It under-describes
  the admitted owner set. This is recorded in R0015's NOT DONE follow-up list
  ([R0015](docs/state-contracts/R0015.md), "Recorded follow-ups, NOT DONE").
- The transaction contract's former "self-owned immediate parent" sentence: corrected in
  [the R0015 Windows transactions contract](docs/r0015-artifact-transactions.md) to state
  the current rule; now `documented`.

**R0039 (issue 106) dispositions; candidate branch, effective on acceptance.**
- Item 3 (macOS record): **corrected** above and in ISM-INST-004/006 and Open findings.
- Item 5 (no mutant pins the private-child owner term; refusal text under-describes the
  owner set): **retained** under R0015's NOT DONE follow-ups. No behaviour defect; the
  mutant needs native Windows ACL hosts, and a wording-only change would trigger installer
  requalification.
- Item 6 (newline check only on the supplied spelling): **retained**. It needs a
  root-created link, which is outside the same-user isolation claim.
- Codes unchanged.

---

## ISM-INST-004: Private staging attempt (roots, identity, cleanup, interruption)

**Scope and purpose.** Governs the per-invocation pair of private roots. The scratch
root is transient and deleted after identity checks. The retained bundle root persists
for manual use. This machine also governs what cleanup may delete.

**Authoritative sources.**
- [`install.sh`](install.sh): `initialize_staging` ~L189, `verify_root` ~L152,
  `guard_owned_path` ~L165, `cleanup_staging` ~L208, `finish_installer` ~L214, and the
  traps ~L221–223. The `WORK_ROOT`, `WORK_ID`, `BUNDLE_ROOT` and `BUNDLE_ID` globals are
  set at ~L40–41.
- [`install.ps1`](install.ps1): `Initialize-Staging` ~L693, `Assert-OwnedStagingPath`
  ~L608, `Clear-OwnedScratch` ~L727, and the `try`/`finally` around dispatch
  ~L1699–1741.
- Contracts: [R0015](docs/state-contracts/R0015.md) and
  [R0015 Windows transactions](docs/r0015-artifact-transactions.md), "Manual files and
  lifetime".
- Tests: [`tests/install-bash.py`](tests/install-bash.py),
  [`tests/install-staging-native.py`](tests/install-staging-native.py) (exit, failure,
  INT and TERM boundaries), [`tests/install-mutations.py`](tests/install-mutations.py),
  [`tests/install-powershell-transactions.ps1`](tests/install-powershell-transactions.ps1),
  [`tests/install-staging-windows.ps1`](tests/install-staging-windows.ps1).

**Independent dimensions.**
1. Attempt status. Bash: unset, then initialized. PS `StagingAttempt.Status`:
   `initializing`, `active`, `initialization-failed` or `closed`.
2. Scratch root: absent, created and unverified, verified, or deleted or retained.
3. Retained root: absent, created and unverified, or verified. It is never deleted by
   the installer.
4. Leases (PS): ancestor and root handles, live or disposed.
5. Exit cause: normal exit, failure status, INT (130), TERM (143), or uncatchable
   termination.

**Transitions.**

| From | Event | Guard | To / effect |
|---|---|---|---|
| unset | eligible selection confirmed | trust admitted (ISM-INST-003); Bash requires DRY_RUN=0 and is idempotent (a second call re-verifies both roots, ~L191); only PS throws on re-entry (~L695) | exclusive creation (Bash `mktemp -d` under umask 077; PS `CreateDirectoryW` with a protected DACL at creation), then identity readback |
| created | identity readback fails | n/a | Bash: initialization fails, cleanup refuses deletion, and the root is retained with a warning. PS: `initialization-failed`, leases disposed, cleanup skipped and retained |
| PS `active` (inside `Initialize-Staging`) | creating the `downloads`/`presets` subdirectories fails (~L719–722) | n/a | `initialization-failed`. The already verified scratch is then retained, not deleted (safe, but it leaks) |
| verified | each write | `guard_owned_path` / `Assert-OwnedStagingPath` re-verify root identity and each component | write proceeds, or refusal |
| active | normal end or failure (Bash also INT/TERM) | Bash: the EXIT trap fires after INT/TERM is converted to an exit; PS: `finally` on normal end or a thrown error | scratch is deleted only if the root identity matches (Bash: `verify_root` then `rm -rf`; PS: every descendant private, plus identity, then `Directory.Delete`). Otherwise it is retained with a warning. The retained root is always kept |
| non-zero exit with a bundle | `finish_installer` | n/a | "Partial bundle retained; manual actions remain pending" |
| closed | cleanup invoked again | PS: the `closed` status returns early (~L730) | no-op |
| any | SIGKILL, host or window termination | no handler can run | scratch (and possibly partial candidates) remain in the temporary parent |

**Invariants.**
- Each invocation creates new roots with random names. No earlier root is ever adopted,
  reset or recursively removed.
- Cleanup deletes only the current scratch root after proving its identity.
- The retained root is never deleted by the installer.

**Observed facts.**
- Each invocation's root names are unique: `mktemp -d` templates in Bash, and the
  attempt GUID in PS (~L705–706).
- Bash `verify_root` checks the root's device, inode, owner and mode 0700, but not its
  descendants. `rm -rf` does not follow symlinks.
- PS `Clear-OwnedScratch` walks every descendant through `Get-OwnedStagingFiles` before
  deleting. It releases only the scratch root's own lease first.
- R0015 records that native Apple staging passed nine controls, including INT/TERM
  cleanup (on earlier Bash bytes).
- In run 43162309006, Windows transactions passed 28/28 and staging custody 8/8 per host.
- The R0015 suites were re-run on the R0016 bytes in run 43239081990 (attempt 3): the
  Linux posix job and both Windows jobs were green. The `posix (macos-15, Darwin)` job
  never acquired a runner and is not evidence.
- The Apple native staging and lifetime suite (`tests/install-staging-native.py`, nine
  controls including exit, failure, INT and TERM) did run on the merged Bash bytes: the
  R0016 run 43173749688 at head `8a360f54`, whose `install.sh` blob is the merged
  `e2e2640e…` and whose suite set includes R0015's (see the R0039 derivation in
  ISM-INST-003). The R0016 POSIX receiving report records "retained consumers after
  exit/failure/INT/TERM" and the predictable-root, symlink-admission and retained-deletion
  controls detected on Apple `/bin/bash` 3.2.57. (Corrected by R0039, issue 106; the former
  statement that the Apple INT/TERM evidence still bound earlier Bash bytes was wrong.)
- `trap` covers EXIT, INT and TERM only (~L221–223).

**Hypotheses.**
- A signal that arrives between `mktemp -d` returning and the assignment to `WORK_ROOT`
  or `BUNDLE_ROOT` leaves an unrecorded empty root. PowerShell has the analogous window
  between `New-PrivateStagingDirectory` and assignment to `StagingAttempt.Scratch`: its
  `finally` would see `initializing` and retain the root, without naming its path. This
  is untested.
- Bash probably runs the EXIT trap when it is terminated by an untrapped SIGHUP (a closed
  terminal). This is not covered by a cited test.
- PowerShell Ctrl+C probably still runs the `finally` (pipeline stop), so scratch cleanup
  would follow. No cited test covers it. A TERM-style process kill or a closed window
  runs no `finally` (see Unknowns).

**Unknowns.**
- Leakage after SIGKILL or a closed console. A kill cannot run cleanup. Leaked scratch is
  never adopted by a later run, because names are fresh, but nothing reports or removes
  it. This registry found no NOT DONE record for it in the R0015 ledger.
- Behaviour when INT arrives during the EXIT trap itself (re-entrancy during `rm -rf`).
- PowerShell interruption: no cited test exercises Ctrl+C, process termination or a
  closed console during an active attempt.

**Hardening status.**
- Freshness, confinement and identity-checked cleanup: `enforced and covered by tests`
  (`tests/install-bash.py`, `tests/install-staging-native.py`,
  `tests/install-mutations.py` predictable-root and retained-EXIT-deletion mutants; PS
  transactions and custody in run 43162309006). The Bash rows 21-04, 21-09, 21-10 and
  21-14 in issue 21 carry SATISFIED audit verdicts on earlier bytes.
- Kill-time and interrupt-window leakage: `unresolved` (documented here only).

**R0039 (issue 106) dispositions; candidate branch, effective on acceptance.**
- Item 3: Apple record corrected (Observed facts above).
- Item 7 (kill-time or closed-console scratch leakage; interrupt window before a root is
  recorded): **documented and retained** in [R0039](docs/state-contracts/R0039.md). An
  uncatchable termination cannot run cleanup; fresh random names prevent a later run from
  adopting the leftover; temporary-directory hygiene belongs to the operating system. No
  prior NOT DONE record existed; this is now the record.
- Codes unchanged.

---

## ISM-INST-005: Windows native helper compile and load

**Scope and purpose.** Decides whether the native staging helper type may be compiled
and loaded, and where the compiler may write. Every trust decision in ISM-INST-003,
ISM-INST-004 and ISM-INST-006 runs inside the loaded `SalahInstaller.StageNative` type.

**Authoritative sources.**
- [`install.ps1`](install.ps1): `Initialize-CompilerNative` ~L57 (in-memory P/Invoke
  emit), `New-StagingCompilerContext` ~L167, `Invoke-StagingCompiler` ~L262 (PS5.1
  `csc.exe` through `Diagnostics.Process`; PS7 `Add-Type`), `Clear-StagingCompilerContext`
  ~L228, and `Initialize-StagingNative` ~L338 (type check ~L341, TEMP/TMP redirect and
  restore ~L343–559).
- Contract: [R0015 Windows transactions](docs/r0015-artifact-transactions.md),
  "Ownership boundary"; history in [R0015](docs/state-contracts/R0015.md).
- Tests: [`tests/install-compiler-custody.ps1`](tests/install-compiler-custody.ps1),
  [`tests/install-staging-first-call.ps1`](tests/install-staging-first-call.ps1),
  [`tests/install-volume-policy.ps1`](tests/install-volume-policy.ps1).

**Independent dimensions.**
1. Session type state: whether `SalahInstaller.StageNative` and
   `SalahInstaller.CompilerNative` are already loaded in this process.
2. Compiler context status (`$script:CompilerScratch.Status`): `parent-admission`,
   `candidate`, `owned`, `compiling`, `compiled` or `closed`. Retained outcomes are
   `refused-before-create`, `retained-unproved`, `retained-compilation-failed` and
   `retained-cleanup-failed`.
3. Process environment: TEMP and TMP are redirected to the context and then restored,
   including the originally absent state.

**Transitions.**

| From | Event | Guard | To |
|---|---|---|---|
| type absent | first staging | parent and ancestors admitted, NTFS, token default owner is the user or Administrators | `owned` (exclusive private root and lease) |
| `owned` | compile | TEMP/TMP equal the context path, root empty, invocation not yet started | `compiling`, then `compiled`, then `closed` (verified deletion) |
| `compiling` | compiler failure or timeout | n/a | `retained-compilation-failed` (material kept, location reported) |
| `compiled` | cleanup proof fails | n/a | `retained-cleanup-failed` |
| creation succeeded, readback failed | n/a | n/a | `retained-unproved` |
| type present | any later staging in the same process | `-as [type]` succeeds (~L341) | compilation skipped. The existing type is used without re-verification |

**Invariants.**
- No compiler write precedes parent custody.
- A retained context is never an admitted artifact or bundle.

**Observed facts.**
- The R0015 sixth attempt (run 43028305607) and run 43162309006 report the compiler
  custody suites passing on both hosts. In run 43162309006, the helper compiled under the
  real TEMP on windows-2022 and windows-2025, and under a temporary standard user (a
  non-gating job).
- The README's primary Windows route is `irm … | iex`, which runs in the caller's
  session. A loaded type therefore persists after the run, and any later run in that
  session reuses it (~L341, ~L60–61).
- If compilation fails before `Invoke-StagingCompiler` starts, for example when
  `Add-Type -AssemblyName System.IO.Compression` throws, the context is still labelled
  `retained-compilation-failed`.

**Hypotheses.**
- After the script changes, a later `iex` run in the same session would use the trust
  predicates compiled by the earlier run, so the reused helper could be stale. A type of
  the same name defined by other code in the session would also be trusted. That code
  already runs as the same user, outside the isolation claim.
- Under `iex`, the script's `exit` statements end the hosting session. This is standard
  PowerShell semantics, not observed here.

**Unknowns.**
- Whether issue 20 (R0014) host obligations cover repeated `iex` invocation. Not
  examined.
- Cold-start compiler TEMP effects on hosts other than the qualified runners.

**Hardening status.**
- Compiler custody and environment confinement: `independently verified` for the native6
  scope (run 43028305607; the native6 receiving review in
  [R0015](docs/state-contracts/R0015.md)), and re-run green in 43162309006 on later bytes.
- Session-persistent type reuse: `unresolved` (documented here only).

**R0039 (issue 106) discriminator B1; candidate branch, effective on acceptance.**
- Executed on the executor's Windows 11 workstation (not a qualified runner) with Windows
  PowerShell 5.1.26100.9711 and PowerShell 7.6.9, each under `-File` and under
  `Invoke-Expression` of the probe text, at installer SHA256 `07671cb9…`. Probe and results:
  `docs/state-contracts/evidence/R0039/b1-helper-type-reuse.ps1` and `b1-results.json`.
- Two in-memory copies of the installer's function definitions, S1 and S2, differ only in
  one constant added to the `StageNative` C# class. In one process the real
  `Initialize-StagingNative` of S1 is called, then that of S2.
- With the installer's own compiler custody, both calls refused this workstation's TEMP
  ancestry ("Compiler ancestor permits foreign replacement or has an untrusted owner": the
  profile's temporary directory grants other principals write access). That is the R0015
  fail-closed rule working; the result is inconclusive for B1.
- With the three compiler-custody functions replaced by a fixture that compiles the exact
  C# text handed to `Invoke-StagingCompiler` (custody is not what B1 tests), both hosts and
  both modes observed **S1 after the S2 call**: the type was already loaded, the
  `-as [type]` guard (~L341) skipped compilation, and the fixture compiler was not invoked
  for S2. A single-load S2 control observed S2. **Reuse confirmed** for the decisive guard.
- `exit` inside `Invoke-Expression` in a `-Command` host ended the host with that exit code
  on both hosts (the text after it did not run). An interactive console was not tested.
- Disposition (item 2): **documentation** (README "One-line install": run each install in a
  new PowerShell window) and **retained as a recorded limitation**; correction C2 is not
  implemented (owner decision DG-I1 = A). The reused predicates are those of an earlier
  run of the reviewed installer; a same-named type planted by other code already running as
  the user stays outside R0015's isolation claim. The real-custody variant ran on GitHub
  windows-2022/2025 with PS5.1 and PS7 7.6.6 (run 43481842088): reuse confirmed on every leg (R0039 R39-07 MET).
- The hypothesis above is therefore observed for the guard; codes unchanged.

---

## ISM-INST-006: Artifact admission and publication

**Scope and purpose.** Decides when downloaded or derived bytes become a ready artifact
that may be shown, copied or handed to a browser. The artifacts are the extension
ZIP/XPI, the unpacked Chromium tree and the configured preset.

**Authoritative sources.**
- [`install.sh`](install.sh): `download_tablissng_asset` ~L593, `validate_asset` ~L625,
  `retain_asset` ~L637, `expand_chromium_asset` ~L654 and `download_preset` ~L701.
- [`install.ps1`](install.ps1): `New-ArtifactRecord` ~L1182, `Download-Asset` ~L1334,
  `Test-ExtensionArchive` ~L1245, `StageNative.ReadZipCrcs` ~L429 and `Fingerprint`
  ~L412, `Publish-OwnedFile` ~L1195, `Get-AdmittedArtifact` ~L671,
  `Expand-ChromiumAsset` ~L1371, `Convert-ConfiguredPreset` ~L1453 and `Download-Preset`
  ~L1467.
- Contracts: [R0015 Windows transactions](docs/r0015-artifact-transactions.md), "One
  admission contract", "Supported archive checks" and "Preset schema and preservation".
- Tests: [`tests/install-bash.py`](tests/install-bash.py),
  [`tests/install-powershell-transactions.ps1`](tests/install-powershell-transactions.ps1),
  [`tests/install-archive-controls.ps1`](tests/install-archive-controls.ps1),
  [`tests/install-powershell-mutations.py`](tests/install-powershell-mutations.py).

**Independent dimensions.**
1. Record state. This is explicit in PS and implicit in Bash, where state is the file's
   location and name: a `.asset.*` or `.preset.*` partial, or the final name.
2. Byte proof: length, SHA256, ZIP CRCs, and the declared size and digest when the
   release supplies them (PS only).
3. File identity: volume and file ID in PS; root identity plus component guards in Bash.
4. Location: a scratch candidate, or a retained publication.

**PowerShell transitions** (from the contract, confirmed in source).
- Normal path: `unresolved → downloading → downloaded-unvalidated → validated →
  published → handed-off`, with `retained` at cleanup.
- Failures: `download-failed`, `validation-failed`, `publication-failed` and
  `extraction-failed` remain partial. They are never admitted.
- A same-attempt reuse whose readback has changed becomes `validation-failed`, and the
  artifact is reacquired.
- At cleanup, `published` and `handed-off` become `retained`. Any non-failed, non-retained
  record becomes `cancelled/partial-retained` (~L744–747).
- `Get-AdmittedArtifact` is the single readiness predicate. It requires a unique
  current-attempt record, current identity and unchanged bytes. For an unpacked tree it
  also requires the full file list and each file's digest.

**Bash transitions.**

| Path | Steps and outcome |
|---|---|
| Asset | Exclusive `.asset.*` partial in the scratch root; `curl`; ZIP integrity (`testzip`); rename to the final name. Failure leaves the partial in scratch, which cleanup removes |
| Same-attempt reuse | An existing final file in this attempt's fresh scratch root is revalidated before reuse (~L609–613) |
| XPI | Copied to the bundle as a partial, revalidated, then renamed. An existing bundle copy of the same name in the same attempt is reused without revalidation (~L643) |
| Chromium tree | Every member preflighted, then extracted exclusively into a new `mktemp -d` child. Failure: "partial bundle retained" |
| Preset | Partial in the bundle `presets/`; JSON validated; renamed. Failure leaves the partial in the bundle |

**Invariants.**
- No ready path before validation.
- Publication never overwrites. PS moves to a unique token name. Bash's guarded rename
  is not reached when the destination already exists.
- No cross-invocation cache adoption.
- Preview is never admitted (ISM-INST-001).

**Observed facts.**
- In run 43162309006: archive controls 9/9 and archive mutants 4/4 killed per host
  (backslash guard, digest, declared size, CRC); transaction mutations 22/22.
- R0015's native6 reviews (run 43028305607) cover 13 prerequisites and nine mutant pairs
  per host.
- On the R0016 installer bytes (head `dfff0f8f`), run 43239081990 re-ran the Windows
  transaction and owner/archive suites green on windows-2022 and windows-2025, and the
  Linux posix job green. Its macOS posix job was not acquired and is not evidence. Bash
  admission on Apple hosts did run on these bytes in the R0016 run 43173749688 (same
  `install.sh` blob `e2e2640e…`, unchanged suites; "Bash helpers/basic behavior 26",
  native staging lifetime/admission 9; derivation in ISM-INST-003, corrected by R0039).
- PowerShell shares state through `$script:` variables: `LatestRelease` (release
  metadata, fetched once per run), `WorkRoot`, `DownloadRoot` and `PresetRoot` (set by
  `Initialize-Staging`), and `StagingAttempt`. `StagingAttempt` and `LatestRelease` are
  reset to `$null` at the start of each run (~L52, ~L1140). Under `irm | iex` the
  variables live in the caller's session between runs (see ISM-INST-005).
- Bash `expand_chromium_asset` returns the directory of `sorted(manifests)[0]`, so a
  nested `a/manifest.json` sorts before a root `manifest.json`. PowerShell refuses an
  archive with more than one `manifest.json` and returns the validated manifest's
  directory.
- Bash has no declared-digest or size check and does not require an `https://` download
  URL. The R0015 Windows contract states that it does not certify the original Bash
  obligations.
- Bash `download_preset` rewrites with `str.replace('local=1', hash)` over the whole
  text. It does not validate `SALAH_WIDGET_HASH` characters, and its `read_text` and
  `write_text` normalise line endings. PowerShell rewrites only the canonical token and
  revalidates the fragment. The shipped preset contains `local=1` exactly once.

**Hypotheses.**
- A Bash `SALAH_WIDGET_HASH` containing JSON-escaped quotes could add iframe attributes
  while the result stays valid JSON. The value comes from the invoking user, or from the
  builder command the user copied. Untested.

**Unknowns.**
- Transport behaviour: timeouts, redirect scheme policy, and partial downloads during a
  slow network. R0015 records web-call timeouts as NOT DONE (section C). Bash `curl` sets
  no timeout.

**Hardening status.**
- Windows admission and publication: `independently verified` within the native6 and
  run 43162309006 scopes (R0015 ledger).
- Bash admission (rows 21-06 to 21-09): `enforced and covered by tests`
  (`tests/install-bash.py`; SATISFIED audit verdicts in issue 21 on earlier bytes).
- Bash preset rewrite scope and hash validation: `unresolved` (divergence; see Open
  findings).
- Transport hardening: `unresolved`.

**R0039 (issue 106) dispositions; candidate branch, effective on acceptance.**
- Item 3: Apple admission record corrected (Observed facts above).
- Item 8 (Bash preset whole-text `local=1` replacement, unvalidated `SALAH_WIDGET_HASH`,
  line-ending normalisation): **retained with reason**. The value comes from the invoking
  user, who already controls the shell, or from the builder command, whose fragment is the
  configuration serializer's output: `src/native/config.js` `serialize` (~L190–213) returns
  `URLSearchParams.toString()`, whose form encoding leaves only alphanumerics and `*-._`
  unescaped, so a quote, apostrophe or backslash reaches the command percent-encoded
  (re-confirmed at `846952ba`; the builder's `installCmd` passes `hash()`, builder ~L212,
  ~L435–446). The shipped preset contains `local=1` once, and the result's
  JSON validity is checked.
- Item 9 (publication by rename without post-rename readback): **retained with reason**.
  Same-directory rename inside a verified 0700 private root after `guard_owned_path`; only
  the same user or root can swap it, both outside the claim.
- Item 10 (transport timeouts and redirect policy): **retained** as R0015's recorded NOT
  DONE (owner decision DG-I1 = A; correction C3 not implemented; DG-I2 not activated). By
  source trace, not executed: a stalled transfer would wait until the user interrupts it
  (interruption cleanup is ISM-INST-004); admission still validates the bytes. How the
  host `curl` and both PowerShell versions treat an https→http redirect is not established.
- Codes unchanged.

---

## ISM-INST-007: Manual hand-off and retained bundle

**Scope and purpose.** Decides what the user is told and given for each eligible target,
and what the terminal summary may claim. It covers install-source resolution, clipboard
copying, page opening, acknowledgement and the retained bundle's lifetime.

**Authoritative sources.**
- [`install.sh`](install.sh): `install_tablissng` ~L731, `show_import_instructions`
  ~L784, `open_url` ~L236, `copy_text` ~L260, and the dispatch loop and summary
  ~L914–952.
- [`install.ps1`](install.ps1): `Install-TablissNG` ~L1535, `Show-ImportInstructions`
  ~L1501, `Open-TargetUrl` ~L768, `Copy-Text` ~L788, and the dispatch loop and summary
  ~L1704–1737.
- Contracts: [R0016](docs/state-contracts/R0016.md), "Product behavior under
  qualification"; [R0015 Windows transactions](docs/r0015-artifact-transactions.md),
  "Manual files and lifetime".
- Tests: [`tests/install-powershell-routes.ps1`](tests/install-powershell-routes.ps1),
  [`tests/install-entry-bash.py`](tests/install-entry-bash.py),
  [`tests/install-powershell-transactions.ps1`](tests/install-powershell-transactions.ps1).

**Independent dimensions.**
1. Resolved source per target: `store`, or `github`. `ask` is resolved by a prompt.
2. Artifact availability (ISM-INST-006).
3. Clipboard outcome: copied, or failed (best-effort).
4. Opening: opened, or `NO_OPEN`/`-NoOpen` printing the URL.
5. Acknowledgement: received, or input ended.
6. Preset: staged once per run, with a retry for the next target after a failure.
7. Terminal status: manual action pending, or nothing staged.

**Transitions.**

| Event | Bash | PowerShell |
|---|---|---|
| `ask` with an invalid choice | refused, exit 1 (~L738) | any input other than `2` selects GitHub (~L1544) |
| `store` | open or print the store URL, then ask for Enter | same |
| GitHub download or validation failure | fall back to the store page and acknowledgement | the same, inside the `try` (~L1596–1600) |
| Chromium extraction failure | `expand_chromium_asset` fails, so `install_tablissng` returns 1 and the run exits 1 (~L761, ~L934); partial bundle retained | `Expand-ChromiumAsset` throws inside the same `try` (~L1563), so it falls back to the store page (~L1596–1600) and the run continues |
| Artifact admitted | print the path, try the clipboard, open the manager page, ask for Enter; `ASSET_STAGED=1` | admission re-checked; record set to `handed-off` after the clipboard attempt, then the page opened |
| Acknowledgement input ends | `read_answer` fails, exit 1, partial bundle retained | `Read-Host` behaviour depends on the host (see Hypotheses) |
| Summary with nothing staged | "No files were staged…", exit 1 (~L950) | prints the retained bundle path and exits 0 |

**Invariants.**
- Enter is a user acknowledgement. It never proves that a browser installed or imported
  anything.
- The retained bundle is never deleted, and is never a later run's cache.
- The dashboard-replacement warning is always shown before an import.

**Observed facts.**
- R0016 records routes8 (run 43171927350): explicit store, ask-to-store, ask-to-GitHub
  and default ask-to-GitHub, in both browser families, on both hosts, with zero fallback
  rows. The fallback scope rests on the root-admitted original18/behavior15 reuse.
- `-NoOpen` and `NO_OPEN=1` change only opening (source ~L239 and ~L769).
- In PS, the final `Read-Host` (~L1595) is inside the same `try` as the download and
  hand-off.
- In Bash, an empty explicit `SALAH_WIDGET_PRESET_URL` disables preset staging
  (`${VAR-default}`, ~L24). PowerShell treats an empty variable as unset and uses the
  default URL (~L23).

**Hypotheses.**
- In a non-interactive PowerShell host, the hand-off `Read-Host` throws. The `catch` then
  prints a GitHub fallback warning and opens the store page after the asset was already
  handed off, and the next `Read-Host` ends the run. Traced in source; not executed.

**Unknowns.**
- Whether any test covers PS acknowledgement failure after a hand-off. None was found in
  the cited suites.

**Hardening status.**
- Hand-off re-admission, `NoOpen` semantics and truthful pending wording:
  `enforced and covered by tests` (routes8 run 43171927350; normal18 run 43171927589;
  full20 normal2 run 43220592915).
- Exit-status parity and the non-interactive acknowledgement path: `unresolved`
  (divergence; see Open findings).

**R0039 (issue 106) discriminator B2 and dispositions; candidate branch, effective on
acceptance.** Executed on the executor's Windows 11 workstation with Windows PowerShell
5.1.26100.9711 and PowerShell 7.6.9 at installer SHA256 `07671cb9…`; probes and results in
`docs/state-contracts/evidence/R0039/` (`b2-readhost-eof.ps1`, `b2-noninteractive-entry.ps1`,
`b2-results.json`). The entry runs use the exact `install.ps1` in normal mode inside a
disposable fixture (fixture TEMP/TMP/LOCALAPPDATA/APPDATA/ProgramFiles, one eligible Chrome
and one eligible Firefox fixture profile, argument spies on metadata, download, clipboard and
page opening); `Read-Host` is the host's own.
- **(i) `-NonInteractive`.** The target-selection `Read-Host` (~L1670) throws
  `PSInvalidOperationException` ("… is in NonInteractive mode …") before the `try` at
  ~L1699, on both hosts: no spy fired and no fixture entry was created or removed. The run
  ends before staging, so the hand-off `Read-Host` is never reached.
- **(ii) Redirected input that supplies `all` and then ends.** `Read-Host` returns the
  supplied line and then `$null` at end of input, without throwing, on both hosts (primitive
  probe, three consecutive prompts). The exact entry then selected all targets and reached
  `Initialize-Staging`, which refused this workstation's TEMP ancestry (R0015 fail-closed rule;
  no spy fired, nothing created), so the hand-off was not reached end to end here.
- **Disposition (item 11, non-interactive part):** the registry hypothesis (the hand-off
  `Read-Host` throws, the `catch` opens the store page after a hand-off) is **unreachable as
  stated** on both hosts: a non-interactive host stops at the selection prompt, and ended
  input does not throw. What remains, by the primitive plus source trace: after input ends,
  each later `Read-Host` returns `$null`, so PowerShell treats end of input as an Enter
  acknowledgement and continues (an empty selection reply means `all`, an `ask` reply means
  GitHub), where Bash's `read_answer` fails and exits 1. Enter never proves installation
  (invariant above), so the impact is wording/exit truthfulness only. It joins the recorded
  exit-status divergence. End to end on GitHub windows-2022/2025 with PS5.1 and PS7 7.6.6 (run
  43481842088): hand-off reached, no store page, exit 0 ([R0039](docs/state-contracts/R0039.md) R39-08 MET).
- **Exit parity (item 11):** PowerShell exits 0 with "Manual action pending … Retained bundle:"
  when nothing was staged, where Bash exits 1 ("No files were staged…"). **Retained as a
  recorded limitation** (owner decision DG-I1 = A; correction C4 not implemented).
- **Empty preset URL (item 11):** **documented**. An explicitly empty
  `SALAH_WIDGET_PRESET_URL` disables preset staging in Bash (`${VAR-default}`, ~L24); PowerShell
  treats an empty variable as unset and stages the default preset (~L23). No safety effect.
- Codes unchanged.

---

<a id="ism-inst-008"></a>
## ISM-INST-008: Release metadata and asset selection

Original audit: **new (FND-F-11 omission; R0014 issue 20 behaviour)** · Lane papers: [F](docs/audit/post-rlgwo/lanes/F-installers-build-workflows.md) · Status D / I / V: **EIV / PEX / EEV** · Historical disposition: *new*

- **Scope and decision.** Which TablissNG release asset an installer selects. Partial entry: transitions not traced.
- **Sources.** `install.ps1` `$script:LatestRelease` L1140, `Get-LatestRelease` L1141-1150 (`/releases/latest`), `Select-TablissNgAsset` L1154; `install.sh` `select_asset` L560 (`/releases/latest` L566); `docs/state-contracts/R0013.md` ~L146-151
- **State dimensions.** release metadata {unfetched, fetched once per run}; selected tier — not traced
- **Guards.** not traced
- **Actors and ownership.** installers
- **Effects.** download URL (ISM-INST-006)
- **Invalid, duplicate, stale or concurrent risks.** not assessed
- **Status evidence.** D: R0013 preservation note · I: not examined · V: not examined
- **Work orders.** R0014 (issue 20, PR 48 docs); R0013 preservation constraint
- **Accepted evidence.** none examined in this audit
- **Tests.** not identified
- **Observed facts.** sources located by the integrator
- **Unknowns.** tier order; behaviour on missing or renamed assets; GitHub API failures
- **Status accepted (R0039, issue 106).** D / I / V **EIV / PEX / EEV**, per the [R0039 final certificate](https://github.com/theislampill/salah_widget/issues/106#issuecomment-6862449283). V is EEV because the Bash tier test carries a tier-reorder mutant that must fail.
- **R0039 completion (issue 106; candidate branch, not merged). Traced at `846952ba` (installer bytes unchanged since `e4dbf91b`).**
  - **Dimensions.** (1) Release metadata: `unfetched` or `fetched`. PowerShell: `$script:LatestRelease` is reset to `$null` at each run start (L1140) and `Get-LatestRelease` (L1141–1152) fetches `https://api.github.com/repos/<repo>/releases/latest` once through `Invoke-RestMethod` (no `-TimeoutSec`) and caches it for later targets of the same run; a failed fetch caches nothing, so the next target fetches again. Bash: `select_asset` (L560–591) fetches on every call through embedded Python `urllib` with `timeout=30`; there is no per-run cache. (2) Tier: the first non-empty candidate list in order. (3) Selected object: one asset (`name`, `browser_download_url`), or a refusal.
  - **Tiers (identical on both installers).** Firefox: `.xpi` whose name contains `signed` or `firefox`; then any `.xpi`; then `firefox*.zip`; each excluding `unsigned` and `source`. Chromium: `chrom(e|ium)*.zip`; then `tabliss*.zip`; each excluding `firefox`, `safari` and `source`. Case-insensitive; within a tier, release order. Any other family is refused.
  - **Transitions.** `unfetched → fetched` on the first selection of a run (PS) or of a call (Bash); `fetched → selected(asset)` when a tier is non-empty; `fetched → refused` when the asset list is empty (PS: "has no assets"), no tier matches ("No safe <family> asset …"), or the family is unsupported; a fetch failure is a refusal. A refusal throws (PS) or makes `select_asset` fail (Bash).
  - **Guards.** The tiers above. PowerShell `Download-Asset` (L1337) additionally requires a `.zip`/`.xpi` name and an `https://` download URL, and checks a declared `size` and `sha256:` `digest` when the release supplies them (L1339–1347, L1363). Bash requires a non-empty tag, name and URL and sanitises the path components (L600–603); it has no https rule and no declared-size/digest check. Preview refuses on both (PS L1155, Bash L562).
  - **Failure.** Store fallback on both: PowerShell's `Install-TablissNG` `catch` opens the store page (L1596–1601); Bash `install_tablissng` falls back to the store page when `download_tablissng_asset` fails (L752–757).
  - **Effects.** Network read of release metadata; the selected download URL is consumed by ISM-INST-006, where admission (not selection) decides readiness.
  - **Tests.** PowerShell: `tests/install-powershell-routes.ps1` L30–58 (six selections with object identity, four refusals with exact reasons; routes8 run 43171927350). Bash: `tests/test_install_select_asset.py` (R0039): the exact embedded program with `urlopen` replaced in-process, the same ten rows parsed from the PowerShell test under the parity relation (same selected `name`, or both refuse; message text excluded), the per-call fetch with `timeout=30`, a URL-scheme row recording that Bash selects a non-https URL unchanged, and a tier-reorder mutant that must disagree. 6/6 pass; six disposable source mutants (Firefox and Chromium tier swaps, `source` and `unsigned` exclusions removed, a silent refusal, an unsupported family falling into the Chromium tiers) were all killed (R0039 contract).
  - **Parity.** 10/10 rows agree under the parity relation. Refusal wording differs ("has no assets" / "Unsupported browser family for GitHub release install: safari" on PS; "No safe chromium asset found…" / "Unsupported family: safari" on Bash) and is not part of the relation.
  - **Remaining unknowns.** Whether TablissNG releases currently carry `digest`; redirect scheme handling by the hosts (ISM-INST-006, item 10, retained).

---

## Open findings

This section covers the installer entries. Repository-wide documentary findings are in
[FINDINGS.md](docs/audit/post-rlgwo/FINDINGS.md).

Classification: (a) material acceptance blocker requiring correction; (b) documented and
verified, no change needed; (c) material, but implementation or verification incomplete;
(d) non-blocking, or out of scope for later work.

**(a) Blockers.** None.

**(b) Documented and verified, no change needed.**

| Finding | Entry |
|---|---|
| Preview guards and the whole-entry early return on both hosts, within R0016's recorded scope | 001 |
| Eligibility gating before staging and at dispatch | 002 |
| B1/B2 staging-parent rules; re-run on the merged bytes, the Apple native staging-parent suite in R0016 run 43173749688 (corrected by R0039) | 003 |
| Identity-checked scratch cleanup, and retained bundles through exit, failure, INT and TERM | 004 |
| Windows artifact admission and publication with readback | 006 |
| Transaction contract's final-parent owner rule, now corrected | 003 |
| Apple native staging, lifetime and admission on the merged bytes: run 43173749688 at head `8a360f54` (`install.sh` blob `e2e2640e…` = merged), whose Darwin phase-r0016 suite set includes R0015's, with the runner and suite bytes unchanged to `363c3e53` and `846952ba`. Moved from (c) by R0039 (issue 106; effective on acceptance). Job `posix (macos-15, Darwin)` of run 43239081990 was never acquired and remains non-evidence | 003, 004, 006 |

**(c) Material, but implementation or verification incomplete.**

| Finding | Entry |
|---|---|
| Host-wide zero effects and transport absence in preview are not established: no hard containment, null telemetry, and host start-up effects outside the installer's statements. R0039: retained as a recorded limitation (DG-I1 = A); the README no longer claims them | 001 |
| Session-persistent `StageNative` reuse under `irm \| iex` (stale predicates). R0039 B1: reuse observed for the type guard on PS5.1 and PS7, `-File` and `iex` (compiler custody replaced by a fixture on the executing host); documented in the README and retained (DG-I1 = A; C2 not implemented) | 005 |

**(d) Non-blocking, or out of scope for later work.**

| Finding | Entry |
|---|---|
| PowerShell drops malformed or unknown selection tokens instead of refusing them (Bash refuses). R0039: demonstrated on PS5.1 and PS7; retained (DG-I1 = A; C1 not implemented) | 002 |
| No mutant pins the private-child owner term; the refusal text under-describes the admitted owner set (recorded NOT DONE in R0015). R0039: retained | 003 |
| Newline check only on the supplied spelling (recorded as theoretical in R0015). R0039: retained | 003 |
| Kill-time or closed-console scratch leakage, and the interrupt window before a root is recorded. R0039: now recorded in `docs/state-contracts/R0039.md`; retained | 004 |
| Bash preset rewrite replaces `local=1` across the whole text, does not validate `SALAH_WIDGET_HASH` and normalises line endings; outside the Windows transaction contract. R0039: retained with reason (user-supplied or form-encoded builder value) | 006 |
| Bash publishes with a rename after validating the partial, without a post-rename readback. Same inode in the private root; issue 21 row 21-07 requires validation before publication. R0039: retained with reason | 006 |
| Transport timeouts and redirect policy (recorded NOT DONE in R0015). R0039: retained (DG-I1 = A; C3 not implemented; DG-I2 not activated) | 006 |
| PS exits 0 when nothing was staged (Bash exits 1); PS treats ended input as an acknowledgement (Bash exits 1); empty preset URL differs between hosts. R0039 B2: the former "store fallback after a hand-off" hypothesis is unreachable as stated on PS5.1 and PS7; exit parity retained (DG-I1 = A; C4 not implemented); empty-URL difference documented | 007 |
| ~~README sentence "Preview creates, overwrites and deletes no files or directories" is stronger than the host-level evidence.~~ R0039: corrected; the README scopes the claim to the installer itself and states the host-level limits; pins and pinned-sentence check updated in the same change, successor receipt hosted run 43481353177 (effective on acceptance) | 001 |
| ISM-INST-008 release metadata and asset selection was a partial entry with the Bash tiers untested. R0039: entry completed and `tests/test_install_select_asset.py` added (parity 10/10, tier-reorder mutant) | 008 |

### Final focused sweep (2026-11-12, merged main `e4dbf91b`)

The merged `install.sh` and `install.ps1` were re-read for five transition classes.

1. A refused, held or unknown target reaching staging or download. Not found. Staging
   needs at least one eligible selected target (Bash ~L910–911; PS ~L1695–1700). Each
   dispatch re-derives eligibility and skips held and refused targets before any
   install or preset call (Bash ~L922–931; PS ~L1707–1719).
2. Cleanup acting on a path whose identity was not verified. Not found.
   - Bash `cleanup_staging` deletes only after `verify_root` matches the recorded
     identity (~L210). Bash does not identity-check descendants, but `rm -rf` follows no
     links inside the 0700 root.
   - PS `Clear-OwnedScratch` (~L733–740) and `Clear-StagingCompilerContext` (~L234–252)
     verify the root and every descendant first.
3. A preview path reaching staging, network, clipboard or open. Not found. Both
   installers exit at the preview branch (Bash ~L871; PS ~L1666) before terminal
   acquisition or staging, and every effectful helper is guarded.
4. An artifact used before its admission completed. Not found.
   - Bash consumers receive a path only after validation and rename.
   - PS hand-off re-checks with `Get-AdmittedArtifact` (~L1509, ~L1560, ~L1564).
5. Publication without readback. Not found against an accepted guarantee.
   - PS `Publish-OwnedFile` reads back both the copy and the published file (~L1209,
     ~L1213).
   - Bash validates the partial and renames it without a post-rename readback, which
     is classified (d) above.

No transition was traced end to end that violates an accepted staging, ownership,
transactional-publication or preview no-effect guarantee on the merged bytes.

## PROPOSED — R002F round 8 reconciliation (2026-12-01)

**PROPOSED addendum only. No accepted D / I / V cell, index count or sibling facet is changed. Refs #96.**

The controlling candidate record is [R002F §12](docs/state-contracts/R002F.md#12-round-8-current-scope-and-documentation-reconciliation-2026-12-01), with the [396-atom reconciliation](docs/state-contracts/R002F-closure-reconciliation.md) and [proposed owner decisions](docs/state-contracts/R002F-owner-decisions-proposed.md). This addendum explicitly supersedes the *current applicability* of older R002F no-track retained-model and unconditional full-motion cloud-erasure descriptions, while retaining their historical text and evidence. It does not treat any earlier unmerged label or old-head test as a new candidate result.

| Affected facet | Current proposed clarification | Evidence still required |
|---|---|---|
| ISM-WX-001 / WX-003 acquisition and renewal | Existing loop/gate/slot ownership, source/receipt limits and D-2F-2 option D remain. Units changes reject superseded in-flight bodies. Factual startup rAF/listener and worker failure timeouts are not provider schedulers. | Actual candidate units/offset/request-bound, bootstrap/disposal controls and full registered/independent receipts. |
| ISM-WX-002 factual publication | No-track forecast selection is unavailable. Valid explicit synthetic authority stays separate; its expiry cannot revive a retained current-model preview. The factual candidate and `wxTruth`/header diagnostics carry `previewTrack {state,range,retrievedAt,retrievalAgeMs}`. | Native header/accessibility, missing/old/inside/outside disclosure, fault/recovery and terminal-currentness observations. |
| ISM-WX-005 consumed authority | Immediate receipt/readiness/target and factual/effect withdrawal remains distinct from compatible bounded display-only appearance. Presentation supplies no weather authority. No-timetable establishment is preserved. | Current receipt/expiry/held-pair behavior, actual display evidence and concrete owner timing/visual acceptance. |
| ISM-WX-009 range/age/live return | Before-first/after-last/no usable track → unavailable; never retained current substitution. Track age is informational, not a validity bound. Same-call live return and frozen non-flicker remain. R0034's churn interface is separate. | Actual inside-value parity, all unavailable cases, old-track disclosure, live-return/frozen controls and native crop. |
| ISM-SKY-003 cloud population/display/motion | Population, identity and integrator continue with natural elapsed motion. The earlier cross-time phase-equality wording is superseded. Bounds on acknowledged display progression are separate from authority and motion. | Reseed/reset/jump/duplicate-advance mutant failures, current motion/crops and owner duration/failure/recovery verdicts. |
| ISM-SKY-004 precipitation/profile | Already accepted max<2/absent/disqualified fallback remains; a qualifying strong profile uses the 0.16×max cutoff. Independent factual/effect/scene/receipt permissions never extend with a held sky. | Actual animation phase, masks/AX, recovery and current columns against an older held pair during decode. |
| ISM-SKY-001 / SKY-017 / SKY-030 / SKY-036 display/lifecycle/Sun | Shared displayed state and matched cloud/mask publication require real restore/first-surface and repeated full/reduced Sun checks. A browser-held pre-hide surface is distinct from stale DOM paint. | Three-engine paired current controls, real lifecycle routes, first-frame markers, clip panel and explicit limitations. |
| ISM-MOON-019 / MOON-020 affected restoration/selected-cloud facet | Preserve current geometry, opacity and material; the exact protected material-section scheduling delta is listed, not implicitly approved. No new physical authority is conferred by a selected cloud plane. | Exact-byte owner disposition, native geometry/opacity/material and selected-plane viewing; preserve unrelated accepted lunar facets. |

The November 15 owner affirmation authorizes bounded atmospheric continuity subject to duration, failure-path, physical and visual gates; it expressly does not accept five seconds. Long-decode one-frame cloud removal, diffuse return pop and held stars remain unaccepted observations requiring evidence and disposition. Older proposed A2 architecture/campaign rows and missing 22-file historical custody are not silently imported, retired or declared satisfied.

Use valid dimension vocabulary when acceptance eventually occurs: non-installer implementation facets use EEV/HRS as justified, not the original body's invalid blanket I=EIV. [The conditional registry proposals](docs/state-contracts/R002F-closure-records-proposed.md#proposed-registry-dispositions-no-accepted-cells-change-now) remain proposals. Browser, owner, merge, Pages and certificate/index readback evidence is pending; no status count changes through this addendum.

## PROPOSED R002F round8 presentation and diagnostic follow-up (2026-12-01)

Refs #96. Proposal only; no current D/I/V cell or accepted sibling facet changes.

**PROPOSED — R002F/R0036 diagnostic attribution correction, 2026-12-01.** For the R002F renewal-diagnostic facet of ISM-WX-003, the historical phrase “R0036 audits purity later” is no longer an accurate description of implementation availability: the R0036 DIAG-READ wrapper, renewal-readout controls and attempt-outcome controls are already present on main `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3` and inherited by the round 8 candidate. Current offline evidence is `[ACTUAL_CURRENT_R0036_CASE_RECEIPT_PENDING]`, `[ACTUAL_CURRENT_MUTATION_RECEIPT_PENDING]`, and `[ACTUAL_FINAL_INDEPENDENT_OFFLINE_REVIEW_PENDING]`; its subject and limitations are recorded in R002F §12. The original paragraph remains as historical provenance. This proposed correction changes evidence attribution only: current D/I/V cells, other ISM-WX-003 facets, R0036’s native duties, and the acceptance state of either work order remain unchanged.

A/B/C bounded source repairs now address paired cloud/Sun withdrawal, current stellar joins and current-only diffuse arrival with a completed-return late-reply fence. D gas progression and actual stellar/cache provenance are implemented in `ef0e859e091026e7dca1b82cf0fee0f78dca3659`; author and independent 27/27 results bind its exact frozen source bytes. This supplies scoped offline evidence only and changes no D/I/V cell or acceptance state. Affected facets include ISM-SKY-001/003/017/030/036 and ISM-MOON-019/020, plus the existing R002F weather facets. Final source, complete registered output, native observations and physical/experiential/composed-scene/owner acceptance are [FINAL_SCOPED_FACET_EVIDENCE_AND_AUTHORITY]. Existing historical proposals and accepted scopes remain intact.

The target for a proven non-installer facet uses D/I/V codes EIV/EEV/EIV only where actual evidence supports each dimension. Do not mechanically copy the issue body's installer-only I=EIV, promote a whole machine from a narrow facet, or use this proposal as the accepted registry record.

### Observed R002F dependency attribution on source T; accepted codes unchanged

Refs #96. The earlier proposed correction and historical “R0036 audits purity
later” wording remain preserved. On `de579e9dcfb9f282744c0edf49c9da7fd792d7ab`, tree `9934cf34aa7bf24986cc350eb649984e821b7263`, the complete current
registered run actually passed `r0036-mutations` (28 reported control/mutation outcomes, exit 0;
raw complete log SHA-256 `a3559d1d0a9942c60eb44af904255f3bff05c533d881c9ad6c636648bae5cc2d`) and `r001d-diagnostics`
(21 PASS lines, exit 0; raw log SHA-256 `cd1d560c1a124cfcdbefc1f783de6e43ef3457fa2a3cc885a3c5788acd706393`).
The current source contains the DIAG-READ wrapper, renewal-readout controls
and attempt-outcome controls; the exact individual R002F dependency cases are
bound in the [offline checkpoint](docs/state-contracts/R002F-offline-qualification-de579e9.json)
and its actual registered proof index. The complete independent R2F02–15
offline replay is received as raw SHA-256 `3ed46292524db13f6fcea8dc885ab28e4110e8bf08d53800a3defc5c21e05460`.

This appends current implementation/evidence attribution for the R002F
renewal-diagnostic facet only. It does not certify R0036 whole-order acceptance,
its historical landing sequence, native behavior, either issue's closure, or
any new accepted D/I/V cell. Existing accepted siblings and the original
proposal remain unchanged. Public normalized artifact association and the
actual record-commit semantic readback remain separate required records.
