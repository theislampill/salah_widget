# R0040 H1/H2 — new prospective preregistration

**PROPOSED — NOT ADOPTED — NO PARTICIPANT EXPOSURE OR RESPONSES. Refs #145.** Study identifier: `R0040-HUMAN-NEW-01`. This is a new prospective design, not a recovered historical study, not evidence that H1/H2 ran, and not an effective amendment. G-12 must adopt its exact frozen version before use. The original human/device requirements remain due unless the owner explicitly adopts the separate bounded resource amendment.

## 1. Historical boundary and activation gate

The public resource proposal reports a private original preregistration with SHA-256 `332328215a366db0fad03cb8daeab57fb8c9a7276b19349b90a796a530db16da`. Its complete adjacent-ordering denominator, H2 threshold and viewing/exclusion rules have not been recovered here. Its reported H1 numbers are six-way recognition ≥60%, each wet condition ≥40%, adjacent ordering ≥80% and dry false alarms ≤10%. Do not resume that original study from this partial description. Either recover and verify its complete bytes, or adopt this clearly new protocol before anyone sees its study stimuli.

Activation requires an owner receipt naming this document's final SHA-256, G-1/G-2/G-3/G-7/G-9/G-12 decisions, exact candidate source/tree and presentation manifests, stimulus/answer-sheet hashes, participant/device population, randomisation plan, thresholds, exclusions, and accountable coordinator/key custodian. All `PENDING` values below must be resolved. No pilot on the scored material is allowed before freezing. A pilot or an unblinded owner appraisal creates a separate disclosed exposure population and cannot later be relabelled as blinded data.

## 2. Questions and claims

H1 asks what rainfall regime the native-size moving presentation conveys. H2 asks whether visible rain appears natural. Report physical correctness, perceptual naturalness, regime recognition, whole-scene composition and performance separately; this study measures only its stated human outcomes. Physics analysis, source tests, an AI model, a technical reviewer and a software clock are not human responses or physical-display evidence.

Physically justified absence is not automatically a renderer failure. Predeclare any absence stratum from source/scene physics before exposure, and report it separately. Do not add light, rate, gain, width or fog to obtain a correct response. Failure to meet recognition thresholds remains an observed recognition result, even if physical analysis explains it; the owner must decide the composed qualification outcome rather than changing a threshold afterward.

## 3. Frozen material and population

- Five held-scene blocks: day calm, day windy, twilight, moonlit night and moonless night. Six conditions in each block: dry, drizzle, light steady rain, moderate rain, heavy rain and scattered showers. Fixture identity, rates, intervals, weather authority, camera, wind, illumination, sky/cloud inputs and non-rain scene content are identical across the relevant comparison arms and fixed in the manifest. The no-rain control is real and independently verified, not inferred from a clip label.
- Presentations: `R0040_PRESENTATION_SET_PENDING`. Include every family being submitted for owner review and the retained-main comparator. A shower-shaft arm enters only after redevelopment and instrument qualification. Excluded canned ticks/fibres/minimum-rate/night-light inventions are not candidate families; the retained product may appear only as an identified comparator hidden behind the blind key. Do not silently drop a failed family after acquisition.
- Capture engines: Playwright Chromium, Firefox and WebKit, exact versions frozen. WebKit is not Safari. Each engine/family is a separate reporting stratum. Native card is 325×530 CSS pixels; the prepared worker, capture protocol and scored primary viewing scope use DPR 1 and 100% zoom only. DPR 2 has not been prepared or run. It is an optional, separately qualified extension only if the owner prospectively commissions it; it requires its own worker/capture qualification, native raster, viewing-device specification and protocol amendment before exposure. No additional DPR contributes to this prepared study's population or denominator.
- Each family × engine × block × condition contributes one primary clip per independent participant. The material count is `3 × P × 5 × 6 = 90P` unique primary clips, where P is the frozen presentation count, and `5 × 90P = 450P` minimum primary responses. Comparators may be reported separately but cannot inflate a candidate's denominator. Do not claim the original 180-clip proxy is this new corpus.
- Scored clips are 3 seconds at native size, lossless and at their recorded display rate, at least 60 distinct acquisition events/frame IDs per second, with no downsampling or re-encoding. Identical pixels in legitimate successive dry/static frames are allowed; duplicated/reordered identities or fabricated acquisition events are not. Use L1's signed first-generation manifest, exact source/parameter/control binding, frame-log/pixel match and capture eligibility verdict. The old 25 fps lossy packs are ineligible. Software cadence and synthetic verifier tests do not qualify physical playback.
- At least five independent adult participants, identified only by anonymous IDs in shared data; none is an author, candidate selector, key holder or participant in prior unblinded appraisal of these clips. The coordinator/key custodian does not count as a participant. Record eligibility/exposure declarations privately; publish no names, contacts or machine paths. No AI evaluator counts toward five people.
- Viewing-device population: `R0040_VIEWING_DEVICES_PENDING`. Freeze exact displays, native resolutions, refresh rates, OS/browser versions, scaling/zoom, playback method and viewing conditions. Confirm physical presentation/playback and lossless native mapping locally before use. A remote compressed screen share, arbitrary video player, browser emulation or throttled machine is not an approved substitute. All five participants must complete every primary engine/family stratum, in bounded sessions with breaks; otherwise that stratum is incomplete.

