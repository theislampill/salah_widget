'use strict';
const assert = require('node:assert/strict');
const { classes, compact, cssTokens, declarations, parseDocument, signature, split, word } =
  require('./r003c-fan-syntax.cjs');

const css = value => compact(cssTokens(value));
const maximum = (a, b) => compare(a, b) < 0 ? b : a;
function compare(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}
const add = (a, b) => a.map((value, i) => value + b[i]);
const stateClasses = new Set(['sky-pending', 'sky-initializing', 'fast', 'paused']);
// Other existing card publishers have no fan CSS. If a rule begins using one
// of these classes for the fan, the static fixture cannot choose its winner.
const conditionalCardClasses = new Set(['moon-ready', 'motionfull', 'cfg-local', 'settings-open',
  'real-sky-composed', 'real-sky-preview-ready', 'real-sky-awaiting-input']);
const dynamicPseudos = new Set(['hover', 'focus', 'focus-visible', 'focus-within', 'active', 'checked', 'disabled',
  'enabled', 'link', 'visited', 'empty', 'first-child', 'last-child', 'only-child']);
const formulaPseudos = new Set(['nth-child', 'nth-last-child', 'nth-of-type', 'nth-last-of-type']);

function selectors(tokens, insideFunction = false) {
  return split(tokens, ',').map(selector => {
    let index = 0;
    const parts = [];
    let specificity = [0, 0, 0];
    const at = () => selector[index];
    const take = () => selector[index++];
    function whitespace() {
      const first = index;
      while (at()?.type === 'space') index++;
      return index > first;
    }
    function ident(token) {
      assert.ok(token?.type === 'ident', 'invalid or unsupported CSS selector identifier');
      return token.value;
    }
    whitespace();
    do {
      const tests = [];
      if (at()?.type === 'ident') {
        tests.push({ kind: 'tag', name: ident(take()).toLowerCase() });
        specificity[2]++;
      } else if (at()?.type === '*') {
        take();
        tests.push({ kind: 'universal' });
      }
      while (at() && !['space', '>', '+', '~'].includes(at().type)) {
        const token = take();
        assert.ok(!tests.some(test => test.kind === 'conditional' && test.name.startsWith('::')),
          'unsupported selector after CSS pseudo-element');
        specificity[1]++;
        switch (token.type) {
          case '.':
            tests.push({ kind: 'class', name: ident(take()) });
            break;
          case 'hash':
            assert.ok(token.identifier, 'invalid CSS ID selector');
            specificity[0]++;
            specificity[1]--;
            tests.push({ kind: 'attribute', name: 'id', operator: '=', expected: token.value });
            break;
          case '[': {
            const [key, ...rest] = compact(token.items);
            const name = ident(key).toLowerCase();
            const operatorIndex = token.items.indexOf(rest[0]);
            const operator = rest.length ? takeAttributeOperator(rest) : '';
            assert.ok(operator.length < 2 || token.items[operatorIndex + 1]?.type === '=',
              'invalid space inside CSS attribute selector operator');
            const value = rest.shift();
            assert.ok((!operator && !value) || ['ident', 'string'].includes(value?.type),
              'invalid attribute selector value');
            const explicitFlag = rest.length > 0;
            const flag = explicitFlag ? word(rest.shift()) : 's';
            assert.ok(!rest.length && ['s', 'i'].includes(flag), 'unsupported attribute selector flag');
            const caseInsensitive = flag === 'i' || (!explicitFlag &&
              ['type', 'rel', 'dir', 'lang'].includes(name));
            tests.push({ kind: 'attribute', name, operator, expected: value?.value, caseInsensitive });
            break;
          }
          case ':': {
            if (at()?.type === ':') {
              take();
              const pseudo = ident(take()).toLowerCase();
              assert.ok(!insideFunction && ['backdrop', 'before', 'after', 'first-line', 'first-letter', 'marker'].includes(pseudo),
                'unsupported CSS pseudo-element: ' + pseudo);
              specificity[1]--;
              specificity[2]++;
              tests.push({ kind: 'conditional', name: '::' + pseudo });
              break;
            }
            const pseudo = take();
            const name = pseudo?.value?.toLowerCase();
            if (pseudo?.type === 'function' && ['not', 'is', 'where'].includes(name)) {
              const alternatives = selectors(pseudo.items, true);
              specificity[1]--;
              if (name !== 'where') {
                specificity = add(specificity, alternatives.map(item => item.specificity).reduce(maximum));
              }
              tests.push({ kind: name, alternatives });
            } else if (pseudo?.type === 'ident' && name === 'root') {
              tests.push({ kind: 'tag', name: 'html' });
            } else {
              assert.ok((pseudo?.type === 'ident' && dynamicPseudos.has(name)) ||
                (pseudo?.type === 'function' && formulaPseudos.has(name) &&
                  signature(pseudo.items) === signature(css('3n+1'))),
              'unsupported CSS pseudo-class: ' + name);
              tests.push({ kind: 'conditional', name: ':' + name });
            }
            break;
          }
          default:
            assert.fail('invalid or unsupported CSS selector token: ' + token.type);
        }
      }
      assert.ok(tests.length, 'empty CSS selector compound');
      parts.push({ tests });
      const gap = whitespace();
      if (!at()) break;
      assert.ok(!tests.some(test => test.kind === 'conditional' && test.name.startsWith('::')),
        'unsupported combinator after CSS pseudo-element');
      parts.at(-1).combinator = ['>', '+', '~'].includes(at().type) ? take().type : gap ? ' ' : '';
      assert.ok(parts.at(-1).combinator, 'missing CSS combinator');
      whitespace();
      assert.ok(at(), 'missing selector after CSS combinator');
    } while (at());
    return { parts, specificity };
  });
}

