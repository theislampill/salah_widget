'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { existsSync } = require('node:fs');
const { pageLifecycle } = require('./r003c-fan-lifecycle.cjs');

function executable() {
  const paths = [
    { path: process.env.R003C_CHROMIUM, selectedBy: 'R003C_CHROMIUM' },
    { path: '/usr/bin/google-chrome', selectedBy: 'Linux Chrome' },
    { path: '/usr/bin/chromium', selectedBy: 'Linux Chromium' },
    { path: process.env.LOCALAPPDATA && process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe', selectedBy: 'Windows user-local Chrome' },
    { path: process.env.ProgramFiles && process.env.ProgramFiles + '/Google/Chrome/Application/chrome.exe', selectedBy: 'Windows Program Files Chrome' }
  ];
  const installed = paths.find(file => file.path && existsSync(file.path));
  if (installed) return installed;
  try { paths.push({ path: require('playwright').chromium.executablePath(), selectedBy: 'playwright.chromium.executablePath' }); } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
  }
  const found = paths.find(file => file.path && existsSync(file.path));
  assert.ok(found, 'Chromium unavailable: set R003C_CHROMIUM to a local Chrome/Chromium executable');
  return found;
}

// Page.navigate can reply before commitment, or its commit event can arrive
// before the reply supplies the authoritative frame and loader IDs.
async function navigate(command, commitListeners, url) {
  const early = [];
  const { promise, resolve, reject } = Promise.withResolvers();
  let matches;
  let timer;
  function onCommit(commit) {
    if (!matches) early.push(commit);
    else if (matches(commit)) resolve();
  }
  commitListeners.add(onCommit);
  try {
    const { frameId, loaderId, errorText } = await command('Page.navigate', { url });
    assert.ok(!errorText, errorText);
    assert.ok(frameId, 'Chromium navigation reply requires a frame ID');
    matches = commit => commit.frameId === frameId && (loaderId
      ? commit.loaderId === loaderId
      : commit.sameDocumentUrl === url);
    if (early.some(matches)) return;
    timer = setTimeout(() => reject(new Error('Chromium timeout waiting for navigation commit: ' + url)), 12000);
    await promise;
  } finally {
    clearTimeout(timer);
    commitListeners.delete(onCommit);
  }
}

