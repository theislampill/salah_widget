# V2 API delta: a publisher has one lifetime parent

Status: disabled/uninstalled author proposal. This supplements the preserved V1 `API-AND-HOST-PLAN.md`; selected payload, clocks, direct Moon controls, full support, recovery and callback obligations remain unchanged.

## Construction

```javascript
const parent = new NativeCompositionPublication({
  card,
  publication: thisRendererSolarPublication,
  owner: rendererInstance,
  registered: originalExactInstancePredicate
});
```

The exact publisher object can be acquired by **one successful parent constructor for its lifetime**, even if another parent supplies the same renderer token or another card. Both actual pinned hosts already create separate solar publishers for their own renderer instances. Keep that topology when later installing the parent.

| Condition | Result |
|---|---|
| Publisher was acquired successfully by any parent | Throw `TypeError`, `code === 'NATIVE_COMPOSITION_PUBLISHER_OWNED'`, before reading any publisher property or method. |
| Previously unacquired publisher has `disposed === true` | Throw `TypeError`, `code === 'NATIVE_COMPOSITION_PUBLISHER_DISPOSED'`, before acquiring methods. |
| Required method acquisition throws or fails validation | Propagate that error and remove only this failed constructor's provisional claim. |
| A method or disposed-state getter reenters construction | The nested construction gets the exact owned-publisher refusal; it cannot obtain an alias. |
| Construction succeeds | Retain the claim permanently. Withdrawal, unregister, cancellation, cleanup and disposal do not release it. |

An already owned publisher gets the owned refusal even if it is now disposed. There is no new parent `dispose()` and no publisher transfer/reuse method. Replacing a renderer means creating its own new publisher, not constructing another parent around the retired publisher. A constructor that throws returns no parent; if acquisition failed before success, repair the original input and retry construction as appropriate. Do not catch an owned error and continue by directly manipulating that publisher.

## Admission and retirement

`stage(input, ready, onError)` keeps its existing signature. After the existing publisher is disposed, the parent's admission guard reports busy and returns `false` **before reading `input` or acquiring its capture**. Do not use `busy === false` as the sole lifecycle registration check; keep the existing original registration predicate and expiry rules.

No cancellation or cleanup algorithm changed. Keep these separate observations:

1. `withdraw()` completes this parent's owned visible withdrawal or retains the reservation for `retryRecovery()`. It may return true while private capture cleanup remains unfinished.
2. `retryCleanup()` drains unfinished private capture releases. Until then, the existing card cleanup set blocks shared-card admission, including a different parent with a different publisher.
3. After visible and private custody are drained, the renderer may perform its existing publisher disposal. A thrown publisher surface disposal remains the same renderer's retry obligation. The permanent claim prevents another parent from taking that partly disposed publisher.
4. While the publisher reports disposed, no stage can be admitted through the old parent. A new renderer uses a new publisher. The permanent claim cannot be reset by changing the publisher's public fields; resurrecting a disposed publisher is outside the supported API.

The parent does not automatically call `publication.dispose()`. A successful visible withdrawal is not a claim that resource disposal completed. Do not dispose the publisher underneath a retained current parent receipt or unfinished parent recovery/cleanup and then interpret the parent's old entry as a live publication.

## Supported sharing and host integration

Multiple parent instances may still share a card **when their publishers are distinct**. Existing shared-card reservation/support/cleanup rules continue to coordinate those parents. Retained P09 and new O09 exercise the supported cross-publisher paths; new O02 also rejects aliasing across different cards.

The parent module uses exact object identity within its imported module instance. Pass the actual publisher, not multiple wrappers/proxies over one resource, and use the same canonical parent module for cooperating hosts. Direct external publisher mutation is not controlled by this map. During host integration, replace existing lifecycle cancellation/disposal paths with the required parent withdrawal/retry sequence before their final owned resource disposal; an unchanged raw `cancel()` call can still invalidate a publisher receipt outside parent control.

There is no reason to recreate the parent per frame, cache hit or staged handoff. Reuse the renderer's one parent and one publisher until renderer retirement. The prepared preview handoff remains preparation; refined cache-skip still requires a transaction for its actual visible effects. Each effect has its own control call and pure support/retirement observations, including same-owner shared-canvas replacement. Original clocks, the specifically scoped preview 200 ms foreground limit, optional diffuse handling, full selected payload, original source authority and the once-applied return factor are unchanged.

No actual host is changed here. The proposed ownership repair must be received independently before adoption; canonical Moon and actual host/operator joins must still be received through their proper owners before enabling this module.
