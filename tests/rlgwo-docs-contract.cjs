#!/usr/bin/env node
'use strict';
// No network or browser: execute the checked-in module/builder and diagnostic source.
// These assertions qualify disclosure/recipe contracts, not rendered pixels or motion.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const sourceOnly = process.argv.includes('--source-only');
const ref = process.argv.find(arg => arg.startsWith('--ref='))?.slice(6);
const scope = process.argv.find(arg => arg.startsWith('--scope='))?.slice(8);
assert(!scope || ['R001B', 'R001C'].includes(scope), 'scope must be R001B or R001C');
assert(!(scope && sourceOnly), 'owner scope includes its mandatory docs; source-only cannot narrow it');
const docsRoot = process.argv.find(arg => arg.startsWith('--docs-root='))?.slice(12);
const reusePath = process.argv.find(arg => arg.startsWith('--reuse-manifest='))?.slice(17);
const reuse = reusePath ? JSON.parse(fs.readFileSync(path.resolve(reusePath), 'utf8')) : null;
const digest = text => crypto.createHash('sha256').update(text).digest('hex');
const reuseNames = new Set([
  'source: exact M5V2T6 search recipients', 'source: London has no Canadian request or digit bias',
  'source: trimmed short query sends nothing', 'source: digit bias and prefix are actual triggers',
  'source caller: builder debounce and Enter', 'source caller: builder reverse coordinates and disabled controls',
  'source: coarse URLs and fallback', 'source: Reset key scope preserves unrelated caches',
  'source: complete fragment motion recipe and query negative'
]);
function ownerOf(name) {
  if (reuseNames.has(name)) return name.includes('fragment motion') ? 'R001C' : 'R001B';
  if (/^source: six real force|^docs: (?:AGENTS|DESIGN|OPTICS)|^recipe: (?:AGENTS|DESIGN|OPTICS)|^docs: DESIGN enum|^docs: diagnostic/.test(name)) return 'R001C';
  if (/^docs: README privacy|^docs: builder privacy|^docs mutant: removing a disclosed provider/.test(name)) return 'R001B';
  return 'OTHER';
}
const selectedLedger = [];
const docNames = ['README.md', 'AGENTS.md', 'DESIGN.md', 'OPTICS.md', 'ARCHITECTURE.md', 'HANDOFF.md'];
const sources = Object.fromEntries(['config.js', 'builder.html', 'index.html', ...docNames]
  .map(name => [name, docsRoot && docNames.includes(name) ? fs.readFileSync(path.join(path.resolve(docsRoot), name), 'utf8') : ref ? execFileSync('git', ['show', `${ref}:${name}`], { cwd: root, encoding: 'utf8', maxBuffer:32*1024*1024 }) : fs.readFileSync(path.join(root, name), 'utf8')]));
