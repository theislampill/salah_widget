'use strict';
const { pageLifecycle } = require('./r003c-fan-lifecycle.cjs');
const { FIREFOX_PREFS } = require('../tools/qa/r0033_isolation.cjs');

async function launch(engine, proxy) {
  const playwright = require('playwright');
  const browser = await playwright[engine].launch({ headless: true,
    proxy: { server: proxy, bypass: '127.0.0.1' },
    firefoxUserPrefs: engine === 'firefox' ? FIREFOX_PREFS : undefined });
  let contextCleanupError;
  return {
    product: browser.version(),
    close: () => browser.close(),
    async page(route, releaseOnSetupFailure) {
      if (contextCleanupError) throw contextCleanupError;
      const context = await browser.newContext({ viewport: { width: 400, height: 600 }, deviceScaleFactor: 1,
        timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' });
      let page;
      const requestStarted = request => lifecycle.requestStarted(request, request.url());
      const requestFinished = request => lifecycle.requestEnded(request);
      const requestFailed = request => lifecycle.requestEnded(request, request.failure()?.errorText || 'unknown loading failure');
      const disconnected = () => lifecycle.record(new Error('Playwright browser disconnected'));
      const pageCrashed = () => lifecycle.record(new Error('Playwright page crashed'));
      const targetClosed = () => lifecycle.targetClosed(new Error('Playwright page or context closed'));
      const lifecycle = pageLifecycle({ driver: 'Playwright', releaseOnSetupFailure,
        dispose: () => context.close(), poison: error => { contextCleanupError = error; },
        detach() {
          browser.off?.('disconnected', disconnected);
          context.off?.('close', targetClosed);
          context.off?.('request', requestStarted);
          context.off?.('requestfinished', requestFinished);
          context.off?.('requestfailed', requestFailed);
          page?.off?.('close', targetClosed);
          page?.off?.('crash', pageCrashed);
        }
      });
      try {
        browser.on?.('disconnected', disconnected);
        context.on?.('close', targetClosed);
        context.on?.('request', requestStarted);
        context.on?.('requestfinished', requestFinished);
        context.on?.('requestfailed', requestFailed);
        await context.route('**/*', intercepted => lifecycle.track(async () => {
          const request = intercepted.request();
          requestStarted(request);
          const response = await route(request.url());
          if (response === true) return intercepted.continue();
          if (!response) {
            lifecycle.requestRefused(request);
            return intercepted.abort('blockedbyclient');
          }
          return intercepted.fulfill({ status: 200, ...response });
        }));
        await context.routeWebSocket(/.*/, socket => lifecycle.track(() => socket.close()));
        page = await context.newPage();
        page.on?.('crash', pageCrashed);
        page.on?.('close', targetClosed);
        return {
          goto: url => lifecycle.observe(() => page.goto(url, { waitUntil: 'commit' })),
          evaluate: (fn, argument) => lifecycle.observe(() => page.evaluate(fn, argument)),
          close: () => lifecycle.close()
        };
      } catch (setupError) {
        return lifecycle.close(setupError);
      }
    }
  };
}
module.exports = { launch };
