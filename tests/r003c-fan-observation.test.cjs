'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { ancestorElements, assertBoundMaskRules, browserChecks, isolateMaskLane, measuredStyle, observationChecks, requireSheetProvenance } = require('./r003c-fan-observation.cjs');

const marker = '--probe';
const project = (css, lane, accepts = () => true) => isolateMaskLane(css, lane, marker, accepts);

// These are source-projection tests. Selector matching, CSS validity,
// cascade selection, computed styles and geometry require a native engine.
test('each projection retains its original namespace and both shorthand and longhand spellings', () => {
  const sheet = '.a{-webkit-mask:url(a);mask:url(b);-webkit-mask-image:url(c);mask-image:url(d)}';
  assert.equal(project(sheet, 'mask-image'),
    '.a{;mask:url(b);--probe:present;;mask-image:url(d);--probe:present}');
  assert.equal(project(sheet, '-webkit-mask-image'),
    '.a{-webkit-mask:url(a);--probe:present;;-webkit-mask-image:url(c);--probe:present;}');
});

test('projection preserves selector lists, rule conditions, source order and value bytes', () => {
  const sheet = '@supports(mask-image:none){@media all{.a,:is(.b,.c){background-image:none;' +
    'MaSk-\\69 mage/**/:radial-gradient(circle,#000000 6%,rgba(0,0,0,1) 60%) !IMPORTANT}}}';
  const seen = [];
  const projected = project(sheet, 'mask-image', (source, name) => { seen.push({ source,name }); return true; });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].name, 'mask-image');
  assert.equal(projected, sheet.replace('!IMPORTANT}', '!IMPORTANT;--probe:present}'));
});

test('source projection ignores declarations inside strings, comments, functions and custom value blocks', () => {
  const sheet = '.a{content:";mask-image:b";--arbitrary:{ mask-image: b; };background:url("mask-image:b;");' +
    '/* mask-image:c */ color:red}.b[data-a="mask-image:b"]{color:blue}';
  assert.equal(project(sheet, 'mask-image'), null);
});

test('only the engine validation callback authorizes the presence marker', () => {
  const source = 'mask-image:example-invalid;mask-image:var(--mask)';
  const seen = [];
  assert.equal(project(source, 'mask-image', (value, name) => {
    seen.push([value,name]);
    return value.endsWith('var(--mask)');
  }), source + ';--probe:present');
  assert.deepEqual(seen, [['mask-image:example-invalid','mask-image'],['mask-image:var(--mask)','mask-image']]);
});

test('browser protocol can serialize the observer and its declaration projection together', () => {
  const rebuilt = Function('return (' + browserChecks.toString() + ')')();
  assert.equal(rebuilt.name, 'browserChecks');
  assert.throws(() => rebuilt({}), /document is not defined/);
});

test('ancestor inventory traverses every intervening wrapper through the document root in layout order', () => {
  const root = { parentElement: null };
  const body = { parentElement: root };
  const outer = { parentElement: body };
  const inner = { parentElement: outer };
  const card = { parentElement: inner };
  const atmo = { parentElement: card };
  const fan = { parentElement: atmo };
  const elements = ancestorElements(fan, { atmo, card, body, root });
  assert.deepEqual(Object.keys(elements), ['fan', 'atmo', 'card', 'ancestor-1', 'ancestor-2', 'body', 'root']);
  assert.deepEqual(Object.values(elements), [fan, atmo, card, inner, outer, body, root]);
  assert.throws(() => ancestorElements(fan, { atmo, card, body, root: {} }), /ended before the document/);
});

test('active imports and adopted sheets withhold source provenance before scoring', () => {
  const media = mediaText => ({ mediaText });
  const run = (adopted, cssRules) => requireSheetProvenance(adopted, [{ cssRules }],
    query => query === 'all', condition => condition === '(display: block)', 3);
  const sheet = { disabled: false, media: media('all') };
  const imported = { type: 3, media: media('all'), href: 'local.css', supportsText: '(display: block)' };
  assert.throws(() => run([sheet], []), /active document.adoptedStyleSheets/);
  assert.throws(() => run([], [imported]), /active @import.*local.css/);
  assert.doesNotThrow(() => run([{ ...sheet, disabled: true }, { ...sheet, media: media('print') }],
    [{ ...imported, media: media('print') }, { ...imported, supportsText: '(discarded)' }, { type: 1 }]));
});

test('a CSSOM-only mask cannot acquire provenance from an ordinary mask-free style element', () => {
  const other = { cssText: '.a{color:blue}', style: { getPropertyValue: () => '' } };
  const masked = { cssText: '.a{mask-image:none}', style: { getPropertyValue: name => name === 'mask-image' ? 'none' : '' } };
  assert.doesNotThrow(() => assertBoundMaskRules([other, masked], [other, masked]));
  assert.throws(() => assertBoundMaskRules([other, masked], [other]), /live CSSOM mask rule/);
  assert.throws(() => assertBoundMaskRules([{ cssText: '@media all{...}', cssRules: [masked] }], []), /live CSSOM mask rule/);
});

test('snapshot reads governed compound properties omitted from the engine enumeration', () => {
  const readable = { 'background-position': '50% 0%', 'background-repeat': 'no-repeat',
    'mask-position': '3px 4px', '-webkit-mask-position': '3px 4px' };
  const resolved = {
    *[Symbol.iterator]() { yield 'background-position-x'; yield 'background-position-y'; },
    getPropertyValue(name) { return readable[name] || ''; }
  };
  const actual = measuredStyle(resolved);
  for (const [name, value] of Object.entries(readable)) assert.equal(actual[name], value);
});

test('an identical computed-property label retains its own stage and actual target', () => {
  const records = [];
  const hidden = observationChecks(records, 'hidden');
  const exposed = observationChecks(records, 'exposed');
  hidden.equals('none', 'blur(5px)', 'computed filter');
  exposed.equals('blur(5px)', 'blur(5px)', 'computed filter');
  exposed.near(0, 325, 'card width', .05, 'card');
  exposed.mismatch('ancestor-1 participating ancestor box', 'empty', 'ancestor-1');
  assert.deepEqual(records.map(({ stage, target, label }) => [stage, target, label]), [
    ['hidden', 'fan', 'computed filter'], ['exposed', 'card', 'card width'],
    ['exposed', 'ancestor-1', 'ancestor-1 participating ancestor box']
  ]);
});
