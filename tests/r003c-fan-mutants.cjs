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
const scalar = ['published --anticrep',...opacity];
const horizontal = ['fan center x'];
const publishedX = ['resolved x comes from card publication', 'published --antix', ...horizontal];
const translation = ['centering transform must be translation only', 'horizontal centering translation',
  'vertical centering translation'];
const fontDisplay = ['explicit class: B computed display'];
const maskWitnesses = property => ['computed ' + property, 'computed -webkit-' + property];
const propertySeed = (id,property,value,target = 'fan',stage = property === 'display' ? 'hidden' : 'exposed') =>
  ({kind:'property',id,property,value,target,stage});
const namedRule = (id,rule,property,value,target) => authored(rule,propertySeed(id,property,value,target));
const controls = [
  ['online-inert-sheet', 'index.html', replace(link, '<template>' + link + '</template>'), sheetBinding],
  ['offline-inert-sheet', 'offline.html', (html, sheet) =>
    replaceOnce(html, inlineSheet(sheet), '<template>' + inlineSheet(sheet) + '</template>'), sheetBinding, true],
  ['online-print-sheet', 'index.html', replace(link, link.replace('>', ' media="print">')), ['generated sheet active on screen']],
  ['online-repointed-sheet', 'index.html', replace(link, link.replace('native-sky.css', 'other.css')), ['generated sheet binding']],
  ['linked-or-inlined-print-hide', 'both', { sheet: replace(hide, '@media print{' + hide + '}') }, ['active generated hide group']],
  ['later-important-show', 'both', {sheet:replace(hide,hide + '.atmo .anticrep{display:block!important;--r003c-seed:later-important-show}'),seed:propertySeed('later-important-show','display','block')}, display],
  ['removed-hide', 'both', { sheet: replace(hide, noFan) }, ['active generated hide group']],
  ['invalid-sibling-selector', 'both', { sheet: replace(hide, hide.replace('.atmo .airglow', '.atmo .22halo')) }, ['active generated hide group']],
  ['inert-fan', 'both', replace(fanNode, '<template>' + fanNode + '</template>'), structure],
  ['fan-outside-atmosphere', 'both', html => replaceOnce(replaceOnce(html, fanNode, ''), atmoTag, fanNode + atmoTag), structure],
  ...['<head>', '<body>'].map(tag => ['additional-sheet-' + tag.slice(1, -1), 'both', replace(tag, tag + stylesheet),
    ['stylesheet inventory']]),
  ['more-specific-display', 'both', namedRule('more-specific-display','.c .atmo .anticrep{display:block!important}','display','block'), display],
  ['escaped-display', 'both', namedRule('escaped-display','.c .atmo .anticrep{d\\69splay:block!important}','display','block'), display],
  ['typed-display', 'both', namedRule('typed-display','.atmo div.anticrep{display:grid!important}','display','grid'), display],
  ...['display:block!important', 'display&#58;block!important', '&#x64;isplay:block!important',
    '&#x64;isplay&colon;block&excl;important', 'd\\69splay:block!important'].map((value, i) =>
    ['inline-show-' + (i + 1), 'both', fanInline(value,propertySeed('inline-show-' + (i+1),'display','block')),display]),
  ['apex-118', 'both', namedRule('apex-118','.atmo .anticrep{top:118%}','top','118%'), ['fan center y']],
  ['width-600', 'both', namedRule('width-600','.atmo .anticrep{width:600px}','width','600px'), ['used fan width']],
  ['shadowed-x', 'both', namedRule('shadowed-x','.c .atmo{--antix:93%!important}','--antix','93%','atmo'), publishedX],
  ['shadowed-scalar', 'both', namedRule('shadowed-scalar','.atmo .anticrep{--anticrep:1}','--anticrep','1'), scalar],
  ['mask-shorthand-reset', 'both', namedRule('mask-shorthand-reset','.atmo .anticrep{mask:none}','mask','none'), maskWitnesses('mask-image')],
  ...['1', '0.37', 'var(--anticrep,0);opacity:.25'].map((value, i) =>
    ['constant-opacity-' + (i + 1), 'both', namedRule('constant-opacity-' + (i+1),'.atmo .anticrep{opacity:' + value + '}','opacity',['1','.37','.25'][i]), opacity]),
  ...['-webkit-mask-image', 'mask-image'].flatMap(lane => {
    const prefix = lane.startsWith('-') ? '\n  ' : '\n          ';
    return ['', lane + ':none'].map((change, i) =>
      [lane + '-lane-' + i, 'both', replace(prefix + lane + ':' + mask, prefix + change),
        [i === 0 ? 'authored compatibility lane ' + lane : 'authored mask lane ' + lane]]);
  }),
  ['font-class-show', 'both', namedRule('font-class-show','html.webfonts .atmo .anticrep{display:block!important}','display','block'), fontDisplay],
  ['font-attribute-show', 'both', namedRule('font-attribute-show','html[class~="webfonts"] .atmo .anticrep{display:block!important}','display','block'), fontDisplay],
  ['logical-width-collapse', 'both', namedRule('logical-width-collapse','.atmo .anticrep{max-inline-size:0}','max-inline-size','0'), ['computed max-inline-size', 'used fan width']],
  ['removed-centering-transform','both',namedRule('removed-centering-transform',
    '.atmo .anticrep{transform:none}','transform','none'),['fan center x','fan center y',...translation]],
  ['hide-priority-removed','both',{sheet:replace(hide,hide.replace('!important',''))},['generated hide declaration priority']],
  ['wrapped-card-opacity','both',Object.assign(html => replaceOnce(replaceOnce(html,'<body>',
    '<body><div style="opacity:0;--r003c-seed:wrapped-card-opacity">'),'</body>','</div></body>'),
    {seed:propertySeed('wrapped-card-opacity','opacity','0','ancestor-1')}),['ancestor-1 opacity']],
  ['card-shadow-removed','both',namedRule('card-shadow-removed','.c{box-shadow:none!important}',
    'box-shadow','none','card'),['card box-shadow']],
  ['root-language-changed','both',Object.assign(replace('<html lang="en">','<html lang="fr">'),
    {seed:{kind:'root-language',value:'fr'}}),['root language']],
  ...[
    ['body-opacity','body','opacity','0',['body opacity']],
    ['body-visibility','body','visibility','hidden',['body visibility']],
    ['atmo-content-visibility','.c .atmo','content-visibility','hidden',['atmo content-visibility']],
    ['card-zero-width','.c','width','0px',['card width','atmosphere padding width']],
    ['card-zero-scale','.c','transform','scale(0)',['card width','card height']],
    ['card-offscreen','.c','transform','translateX(100vw)',['card viewport x','clipped fan intersects viewport']],
    ['body-writing-mode','body','writing-mode','vertical-rl',['fan center x','fan center y','card viewport x','body writing-mode']],
    ['atmo-logical-border','.c .atmo','border-inline-start','10px solid red',
      ['atmosphere padding width','fan center x','atmo border-inline-start-width']]
  ].map(([id,selector,property,value,expected]) => [id,'both',
    namedRule(id,selector + '{' + property + ':' + value + '!important}',property,value,
      selector === 'body' ? 'body' : selector === '.c' ? 'card' : 'atmo'),expected])

];

