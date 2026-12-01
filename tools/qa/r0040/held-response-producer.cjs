'use strict';

// An owned loopback fixture, not a browser launcher or a process-lease verifier.
// The recipe must install its context-wide loopback routing before creating a
// page, then attach observePage before goto. The correlation header is an
// explicit fixture seam; URL or event order alone never supplies identity.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const HEADER = 'x-r0040-held-request';
const SOURCE_PATHS = new Set(['moon/assets/dem.bin.gz', 'moon/assets/colour.bin.gz']);
const HELD_RESOURCE_TYPES = new Set(['stylesheet', 'script', 'image', 'font', 'fetch', 'xhr', 'media', 'worker',
  'manifest', 'eventsource', 'websocket', 'texttrack', 'other']);
const copy = value => JSON.parse(JSON.stringify(value));
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function text(value, name) {
  if (typeof value !== 'string' || !value.trim() || value.length > 256 || /[\u0000-\u001f\u007f]/.test(value))
    throw new TypeError(name + ' must be a nonempty printable identity');
  return value;
}

function createHeldResponseProducer({runId, serverId, clock, journalPath, serve} = {}) {
  text(runId, 'runId'); text(serverId, 'serverId');
  if (!clock || typeof clock.read !== 'function' || !clock.original || ![90, 390].includes(clock.original.budgetSeconds))
    throw new TypeError('An original 90/390-second clock is required');
  if (!Number.isSafeInteger(clock.original.startedMonotonicMs) || !Number.isSafeInteger(clock.original.deadlineMonotonicMs))
    throw new TypeError('An immutable original clock window is required');
  const original = copy(clock.original); const originalJSON = JSON.stringify(clock.original);
  fs.mkdirSync(path.dirname(journalPath), {recursive: true});
  const journal = fs.openSync(journalPath, 'wx', 0o600);
  let journalClosed = false, ordinal = 0, rawSerial = 0, requestSerial = 0, responseSerial = 0, socketSerial = 0;
  let lastSample = null, origin = null, listened = false, closing = false, result = null, finishPromise = null, abortedReason = null;
  const failures = [], docs = [], tokens = new Map(), allSockets = new Map(), pendingResponses = new Map();
  const socketObjects = new WeakMap(), responseObjects = new WeakMap(), pageObjects = new WeakMap();
  const contextObjects = new Map(), retiredContexts = new Set();
  const serverEvents = [];

  function raw(value) {
    if (journalClosed) return;
    const bytes = Buffer.from(JSON.stringify({schema: 'r0040-held-producer-journal/1', sequence: ++rawSerial, ...value}) + '\n');
    let offset = 0;
    while (offset < bytes.length) {
      const written = fs.writeSync(journal, bytes, offset, bytes.length - offset);
      if (!written) throw new Error('Transcript write made no progress');
      offset += written;
    }
  }
  function failure(code, detail = null) {
    const item = {code, detail}; failures.push(item);
    raw({kind: 'failure', ...item, sample: lastSample}); return item;
  }
  function sample() {
    let value;
    try { value = clock.read(); }
    catch (error) { failure(error.code || 'ORIGINAL_CLOCK_READ_FAILED'); return null; }
    if (JSON.stringify(clock.original) !== originalJSON || value.clockId !== original.clockId || value.runId !== original.runId) {
      failure('ORIGINAL_CLOCK_IDENTITY_CHANGED'); return null;
    }
    if (!Number.isSafeInteger(value.monotonicMs) || !Number.isSafeInteger(value.lowerMonotonicMs) ||
        !Number.isSafeInteger(value.upperMonotonicMs) || value.lowerMonotonicMs > value.monotonicMs ||
        value.monotonicMs > value.upperMonotonicMs || !Number.isFinite(value.uncertaintyMs) || value.uncertaintyMs < 0) {
      failure('ORIGINAL_CLOCK_BOUNDS_INVALID'); return null;
    }
    if (lastSample && value.monotonicMs < lastSample.monotonicMs) failure('ORIGINAL_CLOCK_MOVED_BACKWARDS');
    lastSample = value;
    if (!value.withinWindow || value.lowerMonotonicMs < original.startedMonotonicMs || value.upperMonotonicMs >= original.deadlineMonotonicMs)
      failure('ORIGINAL_DEADLINE_EXCEEDED');
    return value;
  }
  function mark() {
    const value = sample();
    return {ordinal: ++ordinal, monotonicMs: value ? value.monotonicMs : null};
  }
  function guard() {
    if (abortedReason) throw new Error('Producer admission was aborted');
    const value = sample();
    if (!value || !value.withinWindow || value.upperMonotonicMs >= original.deadlineMonotonicMs ||
        value.lowerMonotonicMs < original.startedMonotonicMs) {
      const error = new Error('Original deadline or clock admission failed'); error.code = 'ORIGINAL_DEADLINE_EXCEEDED'; throw error;
    }
    return value;
  }
  function event(list, kind, fields = {}, documentId = null) {
    const value = {kind, at: mark(), ...fields}; list.push(value);
    raw({kind: 'event', documentId, event: value, sample: lastSample}); return value;
  }
  function state(row) {
    return {requestId: row.requestId, responseId: row.responseId, socketId: row.socketId,
      headersSent: row.response.headersSent, bodyBytesSubmitted: row.bodyBytesSubmitted,
      writableEnded: row.response.writableEnded, writableFinished: row.response.writableFinished, responseClosed: row.closed};
  }
  async function waitWithin(predicate, code) {
    while (!predicate()) {
      if (abortedReason) { failure(code, {aborted: true}); return false; }
      const value = sample();
      if (!value || !value.withinWindow || value.upperMonotonicMs >= original.deadlineMonotonicMs) { failure(code); return false; }
      await delay(Math.min(5, Math.max(1, original.deadlineMonotonicMs - value.upperMonotonicMs)));
    }
    return true;
  }
  async function settleWithin(promise, code) {
    let settled = false, outcome;
    Promise.resolve(promise).then(value => { settled = true; outcome = {ok: true, value}; }, error => {
      settled = true; outcome = {ok: false, error};
    });
    if (!await waitWithin(() => settled, code)) return {ok: false, timeout: true};
    return outcome;
  }
  function responseDestroy(row, list, documentId) {
    event(list, 'response-destroy-called', {responseId: row.responseId,
      destroyedBefore: row.response.destroyed, closedBefore: row.closed}, documentId);
    row.response.destroy();
  }
  function release(doc, final = false) {
    const rows = [...pendingResponses.values()].filter(row => final || row.doc === doc);
    const list = final ? serverEvents : doc.events;
    const id = final ? null : doc.documentId;
    event(list, final ? 'final-release-called' : 'fixture-release-called', {responseIds: rows.map(row => row.responseId)}, id);
    for (const row of rows) responseDestroy(row, list, id);
    event(list, final ? 'final-release-returned' : 'fixture-release-returned', {}, id);
  }
  function rejectRequest(response, code) {
    failure(code); response.writeHead(400, {'Content-Type': 'text/plain', 'Connection': 'close'}); response.end('Rejected fixture request');
  }
  const server = http.createServer((request, response) => {
    if (closing) { rejectRequest(response, 'REQUEST_AFTER_SERVER_CLOSE_STARTED'); return; }
    const token = request.headers[HEADER];
    if (token === undefined) {
      const heldTarget = docs.some(doc => doc.routes.some(route => new URL(route.url).pathname + new URL(route.url).search === request.url));
      if (heldTarget) { rejectRequest(response, 'MISSING_CORRELATION_TOKEN'); return; }
      if (!serve) { response.writeHead(404); response.end(); return; }
      Promise.resolve().then(() => serve(request, response)).catch(() => {
        failure('FIXTURE_HANDLER_REJECTED'); response.destroy();
      });
      return;
    }
    const row = typeof token === 'string' && tokens.get(token);
    if (!row) { rejectRequest(response, 'UNKNOWN_CORRELATION_TOKEN'); return; }
    if (row.claimed) { rejectRequest(response, 'REUSED_CORRELATION_TOKEN'); return; }
    row.claimed = true;
    raw({kind: 'correlation-claimed', documentId: row.doc.documentId, requestId: row.requestId,
      tokenSha256: crypto.createHash('sha256').update(token).digest('hex'),
      socketId: socketObjects.get(request.socket)?.id || null, method: request.method, requestTarget: request.url});
    const expected = new URL(row.route.url);
    if (request.method !== row.route.method || request.url !== expected.pathname + expected.search || request.headers.host !== expected.host) {
      rejectRequest(response, 'CORRELATION_TARGET_MISMATCH'); return;
    }
    if (row.doc.closeRequested || row.doc.finalCheckpoint) { rejectRequest(response, 'SERVER_HOLD_AFTER_PAGE_CLOSE'); return; }
    try { guard(); } catch { rejectRequest(response, 'SERVER_HOLD_OUTSIDE_ORIGINAL_WINDOW'); return; }
    const socket = socketObjects.get(request.socket);
    if (!socket || socket.closed) { rejectRequest(response, 'SOCKET_IDENTITY_NOT_LIVE'); return; }
    if (responseObjects.has(response)) { rejectRequest(response, 'RESPONSE_OBJECT_REUSED'); return; }
    if (!socket.held) { socket.held = true; event(serverEvents, 'held-socket-observed', {socketId: socket.id}); }
    Object.assign(row, {response, serverRequest: request, responseId: 'response-' + ++responseSerial,
      socketId: socket.id, bodyBytesSubmitted: 0, closed: false});
    responseObjects.set(response, row); row.doc.responses.set(row.responseId, row); pendingResponses.set(row.responseId, row);
    // Count bytes actually submitted to these methods, not caller descriptions.
    for (const method of ['write', 'end']) {
      const originalMethod = response[method];
      response[method] = function(chunk, encoding, callback) {
        if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
          row.bodyBytesSubmitted += Buffer.isBuffer(chunk) || ArrayBuffer.isView(chunk) ? chunk.byteLength : Buffer.byteLength(String(chunk), typeof encoding === 'string' ? encoding : undefined);
          failure('HELD_BODY_SUBMITTED', {responseId: row.responseId, method});
        }
        if (method === 'end') failure('HELD_RESPONSE_ENDED', {responseId: row.responseId});
        return originalMethod.apply(this, arguments);
      };
    }
    response.on('close', () => {
      if (row.closed) { failure('DUPLICATE_RESPONSE_CLOSE'); return; }
      row.closed = true; pendingResponses.delete(row.responseId);
      event(row.doc.events, 'server-response-close', {responseId: row.responseId,
        headersSent: response.headersSent, bodyBytesSubmitted: row.bodyBytesSubmitted,
        writableEnded: response.writableEnded, writableFinished: response.writableFinished}, row.doc.documentId);
      if (!row.doc.closeRequested) failure('HELD_RESPONSE_CLOSED_BEFORE_PAGE_CLOSE', {responseId: row.responseId});
    });
    response.on('error', error => raw({kind: 'response-error', responseId: row.responseId, code: error.code || error.name}));
    event(row.doc.events, 'server-hold', {requestId: row.requestId, responseId: row.responseId, socketId: row.socketId,
      method: request.method, requestTarget: request.url}, row.doc.documentId);
  });
  server.on('connection', object => {
    const row = {id: 'socket-' + ++socketSerial, object, held: false, closed: false};
    socketObjects.set(object, row); allSockets.set(row.id, row);
    object.on('close', hadError => {
      if (row.closed) { failure('DUPLICATE_SOCKET_CLOSE'); return; }
      row.closed = true; allSockets.delete(row.id);
      if (row.held) event(serverEvents, 'socket-close', {socketId: row.id, hadError});
    });
    object.on('error', error => raw({kind: 'socket-error', socketId: row.id, code: error.code || error.name}));
  });
  server.on('clientError', (_error, socket) => { failure('HTTP_CLIENT_ERROR'); socket.destroy(); });
  server.on('error', error => failure('SERVER_ERROR', {code: error.code || error.name}));
  raw({kind: 'producer-created', runId, serverId, original, correlationHeader: HEADER,
    scope: 'source-instrument', nativeQualified: false});

  async function listen() {
    guard();
    if (listened || closing || result) throw new Error('Fixture server can listen only once');
    const admission = await settleWithin(new Promise((resolve, reject) => {
      const onError = error => { server.removeListener('listening', onListening); reject(error); };
      const onListening = () => { server.removeListener('error', onError); resolve(); };
      server.once('error', onError); server.once('listening', onListening); server.listen(0, '127.0.0.1');
    }), 'SERVER_LISTEN_UNSETTLED');
    if (!admission.ok) throw admission.error || new Error('Original deadline reached before listen');
    listened = true; origin = 'http://127.0.0.1:' + server.address().port;
    event(serverEvents, 'server-listening', {origin}); return origin;
  }

  function observePage(page, {documentId, contextId, pageId, closeMethod, heldRoutes} = {}) {
    guard();
    for (const [name, value] of Object.entries({documentId, contextId, pageId})) text(value, name);
    if (!listened || closing || result) throw new Error('A live owned fixture server is required');
    if (!page || typeof page.on !== 'function' || typeof page.close !== 'function' || typeof page.context !== 'function' ||
        typeof page.url !== 'function' || page.url() !== 'about:blank' || page.isClosed()) throw new Error('Observe the fresh page before navigation');
    if (!['page.close', 'context.close'].includes(closeMethod)) throw new Error('Explicit close method required');
    if (docs.some(doc => doc.documentId === documentId || doc.pageId === pageId) || pageObjects.has(page)) throw new Error('Page identity already used');
    if (docs.some(doc => !doc.finalCheckpoint || !doc.closeObserved || !doc.closeSettled ||
        doc.finalCheckpoint.pendingBrowserRequestIds.length || doc.finalCheckpoint.pendingServerResponseIds.length) || failures.length)
      throw new Error('Predecessor document must be valid and terminal before the next document');
    const context = page.context();
    if (retiredContexts.has(contextId) || (contextObjects.has(contextId) && contextObjects.get(contextId) !== context))
      throw new Error('Context identity changed or was retired');
    if ([...contextObjects.entries()].some(([id, object]) => object === context && id !== contextId)) throw new Error('Actual context cannot acquire another identity');
    if (!Array.isArray(heldRoutes) || heldRoutes.length === 0) throw new Error('Exact held route declarations required');
    const routeIds = new Set();
    const routes = heldRoutes.map(route => {
      const parsed = new URL(route.url);
      if (parsed.origin !== origin || parsed.href !== route.url || parsed.username || parsed.password || parsed.hash || route.disposition !== 'hold' ||
          !SOURCE_PATHS.has(route.sourcePath) || parsed.pathname !== '/' + route.sourcePath ||
          !/^[0-9a-f]{64}$/.test(route.intendedSourceSha256 || '') || !Number.isSafeInteger(route.attempts) || route.attempts <= 0 ||
          route.method !== 'GET' || !HELD_RESOURCE_TYPES.has(route.resourceType) || routeIds.has(route.id))
        throw new Error('Invalid literal held route declaration');
      text(route.id, 'routeId'); routeIds.add(route.id); return copy(route);
    });
    if (new Set(routes.map(route => route.url + '\0' + route.method + '\0' + route.resourceType)).size !== routes.length)
      throw new Error('Ambiguous held route declaration');
    const doc = {documentId, contextId, pageId, closeMethod, page, context, routes, events: [],
      requests: new Map(), requestObjects: new WeakMap(), responses: new Map(), checkpoint: null, finalCheckpoint: null,
      closeRequested: false, closeObserved: false, closeSettled: false, closed: false, closePromise: null};
    docs.push(doc); contextObjects.set(contextId, context); pageObjects.set(page, doc);
    function findRoute(request) { return routes.find(route => request.url() === route.url && request.method() === route.method && request.resourceType() === route.resourceType); }
    const onRequest = request => {
      const route = findRoute(request); if (!route) return;
      if (doc.requestObjects.has(request)) { failure('REQUEST_OBJECT_REUSED'); return; }
      if (doc.closeRequested || doc.finalCheckpoint) failure('REQUEST_AFTER_PAGE_CLOSE');
      const row = {requestId: 'request-' + ++requestSerial, request, route, doc, terminal: false, claimed: false, continued: false};
      doc.requestObjects.set(request, row); doc.requests.set(row.requestId, row);
      event(doc.events, 'browser-request', {requestId: row.requestId}, documentId);
      if ([...doc.requests.values()].filter(value => value.route.id === route.id).length > route.attempts) failure('DECLARED_ATTEMPTS_EXCEEDED', {routeId: route.id});
    };
    const terminal = (request, kind) => {
      const row = doc.requestObjects.get(request); if (!row) return;
      if (row.terminal) failure('DUPLICATE_BROWSER_TERMINAL', {requestId: row.requestId});
      row.terminal = true; event(doc.events, kind, {requestId: row.requestId}, documentId);
      if (kind === 'browser-request-finished') failure('HELD_REQUEST_FINISHED', {requestId: row.requestId});
      if (!doc.closeRequested) failure('BROWSER_TERMINAL_BEFORE_PAGE_CLOSE', {requestId: row.requestId});
      if (doc.finalCheckpoint) failure('LATE_BROWSER_TERMINAL', {requestId: row.requestId});
    };
    const onFailed = request => terminal(request, 'browser-request-failed');
    const onFinished = request => terminal(request, 'browser-request-finished');
    const onClose = () => {
      if (doc.closeObserved) failure('DUPLICATE_PAGE_CLOSE');
      doc.closeObserved = true; event(doc.events, 'page-close-observed', {pageId}, documentId);
      if (!doc.closeRequested) failure('PAGE_CLOSED_BEFORE_REQUEST');
    };
    page.on('request', onRequest); page.on('requestfailed', onFailed); page.on('requestfinished', onFinished); page.on('close', onClose);
    doc.detach = () => { page.removeListener('request', onRequest); page.removeListener('requestfailed', onFailed); page.removeListener('requestfinished', onFinished); page.removeListener('close', onClose); };
    async function hold(routeHandle) {
      guard();
      if (!routeHandle || typeof routeHandle.request !== 'function' || typeof routeHandle.continue !== 'function') throw new TypeError('Actual route handle required');
      const request = routeHandle.request(), row = doc.requestObjects.get(request);
      if (!row) { failure('UNOBSERVED_REQUEST_OBJECT'); throw new Error('Route request was not observed'); }
      if (row.token) { failure('ROUTE_HANDLE_REUSED'); throw new Error('Route handle already continued'); }
      const headers = await request.allHeaders();
      if (Object.keys(headers).some(key => key.toLowerCase() === HEADER)) { failure('RESERVED_CORRELATION_HEADER'); throw new Error('Reserved fixture correlation header'); }
      row.token = crypto.randomBytes(24).toString('hex'); tokens.set(row.token, row);
      raw({kind: 'correlation-issued', documentId, requestId: row.requestId, tokenSha256: crypto.createHash('sha256').update(row.token).digest('hex')});
      const continued = await settleWithin(Promise.resolve().then(() => routeHandle.continue({headers: {...headers, [HEADER]: row.token}})), 'ROUTE_CONTINUE_UNSETTLED');
      if (!continued.ok) { failure('ROUTE_CONTINUE_REJECTED', {requestId: row.requestId}); return; }
      row.continued = true; event(doc.events, 'route-continue-returned', {requestId: row.requestId}, documentId);
      if (doc.closeRequested) failure('ROUTE_CONTINUE_AFTER_PAGE_CLOSE');
    }
    function checkpoint() {
      guard();
      if (doc.checkpoint || doc.closeRequested) throw new Error('Live checkpoint can be taken once before close');
      for (const route of routes) {
        const requests = [...doc.requests.values()].filter(row => row.route.id === route.id);
        if (requests.length !== route.attempts || requests.some(row => !row.claimed || !row.response || !row.continued || row.terminal))
          failure('LIVE_HELD_ATTEMPTS_NOT_OBSERVED', {routeId: route.id});
      }
      const responses = [...doc.responses.values()].map(state);
      if (responses.some(row => row.headersSent || row.bodyBytesSubmitted !== 0 || row.writableEnded || row.writableFinished || row.responseClosed))
        failure('LIVE_HELD_RESPONSE_NOT_PENDING');
      doc.checkpoint = {at: mark(), responses, pendingBrowserRequestIds: [...doc.requests.values()].filter(row => !row.terminal).map(row => row.requestId),
        pendingServerResponseIds: [...pendingResponses.values()].filter(row => row.doc === doc).map(row => row.responseId)};
      raw({kind: 'live-checkpoint', documentId, checkpoint: doc.checkpoint, sample: lastSample}); return copy(doc.checkpoint);
    }
    async function closeAndRelease() {
      if (doc.closePromise) return doc.closePromise;
      doc.closePromise = (async () => {
        if (!doc.checkpoint) failure('LIVE_CHECKPOINT_MISSING', {documentId});
        doc.closeRequested = true; event(doc.events, 'page-close-requested', {closeMethod}, documentId);
        // Settlement is recorded by the actual promise callback, including a
        // late callback during failed cleanup. The timeout is not settlement.
        let closeTimedOut = false;
        Promise.resolve().then(() => closeMethod === 'page.close' ? page.close() : context.close()).then(() => {
          doc.closeSettled = true; event(doc.events, 'close-call-fulfilled', {closeMethod}, documentId);
          if (closeTimedOut) failure('LATE_PAGE_CLOSE_SETTLEMENT', {documentId});
        }, () => {
          doc.closeSettled = true; event(doc.events, 'close-call-rejected', {closeMethod}, documentId);
          failure('PAGE_CLOSE_CALL_REJECTED');
          if (closeTimedOut) failure('LATE_PAGE_CLOSE_SETTLEMENT', {documentId});
        });
        closeTimedOut = !await waitWithin(() => doc.closeSettled, 'PAGE_CLOSE_CALL_UNSETTLED');
        if (!doc.closeObserved) failure('PAGE_CLOSE_EVENT_MISSING');
        if (closeMethod === 'context.close') retiredContexts.add(contextId);
        release(doc);
        await waitWithin(() => [...doc.requests.values()].every(row => row.terminal) &&
          ![...pendingResponses.values()].some(row => row.doc === doc), 'DOCUMENT_TERMINAL_NOT_OBTAINED');
        doc.finalCheckpoint = {at: mark(), pendingBrowserRequestIds: [...doc.requests.values()].filter(row => !row.terminal).map(row => row.requestId),
          pendingServerResponseIds: [...pendingResponses.values()].filter(row => row.doc === doc).map(row => row.responseId)};
        doc.closed = true; raw({kind: 'document-final-checkpoint', documentId, checkpoint: doc.finalCheckpoint, sample: lastSample});
        return receipt();
      })();
      return doc.closePromise;
    }
    function receipt() {
      return copy({documentId, holdPolicy: {schema: 'r0040-initial-moon-hold-policy/1', tier: 'initial', serverId, contextId, pageId, closeMethod},
        heldRequests: [...doc.requests.values()].map(row => ({requestId: row.requestId, routeId: row.route.id, url: row.route.url,
          method: row.route.method, resourceType: row.route.resourceType, disposition: 'hold', sourcePath: row.route.sourcePath,
          intendedSourceSha256: row.route.intendedSourceSha256})),
        holdLifecycle: {schema: 'r0040-held-document-lifecycle/1', serverId, contextId, pageId,
          checkpoint: doc.checkpoint, events: doc.events, finalCheckpoint: doc.finalCheckpoint}});
    }
    return Object.freeze({hold, checkpoint, closeAndRelease, receipt});
  }

  async function finishInternal(aborted) {
    if (result) return result;
    if (aborted) failure('PRODUCER_ABORTED', {reason: aborted});
    for (const doc of docs) if (!doc.finalCheckpoint) {
      failure('DOCUMENT_CLEANUP_NOT_COMPLETE', {documentId: doc.documentId}); release(doc);
    }
    closing = true;
    if (listened) {
      release(null, true); event(serverEvents, 'server-close-called');
      let closeDone = false;
      server.close(error => { closeDone = true; event(serverEvents, 'server-close-callback', {ok: !error}); if (error) failure('SERVER_CLOSE_CALLBACK_FAILED'); });
      const terminal = () => closeDone && pendingResponses.size === 0 && allSockets.size === 0 &&
        docs.every(doc => !doc.closeRequested || doc.closeSettled);
      if (!await waitWithin(terminal, 'SERVER_TERMINAL_NOT_OBTAINED')) {
        // This is a named intervention after failed admission, not a fresh
        // evidence budget or proof that destroy calls actually closed sockets.
        raw({kind: 'cleanup-intervention', ownedSockets: [...allSockets.keys()], graceMs: 5000});
        for (const row of allSockets.values()) row.object.destroy();
        const until = process.hrtime.bigint() + 5000000000n;
        while (!terminal() && process.hrtime.bigint() < until) await delay(5);
        if (!terminal()) failure('OWNED_CLEANUP_UNSETTLED');
      }
    }
    // Let already-queued terminal notifications run before the final cut.
    await new Promise(resolve => setImmediate(resolve));
    const finalCheckpoint = {at: mark(), pendingServerResponseIds: [...pendingResponses.keys()],
      openHeldSocketIds: [...allSockets.values()].filter(row => row.held).map(row => row.id)};
    raw({kind: 'server-final-checkpoint', checkpoint: finalCheckpoint, sample: lastSample});
    for (const doc of docs) doc.detach();
    const heldServer = {schema: 'r0040-held-server-terminal/1', serverId, events: serverEvents, finalCheckpoint};
    const status = failures.length ? 'FAIL' : 'PASS';
    raw({kind: 'producer-terminal', status, nativeQualified: false, failures});
    fs.fsyncSync(journal); fs.closeSync(journal); journalClosed = true;
    const bytes = fs.readFileSync(journalPath);
    result = copy({schema: 'r0040-held-producer-result/1', status, scope: 'source-instrument', nativeQualified: false,
      original, failures, heldServer, documents: docs.map(doc => ({documentId: doc.documentId, complete: !!doc.finalCheckpoint})),
      transcript: {bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex')}});
    return result;
  }
  function finish() { if (!finishPromise) finishPromise = finishInternal(null); return finishPromise; }
  function abort(reason = 'ABORT') {
    if (result) return Promise.resolve(result);
    if (!abortedReason) {
      abortedReason = String(reason);
      if (finishPromise) failure('PRODUCER_ABORTED', {reason: abortedReason});
    }
    if (!finishPromise) finishPromise = finishInternal(abortedReason);
    return finishPromise;
  }
  return Object.freeze({listen, observePage, finish, abort});
}

module.exports = {createHeldResponseProducer, CORRELATION_HEADER: HEADER};