## 4. Blindness, order and custody

The independent coordinator creates an unpredictable per-participant seed and a complete trial order before exposure, balances engine/family/block order with a recorded cyclic schedule, and prevents adjacent repetitions of the same condition when possible without changing the set. Store the seed, full condition/family key and schedule in the separate sealed custody package; publish their SHA-256 commitments and the algorithm/version before exposure. Use opaque clip IDs and neutral filenames. No condition, rate, model name, research result or threshold is shown to participants. Before freezing, verify that visible text, readouts, filenames and non-rain scene differences cannot reveal the key. If standardised masking or other blinding is necessary, freeze it identically across arms and identify the material as research presentation; retain unmodified full-card evidence separately for composition/readability. Do not change blinding after responses are seen.

Use one predeclared practice trial from material outside the scored corpus, with no candidate-selection feedback. There is no accuracy feedback during the study. A trial plays once; a replay is permitted only for a recorded playback failure before any answer, with the failed attempt retained and a new attempt ID. An ordinary uncertain answer is not a playback failure. A participant may stop; retain all completed and interrupted attempts and record the remaining cells NOT RUN.

The coordinator freezes signed/hash-bound response and session files before opening the blind key. Retain timestamps, attempt IDs and all exclusions. Analysis starts only after response-lock and unblinding receipts exist. Anyone exposed to the key before answering is excluded prospectively under the rule below, not quietly replaced.

## 5. Exact questions and answer fields

After each primary clip, collect these independent fields in this order:

1. **H1 forced choice:** “Which condition does this presentation convey?” Exactly six choices: no rain, drizzle, light steady rain, moderate rain, heavy rain, scattered showers. There is no seventh “uncertain” category.
2. **Uncertainty:** “Are you uncertain about that choice?” Boolean yes/no, recorded separately; uncertain answers remain in the primary denominator.
3. **Visibility:** “Was any rain visually apparent?” yes/no. This does not recode the H1 answer.
4. **H2 naturalness:** if rain was visually apparent, “How natural did the visible rain look?” 1 = clearly artificial, 2 = mostly artificial, 3 = mixed, 4 = mostly natural, 5 = convincingly natural. Otherwise record `NO_RAIN_VISIBLE` and no numeric rating. No observer is forced to invent a naturalness rating for absence.

Use [human-answer-sheet-template.csv](human-answer-sheet-template.csv). Separate optional free text is non-scored. The technical/owner panel's physical and experiential judgments are a different form and never inserted into these answer sheets.

## 6. Prospective H1 thresholds and exact denominators

These thresholds are **recommendations awaiting G-12 adoption**, not recovered historical acceptance. Analyse each candidate × capture-engine × primary viewing-device stratum separately; no pooling can conceal a failing stratum. Report per-participant and aggregate results, exact numerators/denominators, the complete six-by-six confusion matrix and uncertainty counts. Participant-cluster resampling intervals may be descriptive only; with five participants no population-generalisation claim is warranted.

| Metric | Exact new-study denominator and proposed threshold |
|---|---|
| Six-way recognition | All completed, eligible primary forced-choice trials, including uncertainty, dry trials and apparent absence. Correct label / denominator ≥0.60. |
| Each wet condition | For each of the five wet conditions, correct label / all completed eligible trials with that true condition ≥0.40. Report every block separately in addition to this condition aggregate. |
| Dry false alarms | Forced choice other than “no rain” / all completed eligible true-dry trials ≤0.10. Visibility yes on dry is a separately reported false-positive measure, not a replacement denominator. |
| Adjacent ordering | A separate blinded pair block, after the single-clip block: drizzle/light, light/moderate and moderate/heavy pairs with identical held scene, family, engine and device. Each participant sees every pair in every block once, with left/right order balanced by the sealed seed. Answer “left greater”, “right greater” or “same/cannot distinguish”. Correct direction / all completed eligible ordered pair trials ≥0.80; ties/uncertainty count as not correct. Showers are non-ordinal and excluded from this metric prospectively. Report each adjacent pair and block separately. |