// Chromium's NUL-framed DevTools pipe needs no package and exposes no listening port.
async function launch(profile, proxy, options = {}) {
  const selected = executable();
  const child = spawn(selected.path, [
    '--headless', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--remote-debugging-pipe',
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-component-update', '--disable-domain-reliability', '--disable-sync', '--no-pings',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--proxy-server=' + proxy, '--proxy-bypass-list=127.0.0.1',
    '--user-data-dir=' + profile, 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'], windowsHide: true });
  const identity = { engine: 'chromium', executable: selected.path, selectedBy: selected.selectedBy,
    pid: child.pid, profile, stderrTail: '', stderrTruncated: false, status: 'launching' };
  const pending = new Map();
  const listeners = new Map();
  const lifecycles = new Set();
  const closed = new Promise(resolve => child.once('close', (code, signal) => resolve({ code, signal })));
  const exitMessage = (code, signal) => signal ? 'Chromium exited on signal ' + signal : 'Chromium exited with code ' + code;
  let exitError;
  let sequence = 0;
  let buffer = '';
  let transportError;
  let diagnosticError;
  function fail(error) {
    transportError ??= error;
    for (const lifecycle of lifecycles) lifecycle.record(error);
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer);
      reject(error);
    }
    pending.clear();
  }
  function diagnostic(event) {
    try { options.onDiagnostic?.({ component: 'chromium', event, identity: { ...identity } }); }
    catch (error) { diagnosticError ??= error; fail(error); }
  }
  const stderr = child.stderr ?? child.stdio[2];
  stderr?.setEncoding?.('utf8');
  stderr?.on('data', chunk => {
    const text = identity.stderrTail + chunk;
    identity.stderrTruncated ||= text.length > 65536;
    identity.stderrTail = text.slice(-65536);
  });
  stderr?.on('error', fail);
  diagnostic('spawned');
  child.on('error', fail);
  child.on('exit', (code, signal) => {
    identity.exit = { code, signal };
    identity.status = 'exited';
    diagnostic('exited');
    exitError = new Error(exitMessage(code, signal));
    fail(exitError);
  });
  child.stdio[3].on('error', fail);
  child.stdio[4].on('error', fail);
  child.stdio[4].setEncoding('utf8').on('data', chunk => {
    buffer += chunk;
    for (let end; (end = buffer.indexOf('\0')) >= 0;) {
      const frame = buffer.slice(0, end);
      buffer = buffer.slice(end + 1);
      let message;
      try { message = JSON.parse(frame); } catch (error) { fail(error); return; }
      if (message.id) {
        const entry = pending.get(message.id);
        if (!entry) continue;
        pending.delete(message.id);
        clearTimeout(entry.timer);
        if (message.error) entry.reject(new Error(entry.method + ': ' + message.error.message));
        else entry.resolve(message.result);
      } else {
        const sessionId = message.method === 'Target.detachedFromTarget' ? message.params.sessionId : message.sessionId;
        listeners.get(sessionId)?.(message);
      }
    }
  });
  function send(method, params = {}, sessionId) {
    if (transportError) return Promise.reject(transportError);
    const id = ++sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('Chromium protocol timeout: ' + method));
      }, 12000);
      pending.set(id, { method, timer, resolve, reject });
      try {
        child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
      } catch (error) {
        fail(error);
      }
    });
  }
  let contextCleanupError;
  async function page(route, releaseOnSetupFailure) {
    if (contextCleanupError) throw contextCleanupError;
    const { browserContextId } = await send('Target.createBrowserContext');
    let sessionId;
    const lifecycle = pageLifecycle({ driver: 'Chromium', owner: browserContextId, releaseOnSetupFailure,
      dispose: () => send('Target.disposeBrowserContext', { browserContextId }),
      detach: () => { listeners.delete(sessionId); lifecycles.delete(lifecycle); },
      poison: error => { contextCleanupError = error; } });
    lifecycles.add(lifecycle);
    try {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
      ({ sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }));
      const command = (method, params) => send(method, params, sessionId);
      const commitListeners = new Set();
      listeners.set(sessionId, ({ method, params }) => {
        if (method === 'Page.frameNavigated' && !params.frame.parentId) {
          for (const commit of commitListeners) commit({ frameId: params.frame.id, loaderId: params.frame.loaderId });
        } else if (method === 'Page.navigatedWithinDocument') {
          for (const commit of commitListeners) commit({ frameId: params.frameId, sameDocumentUrl: params.url });
        }
        if (method === 'Network.requestWillBeSent') {
          lifecycle.requestStarted(params.requestId, params.request.url, {
            owner: browserContextId, resourceType: params.type ?? 'unknown',
            initiator: params.initiator?.type ?? params.documentURL });
        } else if (method === 'Network.loadingFinished') {
          lifecycle.requestEnded(params.requestId);
        } else if (method === 'Network.loadingFailed') {
          lifecycle.requestEnded(params.requestId, params.errorText || 'unknown loading failure');
        }
        if (method === 'Inspector.targetCrashed') lifecycle.record(new Error('Chromium target crashed'));
        if (method === 'Inspector.detached' || method === 'Target.detachedFromTarget') {
          lifecycle.targetClosed(new Error('Chromium session detached: ' + (params.reason ?? sessionId)));
        }
        if (method !== 'Fetch.requestPaused') return;
        const { requestId, request, networkId } = params;
        // CDP makes networkId optional. Network events are tracked independently
        // above; only an explicit ID can tie a deliberate refusal to its failure.
        if (networkId !== undefined) lifecycle.requestStarted(networkId, request.url, {
          owner: browserContextId, resourceType: params.resourceType ?? 'unknown', initiator: params.frameId });
        lifecycle.track(async () => {
          const id = networkId ?? 'fetch-' + requestId;
          const details = { url: request.url, interceptionId: requestId };
          lifecycle.routeOutcome(id, 'intercepted', details);
          try {
            const response = await route(request.url);
            if (response === true) {
              await command('Fetch.continueRequest', { requestId });
              lifecycle.routeOutcome(id, 'continued', details);
            } else if (!response) {
              lifecycle.requestRefused(networkId);
              await command('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' });
              lifecycle.routeOutcome(id, 'refused', details);
            } else {
              await command('Fetch.fulfillRequest', { requestId, responseCode: 200,
                responseHeaders: Object.entries(response.headers).map(([name, value]) => ({ name, value })),
                body: Buffer.from(response.body).toString('base64') });
              lifecycle.routeOutcome(id, 'fulfilled', { ...details, contentType: response.headers?.['content-type'] });
            }
          } catch (error) {
            lifecycle.routeOutcome(id, 'failed', { ...details, message: error.message });
            throw error;
          }
        });
      });
      await command('Page.enable');
      await command('Network.enable');
      await command('Network.setBypassServiceWorker', { bypass: true });
      await command('Network.setCacheDisabled', { cacheDisabled: true });
      await command('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
      await command('Emulation.setDeviceMetricsOverride', { width: 400, height: 600, deviceScaleFactor: 1, mobile: false });
      await command('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Riyadh' });
      return {
        goto: url => lifecycle.observe(() => {
          lifecycle.bindOrigin(url);
          return navigate(command, commitListeners, url);
        }),
        evaluate: (fn, argument) => lifecycle.observe(async () => {
          const { result, exceptionDetails } = await command('Runtime.evaluate', {
            expression: '(' + fn.toString() + ')(' + (JSON.stringify(argument) ?? '') + ')',
            returnByValue: true, awaitPromise: true
          });
          if (exceptionDetails) throw new Error(result.description ?? exceptionDetails.text);
          return result.value;
        }),
        close: () => lifecycle.close(),
        diagnostics: () => lifecycle.diagnostics()
      };
    } catch (setupError) {
      return lifecycle.close(setupError);
    }
  }
  let closing;
  async function closeBrowser() {
    const errors = new Set();
    try {
      await send('Browser.close');
    } catch (error) {
      errors.add(error);
      child.kill();
    }
    const timeout = setTimeout(() => {
      errors.add(new Error('Chromium did not exit after Browser.close'));
      child.kill();
    }, 3000);
    try {
      const { code, signal } = await closed;
      if (code !== 0 || signal) {
        const message = exitMessage(code, signal);
        errors.add(exitError?.message === message ? exitError : new Error(message));
      }
    } finally { clearTimeout(timeout); }
    if (diagnosticError) errors.add(diagnosticError);
    if (errors.size) {
      const error = errors.size === 1 ? errors.values().next().value :
        new AggregateError([...errors], 'Chromium shutdown failed: ' + [...errors].map(error => error.message).join('; '));
      error.browserIdentity = { ...identity };
      throw error;
    }
  }
  function close() {
    closing ??= closeBrowser();
    return closing;
  }
  try {
    const { product } = await send('Browser.getVersion');
    identity.product = product;
    identity.status = 'running';
    diagnostic('launched');
    if (diagnosticError) throw diagnosticError;
    return { page, close, product, identity };
  } catch (error) {
    child.kill();
    await closed;
    error.browserIdentity = { ...identity };
    throw error;
  }
}

module.exports = { launch };
