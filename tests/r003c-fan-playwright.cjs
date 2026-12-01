'use strict';
const { pageLifecycle } = require('./r003c-fan-lifecycle.cjs');
const { FIREFOX_PREFS } = require('../tools/qa/r0033_isolation.cjs');

async function launch(engine, proxy, options = {}) {
  const playwright = require('playwright');
  const startup = engine === 'firefox' && options.scratch ? require('./r003c-firefox-startup.cjs') : null;
  const prepared = startup?.prepareFirefoxStartup(options.scratch, process.env);
  const identity = { engine, status: 'launching', executable: playwright[engine].executablePath?.(),
    selectedBy: 'playwright.' + engine + '.executablePath',
    processIdentity: 'Playwright Browser does not expose its child PID; native ownership census is required',
    startupConfiguration: prepared?.identity };
  let diagnosticError;
  function diagnostic(details) {
    try { options.onDiagnostic?.(details); } catch (error) { diagnosticError ??= error; }
  }
  diagnostic({ component: 'playwright', event: 'launch-requested', identity: { ...identity } });
  if (diagnosticError) { diagnosticError.browserIdentity = identity; throw diagnosticError; }
  let browser;
  try {
    browser = await playwright[engine].launch({ headless: true,
      proxy: { server: proxy, bypass: '127.0.0.1' },
      firefoxUserPrefs: engine === 'firefox' ? FIREFOX_PREFS : undefined,
      ...prepared?.launchOptions });
  } catch (error) {
    identity.status = 'launch-failed';
    error.browserIdentity = identity;
    throw error;
  }
  identity.product = browser.version();
  identity.status = 'running';
  diagnostic({ component: 'playwright', event: 'launched', identity });
  if (diagnosticError) {
    const errors = [diagnosticError];
    try { await browser.close(); } catch (error) { errors.push(error); }
    const failure = new AggregateError(errors, 'Playwright launch diagnostics and cleanup failed: ' +
      errors.map(error => error.message).join('; '));
    failure.browserIdentity = identity;
    throw failure;
  }
  let contextCleanupError;
  let contextSequence = 0;
  const lifecycles = new Set();
  let browserFailure;
  let closing;
  let closeRequested = false;
  const disconnected = () => {
    identity.disconnected = { expected: closeRequested };
    if (!closeRequested) {
      browserFailure ??= new Error('Playwright browser unexpectedly disconnected');
      browserFailure.browserIdentity = identity;
      for (const lifecycle of lifecycles) lifecycle.record(browserFailure);
    }
  };
  browser.on?.('disconnected', disconnected);
  async function closeBrowser() {
    closeRequested = true;
    const errors = new Set(browserFailure ? [browserFailure] : []);
    try { await browser.close(); identity.status = 'closed'; } catch (error) { errors.add(error); }
    finally { browser.off?.('disconnected', disconnected); }
    diagnostic({ component: 'playwright', event: 'closed', identity });
    if (diagnosticError) errors.add(diagnosticError);
    if (errors.size) {
      const error = errors.size === 1 ? errors.values().next().value :
        new AggregateError([...errors], 'Playwright shutdown failed: ' + [...errors].map(error => error.message).join('; '));
      error.browserIdentity = identity;
      throw error;
    }
  }
  const api = {
    product: identity.product,
    identity,
    close() { return closing ??= closeBrowser(); },
    async page(route, releaseOnSetupFailure) {
      if (contextCleanupError) throw contextCleanupError;
      if (browserFailure) throw browserFailure;
      const context = await browser.newContext({ viewport: { width: 400, height: 600 }, deviceScaleFactor: 1,
        timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' });
      const owner = 'playwright-' + engine + '-context-' + (++contextSequence);
      let page;
      const requestStarted = request => {
        let initiator;
        try { initiator = request.serviceWorker?.()?.url() ?? request.frame?.()?.url(); }
        catch { initiator = 'frame-or-worker-unavailable'; }
        lifecycle.requestStarted(request, request.url(), {
          owner, resourceType: request.resourceType?.() ?? 'unknown', initiator });
      };
      const requestFinished = request => lifecycle.requestEnded(request);
      const requestFailed = request => lifecycle.requestEnded(request, request.failure()?.errorText || 'unknown loading failure');
      const pageCrashed = () => lifecycle.record(new Error('Playwright page crashed'));
      const targetClosed = () => lifecycle.targetClosed(new Error('Playwright page or context closed'));
      const lifecycle = pageLifecycle({ driver: 'Playwright', owner, releaseOnSetupFailure,
        dispose: () => context.close(), poison: error => { contextCleanupError = error; },
        detach() {
          lifecycles.delete(lifecycle);
          context.off?.('close', targetClosed);
          context.off?.('request', requestStarted);
          context.off?.('requestfinished', requestFinished);
          context.off?.('requestfailed', requestFailed);
          page?.off?.('close', targetClosed);
          page?.off?.('crash', pageCrashed);
        }
      });
      lifecycles.add(lifecycle);
      try {
        context.on?.('close', targetClosed);
        context.on?.('request', requestStarted);
        context.on?.('requestfinished', requestFinished);
        context.on?.('requestfailed', requestFailed);
        await context.route('**/*', intercepted => lifecycle.track(async () => {
          const request = intercepted.request();
          requestStarted(request);
          lifecycle.routeOutcome(request, 'intercepted');
          try {
            const response = await route(request.url());
            if (response === true) {
              await intercepted.continue();
              lifecycle.routeOutcome(request, 'continued');
            } else if (!response) {
              lifecycle.requestRefused(request);
              await intercepted.abort('blockedbyclient');
            } else {
              await intercepted.fulfill({ status: 200, ...response });
              lifecycle.routeOutcome(request, 'fulfilled', { contentType: response.headers?.['content-type'] });
            }
          } catch (error) {
            lifecycle.routeOutcome(request, 'failed', { message: error.message });
            throw error;
          }
        }));
        await context.routeWebSocket(/.*/, socket => lifecycle.track(async () => {
          const url = socket.url();
          await route(url);
          lifecycle.routeOutcome('websocket', 'refused', { url, resourceType: 'websocket' });
          await socket.close();
        }));
        page = await context.newPage();
        page.on?.('crash', pageCrashed);
        page.on?.('close', targetClosed);
        return {
          goto: url => lifecycle.observe(() => {
            lifecycle.bindOrigin(url);
            return page.goto(url, { waitUntil: 'commit' });
          }),
          evaluate: (fn, argument) => lifecycle.observe(() => page.evaluate(fn, argument)),
          close: () => lifecycle.close(),
          diagnostics: () => lifecycle.diagnostics()
        };
      } catch (setupError) {
        return lifecycle.close(setupError);
      }
    }
  };
  if (engine === 'firefox') api.startupReadback = async () => {
    if (!prepared) throw new Error('Firefox effective startup readback requires the invocation scratch directory');
    const forbidden = [];
    const page = await api.page(url => {
      if (/^(?:about|data|blob|chrome|resource):/.test(url)) return true;
      forbidden.push(url);
      return false;
    });
    const errors = [];
    let result;
    try { result = await startup.captureFirefoxReadback(page, prepared); } catch (error) { errors.push(error); }
    try { await page.close(); } catch (error) { errors.push(error); }
    if (forbidden.length) errors.push(new Error('Firefox startup context attempted network requests: ' + forbidden.join(', ')));
    const diagnostic = { component: 'firefox-startup', event: 'effective-readback',
      identity, result, forbidden, lifecycle: page.diagnostics(),
      errors: errors.map(error => ({message:error.message,failedTerms:error.failedTerms,firefoxReadback:error.firefoxReadback})) };
    try { options.onDiagnostic?.(diagnostic); } catch (error) { diagnosticError ??= error; }
    if (diagnosticError) errors.push(diagnosticError);
    if (errors.length) {
      const error = new AggregateError(errors, 'Firefox startup readback failed: ' + errors.map(error => error.message).join('; '));
      error.diagnostics = diagnostic;
      throw error;
    }
    identity.profileReadback = result.profile;
    return { ...result, lifecycle: diagnostic.lifecycle };
  };
  return api;
}
module.exports = { launch };
