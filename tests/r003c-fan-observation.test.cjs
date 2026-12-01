'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { ancestorElements, assertBoundMaskRules, browserChecks, isolateMaskLane, measuredStyle, observationChecks, requireSheetProvenance,
  independentReference, applyReferenceCalibration, rootLanguage } = require('./r003c-fan-observation.cjs');
const { realisation } = require('./r003c-fan-mutants.cjs');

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

function customProof(property, overrides = {}) {
  const scalar = property === '--anticrep';
  return { id:'commented-seed',property,target:'fan',stage:'exposed',specified:scalar ? '1' : '75%',
    actual:scalar ? '1/**/' : '75%/**/',requested:scalar ? '1' : '75%',withoutSeed:scalar ? '0.64' : '24.6%',
    supported:true,markerFound:true,markerCount:1,consumer:{name:scalar ? 'opacity' : 'center-x',target:'fan',
      unit:scalar ? 'number' : 'css-px',actual:scalar ? 1 : 242.25,requested:scalar ? 1 : 242.25,
      withoutSeed:scalar ? .64 : 79.453125},...overrides };
}
function proofReading(...proofs) {
  return {settled:true,mismatches:[],results:proofs.map((realisation,index) =>
    ({phase:index ? 'explicit class' : 'before loader',realisation}))};
}
for (const property of ['--anticrep','--antix']) for (const entry of ['index.html','offline.html']) {
  test('comment-wrapped ' + property + ' proof uses its engine consumer on ' + entry, () => {
    const proof = customProof(property);
    const seed = {kind:'property',id:proof.id,property,value:proof.specified,target:'fan',stage:'exposed'};
    const result = realisation(seed,proofReading(proof),entry);
    assert.equal(result.status,'REALISED');
    assert.equal(result.witnesses[0].actual,proof.actual,'retain comment-preserving raw tokens');
    assert.deepEqual(result.witnesses[0].consumer,proof.consumer);
  });
}

test('consumer effects cannot bypass source identity, support, marker or removal gates', () => {
  const initial = customProof('--anticrep');
  const seed = {kind:'property',id:initial.id,property:initial.property,value:initial.specified};
  for (const [overrides,term] of [
    [{markerFound:false},'unique marker'],
    [{supported:false},'engine support'],
    [{consumer:{...initial.consumer,actual:.64}},'consumer matches requested'],
    [{consumer:{...initial.consumer,withoutSeed:1}},'consumer removal changes value'],
    [{consumer:undefined},'consumer descriptor'],
    [{consumer:{...initial.consumer,target:'atmo'}},'consumer descriptor'],
    [{consumer:{...initial.consumer,actual:NaN}},'finite consumer values']
  ]) {
    const proof = {...initial,...overrides};
    const result = realisation(seed,proofReading(proof),'index.html');
    assert.equal(result.status,'UNCONSTRUCTED',term);
    assert.ok(result.attempts[0].failedTerms.includes(term),JSON.stringify(result));
    assert.deepEqual(result.attempts[0].proof,proof,'retain each rejected proof');
  }
});

test('all rejected font-phase proofs report their exact failed terms', () => {
  const proof = customProof('--antix');
  const seed = {kind:'property',id:proof.id,property:proof.property,value:proof.specified};
  const first = {...proof,markerFound:false};
  const second = {...proof,consumer:{...proof.consumer,requested:0}};
  const result = realisation(seed,proofReading(first,second),'offline.html');
  assert.equal(result.status,'UNCONSTRUCTED');
  assert.deepEqual(result.attempts.map(({phase}) => phase),['before loader','explicit class']);
  assert.ok(result.attempts[0].failedTerms.includes('unique marker'));
  assert.ok(result.attempts[1].failedTerms.includes('consumer matches requested'));
  assert.deepEqual(result.attempts[1].proof.consumer,second.consumer);
});

function referenceDocument({rejectShadow = false} = {}) {
  const events = [];
  const declaration = () => {
    const values = new Map(),priorities = new Map();
    return {setProperty(name,value,priority) {events.push(['write',name,value,priority]);values.set(name,value);priorities.set(name,priority);},
      getPropertyValue:name => values.get(name) || '',getPropertyPriority:name => priorities.get(name) || '',
      get cssText() {return [...values].map(([name,value]) => name+':'+value).join(';');},set cssText(value) {events.push(['cssText',value]);}};
  };
  const root = {lang:'',style:declaration()};
  const probe = {style:declaration()};
  const child = {documentElement:root,body:{append(element) {assert.equal(element,probe);}},createElement(tag) {
    assert.equal(tag,'div');return probe;
  }};
  const frame = {style:declaration(),setAttribute() {},contentDocument:child,
    contentWindow:{getComputedStyle(element) {return {getPropertyValue(name) {
      if (name === '-webkit-locale') return element === root ? root.lang : 'en';
      if (name.endsWith('box-shadow')) return rejectShadow ? 'none' : 'rgba(0, 0, 0, 0.533) 0px 18px 50px 0px';
      return '';
    }};}},remove() {events.push(['remove']);}};
  const document = {createElement(tag) {assert.equal(tag,'iframe');return frame;},body:{append(element) {
    assert.equal(element,frame);events.push(['append']);}}};
  return {document,events,root,probe};
}

test('independent shadow and language references never reset their declared values with all', () => {
  const fixture = referenceDocument();
  const calibration = independentReference(fixture.document,() => fixture.events.push(['unchanged']));
  assert.equal(calibration.shadow.computed,'rgba(0, 0, 0, 0.533) 0px 18px 50px 0px');
  assert.equal(calibration.locale.computed,'en');
  assert.equal(fixture.root.lang,'en');
  assert.ok(fixture.events.some(([event,name]) => event==='write' && name==='box-shadow'));
  assert.ok(!fixture.events.some(([event,name]) => event==='write' && name==='all'));
  assert.equal(fixture.events.at(-1)[0],'remove');
});

test('an invalid independent shadow reference withholds evidence and always removes its frame', () => {
  const fixture = referenceDocument({rejectShadow:true});
  assert.throws(() => independentReference(fixture.document,() => {}),error =>
    /reference calibration/.test(error.message) && /box-shadow/.test(error.message) && /none/.test(error.message));
  assert.equal(fixture.events.at(-1)[0],'remove');
});

test('calibration replaces only its independently measured fields and leaves unknown inputs comparable', () => {
  const fixture = referenceDocument();
  const calibration = independentReference(fixture.document,() => {});
  const original = {'box-shadow':'none','-webkit-locale':'auto',opacity:'1','future-paint-input':'default'};
  const card = applyReferenceCalibration('card',{...original},calibration);
  assert.equal(card['box-shadow'],calibration.shadow.computed);
  assert.equal(card['future-paint-input'],'default');
  const root = applyReferenceCalibration('root',{...original},calibration);
  assert.equal(root['-webkit-locale'],'en');
  assert.equal(root.opacity,'1');
});

test('the root language contract accepts canonical English spelling and detects another language', () => {
  assert.equal(rootLanguage('en'),'en');
  assert.equal(rootLanguage('EN'),'en');
  assert.equal(rootLanguage('fr'),'fr');
  assert.equal(rootLanguage('not a language'),null);
});
