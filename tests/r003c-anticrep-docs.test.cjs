'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { checkScenario, prepareEntry, verifyEntry } = require('./r003c-fan-cascade.cjs');
const { replaceOnce, fanNode, atmoTag, style, authored, fanInline, atmoInline, changedValues, cssEscape, generatedVariants } =
  require('./r003c-fan-mutation-inputs.cjs');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

function section(text, start, end) {
  const from = text.indexOf(start);
  assert.notEqual(from, -1, `Missing ${start}`);
  const to = text.indexOf(end, from + start.length);
  assert.notEqual(to, -1, `Missing ${end} after ${start}`);
  return text.slice(from, to).replace(/\s+/g, ' ');
}

const entries = ['index.html', 'offline.html'];
const emitted = read('real-sky/native-sky.css');
let fixture;
function fixtures() {
  return fixture ??= entries.map(name => prepareEntry(name, read(name), emitted));
}

const lf = source => source.replace(/\r\n/g, '\n');
const alterEmitted = (name, html, changed) => name === 'offline.html' ?
  replaceOnce(lf(html), lf(emitted), lf(changed)) : html;

function rejectBoth(mutate, error, { sheet = emitted, scenario } = {}) {
  for (const [index, { fixture: html }] of fixtures().entries()) {
    const name = entries[index];
    const changed = sheet === emitted ? html : alterEmitted(name, html, sheet);
    const input = mutate(changed, name);
    assert.ok(input !== html || sheet !== emitted, name + ' control must alter input');
    assert.throws(() => checkScenario(prepareEntry(name, input, sheet), scenario), error, name);
  }
}

test('Disposition B binds the emitted fan hide to both current entries', () => {
  for (const entry of fixtures()) verifyEntry(entry);
});

test('Round 3 escaped important display is outside the offline pre-filter', () => {
  rejectBoth(authored('.c .atmo .anticrep{d\\69splay:block!important}'), /pre-filter.*escaped.*display/);
});

test('the offline fan pre-filter fails closed on Round 4 CSS', () => {
  for (const selector of ['html.webfonts', 'html[class~="webfonts"]', 'html[data-next]', ':root.webfonts',
    'html:is(.future)', ':root:not([class])', '[data-next]']) {
    rejectBoth(authored(selector + ' .atmo .anticrep{display:block!important}'), /pre-filter.*root/);
  }
  for (const property of ['min-width', 'max-height', 'inline-size', 'block-size', 'max-inline-size', 'min-block-size']) {
    rejectBoth(authored('.atmo .anticrep{' + property + ':0}'), /pre-filter.*sizing/);
  }
  rejectBoth(authored('.atmo .anticrep{transform:translate(-50\\%,-50%)}'), /pre-filter.*escaped/);
  rejectBoth(authored('@media print{.atmo .anticrep{opacity:1}}'), /pre-filter.*at-rule/);
  rejectBoth(authored('@media print{.atmo .anticrep{color:red}}'), /pre-filter.*at-rule/);
});

test('each entry rejects an uninspected stylesheet link before crediting the fan hide', () => {
  const link = '<link rel="stylesheet" href="review-fan-override.css">';
  for (const tag of ['<head>', '<body>']) {
    rejectBoth(html => replaceOnce(html, tag, tag + link), /stylesheet link inventory/);
  }
});

test('the grouped hide rejects a leading digit in a sibling class', () => {
  const sheet = replaceOnce(emitted, '.atmo .airglow,.atmo .aurora', '.atmo .22halo,.atmo .aurora');
  rejectBoth(html => html, /CSS selector/, { sheet });
});

test('display rules for an unrelated class may use attribute selectors', () => {
  fixtures().forEach(({ fixture: html }, index) =>
    checkScenario(prepareEntry(entries[index], style('.real-sky-status[hidden]{display:none}')(html), emitted)));
});

test('an entry stylesheet cannot override the fan hide with more specificity', () => {
  rejectBoth(authored('.c .atmo .anticrep{display:block!important}'), /fan display/);
});

test('the fan element cannot carry an inline display override', () => {
  rejectBoth(fanInline('display:block!important'), /fan display/);
});

test('both entries reject an HTML-encoded inline fan override', () => {
  for (const declaration of ['display&#58;block!important', '&#x64;isplay:block!important',
    '&#x64;isplay&colon;block&excl;important']) {
    rejectBoth(fanInline(declaration), /fan display/);
  }
});

