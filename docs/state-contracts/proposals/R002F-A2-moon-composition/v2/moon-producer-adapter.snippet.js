/* PROPOSAL V2. Receive this operation into R003F's actual captured detail
 * wrapper; it does not duplicate the peer's optional third-argument transport.
 * This is an acting preparation operation. Its returned current() only reads.
 */
captureComposition(request) {
  if (retired || disposed || document.hidden) return null;
  presentForCompose();
  let s = capture();
  if (!s) return null;
  const hasPresentation = presentation(s);
  if (hasPresentation) syncTexture(s);
  // Texture publication can synchronously call native code. Capture authority
  // only after that producer work, and never manufacture a missing clock.
  s = capture();
  if (!s || s.paused || disposed || document.hidden ||
      typeof s.initialWarranted !== 'boolean' || typeof s.presentationReady !== 'boolean' ||
      !clock || ![clock.utcMs, clock.now, clock.rate, s.timeScale ?? 1].every(Number.isFinite)) return null;
  const selectedEpoch = epoch;
  const selectedClock = Object.freeze({utcMs: clock.utcMs, now: clock.now, rate: clock.rate});
  const selectedAdmission = Object.freeze({initialWarranted: s.initialWarranted,
    presentationReady: s.presentationReady, timeScale: s.timeScale ?? 1});
  if (selectedClock.rate !== selectedAdmission.timeScale) return null;
  const acceptedAtCapture = accepted, waitingAtCapture = waitingPreview;
  const record = matches(acceptedAtCapture, s) ? acceptedAtCapture : null;
  if (!record && presentableAt(s)) return null;
  const selectedUp = profileMode === 'reference' ? 1 : Math.max(0, Math.min(1, s.up));
  const selectedScope = scope(s);
  const current = () => {
    try {
      if (retired || disposed || document.hidden || epoch !== selectedEpoch ||
          accepted !== acceptedAtCapture || waitingPreview !== waitingAtCapture ||
          !clock || ![clock.utcMs, clock.now, clock.rate].every(Number.isFinite) ||
          clock.rate !== selectedClock.rate) return false;
      const fresh = capture(), now = performance.now();
      if (!fresh || !Number.isFinite(now) || fresh.paused || scope(fresh) !== selectedScope ||
          fresh.initialWarranted !== selectedAdmission.initialWarranted ||
          fresh.presentationReady !== selectedAdmission.presentationReady ||
          (fresh.timeScale ?? 1) !== selectedAdmission.timeScale) return false;
      // The original owner's continuity predicate still applies. A later poll
      // may rebase its clock; it cannot erase this receipt's original origin.
      if (clockDiscontinuous(fresh, now) ||
          Math.abs((fresh.utcMs - selectedClock.utcMs) - (now - selectedClock.now) * selectedClock.rate) > 1000) return false;
      if ((profileMode === 'reference' ? 1 : Math.max(0, Math.min(1, fresh.up))) !== selectedUp) return false;
      return record ? matches(record, fresh) : !presentableAt(fresh);
    } catch { return false; }
  };
  if (!current()) return null;
  const detailCapture = record ? inner.captureComposition({...request, up: selectedUp, current}) : null;
  // Native fallback remains a synchronous copy requirement for A2. This
  // reference is never permission to read the mutable backing after a decode.
  // An admitted unavailable slot is a truthful failure/withheld observation,
  // never an exception to required night-time Moon presence or opacity.
  const absence = record ? null : !selectedAdmission.initialWarranted ? 'native-not-warranted' :
    !selectedAdmission.presentationReady ? 'native-scene-pending' : 'presenter-unavailable';
  return Object.freeze({schema: 'lunar-presentation-capture/1',
    mode: detailCapture ? 'detail' : record ? 'native' : 'unavailable',
    purpose: 'presentation-only', grantsPhysicalLight: false,
    epoch: selectedEpoch, originalClock: selectedClock, nativeAdmission: selectedAdmission, absence,
    current, detail: detailCapture, nativeSurface: record ? canvas : null});
}
