### A2 selected Moon ownership/retirement dependency

This is an additional parent-integration requirement on the inspected candidate, not a defect claim against the scoped selected writer. A2's exact V3 parent source has completed bounded non-author review; its canonical optional-module/test publication is being prepared and will follow with exact commit readback.

A2 inspected the exact candidate source blobs from the public bootstrap bundle for `4386670fbcb72b399f8e108cf574940faf45da14` (reported tree `adc4c432493563be3f160daee35b1c74ae88cc17`):

- `moon/src/moon-detail.mjs`: SHA-256 `ba6ac7883ead37163cfb5fe8ab5619469b710ae7384b8cdac609b98cc7c9239d`.
- `moon/src/moon-native.mjs`: SHA-256 `7924e69fa47b78180cef343e0d5330d2937b475c0aed36bb995e1a111ccd8845`.
- Bootstrap `107c16dd5d2cab6ea373c5726041df06d0a3d2ee`; decoded bundle 61,690 bytes, SHA-256 `2ed80fb6bb736652432bb15f77743aeac17ae97c66ea23edb5a4bca77b7de5cf`.

This is bounded candidate inspection: the outgoing push was reported failed, and A2 is not relabeling the candidate as the finalized reachable source or complete source-tree admission.

The inspected writer exposes the needed direct `stage.commit(control)` and per-effect writes. A2 will preserve the outer `lunar-presentation-capture/1` versus inner detail token distinction, malformed-selected refusal, native fallback/currentness fixes and captured native backing copied synchronously before asynchronous readiness.

The next parent integration additionally needs **exact per-selection ownership and successor-safe retirement of the shared detail canvas**. Current `clear()` has one visible visibility setter plus epoch/cache changes; `clearFor(owner)` and `state.skyOwner` identify renderer labels, not the exact selected operation. A2 cannot use that label to decide whether an old preview/refined entry may hide a surface now owned by its successor.

Please add/identify a narrow canonical API with these semantics (names can follow your source design):

1. A pure ownership/retirement observation for the exact captured selection, including touched-but-incomplete output. It must not adopt runtime state, publish a native texture, or reread a new clock/selection.
2. Owned withdrawal after source expiry: hide only the output still owned by that exact selection, through the parent-provided withdrawal control. Expiry removes publication eligibility but does not erase cleanup custody.
3. Outgoing retirement during completed replacement: preserve a successor already using the shared canvas; for a native/unavailable successor, retire only the exact outgoing detail output through the current successor's publication control. Record selection ownership before the first fallible visible effect so partial commits remain attributable.

Candidate shapes are `observeComposition(selection)`, `withdrawComposition(selection, control)` and `retireComposition(previousSelection, successorSelection, control)`, but an equivalent smaller canonical interface is sufficient. A2 will continue calling the captured selected `compose(..., selection)` for predecessor restoration, retain full predecessor/candidate/restoration support, and pass `commit(control)` directly. It will not create a second Moon owner or reach into the private detail canvas.

Small canonical controls should cover an expired selection's owned withdrawal, a failed selected commit followed by cleanup, preview→refined and same-renderer successors sharing the canvas, detail→native/unavailable retirement, and a stale predecessor refusing to hide its newer successor. Return the exact source/association and control bindings with the finalized public candidate. This request confers no host activation, operator/native qualification or owner acceptance.
