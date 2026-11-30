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

function headChildren(entry, html) {
  const match = html.match(/^<!doctype html>\s*<html\b[^>]*>\s*<head>([\s\S]*?)<\/head>/i);
  assert.ok(match, entry + ' is missing its explicit head');
  const head = match[1];
  // Consume the generated head's metadata and raw-text elements contiguously.
  // A nested or inert container is outside this builder's head grammar.
  const children = [];
  const token = /\s+|<!--[\s\S]*?-->|<(?:meta|link)\b[^>]*>|<(title|style|script)\b[^>]*>[\s\S]*?<\/\1\s*>/iy;
  let end = 0;
  for (let match; (match = token.exec(head));) {
    end = token.lastIndex;
    if (match[0].startsWith('<') && !match[0].startsWith('<!--')) children.push(match[0]);
  }
  assert.equal(end, head.length, entry + ' must have direct, active head children');
  return children;
}

// The builder's hide list uses unescaped ASCII type/class selectors without
// attributes or pseudo-classes. Each member must be valid for the group to apply.
const identifier = '(?:-?[a-z_]|--)[a-z_0-9-]*';
const compound = new RegExp(`^(?:${identifier}|\\*)?(?:\\.${identifier})*$`, 'i');
const compounds = selector => selector.trim().split(/\s*[>+~]\s*|\s+/);