function takeAttributeOperator(tokens) {
  const first = tokens.shift().type;
  if (first === '=') return first;
  assert.ok(['~', '|', '^', '$', '*'].includes(first) && tokens.shift()?.type === '=',
    'unsupported CSS attribute selector operator');
  return first + '=';
}

const asciiLower = value => value.replace(/[A-Z]/g, letter => letter.toLowerCase());
function attributeMatch(actual, { operator, expected, caseInsensitive }) {
  if (actual === undefined) return false;
  if (!operator) return true;
  if (caseInsensitive) {
    actual = asciiLower(actual);
    expected = asciiLower(expected);
  }
  switch (operator) {
    case '=': return actual === expected;
    case '~=': return expected !== '' && actual.split(/[\t\n\f\r ]+/).includes(expected);
    case '|=': return actual === expected || actual.startsWith(expected + '-');
    case '^=': return expected !== '' && actual.startsWith(expected);
    case '$=': return expected !== '' && actual.endsWith(expected);
    case '*=': return expected !== '' && actual.includes(expected);
  }
}

// Three-valued matching: a definite mismatch wins over an uncertain condition
// in the same compound. An uncertain selector cannot license a governed value.
const NO = 0;
const MAYBE = 1;
const ROOT = 2;
const YES = 3;
function matches(selector, node, context, index = selector.parts.length - 1, rootSubject = false) {
  if (!node?.tag) return NO;
  const { tests } = selector.parts[index];
  const root = node.tag === 'html';
  const explicitRoot = root && (rootSubject || tests.some(test => test.kind === 'tag' && test.name === 'html'));
  function match(test) {
    const { kind, name, alternatives } = test;
    switch (kind) {
      case 'tag': return node.tag === name ? YES : NO;
      case 'class': {
        if (explicitRoot || root && name === 'webfonts') return ROOT;
        const present = node === context.card && stateClasses.has(name) ? context.states.has(name) : classes(node).includes(name);
        if (present) return YES;
        return node === context.card && conditionalCardClasses.has(name) ? MAYBE : NO;
      }
      case 'attribute':
        if (root) return ROOT;
        if (node === context.card && (name.startsWith('data-') || name === 'class' || name === 'style')) return MAYBE;
        return attributeMatch(node.attrs.get(name), test) ? YES : NO;
      case 'conditional': return MAYBE;
      case 'universal': return YES;
      default: {
        const result = Math.max(...alternatives.map(item => matches(item, node, context, item.parts.length - 1, explicitRoot)));
        return kind === 'not' && (result === NO || result === YES) ? YES - result : result;
      }
    }
  }
  const local = Math.min(...tests.map(match));
  if (!local || !index) return local;
  const preceding = selector.parts[index - 1].combinator;
  const parents = [];
  if (preceding === '>' || preceding === ' ') {
    for (let parent = node.parent; parent?.tag; parent = parent.parent) {
      parents.push(parent);
      if (preceding === '>') break;
    }
  } else {
    const siblings = node.parent.children;
    const previous = siblings.indexOf(node);
    parents.push(...siblings.slice(preceding === '+' ? Math.max(previous - 1, 0) : 0, previous));
  }
  return Math.min(local, Math.max(NO, ...parents.map(parent => matches(selector, parent, context, index - 1))));
}

