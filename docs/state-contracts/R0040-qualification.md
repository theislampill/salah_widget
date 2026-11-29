# R0040 qualification instruments

[Issue 145](https://github.com/theislampill/salah_widget/issues/145) controls acceptance. [R0040](R0040.md) records the phase 1 decisions. All scenes here are synthetic. Playwright WebKit is not Safari.

## Capture and integrity

Prospective point-PNG receipts use schema `salah-r0040-capture/2`; see
[capture observations](R0040-capture-observations.md) for raw-frame preservation,
host-call/arrival timing, strict PNG intake and the unchanged evidence limits.
These fields do not repair or rescore historical receipts.

`node tools/qa/r0040/capture.cjs capture <chromium|firefox|webkit> <fresh-dir> <block> <condition>`

Acquire the shared browser lock for the batch. Export `R0040_BROWSER_LOCK_OWNER` with the path to that lock's owner file. The runner installs an all-external-abort route before page creation and uses the loopback proxy and in-page fixtures. It checks for zero outgoing non-loopback requests. Main feasibility uses 3 seconds at DPR 1 with 325×530 card content. The clock changes only the fixture epoch. Real rAF and real capture keep their timestamps. Only the off-card 16-bit frame label associates PNG bytes to an application frame. Preserve raw PNGs and the receipt. The dry recipe compares main, candidate and repeat main at matched fixed scene time and DPR, excluding in-arm sampling noise only by requiring identical held screenshots. It separately compares geometry and glass. The night recipe retains present, hidden, repeat, and a forced luminous-streak sensitivity crop.

For the Phase 3 pack, use the registered five blocks (day calm, day windy, twilight, moonlit, moonless), six conditions (dry, drizzle, light, moderate, heavy, showers), all declared presentations, and three engines. Hold seed, epoch, camera, wind, cloud and all nondiagnostic UI content fixed within a block. Use the same precipitation amount within a regime across presentations. Expose the original provenance privately. For participant playback, mask categorical weather and rate cues identically across the panels if their values would reveal the answer. Use only the native card crop, with no visual scaling, interpolation or time resampling. Validate that the masked area leaves the full rain area visible and no cue uniquely identifies a regime. Keep unmasked raw captures for readability and composition measurements. Dry is a real synthetic zero control in every block. Confirm the moonless application's admitted moonlight equals zero and record whether a distinct light source is present.

The Chromium method captures lossless compositor PNGs. Firefox and WebKit use a lossless PNG screenshot sequence, which can retain evidence for discrete appearance and execution even if it cannot meet temporal fidelity. Reject any clip with missing or unmatched frame IDs, duplicate or out-of-order IDs, fewer than 60 frames per second, or an inter-frame gap over 25 ms. The first marker begins the measured interval and the closing rAF must cover its declared endpoint on the same clock. Capture and playback both must meet the display-rate requirement. Store failed attempts with observed timing. Still PNGs or lower-rate clip sequences cannot discharge H1/H2. Do not interpolate missing frames.

The parameter checker takes an independently reviewed convention file. Use the command below. For each sampled layer, supply measured width, fractional coverage, baseline alpha and applied alpha. The checker compares width and capped alpha separately to the approved convention before checking their combined gain. Each active parameter still needs a reviewed use census and a value, unit, source, classification, purpose and owner gate if applicable. The computation does not inspect renderer source.

The signed scoring input uses schema `salah-r0040-human-pack/3`. The operator obtains an independently preregistered arm registry with exact generated product, served local assets and effective adapter/configuration for every presentation. Supply this file and the trusted Ed25519 public key independently of the pack. The manifest binds the full three-engine matrix, verified duration and every opaque clip token to its raw `window.nut` or `window.mkv`, exact lossless `card` derivative and original `result.json`. The registry hash, each file hash and the independently observed arm and clock are verified. Native readback requires Python 3.11+, FFmpeg and ffprobe. It independently decodes every source and card frame, checks pixel identity and native PTS, and joins the off-card marker to the application clock. Scored cells require source and delivered media to meet the original cadence, complete interval and bracket guards. Keep the raw signature in `manifest.sig` and the signed bytes in `manifest.json`. Give participants only a randomized token list and independently qualified playback assets. A point-PNG receipt, a pilot calibration or an archived lossy clip cannot enter the scored schema.

    node tools/qa/r0040/verify.cjs parameters <declaration.json> <trusted-convention.json>
    node tools/qa/r0040/verify.cjs pack <dir> <trusted-public-key> <preregistered-arm-registry.json>

For R40-T2 run `capture.cjs expiry <engine> <fresh-dir> day-windy <moderate|heavy>`. The live lane gets one contained, eligible model interval, then a synthetic renewal outage. The receipt has page-clock claim samples, rAF DOM observations, and encoded PNG marker IDs. Report any missing association at the boundary. A DOM observation alone does not establish pixel-level withdrawal.

## Human evaluation protocol

1. Before exposure, record the G-12 coordinator, at least five independent participants, device/browser/display selection and the agreed recognition, false-alarm and naturalness thresholds. Fix blocks, randomization seed, split, viewing conditions, excluded trials policy and the analysis plan before unblinding. Keep evaluator identities private.
2. Use display-rate lossless playback at 325×530 with native pixel mapping and identical presentation for paired day and night cells. Record device, browser, refresh rate, resolution/scale, playback timing and actual order. Include both moonlit and moonless blocks, and allow an explicit “no rain visible” answer. Use separate practice stimuli, chosen before evaluating the pack. Do not expose practice or evaluation identities.
3. Per opaque token, collect unaided recognition first: choose one of no rain, drizzle, light rain, moderate rain, heavy rain, or showers. Record uncertainty separately as the Boolean `uncertain`; it is not a recognition category. Then collect naturalness on a separate 1–5 row, or “no rain visible” to leave naturalness unscored, and an optional explanation. Do not reveal whether rain was expected. Lock the participant's answers before showing another presentation of the same fixture alongside it. Counterbalance families and regimes across participants.
4. After freezing answers, unblind once. Report token coverage and exclusions, confusion matrix, dry false alarms, separate naturalness distribution, and per-participant denominators with uncertainty. Treat invisibility in drizzle or without a light source as an explicit physics finding where supported. Preserve its recognition response. Do not convert machine judgments or rehearsal responses into participant records.

A response row is `participant_id, device_id, token, ordinal, recognition, uncertain, naturalness, playback_valid, reason, optional_note`. Store recognition as `dry`, `drizzle`, `light`, `moderate`, `heavy`, or `showers`; store `uncertain` as `true` or `false`; store naturalness as an integer from 1 to 5 or `no-rain-visible`. H1/H2 remain outstanding until G-12 and completed human responses.

## Five-axis report

Report each family and control separately, with exact tree, cell, engine, capture hash, setup, outcome, observed values and thresholds. Report inconclusive rows with reason and substitute, if available. Criteria and thresholds belong to the issue and owner's gates. Do not collapse the axes into an overall score.

| Axis | Report evidence | Unavailable or failed evidence |
|---|---|---|
| Physical correctness | Amount and expiry authority, cloud origin, projected velocity, scene illumination, parameter audit | Identify unverified formula, fixture or failing control |
| Perceptual naturalness | H2 distribution with sample sizes and observed artifacts | Human row outstanding until valid answers exist |
| Regime recognition | H1 confusion, dry false alarms, per-block comparisons | No classifier qualifies human recognition |
| Compositional coherence | Unmasked day/night crops, transitions, readability per row/clock, dry drift and geometry diff | G-7/readability disposition and any unresolved scene |
| Performance | Mean and p95 for matched baseline/candidate at 1× and 4×, real low-end reference, frame gaps | Give actual throughput and missing device or engine rows |

The historical 90-, 144-, and 180-clip packs are archived evidence. The 90-clip pack has a scene confound. The 144-clip pack has undeclared gain. The 180-clip pack has a second lossy WebP encoding at 25 fps. None meets the Phase 3 human test material requirement.
