# STEP5 — Owner-machine browser evidence recipe

**State: prepared, NOT RUN.** No browser screenshot, geometry measurement, filter-capability result, publication clip or human visual judgment was acquired while writing this recipe. The published intake is PR #176 at `3291342edbf6a99568793617da9c190eb4ca891c`; baseline main is `004339e4741a4478c49dc963489f4ad50f3cf20d`. Use the subsequently published PR commit containing the diagnostic override and this collector. The intake commit alone does not contain the A/B/C browser switch. Record the exact chosen commit and generated-file hashes; never infer product acceptance from the branch name.

This recipe supplies the missing browser acquisition for [TC2–TC5](DRAFT-WORK-ORDER.md#8-acceptance-and-evidence). It does not select a repair, file an issue, authorize a merge or replace the numerical floating-code/analytic checks. `ACQUIRED` means the collector obtained the requested refined presentation and its acquisition invariants held. Phase cells, glass capability, numerical criteria, witnessed seam crossing and owner judgments have separate results.

## 1. Fixed scene and exact clock

Use 40° N, 75° W, default 0 m elevation; camera azimuth 180°, altitude 45°, vertical FOV 90°, roll 0°; units Celsius, 10°C, visibility 20000 m, cloud 0%, precipitation 0, wind 0, RH 50%, lp 0. The explicit `simWx=0&simTemp=10&simHumid=50` path supplies those temperature/visibility inputs. Keep the real ephemeris Moon: no `simMoon*`, forced Sun, optic or renderer flags. Full motion is declared by `motion=full`; the host remains ordinary 1× for clips. The browser, native clock and synthetic timetable all use `America/New_York` (UTC−04:00 on this fixture date). The astronomical instants below are UTC; the local clock is 19:23–19:54 on **2026-03-20**.

**A fragment cannot set this exact date/second/millisecond by itself.** `simDate` has no native clock owner, and `simTime` reads only HH:MM. Before navigation, `page.clock.setFixedTime(new Date(utcMs))` pins `Date` to the table's instant while leaving real timers, rAF and `performance.now()` running. After boot, use the existing native control:

```js
window.SalahClock.set({utcMs: 1774049952089, rate: 0}); // exact −6° still
window.SalahClock.set({utcMs: 1774049952089, rate: 1}); // advancing 1× −6° clip
```

The collector does both steps and records the accepted host UTC. The URL's local minute is a readable starting hint, not evidence of exact ephemeris alignment. Do not add seconds to `simTime`, use a query before `#`, accelerate rAF, call a painter manually, seek repeatedly during a clip, or treat a frozen `simTime` as motion evidence.

The following are **complete fragment URLs**, with main served on 8765 and the candidate on 8766. Each still requires the clock setup above. The collector runs the identical fragments on its own recorded loopback ports.

| Geometric Sun | 2026-03-20 UTC / epoch ms | No diagnostic, pinned main | Ramp A, δ=0.1 | Projection B | Joined C, δ=0.1 |
|---|---|---|---|---|---|
| -3° | 23:23:29.163Z / 1774049009163 | [main](http://127.0.0.1:8765/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A23&timeScale=0) | [A 0.1](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A23&timeScale=0&debugTwilightChroma=A%3A0.1) | [B](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A23&timeScale=0&debugTwilightChroma=B) | [C 0.1](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A23&timeScale=0&debugTwilightChroma=C%3A0.1) |
| -4° | 23:28:43.159Z / 1774049323159 | [main](http://127.0.0.1:8765/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A28&timeScale=0) | [A 0.1](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A28&timeScale=0&debugTwilightChroma=A%3A0.1) | [B](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A28&timeScale=0&debugTwilightChroma=B) | [C 0.1](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A28&timeScale=0&debugTwilightChroma=C%3A0.1) |
| -5° | 23:33:57.444Z / 1774049637444 | [main](http://127.0.0.1:8765/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A33&timeScale=0) | [A 0.1](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A33&timeScale=0&debugTwilightChroma=A%3A0.1) | [B](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A33&timeScale=0&debugTwilightChroma=B) | [C 0.1](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A33&timeScale=0&debugTwilightChroma=C%3A0.1) |
| -6° | 23:39:12.089Z / 1774049952089 | [main](http://127.0.0.1:8765/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A39&timeScale=0) | [A 0.1](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A39&timeScale=0&debugTwilightChroma=A%3A0.1) | [B](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A39&timeScale=0&debugTwilightChroma=B) | [C 0.1](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A39&timeScale=0&debugTwilightChroma=C%3A0.1) |
| -7° | 23:44:27.168Z / 1774050267168 | [main](http://127.0.0.1:8765/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A44&timeScale=0) | [A 0.1](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A44&timeScale=0&debugTwilightChroma=A%3A0.1) | [B](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A44&timeScale=0&debugTwilightChroma=B) | [C 0.1](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A44&timeScale=0&debugTwilightChroma=C%3A0.1) |
| -8° | 23:49:42.754Z / 1774050582754 | [main](http://127.0.0.1:8765/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A49&timeScale=0) | [A 0.1](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A49&timeScale=0&debugTwilightChroma=A%3A0.1) | [B](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A49&timeScale=0&debugTwilightChroma=B) | [C 0.1](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A49&timeScale=0&debugTwilightChroma=C%3A0.1) |
| -9° | 23:54:58.926Z / 1774050898926 | [main](http://127.0.0.1:8765/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A54&timeScale=0) | [A 0.1](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A54&timeScale=0&debugTwilightChroma=A%3A0.1) | [B](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A54&timeScale=0&debugTwilightChroma=B) | [C 0.1](http://127.0.0.1:8766/index.html#lat=40&lon=-75&label=Twilight+QA&method=2&school=0&time=24&tz=America%2FNew_York&units=c&lp=0&appearance=glass&skyAz=180&skyAlt=45&skyFov=90&skyRoll=0&simWx=0&simCloud=0&simTemp=10&simHumid=50&simWind=0&simPrecip=0&motion=full&simTime=19%3A54&timeScale=0&debugTwilightChroma=C%3A0.1) |

For A/C width sensitivity, repeat **all seven elevations** after replacing only the diagnostic value by `A:0.05`, `A:0.2`, `C:0.05` or `C:0.2`. B is exactly `B`, with no width. The chosen 0.1, half 0.05 and double 0.2 are dimensionless widths in `(R−(wR/wB)B)/Y`, not physical constants or accepted production values. Also capture the candidate with no diagnostic (`--arms default`) to check its ordinary behaviour against main.

## 2. Run the existing entry, sequentially

Use a functioning owner machine with Node and Playwright 1.62.1 (the version recorded in the retained setup attempt). The following creates detached local checkouts and evidence directories; it does not update main or create another branch. Run from the project clone. Installation is a separate setup action; preserve its log and any failure.

```bash
git fetch origin pro/twilight-chroma-seam-20261130
TWILIGHT_SHA="$(git rev-parse FETCH_HEAD)"
TWILIGHT_RUN="$(mktemp -d)"
git worktree add --detach "$TWILIGHT_RUN/candidate" "$TWILIGHT_SHA"
git worktree add --detach "$TWILIGHT_RUN/main" 004339e4741a4478c49dc963489f4ad50f3cf20d
npm install --prefix "$TWILIGHT_RUN/deps" --ignore-scripts --no-audit --no-fund --save-exact playwright@1.62.1
node "$TWILIGHT_RUN/deps/node_modules/playwright/cli.js" install chromium firefox webkit
TWILIGHT_TOOL="$TWILIGHT_RUN/candidate/tools/qa/capture_twilight_chroma.cjs"
TWILIGHT_PW="$TWILIGHT_RUN/deps/node_modules/playwright"
node --check "$TWILIGHT_TOOL"
```

On a Linux host lacking browser system libraries, complete Playwright's documented system-dependency setup before acquisition. A missing executable/library is an engine **INCOMPLETE**, not permission to substitute another engine. Retain `run.json`, `setup-error.json` or the affected cell's error even when a later rerun succeeds. Each output directory must be new.

```bash
node "$TWILIGHT_TOOL" --root "$TWILIGHT_RUN/candidate" --baseline "$TWILIGHT_RUN/main" --playwright "$TWILIGHT_PW" --out "$TWILIGHT_RUN/stills" --engines chromium,firefox,webkit --lanes still
node "$TWILIGHT_TOOL" --root "$TWILIGHT_RUN/candidate" --baseline "$TWILIGHT_RUN/main" --playwright "$TWILIGHT_PW" --out "$TWILIGHT_RUN/stills-off" --engines chromium,firefox,webkit --lanes still --control off
node "$TWILIGHT_TOOL" --root "$TWILIGHT_RUN/candidate" --out "$TWILIGHT_RUN/stills" --compare "$TWILIGHT_RUN/stills-off"
node "$TWILIGHT_TOOL" --root "$TWILIGHT_RUN/candidate" --playwright "$TWILIGHT_PW" --out "$TWILIGHT_RUN/sensitivity" --arms A:0.05,A:0.2,C:0.05,C:0.2 --lanes still
node "$TWILIGHT_TOOL" --root "$TWILIGHT_RUN/candidate" --playwright "$TWILIGHT_PW" --out "$TWILIGHT_RUN/sensitivity-off" --arms A:0.05,A:0.2,C:0.05,C:0.2 --lanes still --control off
node "$TWILIGHT_TOOL" --root "$TWILIGHT_RUN/candidate" --out "$TWILIGHT_RUN/sensitivity" --compare "$TWILIGHT_RUN/sensitivity-off"
node "$TWILIGHT_TOOL" --root "$TWILIGHT_RUN/candidate" --playwright "$TWILIGHT_PW" --out "$TWILIGHT_RUN/default" --arms default --lanes still
node "$TWILIGHT_TOOL" --root "$TWILIGHT_RUN/candidate" --baseline "$TWILIGHT_RUN/main" --playwright "$TWILIGHT_PW" --out "$TWILIGHT_RUN/startup" --lanes startup
node "$TWILIGHT_TOOL" --root "$TWILIGHT_RUN/candidate" --baseline "$TWILIGHT_RUN/main" --playwright "$TWILIGHT_PW" --out "$TWILIGHT_RUN/clips" --elevations -6 --lanes clip
```

These runs execute Chromium, Firefox and WebKit **one at a time**. Do not run another browser campaign, numerical solver or build beside them. `--headed 1` enables a visible browser; keep it unobscured and in the foreground. The tool serves the generated `index.html`, local sky/Moon data and real workers, using the existing refusing-proxy/request-ledger helper. It supplies a declared synthetic timetable so six rows are present, blocks provider/font requests, and therefore records **fallback typography**. This is a controlled fixture, not observed weather, prayer-time validation, or web-font parity evidence.

The source and `GENERATED.json` hashes must agree. Capture is read-only against those files. The `--control off` lane alone serves an in-memory change of the exact chroma guard to `if(false&&...)`: required anchor counts are 1 in `index.html`, 2 in `native-sky.js` (main plus embedded worker) and 1 in `native-worker.js`. Before/served hashes and replacement counts are retained. It changes no file, model input, glass, encoder, scheduler or other treatment; it is a causal measurement control, not a fourth proposed repair. Never present its image as ordinary main or a candidate screenshot.

## 3. Raw bytes, card, lower glass, and coordinate alignment

The capture viewport is 420×640, DPR 1, browser zoom/visual viewport scale 1. The unmodified `.c` must measure **325×530 CSS px**, with no transform. Each sky canvas has **325×530 backing pixels**. Its normal CSS rectangle is **323×528 px** because the card's 1 px border encloses the absolute positioning area. The collector rejects other geometry; it never resizes the card, canvas or screenshot to force a pass.

For every observed tier/publication, retain the exported `publication-NNNN.raw.png` plus the matching metadata. “Raw” here means the **actual canvas backing bytes before browser CSS scaling and glass**, including whatever native foreground/catalogue that owner has already composed; it is not a physical-atmosphere-only raster. The first-paint owner has no retained on-screen canvas: its actual CSS background PNG is exported and labelled as firstpaint. The Moon's separate head patch is not falsely called part of that raw sky PNG.

A successful card capture writes `<tier>.card.png` (325×530), `<tier>.lower.png` (card x=0…324, y=265…529) and `<tier>.times.png` from the measured `.times` rectangle. Keep the full card for header/footer/hierarchy judgment. The screenshot is bracketed by displayed identities; `identityStable:false` invalidates its frame attribution. Crops are lossless crops of that same card image, not separately timed screenshots.

Map a backing coordinate to the card with measured rectangles, **not** a one-pixel translation:

```text
x_card = canvas.left − card.left + x_backing × canvas.width / 325
y_card = canvas.top  − card.top  + y_backing × canvas.height / 530
```

The retained −6° refined contour passes near backing coordinates (0.5,413.5), (81.5,468.6), (162.5,511.8), (243.5,521.4), (324.5,525.2). Project the full curved contour, not a horizontal line. At ordinary geometry these are approximately (1.50,412.94), (82.00,467.83), (162.50,510.87), (243.00,520.43), (323.50,524.22) in the card. The lower crop deliberately retains the far-right/footer crossing that a prayer-grid-only crop can omit.

Record `CSS.supports`, computed `backdrop-filter` and `-webkit-backdrop-filter`, every row's bounds/classes/opacity/background, fonts, card border and both canvas rectangles. Inspect the actual glass screenshot even if capability reports true. `.p.on` is an opaque accent plate; elapsed `.p.past` rows use opacity 0.42. Judge transmission in ordinary translucent row interiors and gaps, and record opaque-row occlusion separately. Unsupported/ineffective backdrop filtering is a distinct capability result, not the same appearance as supported glass.

### Separate patterned-backdrop filter control

Run this isolated control once per engine. It serves a separate static page containing an 8 px coloured checkerboard behind a translucent panel with the native `blur(7px) saturate(135%)` filter. It captures **off → on → off again**, saves the measured panel/field rectangles and the three original PNGs, then compares the same inset panel pixels. No widget page, product file, product glass style or evidence case is changed. This tests actual filter application; `CSS.supports` and the computed property alone cannot satisfy it.

```bash
node - "$TWILIGHT_TOOL" "$TWILIGHT_PW" "$TWILIGHT_RUN/glass-control" <<'NODE'
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const [tool,pw,out]=process.argv.slice(2),qa=path.dirname(tool);
require(path.join(qa,'v1_net_guard.cjs')).install();
const iso=require(path.join(qa,'r0033_isolation.cjs')),PW=require(pw),{decodePng}=require(path.join(qa,'r0041/png.cjs'));
if(fs.existsSync(out))throw Error('Use a new control output directory');fs.mkdirSync(out,{recursive:true});
const html='<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0}#field{position:relative;width:325px;height:530px;background:repeating-conic-gradient(#d74123 0 25%,#1978d7 0 50%) 0 0/16px 16px}#pane{position:absolute;left:64px;top:224px;width:192px;height:192px;border:1px solid #ffffff2e;border-radius:11px;background:linear-gradient(160deg,#ffffff26,#ffffff0d);-webkit-backdrop-filter:none;backdrop-filter:none}#pane.on{-webkit-backdrop-filter:blur(7px) saturate(135%);backdrop-filter:blur(7px) saturate(135%)}</style><div id="field"><div id="pane"></div></div>';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex'),write=(p,x)=>fs.writeFileSync(p,JSON.stringify(x,null,2)+'\n');
fs.writeFileSync(path.join(out,'fixture.html'),html);
const server=http.createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html','cache-control':'no-store'});res.end(html);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let incomplete=false;
 for(const engine of ['chromium','firefox','webkit']){
  const dir=path.join(out,engine);fs.mkdirSync(dir);const rec={schema:'twilight-patterned-glass-control/1',engine,fixtureSha256:sha(html),stages:{},scope:'Isolated capability control; not widget appearance acceptance'};let S,C;
  try{
   if(!fs.existsSync(PW[engine].executablePath()))throw Error('Browser executable missing');S=await iso.launch(PW,engine);rec.version=S.browser.version();
   C=await S.context({viewport:{width:420,height:640},deviceScaleFactor:1,reducedMotion:'no-preference'},{origin});const page=await C.newPage();await page.goto(origin);
   for(const [name,on] of [['off-1',false],['on',true],['off-2',false]]){
    await page.evaluate(v=>document.querySelector('#pane').classList.toggle('on',v),on);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const g=await page.evaluate(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};},f=document.querySelector('#field'),p=document.querySelector('#pane'),s=getComputedStyle(p);return {dpr:devicePixelRatio,scale:visualViewport.scale,field:rect(f),pane:rect(p),filter:s.backdropFilter,prefixed:s.webkitBackdropFilter,supports:CSS.supports('backdrop-filter','blur(7px)'),prefixedSupports:CSS.supports('-webkit-backdrop-filter','blur(7px)')};});
    if(g.dpr!==1||g.scale!==1||g.field.width!==325||g.field.height!==530)throw Error('Control geometry differs');const image=await page.locator('#field').screenshot();fs.writeFileSync(path.join(dir,name+'.png'),image);rec.stages[name]={...g,pngSha256:sha(image)};
   }
   const a=decodePng(fs.readFileSync(path.join(dir,'off-1.png'))),b=decodePng(fs.readFileSync(path.join(dir,'on.png'))),c=decodePng(fs.readFileSync(path.join(dir,'off-2.png'))),g=rec.stages['off-1'];
   if(Object.values(rec.stages).some(s=>JSON.stringify([s.field,s.pane])!==JSON.stringify([g.field,g.pane]))||[a,b,c].some(i=>i.width!==325||i.height!==530))throw Error('Unaligned control');
   const roi={x:Math.ceil(g.pane.x-g.field.x)+16,y:Math.ceil(g.pane.y-g.field.y)+16,width:Math.floor(g.pane.width)-32,height:Math.floor(g.pane.height)-32};let sum=0,max=0,changed=0,repeatMax=0;
   for(let y=roi.y;y<roi.y+roi.height;y++)for(let x=roi.x;x<roi.x+roi.width;x++){let pixel=0;for(let k=0;k<3;k++){const i=4*(y*a.width+x)+k,d=Math.abs(b.data[i]-a.data[i]);sum+=d;max=Math.max(max,d);pixel=Math.max(pixel,d);repeatMax=Math.max(repeatMax,Math.abs(c.data[i]-a.data[i]));}if(pixel)changed++;}
   rec.measurement={roi,pixels:roi.width*roi.height,changedPixels:changed,maxCodeDifference:max,meanAbsoluteCodeDifference:sum/(3*roi.width*roi.height),repeatOffMaximum:repeatMax};
   rec.result=repeatMax!==0?'INCOMPLETE_UNSTABLE_CONTROL':changed>0?'FILTER_EFFECT_DETECTED':'NO_FILTER_EFFECT_DETECTED';
  }catch(e){rec.result='INCOMPLETE';rec.error=String(e.stack||e);}
  finally{if(C)await C.context.close();if(S){await S.settle();rec.isolation=S.verdict();write(path.join(dir,'requests.json'),{verdict:rec.isolation,requests:S.ledger.requests});try{await S.close();}catch(e){rec.closeError=String(e);rec.result='INCOMPLETE';}if(!rec.isolation.ok)rec.result='ISOLATION_FAILURE';}write(path.join(dir,'record.json'),rec);}
  if(rec.result!=='FILTER_EFFECT_DETECTED')incomplete=true;console.log(JSON.stringify({engine,result:rec.result}));
 }
 await new Promise(r=>server.close(r));process.stdout.write('',()=>process.exit(incomplete?2:0));
})().catch(e=>{write(path.join(out,'setup-error.json'),{error:String(e.stack||e)});console.error(e);process.exit(1);});
NODE
```

Review the saved PNGs at 100%: the checker pattern must visibly change under the panel when filtering is enabled and return in the second off capture. Keep the measured differences even if capability reports false or no visible effect is detected. `FILTER_EFFECT_DETECTED` requires changed pixels with a stable off/off control; it is a capability observation, not an aesthetic threshold. `NO_FILTER_EFFECT_DETECTED` or an unstable/missing control keeps the corresponding filter-capability evidence incomplete. These control PNGs remain separate from every native sky/card comparison.

## 4. Distinguish firstpaint, preview, and refined

The **startup** lane pins `Date` to the exact witness and removes `simTime`, `simDate` and `timeScale` entirely. Those parameters suppress `prepareNativeFirstPaint()`. Weather parameters may remain; the head itself has no accepted weather and uses the documented 10°C/clear atmospheric fallback. The later synthetic clear weather has the same numerical atmosphere inputs but a different accepted-weather provenance. Record that difference. The pre-boot head can precede creation of the six prayer rows; retain that genuine initial shell instead of filling it artificially. The six-row check applies to the later native preview/refined card.

The recorder observes `SalahFirstPaint` publication and exports the original PNG/snapshot synchronously. It observes ordinary preview and refined publications without invoking a rendering API. A phase can be prepared and replaced before a compositor opportunity or before the automation screenshot. **A raw head/preview record does not establish that the browser displayed it.** `phaseEvidence.<tier>.card=NOT_CAPTURED` must remain NOT CAPTURED; review the uncut startup video for visible frames. If video cannot resolve the phase, its native composited evidence stays INCOMPLETE. An optional parser-stream pause after genuine head preparation can lengthen that phase for a separately labelled instrumented still; such a still would not establish ordinary startup timing and is not implemented here.

| Owner | Actual evidence fields |
|---|---|
| Firstpaint | `SalahFirstPaint.snapshot.utcMs`, `value.job.native.identity`, `value.raster.displayPresentation`, `capturedAt`, `preparedAt`, installed `#native-first-paint` CSS PNG |
| Ordinary preview | `SalahSkyPreview.state.utcMs`, `native.identity`, `publication.at` and `publication.utcMs`, `draws`, `display`, visible preview canvas and `.real-sky-preview-ready` without `.real-sky-composed` |
| Refined presentation | `realSkyState().displayed.identity`, `displayed.utcMs`, `presentationUtcMs`, `presentationDraws`, `displayed.retained`, visible `.real-sky-canvas` and `.real-sky-composed` |
| Diagnostic treatment | Firstpaint `value.raster.displayPresentation.twilightChroma.diagnostic`; preview `state.display.twilightChroma.diagnostic`; refined **displayed** `displayed.presentation.twilightChroma.diagnostic`; value `{arm,width,key}` |
| Clock/source | `SalahNativeSkyHost.capture(false)`, QA `zone`, `cache.overrides`, `cache.twilightChroma`, accepted weather/camera, exact source hashes and full fragment |

`renders`, `last.utcMs` and `realSkyFrame()` alone describe accepted numerical work and can lead displayed pixels. `presentationDraws` alone can increase when the same astronomical frame is recomposited. A newly displayed refined frame is the tuple **(displayed.identity, displayed.utcMs)** changing, while the composed canvas is visible, not retained, and within 30000 accepted-UTC ms. On these fixed scenes, no diagnostic subfield means ordinary main/default; A/B/C must match the requested key.

## 5. Sixty real seconds and actual publications

The clip lane loads `timeScale=1`, then anchors the exact UTC using `SalahClock.set({utcMs,rate:1})` once. After the first current refined publication, it records **at least 60000 ms of real monotonic elapsed time** and the advancing SIM readout. It requires at least **two additional distinct displayed tuples** during that interval and native UTC advancement within 1000 ms of real elapsed time. Timers, rAF, performance and workers remain native. There is no renderer mode, worker rejection, asset hold or `request(true)` loop preventing or manufacturing refinement.

Retain the original Playwright WebM, `clipStart/clipEnd`, all publication raw PNGs, accepted/native UTC, each tuple and native `presentationDraws`/lifecycle/error fields. The `putImageData` observer records the real paint-call time and a microtask observation of the resulting published metadata: these **bound** publication time; they do not claim an exact compositor scan-out instant. Node receipt timestamps provide real UTC beside page-relative performance time. Recorder PNG readbacks add diagnostic work; this is not a scheduler performance benchmark.

The original Playwright WebM is **compressed acquisition**, not a lossless record of compositor pixels. Verify its duration independently. For a review crop, derive the integer enclosing rectangle from the measured card bounds in `record.json`; the command below rejects changed start/end geometry or an unexpected video scale. Fractional card coordinates retain every enclosing source pixel, including any fractional-edge margin. It performs no resize or subpixel alignment:

```bash
TWILIGHT_CELL="/absolute/path/to/engine/arm/-6/clip"
node - "$TWILIGHT_CELL" <<'NODE'
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const dir=process.argv[2],r=JSON.parse(fs.readFileSync(path.join(dir,'record.json'))),a=r.captures.clipStart.geometry,b=r.captures.clipEnd.geometry;
if(a.dpr!==1||a.visualScale!==1||JSON.stringify(a.card.rect)!==JSON.stringify(b.card.rect))throw Error('Card scale/position changed; review original video');
const source=path.resolve(dir,r.video),probe=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=width,height,pix_fmt:format=duration','-of','json',source],{encoding:'utf8'})),stream=probe.streams[0];
if(stream.width!==420||stream.height!==640)throw Error('Video does not match the recorded viewport; do not rescale silently');
const q=a.card.rect,x=Math.floor(q.x),y=Math.floor(q.y),width=Math.ceil(q.x+q.width)-x,height=Math.ceil(q.y+q.height)-y;
if(x<0||y<0||x+width>stream.width||y+height>stream.height)throw Error('Card enclosure exceeds video');
const output=path.join(dir,'card-enclosing-pixels.mkv'),filter='crop='+width+':'+height+':'+x+':'+y+':exact=1';
fs.writeFileSync(path.join(dir,'video-crop.json'),JSON.stringify({source,probe,measuredCard:q,enclosingPixels:{x,y,width,height},filter,sourceQuality:'compressed Playwright WebM',transcode:'FFV1 preserves decoded cropped pixels; prior acquisition losses remain'},null,2)+'\n');
console.log(JSON.stringify({durationSeconds:Number(probe.format.duration),measuredCard:q,enclosingPixels:{x,y,width,height}}));
execFileSync('ffmpeg',['-nostdin','-n','-i',source,'-map','0:v:0','-vf',filter,'-an','-c:v','ffv1','-pix_fmt',stream.pix_fmt,'-vsync','0',output],{stdio:'inherit'});
NODE
```

Keep the original file even when making that review copy. The FFV1 transcode adds no further coding loss to the decoded crop; it cannot undo the original WebM compression and must not be labelled an original lossless capture. It includes startup plus the measured ≥60 s interval; no cuts, sped-up playback, duplicated frames or interpolation. The interval's real timestamps and the file duration are separate checks. Watch at native card size and 1× speed for the curved seam moving through the lower panel and for a preview/refined flash. At least one observed gate crossing must be visible or attributable in aligned raw frames; two fresh publications alone do not establish it. A clip with no witnessed crossing is INCOMPLETE for TC3 even if the collector says ACQUIRED. Missing workers, no new tuple, stale frames, pauses or a frozen SIM clock remain failures/incomplete records. **Never use `qaState().clouds.hash` as motion evidence.**

## 6. Signed paired residuals and decisions

The `--compare` command pairs **frozen, same-engine, same-arm, same-UTC** refined captures with their limiter-off controls. It refuses changed source hashes, absent off transforms, mismatched geometry/UTC, or unstable screenshot identity. It emits native card and raw `*.signed-effect-x8.png` views (128 = zero, +8 display codes per one signed difference code), gzip JSON arrays retaining the sign of every lower right/down edge, and `paired-residual-summary.json`. These views are analysis aids; the native-size original remains the visual authority.

For each channel independently, take the signed subtraction first:

```text
R(p)       = C(p) − O(p)
Espace(p,n)= R(n) − R(p)
           = (C(n)−C(p)) − (O(n)−O(p))
Etime(p)   = (C(t2,p)−C(t1,p)) − (O(t2,p)−O(t1,p))
Etier(p)   = (Cpreview(p)−Crefined(p)) − (Opreview(p)−Orefined(p))
```

Here C is that treatment's actual image and O its matched limiter-off image. Never subtract independently computed maxima. The full lower-edge population is retained so a moved or steep ramp cannot disappear by selecting only the old line. For the TC2 numerical bound, select the union of the baseline q=0 edges and every edge intersecting the declared candidate ramp or its boundaries; the floating-code and analytic parts still come from the numerical instrument. The browser summary's **all-edge maximum is descriptive**, not this selected-population oracle.

For the glass finding, project the retained baseline curved contour with the measured map above and inspect the signed residual on that curve and within ±8 CSS px (the native 7 px blur plus one pixel sampling allowance). Compare all three views together: main/arm raw canvas, unchanged composited lower crop, and the same two limiter-off controls. Ordinary row borders/text/glass gradients exist in both arms and should cancel when aligned; a residual curve tracking the raw gate is evidence of transmission. Inspect the original lower crop at 100% for visibility. A signed residual detected only after ×8 amplification is not a native-size perceptual PASS/FAIL. Mark **not detected through glass** when appropriate; do not invent a visible main seam to satisfy the control.

The main −5° raw witness must reproduce a defect-specific failure before claiming an improvement in an engine. If it does not, stop that claim and resolve source/UTC/tier/fixture mismatch. Healthy ordinary sky gradients can exceed one code: never reject the whole image by an all-neighbour ≤1 rule. −3° is the healthy no-active-limiter control. Exact same-image signed self-comparison must be zero; an unaligned pair must not be used.

Fixed t/t+4000 ms and same-UTC tier pairs are separate numerical/capture cells; a live clip is not automatically an exactly four-second pair. For clip attribution, use the **actual two publication UTCs** to replay the same arm and off control as frozen captures (use `--elevations -6 --utc-ms <the exact recorded number> --lanes still` for each of the two instants and repeat with `--control off`; retain the original publication metadata). Never label two nearby video frames “4000 ms” because the request interval defaults to 4000. The raw/controller arrays must show an actual baseline gate-membership crossing at those UTCs. No stale-frame or publication claim may be inferred from the numerical baseline's two samples.

Report one row per engine × elevation × treatment × phase with: exact source, UTC/identity, raw/card/crop paths, geometry/filter capability, signed metric population and values, visual seam result, physical-fidelity verdict, experiential-fidelity verdict, failures and residual approximations. Clips add real duration/new-publication/crossing fields. Preserve NOT RUN, NOT CAPTURED, ERROR and INCOMPLETE. The owner selects the treatment/width and visible colours only after reviewing the native comparisons; source safety and successful acquisition are not that decision.