function parseStylesheet(source, emitted = false) {
  const rules = [];
  function walk(tokens, conditions = []) {
    let start = 0;
    for (let end = 0; end < tokens.length; end++) {
      const token = tokens[end];
      if (token.type !== '{' && token.type !== ';') continue;
      const header = compact(tokens.slice(start, end));
      const first = header[0];
      if (first?.type === 'at-keyword') {
        const name = first.value.toLowerCase();
        const prelude = header.slice(1);
        assert.equal(token.type, '{', 'unsupported at-rule @' + name);
        if (name === 'media') walk(token.items, [...conditions, prelude]);
        else if (name === 'keyframes' || name === '-webkit-keyframes') {
          // An admitted fan/ancestor can never acquire an animation name.
          assert.ok(prelude.length === 1 && ['ident', 'string'].includes(prelude[0].type), 'invalid @keyframes');
        } else if (name === 'property') {
          assert.ok(prelude.length === 1 && prelude[0].type === 'ident' && prelude[0].value.startsWith('--') &&
            !['--anticrep', '--antix'].includes(prelude[0].value), 'unsupported @property for a fan input');
        } else assert.fail('unsupported at-rule @' + name);
      } else {
        assert.ok(first && token.type === '{', 'unsupported stylesheet statement');
        rules.push({ selectors: selectors(tokens.slice(start, end)), declarations: declarations(token.items),
          conditions, emitted });
      }
      start = end + 1;
    }
    assert.equal(compact(tokens.slice(start)).length, 0, 'incomplete CSS rule');
  }
  walk(cssTokens(source));
  return rules;
}

