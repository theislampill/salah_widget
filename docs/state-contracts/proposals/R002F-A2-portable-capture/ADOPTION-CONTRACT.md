# R0040 adoption contract for the A2 case bundle

## Authority and placement

This is a bounded proposal for the existing shared recorder owner **R0040**, through the coordinator's sole **`pro/integration-four-lane`** route. The locally retained interface receipt establishes ownership but does not establish a current canonical recorder filename. Accordingly, `a2-transition/` is a relative payload layout. R0040 chooses placement under its canonical instrument and retains scheduling, serialization, venue selection, recorder operation, capture custody and admission. No competing workflow or autonomous runner is introduced.

At the original V1 preparation snapshot, no Node, browser, test, scorer, syntax checker or capture had been executed for this portability proposal. Subsequently, the unchanged V2 program bodies completed 68 author source/replay controls and 17 independent Python/shell controls. No new browser capture or native qualification was performed. Any active aggregate retains its exclusive execution window; R0040 still owns capture admission and operation.

## Bound subject and instrument identity

The source identity supplied with this proposal is commit `0e1794df9e2e189cf65ba372fa5de6c81b8b300b`, tree `ab94dfbb7dd7de4ce899aef3fcdfeb39679d5f00`. That identity comes from the prior preflight receipt; all 82 listed asset bytes were re-read and compared during authoring without running Git or product code in the exclusive window.

| Binding | Value |
|---|---|
| Raw index SHA-256 | `136ce71732eddb86042c2cb100375af7455ca80fd10b17f1c4e38b2af2a882be` |
| Exact served index SHA-256 | `4ac4992c763cb02547b4dfde3048fe407b1dba165d73f6d843219caedf13721b` |
| Public runtime closure | 82 files, 140,067,564 bytes |
| Served transform | Remove exactly three optional Google font links; no other text change |
| Source chunk pins | Original five pins in each unchanged optics module |
| Call-site markers | Original eight markers in each unchanged optics module |

`runtime-assets.json` maps each public-relative path to byte count and SHA-256. It includes `candidateTree` and the `assets` mapping consumed by the retained scorer, so a coordinator can retain that exact reviewed manifest alongside a staged immutable runtime as `source-identity.json` without inventing a second asset list. It is a subject binding, not a build, capture or qualification receipt. Do not substitute the current raw index for a historical raw index when reducing historical captures.

`instrument-provenance.json` maps original and proposed file digests. The original private location map and exact old-path diffs are separately retained. The observer hashes necessarily change because the executable binding is authored differently. A historical capture still requires its historical observer bytes to satisfy `terminal.instrumentSha256`; the new observer must not be relabeled with an old hash.

## Capture API

Preserve the relative sibling layout. For one case, R0040 supplies this argv after it owns the serial recorder slot:

```text
python3 <bundle>/after-cutoff-v7/run-capture-v7.py <new-label> <immutable-runtime> <scenario>
  --capture-root <existing-capture-root>
  --playwright-package <installed-playwright-package>
  --browser-cache <existing-managed-browser-cache>
  --webkit-root <matching-minibrowser-wpe-directory>
  --webkit-library-dir <matching-support-library-directory>
```

For an early case, use `before-cutoff-early-v5/run-capture-early-v5.py` with the same binding options. All angle-bracket values are placeholders, not defaults. All path arguments must be existing absolute paths of the required kind. The capture root must be outside the immutable runtime. The new label is a single component containing letters, digits, dot, underscore or hyphen and must not exist below the capture root.

The matching observer is selected relative to its wrapper. The browser shell shim is selected one directory above it. The wrapper verifies the shim and `bin/MiniBrowser` are executable regular files, the WPE `lib`, `sys/lib` and `share` resource directories exist, and the support-library directory exists. Loader directory bindings reject a colon or newline. No fallback path, installation or download occurs. File/path checks establish placement only; R0040 must bind the actual SDK/browser/library/font identities before acquisition. This proposal does not claim it can infer them from the directory name.

The wrapper passes the exact existing Node API:

```text
node <matching-observer> <playwright-package> <immutable-runtime> <new-output-directory> webkit <scenario>
```

