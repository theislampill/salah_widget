'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { cssTokens, declarations, parseDocument } = require('./r003c-fan-syntax.cjs');

const font = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&family=Inter:wght@400;500;600&display=swap">';
const link = '<link rel="stylesheet" href="real-sky/native-sky.css">';
const entry = (css, markup = '<div class="anticrep"></div>') =>
  '<!doctype html><html><head>' + font + '<style>' + css + '</style>' + link +
  '</head><body><div class="c"><div class="atmo">' + markup + '</div></div></body></html>';

test('CSS escapes consume at most six digits and one following whitespace character', () => {
  assert.deepEqual(cssTokens('d\\69splay \\000064 isplay \\000064  isplay \\0  \\110000  \\d800  \\:')
    .filter(token => token.type === 'ident').map(token => token.value),
    ['display', 'display', 'd', 'isplay', '\ufffd', '\ufffd', '\ufffd', ':']);
  assert.equal(cssTokens('\\1f319 moon')[0].value, '🌙moon');
  assert.equal(cssTokens('\\61\r\nb')[0].value, 'ab');
  assert.equal(cssTokens('"a\\\nb"')[0].value, 'ab');
});

test('comments preserve tokenizer boundaries, strings and nested delimiters', () => {
  assert.deepEqual(cssTokens('dis/**/play').map(token => token.value), ['dis', 'play']);
  const [first, second] = declarations(cssTokens('D\\69splay/**/:none !/**/\\69mportant; --A:var(--a,"x;/* */}")'));
  assert.equal(first.property, 'display');
  assert.equal(first.important, true);
  assert.equal(second.property, '--A');
  assert.equal(second.value[0].items.at(-1).value, 'x;/* */}');
  assert.throws(() => declarations(cssTokens('dis/**/play:none')), /unsupported CSS declaration/);
  assert.throws(() => cssTokens('f([a}])'), /CSS closing token/);
});

test('HTML decodes numeric and named attribute references once with the legacy attribute guard', () => {
  const html = entry('', '<div class="anti&#x63;rep" style="o&#112;acity&colon;&#46;4&semi;" ' +
    'data-test="&amp;colon; &ampx &amp=value &amp &#128; &#0; &#x110000;"></div>');
  const node = parseDocument(html).nodes.find(item => item.attrs.get('class') === 'anticrep');
  assert.equal(node.attrs.get('style'), 'opacity:.4;');
  assert.equal(node.attrs.get('data-test'), '&colon; &ampx &amp=value & € \ufffd \ufffd');
  assert.throws(() => parseDocument(entry('', '<div class="anticrep&unknown;"></div>')), /character reference/);
});

test('HTML comments, raw-text elements and template contents do not supply active entry styles', () => {
  const html = entry('', '<!--<style>div{display:block}</style>--><textarea><style></textarea>' +
    '<script>const text = "<style>";</script><template><style>div{display:block}</style></template>' +
    '<div class="anticrep"></div>');
  assert.equal(parseDocument(html).styles.filter(node => node.tag === 'style').length, 1);
  assert.throws(() => parseDocument(html.replace('<head>', '<head>unexpected')), /text outside the entry body/);
});
