'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { existsSync } = require('node:fs');

function executable() {
  const paths = [process.env.R003C_CHROMIUM, '/usr/bin/google-chrome', '/usr/bin/chromium',
    process.env.LOCALAPPDATA && process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe',
    process.env.ProgramFiles && process.env.ProgramFiles + '/Google/Chrome/Application/chrome.exe'];
  const installed = paths.find(file => file && existsSync(file));
  if (installed) return installed;
  try { paths.push(require('playwright').chromium.executablePath()); } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
  }
  const found = paths.find(file => file && existsSync(file));
  assert.ok(found, 'Chromium unavailable: set R003C_CHROMIUM to a local Chrome/Chromium executable');
  return found;
}

// Chromium's NUL-framed DevTools pipe needs no package and exposes no listening port.
async function launch(profile, proxy) {
  const child = spawn(executable(), [
    '--headless', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--remote-debugging-pipe',
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-component-update', '--disable-domain-reliability', '--disable-sync', '--no-pings',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--proxy-server=' + proxy, '--proxy-bypass-list=127.0.0.1',
    '--user-data-dir=' + profile, 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
  const pending = new Map();
  const listeners = new Map();
  const closed = new Promise(resolve => child.once('close', resolve));
  let sequence = 0;
  let buffer = '';
  function fail(error) {
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer);
      reject(error);
    }
    pending.clear();
  }
  child.on('error', fail);
  child.on('exit', code => fail(new Error('Chromium exited: ' + code)));
  child.stdio[3].on('error', fail);
  child.stdio[4].on('error', fail);
  child.stdio[4].setEncoding('utf8').on('data', chunk => {
    buffer += chunk;
    for (let end; (end = buffer.indexOf('\0')) >= 0;) {
      const message = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      if (message.id) {
        const entry = pending.get(message.id);
        if (!entry) continue;
        pending.delete(message.id);
        clearTimeout(entry.timer);
        if (message.error) entry.reject(new Error(entry.method + ': ' + message.error.message));
        else entry.resolve(message.result);
      } else {
        listeners.get(message.sessionId)?.(message);
      }
    }
  });
  function send(method, params = {}, sessionId) {
    const id = ++sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('Chromium protocol timeout: ' + method));
      }, 12000);
      pending.set(id, { method, timer, resolve, reject });
      child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
  }
  let contextCleanupError;
  async function page(route) {
    if (contextCleanupError) throw contextCleanupError;
    const { browserContextId } = await send('Target.createBrowserContext');
    let sessionId;
    async function dispose() {
      listeners.delete(sessionId);
      try {
        await send('Target.disposeBrowserContext', { browserContextId });
      } catch (error) {
        contextCleanupError = error;
        throw error;
      }
    }
    try {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
      ({ sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }));
      const command = (method, params) => send(method, params, sessionId);
      let routeError;
      const routes = new Set();
      listeners.set(sessionId, ({ method, params }) => {
        if (method !== 'Fetch.requestPaused') return;
        const { requestId, request } = params;
        const operation = Promise.resolve().then(() => route(request.url)).then(response => {
          if (response === true) return command('Fetch.continueRequest', { requestId });
          if (!response) return command('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' });
          return command('Fetch.fulfillRequest', { requestId, responseCode: 200,
            responseHeaders: Object.entries(response.headers).map(([name, value]) => ({ name, value })),
            body: Buffer.from(response.body).toString('base64') });
        }).catch(error => { routeError ??= error; }).finally(() => routes.delete(operation));
        routes.add(operation);
      });
      await command('Network.enable');
      await command('Network.setBypassServiceWorker', { bypass: true });
      await command('Network.setCacheDisabled', { cacheDisabled: true });
      await command('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
      await command('Emulation.setDeviceMetricsOverride', { width: 400, height: 600, deviceScaleFactor: 1, mobile: false });
      await command('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Riyadh' });
      return {
        async goto(url) {
          const result = await command('Page.navigate', { url });
          assert.ok(!result.errorText, result.errorText);
        },
        async evaluate(fn, argument) {
          if (routeError) throw routeError;
          const { result, exceptionDetails } = await command('Runtime.evaluate', {
            expression: '(' + fn.toString() + ')(' + (JSON.stringify(argument) ?? '') + ')',
            returnByValue: true, awaitPromise: true
          });
          if (exceptionDetails) throw new Error(result.description ?? exceptionDetails.text);
          return result.value;
        },
        async close() {
          await Promise.all([...routes]);
          await dispose();
        }
      };
    } catch (setupError) {
      try {
        await dispose();
      } catch (cleanupError) {
        contextCleanupError = new AggregateError([setupError, cleanupError],
          'Chromium page setup and context cleanup failed: ' + setupError.message + '; ' + cleanupError.message);
        throw contextCleanupError;
      }
      throw setupError;
    }
  }
  async function close() {
    try { await send('Browser.close'); } catch { child.kill(); }
    const timeout = setTimeout(() => child.kill(), 3000);
    try { await closed; } finally { clearTimeout(timeout); }
  }
  try {
    const { product } = await send('Browser.getVersion');
    return { page, close, product };
  } catch (error) {
    child.kill();
    await closed;
    throw error;
  }
}

module.exports = { launch };