function maySelectFan(selectors) {
  // Prove disjointness only from a required terminal tag/class. Ignore simple
  // attributes and pseudo arguments when looking for combinators and commas.
  // Treat escaped, quoted or more complex grammar as a possible match.
  if (/[\\'"|]/.test(selectors)) return true;
  const flat = selectors.replace(/\[[^\[\]()]*\]|\([^()[\]]*\)/g, token =>
    token.startsWith('[') ? ':attribute' : '');
  if (/[\[\]()]/.test(flat)) return true;
  return flat.split(',').some(selector => {
    const target = compounds(selector).at(-1);
    const prefix = target.split(/[#:]/, 1)[0];
    if (!compound.test(prefix)) return true;
    const [tag, ...classes] = prefix.split('.');
    return (!tag || tag === '*' || tag.toLowerCase() === 'div') &&
      classes.every(name => name === 'anticrep');
  });
}

const fanSelector = '.atmo .anticrep';
const withoutComments = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
const displayDeclarations = body => body.split(';').map(declaration => declaration.trim())
  .filter(declaration => /^(?:display|all)\s*:/i.test(declaration));

function fanDisplayRules(css, checkHideGroup = false) {
  const rules = withoutComments(css).trim();
  const enclosing = [];
  const fanDisplay = [];
  let end = 0;
  for (const match of rules.matchAll(/([^{}]*)([{}])/g)) {
    const [chunk, body, brace] = match;
    end = match.index + chunk.length;
    if (brace === '{') {
      assert.ok(enclosing.every(rule => rule.startsWith('@')) && !body.includes(';'),
        'entry CSS must use style rules and enclosing at-rule blocks');
      enclosing.push(body.trim());
      continue;
    }
    const selectors = enclosing.pop();
    assert.ok(selectors, 'unexpected closing brace in entry CSS');
    if (selectors.startsWith('@')) continue;
    const display = displayDeclarations(body);
    if (!display.length) continue;
    const members = selectors.split(',').map(selector => selector.trim().replace(/\s+/g, ' '));
    if (checkHideGroup && members.includes(fanSelector)) {
      for (const selector of members) {
        assert.ok(compounds(selector).every(part => part && compound.test(part)),
          'unsupported selector in the grouped fan hide: ' + selector);
      }
      // Keep counting every possible match in the supplying group.
      for (const selector of members.filter(maySelectFan)) {
        fanDisplay.push({selector, display, nested: enclosing.length > 0});
      }
    } else if (maySelectFan(selectors)) {
      fanDisplay.push({selector: selectors, display, nested: enclosing.length > 0});
    }
  }
  assert.ok(enclosing.length === 0 && end === rules.length, 'incomplete entry CSS');
  return fanDisplay;
}

function assertGeneratedHide(css) {
  const rules = fanDisplayRules(css, true);
  assert.equal(rules.length, 1, 'the fan needs one unconditional display rule with no competition');
  const [{selector, display, nested}] = rules;
  assert.equal(nested, false, 'the fan hide must be a top-level rule');
  assert.equal(selector, fanSelector);
  assert.equal(display.length, 1, 'the fan needs one display declaration');
  assert.match(display[0], /^display\s*:\s*none\s*!\s*important$/i);
}

function tagAttributes(tag) {
  const values = new Map();
  const attribute = /\s*([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g;
  for (const [, name, double, single, bare] of tag.matchAll(attribute)) {
    if (!values.has(name.toLowerCase())) values.set(name.toLowerCase(), double ?? single ?? bare ?? '');
  }
  return values;
}

const voidTags = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const classTokens = attributes => (attributes.get('class') ?? '').split(/[\t\n\f\r ]+/);
const elementTags = /<(\/?)([a-z][\w:-]*)((?:[^"'<>]|"[^"]*"|'[^']*')*)>/gi;
const fontSheet = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&family=Inter:wght@400;500;600&display=swap';
const generatedSheet = 'real-sky/native-sky.css';

function activeFanDivs(markup) {
  // Walk the explicit generated body after stripping raw text. Track template
  // ancestry because its children belong to a separate, inert document fragment.
  const body = markup.match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i)?.[1] ?? '';
  const ancestors = [];
  const fans = [];
  for (const [, closing, name, attributes] of body.matchAll(elementTags)) {
    const tag = name.toLowerCase();
    if (closing) {
      const index = ancestors.findLastIndex(element => element.tag === tag);
      if (index !== -1) ancestors.length = index;
      continue;
    }
    const attrs = tagAttributes(attributes);
    const classes = classTokens(attrs);
    const foreign = tag === 'svg' || tag === 'math' || ancestors.some(element => element.foreign);
    if (tag === 'div' && classes.includes('anticrep') && !foreign &&
      !ancestors.some(element => element.tag === 'template')) {
      const card = ancestors.findIndex(element => element.classes.includes('c'));
      const atmosphere = ancestors.findLastIndex(element => element.classes.includes('atmo'));
      fans.push({attrs, inAtmosphere: card !== -1 && atmosphere > card});
    }
    if (!voidTags.has(tag) && !(foreign && attributes.endsWith('/'))) ancestors.push({tag, classes, foreign});
  }
  return fans;
}

function assertNoEntryCompetition(entry, html, {generatedInline, allowedSheets = []} = {}) {
  const markup = html.replace(/<!--[\s\S]*?-->|<(script|style|title|textarea|noscript|iframe|xmp|noembed|noframes)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi,
    (node, tag, content) => {
      if (tag?.toLowerCase() === 'style' && node !== generatedInline) {
        const rules = fanDisplayRules(content);
        assert.equal(rules.length, 0, entry + ' has a competing stylesheet selector: ' + rules[0]?.selector);
      }
      return '';
    });
  const linkedSheets = [];
  for (const [, closing, name, attributes] of markup.matchAll(elementTags)) {
    if (closing || name.toLowerCase() !== 'link') continue;
    const attrs = tagAttributes(attributes);
    const rel = (attrs.get('rel') ?? '').toLowerCase();
    if (rel.includes('&') || rel.split(/[\t\n\f\r ]+/).includes('stylesheet')) {
      linkedSheets.push(attrs.get('href'));
    }
  }
  assert.deepEqual(linkedSheets, allowedSheets, entry + ' stylesheet link inventory has an uninspected link or missing known sheet');
  const fans = activeFanDivs(markup);
  assert.equal(fans.length, 1, entry + ' must contain one active native fan div');
  const [{attrs, inAtmosphere}] = fans;
  assert.ok(inAtmosphere, entry + ' fan must be under the live card atmosphere');
  assert.equal(attrs.get('class'), 'anticrep', entry + ' changed the fan selector subject');
  const style = attrs.get('style') ?? '';
  // The static check consumes raw attribute text. Browsers decode HTML
  // character references before parsing inline CSS.
  assert.doesNotMatch(style, /&/, entry + ' inline fan style must use literal declarations');
  assert.deepEqual(displayDeclarations(withoutComments(style)), [],
    entry + ' has a competing inline fan declaration');
}

function assertEntriesHide(css, index, html) {
  assert.equal(headChildren('index.html', index).at(-1),
    '<link rel="stylesheet" href="' + generatedSheet + '">',
    'index.html must link the emitted stylesheet as its final head child');
  const offline = headChildren('offline.html', html);
  const inline = '<style>' + css + '</style>';
  assert.equal(offline.filter(child => child === inline).length, 1,
    'offline.html must inline the exact emitted stylesheet once in its head');
  assert.ok(offline.at(-1) === inline, 'offline.html must inline the emitted stylesheet as its final head child');
  assertGeneratedHide(css);
  // The pinned optional font stylesheet is assumed to return typography rules only.
  assertNoEntryCompetition('index.html', index, {allowedSheets: [fontSheet, generatedSheet]});
  assertNoEntryCompetition('offline.html', html, {generatedInline: inline, allowedSheets: [fontSheet]});
}

test('Disposition B binds the emitted fan hide to both current entries', () => {
  assertEntriesHide(read('real-sky/native-sky.css'), read('index.html'), read('offline.html'));
});

test('each entry rejects an uninspected stylesheet link before crediting the fan hide', () => {
  const css = read('real-sky/native-sky.css');
  const index = read('index.html');
  const offline = read('offline.html');
  const link = '<link rel="stylesheet" href="review-fan-override.css">';
  const addToHead = html => html.replace('<head>', '<head>' + link);
  const addToBody = html => html.replace(/<body\b[^>]*>/i, opening => opening + link);
  for (const insert of [addToHead, addToBody]) {
    assert.throws(() => assertEntriesHide(css, insert(index), offline), /index\.html stylesheet link inventory/);
    assert.throws(() => assertEntriesHide(css, index, insert(offline)), /offline\.html stylesheet link inventory/);
  }
});

const controlHide = '.atmo .airglow,.atmo .anticrep{display:none!important}';
test('the grouped hide rejects a leading digit in a sibling class', () => {
  assert.throws(() => assertGeneratedHide(controlHide.replace('.airglow', '.22halo')),
    /unsupported selector in the grouped fan hide/);
});

test('display rules for an unrelated class may use attribute selectors', () => {
  assertGeneratedHide(controlHide + '.real-sky-status[hidden]{display:none}');
});

test('an entry stylesheet cannot override the fan hide with more specificity', () => {
  const css = '<style>.c .atmo .anticrep{display:block!important}</style>';
  assert.throws(() => assertNoEntryCompetition('control', css + '<div class="anticrep">'),
    /competing stylesheet selector/);
});

test('the fan element cannot carry an inline display override', () => {
  const markup = '<body><div class="c"><div class="atmo"><div class="anticrep" style="display:block!important"></div></div></div></body>';
  assert.throws(() => assertNoEntryCompetition('control', markup),
    /competing inline fan declaration/);
});

test('both entries reject an HTML-encoded inline fan override', () => {
  const css = read('real-sky/native-sky.css');
  const index = read('index.html');
  const offline = read('offline.html');
  const override = html => {
    const anchor = '<div class="anticrep">';
    assert.equal(html.split(anchor).length, 2, 'one generated fan markup mutation anchor');
    return html.replace(anchor, '<div class="anticrep" style="display&#58;block!important">');
  };
  assert.throws(() => assertEntriesHide(css, override(index), offline), /index\.html.*inline fan/);
  assert.throws(() => assertEntriesHide(css, index, override(offline)), /offline\.html.*inline fan/);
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
  const markup = '<body><div class="c"><div class="atmo"><div class="anticrep"></div></div></div></body>';
  assertNoEntryCompetition('control', markup);
  const inert = markup.replace('<div class="anticrep"></div>', '<template><div class="anticrep"></div></template>');
  assert.throws(() => assertNoEntryCompetition('control', inert), /one active native fan div/);
});

test('an active fan outside the card atmosphere cannot supply the live fan', () => {
  const markup = '<body><div class="c"><div class="atmo"></div><div class="anticrep"></div></div></body>';
  assert.throws(() => assertNoEntryCompetition('control', markup), /must be under the live .* atmosphere/);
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