The primary six-way and per-condition thresholds are **not silently relaxed for justified absence**. Predeclared physical-absence strata receive separate interpretation and cannot be claimed recognizable when they are not. A family can fail recognition while a physical absence is justified; “no family qualifies” remains a valid whole-comparison outcome. The owner may prospectively choose different absence-aware criteria under G-12 before exposure; if so, record the exact changed denominator and retain these original proposed metrics as descriptive outputs.

The pair block has `3 × P × 5 × 3 = 45P` unique pair presentations per participant before any device multiplier. Use a separate pair-answer CSV, [human-pair-answer-sheet-template.csv](human-pair-answer-sheet-template.csv), so an adjacent-ordering denominator can never be reconstructed opportunistically from single-clip ratings.

## 7. Prospective H2 threshold

For each candidate × capture-engine × primary viewing-device stratum, propose median naturalness **≥4/5**, calculated only over numeric 1–5 responses for trials with visibility=yes. Report the complete rating distribution, per-participant medians, sample size and every `NO_RAIN_VISIBLE` count by block/condition. Dry trials do not enter the naturalness median. At least one numeric response from every participant in every predeclared visibly depictable wet block/condition is required for that cell's naturalness finding; otherwise mark INSUFFICIENT_VISIBLE_DATA, never PASS. Physically absent strata are reported as justified absence without an invented H2 score. The owner must adopt this new threshold before exposure; it is not the unrecovered historical H2 threshold.

## 8. Exclusions, interruption and deviations

Exclude an attempt only for a predeclared integrity failure: wrong/stale source or manifest, non-native scaling, unqualified physical playback, detected dropped/reordered/transformed frames, unavailable clip, exposure to the blind key, or duplicate attempt identity. Preserve the attempted record, evidence and reason. Do not exclude a difficult scene, slow response, low score, uncertainty, apparent absence, a device producing an inconvenient result, or a participant after seeing their accuracy. Discomfort/withdrawal stops the session; no further answers are inferred.

An exclusion affecting a complete stratum requires new correctly blinded acquisition/playback and a prospectively amended session plan before resumption; repeated exposure must be disclosed and cannot silently count as a first view. Fewer than five complete eligible independent participants leaves H1/H2 OUTSTANDING for that stratum. Changing a threshold, presentation set, device population or primary metric after exposure creates exploratory analysis and requires a new preregistered study for acceptance.

## 9. Run and reporting records

Before exposure: owner receipt, frozen protocol/manifest/answer-sheet digests, source/tree, candidate set, engine/device population, physical-playback qualification, participant eligibility counts, randomisation commitment, seed/key custody, coordinator and exclusions policy. After exposure: append-only attempts, session interruptions, response-lock receipt, unblinding receipt, all scores/denominators, negative/inconclusive outcomes and deviations. Required placeholders: `R0040_G12_RECEIPT_PENDING`, `R0040_PROTOCOL_DIGEST_PENDING`, `R0040_STIMULUS_MANIFEST_PENDING`, `R0040_DEVICE_POPULATION_PENDING`, `R0040_RANDOMISATION_COMMITMENT_PENDING`, `R0040_RESPONSES_LOCK_PENDING`, `R0040_UNBLINDING_RECEIPT_PENDING`.

Time planning: for each participant, primary trials require roughly 8–12 seconds each and pair trials 12–18 seconds each, plus breaks and setup. With P presentations, plan approximately 21–32 minutes × P per participant across sessions, not a single uninterrupted sitting. Five people are evaluated independently; sequential visual judges/owner viewing may share prepared scene launches, not human answers or blind keys.

## 10. Optional bounded amendment

The separate resource proposal is PROPOSED ONLY. If adopted exactly for G-10 adopt none, H1/H2 and the named human A1/A2 portions remain NOT PERFORMED/OUTSTANDING as evidence, with an explicit DEFERRED BY OWNER AMENDMENT acceptance disposition and re-entry conditions. This protocol stays available for future re-entry. An optional unblinded owner appraisal is N=1 (or N=0 if unanswered), advisory only; it cannot populate these sheets or qualify human, physical-display or real-device claims.
