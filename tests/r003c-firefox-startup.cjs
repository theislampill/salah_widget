'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { FIREFOX_PREFS } = require('../tools/qa/r0033_isolation.cjs');

// Playwright 1.60's cfg reads this environment hook before enterprise policy
// initialization. Its patched provider reads only that selected file; writing
// policies.json into a browser installation is neither needed nor performed.
// https://github.com/microsoft/playwright/blob/v1.60.0/browser_patches/firefox/preferences/playwright.cfg
// https://github.com/microsoft/playwright/blob/v1.60.0/browser_patches/firefox/patches/bootstrap.diff
// Firefox 150's testing preference also requires automation/Marionette/RemoteAgent.
// Juggler does not establish those conditions. DisableAppUpdate is the actual
// update policy; its EFFECTIVE state must still be read from the launched engine.
// https://github.com/mozilla-firefox/firefox/blob/FIREFOX_150_0_2_RELEASE/toolkit/mozapps/update/UpdateServiceStub.sys.mjs
function prepareFirefoxStartup(scratch, environment = process.env) {
  assert.ok(typeof scratch === 'string' && path.isAbsolute(scratch), 'Firefox startup requires its absolute scratch directory');
  const directory = fs.realpathSync(scratch);
  assert.ok(fs.statSync(directory).isDirectory(), 'Firefox startup scratch must be a directory');
  const policyFile = path.join(directory, 'firefox-startup-policies.json');
  const policyBytes = JSON.stringify({policies:{DisableAppUpdate:true}}) + '\n';
  fs.writeFileSync(policyFile,policyBytes,{flag:'wx'});

  // Keep existing service-disable switches. Do not redirect their destinations
  // or postpone timers; either would make a quiet probe inconclusive about the
  // relevant service. The refusing proxy and zero-arrival gate remain separate.
  const firefoxUserPrefs = Object.fromEntries(Object.entries(FIREFOX_PREFS).filter(([name,value]) =>
    typeof value === 'boolean' && !['app.update.enabled','app.update.disabledForTesting'].includes(name)));
  Object.assign(firefoxUserPrefs, {
    'app.update.log':true,
    'browser.policies.loglevel':'debug',
    'media.gmp.log.level':0,
    'media.gmp.log.dump':true
  });
  // UpdateLog.sys.mjs owns app.update.log.file and resets it on import. Console
  // and stderr logging above remain observable without demanding that mutable
  // implementation detail stay true or writing a log inside the browser profile.
  return {
    launchOptions:{env:{...environment,PLAYWRIGHT_FIREFOX_POLICIES_JSON:policyFile},firefoxUserPrefs},
    identity:{policyFile,policySha256:createHash('sha256').update(policyBytes).digest('hex'),
      requestedPolicy:{DisableAppUpdate:true},
      requestedPrefs:{...firefoxUserPrefs,'browser.policies.alternatePath':policyFile},
      policyStatus:'REQUESTED — effective browser readback required'}
  };
}

// Serialized into the local about:policies page. It reads the same privileged
// Services object used by Firefox's own policy page, without changing a pref,
// invoking an update check, or manufacturing an effective result in Node.
// https://github.com/mozilla-firefox/firefox/blob/FIREFOX_150_0_2_RELEASE/browser/components/enterprisepolicies/content/aboutPolicies.js
function firefoxPolicyReadback(names) {
  const reading = {ready:document.readyState !== 'loading',url:location.href};
  if (!reading.ready) return reading;
  try {
    if (typeof Services !== 'object') throw new Error('privileged Services is unavailable in this evaluation world');
    reading.policy = {
      active:Services.policies.status === Services.policies.ACTIVE,
      disableAppUpdate:Services.policies.getActivePolicies().DisableAppUpdate,
      appUpdateAllowed:Services.policies.isAllowed('appUpdate')
    };
    const preferences = Services.prefs;
    reading.preferences = Object.fromEntries(names.map(name => {
      const kind = preferences.getPrefType(name);
      const value = kind === preferences.PREF_BOOL ? preferences.getBoolPref(name) :
        kind === preferences.PREF_INT ? preferences.getIntPref(name) :
        kind === preferences.PREF_STRING ? preferences.getStringPref(name) : null;
      return [name,{value,type:value === null ? 'missing' : typeof value,
        locked:preferences.prefIsLocked(name),hasUserValue:preferences.prefHasUserValue(name)}];
    }));
    reading.profile = {directory:Services.dirsvc.get('ProfD',Ci.nsIFile).path,
      processId:Services.appinfo.processID,processType:Services.appinfo.processType,
      defaultProcessType:Services.appinfo.PROCESS_TYPE_DEFAULT,
      version:Services.appinfo.version,buildId:Services.appinfo.appBuildID,
      operatingSystem:Services.appinfo.OS};
    const messages = Services.console.getMessageArray();
    reading.serviceTrace = {source:'Services.console.getMessageArray',available:true,
      scope:'current browser console buffer; not a complete network trace',bufferedMessages:messages.length,
      messages:messages.filter(message => /\b(?:AUS|GMP|EnterprisePolicies|UpdateService|UpdateTimer)\b/i.test(message.message || ''))
        .map(message => ({message:String(message.message),timeStamp:message.timeStamp ?? null}))};
  } catch (error) { reading.unmeasured = error.message; }
  return reading;
}

function requireFirefoxReadback(reading, prepared) {
  const failed = [];
  if (reading?.ready !== true || reading.url !== 'about:policies' || reading.unmeasured) failed.push('local policy-page observation unavailable');
  if (reading?.policy?.active !== true) failed.push('policy service is not active');
  if (reading?.policy?.disableAppUpdate !== true) failed.push('DisableAppUpdate is not active');
  if (reading?.policy?.appUpdateAllowed !== false) failed.push('application update remains allowed');
  for (const [name,expected] of Object.entries(prepared.identity.requestedPrefs)) {
    const actual = reading?.preferences?.[name]?.value;
    if (actual !== expected) failed.push(name + ' expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
  }
  if (!Number.isSafeInteger(reading?.profile?.processId) || reading.profile.processId <= 0 ||
      typeof reading.profile.directory !== 'string' || !reading.profile.directory ||
      typeof reading.profile.version !== 'string' || !reading.profile.version) failed.push('browser process/profile identity unavailable');
  if (reading?.serviceTrace?.available !== true || !Array.isArray(reading.serviceTrace.messages)) failed.push('browser service console unavailable');
  if (failed.length) {
    const error = new Error('effective Firefox startup readback failed: ' + failed.join('; '));
    error.failedTerms = failed;
    error.firefoxReadback = reading;
    throw error;
  }
  return reading;
}

async function captureFirefoxReadback(page, prepared) {
  await page.goto('about:policies');
  const until = Date.now() + 12000;
  let reading;
  do {
    reading = await page.evaluate(firefoxPolicyReadback,Object.keys(prepared.identity.requestedPrefs));
    if (reading?.ready) return requireFirefoxReadback(reading,prepared);
    await delay(30);
  } while (Date.now() < until);
  const error = new Error('effective Firefox startup readback timed out waiting for its local policy page');
  error.firefoxReadback = reading;
  throw error;
}

module.exports = { prepareFirefoxStartup,firefoxPolicyReadback,requireFirefoxReadback,captureFirefoxReadback };