const maskInitial = {
  'mask-image': 'none', 'mask-mode': 'match-source', 'mask-position': '0% 0%', 'mask-size': 'auto',
  'mask-repeat': 'repeat', 'mask-origin': 'border-box', 'mask-clip': 'border-box', 'mask-composite': 'add'
};
const backgroundInitial = {
  'background-image': 'none', 'background-position': '0% 0%', 'background-size': 'auto',
  'background-repeat': 'repeat', 'background-origin': 'padding-box', 'background-clip': 'border-box',
  'background-color': 'transparent', 'background-attachment': 'scroll'
};
const transitionInitial = {
  'transition-property': 'all', 'transition-duration': '0s', 'transition-delay': '0s',
  'transition-timing-function': 'ease', 'transition-behavior': 'normal'
};
const initial = Object.fromEntries(Object.entries({
  display: 'inline', visibility: 'visible', opacity: '1', position: 'static', left: 'auto', top: 'auto',
  right: 'auto', bottom: 'auto', width: 'auto', height: 'auto', transform: 'none', filter: 'none',
  'mix-blend-mode': 'normal', 'overflow-x': 'visible', 'overflow-y': 'visible', 'box-sizing': 'content-box',
  'border-top-width': 'medium', 'border-right-width': 'medium', 'border-bottom-width': 'medium',
  'border-left-width': 'medium',
  'border-top-style': 'none', 'border-right-style': 'none', 'border-bottom-style': 'none', 'border-left-style': 'none',
  ...maskInitial, ...backgroundInitial, ...transitionInitial
}).map(([property, value]) => [property, css(value)]));
const inherited = new Set(['visibility']);
const custom = new Set(['--anticrep', '--antix']);
const shared = new Set(['display', 'visibility', 'opacity', 'filter', 'transform', ...custom]);
const maskNames = new Set(Object.keys(maskInitial));
const backgroundNames = new Set(Object.keys(backgroundInitial));
const transitionNames = new Set(Object.keys(transitionInitial));
for (const property of maskNames) shared.add(property);
const edges = ['top', 'right', 'bottom', 'left'];
const borderWidths = edges.map(edge => 'border-' + edge + '-width');
const borderStyles = edges.map(edge => 'border-' + edge + '-style');
const fanProperties = new Set([...shared, ...maskNames, ...backgroundNames, ...transitionNames,
  'position', ...edges, 'width', 'height', 'mix-blend-mode', 'box-sizing', 'overflow-x', 'overflow-y',
  ...borderWidths, ...borderStyles]);
const cardProperties = new Set([...shared, ...maskNames, 'position', 'width', 'height', 'box-sizing',
  'overflow-x', 'overflow-y', ...borderWidths, ...borderStyles]);
const atmosphereProperties = new Set([...shared, ...maskNames, 'position', ...edges, 'width', 'height',
  'overflow-x', 'overflow-y', 'mix-blend-mode', ...borderWidths, ...borderStyles]);
const unsupportedSizing = /^(?:(?:min|max)-(?:width|height)|(?:(?:min|max)-)?(?:block|inline)-size)$/;
const unsupportedEffect = /^(?:animation(?:$|-(?!play-state$))|-webkit-(?:animation|backdrop-filter|filter|transform|transition|mask)|mask-|clip(?:$|-)|rotate$|scale$|translate$|transform-origin$|perspective(?:$|-)|will-change$|content(?:$|-visibility$)|contain(?:$|-)|container(?:$|-)|backdrop-filter$|zoom$|offset(?:$|-)|padding(?:$|-)|margin(?:$|-)|inset-)/;
const global = new Set(['inherit', 'initial', 'unset']);
const isGlobal = value => value.length === 1 && global.has(word(value[0]));
const reset = (defaults, override) => Object.entries(defaults).map(([property, value]) =>
  [property, override ?? css(value)]);
const spread = (properties, value) => properties.map(property => [property, value]);
const isImage = token => token?.type === 'function' && /^(?:url|(?:repeating-)?(?:radial|conic|linear)-gradient)$/i.test(token.value);

function quad(values, label) {
  assert.ok(values.length >= 1 && values.length <= 4, 'unsupported ' + label + ' shorthand');
  const [a, b = a, c = a, d = b] = values;
  return [[a], [b], [c], [d]];
}