It binds these path variables after its original A2/R2FA2 environment scrub:

| Binding | Source |
|---|---|
| `PLAYWRIGHT_BROWSERS_PATH` | `--browser-cache` |
| `R2FA2_WEBKIT_EXECUTABLE` | Bundle's checked shell shim |
| `A2_WEBKIT_DIR` | `--webkit-root` |
| `A2_WEBKIT_LIB_DIR` | `--webkit-library-dir` |
| `R2FA2_INDEX` | New label's separately written served index |

The shell shim retains `WEBKIT_EXEC_PATH`, injected bundle, inspector resources, `WEBKIT_FORCE_COMPLEX_TEXT=1`, library search order and the exact `MiniBrowser "$@"` exec behavior. Its only authored substitutions are the explicit roots and path validation. PATH resolution for `node` and the sidecars' `python3` remains unchanged; the coordinator binds those interpreter identities separately.

### Cases and unchanged controls

| Case | Scenario | Instrument | Provider response delay | Motion |
|---|---|---|---:|---|
| After cutoff, normal | `late-equal-after-cutoff` | v7 | 2630 ms | `no-preference` |
| After cutoff, reduced | `late-equal-after-cutoff-reduced` | v7 | 2630 ms | `reduce` |
| Before cutoff, normal | `late-equal-rain` | early v5 | 1800 ms | `no-preference` |
| Before cutoff, reduced | `late-equal-rain-reduced` | early v5 | 1800 ms | `reduce` |

Defaults remain TRIAL=1, PRE=1500, POST=8000, STEP=100, DET=0, SCREENCAST=0, WARM=0, cloud trace=1 and optics sidecars=1. Prayer revision, contained render failure and local-blob permission remain 0. The optional fourth positional controls JSON retains the exact original five-key `0`/`1` allowlist. Standard acquisition uses the defaults. No additional control or acceptance arm is inferred.

Viewport is 325×530, DPR1, timezone Asia/Riyadh, headless WebKit, service workers blocked. Navigation remains:

```text
#lat=24.47&lon=39.61&label=Madinah&method=4&seed=1&tz=Asia%2FRiyadh&qa=1&a2=1
```

Boundary remains 2026-09-07T09:15:00Z. The wrapper's scrub prevents inherited boundary overrides. Playwright clock installation, initial time, readiness, fast-forward/warm branch, 100 ms `runFor`, screenshot timing, wall-time pacing, request delays and provider fixture construction remain exactly as retained. These are stepped PNG observations; the actual wall/mocked ratio remains evidence, not a native-cadence claim.

The wrapper still uses a new label directory, a 300-second process bound and the same process-group SIGTERM / five-second grace / SIGKILL sequence. The served transform, receipt content and subprocess tail are byte-identical to the retained wrapper after the new path-binding setup.

## Network and source guards

The entire observer body is recoverable byte-for-byte by reversing only the inserted executable guard and launch-path substitution. In particular, no route is added, narrowed, removed or reordered. The catch-all context route still precedes page creation; only the exact ephemeral loopback HTTP origin continues. Aladhan, Open-Meteo and RainViewer are fulfilled synthetically; all other external requests abort. The same optional local-blob control and final zero allowed-non-loopback check remain. The route ledger is not independent socket-egress proof. A site-level network-policy change belongs to the shared recorder owner, not this path-only proposal.

Both optics modules and decoders are byte-identical to their originals. Original source-chunk hashes, unique call-site checks, end-of-capture served identity comparison and `NOT_OBTAINED` handling are unchanged. A source mismatch must remain a mismatch; no automatic repin, fallback source or invented receipt is permitted.

## Scoring and relocation API

The existing capture/output positional API and `--observer`, `--runner`, `--allow-batch-failure` remain. The portable scorer adds optional explicit paths:

```text
python3 <bundle>/score-linux-capture-v7.py <capture-directory> <new-score-directory>
  --observer <exact-observer-matching-terminal-digest>
  --runner <matching-capture-wrapper>
  --runtime <immutable-runtime-matching-terminal-and-receipt-hashes>
  --frames-root <relocated-frames-root>
  --browser-wrapper <matching-retained-browser-shim>
```

