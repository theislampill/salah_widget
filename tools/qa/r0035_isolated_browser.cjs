'use strict';
// R0035 shared browser launcher (network isolation, binding for every R0035 browser launch).
// - The catch-all `**/*` route is installed on the context BEFORE any page exists and is never removed or narrowed.
// - Only loopback hosts (127.0.0.1, localhost, [::1]) and in-process blob:/data: URLs may continue; a caller-supplied `fixture(route, url)` may
//   FULFIL a non-loopback request from local data; everything else is aborted. A non-loopback request is never
//   continued, whatever the fixture returns.
// - Every request is logged; `finish()` throws unless zero non-loopback requests were allowed through.
// - Service workers are blocked. Never navigate to a repository document (README etc.): serve only the app tree.
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);
async function launchIsolated(PW, engine, contextOptions = {}, fixture = null) {
  const browser = await PW[engine].launch({ headless: true });
  const context = await browser.newContext({ ...contextOptions, serviceWorkers: 'block' });
  const log = { requests: [], external: [], allowedExternal: 0 };
  await context.route('**/*', async route => {
    const url = route.request().url(); let host = '';
    // blob: and data: URLs never leave the process (e.g. the sky worker's blob script); they are local by scheme.
    if (/^(blob|data):/i.test(url)) { log.requests.push('LOCAL ' + url.slice(0, 80)); return route.continue(); }
    try { host = new URL(url).hostname; } catch (e) { log.requests.push('ABORT unparsable'); return route.abort(); }
    if (LOOPBACK.has(host)) { log.requests.push('LOOP ' + url.slice(0, 160)); return route.continue(); }
    log.external.push(host);
    if (fixture) { const handled = await fixture(route, url, host); if (handled) { log.requests.push('FIXTURE ' + url.slice(0, 160)); return; } }
    log.requests.push('ABORT ' + url.slice(0, 160)); return route.abort();
  });
  async function finish() {
    await browser.close();
    if (log.allowedExternal !== 0) throw new Error('non-loopback request allowed through: ' + log.allowedExternal);
    return { log: log.requests, requests: log.requests.length, nonLoopbackBlockedOrFixtured: log.external.length, hosts: [...new Set(log.external)], allowedExternal: log.allowedExternal };
  }
  return { browser, context, log, finish };
}
module.exports = { launchIsolated };