function expand(property, value, watched, maskMode, node, context) {
  const prefixed = property.startsWith('-webkit-mask');
  if (prefixed) property = property.slice('-webkit-'.length);
  assert.ok(!prefixed || property !== 'mask-mode', 'unsupported declaration affecting fan: -webkit-mask-mode');
  if (property === 'mask' || maskNames.has(property)) {
    if (maskMode === 'standard' && prefixed || maskMode === 'prefixed' && !prefixed) return [];
  }
  if (property === 'all') {
    assert.ok(isGlobal(value), 'unsupported all shorthand');
    return spread([...watched].filter(name => !custom.has(name)), value);
  }
  if (property === 'mask' || property === 'background') {
    const defaults = property === 'mask' ? maskInitial : backgroundInitial;
    if (!Object.keys(defaults).some(name => watched.has(name))) return [];
    if (isGlobal(value)) return reset(defaults, value);
    // The contract admits single-layer, image-only shorthands. Other
    // layer syntax cannot silently reset longhands we have not evaluated.
    assert.ok(value.length === 1 && (isImage(value[0]) || word(value[0]) === 'none'),
      'unsupported ' + property + ' shorthand');
    return [...reset(defaults), [property + '-image', value]];
  }
  if (prefixed && property === 'mask-composite' && !isGlobal(value)) {
    const operator = { 'source-over': 'add', 'source-out': 'subtract', 'source-in': 'intersect', xor: 'exclude' }[word(value[0])];
    assert.ok(value.length === 1 && operator, 'unsupported prefixed mask-composite');
    return [[property, css(operator)]];
  }
  if (property === 'transition') {
    if (node !== context.fan) return [];
    if (isGlobal(value)) return reset(transitionInitial, value);
    if (value.length === 1 && word(value[0]) === 'none') {
      return [...reset(transitionInitial), ['transition-property', value]];
    }
    assert.ok(value.length === 2 && word(value[0]) === 'opacity' && value[1].type === 'number' &&
      /^(?:ms|s)$/i.test(value[1].unit), 'unsupported fan transition shorthand');
    return [...reset(transitionInitial), ['transition-property', [value[0]]], ['transition-duration', [value[1]]]];
  }
  if (property === 'inset' && watched.has('top')) {
    const values = isGlobal(value) ? edges.map(() => value) : quad(value, property);
    return edges.map((edge, i) => [edge, values[i]]);
  }
  if (property === 'overflow' && watched.has('overflow-x')) {
    assert.ok(value.length === 1 || value.length === 2, 'unsupported overflow shorthand');
    const [x, y = x] = value;
    return [['overflow-x', [x]], ['overflow-y', [y]]];
  }
  if (property === 'border' && watched.has(borderWidths[0])) {
    // The card's solid border shorthand is the only nontrivial border in scope.
    if (isGlobal(value)) return spread([...borderWidths, ...borderStyles], value);
    if (value.length === 1 && word(value[0]) === 'none') {
      return [...spread(borderWidths, css('medium')), ...spread(borderStyles, value)];
    }
    assert.ok(value.length === 3 && value[0].type === 'number' && word(value[1]) === 'solid' &&
      ['function', 'hash', 'ident'].includes(value[2].type), 'unsupported border shorthand');
    return [...spread(borderWidths, [value[0]]), ...spread(borderStyles, [value[1]])];
  }
  if (property === 'border-width' && watched.has(borderWidths[0])) {
    const values = isGlobal(value) ? edges.map(() => value) : quad(value, property);
    return borderWidths.map((name, i) => [name, values[i]]);
  }
  if (watched.has(property)) return [[property, value]];
  // The declared card border box is fixed; its padding does not change the
  // containing-block edge. Require the existing root margins.
  if (property === 'padding' && node === context.card && signature(value) === signature(css('15px'))) return [];
  if (property === 'margin' && ['html', 'body'].includes(node.tag) && signature(value) === signature(css('0'))) return [];
  assert.ok(!unsupportedEffect.test(property) && !/^border(?:-(?:top|bottom|left|right)(?:-style)?|-style)$/.test(property),
    'unsupported declaration affecting fan: ' + property);
  return [];
}

const shorthands = new Set(['all', 'mask', 'background', 'transition', 'inset', 'overflow', 'border', 'border-width']);
function relevant(property, watched) {
  const standard = property.replace(/^-webkit-(?=mask)/, '');
  return watched.has(standard) || shorthands.has(standard) || unsupportedEffect.test(property) || unsupportedSizing.test(property) ||
    /^border(?:-(?:top|bottom|left|right)(?:-style)?|-style)$/.test(property);
}

