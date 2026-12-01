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
const display = ['B computed display'];
const sheetBinding = ['generated sheet binding', 'generated sheet active on screen', 'active generated hide group'];
const structure = ['one active native fan in its card atmosphere'];
const opacity = ['computed opacity', 'A1 computed opacity'];
const scalar = ['resolved scalar comes from card publication', 'published --anticrep'];
const horizontal = ['fan center x'];
const publishedX = ['resolved x comes from card publication', 'published --antix', ...horizontal];
const translation = ['centering transform must be translation only', 'horizontal centering translation',
  'vertical centering translation'];
const fontDisplay = ['explicit class: B computed display'];
const maskWitnesses = property => ['computed ' + property, 'computed -webkit-' + property];
const controls = [
  ['online-inert-sheet', 'index.html', replace(link, '<template>' + link + '</template>'), sheetBinding],
  ['offline-inert-sheet', 'offline.html', (html, sheet) =>
    replaceOnce(html, inlineSheet(sheet), '<template>' + inlineSheet(sheet) + '</template>'), sheetBinding, true],
  ['online-print-sheet', 'index.html', replace(link, link.replace('>', ' media="print">')), ['generated sheet active on screen']],
  ['online-repointed-sheet', 'index.html', replace(link, link.replace('native-sky.css', 'other.css')), ['generated sheet binding']],
  ['linked-or-inlined-print-hide', 'both', { sheet: replace(hide, '@media print{' + hide + '}') }, ['active generated hide group']],
  ['later-important-show', 'both', { sheet: replace(hide, hide + '.atmo .anticrep{display:block!important}') }, display],
  ['removed-hide', 'both', { sheet: replace(hide, noFan) }, ['active generated hide group']],
  ['invalid-sibling-selector', 'both', { sheet: replace(hide, hide.replace('.atmo .airglow', '.atmo .22halo')) }, ['active generated hide group']],
  ['inert-fan', 'both', replace(fanNode, '<template>' + fanNode + '</template>'), structure],
  ['fan-outside-atmosphere', 'both', html => replaceOnce(replaceOnce(html, fanNode, ''), atmoTag, fanNode + atmoTag), structure],
  ...['<head>', '<body>'].map(tag => ['additional-sheet-' + tag.slice(1, -1), 'both', replace(tag, tag + stylesheet),
    ['stylesheet inventory']]),
  ['more-specific-display', 'both', authored('.c .atmo .anticrep{display:block!important}'), display],
  ['escaped-display', 'both', authored('.c .atmo .anticrep{d\\69splay:block!important}'), display],
  ['typed-display', 'both', authored('.atmo div.anticrep{display:grid!important}'), display],
  ...['display:block!important', 'display&#58;block!important', '&#x64;isplay:block!important',
    '&#x64;isplay&colon;block&excl;important', 'd\\69splay:block!important'].map((value, i) =>
    ['inline-show-' + (i + 1), 'both', fanInline(value), display]),
  ['apex-118', 'both', authored('.atmo .anticrep{top:118%}'), ['fan center y']],
  ['width-600', 'both', authored('.atmo .anticrep{width:600px}'), ['used fan width']],
  ['shadowed-x', 'both', authored('.c .atmo{--antix:93%!important}'), publishedX],
  ['shadowed-scalar', 'both', authored('.atmo .anticrep{--anticrep:1}'), scalar],
  ['mask-shorthand-reset', 'both', authored('.atmo .anticrep{mask:none}'), maskWitnesses('mask-image')],
  ...['1', '0.37', 'var(--anticrep,0);opacity:.25'].map((value, i) =>
    ['constant-opacity-' + (i + 1), 'both', replace('opacity:var(--anticrep,0);', 'opacity:' + value + ';'), opacity]),
  ...['-webkit-mask-image', 'mask-image'].flatMap(lane => {
    const prefix = lane.startsWith('-') ? '\n  ' : '\n          ';
    return ['', lane + ':none'].map((change, i) =>
      [lane + '-lane-' + i, 'both', replace(prefix + lane + ':' + mask, prefix + change),
        [i === 0 ? 'authored compatibility lane ' + lane : 'authored mask lane ' + lane]]);
  }),
  ['font-class-show', 'both', authored('html.webfonts .atmo .anticrep{display:block!important}'), fontDisplay],
  ['font-attribute-show', 'both', authored('html[class~="webfonts"] .atmo .anticrep{display:block!important}'), fontDisplay],
  ['logical-width-collapse', 'both', authored('.atmo .anticrep{max-inline-size:0}'), ['computed max-inline-size', 'used fan width']],
  ['invalid-percent-translation', 'both', replace('top:122%;width:560px;height:560px;transform:translate(-50%,-50%)',
    'top:122%;width:560px;height:560px;transform:translate(-50\\%,-50%)'), translation]
];

const digest = text => createHash('sha256').update(text).digest('hex');
// Longhands use the exact computed-property label. Shorthands, aliases and
// layout inputs can use only the checks that directly observe their effects.
const derivedChecks = {
  display, opacity, '--anticrep': scalar, '--antix': publishedX,
  left: horizontal, top: ['fan center y'], width: ['used fan width'], height: ['used fan height'],
  transform: translation,
  background: ['computed background-image'], transition: ['computed transition-property'],
  mask: maskWitnesses('mask-image')
};
function expectedProperty(property) {
  const standard = property.replace(/^-webkit-(?=mask)/, '');
  return derivedChecks[standard] ?? (standard.startsWith('mask-') && standard !== 'mask-mode'
    ? maskWitnesses(standard) : ['computed ' + standard]);
}

function assertCompatibleSelectors(args) {
  const selected = ['--mutants', '--named-mutants', '--generated-mutants'].filter(flag => args.has(flag));
  assert.ok(selected.length <= 1, 'cannot combine ' + selected.join(' and '));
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
      for (const entry of entries.filter(entry => target === 'both' || target === entry)) {
        let identity;
        try {
          const original = base[entry];
          const mutatedSheet = change.sheet?.(sheet) ?? sheet;
          const mutated = change.sheet ? entry === 'offline.html' ? replaceOnce(original, sheet, mutatedSheet) : original :
            change(original, sheet);
          assert.ok(mutated !== original || mutatedSheet !== sheet, name + ' changes the served subject');
          fs.writeFileSync(path.join(directory, generated), mutatedSheet);
          fs.writeFileSync(path.join(directory, entry), mutated);
          identity = { entrySha256: digest(mutated), sheetSha256: digest(mutatedSheet) };
          const reading = await measure(entry, needsInertSheet ? sheet : undefined);
          const witness = reading.mismatches.find(({ phase, label }) =>
            expected.includes(label) || expected.includes(phase + ': ' + label));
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
