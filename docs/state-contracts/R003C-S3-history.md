# R003C S3 — Independent history repeat

Refs #126. This record supplies the independent repeat of the S3-01 and S3-01G history/document
investigation. It records repository facts and bounded search results. The owner's disposition and
G-C selection remain pending; this record grants no visual, release or closure acceptance.

## Identities and search bounds

The repeat used PR 181's immutable head
`16aede7e211cdf74a2b5dd6fb7e3504ea2053cb6` (**P**, parent of this offline successor). The authored source moved from root `index.html`
to `src/native/index.html` at CP9. The root-entry history was therefore bounded at the CP9 parent
`3cf6ce2f340623d62beb5f6e7bef378c7aded5fb` (**L**); the native-source and builder histories were
searched through P. Post-CP9 generated root entries were not loaded as historical source owners.

Thirteen `git log -S` queries completed with exit zero. They cover `anticrep`, `.atmo .anticrep`, the
exact grouped hide selector, the visible-corner-Sun gate sentence, `--antix`, `diffuse, azimuthal`,
and the source's anti-solar anchoring comment. The receipt preserves every command, revision, path
list and matching commit. Principal commands can be repeated with P and L expanded to the full
identities above:

```text
git log -S'anticrep' P -- src/native/index.html tools/build_native.py
git log -S'anticrep' L -- index.html
git log -S'.atmo .anticrep' P -- src/native/index.html tools/build_native.py
git log -S'.atmo .anticrep' L -- index.html
git log -S'.atmo .anticrep,.atmo>.sun' P -- tools/build_native.py
git log -S'registered to the VISIBLE corner sun' P -- AGENTS.md
git log -S'--antix' P -- src/native/index.html DESIGN.md OPTICS.md HANDOFF.md
git log -S'--antix' L -- index.html
git log -S'diffuse, azimuthal' P -- src/native/index.html DESIGN.md OPTICS.md HANDOFF.md
```

The document repeat read **126 tracked files at P**: AGENTS, DESIGN, OPTICS, HANDOFF, ARCHITECTURE,
IMPLICIT_STATES; all Markdown under `docs/real-sky/` including its archive, integration,
qualification and evidence records; `docs/real-sky/DAG_LEDGER.json`; direct state-contract Markdown;
and the tracked Markdown plans and installer plan/custody. The case-insensitive expression was
`anticrep|anti[- ]solar|gate[ -]?c\b|registered to the VISIBLE corner sun`. There were **107 matching
lines in 13 files**. Matching passages and their surrounding context were reviewed. The receipt
enumerates all 126 paths with Git blob IDs, SHA-256 hashes, line counts and matching line numbers.
Recursive state-contract evidence archives, nontext payloads and issue comments are outside this
search boundary. No issue comments were read.

The [repeat receipt](../real-sky/evidence/R003C/s3-history-repeat.json) has SHA-256
`c44f7bf07b9e90d949e4cf8491a472a55f84f9c5617a4d0bf56287394cf0f58c`.

## Findings from the introducing changes

