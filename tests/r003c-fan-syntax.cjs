'use strict';
const assert = require('node:assert/strict');

const space = /[\t\n\f ]/;
const hex = /[0-9a-f]/i;
const nameStart = /[a-z_\u0080-\uffff]/i;
const nameChar = /[a-z_0-9\u0080-\uffff-]/i;
const number = /[+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?/iy;
const point = cp => String.fromCodePoint(cp > 0 && cp <= 0x10ffff &&
  !(cp >= 0xd800 && cp <= 0xdfff) ? cp : 0xfffd);

// CSS Syntax: preprocess input, then consume tokens. Comments do not produce
// whitespace tokens. In particular, dis/**/play is two identifiers.
function cssTokens(input) {
  const text = input.replace(/\r\n?|\f/g, '\n').replace(/\0|[\ud800-\udfff]/gu, '\ufffd');
  let i = 0;
  const at = (offset = 0) => text[i + offset] ?? '';
  const escapeAt = offset => at(offset) === '\\' && at(offset + 1) !== '\n';
  const startsName = () => nameStart.test(at()) || escapeAt(0) ||
    (at() === '-' && (at(1) === '-' || nameStart.test(at(1)) || escapeAt(1)));
  function escaped() {
    i++;
    let digits = '';
    while (digits.length < 6 && hex.test(at())) digits += text[i++];
    if (!digits) return text[i++] ?? '\ufffd';
    if (space.test(at())) i++;
    return point(parseInt(digits, 16));
  }
  function name() {
    let result = '';
    while (nameChar.test(at()) || escapeAt(0)) {
      result += at() === '\\' ? escaped() : text[i++];
    }
    return result;
  }
  function string() {
    const quote = text[i++];
    let value = '';
    while (at() && at() !== '\n' && at() !== quote) {
      if (at() === '\\' && at(1) === '\n') i += 2;
      else value += at() === '\\' ? escaped() : text[i++];
    }
    assert.equal(at(), quote, 'unterminated CSS string');
    i++;
    return value;
  }
  function block(end = '') {
    const tokens = [];
    while (i < text.length && at() !== end) {
      const start = i;
      const count = tokens.length;
      if (space.test(at())) {
        while (space.test(at())) i++;
        tokens.push({ type: 'space' });
      } else if (at() === '/' && at(1) === '*') {
        const close = text.indexOf('*/', i + 2);
        assert.ok(close >= 0, 'unterminated CSS comment');
        i = close + 2;
      } else if (at() === '"' || at() === "'") {
        tokens.push({ type: 'string', value: string() });
      } else if (at() === '@' && (nameStart.test(at(1)) || escapeAt(1) ||
        at(1) === '-' && (at(2) === '-' || nameStart.test(at(2)) || escapeAt(2)))) {
        i++;
        tokens.push({ type: 'at-keyword', value: name() });
      } else if (at() === '#' && (nameChar.test(at(1)) || escapeAt(1))) {
        i++;
        const identifier = startsName();
        tokens.push({ type: 'hash', value: name(), identifier });
      } else {
        number.lastIndex = i;
        const numeric = number.exec(text);
        if (numeric) {
          i = number.lastIndex;
          const value = Number(numeric[0]);
          const unit = startsName() ? name() : at() === '%' ? text[i++] : '';
          tokens.push({ type: 'number', value, unit });
        } else if (startsName()) {
          const value = name();
          tokens.push(at() === '(' ? { type: 'function', value, items: nested(')') } :
            { type: 'ident', value });
        } else if ('([{'.includes(at())) {
          const type = at();
          tokens.push({ type, items: nested({ '(': ')', '[': ']', '{': '}' }[type]) });
        } else {
          assert.ok(!')]}'.includes(at()), 'unexpected CSS closing token');
          tokens.push({ type: text[i++] });
        }
      }
      if (tokens.length > count && text.slice(start, i).includes('\\')) tokens.at(-1).escaped = true;
    }
    if (end) {
      assert.equal(at(), end, 'unclosed CSS component value');
      i++;
    }
    return tokens;
  }
  const nested = end => { i++; return block(end); };
  return block();
}

const compact = tokens => tokens.filter(token => token.type !== 'space');
const word = token => token?.type === 'ident' ? token.value.toLowerCase() : '';
function split(tokens, delimiter) {
  const parts = [[]];
  for (const token of tokens) {
    if (token.type === delimiter) parts.push([]);
    else parts.at(-1).push(token);
  }
  return parts;
}

// Canonical form for the deliberately bounded value grammar. Component token
// boundaries survive serialization, including the distinction above.
function signature(tokens) {
  return JSON.stringify(compact(tokens).map(({ type, value, unit, items }) =>
    [type, (type === 'ident' || type === 'function') && !value.startsWith('--') ?
      value.toLowerCase() : type === 'hash' ? value.toLowerCase() : value,
    unit?.toLowerCase(), items ? signature(items) : undefined]));
}

function declarations(tokens) {
  return split(tokens, ';').flatMap(chunk => {
    const [name, colon, ...rest] = compact(chunk);
    if (!name) return [];
    assert.ok(name.type === 'ident' && colon?.type === ':', 'unsupported CSS declaration or nesting');
    const important = rest.at(-2)?.type === '!' && word(rest.at(-1)) === 'important';
    const value = important ? rest.slice(0, -2) : rest;
    assert.ok(!value.some(token => token.type === '{' || token.type === '!'), 'unsupported CSS declaration value');
    const property = name.value.startsWith('--') ? name.value : name.value.toLowerCase();
    return [{ property, value, important, escaped: chunk.some(token => token.escaped) }];
  });
}

// Only the named references needed for the entry grammar are admitted. Reject
// other semicolon-terminated names so new HTML syntax cannot hide a selector
// or declaration. Numeric references implement the HTML replacement table.
const named = new Map(Object.entries({
  amp: '&', AMP: '&', quot: '"', QUOT: '"', apos: "'", lt: '<', LT: '<', gt: '>', GT: '>',
  nbsp: '\u00a0', Tab: '\t', NewLine: '\n', colon: ':', semi: ';', excl: '!', bsol: '\\',
  period: '.', num: '#', percnt: '%', lpar: '(', rpar: ')', sol: '/', lcub: '{', rcub: '}',
  lsqb: '[', rsqb: ']', ast: '*', plus: '+', comma: ',', equals: '=', lowbar: '_'
}));
const legacy = new Set(['amp', 'AMP', 'quot', 'QUOT', 'lt', 'LT', 'gt', 'GT', 'nbsp']);
const controls = [...'€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ'];
function attributesValue(text) {
  return text.replace(/&(?:#(x[0-9a-f]+|\d+);?|([a-z][a-z0-9]*)(;?))/gi,
    (match, numeric, entity, semi, offset) => {
      if (numeric) {
        const cp = numeric[0].toLowerCase() === 'x' ? parseInt(numeric.slice(1), 16) : Number(numeric);
        return controls[cp - 0x80] ?? point(cp);
      }
      if (!semi && (!legacy.has(entity) || text[offset + match.length] === '=')) return match;
      assert.ok(named.has(entity), 'unsupported HTML attribute character reference: ' + match);
      return named.get(entity);
    });
}

const voidTags = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const rawTags = new Set('script style title textarea noscript'.split(' '));
// Reject HTML tree-builder modes for which the explicit builder tree is not
// adequate (foster parenting, implied paragraph ends, SVG HTML integration).
const tags = new Set(('html head body meta link title style script div span svg defs lineargradient ' +
  'radialgradient stop rect circle g line path polyline button a section aside header footer main ' +
  'input label select option img br hr canvas template textarea noscript iframe h1 h2 h3 small ' +
  'strong em b i u use mask filter fegaussianblur feblend clipPath dialog dl dt dd p ' +
  'image fecolormatrix feturbulence').toLowerCase().split(' '));
const classes = node => (node.attrs.get('class') ?? '').split(/[\t\n\f\r ]+/).filter(Boolean);

function parseDocument(html) {
  const document = { children: [], nodes: [], styles: [] };
  const stack = [document];
  const stripped = [];
  let i = /^<!doctype html>/i.exec(html)?.[0].length ?? 0;
  let kept = 0;
  assert.ok(i > 0, 'entry needs a standards-mode HTML doctype');
  const tagPattern = /<(\/?)([a-z][a-z0-9-]*)(?=[\t\n\f\r />])/iy;
  const attrPattern = /[\t\n\f\r ]+|\/>|>|([^\t\n\f\r "'<>/=\x00-\x1f]+)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"([^"]*)"|'([^']*)'|([^\t\n\f\r "'=<>\x00-\x1f\x60]+)))?/y;
  while (i < html.length) {
    const next = html.indexOf('<', i);
    if (![undefined, 'html', 'head'].includes(stack.at(-1).tag)) {
      if (next < 0) break;
    } else {
      assert.match(html.slice(i, next < 0 ? html.length : next), /^[\t\n\f\r ]*$/,
        'unexpected text outside the entry body');
      if (next < 0) break;
    }
    i = next;
    if (html.startsWith('<!--', i)) {
      const close = html.indexOf('-->', i + 4);
      assert.ok(close >= 0 && !['>', '->'].some(prefix => html.startsWith(prefix, i + 4)) &&
        !html.slice(i + 4, close).includes('--!>'), 'unsupported HTML comment');
      i = close + 3;
      continue;
    }
    tagPattern.lastIndex = i;
    const opening = tagPattern.exec(html);
    assert.ok(opening, 'unsupported HTML markup near ' + html.slice(i, i + 70));
    const [, closing, spelling] = opening;
    const tag = spelling.toLowerCase();
    assert.ok(tags.has(tag), 'unsupported HTML element: ' + tag);
    i = tagPattern.lastIndex;
    const attrs = new Map();
    let delimiter;
    while (!delimiter) {
      attrPattern.lastIndex = i;
      const match = attrPattern.exec(html);
      assert.ok(match, 'unsupported HTML attribute syntax on ' + tag);
      const [token, name, double, single, bare] = match;
      i = attrPattern.lastIndex;
      if (token === '>' || token === '/>') delimiter = token;
      if (name && !attrs.has(name.toLowerCase())) {
        attrs.set(name.toLowerCase(), attributesValue((double ?? single ?? bare ?? '').replace(/\r\n?/g, '\n')));
      }
    }
    const parent = stack.at(-1);
    if (closing) {
      assert.ok(parent.tag === tag && attrs.size === 0 && delimiter === '>', 'unbalanced HTML end tag: ' + tag);
      stack.pop();
      continue;
    }
    const inert = !!parent.inert || tag === 'template';
    const foreign = !!parent.foreign || tag === 'svg';
    assert.ok(!['p', 'option'].includes(parent.tag), 'unsupported implied HTML end tag at ' + tag);
    assert.ok(parent.tag !== 'select' || ['option', 'script', 'template'].includes(tag),
      'unsupported HTML select child: ' + tag);
    assert.ok(!parent.foreign || ['defs', 'lineargradient', 'radialgradient', 'stop', 'rect', 'circle', 'g', 'line',
      'path', 'polyline', 'use', 'mask', 'filter', 'fegaussianblur', 'feblend', 'clippath', 'image',
      'fecolormatrix', 'feturbulence'].includes(tag), 'unsupported SVG/HTML integration: ' + tag);
    assert.ok(!(tag === 'a' || tag === 'button') || !stack.some(ancestor => ancestor.tag === tag),
      'unsupported nested interactive element: ' + tag);
    const node = { tag, attrs, parent, inert, foreign, children: [] };
    parent.children.push(node);
    document.nodes.push(node);
    if (!inert && (tag === 'link' || tag === 'style')) document.styles.push(node);
    if (rawTags.has(tag) || tag === 'iframe') {
      assert.ok(!foreign && delimiter === '>', 'unsupported raw/foreign HTML element: ' + tag);
      const end = new RegExp('</' + tag + '(?=[\\t\\n\\f\\r />])[^>]*>', 'ig');
      end.lastIndex = i;
      const close = end.exec(html);
      assert.ok(close, 'unclosed HTML raw text: ' + tag);
      assert.match(close[0], /^<\/[a-z]+[\t\n\f\r ]*>$/i, 'unsupported HTML raw-text end tag');
      if (tag === 'style') node.css = html.slice(i, close.index);
      if (tag === 'script') {
        const commented = html.indexOf('<!--', i);
        assert.ok(commented < 0 || commented >= close.index, 'unsupported HTML script escape state');
      }
      if (tag !== 'style') {
        stripped.push(html.slice(kept, i));
        kept = close.index;
      }
      i = end.lastIndex;
    } else if (!voidTags.has(tag) && !(foreign && delimiter === '/>')) {
      assert.equal(delimiter, '>', 'unsupported self-closing HTML element: ' + tag);
      stack.push(node);
    }
  }
  assert.equal(stack.length, 1, 'unclosed HTML elements');
  stripped.push(html.slice(kept));
  document.fixture = stripped.join('');
  const [root] = document.children;
  assert.ok(document.children.length === 1 && root.tag === 'html' && root.children.length === 2 &&
    root.children[0].tag === 'head' && root.children[1].tag === 'body', 'entry needs explicit HTML, head and body');
  document.head = root.children[0];
  assert.ok(document.head.children.every(node => ['meta', 'link', 'title', 'style', 'script', 'template'].includes(node.tag)),
    'unsupported HTML element in entry head');
  assert.ok(!document.nodes.some(node => node.tag === 'meta' && node.attrs.has('http-equiv')),
    'unsupported entry meta directive');
  return document;
}

module.exports = { classes, compact, cssTokens, declarations, parseDocument, signature, split, word };
