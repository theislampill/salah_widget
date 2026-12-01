'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

function section(text, start, end) {
  const from = text.indexOf(start);
  assert.notEqual(from, -1, `Missing ${start}`);
  const to = text.indexOf(end, from + start.length);
  assert.notEqual(to, -1, `Missing ${end} after ${start}`);
  return text.slice(from, to).replace(/\s+/g, ' ');
}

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
