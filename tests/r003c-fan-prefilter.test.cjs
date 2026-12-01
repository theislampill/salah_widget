'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { prepareEntry } = require('./r003c-fan-cascade.cjs');
const { equivalents } = require('./r003c-fan-equivalents.cjs');
const { authored, atmoInline, fanInline, fanNode, atmoTag, generatedVariants, changedValues, replaceOnce } =
  require('./r003c-fan-mutation-inputs.cjs');

const read = name => fs.readFileSync(path.join(__dirname, '..', name));
const entries = ['index.html', 'offline.html'];
const sheet = read('real-sky/native-sky.css').toString();
const manifest = JSON.parse(read('GENERATED.json')).files;
const inputs = entries.map(entry => {
  const baseline = prepareEntry(entry, read(entry), sheet, {
    entrySha256: manifest[entry].sha256, sheetSha256: manifest['real-sky/native-sky.css'].sha256
  });
  return { baseline, entry, html: baseline.fixture, sheet };
});

function needsEngine(result) {
  assert.equal(result.status, 'NEEDS-ENGINE');
  assert.equal(result.presentation, 'UNMEASURED');
  assert.ok(result.facts.every(fact => ['ESTABLISHED', 'NEEDS-ENGINE'].includes(fact.status)));
}
function deferChanges(mutate) {
  for (const { entry, html } of inputs) {
    const changed = mutate(html);
    assert.notEqual(changed, html, 'control must change the ' + entry + ' fixture');
    needsEngine(prepareEntry(entry, changed, sheet));
  }
}

test('generated entries and sheet have their inventoried byte identities and recognized head bindings', () => {
  for (const { baseline, entry } of inputs) {
    needsEngine(baseline);
    assert.deepEqual(baseline.facts.map(({ name, status }) => [name, status]), [
      ['entrySha256', 'ESTABLISHED'], ['sheetSha256', 'ESTABLISHED'], ['generatedSheetBinding', 'ESTABLISHED']
    ], entry);
    assert.equal(baseline.facts[0].actual, manifest[entry].sha256);
    assert.equal(baseline.facts[1].actual, manifest['real-sky/native-sky.css'].sha256);
  }
});

test('an exact byte mismatch fails its own pin and leaves the presentation unmeasured', () => {
  const { entry, html } = inputs[0];
  const pins = Object.fromEntries(prepareEntry(entry, html, sheet).facts.slice(0, 2)
    .map(({ name, actual }) => [name, actual]));
  for (const [changedHtml, changedSheet, name] of [[html + '\n', sheet, 'entrySha256'], [html, sheet + '\n', 'sheetSha256']]) {
    const result = prepareEntry(entry, changedHtml, changedSheet, pins);
    assert.equal(result.status, 'FAIL');
    assert.equal(result.presentation, 'UNMEASURED');
    const mismatches = result.facts.filter(fact => fact.status === 'FAIL');
    assert.deepEqual(mismatches.map(fact => fact.name), [name]);
    assert.equal(mismatches[0].expected, pins[name]);
    assert.notEqual(mismatches[0].actual, pins[name]);
  }
});

test('alternate generated sheet bindings and unfamiliar HTML defer without a semantic verdict', () => {
  const { entry, html } = inputs[0];
  const variants = [
    html.replace('href="real-sky/native-sky.css"', 'href="./real-sky/native-sky.css"'),
    html.replace('</body>', '<article title="&copy;">Content</article></body>'),
    html.replace('</head>', '<template><style>div{display:block}</style></template></head>')
  ];
  for (const changed of variants) {
    assert.notEqual(changed, html);
    const result = prepareEntry(entry, changed, sheet);
    needsEngine(result);
    assert.equal(result.facts.find(fact => fact.name === 'generatedSheetBinding').status, 'NEEDS-ENGINE');
  }
});

for (const control of equivalents) {
  test('equivalent fixture requires engine observation on both entries: ' + control.name, () => {
    for (const input of inputs) {
      const changed = control.apply(input);
      assert.ok(changed.html !== input.html || changed.sheet !== input.sheet);
      needsEngine(prepareEntry(input.entry, changed.html, changed.sheet));
    }
  });
}

for (const [property, value] of Object.entries(changedValues)) {
  test('eleven ' + property + ' controls on both entries require engine observation', () => {
    const variants = generatedVariants(property, value);
    assert.equal(variants.length, 11);
    for (const mutate of variants) deferChanges(mutate);
  });
}

for (const [name, css] of Object.entries({
  'fan writing mode': '.atmo .anticrep{writing-mode:vertical-rl}',
  'card logical border': '.c{border-inline:40px solid red}',
  'card opacity': '.c{opacity:0}',
  'atmosphere display': '.atmo{display:none}',
  'body filter': 'body{filter:opacity(0)}',
  'root visibility': 'html{visibility:hidden}',
  'ancestor transform': '.c{transform:translateX(300vw)}',
  'ancestor clip': '.c{clip-path:inset(100%)}',
  'offscreen inset': '.atmo{inset-inline-start:300vw}',
  'custom inherited size': '.c{--changed:1px}.atmo .anticrep{width:var(--changed)}',
  'root state selector': 'html.webfonts .atmo .anticrep{display:block!important}',
  'conditional cascade layer': '@layer variant{@media print{.atmo .anticrep{display:block!important}}}',
  'transition shorthand': '.atmo .anticrep{transition:linear 4s opacity}',
  'logical sizing': '.atmo .anticrep{min-block-size:200vh}'
})) {
  test('unmeasured governed input on both entries: ' + name, () => deferChanges(authored(css)));
}

test('changed mask lanes, stylesheet activation and live markup require engine resolution', () => {
  const mask = 'radial-gradient(circle,#000 6%,rgba(0,0,0,.4) 30%,transparent 60%)';
  const link = '<link rel="stylesheet" href="extra.css">';
  for (const mutate of [
    html => replaceOnce(html, '-webkit-mask-image:' + mask + ';', ''),
    html => replaceOnce(html, ' mask-image:' + mask + '}', '}'),
    html => replaceOnce(html, ' mask-image:' + mask + '}', ' mask-image:none}'),
    html => replaceOnce(html, '<head>', '<head>' + link),
    html => replaceOnce(html, fanNode, '<template>' + fanNode + '</template>'),
    html => replaceOnce(replaceOnce(html, fanNode, ''), atmoTag, fanNode + atmoTag),
    fanInline('d&#105;splay&colon;block!important'),
    atmoInline('--anticrep&colon;.2')
  ]) deferChanges(mutate);
});
