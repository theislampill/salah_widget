'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { replaceOnce, fanNode, atmoTag, authored, fanInline, changedValues, generatedVariants } =
  require('./r003c-fan-mutation-inputs.cjs');

const replace = (from, to) => html => replaceOnce(html, from, to);
const link = '<link rel="stylesheet" href="real-sky/native-sky.css">';
const inlineSheet = sheet => '<style>' + sheet + '</style>';
const hide = '.atmo .airglow,.atmo .aurora,.atmo .scatter,.atmo .belt,.atmo .anticrep,.atmo>.sun{display:none!important}';
const mask = 'radial-gradient(circle,#000 6%,rgba(0,0,0,.4) 30%,transparent 60%)';
const noFan = hide.replace('.atmo .anticrep,', '');
const stylesheet = '<link rel="stylesheet" href="review-fan-override.css">';
const controls = [
  ['online-inert-sheet', 'index.html', replace(link, '<template>' + link + '</template>'), /sheet|display/],
  ['offline-inert-sheet', 'offline.html', (html, sheet) =>
    replaceOnce(html, inlineSheet(sheet), '<template>' + inlineSheet(sheet) + '</template>'),
    /generated sheet (?:binding|active on screen)|active generated hide group/, true],
  ['online-print-sheet', 'index.html', replace(link, link.replace('>', ' media="print">')), /sheet|display/],
  ['online-repointed-sheet', 'index.html', replace(link, link.replace('native-sky.css', 'other.css')), /sheet|display/],
  ['linked-or-inlined-print-hide', 'both', { sheet: replace(hide, '@media print{' + hide + '}') }, /hide|display/],
  ['later-important-show', 'both', { sheet: replace(hide, hide + '.atmo .anticrep{display:block!important}') }, /display/],
  ['removed-hide', 'both', { sheet: replace(hide, noFan) }, /hide|display/],
  ['invalid-sibling-selector', 'both', { sheet: replace(hide, hide.replace('.atmo .airglow', '.atmo .22halo')) }, /hide|display/],
  ['inert-fan', 'both', replace(fanNode, '<template>' + fanNode + '</template>'), /active native fan/],
  ['fan-outside-atmosphere', 'both', html => replaceOnce(replaceOnce(html, fanNode, ''), atmoTag, fanNode + atmoTag), /active native fan/],
  ...['<head>', '<body>'].map(tag => ['additional-sheet-' + tag.slice(1, -1), 'both', replace(tag, tag + stylesheet),
    /inventory|display/]),
  ['more-specific-display', 'both', authored('.c .atmo .anticrep{display:block!important}'), /display/],
  ['escaped-display', 'both', authored('.c .atmo .anticrep{d\\69splay:block!important}'), /display/],
  ['typed-display', 'both', authored('.atmo div.anticrep{display:grid!important}'), /display/],
  ...['display:block!important', 'display&#58;block!important', '&#x64;isplay:block!important',
    '&#x64;isplay&colon;block&excl;important', 'd\\69splay:block!important'].map((value, i) =>
    ['inline-show-' + (i + 1), 'both', fanInline(value), /display/]),
  ['apex-118', 'both', authored('.atmo .anticrep{top:118%}'), /center y|cutoff/],
  ['width-600', 'both', authored('.atmo .anticrep{width:600px}'), /width|centering/],
  ['shadowed-x', 'both', authored('.c .atmo{--antix:93%!important}'), /resolved x|center x/],
  ['shadowed-scalar', 'both', authored('.atmo .anticrep{--anticrep:1}'), /scalar|opacity/],
  ['mask-shorthand-reset', 'both', authored('.atmo .anticrep{mask:none}'), /mask/],
  ...['1', '0.37', 'var(--anticrep,0);opacity:.25'].map((value, i) =>
    ['constant-opacity-' + (i + 1), 'both', replace('opacity:var(--anticrep,0);', 'opacity:' + value + ';'), /opacity/]),
  ...['-webkit-mask-image', 'mask-image'].flatMap(lane => {
    const prefix = lane.startsWith('-') ? '\n  ' : '\n          ';
    return ['', lane + ':none'].map((change, i) =>
      [lane + '-lane-' + i, 'both', replace(prefix + lane + ':' + mask, prefix + change), /mask/]);
  }),
  ['font-class-show', 'both', authored('html.webfonts .atmo .anticrep{display:block!important}'), /explicit class: B computed display/],
  ['font-attribute-show', 'both', authored('html[class~="webfonts"] .atmo .anticrep{display:block!important}'), /explicit class: B computed display/],
  ['logical-width-collapse', 'both', authored('.atmo .anticrep{max-inline-size:0}'), /max-inline-size|width/],
  ['invalid-percent-translation', 'both', replace('top:122%;width:560px;height:560px;transform:translate(-50%,-50%)',
    'top:122%;width:560px;height:560px;transform:translate(-50\\%,-50%)'), /centering translation|center [xy]/]
];