test('the final generated hide must remain active and win declaration order on screen', () => {
  const hide = '.atmo .airglow,.atmo .aurora,.atmo .scatter,.atmo .belt,.atmo .anticrep,.atmo>.sun{display:none!important}';
  for (const [replacement, reason] of [['@media print{' + hide + '}', /pre-filter.*at-rule/],
    [hide + '.atmo .anticrep{display:block!important}', /fan display/],
    [hide.replace('.atmo .anticrep,', ''), /fan display/]]) {
    rejectBoth(html => html, reason, { sheet: replaceOnce(emitted, hide, replacement) });
  }
  const [online, offline] = fixtures().map(entry => entry.fixture);
  const link = '<link rel="stylesheet" href="real-sky/native-sky.css">';
  for (const inactive of ['<template>' + link + '</template>', link.replace('>', ' media="print">'),
    link.replace('native-sky.css', 'other.css')]) {
    assert.throws(() => prepareEntry(entries[0], replaceOnce(online, link, inactive), emitted),
      /stylesheet (?:link inventory|activation)/);
  }
  assert.throws(() => prepareEntry(entries[1], offline.replace(hide, hide.replace('.atmo .anticrep,', '')), emitted),
    /emitted stylesheet/);
});

test('the geometry check rejects mask resets, either missing alias and constant opacity', () => {
  const mask = 'radial-gradient(circle,#000 6%,rgba(0,0,0,.4) 30%,transparent 60%)';
  for (const property of ['mask-image', '-webkit-mask-image']) {
    for (const change of ['', property + ':none']) {
      const indentation = property.startsWith('-') ? '  ' : '          ';
      const mutant = html => replaceOnce(html, '\n' + indentation + property + ':' + mask, '\n' + indentation + change);
      rejectBoth(mutant, /fan mask-image/, { scenario: { maskMode: property.startsWith('-') ? 'prefixed' : 'standard' } });
    }
  }
  rejectBoth(html => replaceOnce(html, 'mask-image:' + mask + '}', 'mask-image:' + mask + ';mask:none}'), /fan mask-image/);
  for (const value of ['1', '0.37', 'var(--anticrep,0);opacity:.25']) {
    rejectBoth(html => replaceOnce(html, 'opacity:var(--anticrep,0);', 'opacity:' + value + ';'), /fan opacity/);
  }
  rejectBoth(html => replaceOnce(html, 'opacity:var(--anticrep,0);', '--anticrep:1;opacity:var(--anticrep,0);'), /fan --anticrep/);
  for (const [property, value] of [['top', '118%'], ['width', '600px']]) {
    const override = authored('.atmo .anticrep{' + property + ':' + value + '}');
    rejectBoth(override, new RegExp('fan ' + property));
    rejectBoth(html => override(html.replace('top:122%;width:560px;', 'top:122.0%;width:560.0px;')),
      new RegExp('fan ' + property));
  }
});

for (const [property, value] of Object.entries(changedValues)) {
  test('both entries reject eleven cascade overrides of ' + property, () => {
    const variants = generatedVariants(property, value);
    assert.equal(variants.length, 11);
    // A scoped pre-filter refusal or the intended property failure is required.
    const canonical = property.replace(/^-webkit-/, '').replace(/^mask$/, 'mask-image')
      .replace(/^background$/, 'background-image').replace(/^transition$/, 'transition-property');
    const message = 'fan ' + canonical;
    for (const mutate of variants) {
      rejectBoth(mutate, error => error instanceof assert.AssertionError &&
        (error.message.split('\n', 1)[0] === message || error.message.startsWith(message + ' ') ||
          error.message === 'offline fan pre-filter cannot govern escaped tokens: ' + property));
    }
  });
}

test('the published custom inputs cannot be shadowed along the live fan ancestry', () => {
  for (const [name, value] of [['--anticrep', '1'], ['--antix', '75%']]) {
    const error = new RegExp('fan ' + name + ' inherited publication');
    for (const target of ['.c', '.atmo', 'body', 'html']) {
      rejectBoth(authored(target + '{' + name + ':' + value + '}'), error);
    }
    for (const declaration of [name + ':' + value, name + '&colon;' + value]) {
      rejectBoth(atmoInline(declaration), error, { scenario: { publication: '.64' } });
    }
    rejectBoth(atmoInline(cssEscape('-') + name.slice(1) + ':' + value), /pre-filter.*escaped/,
      { scenario: { publication: '.64' } });
  }
});

