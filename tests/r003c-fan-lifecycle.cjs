'use strict';

// Route callbacks are browser-owned. Their errors must reach the caller even
// when the last DOM observation has already returned. HTTP delivery and local
// blob lifetime have different terminal authorities: only acknowledged context
// disposal can cancel an in-origin blob without a network terminal event.
function pageLifecycle({ dispose, detach, poison, releaseOnSetupFailure, driver, owner = driver,
  origin: initialOrigin, timeoutMs = 15000 }) {
  const pending = new Set();
  const errors = new Set();
  const requests = new Map();
  const completedRequests = new Map();
  const disposedBlobs = new Map();
  const events = [];
  const startedAt = Date.now();
  let sequence = 0;
  let requestSequence = 0;
  let origin = initialOrigin;
  let closing;
  let detached = false;
  let disposing = false;
  let disposalAcknowledged = false;
  let phase = 'open';

  function trace(event, details = {}) {
    events.push({ sequence: ++sequence, elapsedMs: Date.now() - startedAt, owner, phase, event, ...details });
  }
  function requestView(request) {
    return { requestId: request.requestId, networkId: request.networkId, url: request.url,
      owner: request.owner, resourceType: request.resourceType, initiator: request.initiator,
      kind: request.kind, routeOutcome: request.routeOutcome, refused: request.refused };
  }
  function diagnostics() {
    return { driver, owner, origin, phase, disposalAcknowledged,
      pendingRequests: [...requests.values()].map(requestView),
      errors: [...errors].map(error => error?.message ?? String(error)),
      events: events.map(event => ({ ...event })) };
  }
  function attach(error) {
    if (error && typeof error === 'object') error.diagnostics = diagnostics();
    return error;
  }
  function record(error) {
    if (!errors.has(error)) trace('error', { message: error?.message ?? String(error) });
    errors.add(error);
  }
  function bindOrigin(url) {
    const parsed = new URL(url);
    origin = parsed.origin;
    trace('navigation-origin', { url: parsed.href, origin });
  }
  function watch(operation) {
    const task = operation.catch(record).finally(() => pending.delete(task));
    pending.add(task);
    return task;
  }
  function track(route) {
    if (detached) return Promise.resolve();
    return watch(Promise.resolve().then(route));
  }
  function localBlob(url, requestOwner) {
    try {
      const parsed = new URL(url);
      const site = new URL(origin);
      return parsed.protocol === 'blob:' && parsed.origin === origin && requestOwner === owner &&
        site.protocol === 'http:' && site.hostname === '127.0.0.1';
    } catch { return false; }
  }
  function cancelDisposedBlob(id, request) {
    trace('request-cancelled-by-disposal', requestView(request));
    requests.delete(id);
    disposedBlobs.set(id, request);
    request.resolve();
  }

  // An interception acknowledgement releases a request. HTTP still needs its
  // matching engine terminal event. Local blob cancellation is recorded only
  // after the promise for this lifecycle's context disposal acknowledges.
  function requestStarted(id, url, details = {}) {
    if (detached || disposedBlobs.has(id)) return;
    const existing = requests.get(id);
    if (existing) {
      if (details.resourceType && details.resourceType !== 'unknown') existing.resourceType = details.resourceType;
      if (details.initiator) existing.initiator = details.initiator;
      if (url !== existing.url) {
        const previousUrl = existing.url;
        existing.url = url;
        existing.kind = localBlob(url, existing.owner) ? 'local-blob' : 'network';
        trace('request-redirected', { ...requestView(existing), previousUrl });
      }
      return;
    }
    const { promise, resolve } = Promise.withResolvers();
    const requestOwner = details.owner ?? owner;
    const request = { promise, resolve, requestId: 'request-' + (++requestSequence),
      networkId: typeof id === 'string' || typeof id === 'number' ? id : undefined,
      url, owner: requestOwner, resourceType: details.resourceType ?? 'unknown',
      initiator: details.initiator, kind: localBlob(url, requestOwner) ? 'local-blob' : 'network',
      routeOutcome: 'not-intercepted', refused: false };
    requests.set(id, request);
    trace('request-started', requestView(request));
    if (disposalAcknowledged && request.kind === 'local-blob') cancelDisposedBlob(id, request);
  }
  function routeOutcome(id, outcome, details = {}) {
    const request = requests.get(id) ?? disposedBlobs.get(id) ?? completedRequests.get(id);
    if (request) request.routeOutcome = outcome;
    trace('route-' + outcome, { ...(request ? requestView(request) : {
      networkId: typeof id === 'string' || typeof id === 'number' ? id : undefined }), ...details });
  }
  function requestRefused(id) {
    const request = requests.get(id);
    if (request) request.refused = true;
    routeOutcome(id, 'refused');
  }
  function requestEnded(id, failureText) {
    if (detached) return;
    const cancelled = disposedBlobs.get(id);
    if (cancelled) {
      // This is a later terminal notification for a resource whose lifetime
      // already ended at the acknowledged disposal of this exact context.
      trace('request-terminal-after-disposal-cancellation', { ...requestView(cancelled), failureText });
      return;
    }
    const request = requests.get(id);
    trace(failureText === undefined ? 'request-finished' : 'request-failed', {
      ...(request ? requestView(request) : { networkId: String(id) }), failureText });
    if (failureText !== undefined && !request?.refused) {
      record(new Error(driver + ' request failed: ' + failureText + ' (' + (request?.url ?? id) + ')'));
    }
    requests.delete(id);
    if (request) completedRequests.set(id, request);
    request?.resolve();
  }
  function failure(label) {
    return attach(new AggregateError([...errors], driver + ' ' + label + ': ' +
      [...errors].map(error => error?.message ?? String(error)).join('; ')));
  }
  function observe(operation) {
    if (closing) return Promise.reject(new Error(driver + ' page is closing'));
    if (errors.size) return Promise.reject(failure('page operation failed'));
    const result = Promise.resolve().then(operation);
    watch(result);
    return result;
  }
  function bounded(operation, until, label) {
    let timer;
    const timeout = new Promise((_, reject) => {
      const expire = () => {
        const urls = [...requests.values()].map(request => request.url);
        reject(new Error(driver + ' timeout ' + label + (urls.length ? ': ' + urls.join(', ') : '')));
      };
      const remaining = until - Date.now();
      if (remaining <= 0) expire();
      else timer = setTimeout(expire, remaining);
    });
    return Promise.race([timeout, operation]).finally(() => clearTimeout(timer));
  }
  function outstanding(beforeDisposal) {
    return [...pending, ...[...requests.values()]
      .filter(request => !beforeDisposal || request.kind !== 'local-blob')
      .map(request => request.promise)];
  }
  async function drain(beforeDisposal) {
    const deadline = Date.now() + timeoutMs;
    for (let work; (work = outstanding(beforeDisposal)).length;) {
      await bounded(Promise.all(work), deadline,
        'waiting for requests ' + (beforeDisposal ? 'before' : 'after') + ' disposal');
    }
  }
  async function settle(setupErrors) {
    if (setupErrors.length) {
      for (const error of setupErrors) record(error);
      try { await releaseOnSetupFailure?.(); } catch (error) { record(error); }
    }
    phase = 'draining-before-disposal';
    trace('drain-started');
    try { await drain(true); } catch (error) { record(error); }
    let cleanupFailed = false;
    disposing = true;
    phase = 'disposing';
    trace('disposal-requested');
    try {
      await bounded(dispose(), Date.now() + timeoutMs, 'disposing context');
      disposalAcknowledged = true;
      trace('disposal-acknowledged');
      for (const [id, request] of requests) {
        if (request.kind === 'local-blob') cancelDisposedBlob(id, request);
      }
    } catch (error) {
      record(error);
      cleanupFailed = true;
      poison(error);
    }
    // Admit callbacks until disposal and the final drain both complete. Route
    // and protocol errors still fail even if their resource is a local blob.
    phase = 'draining-after-disposal';
    trace('drain-started');
    try { await drain(false); } catch (error) { record(error); cleanupFailed = true; }
    detached = true;
    detach?.();
    phase = errors.size ? 'failed' : 'settled';
    trace('settlement-' + phase);
    if (errors.size) {
      if (setupErrors.length && errors.size === 1 && !cleanupFailed) throw attach(setupErrors[0]);
      const error = failure(setupErrors.length ? 'page setup and context cleanup failed' : 'page settlement failed');
      if (cleanupFailed) poison(error);
      throw error;
    }
  }
  function close(...setupErrors) {
    closing ??= settle(setupErrors);
    return closing;
  }
  function targetClosed(error) {
    trace('context-or-page-closed', { expected: disposing });
    if (!disposing) record(error);
  }
  return { track, record, requestStarted, requestRefused, requestEnded, routeOutcome,
    targetClosed, bindOrigin, diagnostics, observe, close };
}

module.exports = { pageLifecycle };