const digest = text => createHash('sha256').update(text).digest('hex');
const repairControlNames = Object.freeze(['family---anticrep-5','family---antix-5',
  'card-shadow-removed','root-language-changed']);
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
  const selected = ['--mutants', '--named-mutants', '--generated-mutants', '--repair-controls'].filter(flag => args.has(flag));
  assert.ok(selected.length <= 1, 'cannot combine ' + selected.join(' and '));
}

function seedFor(name,change) {
  if (change.seed) return change.seed;
  const lane = /^(.*mask-image)-lane-([01])$/.exec(name);
  if (lane) return {kind:'lane',property:lane[1],present:lane[2] === '1',value:'none'};
  const kind = {
    'online-inert-sheet':'unbound','offline-inert-sheet':'unbound','online-print-sheet':'inactive',
    'online-repointed-sheet':'unbound','linked-or-inlined-print-hide':'hide-absent','removed-hide':'hide-absent',
    'invalid-sibling-selector':'hide-absent','hide-priority-removed':'hide-priority','inert-fan':'fan-absent',
    'fan-outside-atmosphere':'fan-outside','additional-sheet-head':'extra-sheet','additional-sheet-body':'extra-sheet'
  }[name];
  assert.ok(kind,'mutation requires an explicit realisation proof: ' + name);
  return {kind};
}
// A property seed needs a changed removal counterfactual. Structural/removal
// seeds prove the intended absent node, binding or lane directly instead.
function propertyProofTerms(seed,proof) {
  if (!proof) return ['phase proof present'];
  const terms = {
    'seed id':proof.id === seed.id,
    'property':proof.property === seed.property,
    'target':proof.target === (seed.target ?? 'fan'),
    'stage':proof.stage === (seed.stage ?? 'exposed'),
    'specified value':proof.specified === seed.value,
    'engine support':proof.supported === true,
    'unique marker':proof.markerFound === true,
    'raw values observed':[proof.actual,proof.requested,proof.withoutSeed].every(value => typeof value === 'string')
  };
  if (seed.property === '--anticrep' || seed.property === '--antix') {
    const consumer = proof.consumer;
    const opacity = seed.property === '--anticrep';
    terms['consumer descriptor'] = consumer?.name === (opacity ? 'opacity' : 'center-x') &&
      consumer.target === 'fan' && consumer.unit === (opacity ? 'number' : 'css-px');
    terms['finite consumer values'] = !!consumer &&
      [consumer.actual,consumer.requested,consumer.withoutSeed].every(Number.isFinite);
    terms['consumer matches requested'] = !!consumer && consumer.actual === consumer.requested;
    terms['consumer removal changes value'] = !!consumer && consumer.actual !== consumer.withoutSeed;
  } else {
    terms['computed value present'] = typeof proof.actual === 'string' && proof.actual !== '';
    terms['computed value matches requested'] = proof.actual === proof.requested;
    terms['removal changes computed value'] = proof.actual !== proof.withoutSeed;
  }
  return Object.entries(terms).filter(([,passed]) => !passed).map(([name]) => name);
}
function realisation(seed,reading,entry) {
  assert.equal(reading?.settled,true,'only a settled sample can establish realisation');
  assert.ok(Array.isArray(reading.mismatches),'realisation requires a measured sample');
  const observations = reading.results ?? [];
  let witnesses = [],attempts;
  if (seed.kind === 'property') {
    attempts = observations.map(row => ({phase:row.phase,proof:row.realisation ?? null,
      failedTerms:propertyProofTerms(seed,row.realisation)}));
    witnesses = attempts.filter(row => !row.failedTerms.length).map(row => ({phase:row.phase,...row.proof}));
  } else if (seed.kind === 'root-language') {
    witnesses = observations.filter(row => row.calibration?.language?.canonical === seed.value)
      .map(row => ({phase:row.phase,stage:'hidden',target:'root',language:row.calibration.language}));
  } else if (seed.kind === 'fan-absent' && reading.structure?.fan === 0 ||
      seed.kind === 'fan-outside' && reading.structure?.fan === 1 && reading.structure.nested === 0) {
    witnesses = [{stage:'structure',target:'fan',structure:reading.structure}];
  } else {
    witnesses = observations.map(row => ({phase:row.phase,stage:'hidden',target:seed.kind === 'lane' ? 'fan' : 'document',
      binding:row.binding,lane:row.lanes?.[seed.property]})).filter(row => {
      if (seed.kind === 'lane') return row.lane?.present === seed.present && (!seed.present || row.lane.value === seed.value);
      if (seed.kind === 'unbound') return row.binding?.bound === false;
      if (seed.kind === 'inactive') return row.binding?.bound === true && row.binding.active === false;
      if (seed.kind === 'hide-absent') return row.binding?.active === true && row.binding.hideMatched === false;
      if (seed.kind === 'hide-priority') return row.binding?.hideMatched === true && row.binding.hideImportant === false;
      if (seed.kind === 'extra-sheet') return row.binding?.inventory === (entry === 'offline.html' ? 2 : 3);
      return false;
    });
  }
  return witnesses.length ? {status:'REALISED',seed,witnesses,attempts} : {status:'UNCONSTRUCTED',seed,attempts,
    reason:'the intended declaration did not win, or the intended structural change was not observed'};
}
function requireIdentity(reading,expected) {
  assert.equal(reading?.settled,true,'only a settled sample can carry an identity');
  for (const key of ['entrySha256','sheetSha256']) {
    assert.equal(reading.identity?.[key],expected[key],'observed ' + key + ' must match the requested subject');
  }
}
async function campaign({args,root,scratch,site,entries,generated,measure}) {
  assertCompatibleSelectors(args);
  assert.deepEqual([...entries].sort(),['index.html','offline.html'],'mutation campaign requires both canonical entries');
  const variants = [];
  if (!args.has('--generated-mutants')) variants.push(...controls);
  if (!args.has('--named-mutants')) {
    for (const [property,value] of Object.entries(changedValues)) {
      variants.push(...generatedVariants(property,value).map((mutate,index) =>
        ['family-' + property + '-' + (index+1),'both',mutate,expectedProperty(property)]));
    }
  }
  if (args.has('--repair-controls')) {
    const selected = variants.filter(([name]) => repairControlNames.includes(name));
    assert.equal(selected.length,repairControlNames.length,'every named native repair control is present');
    variants.splice(0,variants.length,...selected);
  }
  const targets = variants.reduce((count,[,target]) => count + (target === 'both' ? 2 : 1),0);
  assert.ok(targets > 0,'mutation campaign requires a nonempty target population');
  const directory = path.join(scratch,'mutant');
  fs.mkdirSync(path.join(directory,'real-sky'),{recursive:true});
  const sheet = fs.readFileSync(path.join(root,generated),'utf8');
  const base = Object.fromEntries(entries.map(entry => [entry,fs.readFileSync(path.join(root,entry),'utf8')]));
  let detected = 0,survived = 0,unmeasured = 0,unconstructed = 0;
  site.use(directory);
  try {
    for (const [name,target,change,expected,needsInertSheet] of variants) {
      for (const entry of entries.filter(entry => target === 'both' || target === entry)) {
        let identity,seed,mutated,mutatedSheet;
        try {
          const original = base[entry];
          mutatedSheet = change.sheet?.(sheet) ?? sheet;
          mutated = change.sheet ? entry === 'offline.html' ? replaceOnce(original,sheet,mutatedSheet) : original : change(original,sheet);
          assert.ok(mutated !== original || mutatedSheet !== sheet,name + ' changes the served subject');
          seed = seedFor(name,change);
        } catch (error) {
          unconstructed++;
          console.log('R003C mutation ' + JSON.stringify({name,entry,result:'UNCONSTRUCTED',error:error.message}));
          continue;
        }
        try {
          fs.writeFileSync(path.join(directory,generated),mutatedSheet);
          fs.writeFileSync(path.join(directory,entry),mutated);
          identity = {entrySha256:digest(mutated),sheetSha256:digest(mutatedSheet)};
          const reading = await measure(entry,needsInertSheet ? sheet : undefined,{identity,generatedCss:mutatedSheet,seed});
          requireIdentity(reading,identity);
          const proof = realisation(seed,reading,entry);
          if (proof.status !== 'REALISED') {
            unconstructed++;
            console.log('R003C mutation ' + JSON.stringify({name,entry,...identity,result:'UNCONSTRUCTED',realisation:proof,failures:reading.failures}));
            continue;
          }
          const witness = reading.mismatches.find(({phase,label,stage,target}) =>
            proof.witnesses.some(proof => proof.phase === phase && proof.stage === stage && (proof.target === target ||
              seed.kind === 'property' && seed.target === 'atmo' && seed.property === '--antix' &&
              target === 'fan' && label === 'fan center x')) &&
            (expected.includes(label) || expected.includes(phase + ': ' + label)));
          if (witness) detected++;else survived++;
          console.log('R003C mutation ' + JSON.stringify({name,entry,...identity,realisation:proof,
            result:witness ? 'DETECTED' : 'SURVIVED',witness,failures:reading.failures}));
        } catch (error) {
          unmeasured++;
          console.log('R003C mutation ' + JSON.stringify({name,entry,...identity,result:'UNMEASURED',error:error.message}));
        }
      }
    }
  } finally { site.use(undefined); }
  assert.equal(detected + survived + unconstructed + unmeasured,targets,'mutation entry totals reconcile with selected targets');
  return {controls:variants.length,targets,detected,survived,unmeasured,unconstructed};
}
async function equivalenceCampaign({root,scratch,site,entries,generated,measure}) {
  const {equivalents} = require('./r003c-fan-equivalents.cjs');
  const directory = path.join(scratch,'equivalent');
  fs.mkdirSync(path.join(directory,'real-sky'),{recursive:true});
  const sheet = fs.readFileSync(path.join(root,generated),'utf8');
  const base = Object.fromEntries(entries.map(entry => [entry,fs.readFileSync(path.join(root,entry),'utf8')]));
  let passed = 0,failed = 0,unmeasured = 0;
  const samples = equivalents.length * entries.length * 2;
  site.use(directory);
  try {
    for (const variant of equivalents) for (const entry of entries) {
      let identity,subject,constructionError;
      try {
        subject = variant.apply({entry,html:base[entry],sheet});
        assert.ok(subject.html !== base[entry] || subject.sheet !== sheet,'equivalent must change served bytes');
        fs.writeFileSync(path.join(directory,entry),subject.html);
        fs.writeFileSync(path.join(directory,generated),subject.sheet);
        identity = {entrySha256:digest(subject.html),sheetSha256:digest(subject.sheet)};
      } catch (error) { constructionError = error; }
      for (const forced of [false,true]) {
        try {
          if (constructionError) throw constructionError;
          const reading = await measure(entry,forced,{identity,generatedCss:subject.sheet});
          requireIdentity(reading,identity);
          assert.equal(reading.results?.length,3,'equivalence requires all three font phases');
          assert.ok(Array.isArray(reading.mismatches) && Array.isArray(reading.failures),'equivalence requires observations');
          const result = reading.failures.length ? 'FAIL' : 'PASS';
          if (result === 'FAIL') failed++;else passed++;
          console.log('R003C equivalent ' + JSON.stringify({name:variant.name,entry,forced,...identity,result,failures:reading.failures}));
        } catch (error) {
          unmeasured++;
          console.log('R003C equivalent ' + JSON.stringify({name:variant.name,entry,forced,...identity,result:'UNMEASURED',error:error.message}));
        }
      }
    }
  } finally { site.use(undefined); }
  assert.equal(passed + failed + unmeasured,samples,'equivalence sample totals reconcile');
  return {variants:equivalents.length,targets:equivalents.length * entries.length,samples,passed,failed,unmeasured};
}
module.exports = {assertCompatibleSelectors,campaign,equivalenceCampaign,realisation,requireIdentity,controls,expectedProperty,propertyProofTerms,repairControlNames};
