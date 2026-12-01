'use strict';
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
    async page(route) {
      if (contextCleanupError) throw contextCleanupError;
      const context = await browser.newContext({ viewport: { width: 400, height: 600 }, deviceScaleFactor: 1,
        timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' });
      async function dispose() {
        try {
          await context.close();
        } catch (error) {
          contextCleanupError = error;
          throw error;
        }
      }
      try {
        await context.route('**/*', async request => {
          const response = await route(request.request().url());
          if (response === true) return request.continue();
          if (!response) return request.abort();
          return request.fulfill({ status: 200, ...response });
        });
        await context.routeWebSocket(/.*/, socket => socket.close());
        const page = await context.newPage();
        return {
          goto: url => page.goto(url, { waitUntil: 'commit' }),
          evaluate: (fn, argument) => page.evaluate(fn, argument),
          close: dispose
        };
      } catch (setupError) {
        try {
          await dispose();
        } catch (cleanupError) {
          contextCleanupError = new AggregateError([setupError, cleanupError],
            'Playwright page setup and context cleanup failed: ' + setupError.message + '; ' + cleanupError.message);
          throw contextCleanupError;
        }
        throw setupError;
      }
    }
  };
}
module.exports = { launch };