function cascade(rules, node, context, maskMode, parent, publication) {
  const watched = node === context.fan ? fanProperties : node === context.atmosphere ? atmosphereProperties :
    node === context.card ? cardProperties : shared;
  const winners = new Map();
  let order = 0;
  function admit(declarations, specificity, conditions, emitted = false, match = YES) {
    for (const { property, value, important, escaped } of declarations) {
      if (!relevant(property, watched)) continue;
      assert.ok(!unsupportedSizing.test(property), 'offline fan pre-filter cannot govern sizing: ' + property);
      assert.ok(!escaped, 'offline fan pre-filter cannot govern escaped tokens: ' + property);
      const expanded = expand(property, value, watched, maskMode, node, context);
      if (!expanded.some(([name]) => watched.has(name))) continue;
      assert.ok(!conditions.length, 'offline fan pre-filter cannot govern an at-rule affecting fan: ' + property);
      assert.notEqual(match, ROOT, 'offline fan pre-filter cannot govern a root class or attribute selector: ' + property);
      assert.ok(specificity, 'unsupported conditional selector affecting fan: ' + property);
      assert.ok(value.length && !['revert', 'revert-layer'].includes(word(value[0])),
        'unsupported cascade value for ' + property);
      const rank = [Number(Boolean(important)), ...specificity, order++];
      for (const [name, expandedValue] of expanded) {
        if (!watched.has(name)) continue;
        const old = winners.get(name);
        if (!old || compare(old.rank, rank) <= 0) {
          winners.set(name, { value: expandedValue, rank, unconditionalEmitted: emitted && conditions.length === 0 });
        }
      }
    }
  }
  for (const rule of rules) {
    const governs = rule.declarations.some(({ property }) => relevant(property, watched));
    if (!governs && !(node === context.fan && rule.conditions.length)) continue;
    for (const selector of rule.selectors) {
      const match = matches(selector, node, context);
      if (match === NO) continue;
      assert.ok(node !== context.fan || !rule.conditions.length, 'offline fan pre-filter cannot govern an at-rule touching the fan');
      admit(rule.declarations, match === YES ? [0, ...selector.specificity] : null,
        rule.conditions, rule.emitted, match);
    }
  }
  admit(node.inline, [1, 0, 0, 0], []);
  if (node === context.card && publication !== undefined) {
    admit([{ property: '--anticrep', value: css(publication) }, { property: '--antix', value: css('24.6%') }], [1, 0, 0, 0], []);
  }
  const values = new Map();
  for (const property of watched) {
    const declared = winners.get(property)?.value;
    const keyword = declared?.length === 1 && word(declared[0]);
    const inherit = keyword === 'inherit' || (inherited.has(property) || custom.has(property)) &&
      (!declared || keyword === 'unset');
    assert.ok(keyword !== 'inherit' || !node.parent.tag || parent?.has(property),
      'unsupported inheritance source for ' + property);
    // In standards mode the UA display for these builder elements is block.
    const fallback = property === 'display' && !declared ? css('block') : initial[property];
    values.set(property, inherit ? parent?.get(property) ?? fallback :
      !declared || keyword === 'initial' || keyword === 'unset' ? fallback : declared);
  }
  return { values, winners };
}

const generatedSheet = 'real-sky/native-sky.css';
const fontSheet = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&family=Inter:wght@400;500;600&display=swap';
const htmlSpace = /[\t\n\f\r ]+/;
const normalizeLines = source => source.replace(/\r\n?/g, '\n');

