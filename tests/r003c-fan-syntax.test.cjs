'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { cssTokens, declarations, parseDocument, signature } = require('./r003c-fan-syntax.cjs');
const { parseStylesheet, prepareEntry } = require('./r003c-fan-cascade.cjs');

const font = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&family=Inter:wght@400;500;600&display=swap">';
const link = '<link rel="stylesheet" href="real-sky/native-sky.css">';
const entry = (css, markup = '<div class="anticrep"></div>') =>
  '<!doctype html><html><head>' + font + '<style>' + css + '</style>' + link +
  '</head><body><div class="c"><div class="atmo">' + markup + '</div></div></body></html>';

const expect = (computed, name, expected) =>
  assert.equal(signature(computed.get(name)), signature(cssTokens(expected)), name);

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

test('specificity, importance, inline precedence and equal-order ties determine the winner', () => {
  const hide = '.atmo .anticrep{display:none!important}';
  const compute = (authored, markup, emitted = hide) =>
    prepareEntry('index.html', entry(authored, markup), emitted).compute().at(-1).values;
  expect(compute('.atmo>.anticrep{display:block!important}'), 'display', 'none');
  expect(compute('.c .atmo>.anticrep{display:block!important}'), 'display', 'block');
  expect(compute(''), 'display', 'none');
  expect(compute('', '<div class="anticrep" style="display:block"></div>'), 'display', 'none');
  expect(compute('', '<div class="anticrep" style="display:block!important"></div>'), 'display', 'block');
  expect(compute(':where(.c) .atmo>.anticrep{display:block!important}'), 'display', 'none');
  expect(compute(':is(#absent,.c) .atmo>.anticrep{display:block!important}'), 'display', 'block');
  assert.throws(() => compute('.atmo>.anticrep{display:block!important}', undefined, '@media print{' + hide + '}'),
    /pre-filter.*at-rule/);
});

test('mask shorthand resets longhands only when it wins, including alias modes', () => {
  const css = '.anticrep{mask-image:linear-gradient(#000,transparent);mask-size:50%;mask:none;' +
    '-webkit-mask-image:radial-gradient(#000,transparent)}';
  const prepared = prepareEntry('index.html', entry(css), '');
  const computed = maskMode => prepared.compute({ maskMode }).at(-1).values;
  expect(computed('standard'), 'mask-image', 'none');
  expect(computed('combined'), 'mask-image', 'radial-gradient(#000,transparent)');
  expect(computed('prefixed'), 'mask-image', 'radial-gradient(#000,transparent)');
  expect(computed('standard'), 'mask-size', 'auto');
  expect(prepared.compute().at(-1).values, 'mask-repeat', 'repeat');
  const important = prepareEntry('index.html', entry(css.replace('mask-size:50%', 'mask-size:50%!important')), '');
  expect(important.compute().at(-1).values, 'mask-size', '50%');
});

test('all has no effect on custom properties, and visibility inherits across plain elements', () => {
  const css = '.c{visibility:hidden;--anticrep:.64}.anticrep{all:unset;opacity:var(--anticrep,0)}';
  const result = prepareEntry('index.html', entry(css), '').compute().at(-1).values;
  expect(result, 'display', 'inline');
  expect(result, 'visibility', 'hidden');
  expect(result, 'opacity', 'var(--anticrep,0)');
  expect(result, '--anticrep', '.64');
});

test('unsupported CSS that could affect an admitted fan fails closed', () => {
  const cases = [
    ['@layer overrides{.anticrep{display:block}}', /unsupported at-rule @layer/],
    ['@supports(display:grid){.anticrep{display:grid}}', /unsupported at-rule @supports/],
    ['@property --anticrep{syntax:"<number>";initial-value:1;inherits:false}', /@property for a fan input/],
    ['@media (width > 400px){.anticrep{display:block}}', /pre-filter.*at-rule/],
    ['.anticrep:hover{display:block}', /unsupported conditional selector/],
    ['.c[data-mode=changed] .anticrep{opacity:1}', /unsupported conditional selector/],
    ['.anticrep{mask:radial-gradient(#000,transparent) center/cover}', /unsupported mask shorthand/],
    ['.anticrep{display:revert-layer}', /unsupported cascade value/],
    ['.anticrep{animation:show 1s}', /unsupported declaration affecting fan/],
    ['@ /**/media print{.anticrep{display:block}}', /CSS selector/]
  ];
  for (const [css, error] of cases) {
    assert.throws(() => prepareEntry('index.html', entry(css), '').compute(), error, css);
  }
  assert.throws(() => parseStylesheet('.anticrep,.22halo{display:none}'), /CSS selector/);
  assert.throws(() => parseStylesheet('.anticrep,div:nth-child(invalid){display:none}'), /pseudo-class/);
  assert.throws(() => parseStylesheet('.anticrep,div[class~ =next]{display:none}'), /attribute selector operator/);
});