test('equivalent encoded and shorthand winners preserve both entries, and escapes require an engine', () => {
  const mask = 'radial-gradient(circle,#000 6%,rgba(0,0,0,.4) 30%,transparent 60%)';
  for (const [index, { fixture: html }] of fixtures().entries()) {
    const encoded = fanInline('d&#105;splay&colon;block;top:122.0%;visibility:inherit');
    const changed = encoded(authored('.c .atmo .anticrep{OPACITY:VAR(--anticrep,0.0);mask:' + mask + '}')(html));
    verifyEntry(prepareEntry(entries[index], changed, emitted));
    const escaped = encoded(authored('.c .atmo .\\61 nticrep{OPAC\\49 TY:VAR(--anticrep,0.0);mask:' + mask + '}')(html));
    assert.throws(() => verifyEntry(prepareEntry(entries[index], escaped, emitted)), /pre-filter.*escaped/);
  }
});

test('population command inputs do not reclassify registered modules or exclusions', () => {
  const {commands, modules, exclusions} = JSON.parse(read('tests/regression-population.json'));
  const declared = new Set([...modules, ...exclusions].map(({path}) => path));
  const commandInputs = new Set(commands.flatMap(({inputs = []}) => inputs));
  const overlaps = [...commandInputs].filter(file => declared.has(file)).sort();
  assert.deepEqual(overlaps, [], 'the registered census rejects overlapping command inputs and module/exclusion paths');
});

test('the S3 layer-cover link locates the admitted-weather or preset branch', () => {
  const contract = read('docs/state-contracts/R003C-S3.md');
  const link = contract.match(/\[layer covers\]\(\.\.\/\.\.\/src\/native\/index\.html#L(\d+)\)/);
  assert.ok(link, 'identify the layer-cover source link');
  const lines = read('src/native/index.html').split('\n');
  const line = Number(link[1]) - 1;
  assert.match(lines[line], /if\(current && current\.cloudLow!=null\).*clMid=.*clHigh=/);
  assert.match(lines[line + 1], /else \{ const sp=/);
});

test('fan markup inside a template cannot supply the live fan', () => {
  rejectBoth(html => replaceOnce(html, fanNode, '<template>' + fanNode + '</template>'), /one active native fan div/);
});

test('an active fan outside the card atmosphere cannot supply the live fan', () => {
  rejectBoth(html => replaceOnce(replaceOnce(html, fanNode, ''), atmoTag, fanNode + atmoTag),
    /live card atmosphere/);
});

function assertNoVisibleFanClaim(text) {
  assert.doesNotMatch(text,
    /\b(?:fan|element|(?:anticrepuscular )?rays) (?:is|are|becomes?|can be|will be) (?:now |also )?(?:visible|shown|displayed|rendered)\b/i);
}

test('OPTICS describes the hidden fan as computed and forceable without shipping its presentation', () => {
  const text = read('OPTICS.md');
  const shipping = section(text, '**What ships.**', '**Families:**');
  assert.match(shipping, /The anticrepuscular element is computed and published but hidden in both generated entries/);
  assertNoVisibleFanClaim(shipping);
  const diagnostic = section(text, '## Diagnostic recipes', 'Real-time motion diagnostic:');
  assert.match(diagnostic,
    /Append `&debugOptic=anticrep` to force the computed scalar\. Both generated entries continue to hide the fan\./);
  assertNoVisibleFanClaim(diagnostic);
  const optics = section(text, '### Anticrepuscular rays', '### 22° sun halo');
  assert.match(optics, /computed[\s\S]*hidden/i);
  assert.match(optics, /forces the hidden value/);
  assert.match(optics, /`\.atmo \.anticrep` in both generated entries/);
  assert.doesNotMatch(optics, /\bproduction\b|\*\*Shipped:\*\*|\*\*Verdict:\*\* keep/i);
  assertNoVisibleFanClaim(optics);
});

test('DESIGN distinguishes forcing the hidden value from showing the fan', () => {
  const design = read('DESIGN.md');
  const force = section(design, '- `debugOptic=halo|', '\n- ');
  const approximation = section(design, '- **Anticrepuscular rays:', '- **Sky-stage approximations');
  assert.match(force, /anticrep` forces the hidden value/);
  assert.match(approximation, /hides the element in `index\.html` and `offline\.html`/);
  assert.doesNotMatch(approximation, /\b(?:visible|shown|shipped) in production\b/i);
  assertNoVisibleFanClaim(force);
  assertNoVisibleFanClaim(approximation);
});