function prepareEntry(entry, html, emitted) {
  const doc = parseDocument(html);
  const links = doc.styles.filter(node => node.tag === 'link' &&
    (node.attrs.get('rel') ?? '').toLowerCase().split(htmlSpace).includes('stylesheet'));
  const offline = entry === 'offline.html';
  assert.deepEqual(links.map(node => node.attrs.get('href')), offline ? [fontSheet] : [fontSheet, generatedSheet],
    'stylesheet link inventory');
  const final = doc.head.children.at(-1);
  if (offline) {
    assert.ok(final.tag === 'style' && normalizeLines(final.css) === normalizeLines(emitted) &&
      doc.styles.filter(node => node.tag === 'style' && normalizeLines(node.css) === normalizeLines(emitted)).length === 1,
    'offline entry needs the emitted stylesheet once as its final direct head child');
  } else {
    assert.equal(final, links.at(-1), 'online entry needs the emitted stylesheet as its final direct head child');
    assert.equal(final.attrs.get('rel').trim().toLowerCase(), 'stylesheet', 'generated link must activate its stylesheet');
  }
  const fans = doc.nodes.filter(node => !node.inert && classes(node).includes('anticrep'));
  assert.ok(fans.length === 1 && fans[0].tag === 'div' && !fans[0].foreign, 'need one active native fan div');
  const fan = fans[0];
  const atmosphere = fan.parent;
  const card = atmosphere.parent;
  assert.ok(classes(atmosphere).includes('atmo') && classes(card).includes('c') &&
    card.parent.tag === 'body', 'fan must be under the live card atmosphere');
  const lineage = [card.parent.parent, card.parent, card, atmosphere, fan];
  for (const node of lineage) {
    assert.ok(!node.attrs.has('hidden') && !node.attrs.has('popover'), 'unsupported HTML presentation state on ' + node.tag);
    node.inline = declarations(cssTokens(node.attrs.get('style') ?? ''));
  }
  const rules = doc.styles.flatMap(node => {
    if (node === links[0] || node.tag === 'link' && !links.includes(node)) return [];
    assert.ok(node === final && !offline ? [...node.attrs.keys()].every(key => ['rel', 'href'].includes(key)) :
      node.attrs.size === 0, 'unsupported stylesheet activation attributes');
    return parseStylesheet(node.tag === 'link' ? emitted : node.css, node === final);
  });
  return {
    fixture: doc.fixture,
    compute({ states = [], reduced = false, forcedColors = false, maskMode = 'combined', publication } = {}) {
      const context = { card, atmosphere, fan, states: new Set(states), media: { reduced, forcedColors } };
      let previous;
      return lineage.map(node => {
        previous = cascade(rules, node, context, maskMode, previous?.values, publication);
        return previous;
      });
    }
  };
}

const expectedMask = 'radial-gradient(circle,#000 6%,rgba(0,0,0,.4) 30%,transparent 60%)';
const expectedFan = {
  display: 'none', opacity: 'var(--anticrep,0)', position: 'absolute', left: 'var(--antix,50%)',
  top: '122%', right: 'auto', bottom: 'auto', width: '560px', height: '560px', 'box-sizing': 'border-box',
  transform: 'translate(-50%,-50%)', filter: 'blur(5px)', 'mix-blend-mode': 'screen',
  'overflow-x': 'visible', 'overflow-y': 'visible',
  ...Object.fromEntries(borderStyles.map(name => [name, 'none'])),
  ...backgroundInitial,
  'background-image': 'repeating-conic-gradient(from 168deg,rgba(255,238,222,0) 0deg,' +
    'rgba(255,238,222,.12) 2.6deg,rgba(255,238,222,0) 6.5deg,rgba(255,238,222,0) 15deg)',
  ...maskInitial, 'mask-image': expectedMask
};
const expectedCard = {
  position: 'relative', width: '325px', height: '530px', 'box-sizing': 'border-box',
  'overflow-x': 'hidden', 'overflow-y': 'hidden',
  ...Object.fromEntries(borderWidths.map(name => [name, '1px'])),
  ...Object.fromEntries(borderStyles.map(name => [name, 'solid']))
};
const expectedAtmosphere = {
  position: 'absolute', top: '0', right: '0', bottom: '0', left: '0', width: 'auto', height: 'auto',
  'overflow-x': 'hidden', 'overflow-y': 'hidden', 'mix-blend-mode': 'screen',
  ...Object.fromEntries(borderStyles.map(name => [name, 'none']))
};
const initialAncestors = { display: 'block', opacity: '1', transform: 'none', filter: 'none', ...maskInitial };