const results = [];
function requiredReuseBindings(name) {
  if (name === 'source: complete fragment motion recipe and query negative') {
    return { sources: [], helpers: ['parsed'], parser: true };
  }
  const builderCase = ['source caller: builder debounce and Enter',
    'source caller: builder reverse coordinates and disabled controls'].includes(name);
  return { sources: builderCase ? ['config.js', 'builder.html'] : ['config.js'],
    helpers: builderCase ? ['context', 'builder'] : ['context'], parser: false };
}
function requiredDigest(value, label) {
  assert(typeof value === 'string' && /^[a-f0-9]{64}$/.test(value), `${label}: required SHA-256 binding`);
}
function requiredDigestMap(map, keys, label) {
  assert(map && typeof map === 'object' && !Array.isArray(map), `${label}: required binding map`);
  assert.deepEqual(Object.keys(map).sort(), [...keys].sort(), `${label}: exact mandatory binding keys`);
  for (const key of keys) requiredDigest(map[key], `${label}/${key}`);
}
async function check(name, run) {
  const owner = ownerOf(name);
  if (scope && owner !== scope) { selectedLedger.push({name, owner, status:'NOT_SELECTED'}); return; }
  selectedLedger.push({name, owner, status:'SELECTED'});
  if (scope && reuseNames.has(name)) {
    try {
      assert(reuse?.schema === 'settings-docs-reuse/v1' && Array.isArray(reuse.cases), 'valid accepted reuse manifest required');
      assert(reuse.cases.every(row => row && typeof row === 'object' && !Array.isArray(row) && typeof row.name === 'string'), 'invalid reuse record');
      const matches = reuse.cases.filter(row => row.name === name);
      assert.equal(matches.length, 1, `${name}: one exact accepted reuse receipt required`);
      const row = matches[0], bindings = requiredReuseBindings(name);
      assert(row.status === 'PASS', `${name}: accepted PASS receipt required`);
      assert.equal(row.sourceRef, '18ff14860ff41c084b1db5f396bb62aa9c22b1be', 'accepted donor source identity required');
      assert.equal(row.receipt, 'https://github.com/theislampill/salah_widget/blob/b879573c298f19189d1f2392108b8b9f3b2cda0b/docs/rlgwo-audit/20261008/docs-contract-primary.json', 'accepted immutable receipt identity required');
      requiredDigest(row.callbackSha256, `${name}/callback`);
      assert.equal(digest(run.toString().replace(/\s+/g, ' ').trim()), row.callbackSha256, 'reused callback changed');
      if (bindings.sources.length || row.sourceSha256 !== undefined) requiredDigestMap(row.sourceSha256, bindings.sources, `${name}/source`);
      requiredDigestMap(row.helperSha256, bindings.helpers, `${name}/helper`);
      for (const file of bindings.sources) assert.equal(digest(sources[file]), row.sourceSha256[file], `reused ${file} changed`);
      for (const helper of bindings.helpers) assert.equal(digest(({context,builder,parsed})[helper].toString().replace(/\s+/g, ' ').trim()), row.helperSha256[helper], `reused ${helper} fixture inputs changed`);
      if (bindings.parser || row.parserSha256 !== undefined) {
        requiredDigest(row.parserSha256, `${name}/parser`);
        assert.equal(digest(qLine + '\n' + flags), row.parserSha256, 'reused parser declarations changed');
      }
      results.push({name,owner,status:'REUSED',receipt:row.receipt,sourceRef:row.sourceRef,bindingKeys:bindings});
    } catch(error) { results.push({name,owner,status:'FAIL',error:error.message}); }
    return;
  }
  try { await run(); results.push({ name, owner, status: 'PASS' }); }
  catch (error) { results.push({ name, owner, status: 'FAIL', error: error.message }); }
}
function region(source, start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert(a >= 0 && b > a, `source region missing: ${start}`);
  assert.equal(source.indexOf(start, a + start.length), -1, `ambiguous source region: ${start}`);
  return source.slice(a, b);
}
function context(extra = {}) {
  const timers = new Map(); let nextTimer = 0;
  const storage = new Map(); const requests = [];
  const ctx = vm.createContext({ URL, URLSearchParams, AbortController, console, Intl,
    setTimeout(fn, ms) { const id = ++nextTimer; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
    localStorage: { getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
    fetch: async url => {
      requests.push(String(url));
      const u = new URL(url); let body = {};
      if (u.hostname === 'get.geojs.io') body = { latitude: '51.5', longitude: '-0.12', city: 'London', country_code: 'GB' };
      if (u.hostname === 'nominatim.openstreetmap.org') body = [{ class: 'place', lat: '51.5', lon: '-0.12', address: { city: 'London', country_code: 'gb' } }];
      if (u.hostname === 'api.zippopotam.us') body = { places: [] };
      if (u.hostname === 'api.bigdatacloud.net') body = { city: 'London', countryCode: 'GB', continentCode: 'EU' };
      return { ok: true, json: async () => body };
    }, ...extra });
  ctx.window = ctx;
  vm.runInContext(sources['config.js'], ctx, { filename: 'config.js' });
  return { ctx, storage, requests, timers };
}
function builder() {
  const values = { label: 'Madinah', lat: '24.4672', lon: '39.6142', method: '4', school: '0', time: '24', units: 'f', dfcode: 'YYYY-MM-DD', datefmt: 'YYYY-MM-DD' };
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      const classes = new Set();
      elements.set(id, { id, value: values[id] || '', style: {}, listeners: {}, attributes: {}, disabled: false, tabIndex: 0,
        classList: {
          add(...names) { names.forEach(name => classes.add(name)); },
          remove(...names) { names.forEach(name => classes.delete(name)); },
          contains(name) { return classes.has(name); },
          toggle(name, force = !classes.has(name)) { if (force) classes.add(name); else classes.delete(name); return force; }
        },
        setAttribute(name, value) { this.attributes[name] = String(value); if (name === 'tabindex') this.tabIndex = +value; },
        getAttribute(name) { return name === 'tabindex' ? String(this.tabIndex) : this.attributes[name] ?? null; },
        focus() { document.activeElement = this; }, select() {},
        addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); } });
    }
    return elements.get(id);
  }
  // Derive the radio members from the actual group markup; run its production listener.
  const scripts = [...sources['builder.html'].matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(m => !/\bsrc\s*=/.test(m[1]));
  assert.equal(scripts.length, 1, 'one production builder inline script');
  const modeIds = [...new Set([...scripts[0][2].matchAll(/\$\("(mode-[^"]+)"\)/g)].map(m => m[1]))];
  const groupMarkup = sources['builder.html'].match(/<div class="modebtns"[^>]*>([\s\S]*?)<\/div>/);
  const modeGroup = groupMarkup ? element('mode-group') : null, modeButtons = [];
  for (const match of groupMarkup?.[1].matchAll(/<button\b([^>]*)>/g) || []) {
    const attrs = Object.fromEntries([...match[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
    if (!(attrs.class || '').split(/\s+/).includes('modebtn')) continue;
    const button = element(attrs.id);
    for (const [name, value] of Object.entries(attrs)) button.setAttribute(name, value);
    button.classList.add(...attrs.class.split(/\s+/)); button.disabled = /(?:^|\s)disabled(?:\s|$|=)/.test(match[1]);
    modeButtons.push(button);
  }
  // Missing required radios make this fixture inapplicable; ID lookup must not invent them.
  assert(modeGroup, 'fixture applicability: missing .modebtns markup');
  assert(modeIds.length, 'fixture applicability: production radio ID lookups unavailable');
  for (const id of modeIds) assert(modeButtons.some(button => button.id === id), `fixture applicability: missing required radio ${id}`);
  if (modeGroup) modeGroup.querySelectorAll = selector => selector === '.modebtn' ? modeButtons : [];
  const document = { activeElement: null,
    getElementById: id => modeIds.includes(id) ? modeButtons.find(button => button.id === id) || null : element(id),
    querySelector: selector => selector === '.modebtns' ? modeGroup : null };
  const env = context({ document, navigator: { language: 'en-CA', platform: 'Win32' },
    location: { href: 'https://example.invalid/builder.html' } });
  vm.runInContext(scripts[0][2], env.ctx, { filename: 'builder.html:inline' });
  return { ...env, elements, element,
    dispatch(id, type, event = {}) { for (const fn of element(id).listeners[type] || []) fn({ key: '', preventDefault() {}, ...event }); } };
}
const settled = () => new Promise(resolve => setImmediate(resolve));
const qLine = sources['index.html'].match(/^const q\s*=.*;$/m)?.[0];
assert(qLine, 'production q declaration present');
const flags = ['DEBUGMOTION', 'MOTIONFULL', 'DEBUGOPTIC', 'DEBUGLAYERS', 'DEBUGMOON'].map(name => {
  const line = sources['index.html'].match(new RegExp(`^const ${name}\\s*=.*$`, 'm'))?.[0];
  assert(line, `production ${name} declaration present`); return line;
}).join('\n');
function parsed(recipe) {
  const u = new URL(recipe, 'https://example.invalid/');
  return vm.runInNewContext(`${qLine}\n${flags}\n({q, DEBUGMOTION, MOTIONFULL, DEBUGOPTIC, DEBUGLAYERS, DEBUGMOON})`, { location: u, URLSearchParams });
}
const forceBlock = region(sources['index.html'], '  if(DEBUGOPTIC===', '\n  const pillarCol');
const forceNames = [...forceBlock.matchAll(/DEBUGOPTIC\s*===\s*"([a-z]+)"/g)].map(m => m[1]);
const claimedNames = ['halo', 'sundogs', 'pillar', 'anticrep', 'paraselene', 'lunarhalo'];
const base = 'index.html#lat=24.47&lon=39.61&label=Madinah&method=4';
// Preserve the original published-baseline replay; new composed contracts require their actual source.
const historicalBaseline = ref === 'fd2972ba64225fe9d6848e92497e6d0ed20ea624';
const prose = name => sources[name].replace(/\s+/g, ' ');
function mentions(name, tokens) {
  for (const token of tokens) assert(prose(name).includes(token), `${name}: missing contract ${token}`);
}

(async () => {
  await check('source: exact M5V2T6 search recipients', async () => {
    const e = context(); await e.ctx.SalahConfig.geocodeSearch('M5V2T6', {});
    assert.deepEqual(e.requests, ['https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&q=M5V2T6', 'https://api.zippopotam.us/ca/M5V']);
  });
  await check('source: London has no Canadian request or digit bias', async () => {
    const e = context(); await e.ctx.SalahConfig.geocodeSearch('London', { homeCC: 'ca' });
    assert.equal(e.requests.length, 1); assert.equal(new URL(e.requests[0]).searchParams.get('q'), 'London');
    assert.equal(new URL(e.requests[0]).searchParams.get('countrycodes'), null);
  });
  await check('source: trimmed short query sends nothing', async () => {
    const e = context(); await e.ctx.SalahConfig.geocodeSearch(' X ', {}); await e.ctx.SalahConfig.geocodeSearch(' ', {});
    assert.deepEqual(e.requests, []);
  });
  await check('source: digit bias and prefix are actual triggers', async () => {
    const e = context(); await e.ctx.SalahConfig.geocodeSearch('10 Downing', { homeCC: 'gb' });
    assert.equal(new URL(e.requests[0]).searchParams.get('countrycodes'), 'gb');
    e.requests.length = 0; await e.ctx.SalahConfig.geocodeSearch('m 5 v-not-a-valid-postcode', {});
    assert.equal(e.requests[1], 'https://api.zippopotam.us/ca/M5V');
  });
  await check('source caller: builder debounce and Enter', async () => {
    const e = builder(); await settled(); e.requests.length = 0;
    e.element('label').value = 'M5V2T6'; e.dispatch('label', 'input');
    assert.equal(e.requests.length, 0);
    const timer = [...e.timers.values()].find(t => t.ms === 1000); assert(timer, 'production debounce scheduled');
    await timer.fn(); assert.equal(e.requests.length, 2);
    e.requests.length = 0; e.element('label').value = 'London'; e.dispatch('label', 'keydown', { key: 'Enter' }); await settled();
    assert.equal(e.requests.length, 1); assert.equal(new URL(e.requests[0]).searchParams.get('q'), 'London');
  });
  await check('source caller: builder reverse coordinates and disabled controls', async () => {
    const e = builder(); await settled(); e.requests.length = 0;
    e.element('lat').value = '51.5'; e.element('lon').value = '-0.12';
    vm.runInContext('labelAuto = true; methodAuto = true;', e.ctx);
    await vm.runInContext('fillNameFromCoords()', e.ctx);
    assert.deepEqual(e.requests, ['https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=51.5&longitude=-0.12&localityLanguage=en']);
    e.requests.length = 0; vm.runInContext('labelAuto = false; methodAuto = false;', e.ctx);
    await vm.runInContext('fillNameFromCoords()', e.ctx); assert.deepEqual(e.requests, []);
    vm.runInContext('labelAuto = true;', e.ctx); e.element('lat').value = '';
    await vm.runInContext('fillNameFromCoords()', e.ctx); assert.deepEqual(e.requests, []);
    // R0031 (D-31-1 A): self-configuring mode sends no reverse request, even with valid coordinates and auto controls.
    vm.runInContext('labelAuto = true; methodAuto = true; setMode("local");', e.ctx); e.element('lat').value = '51.5'; e.element('lon').value = '-0.12';
    assert.equal(vm.runInContext('embedMode', e.ctx), 'local');
    await vm.runInContext('fillNameFromCoords()', e.ctx); assert.deepEqual(e.requests, []);
  });
  await check('source: coarse URLs and fallback', async () => {
    const e = context(); await e.ctx.SalahConfig.coarseDetect();
    assert.deepEqual(e.requests, ['https://get.geojs.io/v1/ip/geo.json']);
    e.requests.length = 0; e.ctx.fetch = async url => {
      e.requests.push(url); if (url.includes('geojs')) throw Error('controlled primary failure');
      return { ok: true, json: async () => ({ loc: '51.5,-0.12', city: 'London', country: 'GB' }) };
    };
    const result = await e.ctx.SalahConfig.coarseDetect(); assert(result.ok);
    assert.deepEqual(e.requests, ['https://get.geojs.io/v1/ip/geo.json', 'https://ipinfo.io/json']);
  });
  await check('source: Reset key scope preserves unrelated caches', () => {
    const e = context(); for (const k of ['salah_widget:config:v1', 'salah:fixture', 'salahwx:fixture']) e.storage.set(k, '{}');
    assert(e.ctx.SalahConfig.clearLocal().ok); assert(!e.storage.has('salah_widget:config:v1'));
    assert(e.storage.has('salah:fixture') && e.storage.has('salahwx:fixture'));
  });
  await check('source: complete fragment motion recipe and query negative', () => {
    assert.equal(parsed(`${base}&debugMotion=1`).DEBUGMOTION, true);
    assert.equal(parsed(`${base}&debugMotion=1&motion=full`).MOTIONFULL, true);
    const negative = parsed('index.html?debugMotion=1&motion=full#lat=24.47&lon=39.61');
    assert.equal(negative.DEBUGMOTION, false); assert.equal(negative.MOTIONFULL, false);
    assert.throws(() => assert.equal(negative.DEBUGMOTION, true), 'moved flag mutant must fail');
  });
  await check('source: six real force branches and unsupported-string mutant', () => {
    assert.deepEqual(forceNames, claimedNames);
    const source = sources['index.html'];
    let clampLine = source.match(/^const clamp\s*=.*$/m)?.[0]; assert(clampLine, 'production clamp present');
    let eligibility = '';
    if (source.includes('function nativeLunarPresentation(')) {
      // Bind the exact current delegated owner; embedded first-paint helpers
      // are separate lexical owners. Script ordinal alone grants no authority.
      // R0033 (issue 100, M4): the wrapper passes the presented-surface predicate, not _pbrFailed.
      const wrapper = "function lunarPresentation(solarElevation){ const presented=moonSurfacePresentable(); _moonLightSurface=presented; return nativeLunarPresentation(moonSky,solarElevation,!presented); }";
      const scripts = [...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
      const owners = scripts.filter(match => match[2].includes(wrapper));
      assert.equal(owners.length,1,'unique delegated lunar script owner required');
      const [_,attrs,body] = owners[0];
      assert.equal(attrs,"",'delegated owner script role changed');
      const signature = "function nativeLunarPresentation(moon,solarElevation,surfaceFailed){";
      assert.equal([...body.matchAll(/^function nativeLunarPresentation\(/gm)].length,1,'unique delegated lunar helper required');
      assert.equal([...body.matchAll(/^function lunarPresentation\(/gm)].length,1,'unique delegated lunar wrapper required');
      const helper = region(body,signature,'\n}') + '\n}';
      assert.equal(digest(helper),"9b7d34b9b20517da2027f424db17f223d8f08e719518221a23439109d11b5f5e",'delegated lunar helper changed');
      const clamps = [...body.matchAll(/^const clamp\s*=.*$/gm)].map(match => match[0]);
      assert.equal(clamps.length,1,'unique delegated widget clamp required');
      assert.equal(digest(clamps[0]),"3996c2802e4d300d16f9cbffc98d15f9b14467f8d2068ae9d24ae8179e34fb8c",'delegated widget clamp changed');
      const calls = [...body.matchAll(/^  const \{mFrac,.*\}=lunarPresentation\(sm.altDeg\);$/gm)].map(match => match[0]);
      assert.equal(calls.length,1,'unique delegated atmosphere lunar call required');
      assert.equal(digest(calls[0]),"9fc8a550af80cf2ff526fcf69d40c4d9863135f551c97386e6ff65bce799d46f",'delegated atmosphere lunar call changed');
      // R0028 re-bind (reviewed): the old pins 5855c29a.../c773af44... are a side-branch snapshot
      // (2e14e1b1) never on main. The force block, lunar helper, clamp and atmosphere call are
      // byte-equal there and now (their own digests above are unchanged); the rest of the native
      // body differs by later certified work orders. Body and entry = the bytes R002D delivered at main
      // e10da481 (R002D FINAL, issue 94 comment 6845125534); earlier re-bind 529c220a.../e3a3dedb...
      // (R0021 FINAL 6809435795 / R0027 FINAL 6810490146) superseded by that change.
      // R002C re-bind (issue 93): body a772c04c... -> bc11c040..., entry 794bb701... -> 531bea69...; R002C changes only
      // render/loop/boot containment, not the force block, helper, clamp or call pinned above.
      // R002E re-bind (issue 95, merge 421a44a9): body bc11c040... -> ae528330..., entry 531bea69... -> 3a93bfc9...;
      // R002E changes only the prayer status writer, the .cn fit key and one comment, not the pinned block, helper, clamp or call.
      // R002F re-bind (issue 96): body ae528330... -> d21282d7..., entry dbc77c67... (main 516d8cc8) -> 226266a2...;
      // R002F changes only the weather gate/renewal/preview-range region and one loop line, not the pinned block, helper, clamp or call.
      // R0030 re-bind (issue 97, merged with main 9d903d6b): body d21282d7... -> 78eb2f3a..., entry 226266a2... -> 7c2175b2...;
      // R0030 changes only the settings block, not the pinned block, helper, clamp or call.
      // R003A re-bind after merging main 2722590f (issue 124): body 78eb2f3a... -> 23f30c5d..., entry 7c2175b2... -> cccd79a0...;
      // R003A changes only the no-timetable solar-optic withdrawal and two comments, not the pinned block, helper, clamp or call.
      // R0032 re-bind (issue 99, merged with main 93f7c262): body 23f30c5d... -> 3d263975..., entry cccd79a0... -> a2336574...; R0032 changes only the
      // radar gate/host/tile admission, the bound site-elevation reader, the post-write cache eviction and qa radar reason,
      // not the pinned block, helper, clamp or call.
      // R0033 re-bind (issue 100, merged with main 8990c36d): body 679294ce... -> d640373c..., entry 78c3ae8a... -> 3615841c...; R0033 changes the lunar wrapper, Moon host hooks, sky commit/reveal guards and the no-timetable lunar repaint, not the pinned force block, helper, clamp or call.
      // R0031 GPS slice re-bind (issue 98, merged with main 48ba76db): body 3d263975... -> 679294ce..., entry a2336574... -> 78c3ae8a...;
      // R0031 changes only _usePrecise (publish first, permission diagnostic afterwards), not the pinned block, helper, clamp or call.
      // R0036 re-bind (issue 103, on main a196351b at 26e79798, merged with main 47608f15): body d640373c... -> 12fe5ac6..., entry 3615841c... -> c2c827c7...; R0036 changes
      // only diagnostic reads (qaState, the CP9 wrapper), attempt-outcome/acquisition records and the settings GPS/Reset records,
      // not the pinned block, helper, clamp or call.
      // R0041 candidate re-bind (issue 143, over main 47faae32, merged with main 06b6e93b): body 12fe5ac6... -> c3617811... -> a52d55c6... -> 377920b8... -> ea3388cd... -> e0f178f3... -> 1ed706ae... (candidate,
      // resume: texture publication decodes only while presented; review: only for the same record; phase disc: truthful moonTruth labels for the receiver-independent
      // phase disc, the slot state and a limitation reported only when one exists); R0041 adds the phase-direction authority beside SalahMoonHost.capture and the
      // Moon texture publication, not the pinned block, helper, clamp or call.
      // R002F-A2 addition: exact 2c native/entry pair, independently source-reviewed in
      // FINAL-SOURCE-REVIEW.md SHA256 db16e71a91364b796bad341091aab558bbe45fdcf7dd571b9c5bc2ec4ddf70e2.
      // The six force branches, lunar helper, wrapper, clamp and call remain unchanged.
      // Preserve the 4e pair. No candidate can derive its own trusted body or entry pin.
      // CSS-scope v2: same native body; independent CSS review SHA256 919fca2bd6dc49a932c84ad89f6cead7c31062099e526a35a4866a36a4c3c007.
      // Its generated entry is admitted only after the actual builder matches this exact pin.
      const reviewedDelegatedBodies=Object.freeze({
        // Passive bootstrap 4bb53f18fa863e17334e1f66373750e1fedf476e, tree 1a0ec9ee9a4cf3ce6980def350c89bab43775f19: native body unchanged.
        // Complete generated-source review 52db994802aaa88ce66aa9f275a0dccaf9286b82c1c91fbaa9671ef9322a1025; canonical port review 02e7cb39bf35f13408a93cb82e0e4c49cdeb4ef87d760eb441238e21f3802777.
        'a96a7ea44e04556701f05a36a37e4c43d657a21b2b9682fea324dcb2932b55c9':'6877e8919f107ba6a4494113f2484da0ddf81d5cac7c1b9c4ed784bed16f32f6',
        // Successor optional composition component changes first-paint only. The native body remains exact.
        // Source review bcfd1c1f581b453195b235794dc8c36151479c2d766ea4a1fb0bed6fc7c6031a; two-build receipt f1300704607497a97caad95a533ab9855bceacb49bee97a0c898302bbc9a7e6e.
        '876eb9ebd2c6d3e1cc48f5d040af289bdd58687762c7d435084e982fdc6cd4d6':'6877e8919f107ba6a4494113f2484da0ddf81d5cac7c1b9c4ed784bed16f32f6',
        // Pending-prayer correction: exact independently reviewed native body and generated entry; all historical pairs retained.
        '136ce71732eddb86042c2cb100375af7455ca80fd10b17f1c4e38b2af2a882be':'6877e8919f107ba6a4494113f2484da0ddf81d5cac7c1b9c4ed784bed16f32f6',
        // Held-receipt/scrim V2 actual build c51061380fb5cd6292c68c82de593762d3b86cedb43dafa87fca9d855ccdf73c; native change is confined to captureCloudPublication, protected lunar owners stay exact.
        'c082abe5c92802957c2fe2f094d97c6c0b4e55ddce69ea977c386443c812eafe':'b6705342ee2fe360f758d3e2116b5a4b59a60b53b23d045eacaa820c1893f3e6',
        // Startup pair: source review c2f89174e7f379f2e65c094acc051ecd9faa9fd3438385fec33dc290e51e886b, actual build 32e4bdc48438c25be1a2a81a547a395f77d5482af50421882c4c5d6b70ec6814.
        // The native delta is only the early boot class statement; protected lunar owners stay exact.
        '5d2f56752eeed4f0853158efbca9fca61c0a97bba66ac12700e1be7972075208':'8b877881da228c22100d8b0ab5863f9e26a35a03659292c57d2e5ba66b55aaeb',
        'b43b064bd881b670100b54e514b36264168b68df5cc4cfc6c10f58a5d02648e0':'b35a96297ccca2d29805d29b1ad2d9a2b1fb8e341eea915fc73b0eeaa0d59d5d',
        '64fb23d631b975394a886c791ef2b137b0b56d3b9e58928cb0da00a7bb8adb53':'c1efffcc99eac8ff73d4c630a4eefa42c1ddb111945a92034ed3ad3711442130',
        'b5eab241718c3b7af07950365528cbafb3184bc9d28ddebaf23af7899a293cb4':'b35a96297ccca2d29805d29b1ad2d9a2b1fb8e341eea915fc73b0eeaa0d59d5d'
      });
      assert.equal(digest(body),reviewedDelegatedBodies[digest(source)],'delegated native script changed');
      // R0034 re-bind (issue 101): entry 3a93bfc9... -> dbc77c67...; R0034 changes only bundled real-sky modules
      // (first-paint script and native-sky bundle), not the native body (ae528330 unchanged) or the pinned block.
      // R0041 candidate re-bind (issue 143): entry c2c827c7... -> 73964824... -> 1cf18db5... -> 0b5e7038... -> 429c2f83... -> 4965456b... -> 8bcf3ecb... -> 675b182c... -> 88411488... (candidate; preview-clear route) (generated from the R0041 authored sources above).
      assert(Object.prototype.hasOwnProperty.call(reviewedDelegatedBodies,digest(source)),'delegated current generated entry changed');
      clampLine = clamps[0];
      eligibility = helper + '\n' + wrapper + '\n' + calls[0];
    } else if (source.includes('function lunarPresentation(')) {
      // PR43 moved the semantic owner into this unique production function.
      const functionStart=source.match(/^function lunarPresentation\([^)]*\)\{$/m)?.[0];
      assert(functionStart, 'unique production lunarPresentation signature required');
      eligibility = region(source, functionStart, '\n}') + '\n}';
      const call = source.match(/^  const \{mFrac,.*\}=lunarPresentation\(sm.altDeg\);$/m)?.[0];
      assert(call, 'actual atmosphere lunarPresentation call required');
      eligibility += '\n' + call;
    } else if (/^\s*const moonLightEligible\s*=/m.test(source)) {
      // The delivered inline atmosphere owns this clamp. Embedded helpers are separate scripts.
      const scripts = [...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
      const owners = scripts.filter(match => match[2].includes(qLine) && match[2].includes('function atmosphere(M){'));
      assert.equal(owners.length,1,'unique inline widget script owner required');
      const [_,attrs,body] = owners[0];
      assert.equal(attrs,"",'inline widget script role changed');
      assert.equal(digest(source),"ff728552442f4bcce7f213a089bf01d4cf70ea8d74040bdd3323768ca453beee",'delivered inline generated entry changed');
      assert.equal(digest(body),"67e279dfb1c4eefe34c0aa3179345f368b3711af37377a258839da4790f801a6",'delivered inline widget script changed');
      const clamps = [...body.matchAll(/^const clamp\s*=.*$/gm)].map(match => match[0]);
      assert.equal(clamps.length,1,'unique inline widget clamp required');
      assert.equal(digest(clamps[0]),"3996c2802e4d300d16f9cbffc98d15f9b14467f8d2068ae9d24ae8179e34fb8c",'inline widget clamp changed');
      clampLine = clamps[0];
      const starts = [...body.matchAll(/^  const mFrac=clamp\(moonSky.frac\)[,;]/gm)].map(match => match[0]);
      assert.equal(starts.length,1,'unique inline lunar eligibility start required');
      eligibility = region(body,starts[0],'\n  const moonLightReason');
      assert.equal(digest(eligibility),"6e3e72bf469a69dd98b50215ca207bccdec8ec2b53dc7156095222d319193782",'inline lunar eligibility changed');
    }
    const forced = (name, moonSky={frac:0.98,alt:20}, sm={altDeg:-18}, pbrFailed=false) => vm.runInNewContext(
      `${clampLine}\n${eligibility}\nlet sunHalo=0,sunDogs=0,sunPillar=0,antiCrep=0,moonParhelia=0,lunarHalo=0;\n${forceBlock}\n[sunHalo,sunDogs,sunPillar,antiCrep,moonParhelia,lunarHalo]`,
      // R0033: an unavailable presented surface is the predicate's false value (the old _pbrFailed=true).
      {DEBUGOPTIC:name, moonSky, sm, _pbrFailed:pbrFailed, moonSurfacePresentable:()=>!pbrFailed});
    for (const [index,name] of forceNames.entries()) {
      const flags = parsed(`${base}&simTime=12:30&debugOptic=${name}`); assert.equal(flags.DEBUGOPTIC,name);
      const expected = [0,0,0,0,0,0]; expected[index]=[0.95,0.95,0.9,0.8,0.9,0.95][index];
      const state = Array.from(forced(name)); assert.deepEqual(state,expected, `${name} exact actual force output`);
      selectedLedger.push({owner:'R001C',kind:'force',name,state,context:{moonSky:{frac:0.98,alt:20},sm:{altDeg:-18},_pbrFailed:false}});
    }
    if (eligibility) for (const name of ['paraselene','lunarhalo']) {
      for (const [reason,moonSky,sm,pbrFailed] of [
        ['near-new',{frac:0.01,alt:20},{altDeg:-18},false],
        ['phase cutoff',{frac:0.02,alt:20},{altDeg:-18},false],
        ['below-horizon',{frac:0.98,alt:-10},{altDeg:-18},false],
        ['daylight',{frac:0.98,alt:20},{altDeg:20},false],
        ['surface-unavailable',{frac:0.98,alt:20},{altDeg:-18},true]
      ]) {
        const state=Array.from(forced(name,moonSky,sm,pbrFailed));
        assert(state.every(x=>x===0),`${name} must preserve ${reason} ineligibility`);
        selectedLedger.push({owner:'R001C',kind:'force-boundary',name,reason,state,context:{moonSky,sm,_pbrFailed:pbrFailed}});
      }
    }
    assert.equal(parsed(`${base}&debugOptic=corona`).DEBUGOPTIC,'corona');
    assert(!forceNames.includes('corona'));
    const corona=Array.from(forced('corona')); assert(corona.every(x=>x===0),'unsupported corona has no forced output');
    selectedLedger.push({owner:'R001C',kind:'force-negative',name:'corona',state:corona});
    assert.throws(()=>assert.deepEqual([...claimedNames,'corona'],forceNames),'unsupported enum mutant must fail');
  });
  if (!historicalBaseline) {
    await check('source: actual appearance exports, saved precedence and private fix age', async () => {
      let stamp = 1788880200000;
      class FixtureDate extends Date { static now() { return stamp; } }
      const e = context({ Date: FixtureDate }), api = e.ctx.SalahConfig;
      assert.equal(api.normalize({}).appearance, 'glass');
      assert.equal(api.normalize({ appearance: 'legacy' }).appearance, 'glass');
      const evidence = api.browserLocationEvidence({ coords: { accuracy: 25 }, timestamp: stamp - 300000 });
      const cfg = api.normalize({ lat: 24.47, lon: 39.61, source: 'browser-geolocation', locationEvidence: evidence, appearance: 'contrast' });
      assert(api.saveLocal(cfg).ok); stamp += 86400000;
      const saved = api.loadLocal(); assert.equal(saved.locationEvidence.accuracyM, 25);
      assert.equal(saved.locationEvidence.acquiredAt, 1788879900000);
      assert(api.saveLocal({ ...saved, units: 'c' }).ok);
      assert.equal(api.loadLocal().locationEvidence.acquiredAt, 1788879900000);
      assert.equal(api.resolve('#local=1&appearance=glass').cfg.appearance, 'contrast');
      const portable = api.serialize(cfg, { explicitPrefs: ['appearance'] });
      assert.equal(api.normalize({ ...api.parseHash(portable).cfg, source: 'hash' }).locationEvidence.intent, 'fixed-site');
      for (const key of ['locationEvidence', 'accuracyM', 'acquiredAt', 'savedAt']) assert(!new URLSearchParams(portable).has(key));
      const appearanceMarkup = sources['builder.html'].match(/<select\b[^>]*\bid="appearance"[^>]*>([\s\S]*?)<\/select>/)?.[1];
      assert(appearanceMarkup, 'fixture applicability: actual appearance select required');
      assert.deepEqual([...appearanceMarkup.matchAll(/<option\b[^>]*\bvalue="([^"]+)"/g)].map(m => m[1]), ['glass', 'contrast']);
      const b = builder(); await settled(); b.element('appearance').value = 'glass';
      for (const mode of ['portable', 'local']) {
        vm.runInContext(`setMode('${mode}')`, b.ctx);
        const params = new URLSearchParams(vm.runInContext('hash()', b.ctx));
        assert.equal(params.get('appearance'), 'glass', `actual ${mode} builder explicitly carries default glass`);
        if (mode === 'local') { assert(!params.has('lat')); assert(params.has('method') && params.has('units')); }
      }
    });
    await check('source: default wall correction versus explicit anchored one-times preview', () => {
      const temporal = region(sources['index.html'], 'const _RAFNOW', '\nfunction simDate');
      for (const scale of [null, '1']) {
        let wall = 1788880200000, elapsed = 0;
        class FixtureDate extends Date { static now() { return wall; } }
        const q = new URLSearchParams(scale === null ? '' : 'timeScale=1');
        const read = vm.runInNewContext(`${temporal}\n({now:simNow,wall:FOLLOW_WALL_CLOCK,advancing:ADVANCING})`,
          { Date: FixtureDate, performance: { now: () => elapsed }, q, SIM: { time: null }, tz: 'UTC', Intl });
        assert.equal(read.now(), wall); assert.equal(read.wall, scale === null); assert.equal(read.advancing, scale !== null);
        wall += 3600000; elapsed += 1000;
        assert.equal(read.now(), scale === null ? wall : 1788880201000);
        wall -= 7200000; elapsed += 1000;
        assert.equal(read.now(), scale === null ? wall : 1788880202000);
      }
    });
    await check('source: actual model-live negative and admitted synthetic wet, expiry and outage', () => {
      const source = sources['index.html'];
      const number = source.match(/^function wxNumber.*$/m)?.[0];
      const same = source.match(/^function weatherTargetSame.*$/m)?.[0];
      assert(number && same, 'fixture applicability: actual weather primitives required');
      const functions = region(source, 'const _WX_PRESENT_TTL', '\nfunction weatherDecision');
      const api = vm.runInNewContext(`${region(source, 'function usableWeatherCoordinates', '\nfunction wxNumber')}\n${number}\n${same}\n${functions}\n({admit:admitWeatherFixture,reconcile:reconcileWeatherEvidence})`);
      const now = 1788880200000, target = { generation: 3, lat: 24.47, lon: 39.61, intent: 'fixed-site', source: 'hash' };
      const raw = { scope: 'simulation-fixture', provider: 'Synthetic QA', product: 'present/nearby contract', policy: 'synthetic-present-v1', target,
        measurementAt: now - 60000, retrievedAt: now, validFrom: now - 60000, validUntil: now + 60000, units: 'categorical',
        quality: { status: 'qualified', sampling: 'direct', operationalHealth: 'operational', localObservationAt: now - 60000 },
        footprint: { kind: 'point', coverage: 'target', lat: target.lat, lon: target.lon }, present: { state: 'wet', type: 'rain', lightning: 'not-observed' } };
      const admitted = api.admit(raw, target, now); assert(admitted.ok, admitted.reason);
      const model = { src: 'current', code: 0, precip: 0, currentIntervalSec: 900, currentValidAt: now, retrievedAt: now, trusted: true };
      const inputs = { target, model, modelCategory: 'clear', present: admitted.evidence };
      const live = api.reconcile({ ...inputs, lane: 'live' }, now);
      assert.equal(live.present.available, false); assert.equal(live.spatial.state, 'unavailable');
      assert.equal(live.horizon.arrival, null); assert(!live.permissions.rain && !live.permissions.snow && !live.permissions.lightning);
      const wet = api.reconcile({ ...inputs, lane: 'simulation-fixture' }, now);
      assert.equal(wet.current, 'supported-wet'); assert.equal(wet.disagreement, true); assert.equal(wet.permissions.rain, true);
      assert.equal(api.reconcile({ ...inputs, lane: 'simulation-fixture' }, raw.validUntil).permissions.rain, false);
      const outage = api.admit(null, target, now); assert.equal(outage.ok, false);
      assert.equal(api.reconcile({ ...inputs, present: null, presentRejection: outage.reason, lane: 'simulation-fixture' }, now).permissions.rain, false);
      // R0028: the documented preview policy (src/native/index.html weather decision site, R0024
      // current/preview split): a forecast thunder category is not a lightning detection; only an
      // explicitly synthetic (src:'sim', the &simWx= scene) model may preview invented strikes.
      const preview = api.reconcile({ ...inputs, model: { ...model, src: 'sim', precip: 5 }, modelCategory: 'thunder', lane: 'preview' }, now);
      assert.equal(preview.permissions.rain, true); assert.equal(preview.permissions.lightning, true);
      const currentPreview = api.reconcile({ ...inputs, model: { ...model, precip: 5 }, modelCategory: 'thunder', lane: 'preview' }, now);
      assert.equal(currentPreview.permissions.rain, true); assert.equal(currentPreview.permissions.lightning, false, 'current-model thunder previews no invented strike');
    });
  }
  if (!sourceOnly) {
    await check('docs: README privacy names actual recipients and trigger fields', () => {
      const privacy = region(sources['README.md'], '### Auto-detect, precise location & privacy', '\n---');
      for (const token of ['GeoJS', 'ipinfo.io', 'Nominatim', 'Zippopotam', 'BigDataCloud', 'Aladhan', 'Open-Meteo', 'RainViewer', 'Google Fonts', 'countrycodes', 'localityLanguage', 'Reset', 'retention']) assert(privacy.includes(token), `privacy missing ${token}`);
      assert(!sources['README.md'].includes('no tracking'), 'remove unsupported blanket claim');
      assert(!privacy.includes('stores nothing about you on any server'));
    });
    await check('docs: README privacy whole-document storage consistency', () => {
      const readme = sources['README.md'];
      assert(!/stores nothing about you|does no tracking|no tracking/i.test(readme), 'whole README retains an unsupported blanket privacy claim');
      assert(readme.includes("Saved configuration uses this browser's storage."), 'keep local-storage disclosure');
      assert(readme.includes('Provider retention or handling is not established by this widget-source description.'), 'keep provider-policy uncertainty');
      assert(readme.includes('salah_widget:config:v1') && readme.includes('does not erase prayer/weather caches or data held by external providers'), 'keep exact Reset scope');
    });
    await check('docs: builder privacy recipients, details link and host guidance', () => {
      const note = sources['builder.html'].match(/<p class="note"><strong>Self-configuring embeds &amp; privacy:<\/strong>[\s\S]*?<\/p>/)?.[0];
      assert(note, 'existing privacy paragraph');
      for (const token of ['GeoJS', 'ipinfo.io', 'Nominatim', 'Zippopotam', 'BigDataCloud', 'coordinates', 'allow="geolocation"', 'coarse', 'manual', 'Request details', '#auto-detect-precise-location--privacy']) assert(note.includes(token), `builder privacy missing ${token}`);
      assert(!note.includes('does no tracking'));
    });
    for (const name of docNames.filter(n => n !== 'README.md')) {
      const doc = sources[name];
      await check(`docs: ${name} no positive query-only diagnostic recipe`, () => {
        for (const [index, line] of doc.split('\n').entries()) {
          if (/\?(?:debugMotion|debugOptic|debugLayers|debugMoon|motion)=/.test(line)) assert(/query-only.*not read/.test(line) || /Query-only negative control:.*not read/.test(doc.split('\n').slice(Math.max(0,index-4),index).join(' ')), `${name}:${index + 1}: ${line.trim()}`);
        }
      });
      for (const [index, line] of doc.split('\n').entries()) {
        const recipes = [...line.matchAll(/`([^`]*(?:&debugMotion=1|&motion=full|&debugOptic=[a-z]+|&debugLayers=1|&debugMoon=1)[^`]*)`/g)].map(m => m[1]);
        if (/^index\.html[?#]/.test(line) && !/Query-only negative control:.*not read/.test(doc.split('\n').slice(Math.max(0,index-4),index).join(' '))) recipes.push(line.trim());
        for (const recipe of recipes) await check(`recipe: ${name}:${index + 1}: ${recipe}`, () => {
          const actual = parsed(recipe.startsWith('&') ? base + recipe : recipe);
          selectedLedger.push({owner:ownerOf(`recipe: ${name}`),kind:'literal',file:name,line:index+1,recipe,hash:actual.q.toString(),flags:{DEBUGMOTION:actual.DEBUGMOTION,MOTIONFULL:actual.MOTIONFULL,DEBUGOPTIC:actual.DEBUGOPTIC,DEBUGLAYERS:actual.DEBUGLAYERS,DEBUGMOON:actual.DEBUGMOON}});
          if (recipe.includes('debugMotion=1')) assert.equal(actual.DEBUGMOTION, true);
          if (recipe.includes('motion=full')) assert.equal(actual.MOTIONFULL, true);
          if (recipe.includes('debugLayers=1')) assert.equal(actual.DEBUGLAYERS, true);
          if (recipe.includes('debugMoon=1')) assert.equal(actual.DEBUGMOON, true);
          const optic = recipe.match(/debugOptic=([a-z]+)/)?.[1];
          if (optic) { assert.equal(actual.DEBUGOPTIC, optic); assert(forceNames.includes(optic), `unsupported force ${optic}`); }
        });
      }
    }
    await check('docs: DESIGN enum matches executed force branches', () => {
      const enumText = sources['DESIGN.md'].match(/`debugOptic=([a-z|]+)`/)?.[1]; assert(enumText, 'documented enum');
      assert.deepEqual(enumText.split('|'), forceNames);
      assert(!/Each can be forced|force each via/.test(sources['DESIGN.md']), 'no blanket force claim');
      for (const name of ['Corona', 'earthshine', 'refraction', 'crepuscular ray']) assert(sources['DESIGN.md'].includes(name), `physical-only explanation missing ${name}`);
      assert(sources['DESIGN.md'].includes('Flag activation alone does not prove visible motion or correct optical pixels.'));
      assert(sources['DESIGN.md'].includes('simTime without timeScale freezes the clock-driven scene.'));
    });
    await check('docs mutant: removing a disclosed provider is detected', () => {
      const privacy = region(sources['README.md'], '### Auto-detect, precise location & privacy', '\n---');
      assert(privacy.includes('Nominatim'), 'positive disclosure control must exist before mutation');
      assert.throws(() => assert(privacy.replaceAll('Nominatim', 'withheld').includes('Nominatim')));
    });
    if (!historicalBaseline) {
      await check('docs composed: useful model estimate without local observation or arrival', () => {
        mentions('README.md', ['Model estimate', '≈', 'local precipitation', 'nearby', 'arrival']);
        const weather = region(sources['DESIGN.md'], '### Weather truthfulness (critical)', '\n## Star');
        assert(!/observed\/nowcast|max\(Open-Meteo nowcast|INDEPENDENT observed-precip sensor/.test(weather), 'model/radar must not acquire observed authority');
        assert(/strong.*(?:rain|precipitation)|rain.*permission/i.test(weather));
      });
      await check('docs composed: current and forecast quantity windows retain unavailable metadata', () => {
        mentions('DESIGN.md', ['preceding-interval', 'preceding-hour', 'instantaneous', 'probability', 'unavailable']);
      });
      await check('docs composed: admitted synthetic lane and immediate withdrawal stay separate', () => {
        mentions('DESIGN.md', ['synthetic-present-v1', 'underlying', 'exclusive', 'outage', 'generation', 'trusted:true']);
        mentions('AGENTS.md', ['model estimate', 'synthetic']);
      });
      await check('docs composed: fix acquisition age and portable privacy survive saving', () => {
        mentions('README.md', ['acquisition', 'Saving settings does not renew', 'Portable', 'partition']);
        mentions('DESIGN.md', ['locationEvidence', 'accuracyM', 'acquiredAt', 'savedAt', 'fixed-site']);
        assert(!/precise GPS|stores nothing about you/.test(sources['README.md']), 'unsupported precision/privacy claim');
      });
      await check('docs composed: ordinary wall and explicit anchored one-times authorities', () => {
        mentions('DESIGN.md', ['Date.now()', 'backward', 'timeScale=1', 'anchored', 'Countdown unavailable']);
      });
      await check('docs composed: opaque calendar Earthshine versus atmospheric lunar eligibility', () => {
        mentions('DESIGN.md', ['Earthshine', 'near-new', 'stellar-background', 'cutout', 'PBR', 'lunarhalo']);
        mentions('OPTICS.md', ['moonLightEligible', 'Earthshine']);
      });
      await check('docs composed: cloud monotonic intervals, old wind, identity and suspension', () => {
        mentions('DESIGN.md', ['signed', 'monotonic', 'old wind', 'two seconds', 'Empty decks', 'explicit seek']);
        assert(!/stable identity[^\n]*location \+ day|direct `paintClouds\(t1\)`/.test(sources['DESIGN.md'] + sources['HANDOFF.md']));
      });
      await check('docs composed: neutral initial reveal and separate texture failure', () => {
        mentions('DESIGN.md', ['neutral', 'initial', 'matching stellar projection', 'decoded', 'unavailable']);
      });
      await check('docs composed: one selected provider calendar decision and complete-value access', () => {
        mentions('README.md', ['Sunset date update unavailable', 'Hijri date unavailable', 'footer', 'selected payload']);
        mentions('DESIGN.md', ['calendar convention unavailable', 'anomaly', 'Maghrib']);
      });
      await check('docs composed: default glass and opt-in contrast keep distinct gates', () => {
        mentions('README.md', ['Liquid glass', 'High contrast', 'appearance', 'saved']);
        mentions('DESIGN.md', ['appearance=glass', 'appearance=contrast', '4.5:1', 'white', 'does not']);
        const appearance = region(sources['DESIGN.md'], '- **Timetable appearance:**', '\n## Prayer-time');
        assert(appearance.includes('default glass does not claim that guarantee'), 'default glass must retain the explicit stress-gate limit');
      });
      await check('docs composed: actual smoke terminal contract and held qualification', () => {
        mentions('ARCHITECTURE.md', ['automatically', 'PASS', 'FAIL', 'INCOMPLETE', 'declared', 'missing']);
        // R0028 slice 2 retirement (provenance: docs commit 89b29c47, carried by bdc806f0, never merged):
        // the HANDOFF tokens 30/141/Apple Bash 3.2/PARTIAL/round-4/held recorded that side branch's
        // installer round-4 status, superseded on main by the R0013/R0015/R0016 FINAL certificates
        // (docs/state-contracts/CLOSURE_INDEX.md); not applicable to main. The ARCHITECTURE check stays.
        assert(!/\?run=1|manual Run button/.test(sources['ARCHITECTURE.md']), 'unimplemented smoke opt-in');
      });
      await check('docs composed: two legacy SIM comments describe synthetic preview amount', () => {
        const parameter = sources['index.html'].match(/^\s*precip:\s*q\.get\("simPrecip"\).*$/m)?.[0];
        const defaultComment = sources['index.html'].match(/^\s*\/\/ default a code-appropriate.*$/m)?.[0];
        assert(parameter && defaultComment, 'fixture applicability: exact existing SIM comments required');
        assert(!/observed precip/.test(parameter + defaultComment));
        assert(/synthetic preview/.test(parameter) && /synthetic preview/.test(defaultComment));
      });
    }
  }
  for (const result of results) console.log(JSON.stringify(result));
  const failed = results.filter(r => r.status === 'FAIL').length;
  console.log(JSON.stringify({ summary: { cases: results.length, passed: results.filter(r=>r.status==='PASS').length, reused:results.filter(r=>r.status==='REUSED').length, failed, scope: scope || (sourceOnly ? 'source-only' : 'source-and-docs'), sourceRef: ref || 'working tree', docsSource:docsRoot || (ref || root), selectedLedger, browser: 'NOT_RUN', network: 'intercepted, no transmission' }, fixtureSha256: crypto.createHash('sha256').update(fs.readFileSync(__filename)).digest('hex'), sha256: Object.fromEntries(Object.entries(sources).map(([name, text]) => [name, crypto.createHash('sha256').update(text).digest('hex')])) }));
  process.exitCode = failed ? 1 : 0;
})().catch(error => { console.error(error.stack); process.exitCode = 2; });
