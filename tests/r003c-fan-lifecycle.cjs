'use strict';

// Route callbacks are browser-owned. Their errors must reach the caller even
// when the last DOM observation has already returned.
function pageLifecycle({ dispose, detach, poison, releaseOnSetupFailure, driver, timeoutMs = 15000 }) {
  const pending = new Set();
  const errors = new Set();
  const requests = new Map();
  let closing;
  let detached = false;
  let disposing = false;

  function record(error) {
    errors.add(error);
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

  // A successful interception command merely releases the request. The
  // engine's terminal network event confirms delivery or reports failure.
  function requestStarted(id, url) {
    if (detached || requests.has(id)) return;
    const { promise, resolve } = Promise.withResolvers();
    requests.set(id, { url, resolve, refused: false });
    watch(promise);
  }

  function requestRefused(id) {
    const request = requests.get(id);
    if (request) request.refused = true;
  }

  function requestEnded(id, failureText) {
    if (detached) return;
    const request = requests.get(id);
    if (failureText !== undefined && !request?.refused) {
      record(new Error(driver + ' request failed: ' + failureText + ' (' + (request?.url ?? id) + ')'));
    }
    requests.delete(id);
    request?.resolve();
  }

  function failure(label) {
    return new AggregateError([...errors], driver + ' ' + label + ': ' +
      [...errors].map(error => error?.message ?? String(error)).join('; '));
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

  async function settle(setupErrors) {
    if (setupErrors.length) {
      record(setupErrors[0]);
      try {
        await releaseOnSetupFailure?.();
      } catch (error) {
        record(error);
      }
    }
    let deadline = Date.now() + timeoutMs;
    try {
      while (pending.size) await bounded(Promise.all([...pending]), deadline, 'waiting for requests before disposal');
    } catch (error) {
      record(error);
    }
    let cleanupFailed = false;
    disposing = true;
    try {
      await bounded(dispose(), Date.now() + timeoutMs, 'disposing context');
    } catch (error) {
      record(error);
      cleanupFailed = true;
      poison(error);
    }
    // A route may arrive while disposal is awaiting its browser reply. Keep
    // admission open until the last such callback has also settled.
    deadline = Date.now() + timeoutMs;
    try {
      while (pending.size) await bounded(Promise.all([...pending]), deadline, 'waiting for requests after disposal');
    } catch (error) {
      record(error);
      cleanupFailed = true;
    }
    detached = true;
    detach?.();
    if (errors.size) {
      if (setupErrors.length && errors.size === 1 && !cleanupFailed) throw setupErrors[0];
      const error = failure(setupErrors.length ? 'page setup and context cleanup failed' : 'page settlement failed');
      if (cleanupFailed) poison(error);
      throw error;
    }
  }

  function close(...setupErrors) {
    closing ??= settle(setupErrors);
    return closing;
  }

  // Closing a context normally detaches its target. Earlier detachments
  // invalidate observations even when no command was outstanding.
  function targetClosed(error) {
    if (!disposing) record(error);
  }
  return { track, record, requestStarted, requestRefused, requestEnded, targetClosed, observe, close };
}

module.exports = { pageLifecycle };