const digest = text => createHash('sha256').update(text).digest('hex');
const expectedProperty = property => {
  if (property === '--anticrep') return /scalar|opacity/;
  if (property === '--antix' || property === 'left') return /resolved x|center x/;
  if (property === 'top') return /center y|cutoff/;
  if (property === 'transform') return /centering translation|center [xy]/;
  if (property.startsWith('mask') || property.startsWith('-webkit-mask')) return /mask/;
  if (property.startsWith('background')) return /background/;
  if (property.startsWith('transition')) return /transition/;
  return new RegExp(property);
};

function assertCompatibleSelectors(args) {
  assert.ok(!args.has('--named-mutants') || !args.has('--generated-mutants'),
    'cannot combine --named-mutants and --generated-mutants');
}

async function campaign({ args, root, scratch, site, entries, generated, measure }) {
  assertCompatibleSelectors(args);
  assert.deepEqual([...entries].sort(), ['index.html', 'offline.html'], 'mutation campaign requires both canonical entries');
  const variants = [];
  if (!args.has('--generated-mutants')) variants.push(...controls);
  if (!args.has('--named-mutants')) {
    for (const [property, value] of Object.entries(changedValues)) {
      variants.push(...generatedVariants(property, value).map((mutate, index) =>
        ['family-' + property + '-' + (index + 1), 'both', mutate, expectedProperty(property)]));
    }
  }
  const targets = variants.reduce((count, [, target]) => count + (target === 'both' ? 2 : 1), 0);
  assert.ok(targets > 0, 'mutation campaign requires a nonempty target population');
  const directory = path.join(scratch, 'mutant');
  fs.mkdirSync(path.join(directory, 'real-sky'), { recursive: true });
  const sheet = fs.readFileSync(path.join(root, generated), 'utf8');
  const base = Object.fromEntries(entries.map(entry => [entry, fs.readFileSync(path.join(root, entry), 'utf8')]));
  site.use(directory);
  let detected = 0;
  let survived = 0;
  let unmeasured = 0;
  try {
    for (const [name, target, change, expected, needsInertSheet] of variants) {
      const mutatedSheet = change.sheet?.(sheet) ?? sheet;
      fs.writeFileSync(path.join(directory, generated), mutatedSheet);
      for (const entry of entries.filter(entry => target === 'both' || target === entry)) {
        const original = base[entry];
        const mutated = change.sheet ? entry === 'offline.html' ? replaceOnce(original, sheet, mutatedSheet) : original :
          change(original, sheet);
        assert.ok(mutated !== original || mutatedSheet !== sheet, name + ' changes the served subject');
        fs.writeFileSync(path.join(directory, entry), mutated);
        const identity = { entrySha256: digest(mutated), sheetSha256: digest(mutatedSheet) };
        try {
          const reading = await measure(entry, needsInertSheet ? sheet : undefined);
          const witness = reading.failures.find(failure => expected.test(failure));
          if (witness) detected++;
          else survived++;
          console.log('R003C mutation ' + JSON.stringify({ name, entry, ...identity, result: witness ? 'DETECTED' : 'SURVIVED',
            witness, failures: reading.failures }));
        } catch (error) {
          unmeasured++;
          console.log('R003C mutation ' + JSON.stringify({ name, entry, ...identity, result: 'UNMEASURED', error: error.message }));
        }
      }
    }
  } finally {
    site.use(undefined);
  }
  assert.equal(detected + survived + unmeasured, targets, 'mutation entry totals reconcile with selected targets');
  return { controls: variants.length, targets, detected, survived, unmeasured };
}

module.exports = { assertCompatibleSelectors, campaign };
