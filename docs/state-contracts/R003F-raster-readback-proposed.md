# R003F raster readback — PROPOSED

**Status: offline instrumentation and an unresolved qualification blocker.**
No browser was launched for this work. The Firefox helper's protocol fixtures
are not Firefox observations. No equivalence or exception below is approved.

F-OUT-3 requires the default experiment and the repeat with GPU rasterization
disabled. It does not require the default run to use hardware. An observed
software default is valid evidence of that default; it does not demonstrate a
hardware-versus-software contrast. Requested flags alone prove no actual mode.

## Evidence available to the driver

| Engine | Route | Current limit |
| --- | --- | --- |
| Chromium | Browser-process `SystemInfo.getInfo`, `gpu.featureStatus.rasterization`. | Native observation still required on the exact Windows build and campaign. |
| Firefox | `r003f_raster_readback.cjs`: loopback Marionette native-context XPCOM getters, after the bound screenshot. | Offline protocol tested only; exact Windows integration and native observation remain required. |
| Windows WebKit | Bundled Playwright's command line and native preferences can establish requested configuration. | No supported actual raster-backend readback has been established. F-OUT-3 and campaign qualification remain withheld. |

## Firefox integration contract

1. Allocate a private loopback port. Apply `firefoxLaunchOptions(options,
   {port})`. Connect the helper to the **same** launched Firefox process before
   capture. Supply its actual PID, executable, and exact version; a launcher
   PID that differs from the browser PID must not be guessed into agreement.
   The current source uses `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1`; older builds
   require a separately verified launch recipe. Do not navigate privileged
   pages or substitute a second Firefox instance.
2. Use a fresh 48-hex session nonce in the ordinary loopback capture URL's
   `r003fSession` fragment parameter. After a screenshot has completed, call
   `session.read({attemptId,captureSha256,capturedAt,expectedUrl,sessionNonce,
   requested})` while that exact page remains open. `capturedAt` is the actual
   screenshot completion time. Do not use a pre-page startup readback.
3. Retain the returned receipt with the capture's metadata and include it in
   the campaign artifact hashes. It binds the native process, session, version,
   executable SHA-256, unique page URL, attempt, PNG digest, script digest and
   observation time. The helper checks executable bytes again for every read.
4. Native `webrender_software` and `webrender_software_d3d11` establish software
   WebRender; the latter can retain D3D11 compositing. Native `webrender`
   establishes the hardware WebRender branch. `none`, unknown modes, missing or
   duplicate page identity, stale captures/readbacks, wrong PID/version/path,
   malformed protocol and timeouts withhold. A disabled request observed as
   hardware is never certified disabled.
5. Commands are sequential and bounded. Only connection refusal while the
   Marionette listener starts is retried to the startup deadline. A protocol
   or identity failure is not retried into acceptance. Close the observation
   session after captures; record any cleanup error. Browser shutdown remains
   the acquisition owner's responsibility.

## WebKit cause and owner question

The missing route is an **instrument capability gap**, not an uncollected
observation. Playwright's Windows launcher requests disabled accelerated
compositing; its embedder applies that preference. `Playwright.getInfo` reports
the OS only. `LayerTree` reports compositing topology and reasons, not the
actual raster backend. An empty layer list or a WebGL renderer string must not
be relabelled a GPU-raster observation.

**Owner question:** What evidence is authoritative for the Windows WebKit
GPU-disabled F-OUT-3 repeat when the bundled engine exposes no established
actual-raster readback?

| Proposed option | Work and permitted claim |
| --- | --- |
| **A — retain the literal requirement (recommended).** | Commission and independently qualify a concrete native telemetry, trace or engine diagnostic route, then collect it on the exact session. At least one additional instrumentation round and a bounded Windows probe are needed; cost remains uncertain until a usable native signal is identified. No criterion changes. |
| B — approve a precisely bounded WebKit equivalent. | Define and qualify observed noncomposited topology plus exact engine/configuration identity as the accepted WebKit evidence. This is an owner amendment; a collection/import instrument and native probe are still needed. Claim only the approved equivalence, and disclose when both modes are software. |
| C — approve a platform/engine exception or alternative. | State the replacement population, evidence and claim limit explicitly. Revise the plan and qualify that route. The original full three-engine raster claim cannot be retained unchanged. |

Recommendation A preserves the filed claim. This branch does not choose B or C.
The B0 product choice does not remove the filed G-F0 population or this gap.

## Primary source basis

- Firefox [Marionette protocol](https://firefox-source-docs.mozilla.org/remote/marionette/Protocol.html)
  and [system access](https://firefox-source-docs.mozilla.org/remote/Security.html).
- Firefox [native capability object and session cleanup](https://github.com/mozilla-firefox/firefox/blob/ca8daff568588b9bd80ae42be048e22467cbb003/testing/marionette/client/marionette_driver/marionette.py),
  [native session deletion](https://github.com/mozilla-firefox/firefox/blob/ca8daff568588b9bd80ae42be048e22467cbb003/remote/marionette/driver.sys.mjs),
  [actual compositor getter](https://github.com/mozilla-firefox/firefox/blob/ca8daff568588b9bd80ae42be048e22467cbb003/widget/GfxInfoBase.cpp),
  and [software/hardware names](https://github.com/mozilla-firefox/firefox/blob/ca8daff568588b9bd80ae42be048e22467cbb003/gfx/layers/LayersTypes.cpp).
- Playwright [Windows WebKit launch](https://github.com/microsoft/playwright/blob/a3175bf35c2ae92efc078de2d5c340bbec82e204/packages/playwright-core/src/server/webkit/webkit.ts),
  [applied preference](https://github.com/microsoft/playwright/blob/a3175bf35c2ae92efc078de2d5c340bbec82e204/browser_patches/webkit/embedder/Playwright/win/MainWindow.cpp),
  and [available protocol fields](https://github.com/microsoft/playwright/blob/a3175bf35c2ae92efc078de2d5c340bbec82e204/packages/playwright-core/src/server/webkit/protocol.d.ts).

These sources explain the instrument design. They are not observations of the
later campaign's installed browser binaries.