Without the new options, runtime/frame selection retains its original recorded-path behavior. With `--frames-root`, each recorded frame-directory basename must resolve to an existing direct child of that root; a missing child, traversal or symlink escape is rejected. Both recorded and validated frame paths are retained in the score bindings. Missing historical observer paths are reported with `recordedPathPresent=false` and a null current-path hash. The selected observer must still satisfy the original exact `terminal.instrumentSha256` assertion. Runtime raw index, served index, exact three-link transform, receipt asset hashes, Linux/headless assertion and all score-population assertions are unchanged.

Scoring retains float32 Rec.709 luma, whole-card RGB 325×530, exact timestamps 0,100,…,8000, all 80 adjacent pairs, `value > 3.0`, and `FAIL`/`WITHIN_CEILING`. Subwindows, original incomplete-set handling, default failed-batch rejection and the explicit failed-batch option remain. The optional full runtime manifest mismatch field remains observational as in the original scorer; this proposal does not silently promote or weaken that field into an acceptance assertion. R0040 should enforce its admitted asset manifest before acquisition using the canonical custody process.

Relocation binds locations, not new image authenticity. Preserve a coordinator-held immutable input manifest covering the copied receipts and PNG bytes before any scoring replay. The scorer still derives PNG/RGB hashes during reduction; it does not manufacture a missing capture-time frame manifest. If the receipt-to-frame mapping or authentic bytes cannot be established, stop that replay as incomplete rather than inventing data.

## Publication and acceptance limits

Only this `public/` proposal may be considered for public adoption after review. Do not copy its sibling private directory, historical captures, original metadata or exact old-path diffs into a public repository. Runtime terminal/log/score artifacts deliberately retain command, environment and file-path custody. The existing wrapper also records inherited `DEBUG*` variables. Their publication requires a separate explicit projection decision; path portability alone does not sanitize arbitrary future environment values.

No existing failed or incomplete result is reclassified. Historical full85 status and the historical reduced-motion S1 failure remain intact. A new capture binds its own exact subject, instrument and venue. Linux WPE does not qualify actual Safari, original Windows, physical devices, native compositor cadence, human acceptance or release readiness.

## Historical portability revision 2 preparation — subsequent execution recorded above

The preserved v1 independent review identified two path-contract gaps. Both entry wrappers and the standalone shim now reject colon, semicolon, dollar, CR and LF in the bound WPE and support-library roots; ordinary spaces remain permitted. Loader order and browser argv are unchanged. With `--frames-root`, the scorer validates every complete and partial case directory and every opened PNG against the explicit resolved root/case. Escaping links reject before content reads; recorded and validated locations remain in custody metadata. Without that option the historical path behavior is unchanged. No image arithmetic, 80-pair population, threshold, clock, provider, verdict or incomplete-set label changes. At that V2 preparation point, executable controls and independent review were still pending; the later controls and findings are recorded above and in the receiving status. R0040 adoption remains pending.


## Revision 3 identity-map repair and canonical receiving

The four stale V2 proposed SHA-256/byte rows are corrected to the exact unchanged V2 wrapper, loader-shim and scorer bodies. Original identities and all capture/scoring rules are unchanged. Source controls and authentic historical replay do not create a new capture result. Independent V3 metadata receiving and R0040 adoption remain due.

R0040's proposed destination is `tools/qa/r0040/lifecycle/r002f-a2/`, preserving this relative bundle layout and the separate after-cutoff-v7/before-cutoff-early-v5 recipes. The caller interface remains the explicit Python arguments and environment contract above; there is no workflow, scheduler or alternate publisher in this payload.


## Revision 4 historical-status clarification

The V3 identity map remains exact. This notes-only revision identifies the original V1/V2 unexecuted paragraphs as historical, and separately records the later 68 author and 17 independent source/replay controls. Program bytes, capture/scoring rules, original negative results and canonical-owner boundaries are unchanged. Final independent receiving and R0040 adoption remain due.
