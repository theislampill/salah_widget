/* PROPOSAL ONLY. Merge this operation into the R003F-owned detail wrapper.
 * This is NOT a replacement for the peer's independently reviewed third-arg
 * transport. `inner` is that wrapper's captured startMoonDetail instance.
 * The operation is an explicitly acting producer, never a diagnostic read.
 */
captureComposition(request) {
  if (retired || disposed || document.hidden) return null;
  presentForCompose();
  let s = capture();
  if (!s) return null; // unknown native scene cannot mint a token
  const hasPresentation = presentation(s); // may adopt an eligible waiting preview
  if (hasPresentation) syncTexture(s);
  // Publication may synchronously call native code; bind only after it returns.
  s = capture();
  if (!s || s.paused || disposed || document.hidden) return null;
  const acceptedAtCapture = accepted, waitingAtCapture = waitingPreview;
  const record = matches(acceptedAtCapture, s) ? acceptedAtCapture : null;
  if (!record && presentableAt(s)) return null; // unsettled adoption; retry producer
  const selectedUp = profileMode === 'reference' ? 1 : Math.max(0, Math.min(1, s.up));
  const selectedScope = scope(s);
  const current = () => {
    if (retired || disposed || document.hidden || accepted !== acceptedAtCapture || waitingPreview !== waitingAtCapture) return false;
    const fresh = capture(); // exact existing read, no producer or publication call
    if (!fresh || fresh.paused || scope(fresh) !== selectedScope) return false;
    if ((profileMode === 'reference' ? 1 : Math.max(0, Math.min(1, fresh.up))) !== selectedUp) return false;
    return record ? matches(record, fresh) : !presentableAt(fresh);
  };
  if (!current()) return null;
  const detailCapture = record ? inner.captureComposition({...request, up: selectedUp, current}) : null;
  // A2 must copy nativeSurface synchronously when mode=native; it may never
  // reread this mutable canvas after a decode. The A2 native fallback capture
  // additionally binds its original photo CTM/rectangle, readiness and opacity.
  // An unavailable slot is a truthful record, not a Moon-presence exception.
  return Object.freeze({schema: 'lunar-presentation-capture/1',
    mode: detailCapture ? 'detail' : record ? 'native' : 'unavailable',
    purpose: 'presentation-only', grantsPhysicalLight: false,
    current, detail: detailCapture, nativeSurface: record ? canvas : null});
}