function expectValues(values, expected, label) {
  for (const [property, want] of Object.entries(expected)) {
    const actual = values.get(property);
    assert.equal(actual && signature(actual), signature(css(want)), label + ' ' + property);
  }
}

function resolveInput(tokens, values) {
  const [{ type, value, items }] = tokens;
  assert.ok(tokens.length === 1 && type === 'function' && value.toLowerCase() === 'var', 'expected a fan input reference');
  const [[name], fallback] = split(compact(items), ',');
  return values.get(name.value) ?? fallback;
}

function checkScenario(prepared, options = {}) {
  const { states = [], publication } = options;
  const [html, body, card, atmo, fan] = prepared.compute(options);
  const pending = states.includes('sky-pending');
  const snap = states.includes('sky-initializing') || states.includes('fast');
  expectValues(html.values, { ...initialAncestors, visibility: 'visible' }, 'html');
  expectValues(body.values, { ...initialAncestors, visibility: 'visible' }, 'body');
  expectValues(card.values, { ...initialAncestors, ...expectedCard, visibility: 'visible' }, 'card');
  expectValues(atmo.values, { ...initialAncestors, ...expectedAtmosphere, visibility: pending ? 'hidden' : 'visible' }, 'atmosphere');
  const baseTransition = Object.fromEntries(Object.entries(transitionInitial)
    .filter(([name]) => name !== 'transition-duration'));
  expectValues(fan.values, { ...expectedFan, ...baseTransition, visibility: pending ? 'hidden' : 'visible',
    'transition-property': snap ? 'none' : 'opacity' }, 'fan');
  const duration = fan.values.get('transition-duration');
  const [time] = duration;
  assert.ok(duration.length === 1 && time.type === 'number' && /^(?:ms|s)$/i.test(time.unit) &&
    time.value * (time.unit.toLowerCase() === 's' ? 1000 : 1) === (snap ? 0 : 1600), 'fan transition-duration');
  const display = fan.winners.get('display');
  assert.ok(display?.unconditionalEmitted && display.rank[0] === 1,
    'fan display must be won by an unconditional important declaration in the emitted sheet');
  for (const [property, value] of [['--anticrep', publication], ['--antix', publication === undefined ? undefined : '24.6%']]) {
    assert.equal(fan.values.get(property) === undefined ? undefined : signature(fan.values.get(property)),
      value === undefined ? undefined : signature(css(value)), 'fan ' + property + ' inherited publication');
  }
  const opacity = resolveInput(fan.values.get('opacity'), fan.values);
  assert.equal(signature(opacity), signature(css(publication ?? '0')),
    'fan opacity consumes the inherited scalar');
  assert.equal(signature(resolveInput(fan.values.get('left'), fan.values)), signature(css(publication === undefined ? '50%' : '24.6%')),
    'fan left consumes the inherited position');
  return { fan: fan.values, card: card.values, opacity: opacity[0].value };
}

function verifyEntry(prepared) {
  const baseline = checkScenario(prepared);
  const flags = [...stateClasses];
  for (const maskMode of ['combined', 'standard', 'prefixed']) {
    for (const reduced of [false, true]) {
      for (const forcedColors of [false, true]) {
        for (let bitset = 0; bitset < 2 ** flags.length; bitset++) {
          const states = flags.filter((_, bit) => bitset & (1 << bit));
          for (const publication of [undefined, '0', '.20', '.64']) {
            checkScenario(prepared, { maskMode, reduced, forcedColors, states, publication });
          }
        }
      }
    }
  }
  return baseline;
}

module.exports = { checkScenario, parseStylesheet, prepareEntry, verifyEntry };