| Change | Direct evidence | Finding and limit |
|---|---|---|
| `1399ce13f719ec5bd97336e6051ef73f7c633fcd` | [Then-root Belt CSS](https://github.com/theislampill/salah_widget/blob/1399ce13f719ec5bd97336e6051ef73f7c633fcd/index.html#L52) and [publisher](https://github.com/theislampill/salah_widget/blob/1399ce13f719ec5bd97336e6051ef73f7c633fcd/index.html#L831) | `--antix` already mirrored the timetable Sun x for the Belt of Venus before the anticrepuscular layer existed. Its name does not establish a physical-camera projection. |
| `6bde513336976609186d8b92d9863c0062fe7f16` | [Fan CSS](https://github.com/theislampill/salah_widget/blob/6bde513336976609186d8b92d9863c0062fe7f16/index.html#L96), [producer and force](https://github.com/theislampill/salah_widget/blob/6bde513336976609186d8b92d9863c0062fe7f16/index.html#L1475), [publication](https://github.com/theislampill/salah_widget/blob/6bde513336976609186d8b92d9863c0062fe7f16/index.html#L1607) | This introduces the 122% fan, `antiCrep=ray*0.5`, the 0.8 force and the 0.8 publication factor. The source comment describes faint opposite-Sun shafts and antisolar convergence. It supplies the historical presentation rationale, without proving the CSS point implements that projection. |
| `91d0fc1995d3cd335868ae483977774b7782f107` | [Gate C](https://github.com/theislampill/salah_widget/blob/91d0fc1995d3cd335868ae483977774b7782f107/AGENTS.md#L50), [DESIGN Sun layers](https://github.com/theislampill/salah_widget/blob/91d0fc1995d3cd335868ae483977774b7782f107/DESIGN.md#L109), [source anchoring comment](https://github.com/theislampill/salah_widget/blob/91d0fc1995d3cd335868ae483977774b7782f107/index.html#L1622), [OPTICS group and heading](https://github.com/theislampill/salah_widget/blob/91d0fc1995d3cd335868ae483977774b7782f107/OPTICS.md#L83) | The same change strengthens gate C to visible-corner-Sun registration while retaining anticrepuscular in the enumerated optics. It explains the detached-halo problem and expressly leaves Belt/anticrepuscular on `--antix`. OPTICS places anticrepuscular under the discrete-optics group and calls it production. The historical text has a scope conflict; the halo rationale does not settle the owner's intended treatment of the anti-solar cue. |
| `7fe3ba1dc8c83604a04cab24a7e4307b6779df7e` | [Builder comment and grouped hide](https://github.com/theislampill/salah_widget/blob/7fe3ba1dc8c83604a04cab24a7e4307b6779df7e/tools/build_native.py#L71) | The CP9 builder explicitly includes `.atmo .anticrep` in `display:none!important`. The adjoining comment concerns physical broad-sky radiance while saying discrete presentations remain native. It contains no anticrepuscular-specific reason for final removal or retention. |

The receipt retains committer timestamps with their offsets. In particular, `6bde5133` is dated
2026-06-15 at 23:19:45 −04:00, which is June 16 UTC. The older June 15 label is consistent with that
recorded local timestamp.

Later native `anticrep` pickaxe hits concern weather withdrawal, no-timetable withdrawal and diagnostic
publication (`ea9f8300`, `6de96906`, `a424a03d`, `fa12fdf2`). The imported CP9 source is another hit.
Those occurrences do not constitute a final display selection. The documentation-history query also
finds the R003A truthful-display updates and PR 181's pending-selection wording (`84739e0d`).

## Bounded absence finding and remaining authority

Within the stated path/term searches and reviewed passages, no anticrepuscular-specific approval of
the hide as the **final disposition**, or owner selection of G-C, was located. This does not establish
absence outside those bounds and does not infer owner intent. Current HANDOFF, the CP9 integration,
qualification, archive and DAG ledger produced no match for these terms.

R003A merge `ebb2704eb35ea2427df4ad6508b459719ff4e6a2` is an ancestor of P
(`git merge-base --is-ancestor` exit zero). Its [historical documentation record](https://github.com/theislampill/salah_widget/blob/16aede7e211cdf74a2b5dd6fb7e3504ea2053cb6/docs/state-contracts/R003A.md#L88)
records the hidden scalar and unavailable crop, and its [ownership routing](https://github.com/theislampill/salah_widget/blob/16aede7e211cdf74a2b5dd6fb7e3504ea2053cb6/docs/state-contracts/R003A.md#L232)
leaves whether to show the fan to R003C. That is a display-status record and routing decision.
The current gate remains [AGENTS gate C](../../AGENTS.md#L162); selecting G-C1, G-C2 or G-C3 requires
the owner decision recorded by the work order.

The repeat independently checked equal Git tree IDs for `src`, `real-sky`, `moon` and `vendor`, and
equal builder blob `b12fd3afbbd69304895003c0691d9ab70e2898d4`, between P and live-main anchor
`7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3`. The receipt retains those object IDs. This establishes
source equivalence for the offline investigation; native presentation and owner acceptance retain
their own outstanding gates.
